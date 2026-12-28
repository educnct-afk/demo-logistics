/* ---------- "Do it for me" ----------
   Every user has a task list worked out from the live data. A task runs on the real screens: it opens the page,
   types into the form and presses the button, so it can only do what that user could do by hand. */
const PEOPLE = {
  lead: [['Kestrel Kitchenware', 'Ila Banerjee', 'CCU', 'Steel cookware to Patna, weekly'], ['Meridian Paper Mills', 'Tarun Ghosh', 'CCU', 'Paper reels to Delhi, three loads a month'], ['Oryx Lighting', 'Samira Nasser', 'DXB', 'Light fittings to Abu Dhabi'], ['Saffron Home Linen', 'Kavya Mehra', 'DEL', 'Bed linen to Jaipur, twice a week']],
  apply: [['Asif Mullick', 'City parcel fleet'], ['Deepa Rana', 'Cold chain carrier'], ['Biren Oraon', 'Cement transporter'], ['Farhan Qadri', 'Container yard'], ['Lalita Soren', 'Bus operator']],
  cargo: { 'CCU-DEL': ['Steel cookware, 90 cartons', 6200, 31], 'CCU-PAT': ['Paper reels, 40 units', 5800, 28], 'DEL-JAI': ['Bed linen, 160 bales', 4800, 36], 'DXB-AUH': ['Light fittings, 75 cartons', 2100, 18], 'DXB-RAK': ['Shop counters, 12 units', 2600, 22] }
};
const nth = (l, used) => { const i = l.findIndex(x => !used(x[0])); if (i >= 0) return l[i]; for (const x of l) for (const y of l) { const n = x[0].split(' ')[0] + ' ' + y[0].split(' ').slice(1).join(' '); if (!used(n)) return [n, ...y.slice(1)]; } return [l[0][0] + ' ' + used.n, ...l[0].slice(1)]; };
const usedIn = (l, k) => Object.assign(n => l.some(x => x[k] === n), { n: l.length });
const nextLead = () => { if (!E.S.story.leadId) return E.SAMPLE.lead; const [company, contact, branch, need] = nth(PEOPLE.lead, usedIn(E.S.leads, 'company')); return { company, contact, branch, need, email: contact.split(' ')[0].toLowerCase() + '@' + company.split(' ')[0].toLowerCase() + '.example', phone: branch === 'DXB' ? '+971 4 555 0177' : '+91 33 5550 0177', source: 'Referral' }; };
const freeDay = (id, back) => { const e = emp(id), k0 = today(e.branch); for (let i = 1; i < 40; i++) { const k = E.addDays(k0, back ? -i : i + 6); if (E.shiftOn(e, k) === 'Off' || E.S.leave.some(l => l.emp === id && l.status !== 'Rejected' && l.from <= k && k <= l.to)) continue; if (back && (E.S.regs.some(r => r.emp === id && r.day === k && r.status !== 'Rejected') || (i < 7 && ['Present', 'Late'].includes(E.dayStatus(e, k))))) continue; return k; } return E.addDays(k0, back ? -1 : 7); };
const leaveType = id => (E.leaveBalance(id).find(b => b.left - b.pending > 0) || {}).type;

// sample answers for each form: name -> value
const FILL = {
  lead: () => nextLead(),
  enquiry: d => { const st = d.id === E.S.story.customerId && !E.S.story.enquiryId; if (st) { const x = E.SAMPLE.enquiry(d.id); return { ...x, due: toIn(x.due, 'CCU') }; } const id = d.id || E.S.customers[0].id, b = cust(id).branch, [lane] = Object.entries(E.LANES).find(([, l]) => l.branch === b), [cargo, w, cbm] = PEOPLE.cargo[lane]; return { customerId: id, lane, cargo, kg: w, cbm, due: toIn(E.now() + 4 * E.DAY, b), service: 'Full truck load', notes: 'Call the consignee one hour before arrival' }; },
  quote: d => { const o = { validDays: 10, terms: 'Payment within 15 days of invoice' }; E.suggest(E.find('enquiries', d.id).lane).forEach(([t, v], i) => { o['d' + i] = t; o['a' + i] = v / 100; }); return o; },
  rejectQuote: () => ({ reason: 'Chose a lower price' }),
  ticket: d => { const s = E.S.shipments.filter(x => !d.id || x.customerId === d.id).pop(); return { customerId: s ? s.customerId : d.id, shipmentId: s ? s.id : '', subject: 'Please share the expected arrival time' }; },
  plan: d => { const s = E.find('shipments', d.id); return { dispatchAt: toIn(E.now() + 2 * E.H, s.branch), instructions: s.notes || 'Report at gate 2 and carry the consignment note' }; },
  cancel: () => ({ reason: 'The customer postponed the load' }),
  podNo: () => ({ reason: 'The signature is not readable' }),
  incident: () => ({ type: 'Delay', text: 'Heavy traffic, about 40 minutes' }),
  doc: d => ({ expires: E.addDays(today(emp(d.id).branch), 730) }),
  leave: d => { const id = d.self ? me.emp : d.emp || E.S.employees.find(e => e.status === 'Active' && leaveType(e.id)).id, k = freeDay(id); return { emp: id, type: leaveType(id), from: k, to: k, reason: 'Family function' }; },
  reg: () => ({ day: freeDay(me.emp, true), start: '08:05', end: '17:10', reason: 'Forgot to start duty on the phone' }),
  attendance: d => { const r = E.find('attendance', d.id); return { start: r.day + 'T08:00', reason: 'The gate register shows an earlier start' }; },
  time: d => { const t = E.find('time', d.id); return { hours: t.hours, ot: t.ot }; },
  job: () => ({ title: 'Loading supervisor', dept: 'Warehouse', branch: 'DEL', openings: 2, band: 'INR 26,000 to 32,000 a month', summary: 'Run the loading bay, check cartons against the consignment note and keep trucks on time.' }),
  adjust: () => ({ bonus: B(emp(UI.modal.id).branch).cur === 'INR' ? 2000 : 200, lop: 0 }),
  apply: id => { const j = E.find('jobs', id), [name, current] = nth(PEOPLE.apply, usedIn(E.S.candidates, 'name')), inr = B(j.branch).cur === 'INR'; return { name, email: name.toLowerCase().replace(/ /g, '.') + '@example.com', phone: inr ? '+91 90000 00199' : '+971 50 555 0199', exp: 6, ask: inr ? 32000 : 3200, current, notice: '15 days', licence: E.addDays(today(j.branch), 540) }; }
};

