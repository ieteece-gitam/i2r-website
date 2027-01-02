/* Pages that students see. */
const S = k => SITE.settings[k];
/* every fixed phrase and picture on the site. Admins can change each one on the page itself. */
const WORDS = { aboutTitle: 'Two days to build, compete and learn', eventsTitle: 'Events', eventsButton: 'See events', brochureButton: 'Download brochure', scheduleTitle: 'Schedule', photosTitle: 'From iSquareR 2K24', teamTitle: 'The team behind it', sponsorsTitle: 'Our sponsors', pastTitle: 'Brands that have backed us', joinTitle: 'Sponsor iSquareR 2K27', joinText: 'Write to us and our team will call you back.', faqTitle: 'Common questions', endTitle: 'See you at iSquareR 2K27', winnersTitle: 'Winners', footer: 'IETE Student Chapter, Department of EECE, GITAM School of Core Engineering, GITAM (Deemed to be University), Visakhapatnam', address: 'Gandhi Nagar, Rushikonda, Visakhapatnam, Andhra Pradesh 530045', sizeTop: '230', sizeMid: '190', imgLogo: 'img/logo.webp', imgBulb: 'img/bulb.webp', imgTeam: 'img/team.webp', imgGitam: 'img/gitam.png', imgIete: 'img/iete.png' };
const W = k => J(SITE?.settings.words, {})[k] || WORDS[k];
const E = x => `data-e="${x}"`, addOne = (k, t) => `<button class="btn light s addone" ${E(`l:${k}:new`)}>${t}</button>`;
const feeText = e => e.fee === '' ? 'To be announced' : Number(e.fee) === 0 ? 'Free' : rs(e.fee) + (e.mode === 'solo' ? '' : e.feePer === 'person' ? ' per person' : ' per entry');
const teamText = e => e.mode === 'solo' ? 'Solo' : (e.mode === 'both' ? 'Solo or team, up to ' + e.maxTeam : 'Team of ' + (e.minTeam === e.maxTeam ? e.minTeam : e.minTeam + ' to ' + e.maxTeam));
const shutAt = e => e.closeAt ? new Date(e.closeAt + ':00+05:30').getTime() : Infinity;
const closing = e => { const m = (shutAt(e) - Date.now()) / 6e4; return !canJoin(e) || m > 4320 ? '' : m > 1440 ? `Closes in ${Math.floor(m / 1440)} days` : m > 60 ? `Closes in ${Math.floor(m / 60)} hours` : 'Closing now'; };
const canJoin = e => Date.now() < shutAt(e) && S('registrationOpen') === 'yes' && e.status === 'open' && e.left !== 0 && (Number(e.fee) === 0 || SITE.canPay);
const joinText = e => e.status === 'soon' ? 'Opening soon' : e.left === 0 ? 'Seats full' : !canJoin(e) ? 'Closed' : 'Open';
const events = () => SITE.events.slice().sort((a, b) => a.order - b.order);
const span = () => { const a = S('startDate'), b = S('endDate'); if (!a) return 'Dates will be announced soon'; if (!b || a === b) return day(a); return a.slice(0, 7) === b.slice(0, 7) ? `${+a.slice(8)} to ${day(b)}` : `${day(a)} to ${day(b)}`; };
const evFacts = e => `<dl class="facts"><dt>Date</dt><dd>${h([day(e.date), clock(e.time)].filter(Boolean).join(', ') || 'To be announced')}</dd><dt>Fee</dt><dd>${h(feeText(e))}</dd><dt>Entry</dt><dd>${h(teamText(e))}</dd></dl>`;
let filter = 'all';

