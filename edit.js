/* Admin: change any words or photos by clicking them on the real page. The server checks that it is an admin. */
const LISTS = {
  stats: ['Numbers', { value: 'Number', label: 'Meaning' }], gallery: ['Photos', { image: 'image', caption: 'Caption' }], faq: ['Questions', { q: 'Question', a: 'area' }],
  schedule: ['Other items', { date: 'date', time: 'time', title: 'Title', venue: 'Venue' }],
  winners: ['Winners', { event: 'Event', place: ['1st', '2nd', '3rd', 'Special prize'], name: 'Name or team', college: 'College', image: 'image' }],
  people: ['People', { group: ['Leadership', 'Faculty co-ordinators', 'Student co-ordinators'], name: 'Name', role: 'Role or department', image: 'image', crop: 'crop', phone: 'Phone (optional)', email: 'Email (optional)' }]
};
const isAdmin = () => !!store.get('token') && adminish(store.get('role')) && can('content events sponsors');
const kindPerm = k => ({ ev: 'events', sp: 'sponsors' })[k] || 'content';
function editBar() {
  let b = $('#edit'); const want = isAdmin() && SITE && !SITE.closed && location.hash !== '#staff';
  if (!want) { b?.remove(); root.classList.remove('editing'); return; }
  if (!b) { b = document.createElement('div'); b.id = 'edit'; document.body.append(b); b.onclick = e => { if (e.target.closest('a')) return; root.classList.toggle('editing'); editBar(); }; }
  ['content', 'events', 'sponsors'].forEach(p => root.classList.toggle('may-' + p, can(p)));
  const on = root.classList.contains('editing'); b.innerHTML = `${on ? '<span>Click any words or photo to change it</span>' : ''}<button class="btn ${on ? 'gold' : ''}">${on ? 'Finish editing' : 'Edit this page'}</button><a class="btn light" href="#staff">Admin</a>`;
}
async function editReady() { if (!ME) { const r = await api('me'); keepMe(r.me); LEADEV = r.events; } if (!A) await sync(); }
const savedText = () => A.fast.on ? 'Saved. Visitors see it in about 2 to 4 minutes.' : 'Saved.';
async function redraw() { const y = scrollY; if (location.hash === '#staff') pane(); else await route(); scrollTo({ top: y, behavior: 'instant' }); }
async function afterEdit() { await sync(true); await redraw(); toast(savedText()); }
/* An admin already holds all the content, so the page is built here, without asking Google again. */
function localSite() {
  const s = { ...A.settings }, old = Object.fromEntries(SITE.events.map(e => [e.id, e])), know = can('people payments gate certs message'); delete s.certs;
  const used = id => A.regs.filter(r => r.eventId === id && (['confirmed', 'submitted'].includes(r.status) || (r.status === 'unpaid' && Date.now() - new Date(r.created) < s.holdMinutes * 6e4))).length;
  SITE = { settings: s, preview: s.siteOpen !== 'yes', online: A.online.on, canPay: A.online.on || !!(s.upiId || s.upiQr), joined: A.joined < 30 ? 0 : A.joined, links: A.links, sponsors: A.sponsors.filter(x => x.status !== 'hidden'),
    events: A.events.filter(e => e.status !== 'hidden').map(({ whatsapp, ...e }) => ({ ...e, left: !e.seats ? null : know ? Math.max(0, e.seats - used(e.id)) : old[e.id]?.left ?? +e.seats })) };
  SITE_V++; dress();
}
/* Shows the change at once and sends it behind. If the server says no, the old words come back with the reason. */
let SENDING = Promise.resolve(), LEFT = 0;
function saveLater(v, w = {}, base) {
  const now = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'string' ? x.trim() : JSON.stringify(x)])), words = Object.keys(w).length ? w : undefined;
  if (words) { const o = { ...J(A.settings.words, {}), ...words }; for (const k in o) if (o[k] === '') delete o[k]; now.words = JSON.stringify(o); }
  WAITING.push(now); A.settings = { ...A.settings, ...now }; localSite(); LEFT++; toast('Saving…');
  const over = () => { WAITING.splice(WAITING.indexOf(now), 1); LEFT--; };
  SENDING = SENDING.then(() => api('saveSettings', { settings: v, words, base })).then(() => { over(); if (!LEFT) toast(savedText()); }, async e => {
    over(); if (e.code === 'LOGIN') { A = ME = null; return route(); } A = { ...A, v: {} }; FRESH = 0; try { await sync(true); await redraw(); } catch { /* offline: the message below says so */ }
    if (await dialog(`<h3>Not saved</h3><p>${h(e.message)}</p><div class="row">${e.code === 'NET' || e.code === 'BUSY' || e.code === 'SERVER' ? '<button class="btn">Try again</button>' : ''}<button type="button" class="btn light" data-close>Close</button></div>`)) { saveLater(v, w, base); await redraw(); }
  });
}
addEventListener('beforeunload', e => { if (LEFT) e.preventDefault(); });
async function editThing(what) {
  await editReady(); const [kind, key, n] = what.split(':'); if (!can(kindPerm(kind))) throw new Error('You were not given access to change this. Ask a full admin.'); const s = A.settings, words = J(s.words, {});
  const saveWords = v => saveLater({}, v); let ok, quick = true;
  if (kind === 'ev') return eventForm(key);
  if (kind === 'sz') return sizeForm();
  if (kind === 'sp') quick = false, ok = await sponsorForm(A.sponsors.find(x => x.id === key) || {});
  else if (kind === 'w' || kind === 's') { const v = kind === 'w' ? W(key) : s[key]; ok = await dialog(`<h3>Change these words</h3>${F('Words', 'v', v, { area: v.length > 90 ? 8 : 3 })}<p class="err"></p>${kind === 'w' && words[key] ? '<p><button type="submit" class="btn light s" value="reset">Use the original words</button></p>' : ''}${buttons('Save')}`, (f, b) => { const t = b?.value === 'reset' ? '' : f.v.value.trim(); if (!t && b?.value !== 'reset' && kind === 'w') throw new Error('Type some words.'); return kind === 'w' ? saveWords({ [key]: t }) : saveLater({ [key]: t }); }); }
  else if (kind === 'wi') ok = await dialog(`<h3>Change this picture</h3>${upF(key === 'imgBulb' ? 'Picture (a PNG with a clear background looks best)' : 'Picture', 'v', words[key] || '', 'image')}${words[key] ? '<p class="hint">Tick "Remove it" to go back to the original picture.</p>' : ''}<p class="err"></p>${buttons('Save')}`, async f => saveWords({ [key]: await upV(f, 'v', key === 'imgTeam' ? 1600 : 1200, key === 'imgTeam' ? 'image/jpeg' : 'image/png') }));
  else if (kind === 'l') {
    const all = J(s[key]), [, cols] = LISTS[key], i = n === 'new' ? all.length : +n, row = all[i] || (key === 'people' ? { group: key.length && all.at(-1)?.group } : {});
    ok = await dialog(`<h3>${n === 'new' ? 'Add' : 'Change'}</h3><div class="list one" data-list="${key}">${listRow(cols, row)}</div>${key === 'people' ? '<p class="hint">Photos are shown for leaders and faculty only. Ask before you add a phone number or email.</p>' : ''}<p class="err"></p><div class="row"><button class="btn">Save</button>${all[i] ? `<button class="btn red" value="del">Delete</button>${i ? '<button class="btn light" value="up">Move earlier</button>' : ''}` : ''}<button type="button" class="btn light" data-close>Cancel</button></div>`, async (f, b) => {
      const out = all.slice(); if (b?.value === 'del') out.splice(i, 1); else { const v = (await listV($('.list', f)))[0]; if (!v) throw new Error('Fill in at least one box.'); out[i] = v; if (b?.value === 'up') [out[i - 1], out[i]] = [out[i], out[i - 1]]; }
      saveLater({ [key]: out }, {}, { [key]: s[key] });
    });
  } else if (kind === 'go') { TAB = key; location.hash = '#staff'; return; }
  if (ok) await (quick ? redraw() : afterEdit());
}
async function sizeForm() {                                    // the photos change while the slider moves
  const box = $('#people'), old = box.getAttribute('style'), d = $('#dlg'); box.scrollIntoView(); d.classList.add('low');
  const p = dialog(`<h3>Photo sizes</h3><div class="g2">${sizeF()}</div><p class="hint">To move or zoom one photo, click that person.</p>${buttons('Save')}`, f => { saveLater({}, { sizeTop: f.w_sizeTop.value, sizeMid: f.w_sizeMid.value }); });
  $('form', d).oninput = e => box.style.setProperty(e.target.name === 'w_sizeTop' ? '--top' : '--mid', e.target.value);
  const ok = await p; d.classList.remove('low'); if (ok) await redraw(); else box.setAttribute('style', old);
}
document.addEventListener('click', e => {
  if (!root.classList.contains('editing') || e.target.closest('#dlg,#edit')) return; const t = e.target.closest('[data-e]'); if (!t) return;
  e.preventDefault(); e.stopPropagation(); busy(null, () => editThing(t.dataset.e));
}, true);
addEventListener('hashchange', () => setTimeout(editBar, 60));
