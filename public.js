/* Pages that students see. */
const S = k => SITE.settings[k];
const feeText = e => e.fee === '' ? 'To be announced' : Number(e.fee) === 0 ? 'Free' : rs(e.fee) + (e.mode === 'solo' ? '' : e.feePer === 'person' ? ' per person' : ' per entry');
const teamText = e => e.mode === 'solo' ? 'Solo' : (e.mode === 'both' ? 'Solo or team, up to ' + e.maxTeam : 'Team of ' + (e.minTeam === e.maxTeam ? e.minTeam : e.minTeam + ' to ' + e.maxTeam));
const canJoin = e => S('registrationOpen') === 'yes' && e.status === 'open' && e.left !== 0 && (Number(e.fee) === 0 || SITE.canPay);
const joinText = e => e.status === 'soon' ? 'Opening soon' : e.left === 0 ? 'Seats full' : !canJoin(e) ? 'Closed' : 'Open';
const events = () => SITE.events.slice().sort((a, b) => a.order - b.order);
const span = () => { const a = S('startDate'), b = S('endDate'); if (!a) return 'Dates will be announced soon'; if (!b || a === b) return day(a); return a.slice(0, 7) === b.slice(0, 7) ? `${+a.slice(8)} to ${day(b)}` : `${day(a)} to ${day(b)}`; };
const evFacts = e => `<dl class="facts"><dt>Date</dt><dd>${h([day(e.date), clock(e.time)].filter(Boolean).join(', ') || 'To be announced')}</dd><dt>Fee</dt><dd>${h(feeText(e))}</dd><dt>Entry</dt><dd>${h(teamText(e))}</dd></dl>`;
let filter = 'all';