function footer() {
  const own = $('#foot'), map = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('GITAM Deemed to be University, ' + W('address'));
  own.innerHTML = `<div class="wrap"><div class="lg">${pic(W('imgGitam'), 'GITAM').replace('<img', `<img ${E('wi:imgGitam')}`)}${pic(W('imgIete'), 'IETE').replace('<img', `<img ${E('wi:imgIete')}`)}</div>
  <div class="org"><b ${E('w:footer')}>${h(W('footer'))}</b><address><span ${E('w:address')}>${h(W('address'))}</span><br><a href="${h(map)}" target="_blank" rel="noopener">Open in Google Maps</a></address></div>
  <nav><a href="mailto:${h(S('contactEmail'))}">${h(S('contactEmail'))}</a>${S('instagram') ? `<a href="${h(S('instagram'))}" target="_blank" rel="noopener">Instagram</a>` : ''}${S('facebook') ? `<a href="${h(S('facebook'))}" target="_blank" rel="noopener">Facebook</a>` : ''}${SITE.closed ? '' : '<a href="#policies">Refunds and privacy</a>'}<a href="#staff">Staff login</a></nav></div>`; loadPics(own);
}
const TICK = '<svg width="46" height="46" viewBox="0 0 46 46" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M11 24l9 9 16-20"/></svg>';
const ARROW = d => `<svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="${d < 0 ? 'M13 4l-7 7 7 7' : 'M9 4l7 7-7 7'}"/></svg>`;
function evCard(e) {
  const j = joinText(e), few = canJoin(e) && e.left !== null && e.left <= 10, soon = closing(e);
  return `<a class="ev rv" ${E('ev:' + h(e.id))} href="#event-${h(e.id)}"><div class="ph">${pic(e.poster, '')}</div><span class="tag ${j === 'Open' ? (few || soon ? 'y' : 'g') : j === 'Seats full' || j === 'Closed' ? 'r' : ''}">${few ? 'Only ' + e.left + ' left' : soon ? soon : j === 'Open' ? 'Registration open' : j}</span><div class="in"><h3>${h(e.name)}</h3><p>${h(e.short)}</p><dl><div><dt>Date</dt><dd>${h([day(e.date), clock(e.time)].filter(Boolean).join(', ') || 'To be announced')}</dd></div><div><dt>Fee</dt><dd>${h(feeText(e))}</dd></div><div><dt>Entry</dt><dd>${h(teamText(e))}</dd></div></dl></div></a>`;
}
const FILT = { all: ['All', () => true], solo: ['Solo', e => e.mode !== 'team'], team: ['Team', e => e.mode !== 'solo'], free: ['Free', e => e.fee !== '' && Number(e.fee) === 0] };
const evGrid = () => events().filter(FILT[filter][1]).map(evCard).join('') || '<p>No events here yet.</p>';
function heroBox(live) {                                     // keeps the bulb that is already glowing
  let el = $('#app > .hero');
  if (!el) { el = document.createElement('section'); el.className = 'hero'; el.innerHTML = heroBox.html; }
  el.id = 'home'; $('#h-intro', el).textContent = SITE.closed ? S('closedNote') : S('intro'); $('#h-live', el).innerHTML = live;
  $('#h-intro', el).dataset.e = SITE.closed ? 's:closedNote' : 's:intro';
  [['.logo', 'imgLogo'], ['.bulb img', 'imgBulb']].forEach(([q, k]) => { const i = $(q, el), id = W(k); if (k === 'imgLogo') i.dataset.e = 'wi:' + k; if (i.dataset.now === id || (!i.dataset.now && id === WORDS[k])) return; i.dataset.now = id; if (/^img\//.test(id)) i.src = id; else { i.dataset.file = id; loadPics(el); } });
  const top = $('#top .brand img'); if (top.dataset.now !== W('imgLogo')) { if (top.dataset.now || W('imgLogo') !== WORDS.imgLogo) { top.dataset.file = W('imgLogo'); if (/^img\//.test(W('imgLogo'))) { top.removeAttribute('data-file'); top.src = W('imgLogo'); } else loadPics($('#top')); } top.dataset.now = W('imgLogo'); }
  return el;
}
heroBox.html = $('#home').innerHTML;
function closedPage() { const el = heroBox(''); show(''); app.append(el); lightHero(); headerState(); }
const initials = n => n.replace(/^((Prof|Dr|Mr|Mrs|Ms)\.?\s*)+/i, '').split(/\s+/).filter(Boolean).map(w => w[0]).filter((_, i, a) => i === 0 || i === a.length - 1).join('').toUpperCase();
const num = (v, lo, hi, d) => Math.min(hi, Math.max(lo, v === '' || v == null || isNaN(v) ? d : +v));
const crop = p => `--z:${num(p.z, 100, 300, 100) / 100};object-position:${num(p.x, 0, 100, 50)}% ${num(p.y, 0, 100, 22)}%;transform-origin:${num(p.x, 0, 100, 50)}% ${num(p.y, 0, 100, 22)}%`;
const person1 = p => `<div class="pp rv ${/student/i.test(p.group) ? 'txt' : ''}" ${E('l:people:' + p.i)}>${/student/i.test(p.group) ? '' : `<div class="ava">${p.image ? pic(p.image, p.name).replace('<img', `<img style="${crop(p)}"`) : h(initials(p.name))}</div>`}<h3>${h(p.name)}</h3><p>${h(p.role)}</p>${p.phone ? `<a href="tel:${h(p.phone.replace(/[^+\d]/g, ''))}">${h(p.phone)}</a>` : ''}${p.email ? `<a href="mailto:${h(p.email)}">${h(p.email)}</a>` : ''}</div>`;
function homePage() {
  const hid = W('hide') || '', on = k => !hid.split(',').includes(k);
  app.dataset.v = SITE_V;
  const sched = {}; [...events().filter(e => e.date).map(e => ({ date: e.date, time: e.time, title: e.name, venue: e.venue, id: e.id })), ...J(S('schedule')).map((x, i) => ({ ...x, e: 'l:schedule:' + i }))].forEach(x => (sched[x.date] ||= []).push(x));
  const tiers = {}; SITE.sponsors.slice().sort((a, b) => a.order - b.order).forEach(s => (tiers[s.tier] ||= []).push(s));
  const order = ['Title Sponsor', 'Co-Sponsor', 'Associate Sponsor', 'Event Sponsor', 'Partner'], names = Object.keys(tiers).filter(n => n !== 'Past supporter').sort((a, b) => (order.indexOf(a) + 1 || 9) - (order.indexOf(b) + 1 || 9)), past = tiers['Past supporter'] || [];
  const gal = J(S('gallery')), faq = J(S('faq')), ppl = J(S('people')).map((p, i) => ({ ...p, i })), groups = [...new Set(ppl.map(p => p.group))], days = Object.keys(sched).sort();
  const logo = s => { const i = s.logo ? pic(s.logo, s.name) : h(s.name); return s.link ? `<a ${E('sp:' + h(s.id))} href="${h(s.link)}" target="_blank" rel="noopener" title="${h(s.name)}">${i}</a>` : `<div ${E('sp:' + h(s.id))} title="${h(s.name)}">${i}</div>`; };
  const el = heroBox(`<div class="when"><i style="font-style:normal" ${E('go:content')}>${h(span())}</i><span ${E('s:venue')}>${h(S('venue'))}</span></div><div class="count" id="count" hidden></div><div class="row"><a class="btn gold" href="#events" ${E('w:eventsButton')}>${h(W('eventsButton'))}</a>${S('brochure') ? `<button class="btn glass" data-get="brochure" ${E('w:brochureButton')}>${h(W('brochureButton'))}</button>` : ''}</div>`);
  const win = J(S('winners'));
  show(`${nowBar()}${S('notice') ? `<div class="notice" ${E('s:notice')} style="padding-top:16px">${h(S('notice'))}</div>` : ''}
  ${win.length || can('content') ? `<section id="winners" ${win.length ? '' : 'class="only-edit"'}><div class="wrap"><div class="head"><h2 ${E('w:winnersTitle')}>${h(W('winnersTitle'))}</h2></div><div class="win">${win.map((w, i) => `<div class="rv" ${E('l:winners:' + i)}>${w.image ? pic(w.image, w.name) : ''}<div class="in"><div class="pl">${h(w.place)}</div><h3>${h(w.name)}</h3><p>${h([w.event, w.college].filter(Boolean).join(', '))}</p></div></div>`).join('')}</div>${addOne('winners', 'Add a winner')}</div></section>` : ''}
  <section id="about"><div class="wrap two"><div class="rv"><h2 ${E('w:aboutTitle')}>${h(W('aboutTitle'))}</h2><p class="lead" ${E('s:about')}>${h(S('about'))}</p></div><div class="pho show">${pic(W('imgTeam'), 'iSquareR team and guests').replace('<img', `<img width="1200" height="747" ${E('wi:imgTeam')}`)}</div></div>
  <div class="wrap"><div class="stats">${(on('stats') ? J(S('stats')) : []).map((x, i) => `<div class="rv" ${E('l:stats:' + i)}><b data-n="${h(x.value)}">${h(x.value)}</b>${h(x.label)}</div>`).join('')}</div>${addOne('stats', 'Add a number')}</div></section>
  <section class="cream" id="events"><div class="wrap"><div class="head"><h2 ${E('w:eventsTitle')}>${h(W('eventsTitle'))}</h2><div class="chips">${Object.entries(FILT).map(([k, v]) => `<button data-f="${k}" aria-pressed="${k === filter}">${v[0]}</button>`).join('')}</div></div>${SITE.joined ? `<p class="joined rv" style="margin-bottom:26px">${SITE.joined.toLocaleString('en-IN')} students are already in.</p>` : ''}<div class="evs" id="grid">${evGrid()}</div></div></section>
  ${!on('schedule') ? '' : `<section id="schedule"><div class="wrap"><div class="head"><h2 ${E('w:scheduleTitle')}>${h(W('scheduleTitle'))}</h2></div>${days.map(d => `<div class="day"><h3>${h(day(d))}<small>${new Date(d + 'T12:00:00+05:30').toLocaleDateString('en-IN', { weekday: 'long', timeZone: 'Asia/Kolkata' })}</small></h3><div>${sched[d].sort((a, b) => (a.time || '99').localeCompare(b.time || '99')).map(x => `<div class="slot rv" ${E(x.e || 'ev:' + h(x.id))}><span>${h(clock(x.time) || 'Time soon')}</span><div><b>${x.id ? `<a href="#event-${h(x.id)}">${h(x.title)}</a>` : h(x.title)}</b>${x.venue ? `<br>${h(x.venue)}` : ''}</div></div>`).join('')}</div></div>`).join('') || '<p class="lead">The schedule will appear here once the dates are fixed.</p>'}${addOne('schedule', 'Add to the schedule')}</div></section>`}
  ${gal.length && on('photos') ? `<section class="maroon"><div class="wrap"><div class="head"><h2 ${E('w:photosTitle')}>${h(W('photosTitle'))}</h2><div class="arrows"><button data-go="-1" aria-label="Previous photos">${ARROW(-1)}</button><button data-go="1" aria-label="Next photos">${ARROW(1)}</button></div></div></div><div class="gal" id="gal" tabindex="0" aria-label="Photos">${gal.map((g, i) => `<figure ${E('l:gallery:' + i)}>${pic(g.image, g.caption)}<figcaption>${h(g.caption)}</figcaption></figure>`).join('')}</div><div class="wrap">${addOne('gallery', 'Add a photo')}</div></section>` : ''}
  ${ppl.length && on('people') ? `<section id="people" style="--top:${num(W('sizeTop'), 90, 430, 230)};--mid:${num(W('sizeMid'), 90, 430, 190)}"><div class="wrap"><div class="head"><h2 ${E('w:teamTitle')}>${h(W('teamTitle'))}</h2><button class="btn gold s addone" ${E('sz:team')}>Change photo sizes</button></div>${groups.map(g => `<h3 class="grp">${h(g)}</h3><div class="ppl ${/student/i.test(g) ? '' : /faculty/i.test(g) ? 'mid' : 'top'}">${ppl.filter(p => p.group === g).map(person1).join('')}</div>`).join('')}${addOne('people', 'Add a person')}</div></section>` : ''}
  ${!on('sponsors') ? '' : `<section class="cream" id="sponsors"><div class="wrap"><div class="head"><h2 ${E(names.length ? 'w:sponsorsTitle' : 'w:pastTitle')}>${h(W(names.length ? 'sponsorsTitle' : 'pastTitle'))}</h2></div>${names.map(n => `<div class="tier ${/^(Title|Co)/.test(n) ? 'main' : ''}"><h3 class="grp">${h(n)}</h3><div class="logos">${tiers[n].map(logo).join('')}</div></div>`).join('')}${names.length && past.length ? '<h3 class="grp">Backed us before</h3>' : ''}
  ${past.length > 5 ? `<div class="belt"><div class="logos">${past.map(logo).join('')}${past.map(logo).join('').replace(/<(a|div) /g, '<$1 aria-hidden="true" tabindex="-1" ')}</div></div>` : past.length ? `<div class="logos" style="margin-bottom:48px">${past.map(logo).join('')}</div>` : ''}
  <button class="btn light s addone" style="margin-bottom:20px" ${E('sp:new')}>Add a sponsor</button><div class="join rv"><div><h3 ${E('w:joinTitle')}>${h(W('joinTitle'))}</h3><p><span ${E('w:joinText')}>${h(W('joinText'))}</span> <a href="mailto:${h(S('contactEmail'))}">${h(S('contactEmail'))}</a></p></div>${S('sponsorBrochure') ? '<button class="btn gold" data-get="sponsorBrochure">Download sponsorship brochure</button>' : ''}</div></div></section>`}
  ${faq.length && on('faq') ? `<section id="faq"><div class="wrap narrow"><h2 ${E('w:faqTitle')}>${h(W('faqTitle'))}</h2>${faq.map((x, i) => `<details class="rv" ${E('l:faq:' + i)}><summary>${h(x.q)}</summary><p>${h(x.a)}</p></details>`).join('')}${addOne('faq', 'Add a question')}</div></section>` : ''}
  <section class="maroon" id="contact"><div class="wrap two" style="align-items:end"><h2 style="margin:0" ${E('w:endTitle')}>${h(W('endTitle'))}</h2><p class="lead" style="margin:0">${h(S('venue'))}<br><a href="mailto:${h(S('contactEmail'))}">${h(S('contactEmail'))}</a></p></div></section>`);
  $$('#nav a[href^="#"]').forEach(a => { const k = a.getAttribute('href').slice(1); if (['schedule', 'people', 'sponsors'].includes(k)) a.hidden = !$('#' + k); });
  app.prepend(el); lightHero(); headerState();
  if (S('startDate')) {
    const t = new Date(S('startDate') + 'T09:00:00+05:30').getTime(), draw = () => { const c = $('#count'); if (!c) return clearInterval(iv); const s = Math.floor((t - Date.now()) / 1000); c.hidden = s < 0; c.innerHTML = [[Math.floor(s / 86400), 'days'], [Math.floor(s / 3600) % 24, 'hours'], [Math.floor(s / 60) % 60, 'minutes']].map(x => `<div><b>${x[0]}</b>${x[1]}</div>`).join(''); }, iv = setInterval(draw, 15000); draw();
  }
}
app.addEventListener('click', async e => {
  const f = e.target.closest('[data-f]'), g = e.target.closest('[data-get]');
  if (f) { filter = f.dataset.f; $$('[data-f]').forEach(b => b.setAttribute('aria-pressed', b === f)); $('#grid').innerHTML = evGrid(); loadPics($('#grid')); rise($('#grid')); }
  const mv = e.target.closest('[data-go]'); if (mv && $('#gal')) $('#gal').scrollBy({ left: mv.dataset.go * innerWidth * .6, behavior: 'smooth' });
  if (g) busy(g, async () => { if (DEMO) return toast('The brochure downloads on the live website, not in this demo.'); toast('Getting the brochure…'); await download(g.dataset.get === 'brochure' ? 'iSquareR-2K27-brochure.pdf' : 'iSquareR-2K27-sponsorship.pdf', await fileData(S(g.dataset.get))); });
});

const evBy = id => { const e = SITE.events.find(x => x.id === id); if (!e) throw new Error('This event was not found.'); return e; };
function eventPage(id) {
  const e = evBy(id), j = joinText(e), btn = canJoin(e) ? `<a class="btn gold" href="#register-${h(e.id)}">Register for ${h(e.name)}</a>` : `<button class="btn glass" disabled>${j}</button>`, poster = pic(e.poster, e.name + ' poster', 'poster').replace('loading="lazy"', '');
  show(`<section class="evtop"><div class="wrap"><p><a href="#events">All events</a></p><div class="evhead" ${E('ev:' + h(e.id))}><div><h1>${h(e.name)}</h1><p class="lead">${h(e.short)}</p><div class="strip">${[['Date', day(e.date) || 'To be announced'], ['Time', clock(e.time)], ['Venue', e.venue || 'To be announced'], ['Fee', feeText(e)], ['Entry', teamText(e)], ['Seats left', e.left !== null && e.status === 'open' ? e.left : ''], ['Registration closes', e.closeAt && canJoin(e) ? `${day(e.closeAt)}, ${clock(e.closeAt.slice(11))}` : '']].filter(x => x[1] !== '').map(x => `<div>${x[0]}<b>${h(x[1])}</b></div>`).join('')}</div><div class="row" style="margin-bottom:54px">${btn}<button class="btn glass" data-share="${h(e.id)}">Share</button>${e.date ? `<a class="btn glass" href="${h(calLink(e))}" target="_blank" rel="noopener">Add to calendar</a>` : ''}</div></div>${poster}</div></div></section>
  <section class="evbody"><div class="wrap two" ${E('ev:' + h(e.id))} style="align-items:start"><div>${e.description ? `<h2>About</h2><p class="prose lead">${h(e.description)}</p>` : ''}</div><div>${e.rules ? `<div class="card"><h3>Rules</h3><p class="prose" style="margin:0">${h(e.rules)}</p></div>` : ''}</div></div></section>`);
}
function calLink(e) {
  const d = e.date.replace(/-/g, ''), t = /^\d\d:\d\d$/.test(e.time) ? e.time.replace(':', '') : '', end = t ? String(Math.min(23, +t.slice(0, 2) + 2)).padStart(2, '0') + t.slice(2) : '', n = new Date(e.date + 'T12:00:00Z'); n.setUTCDate(n.getUTCDate() + 1);
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(e.name + ', ' + S('festName'))}&dates=${t ? `${d}T${t}00/${d}T${end}00` : `${d}/${n.toISOString().slice(0, 10).replace(/-/g, '')}`}&ctz=Asia/Kolkata&location=${encodeURIComponent([e.venue, S('venue')].filter(Boolean).join(', '))}`;
}
app.addEventListener('click', e => { const b = e.target.closest('[data-share]'); if (b) { const v = evBy(b.dataset.share); share(`${v.name} at ${S('festName')}${v.date ? ', ' + day(v.date) : ''}. Register here:`, 'event-' + v.id); } });
const stepper = n => `<ol class="stepper">${['Your details', 'Payment', 'QR pass'].map((t, i) => `<li class="${i < n ? 'ok' : i === n ? 'now' : ''}">${t}</li>`).join('')}</ol>`;

/* photos: made small on the phone, then sent while the person keeps typing */
const PEND = new Set();
const dropBox = (name, title, hint, ticket) => `<div class="drop ${ticket ? 'done' : ''}" data-drop="${name}"><div class="pv"><svg width="34" height="34" viewBox="0 0 34 34" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11h6l3-4h8l3 4h6v17H4z"/><circle cx="17" cy="19" r="5"/></svg></div><div><b>${h(title)}</b><small>${ticket ? 'Photo added. Tap to change it.' : h(hint)}</small></div><input type="file" accept="image/*" aria-label="${h(title)}"></div>`;
function wireDrops(box, kind, put) {
  box.addEventListener('change', async e => {
    const d = e.target.closest?.('[data-drop]'), f = e.target.files?.[0]; if (!d || !f) return; const say = $('small', d), key = d.dataset.drop; e.target.value = '';
    const job = (async () => {
      d.className = 'drop up'; say.textContent = 'Adding the photo…'; put(key, '');
      try { const data = await shrink(f, kind === 'id' ? 1000 : 1200, 'image/jpeg', .7); $('.pv', d).style.backgroundImage = `url(${data})`; $('.pv', d).textContent = ''; const r = await api('putFile', { kind, data }); put(key, r.ticket); d.className = 'drop done'; say.textContent = 'Photo added. Tap to change it.'; }
      catch (x) { d.className = 'drop bad'; say.textContent = x.message + ' Tap to try again.'; }
    })(); PEND.add(job); await job; PEND.delete(job);
  });
}

function registerPage(id) {
  const e = evBy(id); if (!canJoin(e)) return eventPage(id);
  const max = Number(e.maxTeam) || 1, min = e.mode === 'team' ? Number(e.minTeam) : 1, qs = J(e.questions), key = 'draft_' + id, needId = S('needId') !== 'no', KEYS = ['name', 'email', 'phone', 'college', 'roll'];
  let D = store.get(key) || { members: [], answers: {} }; D.reqId ||= newId(); while (D.members.length < min) D.members.push({}); D.members.length = Math.min(D.members.length, max);
  D.members.forEach(m => { if (m.idCard && Date.now() - Number(m.idCard.split('~')[1]) > 8e7) m.idCard = ''; });
  const total = () => Number(e.fee) ? rs(e.fee * (e.feePer === 'person' ? D.members.length : 1)) : 'Free';
  const member = (m, i) => { const team = D.members.length > 1; return `<div class="card"><h3>${team || max > 1 ? (i ? 'Member ' + (i + 1) : 'You (team leader)') : 'Your details'}${i >= min ? `<button type="button" class="btn light s" data-rm="${i}">Remove</button>` : ''}</h3>
      ${F('Full name', `m${i}_name`, m.name, { hint: 'Exactly as it should be printed on the certificate', attr: `maxlength="80" autocomplete="${i ? 'off' : 'name'}"` })}<div class="g2">${F('Email', `m${i}_email`, m.email, { type: 'email', hint: 'The QR pass comes here', attr: `autocomplete="${i ? 'off' : 'email'}"` })}${F('Mobile number' + (i ? ' (optional)' : ''), `m${i}_phone`, m.phone, { type: 'tel', hint: '10 digits', attr: `inputmode="numeric" autocomplete="${i ? 'off' : 'tel-national'}"` })}
      ${F('College', `m${i}_college`, m.college || (i ? D.members[0].college : ''), { attr: 'maxlength="120"' })}${F('Registration number', `m${i}_roll`, m.roll, { hint: needId ? 'The same as on the ID card' : '', attr: 'maxlength="40" autocomplete="off"' })}</div>${needId ? dropBox(i, 'College ID card photo', 'Your face and registration number must be clear. Do not use Aadhaar or any other ID.', m.idCard) : ''}</div>`; };
  const draw = () => {
    show(`<section><div class="wrap"><p><a href="#event-${h(id)}">Back to ${h(e.name)}</a></p><h1>Register</h1><div class="regs"><form id="rf" novalidate>${stepper(0)}
    ${D.members.length > 1 ? `<div class="card">${F('Team name', 'teamName', D.teamName, { attr: 'maxlength="60"' })}</div>` : ''}
    ${D.members.map(member).join('')}
    ${D.members.length < max ? `<button type="button" class="btn light" data-add style="margin-bottom:18px">Add a team member</button>` : ''}
    ${qs.length ? `<div class="card">${qs.map((q, i) => F(q.label + (q.required ? '' : ' (optional)'), 'q' + i, D.answers[q.label], q.type === 'choice' ? { opts: [['', 'Choose'], ...q.options] } : q.type === 'long' ? { area: 4 } : q.type === 'link' ? { type: 'url', hint: 'Must start with https://' } : {})).join('')}</div>` : ''}
    <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
    <label class="ck"><input type="checkbox" name="agree"><span>The names are correct, and I agree to the event rules and the <a href="#policies" target="_blank" rel="noopener">refund and privacy rules</a>.${needId ? ' ID card photos are used only to check entry, and are deleted after the fest.' : ''}</span></label>
    <p class="err" role="alert"></p><button class="btn">${Number(e.fee) ? 'Continue to payment' : 'Register'}</button></form>
    <aside class="side"><div class="ph">${pic(e.poster, '')}</div><div class="in"><h3>${h(e.name)}</h3><dl class="facts"><dt>Date</dt><dd>${h([day(e.date), clock(e.time)].filter(Boolean).join(', ') || 'To be announced')}</dd><dt>Venue</dt><dd>${h(e.venue || 'To be announced')}</dd><dt>Entry</dt><dd>${h(teamText(e))}</dd></dl><div class="sum"><span>${Number(e.fee) ? 'Total to pay' : 'Registration'}</span><b>${total()}</b></div></div></aside></div></div></section>`);
    const f = $('#rf'), read = () => { const v = vals(f); D.teamName = v.teamName ?? D.teamName; D.members = D.members.map((m, i) => ({ ...Object.fromEntries(KEYS.map(k => [k, v[`m${i}_${k}`]])), idCard: m.idCard })); qs.forEach((q, i) => D.answers[q.label] = v['q' + i]); return v; }, keep = () => { read(); store.set(key, D); };
    wireDrops(f, 'id', (i, t) => { D.members[i].idCard = t; keep(); $('.err', f).textContent = ''; });
    f.oninput = keep;
    f.onclick = x => { const r = x.target.dataset.rm, add = 'add' in x.target.dataset; if (!add && !r) return; if (PEND.size) return toast('Wait a moment: a photo is still being added.'); read(); if (add) D.members.push({ college: D.members[0].college }); else D.members.splice(r, 1); const y = scrollY; draw(); scrollTo({ top: y, behavior: 'instant' }); };
    f.onsubmit = async x => {
      x.preventDefault(); const v = read(), b = $('button.btn:not([type])', f), er = $('.err', f), word = b.textContent; b.disabled = true; er.textContent = '';
      try {
        if (PEND.size) { b.textContent = 'Adding photos…'; await Promise.all(PEND); } b.textContent = 'Saving…';
        const none = D.members.findIndex(m => !m.idCard); if (needId && none >= 0) throw new Error(D.members.length > 1 ? `Member ${none + 1}: add a photo of the college ID card.` : 'Add a photo of your college ID card.');
        const r = await api('register', { eventId: id, reqId: D.reqId, teamName: D.teamName, members: D.members, answers: D.answers, agree: v.agree, website: v.website });
        store.set(key, null); remember(r); location.hash = `#pay-${r.regId}-${r.key}`; if (!SITE.fast && !DEMO) reload().catch(() => {});
      } catch (z) { er.textContent = z.message; b.disabled = false; b.textContent = word; er.scrollIntoView({ block: 'center' }); }
    };
  };
  draw();
  if (!DEMO) api('seats', { eventId: id }).then(s => { if (s.status === 'open' && s.left !== 0) return; e.left = s.left; e.status = s.status; if (location.hash === '#register-' + id) { toast(s.left === 0 ? 'The last seat was just taken.' : 'Registration for this event is closed.'); eventPage(id); } }).catch(() => {});
}
function remember(r) { const l = (store.get('mine') || []).filter(x => x.regId !== r.regId); l.unshift({ regId: r.regId, key: r.key, event: r.event }); store.set('mine', l.slice(0, 12)); }

async function payPage(regId, key) {
  if (!$('#payp')) show('<p class="wait">Opening your registration…</p>');
  const r = await api('payInfo', { regId, key }); remember(r); drawPay(r);
}
function drawPay(r) {
  const head = `<p>Registration <b>${h(r.regId)}</b>${r.teamName ? `, team <b>${h(r.teamName)}</b>` : ''}</p>`, wrap = x => show(`<section id="payp"><div class="wrap narrow">${x}</div></section>`);
  if (r.status === 'confirmed') return wrap(`${stepper(3)}<div class="good">${TICK}</div><h1>You are in!</h1>${head}<p>Your place in <b>${h(r.event)}</b> is confirmed. The QR pass has been emailed to ${r.people > 1 ? 'every team member' : 'you'}. If you cannot find it, check the spam folder.</p><div class="row">${r.whatsapp ? `<a class="btn" href="${h(r.whatsapp)}" target="_blank" rel="noopener">Join the WhatsApp group</a>` : ''}<button class="btn gold" data-share="${h(r.eventId)}">Invite a friend</button><a class="btn light" href="#mypass">Send my pass again</a><a class="btn light" href="#events">More events</a></div>`);
  if (r.status === 'submitted') return wrap(`${stepper(1)}<div class="good wait2">${TICK}</div><h1>Payment details received</h1>${head}<div class="card"><p>Our team checks payments by hand every day at about <b>${h(clock(r.checkTime))}</b>. Your registration for <b>${h(r.event)}</b> will be confirmed within <b>${h(r.confirmHours)} hours</b>, and your pass will come by email.</p><dl class="facts"><dt>Amount</dt><dd>${rs(r.amount)}</dd><dt>${r.payId ? 'Payment ID' : 'UTR'}</dt><dd>${h(r.payId || r.utr)}</dd></dl></div><p>You do not need to pay again.</p><div class="row"><button class="btn" onclick="route()">Check status</button><a class="btn light" href="#events">More events</a></div>`);
  if (r.status !== 'unpaid' && r.status !== 'rejected') return wrap(`<h1>This registration is closed</h1>${head}<p>Status: ${h(r.status)}. If this looks wrong, write to ${h(S('contactEmail'))} with your registration number.</p><a class="btn" href="#events">See events</a>`);
  if (r.online) return drawOnline(r, head, wrap);
  const again = r.status === 'rejected', link = r.upi.id ? `upi://pay?pa=${encodeURIComponent(r.upi.id)}&pn=${encodeURIComponent(r.upi.name)}&am=${r.amount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(r.regId)}` : '';
  wrap(`${stepper(1)}<h1>${again ? 'Correct your payment details' : `Pay ${rs(r.amount)} by UPI`}</h1>${head}${again ? `<p class="err"><b>We could not match your payment:</b> ${h(r.note)} Do not pay again if the money already left your account.</p>` : `<p>Your seat in <b>${h(r.event)}</b> is held until <b>${h(stamp(r.holdUntil))}</b>.</p>`}
  <div class="card"><h3>1. Pay exactly ${rs(r.amount)}</h3><div class="qr">${r.upi.qr ? pic(r.upi.qr, 'UPI QR code') : qrSvg(link)}</div><p style="text-align:center;margin:auto">Paying to <b>${h(r.upi.name)}</b>${r.upi.id ? `<br>${h(r.upi.id)} <button class="btn light s" type="button" data-copy="${h(r.upi.id)}">Copy</button>` : ''}</p>
  <p class="hint" style="margin-top:14px">${DEMO ? 'Demo: this is a sample QR code. Do not pay.' : `Check that your UPI app shows this name before you pay.${r.upi.qr ? ` Type the amount ${rs(r.amount)} yourself.` : ''} On a phone, take a screenshot of the QR and open it in your UPI app.`}</p>${link && !r.upi.qr && !DEMO && /Android|iPhone/i.test(navigator.userAgent) ? `<a class="btn light" href="${h(link)}">Open my UPI app</a>` : ''}</div>
  <form id="pf" class="card" novalidate><h3>2. Tell us the transaction ID</h3>${F('UPI transaction ID (UTR)', 'utr', r.utr, { hint: '12 digits. Open the payment in your UPI app to find it. It may be called UTR, UPI Ref No. or Bank reference.', attr: 'inputmode="numeric" maxlength="16" autocomplete="off"' })}${dropBox('shot', 'Payment screenshot', 'Needed. It must show the amount, date and transaction ID.', '')}<br><p class="err" role="alert"></p><button class="btn">Send payment details</button></form>
  <p>Payments are checked by hand every day at about ${h(clock(r.checkTime))}. You will be confirmed within ${h(r.confirmHours)} hours.</p>`);
  $('[data-copy]')?.addEventListener('click', async e => { try { await navigator.clipboard.writeText(e.target.dataset.copy); toast('UPI ID copied'); } catch { toast('Press and hold the UPI ID to copy it.'); } });
  let shot = ''; const f = $('#pf'); wireDrops(f, 'pay', (_, t) => { shot = t; $('.err', f).textContent = ''; }); f.onsubmit = async e => {
    e.preventDefault(); const b = $('button', f), er = $('.err', f); b.disabled = true; er.textContent = '';
    try { if (!/^\d{12}$/.test(f.utr.value.replace(/\s/g, ''))) throw new Error('The UPI transaction ID (UTR) must be 12 digits.'); await Promise.all(PEND); if (!shot) throw new Error('Add the payment screenshot.'); drawPay(await api('submitPayment', { regId: r.regId, key: r.key, utr: f.utr.value, shot })); scrollTo(0, 0); } catch (x) { er.textContent = x.message; b.disabled = false; }
  };
}

/* online payment: Razorpay's own window takes the money, our server then asks Razorpay if it is true */
function drawOnline(r, head, wrap) {
  const id = { regId: r.regId, key: r.key };
  wrap(`${stepper(1)}<h1>Pay ${rs(r.amount)}</h1>${head}<p>${r.status === 'rejected' ? `<b>${h(r.note)}</b>` : `Your seat in <b>${h(r.event)}</b> is held until <b>${h(stamp(r.holdUntil))}</b>.`}</p><div class="card"><h3>Pay by UPI, card or net banking</h3><p>The payment window of Razorpay opens. Your place is confirmed as soon as the payment is complete, and the QR pass comes by email.</p><p class="err" role="alert"></p><div class="row"><button class="btn gold" id="pay">Pay ${rs(r.amount)}</button><button class="btn light" id="chk">I have already paid</button></div></div><p class="hint">We never see your card number, UPI PIN or password.</p>`);
  const er = $('.err'), pay = $('#pay'), chk = $('#chk'), say = t => { er.textContent = t; }, go = x => { drawPay(x); scrollTo(0, 0); };
  const waitFor = async () => { for (let i = 0; i < 6 && pay.isConnected; i++) { await wait(DEMO ? 300 : 9000); try { const x = await api('payCheck', id); if (x.status !== r.status) return go(x); } catch { /* try again */ } } if (pay.isConnected) pay.disabled = false; };
  const done = async q => { pay.disabled = chk.disabled = true; say('Checking your payment. Do not close this page.'); try { go(await api('payDone', { ...id, paymentId: q.razorpay_payment_id, signature: q.razorpay_signature })); } catch (x) { say(x.code === 'WAIT' || x.code === 'NET' ? 'Your payment is being checked. Do not pay again. We also check by ourselves every few minutes.' : x.message); chk.disabled = false; waitFor(); } };
  chk.onclick = () => busy(chk, async () => { say(''); const x = await api('payCheck', id); if (x.status !== r.status) go(x); else say('No completed payment was found yet. If money left your account, wait five minutes and press this again. Do not pay twice.'); });
  pay.onclick = () => busy(pay, async () => {
    say(''); const o = await api('payOrder', id);
    if (DEMO) { if (await ask('Demo payment window', 'On the live website, Razorpay opens here. No money is used in this demo.', 'Pretend to pay')) await done(G.rz.pay(o.orderId)); return; }
    if (!window.Razorpay) await script('https://checkout.razorpay.com/v1/checkout.js').catch(() => { throw new Error('The payment window could not load. Turn off any ad blocker and try again.'); });
    const w = new Razorpay({ key: o.keyId, order_id: o.orderId, amount: o.amount, currency: 'INR', name: o.name, description: `${o.event}, ${r.regId}`, prefill: o.prefill, theme: { color: S('colorMain') || '#5a1033' }, handler: done, modal: { ondismiss: () => say('The payment window was closed. If you already paid, press "I have already paid".') } });
    w.on('payment.failed', e => say('The payment did not go through: ' + (e.error?.description || 'please try again') + '.')); w.open();
  });
}

function myPassPage() {
  const mine = store.get('mine') || [];
  show(`<section><div class="wrap narrow"><h1>My pass</h1><p>Type the email you registered with. We will send your QR pass and any unfinished registration to it.</p><form id="mf" class="card" novalidate>${F('Email', 'email', '', { type: 'email', attr: 'autocomplete="email"' })}<p class="err" role="alert"></p><button class="btn">Email my pass</button></form>
  ${mine.length ? `<h3>Registrations made on this device</h3>${mine.map(x => `<div class="hit" style="background:var(--c2)"><span><b>${h(x.event)}</b><br>${h(x.regId)}</span><a class="btn light s" href="#pay-${h(x.regId)}-${h(x.key)}">Open</a></div>`).join('')}` : ''}</div></section>`);
  const f = $('#mf'); f.onsubmit = async e => { e.preventDefault(); const b = $('button', f); b.disabled = true; $('.err', f).textContent = ''; try { await api('resend', { email: f.email.value }); f.innerHTML = '<h3>Check your inbox</h3><p>If this email has a registration, the pass will arrive in a minute or two. Check the spam folder too.</p>'; } catch (x) { $('.err', f).textContent = x.message; b.disabled = false; } };
}
async function passPage(token) {
  show('<p class="wait">Opening your pass…</p>'); const p = await api('pass', { token });
  show(`<section class="maroon" style="min-height:70vh"><div class="wrap narrow"><h1 style="text-align:center">${h(p.name || 'Your pass')}</h1><div class="qr">${qrSvg('I2R' + p.token, 'Alphanumeric')}</div><p style="text-align:center;margin:0 auto 26px">Show this at the entry of each event. Do not share it.</p>${p.events.map(e => `<div class="card" style="color:var(--ink)"><h3>${h(e.event)}<span class="tag ${e.verified ? 'g' : e.status === 'confirmed' ? 'y' : ''}">${e.verified ? 'Entered' : e.status === 'confirmed' ? 'Confirmed' : 'Payment being checked'}</span></h3><dl class="facts">${e.ticket ? `<dt>Ticket</dt><dd>${h(e.ticket)}</dd>` : ''}${e.team ? `<dt>Team</dt><dd>${h(e.team)}</dd>` : ''}<dt>Date</dt><dd>${h([day(e.date), clock(e.time)].filter(Boolean).join(', ') || 'To be announced')}</dd>${e.venue ? `<dt>Venue</dt><dd>${h(e.venue)}</dd>` : ''}</dl>${e.whatsapp || e.certId ? `<div class="row" style="margin-top:12px">${e.whatsapp ? `<a class="btn s" href="${h(e.whatsapp)}" target="_blank" rel="noopener">WhatsApp group</a>` : ''}${e.certId ? `<a class="btn s" href="#cert-${h(e.certId)}">Certificate</a>` : ''}</div>` : ''}${e.verified ? `<div data-rate="${h(e.id)}" style="margin-top:16px"><b>How was it?</b><div class="stars">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-n="${n}" aria-label="${n} out of 5"><svg viewBox="0 0 24 24" fill="currentColor" width="36" height="36"><path d="M12 2l3 6.6 7.2.8-5.4 4.9 1.5 7.1L12 17.8l-6.3 3.6 1.5-7.1L1.8 9.4 9 8.6z"/></svg></button>`).join('')}</div><div class="rest" hidden><textarea rows="2" maxlength="600" aria-label="Your comment" placeholder="Anything we should know? (optional)"></textarea><button type="button" class="btn s" style="margin-top:8px">Send</button></div></div>` : ''}</div>`).join('') || '<p>No active registrations.</p>'}</div></section>`);
  $$('[data-rate]').forEach(x => { let n = 0; $('.stars', x).onclick = e => { const b = e.target.closest('button'); if (!b) return; n = +b.dataset.n; $$('.stars button', x).forEach(y => y.classList.toggle('on', +y.dataset.n <= n)); $('.rest', x).hidden = false; }; $('.rest button', x).onclick = e => busy(e.target, async () => { await api('feedback', { token, eventId: x.dataset.rate, stars: n, comment: $('textarea', x).value }); x.innerHTML = '<b>Thank you! Your rating is saved.</b>'; }); });
}
async function certPage(id) {
  show('<p class="wait">Checking the certificate…</p>'); const c = await api('certCheck', { id });
  show(`<section><div class="wrap narrow">${c.valid ? `<span class="tag g">Genuine certificate</span><h1 style="margin-top:14px">${h(c.name)}</h1><p style="font-size:19px">took part in <b>${h(c.event)}</b> at ${h(S('festName'))}.</p><dl class="facts"><dt>Certificate number</dt><dd>${h(c.id)}</dd><dt>Issued on</dt><dd>${h(day(c.date))}</dd></dl>` : `<span class="tag r">Not found</span><h1 style="margin-top:14px">We did not issue this certificate</h1><p>The number ${h(id)} is not in our records. Check the number, or write to ${h(S('contactEmail'))}.</p>`}</div></section>`);
}
function policyPage() { show(`<section><div class="wrap narrow"><h1>Refunds and privacy</h1><h3>Refunds</h3><p class="prose" ${E('s:refundPolicy')}>${h(S('refundPolicy'))}</p><h3>Your details</h3><p class="prose" ${E('s:privacy')}>${h(S('privacy'))}</p><h3>Stay safe from scams</h3><p>We never ask for your UPI PIN, OTP or password. Pay only through the QR code on this website, and check that the name is ${h(S('upiName'))}.</p></div></section>`); }
