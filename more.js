/* Sharing, and the bar that shows what is on right now. */
async function share(text, hash) {
  const url = (S('siteUrl') || location.origin + location.pathname) + (hash ? '#' + hash : '');
  if (navigator.share && /Android|iPhone|iPad/i.test(navigator.userAgent)) try { return await navigator.share({ title: S('festName'), text, url }); } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(`${text} ${url}`); toast('Copied. Paste it in WhatsApp or anywhere.'); } catch { dialog(`<h3>Share this</h3><p>${h(text)}<br><b>${h(url)}</b></p><button type="button" class="btn" data-close>Close</button>`); }
}
/* what is on right now, only on the fest days */
function nowBar() {
  const now = new Date(Date.now() + 19800000).toISOString(), d = now.slice(0, 10), t = now.slice(11, 16), mins = x => +x.slice(0, 2) * 60 + +x.slice(3, 5);
  const l = [...events().filter(e => e.date === d && /^\d\d:\d\d$/.test(e.time)).map(e => ({ t: e.time, n: e.name, v: e.venue, id: e.id })), ...J(S('schedule')).filter(x => x.date === d && x.time).map(x => ({ t: x.time, n: x.title, v: x.venue }))].sort((a, b) => a.t.localeCompare(b.t)); if (!l.length) return '';
  const on = l.filter(x => mins(x.t) <= mins(t) && mins(t) - mins(x.t) < 120), next = l.find(x => x.t > t); if (!on.length && !next) return '';
  const one = x => `<b>${x.id ? `<a href="#event-${h(x.id)}">${h(x.n)}</a>` : h(x.n)}</b>${x.v ? `, ${h(x.v)}` : ''}`;
  return `<div class="nowbar"><div class="wrap">${on.length ? `<span><i class="dot"></i>Started recently: ${on.map(one).join(' and ')}</span>` : ''}${next ? `<span>Next at ${h(clock(next.t))}: ${one(next)}</span>` : ''}</div></div>`;
}

/* People waiting on the "opening soon" page get the website by itself, without pressing refresh. */
function watchOpen() {
  setTimeout(async () => {
    watchOpen(); if (DEMO || !SITE?.closed || document.hidden || location.hash === '#staff') return;
    try { const r = await fetch('data/site.json?' + Math.floor(Date.now() / 15000)), s = r.ok && await r.json(); if (!s || s.closed || !SITE.closed) return; s.fast = true; SITE = s; SITE_V++; store.set('site', s); dress(); await route(); $('#home')?.classList.add('strike'); toast(S('festName') + ' is live. Welcome!'); } catch { /* next time */ }
  }, 15000 + Math.random() * 10000);
}
watchOpen();

/* an announcement an admin can put over the page. Each visitor sees it once. */
function popup() {
  if (SITE.closed || root.classList.contains('editing') || $('#stage') || $('#dlg').open || !/^#?(home)?$/.test(location.hash)) return;
  const p = J(S('popup'), {}), key = JSON.stringify(p); if (p.on !== 'yes' || !p.title || store.get('pop') === key) return;
  store.set('pop', key); dialog(`${p.image ? pic(p.image, '', 'popi') : ''}<h3>${h(p.title)}</h3>${p.text ? `<p class="prose">${h(p.text)}</p>` : ''}<div class="row">${p.link ? `<a class="btn gold" href="${h(p.link)}" target="_blank" rel="noopener">${h(p.label || 'Open')}</a>` : ''}<button type="button" class="btn light" data-close>Close</button></div>`);
}