/* ---------- the runner ---------- */
let RUN = null; // { all, stop, paused, skip, note, said } while a job is running
const PACE = { slow: 1.9, normal: 1, fast: .5 };
const stopIt = () => { if (!RUN || RUN.stop) throw Object.assign(new Error('stopped'), { quiet: 1 }); };
const alive = async () => { stopIt(); while (RUN.paused) { await new Promise(r => setTimeout(r, 60)); stopIt(); } };
const nap = async ms => { await new Promise(r => setTimeout(r, ms * PACE[UI.pace])); await alive(); };
// time to take in a short note, cut short by Next
const hold = async text => { RUN.skip = false; for (let t = (350 + String(text).split(/\s+/).length * 105) * PACE[UI.pace]; t > 0 && !RUN.skip; t -= 60) { await new Promise(r => setTimeout(r, 60)); await alive(); } RUN.skip = false; };
const shown = s => [...document.querySelectorAll(s)].find(x => !x.disabled && x.getClientRects().length);
const until = async (f, what) => { for (let i = 0; i < 80; i++) { await alive(); const x = f(); if (x) return x; await new Promise(r => setTimeout(r, 40)); } throw new Error(`${what} did not appear.`); };
const point = (x, quiet) => { document.querySelectorAll('.auto-on').forEach(y => y.classList.remove('auto-on')); if (!x) return; const r = x.getBoundingClientRect(); if (x.closest('.hr-sidebar,.erp-topbar,#dock')) { if (!quiet) x.classList.add('auto-on'); return; } const tall = r.height > innerHeight * .6 || (quiet && innerWidth < 720); if (tall || r.top < 90 || r.bottom > innerHeight - 110) x.scrollIntoView({ block: tall ? 'start' : 'center', inline: 'nearest' }); if (tall) scrollBy(0, -90); if (!quiet) x.classList.add('auto-on'); };