function footer() {
  $('#foot').innerHTML = `<div class="wrap"><div class="lg"><img src="img/gitam.png" alt="GITAM"><img src="img/iete.png" alt="IETE"></div>
  <div><a href="mailto:${h(S('contactEmail'))}">${h(S('contactEmail'))}</a><br><span>IETE Student Chapter, GITAM Visakhapatnam</span></div>
  <nav>${S('instagram') ? `<a href="${h(S('instagram'))}" target="_blank" rel="noopener">Instagram</a>` : ''}${S('facebook') ? `<a href="${h(S('facebook'))}" target="_blank" rel="noopener">Facebook</a>` : ''}<a href="#policies">Refunds and privacy</a><a href="#staff">Staff login</a></nav></div>`;
}
function evCard(e) {
  const j = joinText(e), few = canJoin(e) && e.left !== null && e.left <= 10;
  return `<a class="ev" href="#event-${h(e.id)}"><div class="ph">${pic(e.poster, e.name)}</div><div class="in"><div class="row" style="justify-content:space-between;flex-wrap:nowrap"><h3>${h(e.name)}</h3><span class="tag ${j === 'Open' ? 'g' : j === 'Seats full' || j === 'Closed' ? 'r' : ''}">${few ? e.left + ' left' : j}</span></div><p>${h(e.short)}</p>${evFacts(e)}</div></a>`;
}
const FILT = { all: ['All', () => true], solo: ['Solo', e => e.mode !== 'team'], team: ['Team', e => e.mode !== 'solo'], free: ['Free', e => e.fee !== '' && Number(e.fee) === 0] };
const evGrid = () => events().filter(FILT[filter][1]).map(evCard).join('') || '<p>No events here yet.</p>';
function homePage() {
  const sched = {}; [...events().filter(e => e.date).map(e => ({ date: e.date, time: e.time, title: e.name, venue: e.venue, id: e.id })), ...J(S('schedule'))].forEach(x => (sched[x.date] ||= []).push(x));
  const tiers = {}; SITE.sponsors.slice().sort((a, b) => a.order - b.order).forEach(s => (tiers[s.tier] ||= []).push(s));
  const order = ['Title Sponsor', 'Co-Sponsor', 'Associate Sponsor', 'Event Sponsor', 'Partner', 'Past supporter'], names = Object.keys(tiers).sort((a, b) => (order.indexOf(a) + 1 || 5.5) - (order.indexOf(b) + 1 || 5.5));
  const current = names.filter(n => n !== 'Past supporter').length, gal = J(S('gallery')), faq = J(S('faq')), con = J(S('contacts'));
  show(`${S('notice') ? `<div class="notice">${h(S('notice'))}</div>` : ''}
  <section class="hero" id="home"><div class="wrap"><div><h1>${h(S('festName'))}</h1><img class="logo" src="img/logo.png" alt="${h(S('festName'))}, ${h(S('tagline'))}"><p>${h(S('intro'))}</p><div class="when">${h(span())}<span>${h(S('venue'))}</span></div><div class="count" id="count" hidden></div>
  <div class="row"><a class="btn gold" href="#events">See events and register</a>${S('brochure') ? '<button class="btn light" data-get="brochure">Download brochure</button>' : ''}</div></div></div></section>
  <section><div class="wrap two"><div><h2>Build, compete and learn</h2><p>${h(S('about'))}</p></div><img src="img/hero.jpg" alt="iSquareR team and guests in the GITAM auditorium" loading="lazy"></div><div class="wrap"><div class="stats">${J(S('stats')).map(x => `<div><b>${h(x.value)}</b>${h(x.label)}</div>`).join('')}</div></div></section>
  <section class="cream" id="events"><div class="wrap"><h2>Events</h2><div class="chips">${Object.entries(FILT).map(([k, v]) => `<button data-f="${k}" aria-pressed="${k === filter}">${v[0]}</button>`).join('')}</div><div class="evs" id="grid">${evGrid()}</div></div></section>
  <section id="schedule"><div class="wrap"><h2>Schedule</h2>${Object.keys(sched).sort().map(d => `<div class="day"><h3>${h(day(d))}</h3>${sched[d].sort((a, b) => (a.time || '99').localeCompare(b.time || '99')).map(x => `<div class="slot"><span>${h(clock(x.time) || 'Time soon')}</span><div><b>${x.id ? `<a href="#event-${h(x.id)}">${h(x.title)}</a>` : h(x.title)}</b>${x.venue ? `<br>${h(x.venue)}` : ''}</div></div>`).join('')}</div>`).join('') || '<p>The schedule will appear here once dates are fixed.</p>'}</div></section>
  ${gal.length ? `<section class="maroon"><div class="wrap"><h2>From iSquareR 2K24</h2><div class="gal" tabindex="0" aria-label="Photos">${gal.map(g => `<figure>${pic(g.image, g.caption)}<figcaption>${h(g.caption)}</figcaption></figure>`).join('')}</div></div></section>` : ''}
  <section class="cream" id="sponsors"><div class="wrap"><h2>${current ? 'Our sponsors' : 'Brands that have backed iSquareR'}</h2>${names.map(n => `<div class="tier ${/^(Title|Co)/.test(n) ? 'main' : ''}">${current || n !== 'Past supporter' ? `<h3>${h(n)}</h3>` : ''}<div class="logos">${tiers[n].map(s => { const i = s.logo ? pic(s.logo, s.name) : h(s.name); return s.link ? `<a href="${h(s.link)}" target="_blank" rel="noopener" title="${h(s.name)}">${i}</a>` : `<div title="${h(s.name)}">${i}</div>`; }).join('')}</div></div>`).join('')}
  <h3>Want to sponsor iSquareR 2K27?</h3><p>Write to <a href="mailto:${h(S('contactEmail'))}">${h(S('contactEmail'))}</a> and our team will call you back.</p>${S('sponsorBrochure') ? '<button class="btn" data-get="sponsorBrochure">Download sponsorship brochure</button>' : ''}</div></section>
  ${faq.length ? `<section id="faq"><div class="wrap narrow"><h2>Common questions</h2>${faq.map(x => `<details><summary>${h(x.q)}</summary><p>${h(x.a)}</p></details>`).join('')}</div></section>` : ''}
  <section class="maroon" id="contact"><div class="wrap"><h2>Contact us</h2><p>${h(S('venue'))}<br><a href="mailto:${h(S('contactEmail'))}">${h(S('contactEmail'))}</a></p>${con.length ? `<div class="stats" style="margin:0">${con.map(c => `<div><h3 style="margin:0">${h(c.name)}</h3>${h(c.role)}<br><a href="tel:${h(c.phone)}">${h(c.phone)}</a></div>`).join('')}</div>` : ''}</div></section>`);
  if (S('startDate')) {
    const t = new Date(S('startDate') + 'T09:00:00+05:30').getTime(), draw = () => { const el = $('#count'); if (!el) return clearInterval(iv); const s = Math.floor((t - Date.now()) / 1000); el.hidden = s < 0; el.innerHTML = [[Math.floor(s / 86400), 'days'], [Math.floor(s / 3600) % 24, 'hours'], [Math.floor(s / 60) % 60, 'minutes']].map(x => `<div><b>${x[0]}</b>${x[1]}</div>`).join(''); }, iv = setInterval(draw, 15000); draw();
  }
}
app.addEventListener('click', async e => {
  const f = e.target.closest('[data-f]'), g = e.target.closest('[data-get]');
  if (f) { filter = f.dataset.f; $$('[data-f]').forEach(b => b.setAttribute('aria-pressed', b === f)); $('#grid').innerHTML = evGrid(); loadPics($('#grid')); }
  if (g) busy(g, async () => { if (DEMO) return toast('The brochure downloads on the live website, not in this demo.'); toast('Getting the brochure…'); await download(g.dataset.get === 'brochure' ? 'iSquareR-2K27-brochure.pdf' : 'iSquareR-2K27-sponsorship.pdf', await fileData(S(g.dataset.get))); });
});

