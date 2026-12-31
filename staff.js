/* Staff area: login, entry scanner (leads and admins), admin panel (admins only).
   Hiding a button here is only for comfort. Every permission is checked again on the server. */
let A = null, TAB = 'overview', LEADEV = null;
const STATUS = { unpaid: ['Not paid yet', ''], submitted: ['Check payment', 'y'], confirmed: ['Confirmed', 'g'], rejected: ['Sent back', 'r'], refunded: ['Refunded', 'r'], cancelled: ['Cancelled', 'r'], replaced: ['Replaced', ''] };
const tag = s => `<span class="tag ${STATUS[s]?.[1] || ''}">${h(STATUS[s]?.[0] || s)}</span>`;

async function staffPage() {
  if (!store.get('token')) return loginPage();
  if (!ME) { show('<p class="wait">Opening…</p>'); const r = await api('me').catch(e => { if (e.code === 'LOGIN') return null; throw e; }); if (!r) return loginPage(); ME = r.me; LEADEV = r.events; }
  if (ME.role === 'admin') return adminPage();
  if (!LEADEV) LEADEV = (await api('me')).events;
  show(`<div class="staff"><div class="wrap"><div class="row" style="justify-content:space-between;margin-bottom:16px"><b>${h(ME.name)}, event lead</b><button class="btn light s" id="out">Log out</button></div><div id="gate"></div></div></div>`);
  $('#out').onclick = logout; gate($('#gate'), LEADEV);
}
async function logout() { const q = store.get('queue') || []; if (q.length && !await ask('Entries not sent yet', `${q.length} verified entries are still only on this phone. Connect to the internet before you log out.`, 'Log out anyway', 'red')) return; try { await api('logout'); } catch { /* already out */ } store.set('token', null); ME = A = LEADEV = null; route(); }
function loginPage() {
  show(`<section><div class="wrap narrow"><h1>Staff login</h1><p>For iSquareR admins and event leads. We email you a one-time code, so there is no password to remember or steal.</p><form id="lf" class="card" novalidate>${F('Your email', 'email', store.get('lastmail') || '', { type: 'email', attr: 'autocomplete="email"' })}<div id="cb" hidden>${F('6-digit code from the email', 'code', '', { attr: 'inputmode="numeric" maxlength="6" autocomplete="one-time-code"' })}</div><p class="err" role="alert"></p><div class="row"><button class="btn">Send me a code</button></div></form></div></section>`);
  const f = $('#lf'), b = $('button', f), er = $('.err', f); let sent = false;
  f.onsubmit = async e => {
    e.preventDefault(); b.disabled = true; er.textContent = '';
    try {
      if (!sent) { await api('loginStart', { email: f.email.value }); sent = true; $('#cb').hidden = false; f.email.readOnly = true; b.textContent = 'Log in'; f.code.focus(); toast('If this email is on the staff list, a code is on its way.'); if (DEMO) f.code.value = (G.mails.at(-1)?.subject.match(/^\d{6}/) || [''])[0]; }
      else { const r = await api('loginVerify', { email: f.email.value, code: f.code.value }); store.set('token', r.token); store.set('lastmail', r.me.email); ME = null; return route(); }
    } catch (x) { er.textContent = x.message; } b.disabled = false;
  };
}

