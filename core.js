/* Shared helpers: talking to Google, showing pages, dialogs, images. */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const app = $('#app'), DEMO = !window.I2R_API;
const h = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const J = (s, d = []) => { try { return s ? JSON.parse(s) : d; } catch { return d; } };
const wait = ms => new Promise(r => setTimeout(r, ms));
const store = { get(k) { try { return JSON.parse(localStorage.getItem('i2r_' + k)); } catch { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem('i2r_' + k) : localStorage.setItem('i2r_' + k, JSON.stringify(v)); } catch { /* private mode */ } } };
const newId = () => [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join('');
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = iso => { if (!iso) return ''; const [y, m, d] = iso.slice(0, 10).split('-').map(Number); return `${d} ${MON[m - 1]} ${y}`; };
const stamp = iso => iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }) : '';
const clock = t => { const m = /^(\d\d):(\d\d)$/.exec(t || ''); return m ? `${m[1] % 12 || 12}:${m[2]} ${m[1] < 12 ? 'AM' : 'PM'}` : t; };
const rs = n => '₹' + Number(n || 0).toLocaleString('en-IN');
const BUILD = '8';
let SITE_V = 0, SITE = null, ME = null, G = null, BACK = null;

/* ---------- server ---------- */
const AGAIN = ['saveSettings', 'mailPreview', 'content', 'register', 'payInfo', 'submitPayment', 'pass', 'certCheck', 'file', 'me', 'gateList', 'verifyEntry', 'adminData', 'privateFile', 'putFile', 'seats', 'entryInfo', 'payOrder', 'payDone', 'payCheck', 'feedback', 'history'], BIG = ['register', 'submitPayment', 'putFile', 'payOrder', 'payDone'];
const SYNC = ['cancelMessage', 'saveSettings', 'saveEvent', 'saveSponsor', 'saveStaff', 'removeStaff', 'confirmPayments', 'decide', 'unverify', 'paperVerify', 'editEntry', 'addParticipant', 'setPhoto', 'retryMail', 'message', 'clearTests', 'restore'];
const adminish = r => r === 'admin' || r === 'limited';
const keepMe = m => { ME = m; store.set('role', m.role); store.set('perms', m.perms || ''); };
// Only decides what to show. The server checks every permission again.
const can = any => store.get('role') === 'admin' || (store.get('role') === 'limited' && any.split(' ').some(p => (store.get('perms') || '').split(',').includes(p)));
let FRESH = 0;   // when the admin data last came along with a save
class ApiError extends Error { constructor(m, code) { super(m); this.code = code; } }
async function api(action, data = {}) {
  const both = adminish(ME?.role) && SYNC.includes(action); if (action === 'adminData') data = { ...data, have: A?.v };
  const body = JSON.stringify({ action, data, token: store.get('token'), sync: both, have: both ? A?.v : undefined });
  for (let i = 0; ; i++) {
    let r;
    if (DEMO) { await wait(150); r = JSON.parse(BACK.doPost({ postData: { contents: body } }).getContent()); BACK.tick(); }
    else try {
      const c = new AbortController(), t = setTimeout(() => c.abort(), ['mailFile', 'upload'].includes(action) ? 300000 : 60000);
      r = await (await fetch(window.I2R_API, { method: 'POST', body, signal: c.signal })).json(); clearTimeout(t);
    } catch { r = { ok: false, code: 'NET', error: 'No connection to the server. Check your internet and try again.' }; }
    if (r.all) { merge(r.all); FRESH = Date.now(); } else if (!['adminData', 'content', 'file', 'privateFile', 'seats', 'entryInfo', 'gateList'].includes(action)) FRESH = 0;
    if (r.ok) return r.data;
    if (i === 1 && BIG.includes(action)) toast('Many people are using the site right now. You are in the queue. Keep this page open.');
    if (i < (BIG.includes(action) ? 7 : 3) && (r.code === 'BUSY' || (r.code === 'NET' && navigator.onLine && AGAIN.includes(action)))) { await wait(Math.min(9000, 900 * 2 ** i) + Math.random() * 1500); continue; }
    if (r.code === 'LOGIN') { store.set('token', null); ME = null; }
    throw new ApiError(r.error, r.code);
  }
}

