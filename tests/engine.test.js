// Run: node --test tests/     Covers the E2E scenarios in the UAT pack that a front-end demo can prove.
const test = require('node:test'), assert = require('node:assert');
const E = require('../src/engine.js');
const U = (role, x) => Object.assign({ role, name: E.ROLES[role].name }, x);
const code = (fn, c) => assert.throws(fn, e => (assert.equal(e.code, c, e.message), true));
const until = step => { let m, n = 0; while ((m = E.nextMove()) && m.step < step) { m.run(); assert(++n < 60); } return m; };
const story = () => E.S.shipments.find(s => s.id === E.S.story.shipmentId);
test.beforeEach(() => E.seed());

test('full story uses the runbook references and ends closed, paid, with payroll input', () => {
  until(99); const s = story(), S = E.S;
  assert.equal(s.id, 'SHP-2026-00871'); assert.equal(s.quoteId, 'QT-2026-0142'); assert.equal(s.status, 'Closed');
  const v = S.invoices.find(i => i.shipmentId === s.id); assert.equal(v.state, 'Succeeded'); assert.equal(v.total, S.quotes.find(q => q.id === s.quoteId).total);
  assert.equal(S.time.find(t => t.shipmentId === s.id).status, 'Approved');
  assert(S.activities.filter(a => a.customerId === s.customerId).length > 12);
  assert(Date.parse(s.deliveredAt) < Date.parse(s.due));
});
test('E2E-02 replayed acceptance creates no second shipment', () => {
  until(2); const n = E.S.shipments.length, ev = E.S.events.find(e => e.type === 'QuoteAccepted');
  E.run('replay', U('admin'), { id: ev.id }); E.run('decideQuote', U('crm'), { id: E.S.story.quoteId, accept: true });
  assert.equal(E.S.shipments.length, n);
});
test('E2E-03/04 eligibility reasons', () => {
  until(3); const s = story(), r = id => E.eligibility(id, s).reasonCodes.join();
  assert.equal(r('DRV-104'), ''); assert.equal(r('DRV-112'), ''); assert.equal(E.eligibility('DRV-112', s).warnings.length, 1);
  assert.equal(r('DRV-109'), 'DOCUMENT_EXPIRED'); assert.equal(r('DRV-106'), 'ON_APPROVED_LEAVE'); assert.equal(r('DRV-111'), 'EMPLOYEE_INACTIVE');
  assert.match(r('DRV-101'), /SHIFT_CONFLICT/); assert.match(r('DRV-201'), /BRANCH_MISMATCH/);
  code(() => E.run('assign', U('logmgr'), { id: s.id, emp: 'DRV-109', veh: 'TRK-028', reason: 'x' }), 'DRIVER_INELIGIBLE');
  code(() => E.run('assign', U('dispatcher'), { id: s.id, emp: 'DRV-301', veh: 'TRK-028', reason: 'x' }), 'DRIVER_INELIGIBLE');
  code(() => E.run('assign', U('dispatcher'), { id: s.id, emp: 'DRV-104', veh: 'TRK-030' }), 'VEHICLE_UNAVAILABLE');
  E.run('renewDoc', U('hr'), { emp: 'DRV-109', i: 0, expires: E.addDays(E.dayKey(E.now(), 'CCU'), 400) });
  assert.equal(r('DRV-109'), '');
});
test('permissions and record scope', () => {
  until(4); const s = story();
  code(() => E.run('createLead', U('dispatcher'), E.SAMPLE.lead), 'PERMISSION_DENIED');
  code(() => E.run('startDuty', U('hr')), 'PERMISSION_DENIED');
  E.run('startDuty', U('driver', { emp: 'DRV-112' }));
  code(() => E.run('acceptTrip', U('driver', { emp: 'DRV-112' }), { id: s.id }), 'PERMISSION_DENIED');
  code(() => E.run('decideQuote', U('customer', { customerId: 'CUS-001' }), { id: 'QT-2026-0139', accept: true }), 'PERMISSION_DENIED');
});
test('duty is required, transitions are guarded, failed commands leave no trace', () => {
  until(4); const id = story().id, d = U('driver', { emp: 'DRV-104' }), before = JSON.stringify(E.S);
  code(() => E.run('acceptTrip', d, { id }), 'NOT_ON_DUTY'); assert.equal(JSON.stringify(E.S), before);
  E.run('startDuty', d); E.run('startDuty', d); assert.equal(E.S.attendance.filter(a => a.emp === 'DRV-104' && a.state === 'OnDuty').length, 1);
  code(() => E.run('depart', d, { id }), 'INVALID_TRANSITION');
});
test('delay, POD rejection, payment failure and duplicate webhook', () => {
  until(6); const id = story().id, d = U('driver', { emp: 'DRV-104' });
  E.run('incident', d, { id, type: 'Delay', text: 'Tyre change' }); assert.equal(story().status, 'Delayed');
  until(7); E.run('reviewPod', U('logmgr'), { id, ok: false, reason: 'Photo unclear' }); assert.equal(story().status, 'OutForDelivery');
  code(() => E.run('issueInvoice', U('finance'), { id }), 'INVALID_TRANSITION');
  E.run('submitPod', d, { id, key: 'k', recipient: 'A', sig: 'sample', photo: 'sample' }); E.run('submitPod', d, { id, key: 'k', recipient: 'A', sig: 'sample', photo: 'sample' });
  until(8); const v = E.run('issueInvoice', U('finance'), { id }); E.run('pay', U('finance'), { id: v.id, ok: false });
  const inv = () => E.S.invoices.find(i => i.id === v.id); assert.equal(inv().state, 'Failed'); assert.equal(story().status, 'Delivered');
  E.run('replay', U('admin'), { id: E.S.events.find(e => e.type === 'PaymentStatusChanged').id }); assert.equal(inv().attempts.length, 1);
  until(99); assert.equal(inv().state, 'Succeeded'); assert.equal(E.S.time.filter(t => t.shipmentId === id).length, 1);
});
test('UAE job stays in AED', () => {
  const c = U('crm'), e = E.run('createEnquiry', c, { customerId: 'CUS-005', lane: 'DXB-AUH', cargo: 'Desks', kg: 900, due: E.iso(E.now() + 9e7) });
  assert.equal(E.run('createQuote', c, { enquiryId: e.id, lines: E.suggest('DXB-AUH') }).cur, 'AED');
});