/* ---------- entry gate ---------- */
async function sha24(t) { return [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 24); }
function gate(box, evs) {
  let list = [], stream = null, on = false, cur = null, evId = store.get('gateEv'), last = '', lastAt = 0, dead = false;
  if (!evs.some(e => e.id === evId)) evId = evs[0]?.id;
  if (!evId) { box.innerHTML = '<p>No event is assigned to you yet. Ask an admin.</p>'; return; }
  box.innerHTML = `<div class="scan">${F('Event at this entry', 'ev', evId, { opts: evs.map(e => [e.id, e.name]) })}<div class="row" style="justify-content:space-between;margin-bottom:12px"><b id="cnt"></b><button class="btn light s" id="rl">Refresh list</button></div><p class="err" id="off"></p><div id="res"></div><video id="vid" playsinline muted hidden></video><div class="row" style="margin:14px 0"><button class="btn" id="cam">Start scanning</button><label class="btn light">Scan from a photo<input type="file" accept="image/*" capture="environment" id="ph" hidden></label></div>${DEMO ? '<div class="card" id="try"></div>' : ''}${F('Or search by name, ticket or serial number', 'q', '', { attr: 'autocomplete="off"' })}<div id="hits"></div></div>`;
  const q$ = s => $(s, box), vid = q$('#vid'), res = q$('#res');
  const queue = () => store.get('queue') || [];
  const count = () => { q$('#cnt').textContent = `${list.filter(x => x.at).length} of ${list.length} entered`; const n = queue().length; q$('#off').textContent = n ? `${n} entries are saved on this phone and will be sent when the internet is back. Keep this page open.` : ''; };
  const load = async () => { try { const l = await api('gateList', { eventId: evId }); if (dead) return; const w = queue(); l.forEach(x => { const k = w.find(y => y.entryId === x.id); if (k && !x.at) { x.at = k.at; x.by = ME.name; } }); list = l; count(); tryBtns(); hits(); } catch (e) { if (e.code === 'LOGIN') return route(); toast(e.message); } };
  const tryBtns = () => { if (!DEMO) return; const a = list.find(x => !x.at), b = list.find(x => x.at); q$('#try').innerHTML = `<b>Demo:</b> pretend to scan <div class="row" style="margin:10px 0 0">${a ? `<button class="btn s green" data-id="${a.id}">A valid pass</button>` : ''}${b ? `<button class="btn s gold" data-id="${b.id}">An already used pass</button>` : ''}<button class="btn s red" data-id="x">A wrong pass</button></div>`; };
  const result = (x, method) => {
    cur = x ? { x, method } : null; try { navigator.vibrate?.(x && !x.at ? 80 : [80, 60, 80]); } catch { /* no vibration */ }
    if (!x) res.innerHTML = '<div class="res no"><p class="big">Not valid here</p><p>Not registered or not confirmed for this event. Do not allow entry. Send the person to the help desk.</p><button class="btn light" data-clear>Next person</button></div>';
    else if (x.at) res.innerHTML = `<div class="res used"><p class="big">Already entered</p><p class="who">${h(x.name)}</p><p>${h(x.ticket)}. Entered ${h(stamp(x.at))}, checked by ${h(x.by)}.</p><button class="btn" data-clear>Next person</button></div>`;
    else res.innerHTML = `<div class="res ok"><p class="big">Valid</p><p class="who">${h(x.name)}</p><p>${h(x.ticket)}, serial ${x.serial}. ${h(x.college)}${x.team ? `<br>Team ${h(x.team)}` : ''}. ${x.paid ? 'Paid' : 'Free entry'}</p><div class="row"><button class="btn gold" data-ok>Verify entry</button><button class="btn light" data-clear>Not now</button></div></div>`;
    res.scrollIntoView({ block: 'nearest' });
  };
  const clear = () => { res.innerHTML = ''; cur = null; last = ''; };
  const verify = async () => {
    const { x, method } = cur, at = new Date().toISOString(); res.innerHTML = '<div class="res"><p class="big">Saving…</p></div>';
    try {
      const r = await api('verifyEntry', { entryId: x.id, method, at }); x.at = r.at; x.by = r.by;
      if (r.already) return result(x);
      res.innerHTML = `<div class="res ok"><p class="big">Entry verified</p><p class="who">${h(x.name)}</p></div>`;
    } catch (e) {
      if (e.code !== 'NET') { res.innerHTML = `<div class="res no"><p class="big">Not saved</p><p>${h(e.message)}</p></div>`; if (e.code === 'LOGIN') route(); return; }
      store.set('queue', [...queue(), { entryId: x.id, at, name: x.name }]); x.at = at; x.by = ME.name;
      res.innerHTML = `<div class="res ok"><p class="big">Saved on this phone</p><p class="who">${h(x.name)}</p><p>No internet now. It will be sent later.</p></div>`;
    }
    cur = null; count(); tryBtns(); hits(); setTimeout(() => { if (!cur) clear(); }, 1800);
  };
  const flush = async () => { for (const k of queue()) { try { const r = await api('verifyEntry', { entryId: k.entryId, at: k.at, method: 'offline' }); if (r.already) toast(`${k.name} was also verified by ${r.by}. Tell an admin.`); } catch (e) { if (e.code === 'NET' || e.code === 'BUSY' || e.code === 'LOGIN' || e.code === 'SERVER') break; toast(`${k.name}: ${e.message}`); } store.set('queue', queue().filter(y => y.entryId !== k.entryId)); } if (!dead) count(); };
  const code = async t => { if (cur || (t === last && Date.now() - lastAt < 2500)) return; last = t; lastAt = Date.now(); const m = /^I2R([0-9A-F]{32})$/.exec(t.trim()); const k = m && await sha24(m[1]); result(m ? list.find(x => x.h === k) : null, 'scan'); };
  const read = (src, w, hh) => { const k = Math.min(1, 900 / Math.max(w, hh)), c = document.createElement('canvas'); c.width = w * k; c.height = hh * k; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(src, 0, 0, c.width, c.height); return jsQR(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height)?.data; };
  const stop = () => { on = false; stream?.getTracks().forEach(t => t.stop()); stream = null; if (vid) vid.hidden = true; if (q$('#cam')) q$('#cam').textContent = 'Start scanning'; };
  q$('#cam').onclick = async () => {
    if (on) return stop();
    try { if (!window.jsQR) await script('lib/jsQR.js'); stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } } }); }
    catch { return toast(DEMO ? 'The camera works on the live website. Use the demo buttons here.' : 'The camera is blocked. Allow the camera for this site in the browser, or use "Scan from a photo".'); }
    if (dead) return stream.getTracks().forEach(t => t.stop());
    vid.srcObject = stream; vid.hidden = false; await vid.play(); on = true; q$('#cam').textContent = 'Stop camera';
    while (on) { if (vid.readyState > 2 && !cur) { const t = read(vid, vid.videoWidth, vid.videoHeight); if (t) await code(t); } await wait(120); }
  };
  q$('#ph').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { if (!window.jsQR) await script('lib/jsQR.js'); const im = await createImageBitmap(f), t = read(im, im.width, im.height); if (t) { cur = null; last = ''; code(t); } else toast('No QR code found in this photo. Try again, closer.'); } catch { toast('This photo could not be read.'); } };
  const hits = () => { const s = q$('[name=q]').value.trim().toLowerCase(); q$('#hits').innerHTML = !s ? '' : list.filter(x => x.name.toLowerCase().includes(s) || x.ticket.toLowerCase().includes(s) || String(x.serial) === s || (x.team || '').toLowerCase().includes(s)).slice(0, 12).map(x => `<div class="hit"><span><b>${h(x.name)}</b><br>${h(x.ticket)}, ${h(x.college)}</span>${x.at ? '<span class="tag g">Entered</span>' : `<button class="btn s" data-id="${h(x.id)}" data-s>Open</button>`}</div>`).join('') || '<p>Nobody found in this event.</p>'; };
  q$('[name=q]').oninput = hits; q$('#rl').onclick = e => busy(e.target, load);
  q$('[name=ev]').onchange = e => { evId = e.target.value; store.set('gateEv', evId); list = []; clear(); load(); };
  box.onclick = e => { const b = e.target.closest('button'); if (!b) return; if ('clear' in b.dataset) clear(); else if ('ok' in b.dataset) { if (cur) verify(); } else if (b.dataset.id) result(list.find(x => x.id === b.dataset.id), 's' in b.dataset ? 'search' : 'scan'); };
  const t1 = setInterval(() => { if (!cur && navigator.onLine) load(); }, 45000), t2 = setInterval(() => { if (queue().length && navigator.onLine) flush(); }, 10000);
  leave = () => { dead = true; stop(); clearInterval(t1); clearInterval(t2); }; load(); count(); if (queue().length) flush();
}

/* ---------- admin ---------- */
const TABS = [['overview', 'Overview'], ['payments', 'Payments'], ['people', 'Registrations'], ['events', 'Events'], ['gate', 'Entry'], ['certs', 'Certificates'], ['sponsors', 'Sponsors'], ['content', 'Website text'], ['message', 'Messages'], ['staff', 'Staff'], ['log', 'History']];
const aEv = id => A.events.find(e => e.id === id) || { name: id }, aReg = id => A.regs.find(r => r.regId === id);
const pending = () => A.regs.filter(r => r.status === 'submitted').sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));
const live = eid => A.entries.filter(e => (!eid || e.eventId === eid) && aReg(e.regId)?.status === 'confirmed').sort((a, b) => a.serial - b.serial);
async function sync(site) { A = await api('adminData'); if (site) await reload(); }
async function adminPage() {
  if (!A) { show('<p class="wait">Loading the admin page…</p>'); await sync(); }
  show(`<div class="staff"><div class="tabs">${TABS.map(([k, t]) => `<button data-tab="${k}" aria-current="${k === TAB}">${t}${k === 'payments' && pending().length ? ` (${pending().length})` : ''}</button>`).join('')}<button id="out">Log out</button></div><div class="wrap" id="pane"></div></div>`);
  $('#out').onclick = logout; $('.tabs').onclick = e => { const t = e.target.dataset.tab; if (t) openTab(t); };
  $('.tabs [aria-current=true]').scrollIntoView({ inline: 'center', block: 'nearest' }); pane();
}
function openTab(t) { if (leave) { leave(); leave = null; } TAB = t; adminPage(); busy(null, async () => { await sync(); if (TAB === t && ['overview', 'payments', 'people', 'log'].includes(t) && !$('#dlg').open && !$('#stm')?.value) { adminPage(); } }); }
function pane() { const p = $('#pane'); p.onclick = p.onsubmit = p.oninput = p.onchange = null; VIEW[TAB](p); loadPics(p); }
async function done(msg, site) { await sync(site); toast(msg); if (location.hash === '#staff') { if (leave) { leave(); leave = null; } adminPage(); } }
const evOpts = all => [...(all ? [[all === true ? '' : all, 'All events']] : []), ...A.events.map(e => [e.id, e.name])];