/* The server sends only what changed. Everything else stays as this page already has it. */
let A = null; const ROWS = { Registrations: ['regs', 'regId'], Entries: ['entries', 'entryId'] }, WAITING = [];
function merge(n) {
  const { patch = {}, ...rest } = n, old = JSON.stringify(A?.v); A = { ...A, ...rest };
  for (const t in patch) { const [k, id] = ROWS[t], at = new Map(A[k].map((x, i) => [x[id], i])); A[k] = A[k].slice(); patch[t].forEach(x => at.has(x[id]) ? A[k][at.get(x[id])] = x : A[k].push(x)); }
  if (patch.Registrations) A.joined = A.regs.reduce((t, r) => t + (r.status === 'confirmed' ? Number(r.people) : 0), 0);
  if (WAITING.length) { A.settings = { ...A.settings }; WAITING.forEach(w => Object.assign(A.settings, w)); }   // changes still on their way
  keepMe(A.me); return old !== JSON.stringify(A.v);
}
/* The staff pages are a big part of the code. Visitors never download them. */
let STAFF = null;
const staffCode = () => STAFF ||= Promise.all(['launch', 'staff', 'mail', 'cert', 'money', 'edit'].map(f => script(f + '.js?v=' + BUILD))).then(() => editBar()).catch(e => { STAFF = null; throw e; });

/* ---------- files kept in Google Drive ---------- */
const FILES = {};
async function fileData(id) {
  if (/^(img|files)\//.test(id)) return id;
  return FILES[id] ||= (async () => {
    const near = SITE?.links?.[id];
    if (/^data\//.test(near || '')) try { const r = await fetch(near); if (r.ok) return URL.createObjectURL(await r.blob()); } catch { /* not there yet: ask Google */ }
    const key = location.origin + '/_i2r/' + id;
    try { const hit = await (await caches.open('i2r')).match(key); if (hit) return await hit.text(); } catch { /* no cache here */ }
    const d = (await api('file', { id })).data;
    try { await (await caches.open('i2r')).put(key, new Response(d)); } catch { /* fine */ }
    return d;
  })().catch(e => { delete FILES[id]; throw e; });
}
const pic = (id, alt, cls = '') => !id ? '' : `<img class="${cls}" alt="${h(alt)}" ${/^img\//.test(id) ? `src="${h(id)}"` : `data-file="${h(id)}"`} loading="lazy">`;
function loadPics(root = document) {
  $$('img[data-file]', root).forEach(async im => {
    const id = im.dataset.file, link = SITE?.links?.[id]; im.removeAttribute('data-file');
    const slow = async () => { try { im.src = await fileData(id); } catch { im.remove(); } };
    if (link && !FILES[id]) { im.onerror = () => { im.onerror = null; slow(); }; im.src = link; } else slow();
  });
}
async function download(name, data) {
  if (DEMO) return toast('Downloads work on the live website, not in this demo.');
  const a = document.createElement('a'), b = data instanceof Blob ? data : await (await fetch(data)).blob(), u = URL.createObjectURL(b);
  a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000);
}
async function shrink(file, max, type = 'image/jpeg', q = .86) {
  const u = URL.createObjectURL(file);
  try {
    const im = new Image(); im.src = u; try { await im.decode(); } catch { throw new Error('This picture could not be opened. Use a JPG or PNG.'); }
    const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
    const x = c.getContext('2d'); if (type === 'image/jpeg') { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); } x.drawImage(im, 0, 0, c.width, c.height);
    let s = c.toDataURL(type, q); while (type === 'image/jpeg' && q < .8 && s.length > 1e6) s = c.toDataURL(type, q -= .12); return s;
  } finally { URL.revokeObjectURL(u); }
}
const readFile = f => new Promise((y, n) => { const r = new FileReader(); r.onload = () => y(r.result); r.onerror = n; r.readAsDataURL(f); });
function qrSvg(text, mode) { const q = qrcode(0, 'M'); q.addData(text, mode); q.make(); return q.createSvgTag({ scalable: true, margin: 2 }); }