const evBy = id => { const e = SITE.events.find(x => x.id === id); if (!e) throw new Error('This event was not found.'); return e; };
function eventPage(id) {
  const e = evBy(id), j = joinText(e);
  show(`<section><div class="wrap"><p><a href="#events">All events</a></p><div class="evhead">${pic(e.poster, e.name + ' poster', 'poster') || '<div></div>'}<div><h1>${h(e.name)}</h1><p style="font-size:19px">${h(e.short)}</p>
  <div class="card"><dl class="facts"><dt>Date</dt><dd>${h(day(e.date) || 'To be announced')}</dd>${e.time ? `<dt>Time</dt><dd>${h(clock(e.time))}</dd>` : ''}<dt>Venue</dt><dd>${h(e.venue || 'To be announced')}</dd><dt>Fee</dt><dd>${h(feeText(e))}</dd><dt>Entry</dt><dd>${h(teamText(e))}</dd>${e.left !== null ? `<dt>Seats left</dt><dd>${e.left}</dd>` : ''}</dl></div>
  ${canJoin(e) ? `<a class="btn" href="#register-${h(e.id)}">Register for ${h(e.name)}</a>` : `<button class="btn" disabled>${j}</button>`}
  ${e.description ? `<h3 style="margin-top:32px">About this event</h3><p class="prose">${h(e.description)}</p>` : ''}${e.rules ? `<h3>Rules</h3><p class="prose">${h(e.rules)}</p>` : ''}</div></div></div></section>`);
}