test('hire to dispatch: careers application, onboarding, activation, eligible driver', () => {
  until(3); const hr = U('hr'), ap = { role: 'applicant', name: 'Applicant' }, f = { jobId: 'JOB-021', name: 'Test Driver', email: 't@example.com', phone: '900', exp: 5, ask: 33000, licence: E.addDays(E.dayKey(E.now(), 'CCU'), 300) };
  code(() => E.run('applyJob', ap, { ...f, licence: '' }), 'VALIDATION'); code(() => E.run('applyJob', ap, { ...f, jobId: 'JOB-024' }), 'INVALID_TRANSITION');
  const c = E.run('applyJob', ap, f); code(() => E.run('applyJob', ap, f), 'DUPLICATE'); code(() => E.run('advance', U('logmgr'), { id: c.id }), 'PERMISSION_DENIED');
  for (let i = 0; i < 4; i++) E.run('advance', hr, { id: c.id });
  const ob = () => E.S.onboardings.filter(o => o.candidateId === c.id); assert.equal(ob().length, 1);
  E.run('replay', U('admin'), { id: E.S.events.find(e => e.type === 'CandidateHired').id }); assert.equal(ob().length, 1);
  code(() => E.run('activate', hr, { id: ob()[0].id }), 'DOCUMENTS_PENDING');
  ob()[0].docs.forEach((d, i) => { E.run('onbDoc', hr, { id: ob()[0].id, i }); E.run('onbDoc', hr, { id: ob()[0].id, i }); });
  const e = E.run('activate', hr, { id: ob()[0].id }); assert.equal(e.title, 'Driver'); assert.equal(e.id, 'DRV-113'); assert.equal(E.eligibility(e.id, story()).eligible, true);
  E.run('activate', hr, { id: ob()[0].id }); assert.equal(E.S.employees.filter(x => x.name === 'Test Driver').length, 1);
});
test('leave: balance, overlap, approval blocks dispatch', () => {
  until(3); const d = U('driver', { emp: 'DRV-104' }), k = E.dayKey(E.now(), 'CCU'), f = { type: 'Casual', from: k, to: E.addDays(k, 1) };
  code(() => E.run('requestLeave', d, { ...f, to: E.addDays(k, 20) }), 'LEAVE_BALANCE');
  const l = E.run('requestLeave', d, f); code(() => E.run('requestLeave', d, f), 'VALIDATION'); assert.equal(E.eligibility('DRV-104', story()).eligible, true);
  E.run('decideLeave', U('hr'), { id: l.id, ok: true }); assert.match(E.eligibility('DRV-104', story()).reasonCodes.join(), /ON_APPROVED_LEAVE/);
});
test('payroll: trip allowance flows into the payslip once, per currency', () => {
  until(9); const hr = U('hr'), t = () => E.S.time.find(x => x.shipmentId === story().id), net = () => E.payrun('India').rows.find(r => r.emp === 'DRV-104').slip;
  const before = net().gross; E.run('approveTime', hr, { id: t().id }); const add = t().trip + t().halt; assert(add > 0 && net().gross >= before + add);
  E.run('adjustPay', hr, { emp: 'DRV-104', bonus: 1000, lop: 1 }); const s = net(); assert.equal(s.gross - s.off, s.net); assert(s.earn.some(x => x[0] === 'Bonus' && x[1] === 100000));
  code(() => E.run('runPayroll', U('finance'), { country: 'India' }), 'PERMISSION_DENIED');
  E.run('runPayroll', hr, { country: 'India' }); assert.equal(E.payslips('DRV-104')[0].slip.net, s.net); assert.equal(t().paid, 'India:' + E.monthKey()); assert.equal(E.payrun('India').net, E.payrun('India').rows.reduce((n, r) => n + r.slip.net, 0));
  code(() => E.run('adjustPay', hr, { emp: 'DRV-104', bonus: 1, lop: 0 }), 'INVALID_TRANSITION'); assert.equal(E.payrun('UAE').done, undefined); assert.equal(E.payrun('UAE').cur, 'AED'); assert.equal(E.nextMove(), null);
});
test('regularisation fills the missing day', () => {
  const x = E.S.regs[0], e = E.find('employees', x.emp); assert.equal(E.dayStatus(e, x.day) === 'Present', false);
  E.run('decideReg', U('hr'), { id: x.id, ok: true }); assert.equal(E.dayStatus(E.find('employees', x.emp), x.day), 'Present'); code(() => E.run('decideReg', U('hr'), { id: x.id, ok: true }), 'INVALID_TRANSITION');
});