/* the note beside each step. It sits inside an open form, because a page behind a form cannot be pressed */
const COACH = Object.assign(document.createElement('section'), { id: 'coach' }); COACH.setAttribute('popover', 'manual'); COACH.setAttribute('role', 'status');
let coachAt = null;
function placeCoach() {
  if (!coachAt || !COACH.isConnected) return; const W = innerWidth, H = innerHeight - 88, w = COACH.offsetWidth, k = COACH.offsetHeight, x = coachAt.isConnected ? coachAt : $('#main'), r = x.getBoundingClientRect(), side = (x.closest('#modal .dm-dialog') || x.closest('.phone') || x).getBoundingClientRect(), g = 16;
  if (W < 720) { COACH.style.left = (W - w) / 2 + 'px'; COACH.style.top = (r.bottom > innerHeight - k - 24 && r.top > k + 24 ? 12 : innerHeight - k - 12) + 'px'; return; }
  const mid = Math.max(12, Math.min(r.top - 8, H - k)), left_ = Math.max(12, Math.min(r.left, W - w - 12));
  const [l, t] = side.right + g + w < W - 8 ? [side.right + g, mid] : side.left - g - w > 8 ? [side.left - g - w, mid] : r.bottom + g + k < H ? [left_, r.bottom + g] : r.top - g - k > 8 ? [left_, r.top - g - k] : [W - w - 24, H - k];
  COACH.style.left = l + 'px'; COACH.style.top = t + 'px';
}
function coach(x, title_, text) {
  const host = $('#modal').open ? $('#modal') : document.body; if (COACH.parentNode !== host) host.append(COACH);
  COACH.innerHTML = out(h`<small>${RUN.where || ''}</small><strong>${title_}</strong>${text && h`<p>${text}</p>`}<footer>${btn(RUN.paused ? 'Resume' : 'Pause', 'pause', {}, 'sm')}${btn('Next', 'next', {}, 'sm')}${btn('Stop', 'stop', {}, 'sm ghost')}<button type="button" class="dm-link-btn" data-do="paceNext" title="Change the pace">${{ slow: 'Slow', normal: 'Normal', fast: 'Fast' }[UI.pace]} pace</button></footer>`);
  if (COACH.matches(':popover-open')) COACH.hidePopover(); COACH.showPopover(); coachAt = x || shown('#main h1') || $('#main'); placeCoach();
}
const uncoach = () => { coachAt = null; if (COACH.isConnected) { if (COACH.matches(':popover-open')) COACH.hidePopover(); COACH.remove(); } document.querySelectorAll('.auto-on').forEach(y => y.classList.remove('auto-on')); };
addEventListener('scroll', placeCoach, { passive: true, capture: true }); addEventListener('resize', placeCoach);
const tell = async (x, title_, text) => { point(x); coach(x, title_, text); await hold(title_ + ' ' + (text || '')); };
const words = x => (x.getAttribute('aria-label') || x.innerText || '').trim().split('\n')[0];
const about = x => { const d = x.dataset || {}; return PRESS[d.do === 'modal' ? (d.m === 'cand' ? 'openCand' : 'modal:' + d.m) : d.do === 'drv' ? 'drv:' + d.c : d.do]; };
const DO = {
  // the address changes before anything waits: a redraw on the driver page would sign the driver back in
  async go(r) { stopIt(); if (location.hash !== r) { location.hash = r; await until(() => lastRoute === r, 'The page'); } else render(); await nap(200); },
  // the same button again in one job is pressed without repeating the note
  async click(s, what) {
    const x = await until(() => shown(s), what || 'The button'), say = about(x), again = RUN.said[say]; point(x);
    if (say && !again) { RUN.said[say] = 1; coach(x, words(x).length > 40 ? 'Select this' : words(x), say); await hold(say); } else { if (coachAt) { coachAt = x; placeCoach(); } await nap(220); }
    await alive(); lastError = ''; (shown(s) || x).click(); await nap(180); if (lastError) throw new Error(lastError);
  },
  async fill(s, v) {
    const x = await until(() => shown(s), 'The field'), fire = (e, t) => e.dispatchEvent(new Event(t, { bubbles: true })), text = String(v ?? ''), lab = x.closest('label') || document.querySelector(`label[for="${x.id}"]`), name = lab ? (lab.querySelector('span') || lab).innerText.trim() : x.getAttribute('aria-label') || '', say = FIELD[x.name || x.dataset.ck || x.dataset.pod || x.dataset.cand]; point(x);
    if (name) coach(x, name, say); await nap(80);
    if (x.type === 'checkbox') { if (x.checked !== !!v) x.click(); }
    else if (x.matches('select') || ['date', 'time', 'datetime-local'].includes(x.type)) { x.value = text; fire(x, 'input'); fire(x, 'change'); }
    else { const n = Math.max(1, Math.ceil(text.length / 10)); for (let i = n; ; i += n) { const e = shown(s) || x; e.value = text.slice(0, i); fire(e, 'input'); if (i >= text.length) break; await nap(28); } fire(shown(s) || x, 'change'); }
    if (say) await hold(say); else await nap(180);
  },
  async form(root, o) { for (const [k, v] of Object.entries(o)) if (shown(`${root} [name="${k}"]`)) await DO.fill(`${root} [name="${k}"]`, v); },
  async dialog(m, sel) { await DO.click(sel || `main [data-do=modal][data-m=${m}]`); await until(() => $('#modal').open, 'The form'); await nap(200); if (FILL[m]) await DO.form('#modal', FILL[m](UI.modal)); await DO.submit('#modal .dm-dialog-foot button.dm-btn-primary:not([type=button])', m); if ($('#modal').open) throw new Error('The form still needs an answer.'); },
  async submit(s, m) { const b = await until(() => shown(s), 'The save button'); await tell(b, words(b), PRESS['save:' + m]); await alive(); lastError = ''; b.click(); await nap(180); if (lastError) throw new Error(lastError); }
};
const kindOf = t => t.kind || t.key.slice(0, 2), doneBy = k => UI.done[k] = UI.done[k] || {};
const deskOf = t => t.role === 'customer' ? 'customer:' + location.hash.split('/')[2] : t.role;
async function perform(list, all) {
  if (RUN) return; RUN = { all, note: '', at: Date.now(), said: {} }; if (storyOn()) UI.branch = 'ALL'; UI.modal = null; UI.pop = ''; UI.nav = false; UI.find = {}; UI.q = ''; UI.job = 'all'; UI.seg.onb = 'all'; UI.seg.own = 'All'; UI.dock = true;
  let last = '', n = 0;
  try {
    for (let t = list(); t && n < 150; t = list()) {
      if (t.key === last) throw new Error('This step did not change anything, so I stopped.');
      last = t.key; RUN.note = t.title; RUN.said = {}; if (t.role !== ctx().role && !E.ROLES[t.role].ext) setRole(t.role, t.emp);
      RUN.where = `${E.ROLES[t.role].label}, ${pageName(t.page)}`;
      await t.run(); if (t.done) await tell(shown('#main h1') && !shown('.phone') ? shown('#main h1') : shown('.phone'), 'Done', t.done);
      n++; UI.lastPage = t.page; if (!t.more) doneBy(deskOf(t))[kindOf(t)] = 1; if (!all) break; await nap(200);
    }
    RUN = null; uncoach(); if (all && n) toast(`${pl(n, 'step')} shown`);
  } catch (e) { const q = e.quiet; if (!q) console.error(e); RUN = null; uncoach(); if (!q) UI.modal = null; toast('Stopped', q ? 'You can carry on by hand.' : e.message, q ? 'info' : 'warning'); }
  render();
}