/* ---------- small interface parts ---------- */
let toastT; function toast(m) { const t = $('#toast'); t.textContent = m; t.className = 'on'; clearTimeout(toastT); toastT = setTimeout(() => t.className = '', 4500); }
function dialog(html, onOk) {   // onOk(form) may throw to keep the dialog open
  const d = $('#dlg');
  return new Promise(done => {
    d.innerHTML = `<form class="dl" novalidate>${html}</form>`; loadPics(d);
    const f = $('form', d), end = v => { d.onclose = null; if (d.open) d.close(); d.innerHTML = ''; done(v); };
    d.onclose = () => { if (!d.open) end(null); };   // ignores the late event of a dialog just before this one
    f.onclick = e => { if (e.target.closest('[data-close]')) end(null); };
    f.onsubmit = async e => { e.preventDefault(); const b = e.submitter, er = $('.err', f); if (b) b.disabled = true; if (er) er.textContent = ''; try { end((onOk ? await onOk(f, e.submitter) : true) ?? true); } catch (x) { if (er) { er.textContent = x.message; er.scrollIntoView({ block: 'nearest' }); } else toast(x.message); if (b) b.disabled = false; } };
    if (d.open) d.close(); d.showModal();
  });
}
const buttons = (ok, cls = '') => `<div class="row"><button class="btn ${cls}">${h(ok)}</button><button type="button" class="btn light" data-close>Cancel</button></div>`;
const ask = (title, text, ok, cls) => dialog(`<h3>${h(title)}</h3><p>${h(text)}</p><p class="err"></p>${buttons(ok, cls)}`);
const askReason = (title, hint, ok, fn) => dialog(`<h3>${h(title)}</h3><label class="f">Reason<small>${h(hint)}</small><textarea name="reason" required></textarea></label><p class="err"></p>${buttons(ok, 'red')}`, f => fn(f.reason.value));
const F = (label, name, val = '', o = {}) => `<label class="f">${h(label)}${o.hint ? `<small>${h(o.hint)}</small>` : ''}${o.area ? `<textarea name="${name}" rows="${o.area}">${h(val)}</textarea>`
  : o.opts ? `<select name="${name}">${o.opts.map(x => { const [v, t] = Array.isArray(x) ? x : [x, x]; return `<option value="${h(v)}" ${String(v) === String(val) ? 'selected' : ''}>${h(t)}</option>`; }).join('')}</select>`
  : `<input name="${name}" type="${o.type || 'text'}" value="${h(val)}" ${o.attr || ''}>`}</label>`;
const vals = f => Object.fromEntries($$('[name]', f).map(e => [e.name, e.type === 'checkbox' ? e.checked : e.value.trim()]));
async function busy(btn, fn) { if (btn?.disabled) return; if (btn) btn.disabled = true; try { return await fn(); } catch (e) { toast(e.message); if (e.code === 'LOGIN') route(); } finally { if (btn) btn.disabled = false; } }

