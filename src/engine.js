/* Domain engine: seed data, permissions, state machine, events, audit.
   No DOM access, so the whole workflow can be tested in Node. */
const Engine = (() => {
  const H = 36e5, DAY = 24 * H;
  const clone = o => JSON.parse(JSON.stringify(o));
  class DemoError extends Error { constructor(code, msg) { super(msg); this.code = code; } }
  const fail = (code, msg) => { throw new DemoError(code, msg); };

  /* ---------- reference data ---------- */
  const BRANCHES = {
    CCU: { name: 'Kolkata', country: 'India', cur: 'INR', tz: 330, tzn: 'IST' },
    DEL: { name: 'Delhi', country: 'India', cur: 'INR', tz: 330, tzn: 'IST' },
    DXB: { name: 'Dubai', country: 'UAE', cur: 'AED', tz: 240, tzn: 'GST' }
  };
  // km are approximate road distances; h = driving hours for the leg, rest = halt after it
  const LANES = {
    'CCU-DEL': { branch: 'CCU', from: 'Kolkata', to: 'Delhi', base: 8400000, stops: [['Kolkata', 0, 0, 0], ['Dhanbad', 270, 5, 0], ['Varanasi', 680, 8, 8], ['Kanpur', 1010, 6, 8], ['Agra', 1290, 5, 0], ['Delhi', 1500, 4, 0]] },
    'CCU-PAT': { branch: 'CCU', from: 'Kolkata', to: 'Patna', base: 3800000, stops: [['Kolkata', 0, 0, 0], ['Asansol', 215, 4, 0], ['Patna', 580, 8, 0]] },
    'DEL-JAI': { branch: 'DEL', from: 'Delhi', to: 'Jaipur', base: 2100000, stops: [['Delhi', 0, 0, 0], ['Gurugram', 30, 1, 0], ['Jaipur', 270, 5, 0]] },
    'DXB-AUH': { branch: 'DXB', from: 'Dubai', to: 'Abu Dhabi', base: 145000, stops: [['Dubai', 0, 0, 0], ['Jebel Ali', 35, 1, 0], ['Abu Dhabi', 140, 2, 0]] },
    'DXB-RAK': { branch: 'DXB', from: 'Dubai', to: 'Ras Al Khaimah', base: 120000, stops: [['Dubai', 0, 0, 0], ['Sharjah', 30, 1, 0], ['Ras Al Khaimah', 115, 2, 0]] }
  };
  const ROLES = {
    crm: { label: 'CRM Executive', name: 'Priya Sen', home: '#/crm/dashboard', perms: ['crm.read', 'crm.write', 'ship.read', 'inv.read'] },
    dispatcher: { label: 'Dispatcher', name: 'Karan Mehta', home: '#/logistics/tower', perms: ['ship.read', 'ship.plan', 'ship.assign', 'exc.manage'] },
    logmgr: { label: 'Logistics Manager', name: 'Vikram Bose', home: '#/logistics/tower', perms: ['ship.read', 'ship.plan', 'ship.assign', 'ship.override', 'exc.manage', 'pod.review', 'ship.close', 'inv.read', 'ats.read', 'ats.score'] },
    hr: { label: 'HR Manager', name: 'Nandini Rao', home: '#/hrms/dashboard', perms: ['hr.read', 'hr.write', 'time.approve', 'ats.read', 'ats.score', 'ats.write', 'pay.read', 'pay.run'] },
    finance: { label: 'Finance', name: 'Anita Kapoor', home: '#/logistics/invoices', perms: ['ship.read', 'inv.read', 'inv.write', 'pay.read'] },
    admin: { label: 'Tenant Admin', name: 'Farah Khan', home: '#/admin/overview', perms: ['crm.read', 'ship.read', 'inv.read', 'hr.read', 'admin.read', 'ship.close', 'ats.read', 'pay.read'] },
    driver: { label: 'Driver', name: 'Arjun Das', home: '#/driver', perms: ['driver'] },
    customer: { label: 'Customer contact', name: 'Customer', home: '#/portal', perms: ['customer'], ext: true },
    applicant: { label: 'Job applicant', name: 'Applicant', home: '#/careers', perms: [], ext: true }
  };
  const can = (user, perm) => !!user && ROLES[user.role].perms.includes(perm);
  const REASONS = {
    EMPLOYEE_INACTIVE: 'Employee is not active',
    DOCUMENT_EXPIRED: 'A required document has expired',
    ON_APPROVED_LEAVE: 'On approved leave in the dispatch window',
    SHIFT_CONFLICT: 'Not rostered, or already on another trip',
    BRANCH_MISMATCH: 'Belongs to a different branch'
  };
  const OVERRIDABLE = ['SHIFT_CONFLICT', 'BRANCH_MISMATCH'];
  const NEXT = {
    Draft: ['ReadyForDispatch', 'Cancelled'],
    ReadyForDispatch: ['Assigned', 'Cancelled'],
    Assigned: ['DriverAccepted', 'Assigned', 'Cancelled'],
    DriverAccepted: ['PickupInProgress', 'Assigned'],
    PickupInProgress: ['PickedUp', 'Exception'],
    PickedUp: ['InTransit', 'Exception'],
    InTransit: ['InTransit', 'OutForDelivery', 'Delayed', 'Exception'],
    Delayed: ['InTransit', 'Exception'],
    Exception: ['InTransit', 'Cancelled'],
    OutForDelivery: ['PODSubmitted', 'Exception'],
    PODSubmitted: ['Delivered', 'OutForDelivery'],
    Delivered: ['Closed'], Closed: [], Cancelled: []
  };
  /* ---------- people reference data (sample rules, to confirm with the business) ---------- */
  const DEPTS = [['Fleet operations', 'Vikram Bose'], ['Logistics control', 'Vikram Bose'], ['Warehouse', 'Ritu Saxena'], ['Sales', 'Priya Sen'], ['Finance', 'Anita Kapoor'], ['People', 'Nandini Rao'], ['Platform and IT', 'Farah Khan']];
  const STAGES = ['Applied', 'Screening', 'Interview', 'Offer', 'Hired'];
  const LEAVE = { Casual: 8, Sick: 7, Earned: 15 };
  const SCORES = { driver: [['skill', 'Driving test'], ['route', 'Route knowledge'], ['safety', 'Safety awareness'], ['comm', 'Communication']], other: [['skill', 'Role fit'], ['route', 'Problem solving'], ['safety', 'Reliability'], ['comm', 'Communication']] };
  const TASKS = driver => [['Accept the offer letter', 'New hire'], ['Submit identity and bank details', 'New hire'], ['Verify documents', 'HR'], ['Create payroll profile', 'HR'], driver ? ['Set up the driver app', 'IT'] : ['Set up email and system access', 'IT'], driver ? ['Issue safety kit and fuel card', 'Fleet'] : ['Prepare workstation', 'IT'], driver ? ['Complete a supervised route', 'Manager'] : ['Assign an onboarding buddy', 'Manager'], ['Complete safety induction', 'Manager']];
  const DOCS = driver => driver ? ['Signed offer letter', 'Driving licence (heavy goods)', 'Medical fitness', 'Identity proof', 'Bank details'] : ['Signed offer letter', 'Identity proof', 'Bank details'];
  const LABEL = { ReadyForDispatch: 'Ready for dispatch', DriverAccepted: 'Driver accepted', PickupInProgress: 'Pickup in progress', PickedUp: 'Picked up', InTransit: 'In transit', OutForDelivery: 'Out for delivery', PODSubmitted: 'POD submitted' };
  const label = s => LABEL[s] || s;

  let S = null, onSave = () => {};
  const now = () => Date.now() + S.offset;
  const iso = t => new Date(t).toISOString();
  const dayKey = (t, b) => new Date(t + BRANCHES[b].tz * 6e4).toISOString().slice(0, 10);
  const weekday = k => new Date(k + 'T00:00:00Z').getUTCDay();
  const addDays = (k, n) => new Date(Date.parse(k + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
  const pad = (n, w) => String(n).padStart(w, '0');
  const find = (list, id, what) => S[list].find(x => x.id === id) || fail('NOT_FOUND', `${what || 'Record'} ${id} was not found.`);

  /* ---------- seed ---------- */
  function seed() {
    S = { v: 1, offset: 0, seededAt: Date.now(), seq: { lead: 57, cust: 7, enq: 215, quote: 142, ship: 871, ev: 1, inv: 319, tick: 34, time: 88, asg: 512, act: 1, audit: 1, note: 1, exc: 24, att: 1, leave: 64, job: 25, cand: 111, onb: 13, reg: 42 },
      leads: [], customers: [], enquiries: [], quotes: [], shipments: [], employees: [], vehicles: [], attendance: [], leave: [], time: [], invoices: [], tickets: [], activities: [], events: [], audit: [], notes: [], exceptions: [], jobs: [], candidates: [], onboardings: [], regs: [], payroll: {}, adjust: {}, hist: [[5, 1], [6, 0], [5, 2], [7, 1], [6, 1], [8, 0]], processed: {}, story: {} };
    const t0 = S.seededAt, today = dayKey(t0, 'CCU');
    const dOff = n => weekday(addDays(today, n));
    const C = (id, name, contact, branch) => S.customers.push({ id, name, contact, email: contact.split(' ')[0].toLowerCase() + '@' + name.split(' ')[0].toLowerCase() + '.example', phone: branch === 'DXB' ? '+971 4 555 01' + id.slice(-2) : '+91 33 5550 01' + id.slice(-2), branch, since: iso(t0 - 200 * DAY) });
    C('CUS-001', 'Bluepeak Appliances', 'Meera Joshi', 'CCU'); C('CUS-002', 'Sundar Textiles', 'Ravi Iyer', 'CCU');
    C('CUS-003', 'Greenfield Agro Foods', 'Sonal Gupta', 'DEL'); C('CUS-004', 'Lumora Healthcare', 'Dev Malhotra', 'DEL');
    C('CUS-005', 'Dunecrest Interiors', 'Layla Haddad', 'DXB'); C('CUS-006', 'Palmline Retail', 'Omar Saleh', 'DXB');

    const L = (id, company, contact, status, branch, need, ago) => S.leads.push({ id, company, contact, email: contact.split(' ')[0].toLowerCase() + '@example.com', phone: '', source: ['Website', 'Referral', 'Trade event'][id.slice(-1) % 3], status, owner: 'Priya Sen', branch, need, created: iso(t0 - ago * DAY) });
    L('LD-052', 'Vantage Tiles', 'Ishaan Kulkarni', 'Contacted', 'CCU', 'Monthly tile loads to Patna', 9);
    L('LD-053', 'Harbour & Pine Furniture', 'Noor Aziz', 'Qualified', 'DXB', 'Showroom deliveries to Abu Dhabi', 7);
    L('LD-054', 'Tarang Packaging', 'Pooja Nair', 'New', 'CCU', 'Carton rolls to Delhi, twice a month', 3);
    L('LD-055', 'Copperleaf Electricals', 'Amit Bansal', 'Lost', 'DEL', 'Cable drums to Jaipur', 20);
    L('LD-056', 'Mistral Beverages', 'Rhea Dutta', 'New', 'CCU', 'Seasonal beverage stock to Patna', 1);

    const Emp = (id, name, title, branch, o) => S.employees.push(Object.assign({ id, name, title, dept: 'Fleet operations', pay: branch === 'DXB' ? 320000 : 3200000, branch, status: 'Active', joined: iso(t0 - 700 * DAY).slice(0, 10), shift: 'Day', off: [dOff(2 + S.employees.length % 5)], roster: {}, docs: [] }, o));
    const lic = d => [{ type: 'Driving licence (heavy goods)', expires: addDays(today, d) }, { type: 'Medical fitness', expires: addDays(today, 210) }];
    Emp('DRV-104', 'Arjun Das', 'Driver', 'CCU', { docs: lic(412), off: [dOff(6)] });
    Emp('DRV-112', 'Tapan Ghosh', 'Driver', 'CCU', { docs: lic(18), off: [dOff(4)] });
    Emp('DRV-101', 'Suresh Mondal', 'Driver', 'CCU', { docs: lic(260) });
    Emp('DRV-106', 'Rakesh Paul', 'Driver', 'CCU', { docs: lic(330) });
    Emp('DRV-109', 'Imran Sheikh', 'Driver', 'CCU', { docs: lic(-12) });
    Emp('DRV-111', 'Bikash Roy', 'Driver', 'CCU', { docs: lic(95), status: 'Inactive' });
    Emp('DRV-201', 'Harpreet Singh', 'Driver', 'DEL', { docs: lic(500) });
    Emp('DRV-202', 'Mohan Lal', 'Driver', 'DEL', { docs: lic(26) });
    Emp('DRV-301', 'Yusuf Rahman', 'Driver', 'DXB', { docs: lic(300) });
    Emp('DRV-302', 'Bilal Qureshi', 'Driver', 'DXB', { docs: lic(155) });
    [['EMP-001', 'Farah Khan', 'Tenant Admin', 'CCU', 'Platform and IT', 9800000], ['EMP-005', 'Vikram Bose', 'Logistics Manager', 'CCU', 'Logistics control', 9500000], ['EMP-008', 'Nandini Rao', 'HR Manager', 'CCU', 'People', 8200000],
      ['EMP-011', 'Priya Sen', 'CRM Executive', 'CCU', 'Sales', 5400000], ['EMP-014', 'Karan Mehta', 'Dispatcher', 'CCU', 'Logistics control', 4800000], ['EMP-019', 'Anita Kapoor', 'Finance Executive', 'CCU', 'Finance', 6100000],
      ['EMP-022', 'Ritu Saxena', 'Warehouse Supervisor', 'DEL', 'Warehouse', 4400000], ['EMP-024', 'Joseph Mathew', 'Dispatcher', 'DXB', 'Logistics control', 650000]].forEach(([id, name, title, branch, dept, pay]) => Emp(id, name, title, branch, { dept, pay }));

    const V = (id, type, cap, branch, state) => S.vehicles.push({ id, type, cap, branch, state: state || 'Available' });
    V('TRK-028', '32 ft container', 14000, 'CCU'); V('TRK-030', '19 ft closed body', 7000, 'CCU'); V('TRK-021', '32 ft container', 14000, 'CCU');
    V('TRK-033', '32 ft container', 14000, 'CCU', 'Maintenance'); V('TRK-041', '24 ft closed body', 9000, 'DEL'); V('TRK-042', '32 ft container', 14000, 'DEL');
    V('TRK-052', '24 ft closed body', 9000, 'DXB'); V('TRK-053', '24 ft closed body', 9000, 'DXB');

    const Lv = (id, emp, type, from, to, reason, status) => S.leave.push({ id, emp, type, from: addDays(today, from), to: addDays(today, to), reason, status, applied: addDays(today, Math.min(from - 4, -1)), by: status === 'Pending' ? '' : 'Nandini Rao' });
    Lv('LV-058', 'EMP-011', 'Sick', -19, -18, 'Fever', 'Approved'); Lv('LV-059', 'DRV-104', 'Casual', -26, -25, 'Family visit', 'Approved'); Lv('LV-060', 'DRV-201', 'Casual', -15, -15, 'Personal', 'Rejected');
    Lv('LV-061', 'DRV-106', 'Earned', -1, 5, 'Family function', 'Approved'); Lv('LV-062', 'DRV-202', 'Casual', 6, 8, 'Personal', 'Pending'); Lv('LV-063', 'EMP-014', 'Earned', 9, 12, 'Travel home', 'Pending');
    seedHiring(t0, today);

    // [customer, lane, cargo, kg, status, driver, vehicle, picked-up hours ago, stop index, delivered hours ago, due hours ago (negative = in future)]
    const rows = [
      ['CUS-001', 'CCU-DEL', 'Washing machines', 9200, 'Closed', 'DRV-101', 'TRK-021', 260, 5, 212, 200],
      ['CUS-005', 'DXB-AUH', 'Office furniture', 4100, 'Closed', 'DRV-301', 'TRK-052', 150, 2, 145, 140],
      ['CUS-002', 'CCU-PAT', 'Cotton fabric bales', 7600, 'Closed', 'DRV-112', 'TRK-021', 170, 2, 152, 160],
      ['CUS-003', 'DEL-JAI', 'Packed pulses', 8800, 'Closed', 'DRV-201', 'TRK-041', 120, 2, 112, 108],
      ['CUS-006', 'DXB-RAK', 'Retail shelving', 3500, 'Delivered', 'DRV-301', 'TRK-052', 34, 2, 30, 26],
      ['CUS-004', 'DEL-JAI', 'Medical consumables', 2600, 'PODSubmitted', 'DRV-201', 'TRK-041', 11, 2, 3, -4],
      ['CUS-001', 'CCU-DEL', 'Refrigerators', 10400, 'InTransit', 'DRV-101', 'TRK-021', 24, 3, null, -30],
      ['CUS-006', 'DXB-AUH', 'Store fixtures', 5200, 'Delayed', 'DRV-302', 'TRK-053', 5, 1, null, -1],
      ['CUS-003', 'DEL-JAI', 'Rice, 25 kg bags', 9000, 'ReadyForDispatch', null, null, null, 0, null, -40],
      ['CUS-002', 'CCU-PAT', 'Finished garments', 5400, 'ReadyForDispatch', null, null, null, 0, null, -52],
      ['CUS-005', 'DXB-AUH', 'Lighting fixtures', 1900, 'Draft', null, null, null, 0, null, -60]
    ];
    rows.forEach((r, i) => {
      const [cust, lane, cargo, kg, status, drv, veh, pick, stop, deliv, due] = r, ln = LANES[lane], b = BRANCHES[ln.branch];
      const enq = 'ENQ-2026-0' + (201 + i), qid = 'QT-2026-0' + (128 + i), id = 'SHP-2026-00' + (860 + i);
      const made = t0 - ((pick || 20) + 30) * H, dueAt = iso(t0 - due * H);
      const lines = [['Line-haul, ' + ln.from + ' to ' + ln.to, ln.base], ['Loading and unloading', Math.round(ln.base * .05)], ['Fuel surcharge', Math.round(ln.base * .08)]];
      const total = lines.reduce((a, l) => a + l[1], 0);
      S.enquiries.push({ id: enq, customerId: cust, lane, branch: ln.branch, cargo, kg, cbm: Math.round(kg / 210), service: 'Full truck load', due: dueAt, notes: '', status: 'Quoted', created: iso(made - 6 * H) });
      S.quotes.push({ id: qid, enquiryId: enq, customerId: cust, branch: ln.branch, cur: b.cur, lines, total, terms: 'Payment within 15 days of invoice', validTill: iso(made + 10 * DAY), status: 'Accepted', created: iso(made - 5 * H), decidedAt: iso(made), via: 'Customer link' });
      const s = { id, quoteId: qid, enquiryId: enq, customerId: cust, lane, branch: ln.branch, cargo, kg, cbm: Math.round(kg / 210), service: 'Full truck load', due: dueAt, status, stop, created: iso(made), dispatchAt: status === 'Draft' ? null : iso(pick ? t0 - (pick + 1) * H : t0 + 5 * H), assignments: [], log: [], pod: null, version: 1 };
      const log = (st, hAgo, note, loc) => s.log.push({ status: st, at: iso(t0 - hAgo * H), note, loc: loc || '', source: 'Seed data', actor: 'Seed data' });
      log('Draft', (pick || 20) + 30, 'Created from ' + qid);
      if (status !== 'Draft') log('ReadyForDispatch', (pick || 20) + 6, 'Dispatch window planned');
      if (drv) {
        s.assignments.push({ id: 'ASG-' + (500 + i), emp: drv, veh, state: deliv && status !== 'PODSubmitted' ? 'Completed' : 'Accepted', by: 'Karan Mehta', at: iso(t0 - (pick + 4) * H) });
        log('Assigned', pick + 4, drv + ' with ' + veh); log('PickedUp', pick, 'Goods loaded and counted', ln.from);
        for (let k = 1; k <= stop - (deliv ? 1 : 0); k++) log('InTransit', pick - (pick - (deliv || 2)) * k / (stop + 1), 'Passed ' + ln.stops[k][0], ln.stops[k][0]);
      }
      if (status === 'Delayed') { log('Delayed', 1, 'Vehicle held at weighbridge queue, about 90 minutes', ln.stops[stop][0]); S.exceptions.push({ id: 'EXC-023', shipmentId: id, branch: ln.branch, type: 'Delay', text: 'Vehicle held at weighbridge queue, about 90 minutes', status: 'Open', at: iso(t0 - H), by: drv }); }
      if (deliv) {
        log('PODSubmitted', deliv + .3, 'Proof of delivery uploaded', ln.to);
        s.pod = { id: 'POD-' + (700 + i), recipient: ['Kabir Anand', 'Salma Idris', 'Neeraj Sinha', 'Lata Pillai', 'Hana Yousef', 'Rohit Vyas'][i % 6], at: iso(t0 - (deliv + .3) * H), sig: 'sample', photo: 'sample', notes: '', state: status === 'PODSubmitted' ? 'Submitted' : 'Approved', by: drv, loc: ln.to };
        if (status !== 'PODSubmitted') { log('Delivered', deliv, 'POD approved'); s.deliveredAt = s.pod.at; }
      }
      if (status === 'Closed') { log('Closed', deliv - 5, 'Job closed'); S.invoices.push({ id: 'INV-2026-0' + (315 + i), shipmentId: id, customerId: cust, branch: ln.branch, cur: b.cur, total, state: i === 2 ? 'Failed' : 'Succeeded', issued: iso(t0 - (deliv - 2) * H), attempts: [{ ref: 'SBX-' + (9100 + i), ok: i !== 2, at: iso(t0 - (deliv - 4) * H) }] }); }
      if (deliv && status !== 'PODSubmitted') S.time.push(tripTime('TT-0' + (80 + i), s, i < 3 ? 'Approved' : 'Pending'));
      S.shipments.push(s);
      S.activities.push({ id: 'A' + S.seq.act++, customerId: cust, at: iso(made), kind: 'Quote', text: qid + ' accepted; ' + id + ' created', ref: id, by: 'System' });
      if (deliv && status !== 'PODSubmitted') S.activities.push({ id: 'A' + S.seq.act++, customerId: cust, at: iso(t0 - deliv * H), kind: 'Shipment', text: id + ' delivered to ' + s.pod.recipient, ref: id, by: 'System' });
    });
    [['CUS-002', 'CCU-DEL', 'Uniform cloth rolls', 6100, 'Sent', 2], ['CUS-005', 'DXB-RAK', 'Reception desks', 2400, 'Sent', 1], ['CUS-004', 'DEL-JAI', 'Diagnostic kits', 1800, 'Draft', 0]].forEach((r, i) => {
      const ln = LANES[r[1]], enq = 'ENQ-2026-0' + (212 + i), lines = [['Line-haul, ' + ln.from + ' to ' + ln.to, ln.base], ['Loading and unloading', Math.round(ln.base * .05)], ['Fuel surcharge', Math.round(ln.base * .08)]];
      S.enquiries.push({ id: enq, customerId: r[0], lane: r[1], branch: ln.branch, cargo: r[2], kg: r[3], cbm: Math.round(r[3] / 210), service: 'Full truck load', due: iso(t0 + 7 * DAY), notes: '', status: 'Quoted', created: iso(t0 - (r[5] + 1) * DAY) });
      S.quotes.push({ id: 'QT-2026-0' + (139 + i), enquiryId: enq, customerId: r[0], branch: ln.branch, cur: BRANCHES[ln.branch].cur, lines, total: lines.reduce((a, l) => a + l[1], 0), terms: 'Payment within 15 days of invoice', validTill: iso(t0 + 9 * DAY), status: r[4], created: iso(t0 - r[5] * DAY - H) });
    });
    S.tickets.push({ id: 'TKT-033', customerId: 'CUS-006', shipmentId: 'SHP-2026-00867', subject: 'Store team asking for a revised arrival time', status: 'Open', at: iso(t0 - .7 * H), by: 'Priya Sen' });
    // the six days before today, so attendance, the calendar and the weekly chart come from records
    for (let k = 6; k >= 1; k--) S.employees.forEach((e, i) => {
      const key = addDays(today, -k); if (e.status !== 'Active' || onLeave(e, key) || shiftOn(e, key) === 'Off' || S.regs.some(x => x.emp === e.id && x.day === key) || (i * 3 + k) % 23 === 0) return;
      const st = Date.parse(key + 'T08:00:00Z') - BRANCHES[e.branch].tz * 6e4 + ((i * 11 + k * 7) % 22 - 10 + ((i * 5 + k) % 9 ? 0 : 20)) * 6e4;
      S.attendance.push({ id: 'ATT-' + pad(S.seq.att++, 4), emp: e.id, branch: e.branch, day: key, state: 'Completed', start: iso(st), end: iso(st + 9 * H + (i * 13 % 40) * 6e4), source: e.title === 'Driver' ? 'Driver app' : 'Web check-in' });
    });
    S.day = {}; ensureDay(t0, true);
    S.attendance.filter(a => (a.emp === 'DRV-104' || a.emp === 'DRV-112') && a.state === 'OnDuty').forEach(a => Object.assign(a, { state: 'NotStarted', start: null, source: '' }));
    S.events.length = 0; S.audit.length = 0;
    audit({ name: 'System', role: 'system' }, 'Platform', 'DemoSeedLoaded', 'TENANT', null, { dataset: 'v1.0', records: S.shipments.length + ' shipments' });
    return S;
  }

  function seedHiring(t0, today) {
    const J = (id, title, dept, branch, openings, band, status, summary) => S.jobs.push({ id, title, dept, branch, openings, band, status, summary, type: 'Full-time', manager: DEPTS.find(d => d[0] === dept)[1], posted: addDays(today, -21 + S.jobs.length * 3) });
    J('JOB-021', 'Heavy vehicle driver', 'Fleet operations', 'CCU', 3, 'INR 28,000 to 36,000 a month', 'Open', 'Long-haul routes from Kolkata. A valid heavy goods licence and three years on national highways.');
    J('JOB-022', 'Heavy vehicle driver', 'Fleet operations', 'DXB', 2, 'AED 2,900 to 3,600 a month', 'Open', 'Dubai to Abu Dhabi and Ras Al Khaimah. A valid UAE heavy vehicle licence.');
    J('JOB-023', 'Dispatch coordinator', 'Logistics control', 'DEL', 1, 'INR 38,000 to 48,000 a month', 'Open', 'Plan daily loads for the Delhi branch and keep customers informed.');
    J('JOB-024', 'Warehouse supervisor', 'Warehouse', 'CCU', 1, 'INR 40,000 to 50,000 a month', 'Paused', 'Lead the loading bay team and own stock accuracy.');
    const C = (n, name, jobId, stage, exp, current, notice, ask, rating, source, ago, lic, x) => S.candidates.push(Object.assign({ id: 'CAN-' + n, name, email: name.toLowerCase().replace(' ', '.') + '@example.com', phone: '+91 90000 00' + n, jobId, stage, exp, current, notice, ask, rating, source, applied: addDays(today, -ago), licence: lic ? addDays(today, lic) : '', score: {}, slot: '', notes: '', offered: 0, joining: '' }, x));
    C(101, 'Dilip Barman', 'JOB-021', 'Applied', 6, 'Local transporter', '15 days', 3300000, 4, 'Careers page', 1, 520);
    C(102, 'Sohail Akhtar', 'JOB-021', 'Applied', 4, 'Cement fleet', 'Immediate', 3000000, 3, 'Referral', 2, 240);
    C(103, 'Neha Tomar', 'JOB-023', 'Applied', 3, 'Courier hub', '30 days', 4200000, 4, 'Job board', 3);
    C(104, 'Gopal Mandi', 'JOB-021', 'Screening', 9, 'Steel carrier', '15 days', 3500000, 4, 'Referral', 6, 700);
    C(105, 'Hamza Siddiqui', 'JOB-022', 'Screening', 5, 'Retail fleet', '30 days', 330000, 4, 'Job board', 7, 410);
    C(106, 'Ashok Yadav', 'JOB-021', 'Interview', 7, 'Parcel network', 'Immediate', 3400000, 5, 'Careers page', 9, 610, { score: { skill: 5, route: 4, safety: 5, comm: 4 }, slot: addDays(today, 1) + 'T11:00', notes: 'Clean record. Knows the Varanasi and Kanpur stretch well.' });
    C(107, 'Simran Kaur', 'JOB-023', 'Interview', 5, 'Freight broker', '30 days', 4600000, 4, 'Job board', 11, 0, { score: { skill: 4, route: 4, safety: 4, comm: 5 }, slot: addDays(today, 2) + 'T15:00' });
    C(108, 'Raju Sardar', 'JOB-021', 'Offer', 8, 'Tanker operator', '15 days', 3400000, 4, 'Referral', 14, 480, { score: { skill: 4, route: 5, safety: 4, comm: 3 }, offered: 3350000, joining: addDays(today, 12) });
    C(109, 'Sanjay Mahato', 'JOB-021', 'Hired', 6, 'Container fleet', 'Immediate', 3200000, 5, 'Referral', 24, 560, { offered: 3200000, joining: today });
    C(110, 'Leena Thomas', 'JOB-022', 'Hired', 4, 'School transport', '30 days', 320000, 4, 'Careers page', 26, 390, { offered: 315000, joining: addDays(today, 9) });
    const O = (id, cand, tasks, docs) => { const c = S.candidates.find(x => x.id === cand), o = onboarding(c); o.id = id; o.tasks.forEach((t, i) => { t.done = i < tasks; }); o.docs.forEach((d, i) => { d.status = i < docs ? 'Verified' : i === docs ? 'Uploaded' : 'Pending'; }); S.onboardings.push(o); };
    O('ONB-011', 'CAN-109', 7, 4); O('ONB-012', 'CAN-110', 3, 1);
    const at = (d, b, hm) => iso(Date.parse(addDays(today, d) + 'T' + hm + ':00Z') - BRANCHES[b].tz * 6e4);
    S.regs.push({ id: 'REG-040', emp: 'DRV-201', branch: 'DEL', day: addDays(today, -2), start: at(-2, 'DEL', '08:10'), end: at(-2, 'DEL', '17:40'), reason: 'Phone battery died before I could start duty.', status: 'Pending', by: '' },
      { id: 'REG-041', emp: 'EMP-024', branch: 'DXB', day: addDays(today, -3), start: at(-3, 'DXB', '08:00'), end: at(-3, 'DXB', '17:15'), reason: 'At the Jebel Ali yard all day.', status: 'Pending', by: '' });
  }
  const isDriver = title => /driver/i.test(title);
  function onboarding(c) {
    const j = S.jobs.find(x => x.id === c.jobId), drv = isDriver(j.title);
    return { id: 'ONB-' + pad(S.seq.onb++, 3), candidateId: c.id, name: c.name, email: c.email, phone: c.phone, title: drv ? 'Driver' : j.title, dept: j.dept, branch: j.branch, manager: j.manager, joining: c.joining, pay: c.offered, licence: c.licence, employeeId: '', tasks: TASKS(drv).map(([title, owner], i) => ({ id: 'T' + i, title, owner, done: false })), docs: DOCS(drv).map(label => ({ label, status: 'Pending' })) };
  }
  // Present, Late, On leave, Absent, Off, Not checked in, or '' when the person was not employed that day
  function dayStatus(e, key) {
    if (e.status !== 'Active' || e.joined > key || key < addDays(dayKey(S.seededAt, 'CCU'), -6)) return ''; // records start six days before the seed date
    const r = S.attendance.find(x => x.emp === e.id && x.day === key && x.start);
    if (r) { const d = new Date(Date.parse(r.start) + BRANCHES[e.branch].tz * 6e4); return !r.live && d.getUTCHours() * 60 + d.getUTCMinutes() > 495 ? 'Late' : 'Present'; }
    return onLeave(e, key) ? 'On leave' : shiftOn(e, key) === 'Off' ? 'Off' : key >= dayKey(now(), e.branch) ? 'Not checked in' : 'Absent';
  }
  const leaveDays = (e, from, to) => { let n = 0; for (let k = from; k <= to && n < 60; k = addDays(k, 1)) if (!e.off.includes(weekday(k))) n++; return n; };
  const leaveBalance = id => { const e = find('employees', id), sum = (t, st) => S.leave.filter(l => l.emp === id && l.type === t && l.status === st).reduce((n, l) => n + leaveDays(e, l.from, l.to), 0); return Object.entries(LEAVE).map(([type, quota]) => { const used = sum(type, 'Approved'); return { type, quota, used, pending: sum(type, 'Pending'), left: quota - used }; }); };

  /* ---------- payroll: one run per country and month, all amounts in minor units ---------- */
  const monthKey = t => dayKey(t === undefined ? now() : t, 'CCU').slice(0, 7);
  const runKey = c => c + ':' + monthKey();
  const staffIn = c => S.employees.filter(e => BRANCHES[e.branch].country === c && e.status === 'Active');
  function payslip(e, o = {}) {
    const inr = BRANCHES[e.branch].cur === 'INR', g = e.pay, R = Math.round, bonus = o.bonus || 0, lop = o.lop || 0, times = o.times || [];
    const basic = R(g * (inr ? .5 : .6)), house = R(g * (inr ? .2 : .25)), transport = inr ? 160000 : g - basic - house;
    const earn = [['Basic', basic], ['Housing allowance', house], [inr ? 'Conveyance' : 'Transport allowance', transport]]; if (inr) earn.push(['Special allowance', g - basic - house - transport]);
    const allow = times.reduce((n, t) => n + t.trip + t.halt, 0), ot = times.reduce((n, t) => n + t.ot, 0);
    if (allow) earn.push([`Trip and halt allowance (${times.length} trip${times.length === 1 ? '' : 's'})`, allow]); if (ot) earn.push([`Overtime (${ot} h)`, R(ot * g / 208 * 1.5)]); if (bonus) earn.push(['Bonus', bonus]);
    const gross = earn.reduce((n, x) => n + x[1], 0), ded = [];
    if (inr) { ded.push(['Provident fund (12%)', R(Math.min(basic, 1500000) * .12)], ['Professional tax', gross > 2500000 ? 20000 : gross > 1500000 ? 15000 : 0]); const tds = R(Math.max(0, g * 12 - 77500000) * .12 / 12); if (tds) ded.push(['Income tax (TDS)', tds]); }
    if (lop) ded.push([`Loss of pay (${lop} day${lop === 1 ? '' : 's'})`, R(g / 26 * lop)]);
    const off = ded.reduce((n, x) => n + x[1], 0);
    return { cur: BRANCHES[e.branch].cur, earn, ded, gross, off, net: gross - off, trips: times.map(t => t.shipmentId) };
  }
  const slipNow = e => payslip(e, Object.assign({ times: S.time.filter(t => t.emp === e.id && t.status === 'Approved' && !t.paid) }, S.adjust[e.id]));
  // draft figures until the run is approved, then the approved ones
  function payrun(c) {
    const done = S.payroll[runKey(c)], rows = done ? done.rows : staffIn(c).map(e => ({ emp: e.id, slip: slipNow(e) })), sum = f => rows.reduce((n, r) => n + f(r.slip), 0);
    return { done, rows, cur: c === 'India' ? 'INR' : 'AED', gross: sum(x => x.gross), net: sum(x => x.net), off: sum(x => x.off), extra: sum(x => x.earn.filter(l => /^(Trip|Overtime)/.test(l[0])).reduce((n, l) => n + l[1], 0)) };
  }
  function payslips(id) {
    const e = find('employees', id), out = [], [y, m] = monthKey().split('-').map(Number);
    for (const [k, r] of Object.entries(S.payroll)) { const row = r.rows.find(x => x.emp === id); if (row) out.push({ month: k.split(':')[1], slip: row.slip, live: true }); }
    for (let i = 1; i <= 5; i++) { const key = new Date(Date.UTC(y, m - 1 - i, 1)).toISOString().slice(0, 7); if (key >= e.joined.slice(0, 7) && !out.some(x => x.month === key)) out.push({ month: key, slip: payslip(e) }); }
    return out.sort((a, b) => a.month < b.month ? 1 : -1);
  }

  const shiftOn = (e, key) => e.roster[key] || (e.off.includes(weekday(key)) ? 'Off' : e.shift);
  const onLeave = (e, key) => S.leave.some(l => l.emp === e.id && l.status === 'Approved' && l.from <= key && key <= l.to);
  // Other staff keep clocking in as the demo clock moves, so attendance stays meaningful.
  // DRV-104 and DRV-112 only start duty from the driver app, because the story depends on it.
  const MANUAL = ['DRV-104', 'DRV-112'];
  function ensureDay(t, first) {
    S.employees.forEach(e => {
      const key = dayKey(t, e.branch), due = Date.parse(key + 'T08:00:00Z') - BRANCHES[e.branch].tz * 6e4 + (S.seq.att * 7 % 25) * 6e4; if (S.day[e.id] === key || (!first && t < due)) return; S.day[e.id] = key;
      const open = S.attendance.find(a => a.emp === e.id && a.state === 'OnDuty');
      if (open && open.live) return;
      if (open) { open.state = 'Completed'; open.end = iso(Date.parse(open.start) + 9 * H); }
      if (e.status !== 'Active' || onLeave(e, key) || shiftOn(e, key) === 'Off' || (!first && MANUAL.includes(e.id))) return;
      const st = Math.min(due, t);
      S.attendance.push({ id: 'ATT-' + pad(S.seq.att++, 4), emp: e.id, branch: e.branch, day: key, state: 'OnDuty', start: iso(st), end: null, source: 'Simulated check-in' });
    });
  }
  function tick(mins) { S.offset += mins * 6e4; ensureDay(now()); }

  function tripTime(id, s, status) {
    const st = LANES[s.lane].stops, hours = st.reduce((a, x) => a + x[2], 0), halts = st.filter(x => x[3]).length, inr = BRANCHES[s.branch].cur === 'INR';
    const days = halts + 1, a = s.assignments[s.assignments.length - 1];
    return { id, emp: a.emp, shipmentId: s.id, branch: s.branch, cur: BRANCHES[s.branch].cur, hours, days, ot: Math.max(0, hours - days * 8), trip: inr ? 180000 : 9000, halt: halts * (inr ? 60000 : 5000), status, at: s.deliveredAt || iso(now()), approvedBy: status === 'Approved' ? 'Nandini Rao' : null };
  }

  /* ---------- cross-cutting: audit, events, notifications ---------- */
  function audit(u, module, event, record, before, after, source) {
    S.audit.unshift({ id: 'AUD-' + pad(S.seq.audit++, 5), at: iso(now()), actor: u.name, role: u.role, module, event, record, before, after, source: source || (u.role === 'driver' ? 'Driver app' : u.role === 'customer' ? 'Customer link' : u.role === 'system' ? 'System' : 'Web') });
  }
  // drivers have their own inbox; office staff share the inbox of their role
  function inbox(id) { const e = find('employees', id), k = Object.keys(ROLES).find(x => ROLES[x].name === e.name); return e.title === 'Driver' ? ['driver:' + id, '#/driver'] : [k, '#/me/home']; }
  function notify(to, text, link) { S.notes.unshift({ id: 'N' + S.seq.note++, to, text, link, at: iso(now()), read: false }); }
  function activity(customerId, kind, text, ref, by, sent) { S.activities.push({ id: 'A' + S.seq.act++, customerId, at: iso(now()), kind, text, ref, by: by || 'System', sent: !!sent }); }

  // consumer -> handler(event) ; returns a short result string
  const CONSUMERS = {
    QuoteAccepted: { Logistics: ev => {
      const dup = S.shipments.find(s => s.quoteId === ev.payload.quoteId);
      if (dup) return 'Duplicate ignored; ' + dup.id + ' already linked';
      const q = find('quotes', ev.payload.quoteId), e = find('enquiries', q.enquiryId);
      const s = { id: 'SHP-2026-' + pad(S.seq.ship++, 5), quoteId: q.id, enquiryId: e.id, customerId: q.customerId, lane: e.lane, branch: e.branch, cargo: e.cargo, kg: e.kg, cbm: e.cbm, service: e.service, due: e.due, notes: e.notes, status: 'Draft', stop: 0, created: iso(now()), dispatchAt: null, assignments: [], log: [], pod: null, version: 1 };
      s.log.push({ status: 'Draft', at: iso(now()), note: 'Created from ' + q.id, loc: '', source: 'QuoteAccepted event', actor: 'System' });
      S.shipments.push(s); if (S.story.quoteId === q.id) S.story.shipmentId = s.id;
      audit({ name: 'System', role: 'system' }, 'Logistics', 'ShipmentCreated', s.id, null, { status: 'Draft', quoteId: q.id });
      notify('dispatcher', `${s.id} was created from ${q.id}. Plan its dispatch.`, '#/logistics/shipments/' + s.id);
      emit('ShipmentCreated', 'Shipment', s.id, { shipmentId: s.id, quoteId: q.id, customerId: q.customerId }, ev);
      return 'Created ' + s.id;
    } },
    ShipmentCreated: { CRM: ev => { activity(ev.payload.customerId, 'Shipment', ev.payload.shipmentId + ' created from ' + ev.payload.quoteId, ev.payload.shipmentId); return 'Customer timeline updated'; }, HRMS: () => 'Staffing demand recorded' },
    DriverAssigned: { HRMS: () => 'Assignment added to roster', 'Driver app': ev => { notify('driver:' + ev.payload.employeeId, 'New trip ' + ev.payload.shipmentId, '#/driver'); return 'Trip sent to ' + ev.payload.employeeId; } },
    AttendanceRecorded: { Logistics: ev => (notify('dispatcher', ev.payload.employeeId + ' is ' + (ev.payload.state === 'OnDuty' ? 'on duty' : 'off duty') + '.', '#/logistics/dispatch'), 'Driver readiness updated') },
    ShipmentMilestoneUpdated: { CRM: ev => { const s = find('shipments', ev.payload.shipmentId); activity(s.customerId, 'Shipment', `${s.id}: ${label(ev.payload.status)}${ev.payload.location ? ' at ' + ev.payload.location : ''}`, s.id, null, true); return 'Timeline updated; test message to customer'; } },
    PODSubmitted: { Logistics: ev => (notify('logmgr', 'Proof of delivery for ' + ev.payload.shipmentId + ' needs review.', '#/logistics/pod'), 'Added to POD review queue') },
    PODApproved: { CRM: ev => { const s = find('shipments', ev.payload.shipmentId); activity(s.customerId, 'Shipment', s.id + ' delivered to ' + s.pod.recipient, s.id, null, true); notify('crm', s.id + ' was delivered.', '#/crm/customers/' + s.customerId); return 'Customer timeline updated'; },
      Billing: ev => (notify('finance', ev.payload.shipmentId + ' is delivered and ready to invoice.', '#/logistics/invoices'), 'Ready to invoice') },
    TripTimeSubmitted: { HRMS: ev => (notify('hr', 'Trip time for ' + ev.payload.shipmentId + ' needs approval.', '#/hrms/payroll'), 'Added to approval queue') },
    TripTimeApproved: { HRMS: () => 'Payroll input created (preview only)' },
    CandidateHired: { Onboarding: ev => {
      const c = find('candidates', ev.payload.candidateId), dup = S.onboardings.find(o => o.candidateId === c.id); if (dup) return 'Duplicate ignored; ' + dup.id + ' already open';
      const o = onboarding(c); S.onboardings.unshift(o); audit({ name: 'System', role: 'system' }, 'HRMS', 'OnboardingStarted', o.id, null, { name: o.name, role: o.title }); return 'Opened ' + o.id;
    } },
    EmployeeActivated: { Payroll: () => 'Added to the next payroll run', Logistics: ev => { const e = find('employees', ev.payload.employeeId); if (e.title !== 'Driver') return 'No dispatch change'; notify('dispatcher', `${e.name} (${e.id}) joined the ${BRANCHES[e.branch].name} driver pool.`, '#/logistics/dispatch'); return 'Added to the driver pool'; } },
    LeaveDecided: { Logistics: ev => ev.payload.status === 'Approved' ? 'Driver availability updated' : 'No change', 'Driver app': ev => { const [to, link] = inbox(ev.payload.employeeId); if (to) notify(to, `Leave ${ev.payload.leaveId} was ${ev.payload.status.toLowerCase()}.`, link); return 'Employee notified'; } },
    PayrollApproved: { 'Driver app': ev => { S.payroll[ev.payload.runKey].rows.forEach(r => notify('driver:' + r.emp, 'Your payslip is ready.', '#/driver')); return 'Payslips published'; }, Finance: ev => (notify('finance', `Payroll for ${ev.payload.country} is approved. The bank file is ready.`, '#/hrms/payroll'), 'Bank file ready') },
    InvoiceIssued: { CRM: ev => { const v = find('invoices', ev.payload.invoiceId); activity(v.customerId, 'Invoice', v.id + ' issued for ' + v.shipmentId, v.shipmentId, null, true); return 'Customer timeline updated'; } },
    PaymentStatusChanged: { Billing: ev => {
        const v = find('invoices', ev.payload.invoiceId);
        if (v.attempts.some(a => a.ref === ev.payload.providerRef)) return 'Duplicate ignored; ' + ev.payload.providerRef + ' already applied';
        const before = v.state; v.state = ev.payload.paymentStatus; v.attempts.push({ ref: ev.payload.providerRef, ok: v.state === 'Succeeded', at: iso(now()) });
        audit({ name: 'Payment sandbox', role: 'system' }, 'Billing', 'PaymentStatusChanged', v.id, { state: before }, { state: v.state, ref: ev.payload.providerRef }, 'Webhook');
        notify('finance', `Test payment for ${v.id} ${v.state === 'Succeeded' ? 'succeeded' : 'failed'}.`, '#/logistics/invoices'); return 'Invoice is now ' + v.state;
      }, CRM: ev => { const v = find('invoices', ev.payload.invoiceId); activity(v.customerId, 'Payment', `Test payment for ${v.id} ${v.state === 'Succeeded' ? 'succeeded' : 'failed'}`, v.shipmentId); return 'Collection status updated'; } }
  };
  function deliver(ev) {
    ev.deliveries++;
    const results = [];
    for (const [name, fn] of Object.entries(CONSUMERS[ev.type] || {})) {
      const key = ev.id + ':' + name;
      if (S.processed[key]) { results.push([name, 'Duplicate ignored; event already processed']); continue; }
      S.processed[key] = 1; results.push([name, fn(ev)]);
    }
    ev.last = results; if (!ev.first) ev.first = results;
    return results;
  }
  function emit(type, aggType, aggId, payload, cause) {
    const ev = { id: 'evt-' + pad(S.seq.ev++, 5), type, version: 1, at: iso(now()), aggType, aggId, correlationId: (cause && cause.correlationId) || 'cor-' + aggId, causationId: cause ? cause.id : null, payload, deliveries: 0 };
    S.events.unshift(ev); deliver(ev); return ev;
  }

  function move(s, to, u, note, loc) {
    if (!NEXT[s.status].includes(to)) fail('INVALID_TRANSITION', `${s.id} is ${label(s.status).toLowerCase()}. It can move to: ${NEXT[s.status].map(x => label(x).toLowerCase()).join(', ') || 'nothing further'}.`);
    const before = s.status; s.status = to; s.version++;
    s.log.push({ status: to, at: iso(now()), note: note || '', loc: loc || '', source: u.role === 'driver' ? 'Driver app' : 'Web', actor: u.name });
    audit(u, 'Logistics', 'ShipmentStatusChanged', s.id, { status: before }, { status: to });
    return s;
  }
  const lane = s => LANES[s.lane];
  const active = s => ['Assigned', 'DriverAccepted', 'PickupInProgress', 'PickedUp', 'InTransit', 'Delayed', 'Exception', 'OutForDelivery', 'PODSubmitted'].includes(s.status);
  const current = s => s.assignments.filter(a => a.state !== 'Reassigned').slice(-1)[0] || null;

  // a planned time that has already passed is checked against today, because that is when the truck would leave
  const dispatchDay = s => dayKey(Math.max(Date.parse(s.dispatchAt || iso(now())), now()), s.branch);
  function eligibility(empId, s) {
    const e = find('employees', empId), key = dispatchDay(s), codes = [], warn = [];
    if (e.status !== 'Active') codes.push('EMPLOYEE_INACTIVE');
    if (e.docs.some(d => d.expires < key)) codes.push('DOCUMENT_EXPIRED');
    else if (e.docs.some(d => d.expires < addDays(key, 30))) warn.push('Document expires within 30 days');
    if (onLeave(e, key)) codes.push('ON_APPROVED_LEAVE');
    if (e.branch !== s.branch) codes.push('BRANCH_MISMATCH');
    if (shiftOn(e, key) === 'Off' || S.shipments.some(x => x.id !== s.id && active(x) && (current(x) || {}).emp === e.id)) codes.push('SHIFT_CONFLICT');
    return { employeeId: e.id, eligible: !codes.length, reasonCodes: codes, warnings: warn, evaluatedAt: iso(now()) };
  }
  function vehicleCheck(vid, s) {
    const v = find('vehicles', vid);
    if (v.state !== 'Available') return 'In maintenance';
    if (v.branch !== s.branch) return 'Based in ' + BRANCHES[v.branch].name;
    if (v.cap < s.kg) return `Capacity ${v.cap.toLocaleString('en-IN')} kg is below the load`;
    if (S.shipments.some(x => x.id !== s.id && active(x) && (current(x) || {}).veh === vid)) return 'On another trip';
    return '';
  }

  /* ---------- commands ---------- */
  const need = (u, p) => can(u, p) || fail('PERMISSION_DENIED', `${ROLES[u.role].label} cannot do this.`);
  const req = (o, map) => { for (const k in map) if (o[k] === undefined || o[k] === null || String(o[k]).trim() === '') fail('VALIDATION', map[k] + ' is required.'); };
  function driverTrip(u, id) {
    need(u, 'driver'); const s = find('shipments', id), a = current(s);
    if (!a || a.emp !== u.emp) fail('PERMISSION_DENIED', 'This trip is not assigned to you.');
    return s;
  }
  const onDuty = emp => S.attendance.find(a => a.emp === emp && a.state === 'OnDuty');
  const mustDuty = u => onDuty(u.emp) || fail('NOT_ON_DUTY', 'Start duty before you update a trip.');
  const milestone = (s, loc, note) => emit('ShipmentMilestoneUpdated', 'Shipment', s.id, { shipmentId: s.id, status: s.status, location: loc || '', notes: note || '' });

  // a quote that can no longer be accepted
  const dead = q => q.status === 'Rejected' || (['Draft', 'Sent', 'Viewed'].includes(q.status) && Date.parse(q.validTill) < now());
  const CMD = {
    createLead(u, a) {
      need(u, 'crm.write'); req(a, { company: 'Company', contact: 'Contact name' });
      const l = { id: 'LD-' + pad(S.seq.lead++, 3), company: a.company.trim(), contact: a.contact.trim(), email: a.email || '', phone: a.phone || '', source: a.source || 'Website', status: 'New', owner: u.name, branch: a.branch || 'CCU', need: a.need || '', created: iso(now()) };
      S.leads.push(l); if (!S.story.leadId) S.story.leadId = l.id; audit(u, 'CRM', 'LeadCreated', l.id, null, { company: l.company }); tick(3); return l;
    },
    leadStatus(u, a) { need(u, 'crm.write'); const l = find('leads', a.id); if (l.status === 'Converted') fail('INVALID_TRANSITION', 'This lead is already a customer.'); audit(u, 'CRM', 'LeadStatusChanged', l.id, { status: l.status }, { status: a.status }); l.status = a.status; return l; },
    convertLead(u, a) {
      need(u, 'crm.write'); const l = find('leads', a.id); if (l.customerId) return find('customers', l.customerId);
      const c = { id: 'CUS-' + pad(S.seq.cust++, 3), name: l.company, contact: l.contact, email: l.email, phone: l.phone, branch: l.branch, since: iso(now()) };
      S.customers.push(c); l.status = 'Converted'; l.customerId = c.id; if (S.story.leadId === l.id) S.story.customerId = c.id;
      audit(u, 'CRM', 'LeadConverted', l.id, { status: 'New' }, { status: 'Converted', customerId: c.id }); activity(c.id, 'Account', 'Customer account created from ' + l.id, l.id, u.name); tick(2); return c;
    },
    createEnquiry(u, a) {
      need(u, 'crm.write'); req(a, { customerId: 'Customer', lane: 'Lane', cargo: 'Cargo', kg: 'Weight', due: 'Delivery date' });
      const ln = LANES[a.lane] || fail('VALIDATION', 'Choose a lane.'); if (!(+a.kg > 0)) fail('VALIDATION', 'Weight must be more than zero.');
      const e = { id: 'ENQ-2026-' + pad(S.seq.enq++, 4), customerId: a.customerId, lane: a.lane, branch: ln.branch, cargo: a.cargo, kg: +a.kg, cbm: +a.cbm || 0, service: a.service || 'Full truck load', due: a.due, notes: a.notes || '', status: 'Open', created: iso(now()) };
      S.enquiries.push(e); if (S.story.customerId === e.customerId && !S.story.enquiryId) S.story.enquiryId = e.id;
      audit(u, 'CRM', 'EnquiryCreated', e.id, null, { lane: e.lane, kg: e.kg }); activity(e.customerId, 'Enquiry', `${e.id}: ${e.cargo}, ${ln.from} to ${ln.to}`, e.id, u.name); tick(5); return e;
    },
    createQuote(u, a) {
      need(u, 'crm.write'); const e = find('enquiries', a.enquiryId), lines = (a.lines || []).filter(l => l[0] && l[1] > 0).map(l => [l[0], Math.round(l[1])]);
      if (!lines.length) fail('VALIDATION', 'Add at least one charge.');
      const q = { id: 'QT-2026-' + pad(S.seq.quote++, 4), enquiryId: e.id, customerId: e.customerId, branch: e.branch, cur: BRANCHES[e.branch].cur, lines, total: lines.reduce((x, l) => x + l[1], 0), terms: a.terms || 'Payment within 15 days of invoice', validTill: iso(now() + (+a.validDays || 10) * DAY), status: 'Draft', created: iso(now()) };
      S.quotes.push(q); e.status = 'Quoted'; if (S.story.enquiryId === e.id && (!S.story.quoteId || dead(find('quotes', S.story.quoteId)))) S.story.quoteId = q.id; audit(u, 'CRM', 'QuoteCreated', q.id, null, { total: q.total, currency: q.cur }); tick(5); return q;
    },
    sendQuote(u, a) { need(u, 'crm.write'); const q = find('quotes', a.id); if (q.status !== 'Draft') fail('INVALID_TRANSITION', 'Only a draft quote can be sent.'); q.status = 'Sent'; audit(u, 'CRM', 'QuoteSent', q.id, { status: 'Draft' }, { status: 'Sent' }); activity(q.customerId, 'Quote', q.id + ' sent to customer', q.id, u.name, true); tick(20); return q; },
    decideQuote(u, a) {
      const q = find('quotes', a.id); if (u.role === 'customer') { if (u.customerId !== q.customerId) fail('PERMISSION_DENIED', 'This link does not cover that quote.'); } else need(u, 'crm.write');
      if (q.status === 'Accepted' && a.accept) return q; // safe retry
      if (!['Sent', 'Viewed'].includes(q.status)) fail('INVALID_TRANSITION', `This quote is ${q.status.toLowerCase()}. Only a sent quote can be decided.`);
      if (Date.parse(q.validTill) < now()) fail('QUOTE_EXPIRED', 'This quote has passed its validity date.');
      const before = q.status; q.status = a.accept ? 'Accepted' : 'Rejected'; q.decidedAt = iso(now()); q.via = u.role === 'customer' ? 'Customer link' : 'Recorded by ' + u.name;
      audit(u, 'CRM', a.accept ? 'QuoteAccepted' : 'QuoteRejected', q.id, { status: before }, { status: q.status }); activity(q.customerId, 'Quote', q.id + ' ' + q.status.toLowerCase() + (a.accept ? '' : a.reason ? ': ' + a.reason : ''), q.id, u.name);
      if (a.accept) { const e = find('enquiries', q.enquiryId); emit('QuoteAccepted', 'Quote', q.id, { quoteId: q.id, customerId: q.customerId, branchId: q.branch, lane: e.lane, cargo: e.cargo, amountMinor: q.total, currency: q.cur }); }
      notify('crm', `${q.id} was ${q.status.toLowerCase()}.`, '#/crm/quotes/' + q.id); tick(4); return q;
    },
    logActivity(u, a) { need(u, 'crm.write'); req(a, { text: 'Note' }); activity(a.customerId, a.kind || 'Note', a.text, '', u.name); tick(1); },
    createTicket(u, a) { need(u, 'crm.write'); req(a, { subject: 'Subject' }); const t = { id: 'TKT-' + pad(S.seq.tick++, 3), customerId: a.customerId, shipmentId: a.shipmentId || '', subject: a.subject, status: 'Open', at: iso(now()), by: u.name }; S.tickets.push(t); audit(u, 'CRM', 'TicketCreated', t.id, null, { shipment: t.shipmentId }); activity(a.customerId, 'Ticket', t.id + ': ' + t.subject, t.id, u.name); if (t.shipmentId) notify('dispatcher', `${t.id} raised on ${t.shipmentId}: ${t.subject}`, '#/logistics/shipments/' + t.shipmentId); return t; },
    closeTicket(u, a) { need(u, 'crm.write'); const t = find('tickets', a.id); t.status = 'Resolved'; audit(u, 'CRM', 'TicketResolved', t.id, { status: 'Open' }, { status: 'Resolved' }); activity(t.customerId, 'Ticket', t.id + ' resolved', t.id, u.name); },

    plan(u, a) {
      need(u, 'ship.plan'); const s = find('shipments', a.id); req(a, { dispatchAt: 'Dispatch time' });
      if (Date.parse(a.dispatchAt) < now() - H) fail('VALIDATION', 'Choose a dispatch time that is not in the past.');
      s.dispatchAt = a.dispatchAt; if (a.instructions) s.instructions = a.instructions; move(s, 'ReadyForDispatch', u, 'Dispatch window planned'); tick(5); return s;
    },
    assign(u, a) {
      need(u, 'ship.assign'); const s = find('shipments', a.id); req(a, { emp: 'Driver', veh: 'Vehicle' });
      const cur = current(s); if (cur && s.status === 'Assigned' && cur.emp === a.emp && cur.veh === a.veh) return s; // safe retry
      const el = eligibility(a.emp, s); let note = '';
      if (!el.eligible) {
        const hard = el.reasonCodes.filter(c => !OVERRIDABLE.includes(c));
        if (hard.length) { fail('DRIVER_INELIGIBLE', `${a.emp} cannot be assigned: ${hard.map(c => REASONS[c].toLowerCase()).join('; ')}. HR has to resolve this.`); }
        if (!can(u, 'ship.override')) fail('DRIVER_INELIGIBLE', `${a.emp} is not eligible. A Logistics Manager can override this with a reason.`);
        if (!a.reason) fail('OVERRIDE_REASON', 'Give a reason for the override. It will be recorded in the audit log.');
        note = ' (override: ' + a.reason + ')'; audit(u, 'Logistics', 'EligibilityOverridden', s.id, { reasonCodes: el.reasonCodes }, { driver: a.emp, reason: a.reason });
      }
      const vc = vehicleCheck(a.veh, s); if (vc) fail('VEHICLE_UNAVAILABLE', `${a.veh}: ${vc}.`);
      if (cur) cur.state = 'Reassigned';
      const asg = { id: 'ASG-' + S.seq.asg++, emp: a.emp, veh: a.veh, state: 'Assigned', by: u.name, at: iso(now()) };
      move(s, 'Assigned', u, a.emp + ' with ' + a.veh + note); s.assignments.push(asg);
      audit(u, 'Logistics', cur ? 'DriverReassigned' : 'DriverAssigned', s.id, cur ? { driver: cur.emp, vehicle: cur.veh } : null, { driver: a.emp, vehicle: a.veh });
      emit('DriverAssigned', 'Shipment', s.id, { shipmentId: s.id, assignmentId: asg.id, employeeId: a.emp, vehicleId: a.veh, dispatchAt: s.dispatchAt }); tick(10); return s;
    },
    startDuty(u) {
      need(u, 'driver'); if (onDuty(u.emp)) return onDuty(u.emp);
      const e = find('employees', u.emp), key = dayKey(now(), e.branch); if (e.status !== 'Active') fail('EMPLOYEE_INACTIVE', 'This employee record is not active.');
      let r = S.attendance.find(x => x.emp === e.id && x.day === key && x.state === 'NotStarted');
      if (!r) { r = { id: 'ATT-' + pad(S.seq.att++, 4), emp: e.id, branch: e.branch, day: key }; S.attendance.push(r); }
      Object.assign(r, { state: 'OnDuty', start: iso(now()), end: null, source: 'Driver app, simulated location', live: true });
      audit(u, 'HRMS', 'DutyStarted', r.id, { state: 'NotStarted' }, { state: 'OnDuty' }); emit('AttendanceRecorded', 'Attendance', r.id, { employeeId: e.id, state: 'OnDuty', dutyStartAt: r.start }); tick(5); return r;
    },
    endDuty(u) {
      need(u, 'driver'); const r = mustDuty(u); if (S.shipments.some(s => (current(s) || {}).emp === u.emp && ['PickupInProgress', 'PickedUp', 'InTransit', 'Delayed', 'OutForDelivery'].includes(s.status))) fail('TRIP_ACTIVE', 'Finish the active trip before you end duty.');
      r.state = 'Completed'; r.end = iso(now()); r.live = false; audit(u, 'HRMS', 'DutyEnded', r.id, { state: 'OnDuty' }, { state: 'Completed' }); emit('AttendanceRecorded', 'Attendance', r.id, { employeeId: u.emp, state: 'Completed' }); return r;
    },
    acceptTrip(u, a) { const s = driverTrip(u, a.id); mustDuty(u); move(s, 'DriverAccepted', u, 'Trip accepted'); current(s).state = 'Accepted'; notify('dispatcher', u.emp + ' accepted ' + s.id + '.', '#/logistics/shipments/' + s.id); tick(30); return s; },
    arrivePickup(u, a) { const s = driverTrip(u, a.id); mustDuty(u); move(s, 'PickupInProgress', u, 'Arrived at pickup', lane(s).from); tick(35); return s; },
    confirmPickup(u, a) { const s = driverTrip(u, a.id); mustDuty(u); if (!a.checked) fail('VALIDATION', 'Complete every pickup check first.'); s.stop = 0; move(s, 'PickedUp', u, 'Goods loaded, counted and scanned', lane(s).from); milestone(s, lane(s).from); tick(10); return s; },
    depart(u, a) { const s = driverTrip(u, a.id); mustDuty(u); if (s.status !== 'PickedUp') fail('INVALID_TRANSITION', 'Confirm pickup before you leave.'); move(s, 'InTransit', u, 'Left ' + lane(s).from, lane(s).from); milestone(s, lane(s).from); return s; },
    checkpoint(u, a) {
      const s = driverTrip(u, a.id); mustDuty(u); const st = lane(s).stops; if (s.status !== 'InTransit') fail('INVALID_TRANSITION', `${s.id} is ${label(s.status).toLowerCase()}, so a checkpoint cannot be added.`);
      if (s.stop >= st.length - 2) fail('INVALID_TRANSITION', 'Last checkpoint reached. Start the delivery leg.');
      const n = st[s.stop + 1]; tick(n[2] * 60); s.stop++; move(s, 'InTransit', u, 'Reached ' + n[0] + (n[3] ? `, ${n[3]} hour rest halt planned` : ''), n[0]); milestone(s, n[0]); if (n[3]) tick(n[3] * 60); return s;
    },
    incident(u, a) {
      const s = driverTrip(u, a.id); req(a, { text: 'Description' }); const exc = a.type !== 'Delay';
      move(s, exc ? 'Exception' : 'Delayed', u, a.text, lane(s).stops[s.stop][0]);
      S.exceptions.unshift({ id: 'EXC-' + pad(S.seq.exc++, 3), shipmentId: s.id, branch: s.branch, type: a.type, text: a.text, status: 'Open', at: iso(now()), by: u.emp });
      milestone(s, lane(s).stops[s.stop][0], a.text); notify('dispatcher', `${a.type} on ${s.id}: ${a.text}`, '#/logistics/exceptions'); tick(20); return s;
    },
    resolve(u, a) {
      const s = u.role === 'driver' ? driverTrip(u, a.id) : (need(u, 'exc.manage'), find('shipments', a.id)); move(s, 'InTransit', u, a.note || 'Back on the move', lane(s).stops[s.stop][0]);
      S.exceptions.filter(x => x.shipmentId === s.id && x.status === 'Open').forEach(x => { x.status = 'Resolved'; x.resolvedBy = u.name; }); milestone(s, lane(s).stops[s.stop][0]); return s;
    },
    outForDelivery(u, a) { const s = driverTrip(u, a.id); mustDuty(u); const st = lane(s).stops; if (s.status === 'InTransit' && s.stop < st.length - 2) fail('INVALID_TRANSITION', 'Pass the remaining checkpoints first.'); const n = st[st.length - 1]; if (s.status === 'InTransit') tick(n[2] * 60); move(s, 'OutForDelivery', u, 'Arrived in ' + n[0], n[0]); s.stop = st.length - 1; milestone(s, n[0]); tick(25); return s; },
    submitPod(u, a) {
      const s = driverTrip(u, a.id); if (a.key && S.processed['pod:' + a.key]) return s; // safe retry
      req(a, { recipient: 'Recipient name' }); if (!a.sig) fail('VALIDATION', 'Ask the recipient to sign.'); if (!a.photo) fail('VALIDATION', 'Add a delivery photo.');
      move(s, 'PODSubmitted', u, 'Received by ' + a.recipient, lane(s).to);
      s.pod = { id: 'POD-' + s.id.slice(-3) + '-' + s.version, recipient: a.recipient, at: iso(now()), sig: a.sig, photo: a.photo, notes: a.notes || '', state: 'Submitted', by: u.emp, loc: lane(s).to }; if (a.key) S.processed['pod:' + a.key] = 1;
      emit('PODSubmitted', 'POD', s.pod.id, { shipmentId: s.id, podId: s.pod.id, recipient: a.recipient, approvalState: 'Submitted' }); tick(15); return s;
    },
    reviewPod(u, a) {
      need(u, 'pod.review'); const s = find('shipments', a.id); if (!s.pod || s.pod.state !== 'Submitted') fail('INVALID_TRANSITION', 'There is no proof of delivery waiting for review.');
      if (!a.ok) { req(a, { reason: 'Reason' }); s.pod.state = 'Rejected'; s.pod.reason = a.reason; move(s, 'OutForDelivery', u, 'POD rejected: ' + a.reason); notify('driver:' + current(s).emp, `POD for ${s.id} was rejected: ${a.reason}`, '#/driver'); return s; }
      s.pod.state = 'Approved'; s.pod.reviewer = u.name; s.deliveredAt = s.pod.at; move(s, 'Delivered', u, 'POD approved'); current(s).state = 'Completed';
      const ev = emit('PODApproved', 'POD', s.pod.id, { shipmentId: s.id, podId: s.pod.id });
      const t = tripTime('TT-' + pad(S.seq.time++ + 10, 3), s, 'Pending'); S.time.push(t); emit('TripTimeSubmitted', 'TripTime', t.id, { employeeId: t.emp, shipmentId: s.id, hours: t.hours }, ev); tick(10); return s;
    },
    issueInvoice(u, a) {
      need(u, 'inv.write'); const s = find('shipments', a.id), ex = S.invoices.find(i => i.shipmentId === s.id); if (ex) return ex;
      if (!['Delivered', 'Closed'].includes(s.status)) fail('INVALID_TRANSITION', 'Invoice after the proof of delivery is approved.');
      const q = find('quotes', s.quoteId), v = { id: 'INV-2026-' + pad(S.seq.inv++, 4), shipmentId: s.id, customerId: s.customerId, branch: s.branch, cur: q.cur, total: q.total, state: 'Pending', issued: iso(now()), attempts: [] };
      S.invoices.push(v); audit(u, 'Billing', 'InvoiceIssued', v.id, null, { amountMinor: v.total, currency: v.cur, shipment: s.id }); emit('InvoiceIssued', 'Invoice', v.id, { invoiceId: v.id, shipmentId: s.id, customerId: s.customerId, amountMinor: v.total, currency: v.cur }); tick(30); return v;
    },
    pay(u, a) {
      const v = find('invoices', a.id); if (u.role === 'customer') { if (u.customerId !== v.customerId) fail('PERMISSION_DENIED', 'This link does not cover that invoice.'); } else need(u, 'inv.write');
      if (v.state === 'Succeeded') return v;
      emit('PaymentStatusChanged', 'Invoice', v.id, { invoiceId: v.id, shipmentId: v.shipmentId, paymentStatus: a.ok ? 'Succeeded' : 'Failed', providerRef: 'SBX-' + (9200 + S.seq.ev) }); tick(5); return v;
    },
    closeJob(u, a) { need(u, 'ship.close'); const s = find('shipments', a.id); if (!S.invoices.some(i => i.shipmentId === s.id)) fail('INVALID_TRANSITION', 'Issue the invoice before you close the job.'); move(s, 'Closed', u, 'Job closed'); activity(s.customerId, 'Shipment', s.id + ' closed', s.id, u.name); return s; },
    cancel(u, a) { need(u, 'ship.plan'); req(a, { reason: 'Reason' }); return move(find('shipments', a.id), 'Cancelled', u, a.reason); },

    renewDoc(u, a) { need(u, 'hr.write'); const e = find('employees', a.emp), d = e.docs[a.i]; req(a, { expires: 'New expiry date' }); audit(u, 'HRMS', 'DocumentUpdated', e.id, { document: d.type, expires: d.expires }, { expires: a.expires }); d.expires = a.expires; return e; },
    employeeStatus(u, a) { need(u, 'hr.write'); const e = find('employees', a.emp); audit(u, 'HRMS', 'EmploymentStatusChanged', e.id, { status: e.status }, { status: a.status }); e.status = a.status; return e; },
    setShift(u, a) { need(u, 'hr.write'); const e = find('employees', a.emp), cur = shiftOn(e, a.day), nx = { Day: 'Night', Night: 'Off', Off: 'Day' }[cur]; e.roster[a.day] = nx; audit(u, 'HRMS', 'RosterChanged', e.id, { day: a.day, shift: cur }, { shift: nx }); return e; },
    requestLeave(u, a) {
      const self = !!u.emp && (!a.emp || a.emp === u.emp); if (!self) need(u, 'hr.write'); const id = self ? u.emp : a.emp; req(a, { from: 'From', to: 'To' }); if (a.to < a.from) fail('VALIDATION', 'The end date is before the start date.');
      const e = find('employees', id), type = LEAVE[a.type] ? a.type : 'Casual', days = leaveDays(e, a.from, a.to), b = leaveBalance(id).find(x => x.type === type);
      if (!days) fail('VALIDATION', 'Those dates are already weekly days off.'); if (days > b.left - b.pending) fail('LEAVE_BALANCE', `Only ${Math.max(0, b.left - b.pending)} ${type.toLowerCase()} leave days are left. This request needs ${days}.`);
      if (S.leave.some(l => l.emp === id && l.status !== 'Rejected' && l.from <= a.to && a.from <= l.to)) fail('VALIDATION', 'There is already a request for those dates.');
      const l = { id: 'LV-' + pad(S.seq.leave++, 3), emp: id, type, from: a.from, to: a.to, reason: a.reason || '', status: 'Pending', applied: dayKey(now(), e.branch), by: '' };
      S.leave.push(l); audit(u, 'HRMS', 'LeaveRequested', l.id, null, { employee: id, type, from: l.from, to: l.to }); if (self) notify('hr', `${e.name} asked for ${days} day${days === 1 ? '' : 's'} of ${type.toLowerCase()} leave.`, '#/hrms/leave'); return l;
    },
    decideLeave(u, a) { need(u, 'hr.write'); const l = find('leave', a.id); if (l.status !== 'Pending') fail('INVALID_TRANSITION', 'This request is already decided.'); l.status = a.ok ? 'Approved' : 'Rejected'; l.by = u.name; audit(u, 'HRMS', 'LeaveDecided', l.id, { status: 'Pending' }, { status: l.status }); emit('LeaveDecided', 'Leave', l.id, { leaveId: l.id, employeeId: l.emp, status: l.status }); return l; },
    correctAttendance(u, a) { need(u, 'hr.write'); req(a, { start: 'Start time', reason: 'Reason' }); const r = find('attendance', a.id), before = { start: r.start, state: r.state }; r.start = a.start; if (r.state === 'NotStarted') r.state = 'OnDuty'; r.source = 'Corrected by ' + u.name; r.reason = a.reason; audit(u, 'HRMS', 'AttendanceCorrected', r.id, before, { start: r.start, reason: a.reason }); return r; },
    approveTime(u, a) { need(u, 'time.approve'); const t = find('time', a.id); if (t.status === 'Approved') return t; const before = { hours: t.hours, ot: t.ot, status: t.status }; if (a.hours !== undefined) { if (!(+a.hours > 0) || +a.ot < 0) fail('VALIDATION', 'Enter valid hours.'); t.hours = +a.hours; t.ot = +a.ot; } t.status = 'Approved'; t.approvedBy = u.name; audit(u, 'HRMS', 'TripTimeApproved', t.id, before, { hours: t.hours, ot: t.ot, status: 'Approved' }); emit('TripTimeApproved', 'TripTime', t.id, { employeeId: t.emp, shipmentId: t.shipmentId, hours: t.hours, approvedBy: u.name }); return t; },

    requestReg(u, a) {
      if (!u.emp) need(u, 'driver'); req(a, { day: 'Date', start: 'Start time', end: 'End time', reason: 'Reason' }); const e = find('employees', u.emp), t = hm => iso(Date.parse(a.day + 'T' + hm + ':00Z') - BRANCHES[e.branch].tz * 6e4);
      if (a.day >= dayKey(now(), e.branch)) fail('VALIDATION', 'Choose a day before today.'); if (a.end <= a.start) fail('VALIDATION', 'The end time is before the start time.');
      if (S.regs.some(x => x.emp === e.id && x.day === a.day && x.status === 'Pending')) fail('VALIDATION', 'A request for that day is already waiting.');
      const x = { id: 'REG-' + pad(S.seq.reg++, 3), emp: e.id, branch: e.branch, day: a.day, start: t(a.start), end: t(a.end), reason: a.reason, status: 'Pending', by: '' }; S.regs.unshift(x); audit(u, 'HRMS', 'RegularisationRequested', x.id, null, { day: x.day }); notify('hr', e.name + ' asked to correct attendance.', '#/hrms/attendance'); return x;
    },
    decideReg(u, a) {
      need(u, 'hr.write'); const x = find('regs', a.id); if (x.status !== 'Pending') fail('INVALID_TRANSITION', 'This request is already decided.'); x.status = a.ok ? 'Approved' : 'Rejected'; x.by = u.name;
      if (a.ok) { let r = S.attendance.find(y => y.emp === x.emp && y.day === x.day); if (!r) { r = { id: 'ATT-' + pad(S.seq.att++, 4), emp: x.emp, branch: x.branch, day: x.day }; S.attendance.push(r); } Object.assign(r, { state: 'Completed', start: x.start, end: x.end, live: false, source: 'Regularised, ' + x.id }); }
      audit(u, 'HRMS', 'RegularisationDecided', x.id, { status: 'Pending' }, { status: x.status }); notify('driver:' + x.emp, `Your attendance request for ${x.day} was ${x.status.toLowerCase()}.`, '#/driver'); return x;
    },

    createJob(u, a) { need(u, 'ats.write'); req(a, { title: 'Job title' }); const d = DEPTS.find(x => x[0] === a.dept) || DEPTS[0], j = { id: 'JOB-' + pad(S.seq.job++, 3), title: a.title.trim(), dept: d[0], branch: a.branch, openings: Math.max(1, +a.openings || 1), band: a.band || 'To be discussed', status: 'Open', summary: a.summary || `Join the ${d[0].toLowerCase()} team in ${BRANCHES[a.branch].name}.`, type: 'Full-time', manager: d[1], posted: dayKey(now(), a.branch) }; S.jobs.unshift(j); audit(u, 'HRMS', 'JobPublished', j.id, null, { title: j.title, branch: j.branch }); return j; },
    toggleJob(u, a) { need(u, 'ats.write'); const j = find('jobs', a.id), was = j.status; j.status = was === 'Open' ? 'Paused' : 'Open'; audit(u, 'HRMS', 'JobStatusChanged', j.id, { status: was }, { status: j.status }); return j; },
    applyJob(u, a) {
      req(a, { name: 'Full name', email: 'Email', phone: 'Phone' }); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a.email)) fail('VALIDATION', 'Enter a valid email address.'); const j = find('jobs', a.jobId); if (j.status !== 'Open') fail('INVALID_TRANSITION', 'This job is not open for applications.');
      if (isDriver(j.title)) req(a, { licence: 'Licence expiry date' }); if (S.candidates.some(c => c.jobId === j.id && c.email.toLowerCase() === a.email.trim().toLowerCase())) fail('DUPLICATE', 'We already have your application for this job.');
      const c = { id: 'CAN-' + S.seq.cand++, name: a.name.trim(), email: a.email.trim(), phone: a.phone, jobId: j.id, stage: 'Applied', exp: Math.max(0, +a.exp || 0), current: a.current || 'Not stated', notice: a.notice || 'Immediate', ask: Math.round((+a.ask || 0) * 100), rating: 0, source: 'Careers page', applied: dayKey(now(), j.branch), licence: a.licence || '', score: {}, slot: '', notes: '', offered: 0, joining: '' };
      S.candidates.unshift(c); audit({ name: c.name, role: 'applicant' }, 'HRMS', 'ApplicationReceived', c.id, null, { job: j.id }, 'Careers page'); notify('hr', `${c.name} applied for ${j.title.toLowerCase()} in ${BRANCHES[j.branch].name}.`, '#/hrms/recruitment'); return c;
    },
    updateCandidate(u, a) {
      const c = find('candidates', a.id); if (a.score) { need(u, 'ats.score'); Object.assign(c.score, a.score); const v = Object.values(c.score); c.rating = Math.round(v.reduce((x, y) => x + y, 0) / v.length); audit(u, 'HRMS', 'CandidateScored', c.id, null, { ...c.score }); }
      if (a.notes !== undefined) { need(u, 'ats.score'); c.notes = a.notes; } for (const k of ['slot', 'joining', 'offered']) if (a[k] !== undefined) { need(u, 'ats.write'); c[k] = k === 'offered' ? Math.max(0, Math.round(+a[k] * 100) || 0) : a[k]; } return c;
    },
    advance(u, a) {
      need(u, 'ats.write'); const c = find('candidates', a.id), i = STAGES.indexOf(c.stage), to = STAGES[i + 1] || fail('INVALID_TRANSITION', c.name + ' is already hired.'), b = find('jobs', c.jobId).branch, today = dayKey(now(), b);
      if (to === 'Offer' || to === 'Hired') { c.offered = c.offered || c.ask; c.joining = c.joining || addDays(today, 7); if (!(c.offered > 0)) fail('VALIDATION', 'Enter the monthly pay you are offering first.'); }
      audit(u, 'HRMS', 'CandidateMoved', c.id, { stage: c.stage }, { stage: to }); c.stage = to; if (to === 'Hired') emit('CandidateHired', 'Candidate', c.id, { candidateId: c.id, jobId: c.jobId }); return c;
    },
    decline(u, a) { need(u, 'ats.write'); const c = find('candidates', a.id); if (c.stage === 'Hired') fail('INVALID_TRANSITION', 'A hired candidate cannot be declined.'); c.stage = 'Declined'; audit(u, 'HRMS', 'CandidateDeclined', c.id, null, { stage: 'Declined' }); return c; },
    onbTask(u, a) { need(u, 'ats.write'); const o = find('onboardings', a.id); if (o.employeeId) fail('INVALID_TRANSITION', 'This onboarding is complete.'); const t = o.tasks.find(x => x.id === a.task); t.done = !t.done; audit(u, 'HRMS', 'OnboardingTaskChanged', o.id, null, { task: t.title, done: t.done }); return o; },
    onbAddTask(u, a) { need(u, 'ats.write'); req(a, { title: 'Task' }); const o = find('onboardings', a.id); o.tasks.push({ id: 'T' + o.tasks.length, title: a.title, owner: a.owner || 'HR', done: false }); return o; },
    onbDoc(u, a) { need(u, 'ats.write'); const o = find('onboardings', a.id), d = o.docs[a.i], was = d.status; d.status = { Pending: 'Uploaded', Uploaded: 'Verified', Verified: 'Verified' }[was]; audit(u, 'HRMS', 'OnboardingDocument', o.id, { document: d.label, status: was }, { status: d.status }); return o; },
    activate(u, a) {
      need(u, 'ats.write'); const o = find('onboardings', a.id); if (o.employeeId) return find('employees', o.employeeId); const drv = o.title === 'Driver', bad = o.docs.filter(d => d.status !== 'Verified'), today = dayKey(now(), o.branch);
      if (bad.length) fail('DOCUMENTS_PENDING', `Verify ${bad.map(d => d.label.toLowerCase()).join(', ')} before activation.`); if (drv && (!o.licence || o.licence < today)) fail('DOCUMENT_EXPIRED', 'The driving licence has expired. It must be renewed first.');
      const pre = drv ? 'DRV-' : 'EMP-', n = Math.max(...S.employees.filter(e => e.id.startsWith(pre) && (!drv || e.branch === o.branch)).map(e => +e.id.slice(4))) + 1; // drivers are numbered per branch
      const e = { id: pre + pad(n, 3), name: o.name, title: o.title, dept: o.dept, branch: o.branch, status: 'Active', joined: today, shift: 'Day', off: [weekday(addDays(today, 6))], roster: {}, pay: o.pay, docs: drv ? [{ type: 'Driving licence (heavy goods)', expires: o.licence }, { type: 'Medical fitness', expires: addDays(today, 365) }] : [] };
      S.employees.push(e); o.employeeId = e.id; o.tasks.forEach(t => { t.done = true; }); audit(u, 'HRMS', 'EmployeeActivated', e.id, null, { name: e.name, branch: e.branch, onboarding: o.id }); emit('EmployeeActivated', 'Employee', e.id, { employeeId: e.id, branch: e.branch }); return e;
    },

    adjustPay(u, a) { need(u, 'pay.run'); const e = find('employees', a.emp); if (S.payroll[runKey(BRANCHES[e.branch].country)]) fail('INVALID_TRANSITION', 'This month is already approved.'); S.adjust[e.id] = { bonus: Math.max(0, Math.round(+a.bonus * 100) || 0), lop: Math.min(26, Math.max(0, +a.lop || 0)) }; audit(u, 'HRMS', 'PayrollAdjusted', e.id, null, { ...S.adjust[e.id] }); return e; },
    runPayroll(u, a) {
      need(u, 'pay.run'); if (!staffIn(a.country).length) fail('NOT_FOUND', 'No active employees in ' + a.country + '.'); const k = runKey(a.country); if (S.payroll[k]) return S.payroll[k]; // safe retry
      const p = payrun(a.country); S.payroll[k] = { at: iso(now()), by: u.name, rows: p.rows }; staffIn(a.country).forEach(e => { S.time.forEach(t => { if (t.emp === e.id && t.status === 'Approved' && !t.paid) t.paid = k; }); delete S.adjust[e.id]; });
      audit(u, 'HRMS', 'PayrollApproved', k, null, { employees: p.rows.length, netMinor: p.net, currency: p.cur }); emit('PayrollApproved', 'Payroll', k, { runKey: k, country: a.country, employees: p.rows.length }); return S.payroll[k];
    },

    replay(u, a) { need(u, 'admin.read'); const ev = S.events.find(e => e.id === a.id) || fail('NOT_FOUND', 'Event not found.'); const r = deliver(ev); audit(u, 'Platform', 'EventReplayed', ev.id, null, { result: r.map(x => x.join(': ')).join('; ') }); return r; },
    readNotes(u, a) { S.notes.forEach(n => { if (n.to === a.to) n.read = true; }); }
  };
  function run(name, user, args) {
    const snap = clone(S);
    try { const r = CMD[name](user, args || {}); onSave(S); return r; }
    catch (e) { S = snap; throw e; }
  }

  /* ---------- guided story: the single next move, derived from state ---------- */
  const U = (role, extra) => Object.assign({ role, name: ROLES[role].name }, extra);
  const STEPS = [
    ['Enquiry', 'crm'], ['Quote', 'crm'], ['Shipment', 'logistics'], ['Assign', 'hrms'], ['Duty', 'driver'], ['Transit', 'driver'], ['Delivery', 'driver'], ['POD review', 'logistics'], ['Invoice', 'logistics'], ['Payroll', 'hrms']
  ];
  // the best free driver and the smallest truck that fits; over means a rest day that only a manager can override
  function pick(s) {
    const mine = S.story.shipmentId === s.id, busy = e => S.shipments.some(x => x.id !== s.id && active(x) && (current(x) || {}).emp === e.id);
    const vs = S.vehicles.filter(v => !vehicleCheck(v.id, s)).sort((x, y) => x.cap - y.cap), v = (mine && vs.find(x => x.id === 'TRK-028')) || vs[0]; if (!v) return null;
    const ds = S.employees.filter(e => e.title === 'Driver').map(e => [e, eligibility(e.id, s)]), ok = ds.filter(x => x[1].eligible), d = ok.find(x => (x[0].id === 'DRV-104') === mine) || ok[0];
    if (d) return { emp: d[0].id, veh: v.id, over: false };
    const o = ds.find(([e, r]) => e.branch === s.branch && r.reasonCodes.join() === 'SHIFT_CONFLICT' && !busy(e)); return o ? { emp: o[0].id, veh: v.id, over: true } : null;
  }
  function nextMove() {
    const t = S.story, st = t.shipmentId && find('shipments', t.shipmentId), q = t.quoteId && find('quotes', t.quoteId);
    const M = (step, role, route, title, say, run) => ({ step, role, route, title, say, run });
    const C = (cmd, user, args) => Object.assign(() => run(cmd, user, args), { cmd, args: args || {} }); // the page reads cmd and args to do the same step on screen
    const crm = U('crm');
    if (!t.leadId) return M(0, 'crm', '#/crm/leads', 'Create the Northstar lead', 'Sales captures customer demand once. Everything after this inherits it.', C('createLead', crm, SAMPLE.lead));
    if (!t.customerId) return M(0, 'crm', '#/crm/leads/' + t.leadId, 'Convert the lead to a customer', 'The lead becomes a customer account with a contact and a timeline.', C('convertLead', crm, { id: t.leadId }));
    if (!t.enquiryId) return M(0, 'crm', '#/crm/customers/' + t.customerId, 'Record the shipment enquiry', 'Lane, cargo and dates are entered here and never re-keyed.', C('createEnquiry', crm, SAMPLE.enquiry(t.customerId)));
    if (q && !st && dead(q)) return M(1, 'crm', '#/crm/enquiries', 'Build a new quote', q.status === 'Rejected' ? 'The customer declined the last one.' : 'The last one has passed its validity date.', C('createQuote', crm, SAMPLE.quote(t.enquiryId)));
    if (!q) return M(1, 'crm', '#/crm/enquiries', 'Build the quote', 'Rate-card lines are suggested. Sales can change them before sending.', C('createQuote', crm, SAMPLE.quote(t.enquiryId)));
    if (q.status === 'Draft') return M(1, 'crm', '#/crm/quotes/' + q.id, 'Send the quote to the customer', 'The customer gets a private link to review it.', C('sendQuote', crm, { id: q.id }));
    if (['Sent', 'Viewed'].includes(q.status)) return M(1, 'customer', '#/portal/' + q.customerId, 'Accept the quote as the customer', 'Acceptance is the trigger. Logistics gets the job with no hand-off email.', C('decideQuote', U('customer', { name: find('customers', q.customerId).contact, customerId: q.customerId }), { id: q.id, accept: true }));
    if (!st) return null;
    const a = current(st), d = a && U('driver', { emp: a.emp, name: find('employees', a.emp).name }), id = st.id, sr = '#/logistics/shipments/' + id;
    const D = (step, title, say, cmd, args) => M(step, 'driver', '#/driver', title, say, C(cmd, d, Object.assign({ id }, args)));
    switch (st.status) {
      case 'Draft': return M(2, 'dispatcher', sr, 'Plan the dispatch window', id + ' already carries the customer, cargo and quote reference.', C('plan', U('dispatcher'), { id, dispatchAt: iso(now() + 2 * H) }));
      case 'ReadyForDispatch': return M(3, 'dispatcher', '#/logistics/dispatch/' + id, 'Assign an eligible driver and truck', 'HRMS checks status, documents, leave and roster. Each rejection states its reason.', ((p = pick(st) || { emp: 'DRV-104', veh: 'TRK-028' }) => C('assign', U(p.over ? 'logmgr' : 'dispatcher'), { id, emp: p.emp, veh: p.veh, reason: p.over ? 'Agreed with the driver' : '' }))());
      case 'Assigned': return onDuty(a.emp) ? D(4, 'Accept the trip on the phone', 'The right driver sees the matching trip.', 'acceptTrip') : D(4, 'Start duty on the phone', 'One tap records attendance in HRMS and shows readiness to dispatch.', 'startDuty');
      case 'DriverAccepted': return D(5, 'Arrive at pickup', 'The office sees each status as the driver sets it.', 'arrivePickup');
      case 'PickupInProgress': return D(5, 'Complete the pickup checks', 'Count, condition and scan are confirmed before loading is complete.', 'confirmPickup', { checked: true });
      case 'PickedUp': return D(5, 'Leave for ' + lane(st).to, 'The customer timeline updates from the same event.', 'depart');
      case 'Delayed': case 'Exception': return M(5, 'dispatcher', sr, 'Resolve the ' + (st.status === 'Delayed' ? 'delay' : 'exception'), 'Dispatch clears the issue and the trip continues.', C('resolve', U('dispatcher'), { id }));
      case 'InTransit': return st.stop < lane(st).stops.length - 2 ? D(5, 'Post the ' + lane(st).stops[st.stop + 1][0] + ' checkpoint', 'Location is simulated. The demo clock moves forward with the trip.', 'checkpoint') : D(6, 'Arrive for delivery', 'The truck has reached ' + lane(st).to + '.', 'outForDelivery');
      case 'OutForDelivery': return D(6, 'Capture proof of delivery', 'Recipient, signature and photo are attached to the shipment.', 'submitPod', { recipient: 'Rahul Verma', sig: 'sample', photo: 'sample', notes: 'All cartons received' });
      case 'PODSubmitted': return M(7, 'logmgr', '#/logistics/pod', 'Review and approve the POD', 'Delivery completes only when a manager approves the evidence.', C('reviewPod', U('logmgr'), { id, ok: true }));
      case 'Delivered': {
        const v = S.invoices.find(i => i.shipmentId === id);
        if (!v) return M(8, 'finance', '#/logistics/invoices', 'Issue the invoice', 'The amount comes from the accepted quote.', C('issueInvoice', U('finance'), { id }));
        if (v.state !== 'Succeeded') return M(8, 'customer', '#/portal/' + st.customerId, 'Pay the invoice in the sandbox', 'This is a test payment. No money moves.', C('pay', U('customer', { name: 'Customer', customerId: st.customerId }), { id: v.id, ok: true }));
        return M(8, 'logmgr', sr, 'Close the job', 'Shipment and payment states stay separate, so closing is explicit.', C('closeJob', U('logmgr'), { id }));
      }
      case 'Closed': { const land = BRANCHES[st.branch].country, tt = S.time.find(x => x.shipmentId === id); if (tt && tt.status === 'Pending') return M(9, 'hr', '#/hrms/payroll', 'Approve the trip time', 'Hours and allowances reach payroll inputs only after HR approves.', C('approveTime', U('hr'), { id: tt.id })); if (tt && !tt.paid && !S.payroll[runKey(land)]) return M(9, 'hr', '#/hrms/payroll', 'Run the monthly payroll', 'The trip allowance is already in the payslip. Nobody typed it twice.', C('runPayroll', U('hr'), { country: land })); }
    }
    return null;
  }
  const run_ = run;
  const SAMPLE = {
    lead: { company: 'Northstar Components Ltd.', contact: 'Rohan Bhatia', email: 'rohan@northstar.example', phone: '+91 33 5550 0142', source: 'Website', branch: 'CCU', need: 'Auto components from Kolkata to Delhi' },
    enquiry: customerId => ({ customerId, lane: 'CCU-DEL', cargo: 'Auto components, 120 cartons', kg: 8400, cbm: 42, service: 'Full truck load', due: iso(now() + 4 * DAY), notes: 'Keep dry. Call the consignee one hour before arrival.' }),
    quote: enquiryId => ({ enquiryId, lines: suggest(find('enquiries', enquiryId).lane), validDays: 10 })
  };
  const suggest = l => { const x = LANES[l]; return [['Line-haul, ' + x.from + ' to ' + x.to, x.base], ['Loading and unloading', Math.round(x.base * .05)], ['Fuel surcharge', Math.round(x.base * .08)]]; };

  return { seed, run, nextMove, dayStatus, leaveBalance, leaveDays, payrun, payslips, slipNow, monthKey, isDriver, DEPTS, STAGES, LEAVE, SCORES, eligibility, pick, dead, dispatchDay, vehicleCheck, current, active, can, onDuty, shiftOn, onLeave, dayKey, addDays, weekday, label, suggest, find, now, iso, SAMPLE, STEPS, ROLES, BRANCHES, LANES, REASONS, OVERRIDABLE, NEXT, H, DAY,
    get S() { return S; }, load(s) { S = s; }, set onSave(f) { onSave = f; } };
})();
if (typeof module !== 'undefined') module.exports = Engine;
