/* Shared state, formatting, components and charts.
   Every value goes through h`` which escapes text; only h`` output is treated as markup. */
const E = Engine, KEY = 'vertical-demo-v1', $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const out = v => v === null || v === undefined || v === false || v === true ? '' : Array.isArray(v) ? v.map(out).join('') : v.html !== undefined ? v.html : esc(v);
const FLAG = /(aria-[a-z]+|data-active|data-done)="$/; // these attributes need the words true and false
const h = (s, ...v) => ({ html: s.reduce((a, x, i) => a + x + (i < v.length ? typeof v[i] === 'boolean' && FLAG.test(x) ? String(v[i]) : out(v[i]) : ''), '') });

/* ---------- state ---------- */
const store = { get(k, s) { try { return (s || localStorage).getItem(k); } catch { return null; } }, set(k, v, s) { try { (s || localStorage).setItem(k, v); } catch { toast('Not saved', 'This browser could not save the demo data. It will reset when you close the page.', 'warning'); } } };
const freshUI = () => ({ modal: null, pop: '', nav: false, branch: 'ALL', q: '', sel: {}, dock: true, mode: 'mine', pace: 'normal', done: {}, lastPage: '', seg: {}, find: {}, job: 'all', onb: '', drv: { emp: 'DRV-104', tab: 'today', offline: false, queue: [], checks: {}, pod: {} } });
const UI = freshUI();
let me = null;
const loadState = () => { const s = store.get(KEY); if (!s) return false; try { E.load(JSON.parse(s)); return !!E.S.leads; } catch { return false; } };
if (!loadState()) { E.seed(); store.set(KEY, JSON.stringify(E.S)); }
E.onSave = s => store.set(KEY, JSON.stringify(s));
const saveMe = () => store.set(KEY + '-me', JSON.stringify({ role: me && me.role, emp: UI.drv.emp, mode: UI.mode, pace: UI.pace }), sessionStorage);
const mk = role => { const e = role === 'driver' ? E.find('employees', UI.drv.emp) : E.S.employees.find(x => x.name === E.ROLES[role].name); return { role, emp: e.id, name: e.name }; };
try { const m = JSON.parse(store.get(KEY + '-me', sessionStorage)); if (m) { UI.mode = m.mode || 'mine'; UI.pace = m.pace || 'normal'; } if (m && m.role) { UI.drv.emp = m.emp; me = mk(m.role); } } catch { /* first visit */ }
const can = p => E.can(me, p);
const inB = r => UI.branch === 'ALL' || r.branch === UI.branch;
const go = r => { if (location.hash === r) render(); else location.hash = r; };
const STAFF = Object.entries(E.ROLES).filter(([, r]) => !r.ext);
let lastError = '';
function run(name, args, msg, user) {
  try { const r = E.run(name, user || me, args); if (msg) { const m = typeof msg === 'function' ? msg(r) : msg; toast(...[].concat(m)); } return r; }
  catch (e) { if (!e.code) console.error(e); lastError = e.message; toast('That did not go through', e.message, 'warning'); return null; }
}
function toast(title, body, tone = 'success') {
  const t = document.createElement('div'); t.className = 'dm-toast dm-toast-' + tone;
  t.innerHTML = out(h`${ic({ warning: 'triangle-alert', info: 'info' }[tone] || 'circle-check', 18)}<div><strong>${title}</strong>${body && h`<p>${np(body)}</p>`}</div><button type="button" aria-label="Dismiss">${ic('x', 14)}</button>`);
  t.lastElementChild.onclick = () => t.remove(); const box = $('#toasts'); box.append(t); while (box.children.length > 3) box.firstChild.remove(); setTimeout(() => t.remove(), tone === 'warning' ? 7000 : 4400);
}

