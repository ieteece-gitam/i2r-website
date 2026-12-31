/* Sample data for the demo only. */
function seedDemo() {
  BACK.setup();
  const call = (action, data, token) => { const r = JSON.parse(BACK.doPost({ postData: { contents: JSON.stringify({ action, data, token }) } }).getContent()); if (!r.ok) throw new Error(action + ': ' + r.error); return r.data; };
  const login = email => { call('loginStart', { email }); return call('loginVerify', { email, code: G.mails.at(-1).subject.slice(0, 6) }); };
  window.demoLogin = async email => { const r = login(email); store.set('token', r.token); ME = r.me; if (location.hash === '#staff') route(); else location.hash = '#staff'; };
  const A = login('iete.ece@gitam.in').token, evs = call('adminData', {}, A).events;
  const d1 = '2027-02-26', d2 = '2027-02-27';
  const sample = { 'tech-expo': { fee: 100, feePer: 'person', date: d1, time: '10:00', venue: 'ICT Block', seats: 80, questions: [{ label: 'Project title', type: 'text', required: true }, { label: 'Area', type: 'choice', options: ['AI', 'Robotics', 'IoT', 'Other'], required: true }] }, 'robo-race': { fee: 300, date: d2, time: '09:30', venue: 'Open Air Theatre', seats: 30, rules: 'Maximum robot size is 30 x 30 x 30 cm.\nEach team gets two runs. The better time counts.\nThe judges\' decision is final.' }, workshops: { fee: 150, date: d1, time: '14:00', venue: 'Lab 204', seats: 8 }, paper: { fee: 200, date: d2, time: '11:00', venue: 'Seminar Hall' }, 'art-expo': { fee: 0, date: d1, time: '10:00', venue: 'Main Foyer' }, 'in-spotlight': {} };
  evs.forEach(e => { const x = sample[e.id]; call('saveEvent', { event: { ...e, questions: [], status: Object.keys(x).length ? 'open' : 'soon', ...x } }, A); });
  call('saveSettings', { settings: { startDate: d1, endDate: d2, upiId: 'sample@demo', siteUrl: 'https://your-website-link/', notice: '', schedule: [{ date: d1, time: '09:00', title: 'Inauguration', venue: 'Auditorium' }, { date: d2, time: '16:00', title: 'Prize giving', venue: 'Auditorium' }] } }, A);
  call('saveStaff', { email: 'lead@sample.in', name: 'Sample Lead', role: 'lead', events: ['robo-race', 'tech-expo'] }, A);
  const P = (n, c = 'GITAM') => ({ name: n, email: n.toLowerCase().replace(/\W+/g, '.') + '@sample.in', phone: '9' + String(800000000 + Math.floor(Math.random() * 99999999)), college: c, roll: '' });
  let u = 0; const reg = (eventId, members, teamName, answers) => { const r = call('register', { eventId, members, teamName, answers, agree: true, reqId: 'demo' + ++u }); if (r.amount) call('submitPayment', { regId: r.regId, key: r.key, utr: '70451182' + String(3300 + u * 7) }); return r; };
  const a = reg('robo-race', [P('Asha Rao'), P('Kiran Dev'), P('Meena Iyer')], 'Team Volt'), b = reg('tech-expo', [P('Asha Rao'), P('Ravi Teja', 'Sample College')], 'Ohm Squad', { 'Project title': 'Smart irrigation', Area: 'IoT' });
  call('confirmPayments', { regIds: [a.regId, b.regId] }, A);
  reg('art-expo', [P('Nila Das', 'Sample College')]);
  reg('robo-race', [P('Farhan Ali', 'Sample College'), P('Joel Mathew', 'Sample College')], 'Track Kings'); reg('workshops', [P('Divya Nair')]); reg('paper', [P('Suresh Babu', 'Sample College')]);
  call('verifyEntry', { entryId: a.regId + '-1', method: 'scan' }, A);
  BACK.tick(); G.mails.length = 0;
  const d = $('#demo'); d.hidden = false; d.innerHTML = '<span>Demo. Dates, fees and people are samples. Nothing is saved or sent.</span><button data-d="admin">Try as admin</button><button data-d="lead">Try as lead</button><button data-d="mail">See sent emails</button>';
  d.onclick = e => { const k = e.target.dataset.d; if (k === 'admin') demoLogin('iete.ece@gitam.in'); if (k === 'lead') demoLogin('lead@sample.in'); if (k === 'mail') mailbox(); };
  const mailbox = async () => { const l = G.mails.filter(m => !/login code/.test(m.subject)).slice(-30).reverse(); const s = await dialog(`<h3>Emails the website sent</h3>${l.map((m, i) => `<div class="hit"><span><b>${h(m.subject)}</b><br>${h(m.to)}</span><button class="btn light s" type="button" data-m="${i}">Open</button></div>`).join('') || '<p>None yet. Register for an event or confirm a payment, then look here.</p>'}<div id="mv"></div><div class="row"><button type="button" class="btn light" data-close>Close</button></div>`); return s; };
  $('#dlg').addEventListener('click', e => { const i = e.target.dataset.m; if (i === undefined) return; const m = G.mails.filter(m => !/login code/.test(m.subject)).slice(-30).reverse()[i]; let t = m.htmlBody; for (const k in m.inlineImages || {}) t = t.replace('cid:' + k, 'data:image/gif;base64,' + G.Utilities.base64Encode(m.inlineImages[k].getBytes())); $('#mv').innerHTML = t + (m.attachments ? `<p><b>Attached:</b> ${m.attachments.map(x => h(x.getName())).join(', ')}</p>` : ''); $('#mv').scrollIntoView({ behavior: 'smooth' }); });
}