/* ---------- one builder per kind of work ---------- */
const shipRoute = id => '#/logistics/shipments/' + id;
// every job starts on its page with a note that says why it is done
const mkT = (key, role, title, say, route, run, x) => { const [page, why, done] = KIND[key.slice(0, 2)], t = { key, role, title, say, route, page, why, done, ...x }; return { ...t, run: async () => {
  await DO.go(route); await tell(shown('.phone') || shown('#main h1'), t.title, t.why); await run(); } }; };
// a page with nothing to do on it is explained part by part
const partOf = q => q.startsWith('card:') ? [...document.querySelectorAll('#main .dm-card')].find(c => { const x = c.querySelector('h2'); return x && x.innerText.startsWith(q.slice(5)) && c.getClientRects().length; }) : shown(q);
const look = (route, role) => ({ key: 'vw' + route, kind: 'vw' + route, role, page: route, title: 'See ' + (route === 'driver' ? 'the driver app' : pageName(route).replace(/^My /, 'my ')), say: PAGES[route][1], route: '#/' + route, extra: true, run: async () => {
  await DO.go('#/' + route); await tell(shown('.phone') || shown('#main h1'), pageName(route), PAGES[route][1]);
  for (const [q, text] of PAGES[route][3]) { const x = partOf(q); if (x) await tell(x, q.startsWith('card:') ? x.querySelector('h2').innerText.split('\n')[0] : 'On this page', text); } } });