/* ---------- formatting ---------- */
const B = b => E.BRANCHES[b];
const M3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], MF = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], D3 = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const loc = (t, b) => new Date((typeof t === 'number' ? t : Date.parse(t)) + B(b || 'CCU').tz * 6e4);
const p2 = n => String(n).padStart(2, '0');
const today = b => E.dayKey(E.now(), b || 'CCU');
const day = (t, b) => t ? dkey(loc(t, b).toISOString().slice(0, 10)) : 'Not set';
const dkey = k => k ? `${+k.slice(8, 10)} ${M3[+k.slice(5, 7) - 1]} ${k.slice(0, 4)}` : 'Not set';
const dshort = k => `${+k.slice(8, 10)} ${M3[+k.slice(5, 7) - 1]}`;
const hm = (t, b) => { const d = loc(t, b); return p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes()); };
const when = (t, b) => { if (!t) return 'Not set'; const d = loc(t, b); return `${d.getUTCDate()} ${M3[d.getUTCMonth()]}, ${hm(t, b)} ${B(b || 'CCU').tzn}`; };
const range = (x, y) => x === y ? dshort(x) : dshort(x) + ' to ' + dshort(y);
const mon = k => MF[+k.slice(5) - 1] + ' ' + k.slice(0, 4);
const toIn = (t, b) => loc(t, b).toISOString().slice(0, 16), fromIn = (v, b) => v ? new Date(Date.parse(v + 'Z') - B(b).tz * 6e4).toISOString() : '';
const sym = c => c === 'INR' ? '\u20b9' : c + ' ';
const money = (m, c) => sym(c) + (m / 100).toLocaleString(c === 'INR' ? 'en-IN' : 'en-AE', { minimumFractionDigits: m % 100 ? 2 : 0, maximumFractionDigits: 2 });
const mshort = (m, c) => money(Math.round(m / 100) * 100, c); // whole units, same format everywhere
const kg = x => Number(x).toLocaleString('en-IN') + ' kg';
const pl = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');
const cust = id => E.S.customers.find(c => c.id === id) || {}, emp = id => E.S.employees.find(e => e.id === id) || {}, L = s => E.LANES[s.lane];
const count = (l, f) => l.filter(f).length;