test('late evening start: nobody is clocked in at midnight, the driver still starts duty', t => {
  const real = Date.now; t.after(() => { Date.now = real; });
  for (const hm of ['T17:25:00Z', 'T18:20:00Z', 'T20:00:00Z', 'T02:00:00Z']) {
    Date.now = () => Date.parse('2026-12-27' + hm); E.seed(); until(4); assert.equal(E.onDuty('DRV-104'), undefined, hm);
    assert.equal(E.nextMove().title, 'Start duty on the phone'); until(99); assert.equal(E.nextMove(), null); assert.equal(story().status, 'Closed');
  }
});

test('a dispatch time that has passed is checked against today, not the old roster day', () => {
  until(3); const e = E.find('employees', 'DRV-104'), s = story(), k = E.dayKey(E.now(), 'CCU'), old = E.addDays(k, -1);
  s.dispatchAt = new Date(E.now() - 864e5).toISOString(); e.off = [E.weekday(old)]; assert.equal(E.eligibility('DRV-104', s).eligible, true);
  e.off = [E.weekday(k)]; assert.deepEqual(E.eligibility('DRV-104', s).reasonCodes, ['SHIFT_CONFLICT']);
});

test('leave decisions reach office staff as well as drivers', () => {
  E.seed(); const k = E.addDays(E.dayKey(E.now(), 'CCU'), 15), hr = { role: 'hr', name: 'Nandini Rao', emp: 'EMP-008' };
  for (const [emp, to] of [['EMP-011', 'crm'], ['DRV-104', 'driver:DRV-104']]) { const l = E.run('requestLeave', hr, { emp, type: 'Casual', from: k, to: k, reason: 'x' }); E.run('decideLeave', hr, { id: l.id, ok: true }); assert.ok(E.S.notes.some(n => n.to === to && n.text.includes(l.id))); }
});

test('a declined or expired quote can be replaced and the story carries on', () => {
  for (const end of ['decline', 'expire']) {
    E.seed(); while (!(E.S.story.quoteId && E.find('quotes', E.S.story.quoteId).status === 'Sent')) E.nextMove().run();
    const old = E.S.story.quoteId, q = E.find('quotes', old);
    if (end === 'decline') E.run('decideQuote', U('customer', { customerId: q.customerId }), { id: old, accept: false, reason: 'Price' }); else q.validTill = new Date(E.now() - 1e3).toISOString();
    assert.equal(E.nextMove().title, 'Build a new quote'); E.nextMove().run(); assert.notEqual(E.S.story.quoteId, old); until(99); assert.equal(story().status, 'Closed'); assert.equal(story().quoteId, E.S.story.quoteId);
  }
});

test('the suggested driver and truck are always accepted by the dispatch rules', () => {
  for (const s of E.S.shipments.filter(x => x.status === 'ReadyForDispatch')) { const p = E.pick(s); assert.ok(p, s.id); assert.equal(p.over, false); E.run('assign', U('dispatcher'), { id: s.id, emp: p.emp, veh: p.veh }); assert.equal(s.id && E.find('shipments', s.id).status, 'Assigned'); }
});

test('the story finishes whatever day and hour the demo is opened', t => {
  const real = Date.now; t.after(() => { Date.now = real; });
  for (let d = 0; d < 35; d++) for (const h of [1, 7, 13, 19]) { Date.now = () => Date.UTC(2026, 11, 20 + d, h, 40); E.seed(); until(99); assert.equal(story().status, 'Closed', new Date(Date.now()).toISOString()); }
});