const T = {
  lead: () => { const l = nextLead(); return mkT('lead' + E.S.leads.length, 'crm', `Add ${l.company} as a lead`, l.need, '#/crm/leads', () => DO.dialog('lead'), { extra: !!E.S.story.leadId }); },
  leadStep: l => { const to = l.status === 'New' ? 'Contacted' : 'Qualified'; return mkT('ls' + l.id + to, 'crm', `${to === 'Contacted' ? 'Contact' : 'Qualify'} ${l.company}`, l.need, '#/crm/leads/' + l.id, () => DO.click(`[data-do=leadStatus][data-status=${to}]`)); },
  convert: id => mkT('cv' + id, 'crm', `Make ${E.find('leads', id).company} a customer`, 'The lead becomes an account with a timeline', '#/crm/leads/' + id, () => DO.click('main [data-do=convert]')),
  enquiry: id => mkT('en' + id, 'crm', `Record what ${cust(id).name} wants moved`, 'Lane, cargo, weight and date', '#/crm/customers/' + id, () => DO.dialog('enquiry')),
  quote: id => { const e = E.find('enquiries', id); return mkT('qb' + id, 'crm', `Build the quote for ${cust(e.customerId).name}`, `${e.cargo}, ${route(e)}`, '#/crm/enquiries', () => DO.dialog('quote', `[data-m=quote][data-id="${id}"]`)); },
  send: id => { const q = E.find('quotes', id); return mkT('qs' + id, 'crm', `Send ${id} to ${cust(q.customerId).name}`, money(q.total, q.cur), '#/crm/quotes/' + id, () => DO.click('[data-do=sendQuote]')); },
  record: id => { const q = E.find('quotes', id); return mkT('qr' + id, 'crm', `Record that ${cust(q.customerId).name} accepted`, `${id}, ${money(q.total, q.cur)}`, '#/crm/quotes/' + id, () => DO.click('main [data-do=decide]')); },
  ticket: t => mkT('tk' + t.id, 'crm', `Resolve ${t.id}`, t.subject, '#/crm/tickets', () => DO.click(`[data-do=closeTicket][data-id="${t.id}"]`)),
  accept: id => { const q = E.find('quotes', id); return mkT('qa' + id, 'customer', `Accept quote ${id}`, `${money(q.total, q.cur)}, ${route(E.find('enquiries', q.enquiryId))}`, '#/portal/' + q.customerId, () => DO.click(`[data-do=cDecide][data-id="${id}"][data-ok="1"]`)); },
  cPay: v => mkT('cp' + v.id, 'customer', `Pay ${v.id}`, `${money(v.total, v.cur)}, test payment`, '#/portal/' + v.customerId, () => DO.click(`[data-do=cPay][data-id="${v.id}"][data-ok="1"]`)),
  plan: s => mkT('pl' + s.id, 'dispatcher', `Plan ${s.id}`, `${s.cargo}, ${route(s)}`, shipRoute(s.id), () => DO.dialog('plan')),
  assign: (s, role) => { const p = E.pick(s); if (!p || (p.over && role === 'dispatcher')) return null; return mkT('as' + s.id, p.over ? 'logmgr' : role || 'dispatcher', `Assign a driver to ${s.id}`, `${emp(p.emp).name} and ${p.veh} are the best match${p.over ? ', on a rest day' : ''}`, '#/logistics/dispatch/' + s.id, async () => { await DO.click(`[data-pick=emp][value="${p.emp}"]`, 'The driver'); await DO.click(`[data-pick=veh][value="${p.veh}"]`, 'The truck'); if (p.over) await DO.fill('#ovr', 'Agreed with the driver'); await DO.click('[data-do=assign]'); }); },
  resolve: (s, role) => { const x = E.S.exceptions.find(e => e.shipmentId === s.id && e.status === 'Open') || {}; return mkT('rs' + s.id + s.version, role || 'dispatcher', `Clear the ${s.status === 'Delayed' ? 'delay' : 'exception'} on ${s.id}`, x.text || '', '#/logistics/exceptions', () => DO.click(`[data-do=resolve][data-id="${s.id}"]`)); },
  pod: s => mkT('pd' + s.id + s.version, 'logmgr', `Approve the proof for ${s.id}`, `Signed by ${s.pod.recipient}`, '#/logistics/pod', () => DO.click(`[data-do=podOk][data-id="${s.id}"]`)),
  invoice: s => mkT('iv' + s.id, 'finance', `Invoice ${s.id}`, `${cust(s.customerId).name}, ${money(E.find('quotes', s.quoteId).total, B(s.branch).cur)}`, '#/logistics/invoices', () => DO.click(`[data-do=invoice][data-id="${s.id}"]`)),
  pay: v => mkT('py' + v.id, 'finance', `Collect ${v.id}`, `${cust(v.customerId).name}, ${money(v.total, v.cur)}, test payment`, '#/logistics/invoices', () => DO.click(`[data-do=pay][data-id="${v.id}"][data-ok="1"]`)),
  close: (s, role) => mkT('cl' + s.id, role || 'logmgr', `Close ${s.id}`, 'Delivered and invoiced', shipRoute(s.id), () => DO.click('main [data-do=close]')),
  time: t => mkT('tm' + t.id, 'hr', `Approve ${emp(t.emp).name}'s trip time`, `${t.shipmentId}, ${t.hours} hours`, '#/hrms/payroll', async () => { if (UI.branch === 'ALL') await DO.click(`[data-k=ctry][data-v="${B(t.branch).country}"]`); await DO.click(`main [data-do=time][data-id="${t.id}"]`); }),
  payroll: c => mkT('pr' + c + E.monthKey(), 'hr', `Run ${mon(E.monthKey())} payroll for ${c === 'UAE' ? 'the UAE' : c}`, pl(E.payrun(c).rows.length, 'employee'), '#/hrms/payroll', async () => { if (UI.branch === 'ALL') await DO.click(`[data-k=ctry][data-v="${c}"]`); await DO.dialog('runpay'); }),
  leave: l => mkT('lv' + l.id, 'hr', `Approve ${emp(l.emp).name}'s leave`, `${l.type}, ${range(l.from, l.to)}`, '#/hrms/leave', () => DO.click(`main [data-do=leave][data-id="${l.id}"][data-ok="1"]`)),
  reg: x => mkT('rg' + x.id, 'hr', `Approve ${emp(x.emp).name}'s attendance fix`, `${dshort(x.day)}. ${x.reason}`, '#/hrms/attendance', async () => { await DO.click('[data-k=att][data-v=reqs]'); await DO.click(`main [data-do=reg][data-id="${x.id}"][data-ok="1"]`); }),
  doc: (e, i) => mkT('dc' + e.id + i, 'hr', `Renew ${e.name}'s ${/licence/i.test(e.docs[i].type) ? 'licence' : 'medical'}`, e.docs[i].expires < today(e.branch) ? 'Expired, so dispatch is blocked' : `Expires ${dkey(e.docs[i].expires)}`, '#/hrms/employees/' + e.id, () => DO.dialog('doc', `[data-m=doc][data-i="${i}"]`)),
  onb: o => mkT('ob' + o.id, 'hr', `Finish onboarding ${o.name}`, `${o.title}, ${B(o.branch).name}`, '#/hrms/onboarding/' + o.id, async () => { while (shown('main [data-do=onbDoc]')) await DO.click('main [data-do=onbDoc]'); while (shown('main [data-do=onbTask][data-done=false]')) await DO.click('main [data-do=onbTask][data-done=false]'); await DO.click('main [data-do=activate]'); }),
  score: async c => { const k = E.SCORES[E.isDriver(E.find('jobs', c.jobId).title) ? 'driver' : 'other']; for (const [i, [x]] of k.entries()) if (!c.score[x]) await DO.click(`#modal [data-do=score][data-k=${x}][data-n="${[4, 5, 4, 4][i]}"]`); if (!c.notes) await DO.fill('#modal [data-cand=notes]', 'Calm driver, knows the route and the paperwork'); },
  scoreOnly: c => mkT('sc' + c.id, 'logmgr', `Score ${c.name}'s interview`, E.find('jobs', c.jobId).title, '#/hrms/recruitment', async () => { await DO.click(`.kopen[data-id="${c.id}"]`); await T.score(c); await DO.click('#modal [data-do=closeModal]'); }),
  cand: c => { const j = E.find('jobs', c.jobId), to = E.STAGES[E.STAGES.indexOf(c.stage) + 1], b = j.branch; return mkT('cd' + c.id + to, 'hr', to === 'Hired' ? `Hire ${c.name}` : to === 'Offer' ? `Make ${c.name} an offer` : `Move ${c.name} to ${to.toLowerCase()}`, `${j.title}, ${B(b).name}`, '#/hrms/recruitment', async () => {
    await DO.click(`.kopen[data-id="${c.id}"]`, 'The candidate'); await nap(200); const now_ = () => E.find('candidates', c.id);
    if (c.stage === 'Interview') { if (!c.slot) await DO.fill('#modal [data-cand=slot]', E.addDays(today(b), 1) + 'T11:00'); await T.score(now_()); }
    if (c.stage === 'Interview' || c.stage === 'Offer') { if (!c.offered) await DO.fill('#modal [data-cand=offered]', c.ask / 100); if (!c.joining) await DO.fill('#modal [data-cand=joining]', E.addDays(today(b), 1)); }
    await DO.click('#modal [data-do=advance]'); if ($('#modal').open) await DO.click('#modal [data-do=closeModal]'); }); },
  job: () => mkT('jb' + E.S.jobs.length, 'hr', 'Post a new job', 'It appears on the careers page straight away', '#/hrms/recruitment', () => DO.dialog('job'), { extra: true }),
  apply: () => { const n = j => count(E.S.candidates, c => c.jobId === j.id && +c.id.slice(4) > 110), op = E.S.jobs.filter(j => j.status === 'Open').sort((x, y) => n(x) - n(y)), at = location.hash.split('/')[2], j = op.find(x => x.id === at) || op.find(x => E.isDriver(x.title)) || op[0]; if (!j) return null; return mkT('ap' + E.S.candidates.length, 'applicant', `Apply as ${FILL.apply(j.id).name}`, `${j.title}, ${B(j.branch).name}. Every answer is filled in`, '#/careers/' + j.id, async () => { await DO.form('form[data-form=apply]', FILL.apply(j.id)); await DO.submit('form[data-form=apply] .dm-btn-primary', 'apply'); await until(() => lastRoute === '#/careers/done', 'The confirmation'); }, { extra: true }); },
  replay: e => mkT('rp' + e.id, 'admin', `Replay ${e.id}`, 'Proves that a retry creates no duplicates', '#/admin/events', () => DO.click(`[data-do=replay][data-id="${e.id}"]`)),
  audit: () => { const id = E.S.story.shipmentId || E.S.shipments[E.S.shipments.length - 1].id; return mkT('au' + E.S.audit.length + UI.find.audit, 'admin', `Trace ${id} in the audit log`, 'Who changed what, and when', '#/admin/audit', () => DO.fill('[data-find=audit]', id), { extra: true }); },
  // the driver's next tap, whatever stage the trip is at
  trip: (s, e) => {
    const id = e || E.current(s).emp, n = emp(id).name, on = E.onDuty(id), st = s && L(s).stops, x = { emp: id }, to = s && st[Math.min(s.stop + 1, st.length - 1)][0], last = s && s.stop >= st.length - 2;
    const wd = TRIP[!on ? 'off' : last && s.status === 'InTransit' ? 'last' : s.status === 'Exception' ? 'Delayed' : s.status] || ['', ''], w_ = { why: wd[0], done: wd[1], more: !!s && (!on || s.status !== 'OutForDelivery'), kind: s ? 'tr' : 'du' }, mk_ = (t, say, f) => mkT('tr' + id + (s ? s.id + s.version : '') + (on ? '' : 'off'), 'driver', t, say, '#/driver', async () => { if (UI.drv.emp !== id) await DO.fill('#who', id); if (UI.drv.offline) { const sent = UI.drv.queue.length; await DO.fill('#off', false); if (sent) return; } if (UI.drv.tab !== 'today') await DO.click('[data-do=tab][data-t=today]'); await f(); }, { ...x, ...w_ }), tap = c => () => DO.click(`.mact [data-c=${c}]`);
    if (!on) return mk_(`Start duty as ${n}`, 'Attendance lands in HRMS', tap('startDuty'));
    switch (s && s.status) {
      case 'Assigned': return mk_(`Accept the trip to ${L(s).to}`, `${n}, ${s.cargo}`, tap('acceptTrip'));
      case 'DriverAccepted': return mk_('Arrive at pickup', `${n}, ${L(s).from}`, tap('arrivePickup'));
      case 'PickupInProgress': return mk_('Complete the pickup checks', 'Count, condition and label', async () => { for (const k of ['count', 'cond', 'scan']) await DO.fill(`[data-ck=${k}]`, true); await tap('confirmPickup')(); });
      case 'PickedUp': return mk_(`Leave for ${L(s).to}`, `${n}, ${s.id}`, tap('depart'));
      case 'InTransit': return last ? mk_(`Arrive in ${L(s).to}`, `${n}, ${s.id}`, tap('outForDelivery')) : mk_(`Drive to ${L(s).to}`, `${n}, next is ${to}`, async () => { while (E.find('shipments', s.id).stop < st.length - 2) await tap('checkpoint')(); });
      case 'Delayed': case 'Exception': return mk_('Get back on the move', `${n}, ${s.id}`, tap('resolve'));
      case 'OutForDelivery': return mk_('Capture proof of delivery', 'Name, signature, photo and notes', async () => { await DO.fill('[data-pod=recipient]', 'Rahul Verma'); await DO.click('[data-do=sigSample]'); await DO.click('[data-do=picSample]'); await DO.fill('[data-pod=notes]', 'All cartons received'); await DO.click('[data-do=podSubmit]'); });
    }
    return null;
  },
  myLeave: () => { const id = UI.drv.emp; return leaveType(id) && mkT('ml' + E.S.leave.length, 'driver', 'Ask for a day of leave', 'HR decides it', '#/driver', async () => { await DO.click('[data-do=tab][data-t=duty]'); await DO.dialog('leave', '#mb [data-m=leave]'); }, { emp: id, extra: true }); }
};