/* ---------- components ---------- */
// one icon size and stroke everywhere; the tick inside a checkbox is the only smaller one
const ic = (n, s = 16) => { const z = s <= 12 ? 12 : 16; return h`<svg width="${z}" height="${z}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${z === 12 ? 3 : 1.5}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${{ html: ICONS[n] || '' }}</svg>`; };
// captions and labels end without a full stop; text of several sentences keeps them
const np = t => typeof t === 'string' && !/[.?]\s+\S/.test(t) ? t.replace(/\.$/, '') : t;
const TONE = { green: 'Closed Delivered Accepted Succeeded Approved Active Eligible Available Resolved OnDuty Converted Completed Present Open. Verified Hired Current Paid Synced', amber: 'Delayed Pending NotStarted PODSubmitted Submitted Open Maintenance Late Paused Expiring', mile: 'InTransit PickedUp OutForDelivery', red: 'Exception Failed Rejected Ineligible Inactive Cancelled Expired Absent Declined Lost' };
const toneOf = s => (Object.entries(TONE).find(([, l]) => l.split(' ').includes(s)) || ['slate'])[0];
const NICE = { OnDuty: 'On duty', NotStarted: 'Not started', 'Open.': 'Open', Expiring: 'Expiring soon', Leave: 'On leave', Synced: 'In the directory' };
const pill = (t, tone = 'slate', dot = true) => h`<span class="dm-pill dm-pill-${tone}">${dot && h`<i></i>`}${t}</span>`; // a status dot and plain text, no coloured capsule
const chip = s => pill(NICE[s] || E.label(s), toneOf(s));
const tag = t => h`<span class="dm-chip">${t}</span>`;
const a = (href, t) => h`<a class="ln" href="${href}">${t}</a>`;
const bcls = c => 'dm-btn ' + c.split(' ').filter(Boolean).map(x => ({ pri: 'dm-btn-primary', sm: 'dm-btn-sm', lg: 'dm-btn-lg', ok: 'dm-btn-success', no: 'dm-btn-danger', ghost: 'dm-btn-ghost' }[x] || x)).join(' ');
const data = d => Object.entries(d).filter(([, v]) => v !== undefined).map(([k, v]) => h` data-${k}="${v}"`);
const btn = (t, act, d = {}, cls = '', icon) => h`<button type="button" class="${bcls(cls)}" data-do="${act}"${data(d)}>${icon && ic(icon, 14)}${t}</button>`;
const lnk = (t, href, cls = '', icon) => h`<a class="${bcls(cls)}" href="${href}">${icon && ic(icon, 14)}${t}</a>`;
const hbtn = (t, href, icon) => lnk(t, href, '', icon);
const num = x => h`<span class="dm-num">${x}</span>`;
const empty = (title, body, icon = 'inbox', act) => h`<div class="dm-empty"><div class="dm-empty-icon">${ic(icon)}</div><strong>${title}</strong>${body && h`<p>${np(body)}</p>`}${act}</div>`;
// a column name that starts with # is numeric, with ~ may wrap
const tbl = (cols, rows, none) => {
  const c = cols.map(x => ({ t: x.replace(/^[#~]/, ''), k: x[0] === '#' ? 'dm-num' : x[0] === '~' ? 'dm-wrap' : '' }));
  return rows.length ? { flush: true, html: out(h`<div class="dm-table-wrap" tabindex="0"><table class="dm-table"><thead><tr>${c.map(x => h`<th class="${x.k === 'dm-wrap' ? '' : x.k}">${x.t}</th>`)}</tr></thead><tbody>${rows.map(r => h`<tr>${r.map((v, i) => h`<td class="${c[i].k}">${v}</td>`)}</tr>`)}</tbody></table></div>`) } : empty(...[].concat(none || 'Nothing here yet'));
};
const card = (title, sub, body, act, cls = '') => h`<section class="dm-card ${cls}">${(title || act) && h`<header class="dm-card-head"><div>${title && h`<h2>${title}</h2>`}${sub && h`<p>${np(sub)}</p>`}</div>${act && h`<div class="dm-card-action">${act}</div>`}</header>`}<div class="dm-card-body ${body.flush ? 'dm-card-flush' : ''}">${body}</div></section>`;
const grid = (k, ...c) => h`<div class="dm-grid dm-grid-${k}">${c}</div>`;
const stack = (...c) => h`<div class="dm-stack">${c}</div>`;
const page = (group, title, sub, acts, ...body) => h`<div class="dm-page"><header class="dm-page-head"><div><h1>${title}</h1>${sub && h`<p class="dm-page-sub">${np(sub)}</p>`}</div>${acts && h`<div class="dm-page-actions">${acts}</div>`}</header>${body}</div>`;

// dashboards are titled by the day they describe
const dayTitle = b => { const k = loc(E.now(), b || 'CCU'); return h`${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][k.getUTCDay()]} <span class="dim">${k.getUTCDate()} ${MF[k.getUTCMonth()]}</span>`; };
const dash = (sub, acts, ...body) => page('', dayTitle(), sub, acts, ...body);

const stat = (label, value, sub, o = {}) => { const t = { html: o.href ? 'a' : 'div' }; return h`<${t} class="dm-stat" ${o.href && h`href="${o.href}"`}><span class="dm-stat-label">${label}</span><strong class="dm-stat-value ${String(value).length > 9 && 'long'}">${value}</strong>${sub && h`<span class="dm-stat-sub">${np(sub)}</span>`}</${t}>`; };
const stats = (...c) => h`<div class="dm-stats">${c}</div>`;
const kvs = l => l.filter(Boolean).map(([k, v]) => h`<div class="dm-kv"><span>${k}</span><strong>${v}</strong></div>`);
const mini = l => h`<div class="dm-mini-stats">${l.filter(Boolean).map(([k, v, s]) => h`<div class="dm-mini"><span>${k}</span><strong>${v}</strong>${s && h`<small>${s}</small>`}</div>`)}</div>`;

const av = (n, s = 32) => h`<span class="dm-avatar" style="width:${s}px;height:${s}px;font-size:${Math.max(12, s * .36)}px" aria-hidden="true">${n.split(' ').map(x => x[0]).slice(0, 2).join('')}</span>`;
const person = (n, sub, s = 30, href) => h`<div class="dm-person">${av(n, s)}<div><strong>${href ? a(href, n) : n}</strong><small>${sub}</small></div></div>`;
const notice = (tone, b) => h`<div class="dm-notice dm-notice-${tone}">${ic({ success: 'circle-check', warning: 'triangle-alert' }[tone] || 'info', 16)}<div>${b}</div></div>`;
const prog = (v, tone = 'blue', label = 'Progress', ht = 8) => h`<div class="dm-progress" style="height:${ht}px" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(v)}" aria-label="${label}"><span class="dm-progress-${tone}" style="width:${v}%"></span></div>`;
const seg = (key, o, v) => h`<div class="dm-seg dm-seg-sm" role="group">${o.map(([k, t]) => h`<button type="button" data-do="seg" data-k="${key}" data-v="${k}" data-active="${k === v}" aria-pressed="${k === v}">${t}</button>`)}</div>`;
const sv = (k, d) => UI.seg[k] || d;
const searchBox = (key, ph) => h`<label class="dm-search">${ic('search')}<input id="s-${key}" type="search" data-find="${key}" value="${UI.find[key] || ''}" placeholder="${ph}" aria-label="${ph}"></label>`;
const hit = (key, ...f) => { const q = (UI.find[key] || '').trim().toLowerCase(); return !q || f.join(' ').toLowerCase().includes(q); };
const row = (icon, tone, title, meta, trail, href) => { const b = h`<div class="dm-row-lead"><span class="dm-row-icon">${ic(icon)}</span></div><div class="dm-row-main"><p class="dm-row-title">${title}</p>${meta && h`<p class="dm-row-meta">${meta}</p>`}</div>${trail && h`<div class="dm-row-trail">${trail}</div>`}`; return href ? h`<a class="dm-row dm-row-click" href="${href}">${b}</a>` : h`<div class="dm-row">${b}</div>`; };
const list = (...c) => h`<div class="dm-list">${c}</div>`;
const approval = (name, sub, body, acts) => h`<div class="dm-approval">${av(name, 36)}<div class="dm-approval-main"><strong>${name}</strong><small>${sub}</small><p>${body}</p></div><div class="dm-approval-actions">${acts}</div></div>`;
const stepper = (s, cur) => h`<ol class="dm-stepper">${s.map((x, i) => h`<li data-state="${i < cur ? 'done' : i === cur ? 'current' : 'todo'}"><span>${i < cur ? ic('check', 14) : i + 1}</span><p>${x}</p></li>`)}</ol>`;
const title = t => h`<p class="dm-section-title">${t}</p>`;
const img = (src, alt, kind) => src === 'sample' ? (kind === 'sig' ? SIG : BOX) : h`<img src="${/^data:image\/(png|jpeg);base64,/.test(src) ? src : ''}" alt="${alt}">`;
const SIGD = 'M18 62c16-40 30-48 34-32s-18 42-8 36 22-34 30-30-8 26 2 24 16-26 24-22-4 22 6 20 18-30 28-28-10 30 4 26 26-22 40-18 22 10 44-4';
const SIG = h`<svg viewBox="0 0 240 90" role="img" aria-label="Sample signature"><path d="${SIGD}" fill="none" stroke="#1c2530" stroke-width="3" stroke-linecap="round"/></svg>`;
const BOX = h`<svg viewBox="0 0 320 200" role="img" aria-label="Sample delivery photo: cartons at a loading bay"><rect width="320" height="200" fill="#c9d3d6"/><rect y="138" width="320" height="62" fill="#8d9a9e"/><rect x="40" y="18" width="240" height="120" fill="#5d6d73"/><path d="M40 42h240M40 66h240M40 90h240M40 114h240" stroke="#50605f"/><g><path d="M66 168h196l-10 10H76z" fill="#6d5230"/><rect x="72" y="112" width="58" height="56" fill="#c99a5b"/><rect x="130" y="112" width="58" height="56" fill="#b98848"/><rect x="188" y="112" width="58" height="56" fill="#c99a5b"/><rect x="98" y="58" width="58" height="54" fill="#d3a769"/><rect x="156" y="58" width="58" height="54" fill="#bf8f50"/><path d="M96 112v56M154 112v56M212 112v56M122 58v54M180 58v54" stroke="#e9d3a9" stroke-width="7"/></g><text x="310" y="192" text-anchor="end" font-size="13" fill="#fff">Sample photo</text></svg>`;
// Placeholder mark: the pack has no Vertical logo. Replace the svg to rebrand every page.
// A kilometre stone, in one flat colour.
const mark = s => h`<svg width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true" class="mk"><path d="M4 10a8 8 0 0 1 16 0v.5H4zM4 13h16v8H4z" fill="currentColor"/></svg>`;
const brand = s => h`<span class="bl">${mark(s)}<strong>Vertical</strong></span>`;

/* The road: asphalt, a centre line that turns yellow behind the truck, and distances from the origin.
   Large versions stand a kilometre stone at each stop. */
const TRUCK = h`<rect x="1" y="3" width="29" height="17" rx="1.5" fill="#f5b800"/><path d="M1 8h29M8 3v17M15 3v17M22 3v17" stroke="#171717" stroke-opacity=".16"/><path d="M31 8h7.5a2 2 0 0 1 1.7.9l4.3 6.3a2 2 0 0 1 .3 1.1V20H31z" fill="#f5b800"/><path d="M34 10.5h4l3.3 5H34z" fill="#26323a"/><path d="M1 20h44v1.8H1z" fill="#171717"/><g fill="#171717" stroke="#9a9aa0" stroke-width="1.2"><circle cx="9" cy="22.5" r="3.4"/><circle cx="17" cy="22.5" r="3.4"/><circle cx="38" cy="22.5" r="3.4"/></g>`;
function line(s, big) {
  const st = L(s).stops, moving = ['InTransit', 'Delayed', 'Exception', 'PickedUp', 'OutForDelivery', 'PODSubmitted', 'Delivered', 'Closed'].includes(s.status), end = st.length - 1, km = st[end][1];
  const done = ['OutForDelivery', 'PODSubmitted', 'Delivered', 'Closed'].includes(s.status), at = done ? 100 : moving ? st[s.stop][1] / km * 100 : 0, stuck = ['Delayed', 'Exception'].includes(s.status);
  return h`<div class="line ${big ? 'big' : ''} ${stuck ? 'stuck' : ''}" role="img" aria-label="${s.id} is ${E.label(s.status)}${moving ? ' at ' + (done ? L(s).to : st[s.stop][0]) : ''}, ${km} km in all"><i style="width:${at}%"></i>${st.map((x, i) => h`<u class="${moving && (done || i <= s.stop) ? 'hit' : ''} ${i && i < end ? 'mid' : ''}" style="left:${x[1] / km * 100}%">${big && h`<b>${x[1]}</b>`}<small>${x[0]}${!big && h`<em>${x[1]} km</em>`}</small></u>`)}${moving && h`<svg class="truck" style="left:${at}%" viewBox="0 0 46 27" aria-hidden="true">${TRUCK}</svg>`}</div>`;
}

/* ---------- charts: grey by default, yellow for the one thing that matters, red for a problem ---------- */
const slot = n => `var(--viz-${n})`;
const legend = l => h`<ul class="viz-legend">${l.map(s => h`<li><span class="viz-key-rect" style="background:${slot(s.slot)}"></span><span>${s.name}</span></li>`)}</ul>`;
let VIZ = [];
// o: {type:'bar'|'line', labels, tips, series:[{name,values,slot}], fmt, axis, label, height}
const viz = o => { const i = VIZ.push(o) - 1, f = o.fmt || String; return h`<div class="viz">${o.series.length > 1 && legend(o.now ? [o.series[0], { name: o.now, slot: 4 }, ...o.series.slice(1)] : o.series)}<div class="viz-frame" data-viz="${i}" style="height:${o.height || 220}px"></div><details class="viz-data"><summary>Show as table</summary><table class="dm-table"><thead><tr><th></th>${o.series.map(s => h`<th class="dm-num">${s.name}</th>`)}</tr></thead><tbody>${o.labels.map((l, k) => h`<tr><td>${(o.tips || o.labels)[k]}</td>${o.series.map(s => h`<td class="dm-num">${f(s.values[k])}</td>`)}</tr>`)}</tbody></table></details></div>`; };
const nice = (lo, hi) => { if (hi <= lo) hi = lo + 1; const raw = (hi - lo) / 4, m = 10 ** Math.floor(Math.log10(raw)), x = raw / m, st = Math.max((x < 1.5 ? 1 : x < 3 ? 2 : x < 7 ? 5 : 10) * m, 1e-6), a = Math.floor(lo / st) * st, b = Math.ceil(hi / st) * st, t = []; for (let v = a; v <= b + st / 1e3; v += st) t.push(+v.toFixed(6)); return { lo: a, hi: b, t }; };
const topBar = (x, y, w, ht) => { const r = Math.min(4, w / 2, ht); return ht <= 0 ? '' : `M${x},${y + ht}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + ht}Z`; };
function drawViz(el) {
  const o = VIZ[+el.dataset.viz], W = el.clientWidth, H = o.height || 220; if (!W) return; el.dataset.w = W;
  const bar = o.type === 'bar', f = o.fmt || String, ax = o.axis || f, m = { t: 12, r: bar ? 8 : 52, b: 28, l: 36 }, pw = Math.max(10, W - m.l - m.r), ph = H - m.t - m.b, n = o.labels.length, tot = o.labels.map((_, i) => o.series.reduce((x, s) => x + s.values[i], 0)), all = o.series.flatMap(s => s.values);
  const sc = bar ? nice(0, Math.max(...tot)) : nice(Math.min(...all), Math.max(...all)), ticks = o.whole ? sc.t.filter(Number.isInteger) : sc.t, Y = v => m.t + ph - (v - sc.lo) / (sc.hi - sc.lo) * ph, band = pw / n, X = i => bar ? m.l + band * i + band / 2 : m.l + i / Math.max(1, n - 1) * pw;
  const every = Math.max(1, Math.ceil((Math.max(...o.labels.map(t => String(t).length)) * 7 + 8) / (pw / n))); // skip labels that would touch, always keeping the last
  const axes = h`${ticks.map(t => h`<line x1="${m.l}" x2="${m.l + pw}" y1="${Y(t)}" y2="${Y(t)}" class="${t === sc.lo ? 'viz-baseline' : 'viz-grid'}"/><text x="${m.l - 8}" y="${Y(t)}" class="viz-axis" text-anchor="end" dominant-baseline="middle">${ax(t)}</text>`)}${o.labels.map((t, i) => (n - 1 - i) % every ? '' : h`<text x="${X(i)}" y="${H - 7}" class="viz-axis" text-anchor="${!bar && i === 0 ? 'start' : 'middle'}">${t}</text>`)}`;
  let marks; if (bar) { const w = Math.min(40, band * .56); marks = o.labels.map((_, i) => { let base = 0; const last = o.series.reduce((x, s, k) => s.values[i] ? k : x, -1); return h`<g data-i="${i}">${o.series.map((s, k) => { const v = s.values[i]; if (!v) return ''; const y0 = Y(base), y1 = Y(base + v), hh = y0 - y1 - (base ? 2 : 0); base += v; const fill = slot(o.now && !k && i === n - 1 ? 4 : s.slot); return k === last ? h`<path d="${topBar(X(i) - w / 2, y1, w, hh)}" fill="${fill}"/>` : h`<rect x="${X(i) - w / 2}" y="${y1}" width="${w}" height="${Math.max(0, hh)}" fill="${fill}"/>`; })}</g>`; }); }
  else marks = o.series.map(s => { const p = s.values.map((v, i) => `${X(i)},${Y(v)}`); return h`<path d="M${X(0)},${Y(sc.lo)}L${p.join('L')}L${X(n - 1)},${Y(sc.lo)}Z" fill="${slot(s.slot)}" opacity=".1"/><path d="M${p.join('L')}" fill="none" stroke="${slot(s.slot)}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${X(n - 1)}" cy="${Y(s.values[n - 1])}" r="4" fill="${slot(s.slot)}" class="viz-ring"/><text x="${X(n - 1) + 8}" y="${Y(s.values[n - 1])}" class="viz-end-label" dominant-baseline="middle">${f(s.values[n - 1])}</text>`; });
  el.innerHTML = out(h`<svg width="${W}" height="${H}" role="img" aria-label="${o.label}">${axes}<line class="viz-crosshair" y1="${m.t}" y2="${m.t + ph}" visibility="hidden"/>${marks}</svg><div class="viz-tooltip" hidden></div>`);
  const tip = el.lastElementChild, cross = el.querySelector('.viz-crosshair'), svg = el.firstElementChild;
  svg.onpointermove = e => {
    const x = e.clientX - el.getBoundingClientRect().left, i = Math.max(0, Math.min(n - 1, bar ? Math.floor((x - m.l) / band) : Math.round((x - m.l) / pw * (n - 1)))); if (tip.dataset.i === String(i) && !tip.hidden) return; tip.dataset.i = i; tip.hidden = false;
    tip.innerHTML = out(h`<p class="viz-tooltip-title">${(o.tips || o.labels)[i]}</p>${o.series.map((s, k) => h`<div class="viz-tooltip-row"><span class="viz-key-line" style="background:${slot(o.now && !k && i === n - 1 ? 4 : s.slot)}"></span><strong>${f(s.values[i])}</strong><span>${s.name}</span></div>`)}`);
    tip.style.left = Math.max(4, Math.min(X(i) + 14, W - 176)) + 'px'; tip.style.top = '4px'; if (!bar) { cross.setAttribute('x1', X(i)); cross.setAttribute('x2', X(i)); cross.setAttribute('visibility', 'visible'); }
    svg.querySelectorAll('g[data-i]').forEach(g => { g.style.opacity = +g.dataset.i === i ? 1 : .45; });
  };
  svg.onpointerleave = () => { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); svg.querySelectorAll('g[data-i]').forEach(g => { g.style.opacity = 1; }); };
}
const hydrate = () => document.querySelectorAll('[data-viz]').forEach(el => { if (+el.dataset.w !== el.clientWidth) drawViz(el); });
addEventListener('resize', () => hydrate());
const hbars = (items, o = {}) => { const mx = o.max || Math.max(1, ...items.map(i => i[1])), f = o.fmt || String; return h`<ul class="viz-hbars">${items.map(([t, v, href, note]) => { const b = h`<div class="viz-hbars-head"><span>${t}</span><strong>${f(v)}</strong></div><div class="viz-hbars-track"><span style="width:${v ? Math.max(1.5, v / mx * 100) : 0}%;background:${slot(t === o.hi ? 4 : 1)}"></span></div>${note && h`<p class="viz-hbars-sub">${note}</p>`}`; return h`<li>${href ? h`<a href="${href}">${b}</a>` : b}</li>`; })}</ul>`; };
const funnel = s => h`<ol class="viz-funnel">${s.map(([t, v], i, n) => { const p = i && s[i - 1][1]; return h`<li><div class="viz-funnel-label"><span>${t}</span><small>${i ? (p ? Math.round(v / p * 100) + '% of previous' : 'None yet') : 'Start'}</small></div><div class="viz-funnel-track"><span style="width:${v / (s[0][1] || 1) * 82}%;background:${slot(i === n.length - 1 ? 4 : 1)}"></span><strong>${v}</strong></div></li>`; })}</ol>`;
const ring = (v, s, col, big, small, label) => { const r = (s - 9) / 2, c = 2 * Math.PI * r; return h`<div class="viz-ring-wrap" style="width:${s}px;height:${s}px" role="img" aria-label="${label}"><svg width="${s}" height="${s}"><circle cx="${s / 2}" cy="${s / 2}" r="${r}" fill="none" stroke="var(--viz-track)" stroke-width="9"/><circle cx="${s / 2}" cy="${s / 2}" r="${r}" fill="none" stroke="${slot(col)}" stroke-width="9" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - Math.max(0, Math.min(100, v)) / 100)}" transform="rotate(-90 ${s / 2} ${s / 2})"/></svg><div class="viz-ring-center"><strong>${big}</strong>${small && h`<span>${small}</span>`}</div></div>`; };