const VIEW = {
  overview(p) {
    const s = A.settings, conf = A.regs.filter(r => r.status === 'confirmed'), money = conf.reduce((t, r) => t + Number(r.amount), 0), bad = A.mail.filter(m => m.status === 'failed'), admins = A.staff.filter(x => x.role === 'admin').length;
    const todo = [[s.siteUrl, 'Save the website link, so buttons in emails work', 'content'], [s.startDate, 'Set the fest dates', 'content'], [s.upiId || s.upiQr, 'Add the chapter UPI ID or QR code', 'content'], [admins > 1, 'Add the second admin', 'staff'], [A.events.some(e => e.status === 'open'), 'Set a fee and open registration for an event', 'events'], [s.brochure, 'Upload the student brochure', 'content'], [A.staff.some(x => x.role === 'lead'), 'Add leads for the entries', 'staff'], [Date.now() - new Date(A.lastTick || 0) < 600000, 'Automatic emails are not running. Run "setup" again in Google Apps Script', 'overview']].filter(x => !x[0]);
    p.innerHTML = `<h2>Overview</h2><div class="nums"><button class="numb" data-go="payments"><b>${pending().length}</b>payments to check</button><button class="numb" data-go="people"><b>${live().length}</b>confirmed people</button><div><b>${rs(money)}</b>confirmed fees</div><div><b>${live().filter(e => e.verifiedAt).length}</b>entered</div><div><b>${A.mailLeft}</b>emails left today</div></div>
    ${todo.length ? `<div class="card"><h3>Before you launch</h3>${todo.map(t => `<div class="hit" style="background:var(--c2)"><span>${t[1]}</span>${t[2] === 'overview' ? '' : `<button class="btn light s" data-go="${t[2]}">Open</button>`}</div>`).join('')}</div>` : ''}
    <div class="card"><h3>By event</h3><div class="scroll"><table><thead><tr><th>Event</th><th>Status</th><th>Confirmed</th><th>To check</th><th>Fees</th><th>Entered</th></tr></thead><tbody>${A.events.map(e => { const c = conf.filter(r => r.eventId === e.id), l = live(e.id); return `<tr><td><b>${h(e.name)}</b></td><td>${h(e.status)}</td><td>${c.length}${e.seats ? ' of ' + e.seats : ''}<small>${l.length} people</small></td><td>${pending().filter(r => r.eventId === e.id).length}</td><td>${rs(c.reduce((t, r) => t + Number(r.amount), 0))}</td><td>${l.filter(x => x.verifiedAt).length}</td></tr>`; }).join('')}</tbody></table></div></div>
    <div class="card"><h3>Emails</h3><p>${A.mailSent} sent, ${A.mail.length - bad.length} waiting, ${bad.length} failed.</p>${bad.slice(0, 20).map(m => `<div class="hit" style="background:var(--c2)"><span><b>${h(m.to)}</b><br>${h(m.subject)}<br><small>${h(m.error)}</small></span><button class="btn light s" data-mail="${h(m.id)}">Send again</button></div>`).join('')}${bad.length > 1 ? '<button class="btn" data-mail="">Send all failed again</button>' : ''}</div>
    <p class="hint">Last backup: ${h(A.lastBackup ? day(A.lastBackup) : 'none yet')}. <a href="${h(A.sheetUrl)}" target="_blank" rel="noopener">Open the data sheet</a> to look, but make changes here, not in the sheet.</p>`;
    p.onclick = e => { const b = e.target.closest('button'); if (b?.dataset.go) openTab(b.dataset.go); else if (b && 'mail' in b.dataset) busy(b, async () => { await api('retryMail', { id: b.dataset.mail }); await done('Emails are in the queue again.'); }); };
  },

  payments(p) {
    const l = pending(); let match = {};
    const row = r => { const old = (Date.now() - new Date(r.submittedAt)) / 36e5 > Number(A.settings.confirmHours), m = match[r.regId]; return `<tr><td><b>${h(r.leaderName)}</b><small>${h(r.regId)}<br>${h(r.phone)}</small></td><td>${h(aEv(r.eventId).name)}<small>${h(r.teamName)}</small></td><td><b>${rs(r.amount)}</b></td><td><b>${h(r.utr)}</b>${r.shot ? `<br><button class="btn light s" data-shot="${h(r.shot)}">Screenshot</button>` : ''}</td><td>${h(stamp(r.submittedAt))}${old ? '<br><span class="tag r">Late</span>' : ''}</td><td>${m ? `<span class="tag ${m[0]}">${h(m[1])}</span>` : ''}${r.note ? `<small style="color:var(--bad)">${h(r.note)}</small>` : ''}</td><td><div class="row"><button class="btn green s" data-yes="${h(r.regId)}">Confirm</button><button class="btn light s" data-no="${h(r.regId)}">Send back</button></div></td></tr>`; };
    p.innerHTML = `<h2>Payments to check</h2>${l.length ? `<div class="card"><h3>Match with the bank statement</h3><p>Copy the statement from net banking and paste it here. The page finds each UTR and amount for you. The statement stays on this device and is not saved.</p><textarea id="stm" rows="4" aria-label="Bank statement"></textarea><div class="row" style="margin-top:12px"><button class="btn" id="mt">Find matches</button><button class="btn green" id="all" hidden></button></div></div><div class="scroll"><table><thead><tr><th>Who</th><th>Event</th><th>Amount</th><th>UTR</th><th>Sent</th><th>Check</th><th></th></tr></thead><tbody id="tb">${l.map(row).join('')}</tbody></table></div><p class="hint" style="margin-top:12px">Confirm only when the money is in the bank statement. A screenshot is not proof.</p>` : '<p>Nothing to check. New payments will appear here.</p>'}`;
    const good = () => l.filter(r => match[r.regId]?.[0] === 'g').map(r => r.regId);
    p.onclick = async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.id === 'mt') {
        const lines = $('#stm').value.split('\n'); if (!$('#stm').value.trim()) return toast('Paste the bank statement first.'); match = {};
        l.forEach(r => { const i = lines.findIndex(x => new RegExp(`(^|\\D)${r.utr}(\\D|$)`).test(x)); if (i < 0) return match[r.regId] = ['r', 'UTR not found'];
          const near = lines.slice(i, i + 1).join(' ').replace(r.utr, ' '), nums = (near.match(/\d[\d,]*(\.\d+)?/g) || []).map(x => Number(x.replace(/,/g, ''))); match[r.regId] = nums.includes(Number(r.amount)) ? (r.note ? ['y', 'Matched, read the note'] : ['g', 'UTR and amount match']) : ['y', 'UTR found, check amount']; });
        $('#tb').innerHTML = l.map(row).join(''); const n = good().length; $('#all').hidden = !n; $('#all').textContent = `Confirm ${n} matched`; toast(`${n} of ${l.length} matched fully.`);
      } else if (b.id === 'all') { const ids = good(); if (await ask(`Confirm ${ids.length} payments?`, 'The pass and receipt go out by email at once.', 'Confirm all')) busy(b, () => confirmPay(ids, 'statement')); }
      else if (b.dataset.yes) { const r = aReg(b.dataset.yes); if (await ask('Is the money in the bank?', `${r.leaderName}, ${rs(r.amount)}, UTR ${r.utr}. Confirm only if you saw this in the bank statement.`, 'Yes, confirm', 'green')) busy(b, () => confirmPay([r.regId])); }
      else if (b.dataset.no) { if (await askReason('Send back to the student', 'The student gets this by email, with a link to correct the UTR.', 'Send back', reason => api('decide', { regId: b.dataset.no, status: 'rejected', reason }))) done('Sent back to the student.'); }
      else if (b.dataset.shot) busy(b, async () => { const f = await api('privateFile', { id: b.dataset.shot }); dialog(`<img src="${h(f.data)}" alt="Payment screenshot"><div class="row"><button type="button" class="btn" data-close>Close</button></div>`); });
    };
  },

  people(p) {
    const st = VIEW.pf || (VIEW.pf = { q: '', e: '', s: '' });
    p.innerHTML = `<div class="row" style="justify-content:space-between"><h2>Registrations</h2><div class="row"><button class="btn light s" id="csv">Download for Excel</button><button class="btn s" id="add">Add a participant</button></div></div><div class="filters">${F('Search', 'q', st.q, { attr: 'placeholder="Name, email, ticket, UTR"' })}${F('Event', 'e', st.e, { opts: evOpts(true) })}${F('Status', 's', st.s, { opts: [['', 'All'], ...Object.entries(STATUS).map(([k, v]) => [k, v[0]])] })}<b id="n"></b></div><div class="scroll"><table><thead><tr><th>Name</th><th>Event</th><th>Ticket</th><th>College</th><th>Fee</th><th>Status</th><th>Entry</th></tr></thead><tbody id="tb"></tbody></table></div><div class="row" id="more"></div>`;
    let max = 100, L = []; const draw = () => { const q = st.q.toLowerCase(); L = A.entries.filter(e => { const r = aReg(e.regId); return r && (!st.e || e.eventId === st.e) && (!st.s || r.status === st.s) && (!q || [e.name, e.email, e.phone, e.ticket, e.college, r.regId, r.utr, r.teamName].join(' ').toLowerCase().includes(q)); }).reverse(); $('#n').textContent = L.length + ' people';
      $('#tb').innerHTML = L.slice(0, max).map(e => { const r = aReg(e.regId); return `<tr><td><button class="btn light s" data-id="${h(e.entryId)}">${h(e.name)}</button><small>${h(e.email)}</small></td><td>${h(aEv(e.eventId).name)}<small>${h(r.teamName)}</small></td><td>${h(e.ticket)}</td><td>${h(e.college)}</td><td>${rs(r.amount)}</td><td>${tag(r.status)}</td><td>${e.verifiedAt ? h(stamp(e.verifiedAt)) : ''}</td></tr>`; }).join(''); $('#more').innerHTML = L.length > max ? '<button class="btn light" id="mr">Show more</button>' : ''; };
    draw(); p.oninput = e => { if (e.target.name in st) { st[e.target.name] = e.target.value; draw(); } };
    p.onclick = async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.id === 'mr') { max += 300; draw(); }
      else if (b.id === 'csv') { const qs = [...new Set(L.flatMap(x => Object.keys(J(aReg(x.regId).answers, {}))))]; csv('registrations.csv', [['Serial', 'Ticket', 'Name', 'Email', 'Phone', 'College', 'Roll', 'Event', 'Team', 'Registration', 'Registration fee', 'Status', 'UTR', 'Receipt', 'Registered', 'Entered', 'Checked by', 'Certificate', ...qs], ...L.map(x => { const r = aReg(x.regId), a = J(r.answers, {}); return [x.serial, x.ticket, x.name, x.email, x.phone, x.college, x.roll, aEv(x.eventId).name, r.teamName, r.regId, r.amount, STATUS[r.status][0], r.utr, r.receiptNo, stamp(r.created), stamp(x.verifiedAt), x.verifiedBy, x.certAt ? x.certId : '', ...qs.map(q => a[q])]; })]); }
      else if (b.id === 'add') { if (await dialog(`<h3>Add a participant</h3><p>For people who paid cash or register at the desk. They are confirmed at once and get the pass by email.</p>${F('Event', 'eventId', st.e, { opts: evOpts() })}<div class="g2">${F('Full name', 'name')}${F('Email', 'email', '', { type: 'email' })}${F('Mobile (optional)', 'phone')}${F('College', 'college')}${F('Amount received', 'amount', '0', { type: 'number', attr: 'min="0"' })}${F('How they paid', 'how', '', { hint: 'Cash, or leave empty if free' })}</div><label class="ck"><input type="checkbox" name="force"> Add even if seats are full</label><p class="err"></p>${buttons('Add participant')}`, f => api('addParticipant', vals(f)))) done('Participant added.', true); }
      else if (b.dataset.id) person(b.dataset.id);
    };
  },

  events(p) {
    p.innerHTML = `<div class="row" style="justify-content:space-between"><h2>Events</h2><button class="btn" data-ed="">Add an event</button></div><div class="scroll"><table><thead><tr><th></th><th>Event</th><th>Date</th><th>Fee</th><th>Seats</th><th>Registration</th><th></th></tr></thead><tbody>${A.events.slice().sort((a, b) => a.order - b.order).map(e => `<tr><td>${pic(e.poster, '', 'thumb')}</td><td><b>${h(e.name)}</b><small>${h(teamText(e))}</small></td><td>${h(day(e.date) || 'Not set')}<small>${h(e.venue)}</small></td><td>${h(e.fee === '' ? 'Not set' : feeText(e))}</td><td>${h(e.seats || 'No limit')}</td><td><span class="tag ${e.status === 'open' ? 'g' : ''}">${h({ open: 'Open', closed: 'Closed', soon: 'Opening soon', hidden: 'Hidden' }[e.status])}</span></td><td><button class="btn light s" data-ed="${h(e.id)}">Edit</button></td></tr>`).join('')}</tbody></table></div>`;
    p.onclick = e => { const b = e.target.closest('[data-ed]'); if (b) eventForm(b.dataset.ed); };
  },

  gate(p) {
    p.innerHTML = `<h2>Entry</h2><div class="two" style="align-items:start"><div id="gate"></div><div><div class="card"><h3>Paper list</h3><p>Print this before the event as a backup. If the internet fails, tick the box on paper.</p>${F('Event', 'pe', '', { opts: evOpts() })}<div class="row"><button class="btn" id="pr">Print list</button><button class="btn light" id="gc">Download for Excel</button></div></div><div class="card"><h3>Enter ticks from paper</h3>${F('Serial numbers ticked', 'sn', '', { hint: 'For the event chosen above. Example: 1, 2, 5-9' })}<button class="btn" id="pv">Check numbers</button></div><div class="card"><h3>Correct a wrong verification</h3><p>Only admins can do this. Open the person in Registrations and choose "Remove verification".</p><button class="btn light" id="gp">Open registrations</button></div></div></div>`;
    gate($('#gate'), A.events.filter(e => e.status !== 'hidden'));
    p.onclick = async e => {
      const b = e.target.closest('button'); if (!b) return; const id = $('[name=pe]').value, ev = aEv(id);
      if (b.id === 'gp') openTab('people');
      if (b.id === 'pr') busy(b, async () => { await sync(); const l = live(id); if (!l.length) return toast('No confirmed people in this event yet.'); $('#print').innerHTML = `<h1>${h(A.settings.festName)}: ${h(ev.name)}</h1><p>${h([day(ev.date), clock(ev.time), ev.venue].filter(Boolean).join(', '))}. ${l.length} people. Printed ${h(stamp(new Date().toISOString()))}</p><table><thead><tr><th>S.No</th><th>Ticket</th><th>Name</th><th>Team</th><th>College</th><th>Fee</th><th>Tick</th><th>Time</th></tr></thead><tbody>${l.map(x => { const r = aReg(x.regId); return `<tr><td>${h(x.serial)}</td><td>${h(x.ticket)}</td><td>${h(x.name)}</td><td>${h(r.teamName)}</td><td>${h(x.college)}</td><td>${Number(r.amount) ? 'Paid' : 'Free'}</td><td style="text-align:center"><span class="box"></span></td><td style="width:20mm"></td></tr>`; }).join('')}</tbody></table>`; if (DEMO) toast('Printing works on the live website, not in this demo.'); else print(); });
      if (b.id === 'gc') csv(`entry-list-${id}.csv`, [['S.No', 'Ticket', 'Name', 'Team', 'College', 'Paid or free', 'Entered'], ...live(id).map(x => [x.serial, x.ticket, x.name, aReg(x.regId).teamName, x.college, Number(aReg(x.regId).amount) ? 'Paid' : 'Free', stamp(x.verifiedAt)])]);
      if (b.id === 'pv') busy(b, async () => {
        const set = new Set(), t = $('[name=sn]').value; if (!/^[\d\s,\-]+$/.test(t)) return toast('Type only numbers, commas and dashes.');
        for (const x of t.split(/[,\s]+/).filter(Boolean)) { const m = /^(\d{1,5})(?:-(\d{1,5}))?$/.exec(x); if (!m) return toast('Not understood: ' + x); const to = +(m[2] || m[1]); if (to < +m[1] || to - m[1] > 499) return toast('Check this range: ' + x); for (let i = +m[1]; i <= to; i++) set.add(i); }
        const serials = [...set], r = await api('paperVerify', { eventId: id, serials, preview: true });
        const ok = await dialog(`<h3>${ev.name ? h(ev.name) : ''}: mark ${r.count} people as entered?</h3>${r.names.length ? `<p>${r.names.map(h).join('<br>')}</p>` : ''}${r.already ? `<p>${r.already} were already verified.</p>` : ''}${r.missing.length ? `<p class="err">These numbers do not exist in this event: ${h(r.missing.join(', '))}</p>` : ''}${r.count ? buttons('Mark as entered') : '<button type="button" class="btn" data-close>Close</button>'}`);
        if (ok) { await api('paperVerify', { eventId: id, serials }); await done(r.count + ' people marked as entered.'); }
      });
    };
  },

  certs(p) { certTab(p); },

  sponsors(p) {
    const T = ['Title Sponsor', 'Co-Sponsor', 'Associate Sponsor', 'Event Sponsor', 'Partner', 'Past supporter'];
    p.innerHTML = `<div class="row" style="justify-content:space-between"><h2>Sponsors</h2><button class="btn" data-sp="">Add a sponsor</button></div><p>Add a sponsor only after they confirm. It appears on the home page at once.</p><div class="scroll"><table><thead><tr><th>Logo</th><th>Name</th><th>Type</th><th>Shown</th><th></th></tr></thead><tbody>${A.sponsors.slice().sort((a, b) => T.indexOf(a.tier) - T.indexOf(b.tier) || a.order - b.order).map(s => `<tr><td>${s.logo ? pic(s.logo, s.name, 'thumb').replace('class="thumb"', 'class="thumb" style="background:#fff"') : ''}</td><td><b>${h(s.name)}</b></td><td>${h(s.tier)}</td><td>${s.status === 'hidden' ? 'No' : 'Yes'}</td><td><button class="btn light s" data-sp="${h(s.id)}">Edit</button></td></tr>`).join('')}</tbody></table></div>`;
    p.onclick = async e => { const b = e.target.closest('[data-sp]'); if (!b) return; const s = A.sponsors.find(x => x.id === b.dataset.sp) || { tier: 'Title Sponsor' };
      if (await dialog(`<h3>${s.id ? 'Edit sponsor' : 'Add a sponsor'}</h3><div class="g2">${F('Name', 'name', s.name)}${F('Type', 'tier', s.tier, { opts: T.includes(s.tier) ? T : [...T, s.tier] })}${F('Website (optional)', 'link', s.link, { hint: 'Starts with https://' })}${F('Position', 'order', s.order, { type: 'number', hint: 'Small numbers come first' })}</div>${upF('Logo', 'logo', s.logo, 'image')}${F('Show on the website', 'status', s.status, { opts: [['shown', 'Yes'], ['hidden', 'No']] })}<p class="err"></p>${buttons('Save sponsor')}`, async f => { const v = vals(f); v.logo = await upV(f, 'logo', 600, 'image/png'); await api('saveSponsor', { sponsor: { ...v, id: s.id } }); })) done('Sponsor saved.', true); };
  },

  content(p) {
    const s = A.settings, c = (t, x) => `<form class="card" novalidate><h3>${t}</h3>${x}<p class="err"></p><button class="btn">Save</button></form>`;
    p.innerHTML = `<h2>Website text and settings</h2><p>Each box saves on its own. Changes show on the website within a minute.</p>
    ${c('Fest', `<div class="g2">${F('First day', 'startDate', s.startDate, { type: 'date' })}${F('Last day', 'endDate', s.endDate, { type: 'date' })}</div>${F('Venue', 'venue', s.venue)}${F('Notice at the top (empty = none)', 'notice', s.notice)}${F('Registration for all events', 'registrationOpen', s.registrationOpen, { opts: [['yes', 'Open'], ['no', 'Stopped']] })}${F('Website link', 'siteUrl', s.siteUrl, { hint: 'Used in emails. This page is at ' + location.origin + location.pathname })}`)}
    ${c('Payments', `<p>Both admins get an email whenever these payment details change.</p><div class="g2">${F('UPI ID of the chapter account', 'upiId', s.upiId, { hint: 'The site makes a QR with the exact amount' })}${F('Name shown in UPI apps', 'upiName', s.upiName)}</div>${upF('QR code from the bank (optional). If you add it, students scan this one', 'upiQr', s.upiQr, 'image')}<div class="g3">${F('Daily check time', 'checkTime', s.checkTime, { type: 'time' })}${F('Confirm within (hours)', 'confirmHours', s.confirmHours, { type: 'number' })}${F('Hold unpaid seat (minutes)', 'holdMinutes', s.holdMinutes, { type: 'number' })}</div>`)}
    ${c('Brochures', upF('Student brochure (PDF)', 'brochure', s.brochure, 'pdf') + upF('Sponsorship brochure (PDF)', 'sponsorBrochure', s.sponsorBrochure, 'pdf'))}
    ${c('Home page words', F('Line under the logo', 'intro', s.intro, { area: 2 }) + F('About the fest', 'about', s.about, { area: 5 }) + listF('Numbers', 'stats', J(s.stats), { value: 'Number', label: 'Meaning' }))}
    ${c('Schedule', `<p>Events appear by themselves on their date. Add other items here, like the inauguration.</p>${listF('Other items', 'schedule', J(s.schedule), { date: 'date', time: 'time', title: 'Title', venue: 'Venue' })}`)}
    ${c('Photos', listF('Photos', 'gallery', J(s.gallery), { image: 'image', caption: 'Caption' }))}
    ${c('Questions and answers', listF('Questions', 'faq', J(s.faq), { q: 'Question', a: 'area' }))}
    ${c('Contact', `<div class="g3">${F('Email', 'contactEmail', s.contactEmail)}${F('Instagram link', 'instagram', s.instagram)}${F('Facebook link', 'facebook', s.facebook)}</div>${listF('People to call. Ask them before you add their number', 'contacts', J(s.contacts), { name: 'Name', role: 'Role', phone: 'Phone' })}`)}
    ${c('Rules pages', F('Refund rules', 'refundPolicy', s.refundPolicy, { area: 4 }) + F('Privacy', 'privacy', s.privacy, { area: 4 }))}`;
    p.onclick = listClick;
    p.onsubmit = e => { e.preventDefault(); const f = e.target, b = $('button.btn:not([type])', f), er = $('.err', f); er.textContent = ''; busy(b, async () => { try { const v = {}; $$('[name]', f).forEach(x => { if (!x.closest('.list') && !x.closest('.up')) v[x.name] = x.value.trim(); }); for (const u of $$('.up', f)) if (!u.closest('.list')) v[u.dataset.up] = await upV(f, u.dataset.up, 1000, 'image/png'); for (const l of $$('.list', f)) v[l.dataset.list] = await listV(l); await api('saveSettings', { settings: v }); await sync(true); toast('Saved.'); if (/pay/i.test($('h3', f).textContent) || $('.up,.list', f)) { const y = scrollY; pane(); scrollTo(0, y); } } catch (x) { er.textContent = x.message; } }); };
  },

  message(p) {
    p.innerHTML = `<h2>Message participants</h2><form class="card" novalidate>${F('To', 'eventId', '*', { opts: evOpts('*') })}${F('Subject', 'subject')}${F('Message', 'body', '', { area: 8 })}<p class="hint">Goes to every confirmed person by email, once each. Emails left today: ${A.mailLeft}. If there are more people than that, the rest go tomorrow.</p><p class="err"></p><button class="btn">Send message</button></form>`;
    p.onsubmit = async e => { e.preventDefault(); const f = e.target, v = vals(f), n = new Set(live(v.eventId === '*' ? '' : v.eventId).map(x => x.email)).size, er = $('.err', f); er.textContent = ''; if (!v.subject || !v.body) return er.textContent = 'Write a subject and a message.'; if (await ask(`Send to ${n} people?`, `Subject: ${v.subject}. This cannot be taken back.`, 'Send')) busy($('button', f), async () => { const r = await api('message', v); await done(`Message is going to ${r.count} people.`); }); };
  },

  staff(p) {
    p.innerHTML = `<div class="row" style="justify-content:space-between"><h2>Staff</h2><button class="btn" data-st="">Add a person</button></div><p>Admins can do everything. Leads can only scan and verify entries for their own events. There can be two admins. Keep 2-Step Verification on for both admin email accounts, because the login code goes there.</p><div class="scroll"><table><thead><tr><th>Name</th><th>Role</th><th>Events</th><th></th></tr></thead><tbody>${A.staff.map(s => `<tr><td><b>${h(s.name)}</b><small>${h(s.email)}</small></td><td>${s.role === 'admin' ? 'Admin' : 'Lead'}</td><td>${s.role === 'admin' ? 'All' : s.events.split(',').map(i => h(aEv(i).name)).join(', ')}</td><td><div class="row"><button class="btn light s" data-st="${h(s.email)}">Edit</button>${s.email === ME.email ? '' : `<button class="btn red s" data-rm="${h(s.email)}">Remove</button>`}</div></td></tr>`).join('')}</tbody></table></div>`;
    p.onclick = async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.rm) { if (await ask('Remove this person?', `${b.dataset.rm} will be logged out at once. Their past work stays in the history.`, 'Remove', 'red')) busy(b, async () => { await api('removeStaff', { email: b.dataset.rm }); await done('Removed.'); }); return; }
      const s = A.staff.find(x => x.email === b.dataset.st) || { role: 'lead', events: '' }, has = s.events.split(',');
      if (await dialog(`<h3>${s.email ? 'Edit ' + h(s.name) : 'Add a person'}</h3><div class="g2">${F('Name', 'name', s.name)}${F('Email', 'email', s.email, { type: 'email', hint: 'The login code goes here', attr: s.email ? 'readonly' : '' })}</div>${F('Role', 'role', s.role, { opts: [['lead', 'Lead: scans and verifies only'], ['admin', 'Admin: full access']] })}<div id="le"><b>Events this lead can verify</b>${A.events.map(x => `<label class="ck"><input type="checkbox" value="${h(x.id)}" ${has.includes(x.id) ? 'checked' : ''}> ${h(x.name)}</label>`).join('')}</div><p class="err"></p>${buttons('Save')}`, f => api('saveStaff', { name: $('[name=name]', f).value, email: $('[name=email]', f).value, role: $('[name=role]', f).value, events: $$('#le input:checked', f).map(x => x.value) }))) done('Saved.');
    };
  },

  log(p) { p.innerHTML = `<h2>History</h2><p>The last 200 actions by admins and leads. Nobody can edit this here.</p><div class="scroll"><table><thead><tr><th>Time</th><th>Who</th><th>What</th><th>Details</th></tr></thead><tbody>${A.log.map(l => `<tr><td>${h(stamp(l.time))}</td><td>${h(A.staff.find(s => s.email === l.who)?.name || l.who)}</td><td><b>${h(l.action)}</b></td><td>${h(l.target)}<small>${h(l.detail)}</small></td></tr>`).join('')}</tbody></table></div>`; }
};
async function confirmPay(ids, how) { const errs = []; let n = 0; for (let i = 0; i < ids.length; i += 20) { const r = await api('confirmPayments', { regIds: ids.slice(i, i + 20), how }); n += r.done.length; errs.push(...r.errors); } await done(`${n} confirmed. Passes are going out by email.`, true); if (errs.length) dialog(`<h3>Not confirmed</h3>${errs.map(x => `<p class="err">${h(x)}</p>`).join('')}<button type="button" class="btn" data-close>Close</button>`); }
function csv(name, rows) { const c = v => { v = String(v ?? ''); if (/^[=+\-@\t]/.test(v)) v = "'" + v; return /[",\n]/.test(v) || /^\d{11,}$/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; }; download(name, new Blob(['\ufeff' + rows.map(r => r.map(c).join(',')).join('\r\n')], { type: 'text/csv' })); }

async function person(id) {
  const e = A.entries.find(x => x.entryId === id), r = aReg(e.regId), team = A.entries.filter(x => x.regId === r.regId), ans = Object.entries(J(r.answers, {}));
  let act = '';
  await dialog(`<h3>${h(e.name)}</h3><p>${tag(r.status)} ${e.verifiedAt ? '<span class="tag g">Entered</span>' : ''}</p><dl class="facts"><dt>Event</dt><dd>${h(aEv(e.eventId).name)}</dd><dt>Ticket</dt><dd>${h(e.ticket || 'After confirmation')}</dd><dt>Email</dt><dd>${h(e.email)}</dd><dt>Phone</dt><dd>${h(e.phone || 'Not given')}</dd><dt>College</dt><dd>${h(e.college)}</dd>${e.roll ? `<dt>Roll number</dt><dd>${h(e.roll)}</dd>` : ''}<dt>Registration</dt><dd>${h(r.regId)}, ${h(stamp(r.created))}</dd><dt>Fee</dt><dd>${rs(r.amount)}${r.utr ? ', UTR ' + h(r.utr) : ''}${r.receiptNo ? ', receipt ' + h(r.receiptNo) : ''}</dd>${r.note ? `<dt>Note</dt><dd>${h(r.note)}</dd>` : ''}${e.verifiedAt ? `<dt>Entered</dt><dd>${h(stamp(e.verifiedAt))}, by ${h(e.verifiedBy)} (${h(e.method)})</dd>` : ''}${e.certAt ? `<dt>Certificate</dt><dd>${h(e.certId)}</dd>` : ''}${team.length > 1 ? `<dt>Team ${h(r.teamName)}</dt><dd>${team.map(x => h(x.name)).join(', ')}</dd>` : ''}${ans.map(([q, a]) => `<dt>${h(q)}</dt><dd>${h(a)}</dd>`).join('')}</dl><div class="row"><button class="btn" value="edit">Correct details</button>${e.verifiedAt ? '<button class="btn red" value="unverify">Remove verification</button>' : ''}${['confirmed', 'submitted', 'rejected'].includes(r.status) && Number(r.amount) ? '<button class="btn light" value="refunded">Mark refunded</button>' : ''}${['confirmed', 'unpaid', 'submitted', 'rejected'].includes(r.status) ? '<button class="btn light" value="cancelled">Cancel registration</button>' : ''}<button type="button" class="btn light" data-close>Close</button></div>`, (f, b) => { act = b?.value; });
  if (act === 'edit' && await dialog(`<h3>Correct details</h3>${F('Name on the certificate', 'nm', e.name)}${F('Email', 'em', e.email, { type: 'email', hint: 'If you change it, the pass goes to the new email' })}${F('College', 'cl', e.college)}<p class="err"></p>${buttons('Save')}`, f => api('editEntry', { entryId: id, name: f.nm.value, email: f.em.value, college: f.cl.value }))) done('Saved.');
  if (act === 'unverify' && await askReason('Remove the verification of ' + e.name + '?', 'Saved in the history with your name. The pass can be scanned again.', 'Remove verification', reason => api('unverify', { entryId: id, reason }))) done('Verification removed.');
  if ((act === 'refunded' || act === 'cancelled') && await askReason(act === 'refunded' ? 'Mark as refunded' : 'Cancel this registration', `${act === 'refunded' ? 'Send the money back yourself first. ' : ''}The whole registration closes${team.length > 1 ? ', for all ' + team.length + ' members' : ''}. The student gets this text by email.`, act === 'refunded' ? 'Mark refunded' : 'Cancel registration', reason => api('decide', { regId: r.regId, status: act, reason }))) done('Done.', true);
}

/* ---------- forms: uploads, repeating lists, event ---------- */
const upF = (label, name, val, kind) => `<div class="f up" data-up="${name}" data-val="${h(val)}"><span>${h(label)}</span>${val ? (kind === 'image' ? pic(val, '', 'thumb') : '<small>A file is saved. Choose a new one to replace it.</small>') : ''}<input type="file" aria-label="${h(label)}" accept="${kind === 'image' ? 'image/*' : 'application/pdf'}">${val ? '<label class="ck" style="font-weight:400"><input type="checkbox" data-del> Remove it</label>' : ''}</div>`;
async function upV(root, name, max, type) { return upOne($(`.up[data-up="${name}"]`, root), max, type); }
async function upOne(u, max, type = 'image/jpeg') {
  const f = $('input[type=file]', u).files[0]; if (!f) return $('[data-del]', u)?.checked ? '' : u.dataset.val;
  if (f.size > 12 * 1048576 && f.type === 'application/pdf') throw new Error('The PDF is larger than 12 MB. Make it smaller first.');
  toast('Uploading ' + f.name + '…'); return (await api('upload', { name: f.name.slice(0, 110), data: f.type === 'application/pdf' ? await readFile(f) : await shrink(f, max, type) })).id;
}
const listRow = (cols, r = {}) => `<div class="lr" data-row><div>${Object.entries(cols).map(([k, t]) => t === 'image' ? `<div class="up" data-k="${k}" data-val="${h(r[k])}">${pic(r[k], '', 'thumb')}<input type="file" accept="image/*" aria-label="Photo"></div>` : t === 'area' ? `<textarea data-k="${k}" aria-label="Answer" placeholder="Answer">${h(r[k])}</textarea>` : `<input data-k="${k}" ${t === 'date' || t === 'time' ? `type="${t}"` : ''} aria-label="${h(t)}" placeholder="${h(t)}" value="${h(r[k])}">`).join('')}</div><button type="button" class="btn light s" data-del-row>Remove</button></div>`;
const listF = (label, name, rows, cols) => `<div class="f list" data-list="${name}" data-cols="${h(JSON.stringify(cols))}"><span>${h(label)}</span><div data-rows>${rows.map(r => listRow(cols, r)).join('')}</div><button type="button" class="btn light s" data-add-row>Add a row</button></div>`;
function listClick(e) { const b = e.target.closest('button'); if (!b) return; if ('addRow' in b.dataset) $('[data-rows]', b.parentElement).insertAdjacentHTML('beforeend', listRow(J(b.parentElement.dataset.cols, {}))); if ('delRow' in b.dataset) b.closest('[data-row]').remove(); }
async function listV(l) { const out = []; for (const r of $$('[data-row]', l)) { const o = {}; for (const x of $$('[data-k]', r)) o[x.dataset.k] = x.classList.contains('up') ? await upOne(x, 1400) : x.value.trim(); if (Object.values(o).some(Boolean)) out.push(o); } if (l.dataset.list === 'schedule' && out.some(o => !o.date || !o.title)) throw new Error('Each schedule item needs a date and a title.'); return out; }

async function eventForm(id) {
  const e = A.events.find(x => x.id === id) || { mode: 'solo', status: 'soon', feePer: 'entry', minTeam: 2, maxTeam: 4, questions: '[]' };
  const q = (x = {}) => `<div class="lr" data-q><div><input data-k="label" aria-label="Question" placeholder="Question" value="${h(x.label)}"><select data-k="type" aria-label="Answer type">${[['text', 'Short answer'], ['long', 'Long answer'], ['choice', 'Choose one'], ['link', 'Link']].map(o => `<option value="${o[0]}" ${o[0] === x.type ? 'selected' : ''}>${o[1]}</option>`).join('')}</select><input data-k="options" aria-label="Options" placeholder="Options, with commas" value="${h((x.options || []).join(', '))}"><label class="ck" style="margin:8px 0"><input type="checkbox" data-k="required" ${x.required ? 'checked' : ''}> Must answer</label></div><button type="button" class="btn light s" data-rmq>Remove</button></div>`;
  const p = dialog(`<h3>${e.id ? 'Edit ' + h(e.name) : 'Add an event'}</h3><div class="g2">${F('Event name', 'name', e.name)}${F('Ticket code', 'code', e.code, { hint: '2 to 5 letters, like TE. Tickets become TE-001' })}</div>${F('Short line for the card', 'short', e.short)}${F('Registration', 'status', e.status, { opts: [['soon', 'Opening soon'], ['open', 'Open'], ['closed', 'Closed'], ['hidden', 'Hidden from the website']] })}
  <div class="g2">${F('Date', 'date', e.date, { type: 'date' })}${F('Start time', 'time', e.time, { type: 'time' })}${F('Venue', 'venue', e.venue)}${F('Seats', 'seats', e.seats, { type: 'number', hint: 'One team counts as one. Empty = no limit' })}${F('Fee in rupees', 'fee', e.fee, { type: 'number', hint: '0 for a free event', attr: 'min="0"' })}${F('Fee is', 'feePer', e.feePer, { opts: [['entry', 'per entry (one fee for a team)'], ['person', 'per person']] })}</div>
  <div class="g3">${F('Who can join', 'mode', e.mode, { opts: [['solo', 'Solo only'], ['team', 'Team only'], ['both', 'Solo or team']] })}${F('Smallest team', 'minTeam', e.mode === 'solo' ? 2 : e.minTeam, { type: 'number' })}${F('Largest team', 'maxTeam', e.mode === 'solo' ? 4 : e.maxTeam, { type: 'number' })}</div>
  ${upF('Poster or photo', 'poster', e.poster, 'image')}${F('About the event', 'description', e.description, { area: 5 })}${F('Rules', 'rules', e.rules, { area: 5 })}${F('WhatsApp group link (optional)', 'whatsapp', e.whatsapp, { hint: 'Shown only to confirmed people' })}${F('Position on the page', 'order', e.order, { type: 'number' })}
  <h3>Registration form</h3><p>Name, email, mobile, college and roll number are always asked. Add extra questions here.</p><div id="qs">${J(e.questions).map(q).join('')}</div><button type="button" class="btn light s" id="aq">Add a question</button><p class="err" style="margin-top:14px"></p>${buttons('Save event')}`, async f => {
    const v = {}; $$('[name]', f).forEach(x => v[x.name] = x.value.trim()); v.poster = await upV(f, 'poster', 1400);
    v.questions = $$('[data-q]', f).map(r => { const g = k => $(`[data-k=${k}]`, r); return { label: g('label').value, type: g('type').value, options: g('options').value.split(',').map(s => s.trim()).filter(Boolean), required: g('required').checked }; });
    await api('saveEvent', { event: { ...v, id: e.id } });
  });
  $('#aq').onclick = () => $('#qs').insertAdjacentHTML('beforeend', q()); $('#qs').onclick = x => { if ('rmq' in x.target.dataset) x.target.closest('[data-q]').remove(); };
  if (await p) done('Event saved.', true);
}