/* ---------- each user's list, most urgent first ---------- */
const driving = s => E.active(s) && s.status !== 'PODSubmitted';
const WORK = {
  crm: () => { const S = E.S, m = E.nextMove(), st = S.story, q = S.quotes.filter(inB), l = S.leads.filter(inB); return [
    !st.leadId && T.lead(), st.leadId && !st.customerId && E.find('leads', st.leadId).status !== 'Lost' && T.convert(st.leadId),
    ...S.enquiries.filter(e => inB(e) && e.status === 'Open').map(e => T.quote(e.id)), ...q.filter(x => x.status === 'Draft' && !E.dead(x)).map(x => T.send(x.id)),
    ...S.customers.filter(c => inB(c) && !S.enquiries.some(e => e.customerId === c.id)).map(c => T.enquiry(c.id)), ...S.tickets.filter(t => t.status === 'Open' && inB(cust(t.customerId))).map(T.ticket),
    ...q.filter(x => ['Sent', 'Viewed'].includes(x.status) && Date.parse(x.validTill) > E.now()).map(x => T.record(x.id)),
    ...l.filter(x => x.status === 'Qualified' && x.id !== st.leadId).map(x => T.convert(x.id)), ...l.filter(x => ['New', 'Contacted'].includes(x.status) && x.id !== st.leadId).map(T.leadStep), st.leadId && T.lead()]; },
  dispatcher: role => { const s = ships(); return [...s.filter(x => ['Delayed', 'Exception'].includes(x.status)).map(x => T.resolve(x, role)), ...s.filter(x => x.status === 'Draft').map(x => ({ ...T.plan(x), role: role || 'dispatcher' })), ...s.filter(x => x.status === 'ReadyForDispatch').map(x => T.assign(x, role || 'dispatcher'))]; },
  logmgr: () => { const s = ships(); return [...s.filter(x => x.status === 'PODSubmitted').map(T.pod), ...s.filter(x => x.status === 'Delivered' && E.S.invoices.some(v => v.shipmentId === x.id)).map(x => T.close(x)), ...WORK.dispatcher('logmgr'), ...candIn().filter(c => c.stage === 'Interview' && Object.keys(c.score).length < 4).map(T.scoreOnly)]; },
  finance: () => [...ships().filter(s => ['Delivered', 'Closed'].includes(s.status) && !E.S.invoices.some(v => v.shipmentId === s.id)).map(T.invoice), ...E.S.invoices.filter(v => inB(v) && v.state !== 'Succeeded').map(T.pay)],
  hr: () => { const S = E.S, m = E.nextMove(), busy = S.story.shipmentId && m && m.run.cmd !== 'runPayroll' ? B(E.find('shipments', S.story.shipmentId).branch).country : '', c = candIn().filter(x => !['Hired', 'Declined'].includes(x.stage)), rank = x => -E.STAGES.indexOf(x.stage), left = j => j.openings - count(S.candidates, x => x.jobId === j.id && x.stage === 'Hired'), took = {};
    const best = c.sort((x, y) => (y.source === 'Careers page' && y.rating === 0) - (x.source === 'Careers page' && x.rating === 0) || rank(x) - rank(y)).filter(x => { const j = E.find('jobs', x.jobId); took[j.id] = (took[j.id] || 0) + 1; return j.status === 'Open' && took[j.id] <= left(j); });
    return [...S.time.filter(t => t.status === 'Pending' && inB(t)).map(T.time), ...S.leave.filter(l => l.status === 'Pending' && inB(emp(l.emp))).map(T.leave), ...S.regs.filter(x => x.status === 'Pending' && inB(x)).map(T.reg),
      ...S.employees.filter(e => inB(e) && e.status === 'Active').flatMap(e => e.docs.map((d, i) => d.expires < E.addDays(today(e.branch), 30) && T.doc(e, i))), ...best.map(T.cand), ...S.onboardings.filter(o => inB(o) && !o.employeeId).map(T.onb),
      ...['India', 'UAE'].filter(x => (UI.branch === 'ALL' || B(UI.branch).country === x) && !Object.keys(S.payroll).some(k => k.startsWith(x + ':')) && x !== busy).map(T.payroll), T.job()]; },
  admin: () => [...ships().filter(s => s.status === 'Delivered' && E.S.invoices.some(v => v.shipmentId === s.id)).map(s => T.close(s, 'admin')), ...['QuoteAccepted', 'CandidateHired', 'PaymentStatusChanged'].map(k => E.S.events.filter(e => e.type === k)).filter(l => l.length && l.every(e => e.deliveries === 1)).map(l => T.replay(l[0])), T.audit()],
  driver: () => { const id = UI.drv.emp, mine = s => E.current(s).emp === id, l = E.S.shipments.filter(driving), rest = l.filter(s => !mine(s)); return [...l.filter(mine).map(s => T.trip(s)), !l.some(mine) && !E.onDuty(id) && emp(id).status === 'Active' && T.trip(null, id), ...rest.map(s => { const t = T.trip(s); return t && { ...t, say: 'Switches to ' + t.say }; }), T.myLeave()]; },
  customer: id => [...E.S.quotes.filter(q => q.customerId === id && ['Sent', 'Viewed'].includes(q.status) && Date.parse(q.validTill) > E.now()).map(q => T.accept(q.id)), ...E.S.invoices.filter(v => v.customerId === id && v.state !== 'Succeeded').map(T.cPay)],
  applicant: () => [T.apply()]
};
const ctx = () => { const [, a_, b] = location.hash.split('/'); return a_ === 'careers' ? { role: 'applicant' } : a_ === 'portal' ? { role: 'customer', id: b } : { role: me ? me.role : '' }; };
const tasks = (role, id) => WORK[role] ? WORK[role](role === 'dispatcher' ? undefined : id).filter(Boolean) : [];
const due = (role, id) => tasks(role, id).filter(t => !t.extra);

