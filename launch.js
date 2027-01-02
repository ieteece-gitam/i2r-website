/* The launch: one big button for the chief guest. Practice changes nothing. The real one opens the website for everyone. */
const launchCard = () => `<div class="card"><h3>Launch with your HOD</h3><p>A full-screen page with one big button for the projector. When it is pressed, the bulb lights up and the website opens for everyone. Practise as many times as you like first.</p><button class="btn gold" id="lch">Prepare the launch</button></div>`;
async function launchSetup() {
  const s = A.settings, open = s.siteOpen === 'yes', l = store.get('launch') || {}, regs = s.registrationOpen === 'yes';
  const row = (ok, t) => `<div class="hit" style="background:var(--c2)"><span>${t}</span><span class="tag ${ok ? 'g' : 'r'}">${ok ? 'Ready' : 'Check'}</span></div>`;
  const o = await dialog(`<h3>Launch with your HOD</h3>${row(!open, open ? 'The website is already open. Close it in Website text before the real launch.' : 'The website is closed and waiting.')}${row(A.fast.on && !A.fast.error, A.fast.on && !A.fast.error ? 'The fast copy for crowds is working.' : 'The fast copy has a problem. See Overview.')}${s.upiName || s.upiId ? `<div class="hit" style="background:var(--c2)"><span>Payments will go to <b>${h(s.upiName || s.upiId)}</b></span></div>` : row(false, 'No UPI is saved yet.')}
    ${F('Name of the person who launches', 'who', l.who || '', { attr: 'maxlength="60"' })}${F('Position', 'post', l.post || '', { attr: 'maxlength="80"', hint: 'For example: Head of the Department, EECE' })}
    <label class="ck"><input type="checkbox" name="snd" ${l.snd === false ? '' : 'checked'}> Play sound</label>${regs ? '' : '<label class="ck"><input type="checkbox" name="reg" checked> Open registration at the same moment</label>'}
    <p class="err" role="alert"></p><div class="row"><button class="btn light" value="practice">Practice</button><button class="btn gold" value="real" ${open ? 'disabled' : ''}>Real launch</button><button type="button" class="btn light" data-close>Cancel</button></div>`, (f, b) => {
    const v = vals(f); store.set('launch', { who: v.who, post: v.post, snd: v.snd }); root.requestFullscreen?.().catch(() => {});
    return { ...v, real: b?.value === 'real' };
  });
  if (o) launchStage(o);
}
function launchStage(o) {
  const st = document.createElement('div'); st.id = 'stage'; st.style.setProperty('--p', .02); root.classList.add('showing');
  const by = o.who ? `<p class="by"><b>${h(o.who)}</b>${o.post ? `<br>${h(o.post)}` : ''}</p>` : '', bulb = $('.bulb img')?.src || 'img/bulb.webp', logo = $('#top .brand img').src;
  st.innerHTML = `<div class="bulb"><img src="${h(bulb)}" alt=""><i class="halo"></i></div><canvas></canvas><div class="in"><img class="logo" src="${h(logo)}" alt="${h(S('festName'))}"><div class="say"></div></div><div class="num" aria-live="assertive"></div><i class="flash"></i><button class="quit">${o.real ? 'Not now' : 'End practice'}</button>`;
  const back = ['#top', '#app', '#foot', '#demo', '#prev'].map(q => $(q)); back.forEach(x => { x.inert = true; });   // no key press can reach the page behind
  document.body.append(st); document.body.style.overflow = 'hidden';
  const say = $('.say', st), num = $('.num', st), p = v => st.style.setProperty('--p', v); let snd = null, over = false;
  const end = () => { over = true; st.remove(); back.forEach(x => { x.inert = false; }); document.body.style.overflow = ''; snd?.close?.().catch(() => {}); };
  $('.quit', st).onclick = () => { end(); root.classList.remove('showing'); document.exitFullscreen?.().catch(() => {}); };
  const tone = (f, len, vol, type = 'sine', to) => { if (!snd) return; const t = snd.currentTime, a = snd.createOscillator(), g = snd.createGain(); a.type = type; a.frequency.setValueAtTime(f, t); if (to) a.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .03); g.gain.exponentialRampToValueAtTime(.0001, t + len); a.connect(g).connect(snd.destination); a.start(); a.stop(t + len + .05); };
  // Resolves to null when the server has really opened the website, or to the error.
  const open = async () => { if (!o.real) return null; try { await api('saveSettings', { settings: { siteOpen: 'yes', ...(o.reg ? { registrationOpen: 'yes' } : {}) } }); return null; } catch (e) { return e; } };
  const ready = err => {
    p(.02); num.textContent = ''; st.className = ''; $('.quit', st).hidden = false;
    say.innerHTML = `${err ? `<p class="by"><b>Not open yet.</b><br>${h(err.message)} Press again.</p>` : by}<button class="fire"><span>Launch</span></button>`; const b = $('.fire', say); b.focus({ preventScroll: true }); b.onclick = go;
  };
  async function go() {
    if (o.snd && !snd) try { snd = new AudioContext(); } catch { /* no sound here */ }
    say.innerHTML = ''; $('.quit', st).hidden = true; st.className = 's-count'; const job = open(); let fin = false; job.then(() => { fin = true; });
    tone(55, 5.2, .12, 'sawtooth', 220);
    for (let n = 5; n > 0; n--) { num.innerHTML = `<b>${n}</b>`; p(((6 - n) / 5) ** 1.6 * .8); tone(440, .18, .2); await wait(1000); }
    if (!fin) { num.innerHTML = '<span>Switching on</span>'; st.classList.add('s-hum'); }
    const err = await job; if (over) return; if (err) { if (err.code === 'LOGIN') err.message = 'Your login has ended. Log in again from Staff login.'; return ready(err); }
    num.textContent = ''; p(1); st.className = 's-live'; [262, 330, 392, 523, 784].forEach((f, i) => setTimeout(() => tone(f, 2.6, .13, 'triangle'), i * 90)); sparks($('canvas', st));
    say.innerHTML = `<h2>We are live</h2><p class="by">${o.who ? `Launched by <b>${h(o.who)}</b>${o.post ? `, ${h(o.post)}` : ''}<br>` : ''}${h(stamp(new Date().toISOString()))}</p><button class="btn gold enter">Enter the website</button>`;
    if (o.real) { api('publishNow').catch(() => {}); }          // if this fails, the every-minute job sends it
    const fresh = o.real ? reload().catch(() => { SITE.preview = false; }) : null;
    $('.enter', say).onclick = async () => { await Promise.race([fresh, wait(6000)]); if (location.hash && location.hash !== '#home') { history.replaceState(null, '', '#home'); } if (leave) { leave(); leave = null; } await route(); scrollTo(0, 0); st.classList.add('s-away'); await wait(CALM ? 50 : 1100); end(); };
  }
  ready();
}
function sparks(cv) {
  if (CALM) return; const x = cv.getContext('2d'), W = cv.width = innerWidth, H = cv.height = innerHeight, col = ['#ffd9a8', '#ff9a62', '#fff6e8'], big = innerWidth > 700;
  const L = Array.from({ length: big ? 260 : 130 }, () => { const a = Math.random() * 6.28, v = 3 + Math.random() * 15; return { x: W * (big ? .78 : .55), y: H * (big ? .55 : .3), vx: Math.cos(a) * v - 2, vy: Math.sin(a) * v - 4, r: 1 + Math.random() * 2.6, l: 1, d: .006 + Math.random() * .01, c: col[Math.random() * 3 | 0] }; });
  const f = () => { if (!cv.isConnected) return; x.clearRect(0, 0, W, H); let n = 0; for (const o of L) { if (o.l <= 0) continue; n++; x.globalAlpha = o.l; x.strokeStyle = o.c; x.lineWidth = o.r; x.lineCap = 'round'; x.beginPath(); x.moveTo(o.x, o.y); o.x += o.vx; o.y += o.vy; x.lineTo(o.x - o.vx * 2, o.y - o.vy * 2); x.stroke(); o.vx *= .982; o.vy = o.vy * .982 + .13; o.l -= o.d; } if (n) requestAnimationFrame(f); }; f();
}
addEventListener('hashchange', () => { if (location.hash === '#staff') root.classList.remove('showing'); });
