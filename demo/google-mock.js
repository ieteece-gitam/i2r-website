/* Stand-ins for Google services, so the real backend code can run in a browser demo and in tests. Not used on the live site. */
function makeGoogleMock() {
  const G = { trips: { open: 0, read: 0, cells: 0, write: 0 }, allowShare: false, mails: [], files: {}, quota: 1500, clock: null };
  const K = []; { let n = 2; const f = x => ((x - Math.floor(x)) * 2 ** 32) | 0; while (K.length < 64) { let p = true; for (let i = 2; i * i <= n; i++) if (n % i === 0) p = false; if (p) K.push(f(Math.cbrt(n))); n++; } }
  function sha256(str) {
    const b = typeof str === 'string' ? [...new TextEncoder().encode(str)] : [...str], l = b.length * 8; b.push(128); while (b.length % 64 !== 56) b.push(0);
    for (let i = 7; i >= 0; i--) b.push(i > 3 ? 0 : (l >>> (i * 8)) & 255);
    let H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    const r = (x, n) => (x >>> n) | (x << (32 - n));
    for (let o = 0; o < b.length; o += 64) {
      const w = []; for (let i = 0; i < 64; i++) w[i] = i < 16 ? (b[o + i * 4] << 24) | (b[o + i * 4 + 1] << 16) | (b[o + i * 4 + 2] << 8) | b[o + i * 4 + 3]
        : (w[i - 16] + (r(w[i - 15], 7) ^ r(w[i - 15], 18) ^ (w[i - 15] >>> 3)) + w[i - 7] + (r(w[i - 2], 17) ^ r(w[i - 2], 19) ^ (w[i - 2] >>> 10))) | 0;
      let [a, c, d, e, f, g, h, k] = H;
      for (let i = 0; i < 64; i++) {
        const t1 = (k + (r(f, 6) ^ r(f, 11) ^ r(f, 25)) + ((f & g) ^ (~f & h)) + K[i] + w[i]) | 0, t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & c) ^ (a & d) ^ (c & d))) | 0;
        k = h; h = g; g = f; f = (e + t1) | 0; e = d; d = c; c = a; a = (t1 + t2) | 0;
      }
      H = H.map((x, i) => (x + [a, c, d, e, f, g, h, k][i]) | 0);
    }
    return H.flatMap(x => [24, 16, 8, 0].map(s => ((x >>> s) & 255) << 24 >> 24));
  }
  const uuid = () => { const a = crypto.getRandomValues(new Uint8Array(16)); a[6] = a[6] & 15 | 64; a[8] = a[8] & 63 | 128; return [...a].map((x, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + x.toString(16).padStart(2, '0')).join(''); };
  const b64e = b => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.slice(i, i + 8192)); return btoa(s); };
  const blob = (bytes, type, name) => ({ getBytes: () => bytes, getContentType: () => type, getName: () => name, setName(n) { name = n; return this; }, getAs(t) { return blob([...new TextEncoder().encode('%PDF-demo ' + new TextDecoder().decode(new Uint8Array(bytes)))], t, name); } });
  const hmac = (msg, key) => { const e = new TextEncoder(); let k = [...e.encode(key)]; if (k.length > 64) k = sha256(k).map(x => x & 255); while (k.length < 64) k.push(0); return sha256([...k.map(x => x ^ 0x5c), ...sha256([...k.map(x => x ^ 0x36), ...e.encode(msg)]).map(x => x & 255)]); };
  // A tiny Razorpay. pay() is what the payment window would do.
  G.rz = { orders: {}, pays: {}, n: 0, down: false, auto: true, secret: 'demo-secret',
    pay(order, o = {}) { const id = 'pay_D' + String(++this.n).padStart(6, '0'), p = { id, order_id: order, amount: this.orders[order].amount, currency: 'INR', status: this.auto ? 'captured' : 'authorized', acquirer_data: { rrn: String(700000000000 + this.n) }, ...o }; this.pays[id] = p; return { razorpay_payment_id: id, razorpay_order_id: order, razorpay_signature: hmac(order + '|' + id, this.secret).map(b => (b & 255).toString(16).padStart(2, '0')).join('') }; },
    fetch(u, o) { const p = u.split('/v1/')[1].split('/'), b = o.payload ? JSON.parse(o.payload) : {}, ok = j => ({ getResponseCode: () => 200, getContentText: () => JSON.stringify(j) }); if (this.down) return { getResponseCode: () => 500, getContentText: () => '{"error":{"description":"down"}}' };
      if (p[0] === 'orders' && o.method === 'post') { const id = 'order_D' + (++this.n); this.orders[id] = { id, ...b }; return ok(this.orders[id]); }
      if (p[0] === 'orders') return ok({ items: Object.values(this.pays).filter(x => x.order_id === p[1]) });
      if (p[2] === 'capture') { this.pays[p[1]].status = 'captured'; return ok(this.pays[p[1]]); }
      return ok(this.pays[p[1]]); } };
  G.Utilities = {
    computeHmacSha256Signature: hmac,
    DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 }, computeDigest: (a, s) => sha256(s), getUuid: uuid,
    base64Encode: x => typeof x === 'string' ? btoa(x) : b64e(x), base64Decode: s => Uint8Array.from(atob(s), c => c.charCodeAt(0)),
    newBlob: (d, t, n) => blob(typeof d === 'string' ? new TextEncoder().encode(d) : d, t, n),
    formatDate: (d, tz, f) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map(x => [x.type, x.value])); return f.replace('yyyy', p.year).replace('MM', p.month).replace('dd', p.day).replace('HH', p.hour).replace('mm', p.minute); }
  };
  const store = {};
  G.PropertiesService = { getScriptProperties: () => ({ getProperty: k => store[k] ?? null, setProperty: (k, v) => { store[k] = v; }, deleteProperty: k => { delete store[k]; }, getProperties: () => ({ ...store }) }) };
  const cache = {};
  G.CacheService = { getScriptCache: () => ({ get: k => (cache[k] && cache[k].t > Date.now() ? cache[k].v : null), put: (k, v, s) => { if (v.length > 1e5) throw new Error('too large'); cache[k] = { v, t: Date.now() + s * 1000 }; }, remove: k => { delete cache[k]; } }) };
  G.locked = false;
  G.LockService = { getScriptLock: () => ({ tryLock: () => { if (G.locked) return false; G.locked = true; return true; }, releaseLock: () => { G.locked = false; } }) };
  // A plain cell that starts with = would become a formula in real Sheets; a leading apostrophe is swallowed.
  const put = v => { v = String(v); return v[0] === "'" ? v.slice(1) : v[0] === '=' ? '#FORMULA' : v; };
  const sheet = name => {
    const s = { d: [], max: 1000 };
    return Object.assign(s, {
      getName: () => name, getLastRow: () => s.d.length, setFrozenRows() {}, deleteRow(n) { s.d.splice(n - 1, 1); },
      getDataRange: () => ({ getDisplayValues: () => (G.trips.read++, G.trips.cells += s.d.length * (s.d[0] || []).length, s.d.length ? s.d.map(r => r.slice()) : [['']]) }),
      getMaxRows: () => s.max, insertRowsAfter(a, n) { s.max += n; },
      getRange: (r, c, h, w) => { if (r + h - 1 > s.max) throw new Error('outside the sheet'); return { setNumberFormat() { return this; }, clearContent() { for (let i = 0; i < h; i++) s.d[r - 1 + i] = s.d[r - 1 + i].map(() => ''); while (s.d.length && !s.d.at(-1).join('')) s.d.pop(); }, setValues(v) { G.trips.write++; if (v.length !== h || v.some(x => x.length !== w)) throw new Error('bad range'); v.forEach((row, i) => { s.d[r - 1 + i] = s.d[r - 1 + i] || []; row.forEach((x, j) => { s.d[r - 1 + i][c - 1 + j] = put(x); }); }); return this; } }; }
    });
  };
  const books = G.books = {};
  const book = name => { const id = uuid(), sh = [sheet('Sheet1')], b = { getId: () => id, getUrl: () => 'https://docs.google.com/spreadsheets/', getSheetByName: n => sh.find(s => s.getName() === n) || null, insertSheet: n => { const s = sheet(n); sh.push(s); return s; }, deleteSheet: x => sh.splice(sh.indexOf(x), 1) }; books[id] = b; G.files[id] = file(id, blob([], 'sheet', name)); return b; };
  const iter = a => { let i = 0; return { hasNext: () => i < a.length, next: () => a[i++] }; };
  function file(id, b) { const born = Date.now(); return { getId: () => id, getName: () => b.getName(), getBlob: () => b, getDateCreated: () => new Date(born), setSharing() { if (!G.allowShare) throw new Error('blocked by the college'); }, moveTo() {}, setTrashed() { delete G.files[id]; }, makeCopy: (n, f) => { const x = file(uuid(), blob([], 'sheet', n)); G.files[x.getId()] = x; f.items.push(x); } }; }
  const folders = {};
  const folder = name => { const id = uuid(), subs = [], f = { items: [], getId: () => id, getName: () => name, getFoldersByName: n => iter(subs.filter(s => s.getName() === n)), createFolder: n => { const s = folder(n); subs.push(s); return s; }, createFile: b => { const x = file(uuid(), b); G.files[x.getId()] = x; f.items.push(x); return x; }, getFiles: () => iter(f.items.slice()) }; folders[id] = f; return f; };
  G.SpreadsheetApp = { create: book, openById: id => (G.trips.open++, books[id]), flush() {} };
  G.DriveApp = { Access: {}, Permission: {}, createFolder: folder, getFolderById: id => folders[id], getFileById: id => { if (!G.files[id]) throw new Error('no file'); return G.files[id]; } };
  G.MailApp = { getRemainingDailyQuota: () => G.quota, sendEmail: m => { if (G.failMail) throw new Error('Mail service down'); G.quota--; G.mails.push({ ...m, at: Date.now() }); } };
  G.ContentService = { MimeType: { JSON: 1 }, createTextOutput: t => ({ getContent: () => t, setMimeType() { return this; } }) };
  G.ScriptApp = { getProjectTriggers: () => [], deleteTrigger() {}, newTrigger: () => ({ timeBased() { return this; }, everyMinutes() { return this; }, create() {} }) };
  // A tiny GitHub: enough to check what would be published.
  G.gh = { files: {}, commits: 0, blobs: {}, code: 200 };
  G.UrlFetchApp = { fetchAll: l => l.map(q => G.UrlFetchApp.fetch(q.url, q)), fetch: (u, o) => {
    if (/razorpay/.test(u)) return G.rz.fetch(u, o);
    const p = u.split('/repos/')[1].split('/').slice(2).join('/'), b = o.payload ? JSON.parse(o.payload) : null, H = G.gh; let j = {};
    if (H.code !== 200) return { getResponseCode: () => H.code, getContentText: () => '{"message":"no"}' };
    if (p === 'git/blobs') { const s = uuid(); H.blobs[s] = b.content; j = { sha: s }; }
    else if (p === 'git/trees') { H.next = { ...H.files }; b.tree.forEach(t => { H.next[t.path] = t.content ?? H.blobs[t.sha]; }); j = { sha: JSON.stringify(H.next) }; }
    else if (p === 'git/commits') j = { sha: uuid() };
    else if (p.startsWith('git/refs/')) { H.files = H.next; H.commits++; }
    else j = p.startsWith('git/ref/') ? { object: { sha: 'base' } } : { tree: { sha: JSON.stringify(H.files) } };
    return { getResponseCode: () => 200, getContentText: () => JSON.stringify(j) };
  } };
  G.props = store;
  G.Session = { getEffectiveUser: () => ({ getEmail: () => 'iete.ece@gitam.in' }) };
  return G;
}
if (typeof module !== 'undefined') module.exports = makeGoogleMock;