/* ---------- the full story uses the same tasks, one user after another ---------- */
function storyTask() {
  const m = E.nextMove(); if (!m) return null; const a = m.run.args, s = a.id && E.S.shipments.find(x => x.id === a.id), inv = a.id && E.S.invoices.find(x => x.id === a.id), tr = E.S.shipments.find(x => x.id === E.S.story.shipmentId);
  const t = { createLead: () => T.lead(), convertLead: () => T.convert(a.id), createEnquiry: () => T.enquiry(a.customerId), createQuote: () => T.quote(a.enquiryId), sendQuote: () => T.send(a.id), decideQuote: () => T.accept(a.id), plan: () => T.plan(s), assign: () => T.assign(s), resolve: () => T.resolve(s), reviewPod: () => T.pod(s), issueInvoice: () => T.invoice(s), pay: () => T.cPay(inv), closeJob: () => T.close(s), approveTime: () => T.time(E.find('time', a.id)), runPayroll: () => T.payroll(a.country) }[m.run.cmd];
  const x = t ? t() : T.trip(tr); if (x) return { ...x, title: m.run.cmd === 'checkpoint' ? x.title : m.title, say: m.say, step: m.step, extra: false };
  // every driver or truck in the branch is out, so finish another trip first
  const o = E.S.shipments.find(y => y.id !== tr.id && y.branch === tr.branch && E.active(y)); return o ? { ...(o.status === 'PODSubmitted' ? T.pod(o) : T.trip(o)), step: m.step, say: `Every driver or truck is out. Finishing ${o.id} frees one.` } : null;
}
const storyOn = () => { const c = ctx(), m = E.nextMove(); return UI.mode === 'story' && c.role !== 'applicant' && !(c.role === 'customer' && (!m || m.role !== 'customer') && due('customer', c.id).length); };
// fills the open form with sample answers and leaves the save button to the user
async function fillOnly(f) { if (RUN) return; RUN = { all: false, note: 'Filling in the form' }; try { await f(); } catch (e) { if (!e.quiet) console.error(e); } RUN = null; if (!UI.modal) render(); }
/* one job of each kind, then on to the next page: approving one leave request shows how all of them work.
   After the jobs come the pages that had none. */
