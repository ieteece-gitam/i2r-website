/* Messages: write to everyone, one event or chosen people, with photos, a video, a PDF and a button. */
const MAILTO = [['confirmed', 'Confirmed people'], ['chosen', 'Only the people I choose'], ['entered', 'People who entered'], ['absent', 'Confirmed, but not entered yet'], ['unpaid', 'Registration not finished'], ['staff', 'Admins and leads']];
const newDraft = () => ({ who: 'confirmed', eventId: '*', subject: '', body: '', images: [], video: '', thumb: null, pdf: null, label: '', link: '', after: '', ids: [] });
let DRAFT = null;
function mailPeople(d) {                                      // the same rule as the server uses, to show the number before sending
  if (d.who === 'staff') return A.staff.map(s => s.email);
  const ok = e => { const r = aReg(e.regId); if (!r || (d.who !== 'chosen' && d.eventId !== '*' && e.eventId !== d.eventId)) return false; return d.who === 'chosen' ? d.ids.includes(e.entryId) : d.who === 'unpaid' ? ['unpaid', 'rejected'].includes(r.status) : r.status === 'confirmed' && (d.who !== 'entered' || e.verifiedAt) && (d.who !== 'absent' || !e.verifiedAt); };
  return [...new Set(A.entries.filter(ok).map(e => e.email))];
}
async function videoShot(file) {                              // one picture of the video, with a play button drawn on it
  const v = document.createElement('video'), u = URL.createObjectURL(file); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = u;
  try {
    await Promise.race([new Promise((y, n) => { v.onloadeddata = y; v.onerror = n; }), wait(9000).then(() => { throw 0; })]); v.currentTime = Math.min(1, v.duration / 3 || 0); await Promise.race([new Promise(y => { v.onseeked = y; }), wait(3000)]);
    const k = Math.min(1, 1000 / v.videoWidth), c = document.createElement('canvas'); c.width = v.videoWidth * k; c.height = v.videoHeight * k; const x = c.getContext('2d'); x.drawImage(v, 0, 0, c.width, c.height);
    const X = c.width / 2, Y = c.height / 2, r = Math.min(c.width, c.height) * .13; x.fillStyle = '#000000a8'; x.beginPath(); x.arc(X, Y, r, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(X - r * .35, Y - r * .5); x.lineTo(X + r * .55, Y); x.lineTo(X - r * .35, Y + r * .5); x.fill();
    return c.toDataURL('image/jpeg', .85);
  } catch { return ''; } finally { URL.revokeObjectURL(u); }
}
function mailTab(p) {
  const d = DRAFT ||= newDraft(), all = [...new Map(A.entries.filter(e => e.email && ['confirmed', 'submitted', 'unpaid', 'rejected'].includes(aReg(e.regId)?.status)).map(e => [e.email, e])).values()];
  p.innerHTML = `<h2>Messages</h2><div class="mset"><form class="card" id="mf" novalidate>${F('Send to', 'who', d.who, { opts: MAILTO.filter(x => x[0] !== 'staff' || A.staff.length) })}<div id="mev">${F('Event', 'eventId', d.eventId, { opts: evOpts('*') })}</div><div id="mpk" hidden>${F('Find a person', 'find', '', { attr: 'autocomplete="off" placeholder="Name, college, ticket"' })}<div class="pickl" id="mpl"></div></div>
    ${F('Subject', 'subject', d.subject, { attr: 'maxlength="150"' })}${F('Message', 'body', d.body, { area: 8, hint: 'Write {name} where you want each person\'s own name' })}
    <b>Photos, video and files</b><div class="att" id="mat" style="margin-top:8px"></div><div class="row" style="margin-bottom:18px"><label class="btn light s">Add photos<input type="file" id="mph" accept="image/*" multiple hidden></label><label class="btn light s">Add a video<input type="file" id="mvi" accept="video/mp4,video/quicktime,video/webm" hidden></label><label class="btn light s">Attach a PDF<input type="file" id="mpd" accept="application/pdf" hidden></label></div>
    ${F('Or a video link', 'video', d.video, { hint: 'YouTube, Instagram or Google Drive. Best for videos larger than 25 MB', attr: 'inputmode="url" placeholder="https://"' })}<div class="g2">${F('Words on a button (optional)', 'label', d.label, { attr: 'maxlength="40" placeholder="Register now"' })}${F('Where the button goes', 'link', d.link, { attr: 'inputmode="url" placeholder="https://"' })}</div>${F('Send later (optional)', 'after', d.after, { type: 'datetime-local', hint: 'Empty = send now' })}
    <p class="hint" id="mct" style="margin-bottom:14px"></p><p class="err" role="alert"></p><div class="row"><button class="btn">Send message</button><button type="button" class="btn light" id="mme">Send a test to me</button></div></form>
    <div><b>How the email will look</b><iframe id="mpr" title="Email preview" sandbox="" style="margin-top:8px"></iframe></div></div>
    <h2 style="margin-top:34px">Sent and planned</h2><div id="mls"></div>`;
  const f = $('#mf'), er = $('.err', f), b64 = {}; let t, no = 0;
  const count = () => { const n = mailPeople(d).length, left = Math.max(0, A.mailLeft - 60); $('#mct').textContent = `Goes to ${n} ${n === 1 ? 'person' : 'people'}, once each. Emails left today: ${left}.${n > left ? ' The rest go out by themselves on the next days.' : ''}`; return n; };
  const show1 = () => { $('#mev').hidden = ['chosen', 'staff'].includes(d.who); $('#mpk').hidden = d.who !== 'chosen'; if (d.who === 'chosen') picks(); count(); };
  const picks = () => { const q = f.find.value.toLowerCase(), l = all.filter(e => !q || [e.name, e.college, e.ticket, aEv(e.eventId).name].join(' ').toLowerCase().includes(q)).sort((a, b) => d.ids.includes(b.entryId) - d.ids.includes(a.entryId) || a.name.localeCompare(b.name)); $('#mpl').innerHTML = (l.length > 1 ? `<button type="button" class="btn light s" id="mal" style="margin:8px 0">Tick all ${l.length} shown</button>` : '') + (l.slice(0, 300).map(e => `<label class="ck"><input type="checkbox" value="${h(e.entryId)}" ${d.ids.includes(e.entryId) ? 'checked' : ''}><span>${h(e.name)}<small>${h([aEv(e.eventId).name, e.college].filter(Boolean).join(', '))}</small></span></label>`).join('') || '<p style="margin:12px 0">Nobody found.</p>'); picks.l = l; };
  const atts = () => { const x = (k, src, name) => `<div>${src ? `<img src="${h(src)}" alt="">` : ''}${h(name)}<br><button type="button" class="btn light s" data-off="${k}" style="margin-top:8px">Remove</button></div>`; $('#mat').innerHTML = d.images.map((i, n) => x(n, i.src, 'Photo ' + (n + 1))).join('') + (d.thumb || d.vname ? x('v', d.thumb?.src, d.vname || 'Video') : '') + (d.pdf ? x('p', '', d.pdf.name) : ''); };
  const pack = () => ({ who: d.who, eventId: d.eventId, ids: d.who === 'chosen' ? d.ids : [], subject: d.subject, body: d.body, images: d.images.map(i => i.id), video: d.video, thumb: d.thumb?.id || '', pdf: d.pdf?.id || '', label: d.label, link: d.link, after: d.after });
  const look = async () => {
    const me = ++no; try {
      const r = await api('mailPreview', { ...pack(), subject: d.subject || 'Your subject', body: d.body || 'Your message appears here.', video: /^https:\/\/\S+$/.test(d.video) ? d.video : '', link: /^https:\/\/\S+$/.test(d.link) ? d.link : '' }); if (me !== no || !$('#mpr')) return;
      let x = r.html; d.images.forEach((i, n) => { x = x.replace('cid:m' + n, i.src); }); if (d.thumb) x = x.replace('cid:v', d.thumb.src); $('#mpr').srcdoc = DEMO ? demoPics(x) : x;
    } catch (e) { if (e.code === 'LOGIN') route(); }
  };
  const later = () => { clearTimeout(t); t = setTimeout(look, 900); };
  const put = async (file, src) => ({ id: (await api('mailFile', { name: file.name.slice(0, 110), data: src })).id, src, name: file.name });
  const list = () => { $('#mls').innerHTML = (A.batches || []).map(m => { const c = m.count, wait = c.queued || 0; return `<div class="hit"><span><b>${h(m.subject)}</b><br>${h(m.audience)}, ${h(m.total)} ${m.total === '1' ? 'person' : 'people'}<br><small>${m.status === 'cancelled' ? 'Stopped' : m.after && wait ? 'Goes out on ' + h(stamp(m.after)) : h(stamp(m.created))}, by ${h(m.who)}. ${c.sent || 0} sent${wait && !m.after ? `, ${wait} waiting` : ''}${c.failed ? `, ${c.failed} failed` : ''}</small></span><span class="row">${wait && m.status !== 'cancelled' ? `<button class="btn red s" data-stop="${h(m.id)}">Stop</button>` : ''}<button class="btn light s" data-again="${h(m.id)}">Use again</button></span></div>`; }).join('') || '<p>Nothing sent yet.</p>'; };
  show1(); atts(); look(); list();
  f.oninput = e => { const n = e.target.name; if (n === 'find') return picks(); if (e.target.closest('#mpl')) { const v = e.target.value; d.ids = e.target.checked ? [...d.ids, v] : d.ids.filter(x => x !== v); return count(); } if (!n) return; d[n] = ['subject', 'body'].includes(n) ? e.target.value : e.target.value.trim(); if (n === 'who' || n === 'eventId') show1(); if (['subject', 'body', 'video', 'label', 'link'].includes(n)) later(); };
  f.onchange = async e => {
    const i = e.target, files = [...(i.files || [])]; if (i.type !== 'file' || !files.length) return; i.value = ''; er.textContent = ''; const send = $('button.btn:not([type])', f); send.disabled = true;
    try {
      if (i.id === 'mph') for (const x of files) { if (d.images.length >= 4) throw new Error('At most 4 photos in one email.'); toast('Adding ' + x.name + '…'); d.images.push(await put(x, await shrink(x, 1200))); atts(); }
      if (i.id === 'mpd') { if (files[0].size > 8 * 1048576) throw new Error('The PDF is larger than 8 MB. Make it smaller first.'); toast('Adding the PDF…'); const r = await put(files[0], await readFile(files[0])); d.pdf = { id: r.id, name: r.name }; }
      if (i.id === 'mvi') { const x = files[0]; if (x.size > 25 * 1048576) throw new Error('This video is larger than 25 MB. Put it on YouTube (Unlisted) and paste the link below.'); toast('Uploading the video. This can take a minute…'); const s = await videoShot(x), r = await api('mailFile', { name: x.name.slice(0, 110), data: (await readFile(x)).replace(/^data:[^;,]*[^,]*,/, `data:${x.type || 'video/mp4'};base64,`) }); d.video = f.video.value = r.link; d.vname = x.name; d.thumb = s ? await put({ name: 'video.jpg' }, s) : null; }
      atts(); look(); toast('Added.');
    } catch (x) { er.textContent = x.message; } send.disabled = false;
  };
  const go = async who => { er.textContent = ''; if (!d.subject.trim() || !d.body.trim()) { er.textContent = 'Write a subject and a message.'; return; } if (d.label && !d.link) { er.textContent = 'Add the link for the button too.'; return; } return api('message', { ...pack(), ...who }); };
  $('#mme').onclick = e => busy(e.target, async () => { if (await go({ who: 'me', after: '' })) toast('A test is on its way to ' + ME.email + '. It takes about a minute.'); });
  f.onsubmit = async e => { e.preventDefault(); const n = count(); er.textContent = ''; if (!d.subject.trim() || !d.body.trim()) return er.textContent = 'Write a subject and a message.'; if (!n) return er.textContent = 'Nobody matches this choice yet.'; if (!await ask(`${d.after ? 'Plan this' : 'Send'} for ${n} ${n === 1 ? 'person' : 'people'}?`, `Subject: ${d.subject}. ${d.after ? `It goes out on ${stamp(d.after + ':00+05:30')}. You can stop it before then.` : 'Sent emails cannot be taken back.'}`, d.after ? 'Plan it' : 'Send')) return; busy($('button.btn:not([type])', f), async () => { try { const r = await go({}); if (!r) return; DRAFT = null; await done(d.after ? 'Planned.' : `Going out to ${r.count} people.`); } catch (x) { if (x.code === 'LOGIN') throw x; er.textContent = x.message; } }); };
  p.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'mal') { d.ids = [...new Set([...d.ids, ...picks.l.map(x => x.entryId)])]; picks(); count(); }
    if (b.dataset.off) { const k = b.dataset.off; if (k === 'v') { d.thumb = null; d.vname = ''; d.video = f.video.value = ''; } else if (k === 'p') d.pdf = null; else d.images.splice(+k, 1); atts(); look(); }
    if (b.dataset.stop && await ask('Stop this message?', 'Emails that have not gone out yet will not be sent.', 'Stop it', 'red')) busy(b, async () => { const r = await api('cancelMessage', { id: b.dataset.stop }); await done(`Stopped. ${r.count} emails were not sent.`); });
    if (b.dataset.again) { const m = A.batches.find(x => x.id === b.dataset.again), q = J(m.payload, {}); DRAFT = { ...newDraft(), subject: m.subject, body: q.text, label: q.label, link: q.link, video: q.video }; mailTab(p); scrollTo(0, 0); toast(q.images?.length || q.pdf ? 'Words copied. Add the photos and files again.' : 'Copied. Choose who gets it.'); }
  };
}
const demoPics = x => x.replace(/https:\/\/[^"]*?\/img\/(mail-\w+\.png)/g, (_, f) => new URL('img/' + f, location.href).href);