/* ---------- colours, chosen in the admin page ---------- */
const COLOURS = { colorMain: '#5a1033', colorLight: '#fbeed6', colorAccent: '#ff9a62' };
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const mix = (c, to, k) => '#' + rgb(c).map(v => Math.round(v + (to - v) * k).toString(16).padStart(2, '0')).join('');
const lum = c => { const [r, g, b] = rgb(c).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
function paint(s = {}) {
  const [m, c, a] = Object.keys(COLOURS).map(k => /^#[0-9a-f]{6}$/i.test(s[k] || '') ? s[k] : COLOURS[k]);
  for (const [k, v] of Object.entries({ m, d: mix(m, 0, .39), c, c2: mix(c, 255, .55), a })) document.documentElement.style.setProperty('--' + k, v);
}

/* ---------- pages ---------- */
let leave = null;
const show = html => { app.innerHTML = html; loadPics(app); rise(app); headerState(); };
const SECTIONS = ['home', 'events', 'schedule', 'people', 'sponsors', 'winners', 'faq', 'contact'];
async function route() {
  if (leave) { leave(); leave = null; }
  const p = decodeURIComponent(location.hash.slice(1)) || 'home'; let m;
  $('#foot').hidden = p === 'staff';
  try {
    if (p === 'staff') { if (!STAFF) show('<p class="wait">Opening…</p>'); await staffCode(); await staffPage(); }
    else if (!SITE) return;
    else if (SITE.closed) closedPage();
    else if (SECTIONS.includes(p)) { if (!$('#events') || app.dataset.v !== String(SITE_V)) { homePage(); await wait(30); } p === 'home' ? scrollTo(0, 0) : $('#' + p)?.scrollIntoView(); return; }
    else if (m = /^event-(.+)$/.exec(p)) eventPage(m[1]);
    else if (m = /^register-(.+)$/.exec(p)) registerPage(m[1]);
    else if (m = /^pay-(IR27-\d+)-(\w+)$/.exec(p)) await payPage(m[1], m[2]);
    else if (m = /^pass-(\w+)$/.exec(p)) await passPage(m[1]);
    else if (m = /^cert-([\w-]+)$/.exec(p)) await certPage(m[1]);
    else if (p === 'mypass') myPassPage();
    else if (p === 'policies') policyPage();
    else { location.hash = '#home'; return; }
  } catch (e) { show(`<section><div class="wrap narrow"><h2>That did not work</h2><p>${h(e.message)}</p><div class="row"><button class="btn" onclick="route()">Try again</button><a class="btn light" href="#home">Home</a></div></div></section>`); }
  scrollTo(0, 0);
}
async function reload() {
  if (A && SITE && window.localSite && can('content events sponsors')) return localSite();   // an admin's page already knows everything
  let s = null;
  if (!DEMO && !(store.get('token') && adminish(store.get('role')))) try {   // the ready-made copy on GitHub: quick, and it does not mind a crowd
    const r = await fetch('data/site.json?' + Math.floor(Date.now() / 60000)); if (r.ok) { s = await r.json(); s.fast = true; }
  } catch { /* not there: ask Google */ }
  SITE = s || await api('content'); SITE_V++; store.set('site', DEMO || SITE.preview ? null : SITE); dress();
}
function dress() {
  paint(SITE.settings); footer(); $('#nav').style.display = $('#menu').style.display = SITE.closed ? 'none' : '';
  window.editBar?.(); popup(); const b = $('#prev'); b.hidden = !SITE.preview; b.textContent = SITE.preview ? 'The website is closed. Only admins can see it. Open it from Staff login, Website text.' : '';
}
async function start() {
  lightHero(); headerState();
  addEventListener('hashchange', route);
  if (store.get('token')) staffCode().catch(() => {});
  if (DEMO) { await staffCode(); await startDemo(); await reload(); return route(); }
  SITE = store.get('site');                                  // last seen copy first, so the page opens at once
  const old = SITE && JSON.stringify(SITE); if (SITE) { dress(); route(); } else if (location.hash === '#staff') route();
  try {
    await reload();
    if (location.hash === '#staff' || JSON.stringify(SITE) === old) return;
    const typing = app.querySelector('form'), y = scrollY; if (typing && !SITE.closed) return;   // never wipe a form someone is filling
    await route(); if (old) scrollTo({ top: y, behavior: 'instant' });
  } catch (e) { if (!SITE && location.hash !== '#staff') { const l = $('#h-live'); if (l) l.innerHTML = `<div class="when"><span>${h(e.message)}</span></div><button class="btn gold" onclick="location.reload()">Try again</button>`; else show(`<p class="wait">${h(e.message)}<br><br><button class="btn" onclick="location.reload()">Try again</button></p>`); } }
}
const script = src => new Promise((y, n) => { const s = document.createElement('script'); s.src = src; s.async = false; s.onload = y; s.onerror = () => n(new Error('Could not load ' + src)); document.head.append(s); });
async function startDemo() { await script('demo/google-mock.js'); await script('demo/backend.js'); await script('demo/seed.js'); G = makeGoogleMock(); BACK = makeBackend(G); seedDemo(); }