const SHOWS = { crm: ['crm/dashboard', 'crm/leads', 'crm/customers', 'crm/enquiries', 'crm/quotes', 'crm/tickets', 'logistics/tracking', 'logistics/rates'], dispatcher: ['logistics/tower', 'logistics/shipments', 'logistics/dispatch', 'logistics/exceptions', 'logistics/tracking', 'logistics/vehicles'], logmgr: ['logistics/tower', 'logistics/pod', 'logistics/shipments', 'logistics/dispatch', 'logistics/exceptions', 'logistics/vehicles'], hr: ['hrms/dashboard', 'hrms/payroll', 'hrms/leave', 'hrms/attendance', 'hrms/employees', 'hrms/recruitment', 'hrms/onboarding', 'hrms/roster', 'hrms/departments'], finance: ['logistics/invoices', 'logistics/shipments', 'hrms/payroll'], admin: ['admin/overview', 'admin/audit', 'admin/events', 'admin/roles', 'admin/branches'], driver: ['driver', 'me/home', 'me/payslips'] };
function round(role, id) {
  const done = UI.done[id ? role + ':' + id : role] || {}, took = {}, l = tasks(role, id).filter(t => { const k = kindOf(t); if (done[k] || took[k]) return false; return took[k] = 1; }), out_ = []; let at_ = UI.lastPage;
  while (l.length) { const i = Math.max(0, l.findIndex(t => t.page !== at_)), [t] = l.splice(i, 1); out_.push(t); at_ = t.page; }
  return [...out_, ...(SHOWS[role] || []).filter(r => !done['vw' + r] && !out_.some(t => t.page === r) && !Object.keys(done).some(k => KIND[k] && KIND[k][0] === r)).map(r => look(r, role))];
}
const nextTask = () => { if (storyOn()) return storyTask(); const c = ctx(); return c.role === 'applicant' ? T.apply() : round(c.role, c.id)[0] || null; };
// who can move things on when this user has nothing left
const handoff = () => { const now_ = ctx().role; const i = ORDER.indexOf(now_); return [...ORDER.slice(i + 1), ...ORDER.slice(0, i)].find(r => round(r).length); };
