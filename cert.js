/* Certificates: drawn on this device, checked by the admin, then mailed by Google. */
const CW = 2000, CH = 1414;
const FONTS = ['Red Hat Display', 'Georgia', 'Times New Roman', 'Arial'];
const CERT0 = { image: '', name: { on: true, x: 50, y: 47, size: 92, color: '#5a1033', font: FONTS[0] }, event: { on: true, x: 50, y: 63, size: 50, color: '#2b1420', font: FONTS[0] }, qr: { on: true, x: 89, y: 85, size: 190 }, id: { on: true, x: 89, y: 94, size: 24, color: '#2b1420', font: 'Arial' } };
const imgOf = src => new Promise((y, n) => { const i = new Image(); i.onload = () => y(i); i.onerror = () => n(new Error('The certificate design could not be loaded.')); i.src = src; });
const BG = {};
async function certBg(id) {
  if (BG[id]) return BG[id]; const c = document.createElement('canvas'); c.width = CW; c.height = CH; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, CW, CH);
  if (id) { const i = await imgOf(await fileData(id)); x.drawImage(i, 0, 0, CW, CH); }
  else {
    x.fillStyle = '#5a1033'; x.fillRect(0, 0, CW, 330); x.fillStyle = '#fbeed6'; x.fillRect(0, CH - 330, CW, 330);
    const [a, b, d] = await Promise.all(['img/gitam.png', 'img/logo.png', 'img/iete.png'].map(imgOf)); const put = (i, cx, w) => { const hh = w * i.height / i.width; x.drawImage(i, cx - w / 2, 165 - hh / 2, w, hh); }; put(a, 280, 360); put(b, 1000, 640); put(d, 1740, 220);
    x.textAlign = 'center'; x.fillStyle = '#5a1033'; x.font = '900 70px "Red Hat Display",Arial'; x.fillText('Certificate of participation', 1000, 470); x.fillStyle = '#2b1420'; x.font = '34px "Red Hat Text",Arial'; x.fillText('This is to certify that', 1000, 555); x.fillText('took part in', 1000, 800); x.fillText('at iSquareR 2K27, GITAM Visakhapatnam', 1000, 990);
    x.font = '28px "Red Hat Text",Arial'; x.fillText('Student Chapter Chair', 420, 1330); x.fillText('Faculty Co-ordinator', 1080, 1330);
  }
  return (BG[id] = c);
}
async function drawCert(cv, C, who) {
  const bg = await certBg(C.image || ''); await Promise.all(FONTS.slice(0, 1).map(f => document.fonts.load(`700 80px "${f}"`).catch(() => {})));
  const x = cv.getContext('2d'); cv.width = CW; cv.height = CH; x.drawImage(bg, 0, 0); x.textAlign = 'center'; x.textBaseline = 'middle';
  for (const [k, t] of [['name', who.name], ['event', who.event], ['id', who.certId]]) { const f = C[k]; if (!f.on) continue; let s = f.size; const px = f.x * CW / 100, room = Math.min(CW * .84, 2 * Math.min(px, CW - px) - 30); do { x.font = `700 ${s}px "${f.font}",Arial`; } while (x.measureText(t).width > room && --s > 10); x.fillStyle = f.color; x.fillText(t, px, f.y * CH / 100); }
  if (C.qr.on) { const q = qrcode(0, 'M'); q.addData((A.settings.siteUrl || location.origin + location.pathname) + '#cert-' + who.certId); q.make(); const n = q.getModuleCount(), m = Math.max(1, Math.floor(C.qr.size / (n + 4))), w = m * (n + 4), l = Math.round(C.qr.x * CW / 100 - w / 2), t = Math.round(C.qr.y * CH / 100 - w / 2); x.fillStyle = '#fff'; x.fillRect(l, t, w, w); x.fillStyle = '#000'; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) x.fillRect(l + (c + 2) * m, t + (r + 2) * m, m, m); }
}
function certPdf(cv) {   // one A4 landscape page holding the picture
  const jpg = atob(cv.toDataURL('image/jpeg', .9).split(',')[1]), off = []; let s = '%PDF-1.4\n'; const o = b => { off.push(s.length); s += `${off.length} 0 obj\n${b}\nendobj\n`; }, d = 'q 841.89 0 0 595.28 0 0 cm /I Do Q';
  o('<< /Type /Catalog /Pages 2 0 R >>'); o('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'); o('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 841.89 595.28] /Resources << /XObject << /I 4 0 R >> >> /Contents 5 0 R >>');
  o(`<< /Type /XObject /Subtype /Image /Width ${CW} /Height ${CH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n${jpg}\nendstream`); o(`<< /Length ${d.length} >>\nstream\n${d}\nendstream`);
  const x = s.length; s += `xref\n0 6\n0000000000 65535 f \n${off.map(n => String(n).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`; return 'data:application/pdf;base64,' + btoa(s);
}
let certEv = '';
function certTab(p) {
  certEv = A.events.some(e => e.id === certEv) ? certEv : A.events.find(e => live(e.id).some(x => x.verifiedAt))?.id || A.events[0]?.id; if (!certEv) return p.innerHTML = '<p>Add an event first.</p>';
  const all = J(A.settings.certs, {}), C = structuredClone(all[certEv] || all['*'] || CERT0), ev = aEv(certEv), l = live(certEv).filter(e => e.verifiedAt), NAMES = { name: 'Name', event: 'Event name', id: 'Certificate number', qr: 'Checking QR' }; let sel = 'name', stop = false;
  p.innerHTML = `<h2>Certificates</h2>${F('Event', 'ce', certEv, { opts: evOpts() })}<div class="cert"><div><canvas id="cv" width="${CW}" height="${CH}" aria-label="Certificate preview"></canvas><p class="hint">Drag the name, event, number or QR to its place. Long names shrink by themselves.</p></div><div><div class="card">${upF('Certificate design (JPG or PNG, A4 landscape)', 'cimg', C.image, 'image')}<small class="hint">Export it from Canva without a name. Until you upload one, a simple unsigned sample is used.</small></div><div class="card" id="ctl"></div><div class="row"><button class="btn" id="sv">Save for this event</button><button class="btn light" id="sa">Use for all events</button></div></div></div>
  <div class="card" style="margin-top:20px"><h3>Send for ${h(ev.name)}</h3><p>Only people who are confirmed <b>and</b> verified at the entry are here: ${l.length} people, ${l.filter(e => e.certAt).length} already sent. Check every name.</p>${l.length ? `<div class="scroll" style="max-height:420px"><table><thead><tr><th><input type="checkbox" id="ca" aria-label="Choose all" ${l.some(e => !e.certAt) ? 'checked' : ''}></th><th>Name on the certificate</th><th>College</th><th>Status</th><th></th></tr></thead><tbody>${l.map(e => `<tr><td><input type="checkbox" data-c="${h(e.entryId)}" aria-label="${h(e.name)}" ${e.certAt ? '' : 'checked'}></td><td><b>${h(e.name)}</b><small>${h(e.email)}</small></td><td>${h(e.college)}</td><td>${e.certAt ? `<span class="tag g">Sent ${h(stamp(e.certAt))}</span>` : 'Not sent'}</td><td><button class="btn light s" data-see="${h(e.entryId)}">Preview</button></td></tr>`).join('')}</tbody></table></div>` : ''}<div id="pg"></div><div class="row" style="margin-top:16px"><button class="btn light" id="ts">Send a test to me</button><button class="btn" id="go" ${l.length ? '' : 'disabled'}>Send certificates</button></div></div>`;
  const cv = $('#cv'), sample = () => ({ name: l[0]?.name || 'Participant Name', event: ev.name, certId: 'C27-SAMPLE00' }); let who = sample(), drawing = false, again = false;
  const draw = async () => { if (drawing) { again = true; return; } drawing = true; try { await drawCert(cv, C, who); } catch (e) { toast(e.message); } drawing = false; if (again) { again = false; draw(); } };
  const ctl = () => { const f = C[sel]; $('#ctl').innerHTML = `${F('Change', 'sel', sel, { opts: Object.entries(NAMES) })}<label class="ck"><input type="checkbox" name="on" ${f.on ? 'checked' : ''} ${sel === 'name' ? 'disabled' : ''}> Show it</label><div class="g2">${F('Size', 'size', f.size, { type: 'number', attr: 'min="12" max="400"' })}${sel === 'qr' ? '' : F('Colour', 'color', f.color, { type: 'color' })}</div>${sel === 'qr' ? '' : F('Letters', 'font', f.font, { opts: FONTS })}`; };
  ctl(); draw();
  $('#ctl').oninput = e => { const t = e.target; if (t.name === 'sel') { sel = t.value; return ctl(); } C[sel][t.name] = t.type === 'checkbox' ? t.checked : t.type === 'number' ? Math.min(400, Math.max(12, +t.value || 12)) : t.value; draw(); };
  const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 100, (e.clientY - r.top) / r.height * 100]; }; let drag = false;
  cv.onpointerdown = e => { const [x, y] = at(e); const near = Object.keys(NAMES).filter(k => C[k].on).map(k => [Math.hypot((C[k].x - x) * (k === 'name' || k === 'event' ? .35 : 1), C[k].y - y), k]).sort((a, b) => a[0] - b[0])[0]; if (near[0] > 16) return; sel = near[1]; ctl(); drag = true; cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = e => { if (!drag) return; const [x, y] = at(e); C[sel].x = Math.abs(x - 50) < 1.2 ? 50 : Math.min(98, Math.max(2, x)); C[sel].y = Math.min(98, Math.max(2, y)); draw(); }; cv.onpointerup = cv.onpointercancel = () => drag = false;
  const save = async k => { const m = J(A.settings.certs, {}); if (k === '*') { for (const x in m) delete m[x]; } m[k] = C; await api('saveSettings', { settings: { certs: m } }); A.settings.certs = JSON.stringify(m); };
  p.onchange = async e => {
    if (e.target.name === 'ce') { stop = true; certEv = e.target.value; pane(); }
    if (e.target.id === 'ca') $$('[data-c]').forEach(x => x.checked = e.target.checked);
    if (e.target.type === 'file') busy(null, async () => { C.image = await upV(p, 'cimg', 2400); await save(certEv); toast('Design saved for this event.'); draw(); }); if ('del' in e.target.dataset) { C.image = e.target.checked ? '' : $('.up', p).dataset.val; draw(); }
  };
  p.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'sv' || b.id === 'sa') busy(b, async () => { await save(b.id === 'sv' ? certEv : '*'); toast('Certificate design saved.'); });
    if (b.dataset.see) { const x = l.find(y => y.entryId === b.dataset.see); who = { name: x.name, event: ev.name, certId: x.certId || 'C27-SAMPLE00' }; draw(); cv.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    if (b.id === 'ts') busy(b, async () => { await save(certEv); await drawCert(cv, C, sample()); await api('certSend', { test: true, name: sample().name, event: ev.name, pdf: certPdf(cv) }); toast('A test certificate is on its way to ' + ME.email); });
    if (b.id === 'stp') { stop = true; b.disabled = true; }
    if (b.id === 'go') {
      const ids = $$('[data-c]:checked').map(x => x.dataset.c), re = ids.filter(i => l.find(x => x.entryId === i).certAt).length; if (!ids.length) return toast('Choose at least one person.');
      if (!C.image && !DEMO) return toast('Upload your signed certificate design first. The sample has no signatures.');
      if (!await ask(`Send ${ids.length} certificates?`, `${re ? re + ' of them already got one and will get it again. ' : ''}Emails cannot be taken back. Did you send yourself a test and check it?`, 'Send certificates')) return;
      busy(b, async () => {
        await save(certEv); const L = await api('certPrepare', { entryIds: ids }), c2 = document.createElement('canvas'); let n = 0, bad = []; stop = false; const pg = $('#pg'); window.onbeforeunload = () => true;
        try { for (let i = 0; i < L.length && !stop; i += 3) { if (!pg.isConnected) break; const part = L.slice(i, i + 3); pg.innerHTML = `<p><b>${n} of ${L.length} ready.</b> Keep this page open.</p><progress max="${L.length}" value="${n}"></progress><button class="btn light s" id="stp">Stop</button>`; const items = []; for (const x of part) { await drawCert(c2, C, { name: x.name, event: ev.name, certId: x.certId }); items.push({ entryId: x.entryId, pdf: certPdf(c2), again: !!l.find(y => y.entryId === x.entryId).certAt }); } try { await api('certSend', { items }); n += part.length; } catch (z) { if (z.code === 'LOGIN') throw z; bad.push(...part.map(x => x.name)); } } } finally { window.onbeforeunload = null; }
        await done(`${n} certificates are going out by email.`); if (bad.length) dialog(`<h3>${bad.length} not sent</h3><p>${bad.map(h).join(', ')}</p><p>They are still marked "Not sent". Press Send again for them.</p><button type="button" class="btn" data-close>Close</button>`);
      });
    }
  };
}
