/* Admin: change any words or photos by clicking them on the real page. The server checks that it is an admin. */
const LISTS = {
  stats: ['Numbers', { value: 'Number', label: 'Meaning' }], gallery: ['Photos', { image: 'image', caption: 'Caption' }], faq: ['Questions', { q: 'Question', a: 'area' }],
  schedule: ['Other items', { date: 'date', time: 'time', title: 'Title', venue: 'Venue' }],
  winners: ['Winners', { event: 'Event', place: ['1st', '2nd', '3rd', 'Special prize'], name: 'Name or team', college: 'College', image: 'image' }],
  people: ['People', { group: ['Leadership', 'Faculty co-ordinators', 'Student co-ordinators'], name: 'Name', role: 'Role or department', image: 'image', phone: 'Phone (optional)', email: 'Email (optional)' }]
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
async function afterEdit(msg) { await sync(); await reload(); const y = scrollY; await route(); scrollTo({ top: y, behavior: 'instant' }); toast(msg || (A.fast.on ? 'Saved. Visitors see it in about 10 minutes.' : 'Saved.')); }
async function editThing(what) {
  await editReady(); const [kind, key, n] = what.split(':'); if (!can(kindPerm(kind))) throw new Error('You were not given access to change this. Ask a full admin.'); const s = A.settings, words = J(s.words, {});
  const saveWords = v => api('saveSettings', { settings: { words: { ...words, ...v } } }); let ok;
  if (kind === 'ev') return eventForm(key);
  if (kind === 'sp') ok = await sponsorForm(A.sponsors.find(x => x.id === key) || {});
  else if (kind === 'w' || kind === 's') { const v = kind === 'w' ? W(key) : s[key]; ok = await dialog(`<h3>Change these words</h3>${F('Words', 'v', v, { area: v.length > 90 ? 8 : 3 })}<p class="err"></p>${kind === 'w' && words[key] ? '<p><button type="submit" class="btn light s" value="reset">Use the original words</button></p>' : ''}${buttons('Save')}`, (f, b) => { const t = b?.value === 'reset' ? '' : f.v.value.trim(); if (!t && b?.value !== 'reset' && kind === 'w') throw new Error('Type some words.'); return kind === 'w' ? saveWords({ [key]: t }) : api('saveSettings', { settings: { [key]: t } }); }); }
  else if (kind === 'wi') ok = await dialog(`<h3>Change this picture</h3>${upF(key === 'imgBulb' ? 'Picture (a PNG with a clear background looks best)' : 'Picture', 'v', words[key] || '', 'image')}${words[key] ? '<p class="hint">Tick "Remove it" to go back to the original picture.</p>' : ''}<p class="err"></p>${buttons('Save')}`, async f => saveWords({ [key]: await upV(f, 'v', key === 'imgTeam' ? 1600 : 1200, key === 'imgTeam' ? 'image/jpeg' : 'image/png') }));
  else if (kind === 'l') {
    const all = J(s[key]), [, cols] = LISTS[key], i = n === 'new' ? all.length : +n, row = all[i] || (key === 'people' ? { group: key.length && all.at(-1)?.group } : {});
    ok = await dialog(`<h3>${n === 'new' ? 'Add' : 'Change'}</h3><div class="list one" data-list="${key}">${listRow(cols, row)}</div>${key === 'people' ? '<p class="hint">Photos are shown for leaders and faculty only. Ask before you add a phone number or email.</p>' : ''}<p class="err"></p><div class="row"><button class="btn">Save</button>${all[i] ? `<button class="btn red" value="del">Delete</button>${i ? '<button class="btn light" value="up">Move earlier</button>' : ''}` : ''}<button type="button" class="btn light" data-close>Cancel</button></div>`, async (f, b) => {
      const out = all.slice(); if (b?.value === 'del') out.splice(i, 1); else { const v = (await listV($('.list', f)))[0]; if (!v) throw new Error('Fill in at least one box.'); out[i] = v; if (b?.value === 'up') [out[i - 1], out[i]] = [out[i], out[i - 1]]; }
      await api('saveSettings', { settings: { [key]: out } });
    });
  } else if (kind === 'go') { TAB = key; location.hash = '#staff'; return; }
  if (ok) await afterEdit();
}
document.addEventListener('click', e => {
  if (!root.classList.contains('editing') || e.target.closest('#dlg,#edit')) return; const t = e.target.closest('[data-e]'); if (!t) return;
  e.preventDefault(); e.stopPropagation(); busy(null, () => editThing(t.dataset.e));
}, true);
addEventListener('hashchange', () => setTimeout(editBar, 60));
