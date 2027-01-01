/* Admin: bank statement matching and day by day counts. Statements are read on this device and never sent anywhere. */
const istDay = iso => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

/* one row per day, newest first, with a running total */
function dayTable(kind) {
  const st = VIEW.day || (VIEW.day = { payments: '', people: '' }), ev = st[kind], D = {}, pay = kind === 'payments';
  const list = A.regs.filter(r => (!ev || r.eventId === ev) && r.status !== 'replaced' && (!pay || (Number(r.amount) > 0 && r.status !== 'unpaid')));
  const zero = () => ({ n: 0, ppl: 0, ok: 0, okPpl: 0, wait: 0, un: 0, off: 0, sent: 0, got: 0, waitRs: 0, back: 0 }), T = zero();
  list.forEach(r => { const d = D[istDay((pay && r.submittedAt) || r.created)] ||= zero(), a = Number(r.amount), p = Number(r.people); [d, T].forEach(x => { x.n++; x.ppl += p; x.sent += a; if (r.status === 'confirmed') { x.ok++; x.okPpl += p; x.got += a; } else if (r.status === 'submitted') { x.wait++; x.waitRs += a; } else if (r.status === 'unpaid') x.un++; else if (r.status === 'refunded') { x.back += a; x.off++; } else x.off++; }); });
  const days = Object.keys(D).sort(), max = Math.max(1, ...days.map(d => pay ? D[d].got + D[d].waitRs : D[d].n)); let run = 0;
  const rows = days.map(d => { const x = D[d]; run += pay ? x.got : x.ok; return { d, x, run }; }).reverse(), today = D[istDay(new Date())] || zero();
  const head = pay ? ['Day', 'Payments', 'Confirmed', 'To check', 'Refunded', 'Total so far'] : ['Day', 'Registrations', 'People', 'Confirmed', 'To check', 'Not paid', 'Closed', 'Confirmed so far'];
  const cells = (x, r) => pay ? [x.n, rs(x.got), x.wait ? `${x.wait} (${rs(x.waitRs)})` : 0, rs(x.back), rs(r)] : [x.n, x.ppl, `${x.ok} (${x.okPpl} people)`, x.wait, x.un, x.off, r];
  dayTable[kind] = () => csv(`${kind}-day-by-day.csv`, [head, ...rows.map(r => [r.d, ...cells(r.x, r.run)].map(v => String(v).replace(/[₹,]/g, ''))), ['Total', ...cells(T, run)].map(v => String(v).replace(/[₹,]/g, ''))]);
  return `<div class="nums"><div><b>${pay ? rs(today.got) : today.n}</b>${pay ? 'confirmed today' : 'registrations today'}</div><div><b>${pay ? rs(T.got) : T.n}</b>${pay ? 'confirmed in total' : 'registrations in total'}</div><div><b>${pay ? rs(T.waitRs) : T.okPpl}</b>${pay ? 'waiting for a check' : 'confirmed people'}</div><div><b>${pay ? T.ok : T.wait}</b>${pay ? 'confirmed payments' : 'payments to check'}</div></div>
  <div class="card"><div class="row" style="justify-content:space-between;align-items:end;margin-bottom:12px"><h3 style="margin:0">Day by day</h3><div class="row" style="margin:0"><select data-day="${kind}" aria-label="Event" style="width:auto;margin:0">${evOpts(true).map(o => `<option value="${h(o[0])}" ${o[0] === ev ? 'selected' : ''}>${h(o[1])}</option>`).join('')}</select><button class="btn light s" data-daycsv="${kind}">Download for Excel</button></div></div>
  ${rows.length ? `<div class="scroll" style="max-height:440px"><table class="days"><thead><tr>${head.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody><tr class="sum"><td>Total</td>${cells(T, run).map(c => `<td>${c}</td>`).join('')}</tr>${rows.map(r => `<tr><td><b>${h(day(r.d))}</b><i style="width:${Math.round((pay ? r.x.got + r.x.waitRs : r.x.n) / max * 100)}%"></i></td>${cells(r.x, r.run).map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '<p style="margin:0">Nothing yet.</p>'}</div>`;
}
document.addEventListener('change', e => { const k = e.target.dataset?.day; if (k) { VIEW.day[k] = e.target.value; $('#days').innerHTML = dayTable(k); } });
document.addEventListener('click', e => { const k = e.target.dataset?.daycsv; if (k) dayTable[k](); });

/* ---------- bank statement ---------- */
async function readPdf(file, ask4) {
  if (!window.pdfjsLib) await script('lib/pdf.min.js'); pdfjsLib.GlobalWorkerOptions.workerSrc = 'lib/pdf.worker.min.js';
  const data = new Uint8Array(await file.arrayBuffer()); let doc, pass;
  for (let wrong = false; !doc;) try { doc = await pdfjsLib.getDocument({ data: data.slice(), password: pass, isEvalSupported: false }).promise; }
    catch (e) { if (e.name !== 'PasswordException') throw new Error('This PDF could not be opened. Download the statement again from net banking.'); pass = await ask4(wrong); wrong = true; if (!pass) return null; }
  const rows = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const items = (await (await doc.getPage(n)).getTextContent()).items.filter(i => i.str.trim()).map(i => ({ s: i.str.trim(), x: i.transform[4], y: -i.transform[5], h: Math.abs(i.transform[3]) || 9 })).sort((a, b) => a.y - b.y || a.x - b.x);
    let r = null; for (const i of items) { if (!r || i.y - r.y > i.h * .45) rows.push(r = { page: n, y: i.y, items: [] }); r.items.push(i); }
  }
  rows.forEach(r => { r.items.sort((a, b) => a.x - b.x); r.text = r.items.map(i => i.s).join(' '); });
  if (!rows.length) throw new Error('This PDF is a scanned picture, so the numbers cannot be read. Download the original statement from net banking.');
  return rows;
}
const textRows = t => t.split(/\r?\n/).map((text, y) => ({ page: 1, y, text, items: [{ s: text, x: 0 }], plain: true })).filter(r => r.text.trim());
function findUtr(rows, utr) {
  const re = new RegExp(`(^|\\D)${utr}(\\D|$)`); let i = rows.findIndex(r => re.test(r.text)); if (i >= 0) return i;
  // banks fold long descriptions: join a piece with the piece right under it
  for (i = 0; i < rows.length - 1; i++) for (const a of rows[i].items) {
    let s = a.s, j = i; while (/\d$/.test(s) && j - i < 3) { const n = rows[++j]; if (!n || n.page !== rows[i].page) break; const b = n.items.find(k => Math.abs(k.x - a.x) < 5); if (!b) continue; s += b.s; if (re.test(s)) return i; }
  }
  return -1;
}
const money = r => (r.text.match(r.plain ? /(?<![\d.])\d[\d,]*(?:\.\d{1,2})?(?![\d.])/g : /(?<![\d.])\d[\d,]*\.\d{2}(?![\d.])/g) || []).map(x => Number(x.replace(/,/g, '')));
function matchStatement(rows, regs) {
  const out = {};
  regs.forEach(r => {
    const i = findUtr(rows, r.utr), amt = Number(r.amount); if (i < 0) return out[r.regId] = ['r', 'UTR not found'];
    const near = rows.filter(x => x.page === rows[i].page && Math.abs(rows.indexOf(x) - i) < 6).map(x => ({ d: Math.abs(x.y - rows[i].y), m: money(x).filter(v => String(v) !== String(Number(r.utr))) })).filter(x => x.m.length).sort((a, b) => a.d - b.d);
    const a = near[0], b = near[1], unsure = a && b && a.d > 0 && b.d - a.d < a.d * .5 && !b.m.includes(amt);
    out[r.regId] = !a || !a.m.includes(amt) || unsure ? ['y', 'UTR found, check the amount'] : r.note ? ['y', 'Matched, read the note'] : ['g', 'UTR and amount match'];
  });
  return out;
}