function registerPage(id) {
  const e = evBy(id); if (!canJoin(e)) return eventPage(id);
  const max = Number(e.maxTeam) || 1, min = e.mode === 'team' ? Number(e.minTeam) : 1, qs = J(e.questions), key = 'draft_' + id;
  let D = store.get(key) || { members: [], answers: {} }; D.reqId ||= newId(); while (D.members.length < min) D.members.push({}); D.members.length = Math.min(D.members.length, max);
  const draw = () => {
    const team = D.members.length > 1;
    show(`<section><div class="wrap narrow"><p><a href="#event-${h(id)}">Back to ${h(e.name)}</a></p><h1>Register for ${h(e.name)}</h1><form id="rf" novalidate>
    ${team ? `<div class="card">${F('Team name', 'teamName', D.teamName, { attr: 'maxlength="60"' })}</div>` : ''}
    ${D.members.map((m, i) => `<div class="card"><h3>${team || max > 1 ? (i ? 'Member ' + (i + 1) : 'You (team leader)') : 'Your details'}${i >= min ? `<button type="button" class="btn light s" data-rm="${i}">Remove</button>` : ''}</h3>
      ${F('Full name', `m${i}_name`, m.name, { hint: 'Exactly as it should be printed on the certificate', attr: `maxlength="80" autocomplete="${i ? 'off' : 'name'}"` })}<div class="g2">${F('Email', `m${i}_email`, m.email, { type: 'email', hint: 'The QR pass comes here', attr: `autocomplete="${i ? 'off' : 'email'}"` })}${F('Mobile number' + (i ? ' (optional)' : ''), `m${i}_phone`, m.phone, { type: 'tel', hint: '10 digits', attr: `inputmode="numeric" autocomplete="${i ? 'off' : 'tel-national'}"` })}
      ${F('College', `m${i}_college`, m.college || (i ? D.members[0].college : ''), { attr: 'maxlength="120"' })}${F('Roll number', `m${i}_roll`, m.roll, { attr: 'maxlength="40"' })}</div></div>`).join('')}
    ${D.members.length < max ? `<button type="button" class="btn light" data-add>Add a team member</button>` : ''}
    ${qs.length ? `<div class="card" style="margin-top:16px">${qs.map((q, i) => F(q.label + (q.required ? '' : ' (optional)'), 'q' + i, D.answers[q.label], q.type === 'choice' ? { opts: [['', 'Choose'], ...q.options] } : q.type === 'long' ? { area: 4 } : q.type === 'link' ? { type: 'url', hint: 'Must start with https://' } : {})).join('')}</div>` : ''}
    <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
    <div class="total"><span>${Number(e.fee) ? 'Total to pay' : 'Registration'}</span><b>${Number(e.fee) ? rs(e.fee * (e.feePer === 'person' ? D.members.length : 1)) : 'Free'}</b></div>
    <label class="ck"><input type="checkbox" name="agree"><span>The names are correct, and I agree to the event rules and the <a href="#policies" target="_blank" rel="noopener">refund and privacy rules</a>.</span></label>
    <p class="err" role="alert"></p><button class="btn">${Number(e.fee) ? 'Continue to payment' : 'Register'}</button></form></div></section>`);
    const f = $('#rf'), read = () => { const v = vals(f); D.teamName = v.teamName ?? D.teamName; D.members = D.members.map((_, i) => Object.fromEntries(['name', 'email', 'phone', 'college', 'roll'].map(k => [k, v[`m${i}_${k}`]]))); qs.forEach((q, i) => D.answers[q.label] = v['q' + i]); return v; };
    f.oninput = () => { read(); store.set(key, D); };
    f.onclick = x => { const r = x.target.dataset.rm; if ('add' in x.target.dataset) { read(); D.members.push({ college: D.members[0].college }); draw(); } else if (r) { read(); D.members.splice(r, 1); draw(); } };
    f.onsubmit = async x => {
      x.preventDefault(); const v = read(), b = $('button.btn:not([type])', f), er = $('.err', f); b.disabled = true; er.textContent = '';
      try {
        const r = await api('register', { eventId: id, reqId: D.reqId, teamName: D.teamName, members: D.members, answers: D.answers, agree: v.agree, website: v.website });
        store.set(key, null); remember(r); reload().catch(() => {}); location.hash = `#pay-${r.regId}-${r.key}`;
      } catch (z) { er.textContent = z.message; b.disabled = false; er.scrollIntoView({ block: 'center' }); }
    };
  };
  draw();
}
function remember(r) { const l = (store.get('mine') || []).filter(x => x.regId !== r.regId); l.unshift({ regId: r.regId, key: r.key, event: r.event }); store.set('mine', l.slice(0, 12)); }

async function payPage(regId, key) {
  if (!$('#payp')) show('<p class="wait">Opening your registration…</p>');
  const r = await api('payInfo', { regId, key }); remember(r); drawPay(r);
}
function drawPay(r) {
  const head = `<p>Registration <b>${h(r.regId)}</b>${r.teamName ? `, team <b>${h(r.teamName)}</b>` : ''}</p>`, wrap = x => show(`<section id="payp"><div class="wrap narrow">${x}</div></section>`);
  if (r.status === 'confirmed') return wrap(`<h1>You are in!</h1>${head}<p>Your place in <b>${h(r.event)}</b> is confirmed. The QR pass has been emailed to ${r.people > 1 ? 'every team member' : 'you'}. If you cannot find it, check the spam folder.</p><div class="row">${r.whatsapp ? `<a class="btn" href="${h(r.whatsapp)}" target="_blank" rel="noopener">Join the WhatsApp group</a>` : ''}<a class="btn light" href="#mypass">Send my pass again</a><a class="btn light" href="#events">More events</a></div>`);
  if (r.status === 'submitted') return wrap(`<h1>Payment details received</h1>${head}<div class="card"><p>Our team checks payments by hand every day at about <b>${h(clock(r.checkTime))}</b>. Your registration for <b>${h(r.event)}</b> will be confirmed within <b>${h(r.confirmHours)} hours</b>, and your pass will come by email.</p><dl class="facts"><dt>Amount</dt><dd>${rs(r.amount)}</dd><dt>UTR</dt><dd>${h(r.utr)}</dd></dl></div><p>You do not need to pay again.</p><div class="row"><button class="btn" onclick="route()">Check status</button><a class="btn light" href="#events">More events</a></div>`);
  if (r.status !== 'unpaid' && r.status !== 'rejected') return wrap(`<h1>This registration is closed</h1>${head}<p>Status: ${h(r.status)}. If this looks wrong, write to ${h(S('contactEmail'))} with your registration number.</p><a class="btn" href="#events">See events</a>`);
  const again = r.status === 'rejected', link = r.upi.id ? `upi://pay?pa=${encodeURIComponent(r.upi.id)}&pn=${encodeURIComponent(r.upi.name)}&am=${r.amount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(r.regId)}` : '';
  wrap(`<h1>${again ? 'Correct your payment details' : `Pay ${rs(r.amount)} by UPI`}</h1>${head}${again ? `<p class="err"><b>We could not match your payment:</b> ${h(r.note)} Do not pay again if the money already left your account.</p>` : `<p>Your seat in <b>${h(r.event)}</b> is held until <b>${h(stamp(r.holdUntil))}</b>.</p>`}
  <div class="card"><h3>1. Pay exactly ${rs(r.amount)}</h3><div class="qr">${r.upi.qr ? pic(r.upi.qr, 'UPI QR code') : qrSvg(link)}</div><p style="text-align:center;margin:auto">Paying to <b>${h(r.upi.name)}</b>${r.upi.id ? `<br>${h(r.upi.id)} <button class="btn light s" type="button" data-copy="${h(r.upi.id)}">Copy</button>` : ''}</p>
  <p class="hint" style="margin-top:14px">${DEMO ? 'Demo: this is a sample QR code. Do not pay.' : `Check that your UPI app shows this name before you pay.${r.upi.qr ? ` Type the amount ${rs(r.amount)} yourself.` : ''} On a phone, take a screenshot of the QR and open it in your UPI app.`}</p>${link && !r.upi.qr && !DEMO && /Android|iPhone/i.test(navigator.userAgent) ? `<a class="btn light" href="${h(link)}">Open my UPI app</a>` : ''}</div>
  <form id="pf" class="card" novalidate><h3>2. Tell us the transaction ID</h3>${F('UPI transaction ID (UTR)', 'utr', r.utr, { hint: '12 digits. Open the payment in your UPI app to find it. It may be called UTR, UPI Ref No. or Bank reference.', attr: 'inputmode="numeric" maxlength="16" autocomplete="off"' })}<label class="f">Payment screenshot (optional)<small>Helps us if the number has a typing mistake</small><input type="file" name="shot" accept="image/*"></label><p class="err" role="alert"></p><button class="btn">Send payment details</button></form>
  <p>Payments are checked by hand every day at about ${h(clock(r.checkTime))}. You will be confirmed within ${h(r.confirmHours)} hours.</p>`);
  $('[data-copy]')?.addEventListener('click', async e => { try { await navigator.clipboard.writeText(e.target.dataset.copy); toast('UPI ID copied'); } catch { toast('Press and hold the UPI ID to copy it.'); } });
  const f = $('#pf'); f.onsubmit = async e => {
    e.preventDefault(); const b = $('button', f), er = $('.err', f); b.disabled = true; er.textContent = '';
    try { const s = f.shot.files[0]; drawPay(await api('submitPayment', { regId: r.regId, key: r.key, utr: f.utr.value, shot: s ? await shrink(s, 1400) : '' })); scrollTo(0, 0); } catch (x) { er.textContent = x.message; b.disabled = false; }
  };
}

function myPassPage() {
  const mine = store.get('mine') || [];
  show(`<section><div class="wrap narrow"><h1>My pass</h1><p>Type the email you registered with. We will send your QR pass and any unfinished registration to it.</p><form id="mf" class="card" novalidate>${F('Email', 'email', '', { type: 'email', attr: 'autocomplete="email"' })}<p class="err" role="alert"></p><button class="btn">Email my pass</button></form>
  ${mine.length ? `<h3>Registrations made on this device</h3>${mine.map(x => `<div class="hit" style="background:var(--c2)"><span><b>${h(x.event)}</b><br>${h(x.regId)}</span><a class="btn light s" href="#pay-${h(x.regId)}-${h(x.key)}">Open</a></div>`).join('')}` : ''}</div></section>`);
  const f = $('#mf'); f.onsubmit = async e => { e.preventDefault(); const b = $('button', f); b.disabled = true; $('.err', f).textContent = ''; try { await api('resend', { email: f.email.value }); f.innerHTML = '<h3>Check your inbox</h3><p>If this email has a registration, the pass will arrive in a minute or two. Check the spam folder too.</p>'; } catch (x) { $('.err', f).textContent = x.message; b.disabled = false; } };
}
async function passPage(token) {
  show('<p class="wait">Opening your pass…</p>'); const p = await api('pass', { token });
  show(`<section class="maroon" style="min-height:70vh"><div class="wrap narrow"><h1 style="text-align:center">${h(p.name || 'Your pass')}</h1><div class="qr">${qrSvg('I2R' + p.token, 'Alphanumeric')}</div><p style="text-align:center;margin:0 auto 26px">Show this at the entry of each event. Do not share it.</p>${p.events.map(e => `<div class="card" style="color:var(--ink)"><h3>${h(e.event)}<span class="tag ${e.verified ? 'g' : e.status === 'confirmed' ? 'y' : ''}">${e.verified ? 'Entered' : e.status === 'confirmed' ? 'Confirmed' : 'Payment being checked'}</span></h3><dl class="facts">${e.ticket ? `<dt>Ticket</dt><dd>${h(e.ticket)}</dd>` : ''}${e.team ? `<dt>Team</dt><dd>${h(e.team)}</dd>` : ''}<dt>Date</dt><dd>${h([day(e.date), clock(e.time)].filter(Boolean).join(', ') || 'To be announced')}</dd>${e.venue ? `<dt>Venue</dt><dd>${h(e.venue)}</dd>` : ''}</dl>${e.whatsapp || e.certId ? `<div class="row" style="margin-top:12px">${e.whatsapp ? `<a class="btn s" href="${h(e.whatsapp)}" target="_blank" rel="noopener">WhatsApp group</a>` : ''}${e.certId ? `<a class="btn s" href="#cert-${h(e.certId)}">Certificate</a>` : ''}</div>` : ''}</div>`).join('') || '<p>No active registrations.</p>'}</div></section>`);
}
async function certPage(id) {
  show('<p class="wait">Checking the certificate…</p>'); const c = await api('certCheck', { id });
  show(`<section><div class="wrap narrow">${c.valid ? `<span class="tag g">Genuine certificate</span><h1 style="margin-top:14px">${h(c.name)}</h1><p style="font-size:19px">took part in <b>${h(c.event)}</b> at ${h(S('festName'))}.</p><dl class="facts"><dt>Certificate number</dt><dd>${h(c.id)}</dd><dt>Issued on</dt><dd>${h(day(c.date))}</dd></dl>` : `<span class="tag r">Not found</span><h1 style="margin-top:14px">We did not issue this certificate</h1><p>The number ${h(id)} is not in our records. Check the number, or write to ${h(S('contactEmail'))}.</p>`}</div></section>`);
}
function policyPage() { show(`<section><div class="wrap narrow"><h1>Refunds and privacy</h1><h3>Refunds</h3><p class="prose">${h(S('refundPolicy'))}</p><h3>Your details</h3><p class="prose">${h(S('privacy'))}</p><h3>Stay safe from scams</h3><p>We never ask for your UPI PIN, OTP or password. Pay only through the QR code on this website, and check that the name is ${h(S('upiName'))}.</p></div></section>`); }
