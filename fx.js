/* Movement and light. Everything here is decoration: the site works the same without it.
   It stops when off screen, and is off for people who ask their device for less motion. */
document.documentElement.classList.add('js');
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches, HOVER = matchMedia('(hover: hover)').matches, root = document.documentElement;

/* header: clear over the hero, solid after it. The thin wire shows how far down the page you are. */
{
  let t = 0; const on = () => { if (!t) t = requestAnimationFrame(() => { t = 0; root.classList.toggle('atop', scrollY < 30 && !!$('#app > .hero')); const m = root.scrollHeight - innerHeight; $('#wire').style.transform = `scaleX(${m > 80 ? Math.min(1, scrollY / m) : 0})`; }); };
  addEventListener('scroll', on, { passive: true }); addEventListener('resize', on); window.headerState = on;
  const b = $('#menu'), set = v => { root.classList.toggle('menu', v); b.setAttribute('aria-expanded', v); };
  b.onclick = () => set(!root.classList.contains('menu')); $('#nav').addEventListener('click', e => { if (e.target.closest('a')) set(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });
}

/* things rise into place once, when they first come into view */
const seen = new IntersectionObserver(l => l.forEach(e => { if (!e.isIntersecting) return; seen.unobserve(e.target); e.target.classList.add('on'); if (e.target.dataset.n) countUp(e.target); }), { rootMargin: '0px 0px -8% 0px' });
function countUp(el) {
  const m = /^(\D*)(\d[\d,]*)(.*)$/.exec(el.dataset.n); if (!m || CALM) return; const to = +m[2].replace(/,/g, ''), t0 = performance.now();
  const f = t => { const k = Math.min(1, (t - t0) / 1300); el.textContent = m[1] + Math.round(to * (1 - (1 - k) ** 4)).toLocaleString('en-IN') + m[3]; if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f);
}
function rise(box) {
  $$('[data-n]', box).forEach(x => seen.observe(x)); if (CALM) return;
  $$('.head h2, .show', box).forEach(x => seen.observe(x));
  $$('.rv', box).forEach((x, i) => { x.style.setProperty('--i', [...x.parentElement.children].indexOf(x) % 6); seen.observe(x); });
}

/* event cards lean towards the pointer, and a light follows it */
if (HOVER && !CALM) {
  let c = null, q = 0;
  app.addEventListener('pointermove', e => { const el = e.target.closest?.('.ev'); if (c && c !== el) { c.style.removeProperty('--rx'); c.style.removeProperty('--ry'); } c = el; if (!el || q) return; q = requestAnimationFrame(() => { q = 0; if (!c) return; const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; c.style.setProperty('--ry', (x - .5) * 7 + 'deg'); c.style.setProperty('--rx', (.5 - y) * 7 + 'deg'); c.style.setProperty('--lx', x * 100 + '%'); c.style.setProperty('--ly', y * 100 + '%'); }); });
  app.addEventListener('pointerleave', () => { if (c) { c.style.removeProperty('--rx'); c.style.removeProperty('--ry'); c = null; } });
}

/* the fest's line lights up word by word as you scroll past it */
{
  let q = 0; const go = () => { q = 0; const b = $('.glow'); if (!b) return; const r = b.getBoundingClientRect(), run = r.height - innerHeight, k = Math.min(1, Math.max(0, (innerHeight * .35 - r.top) / (run + innerHeight * .1))); if (r.bottom < 0 || r.top > innerHeight) return; b.style.setProperty('--k', k.toFixed(3)); const w = $$('.words span', b); w.forEach((x, i) => x.classList.toggle('on', CALM || k > i / w.length * .82 + .04)); };
  addEventListener('scroll', () => { if (!q) q = requestAnimationFrame(go); }, { passive: true });
}

/* a soft light follows the pointer on the dark bands, and the main buttons lean a little towards it */
if (HOVER && !CALM) {
  let q = 0, last; document.addEventListener('pointermove', e => { last = e; if (q) return; q = requestAnimationFrame(() => { q = 0; const t = last.target; if (!t.closest) return; const s = t.closest('.join, section.maroon, #foot'); if (s) { const r = s.getBoundingClientRect(); s.style.setProperty('--lx', last.clientX - r.left + 'px'); s.style.setProperty('--ly', last.clientY - r.top + 'px'); } }); }, { passive: true });
  document.addEventListener('pointermove', e => { const b = e.target.closest?.('#app .btn.gold'); if (!b || b.disabled) return; const r = b.getBoundingClientRect(); b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .14}px, ${(e.clientY - r.top - r.height / 2) * .22}px)`; if (!b.dataset.lean) { b.dataset.lean = 1; b.addEventListener('pointerleave', () => { b.style.transform = ''; }); } }, { passive: true });
}

/* the bulb: brightness follows power, P = I²R. Embers drift off it. */
function lightHero() {
  const hero = $('#home'), cv = $('#embers', hero), amp = $('#amp', hero); if (!hero || hero.dataset.fx) return; hero.dataset.fx = 1;
  let P = 0; const set = () => { P = (amp.value / 10) ** 2; hero.style.setProperty('--p', P.toFixed(3)); amp.style.setProperty('--v', amp.value * 10 + '%'); $('#watt', hero).textContent = Math.round(P * 100) + ' W'; };
  amp.addEventListener('input', set); set(); if (CALM) return;
  hero.classList.add('strike');
  const x = cv.getContext('2d'), N = innerWidth < 700 ? 16 : 34, E = []; let W, H, vis = true, run = 0, last = 0;
  const size = () => { const r = hero.getBoundingClientRect(), d = Math.min(1.5, devicePixelRatio || 1); W = r.width; H = r.height; cv.width = W * d; cv.height = H * d; x.setTransform(d, 0, 0, d, 0, 0); };
  const born = (o = {}) => Object.assign(o, { x: W * (.62 + Math.random() * .34), y: H * (.35 + Math.random() * .5), vx: -.25 - Math.random() * .5, vy: -.15 - Math.random() * .45, r: .7 + Math.random() * 1.9, a: 0, life: 0, max: 160 + Math.random() * 240, s: Math.random() * 6 });
  size(); new ResizeObserver(size).observe(hero); for (let i = 0; i < N; i++) { const o = born(); o.life = Math.random() * o.max; o.x += o.vx * o.life; E.push(o); }
  const col = getComputedStyle(root), draw = t => {
    run = 0; if (!vis || document.hidden || !cv.isConnected) return; run = requestAnimationFrame(draw); if (t - last < 30) return; last = t; x.clearRect(0, 0, W, H); x.fillStyle = col.getPropertyValue('--a');
    for (const o of E) { o.life++; const k = .4 + P * 1.5; o.x += (o.vx + Math.sin(o.life / 30 + o.s) * .18) * k; o.y += o.vy * k; if (o.life > o.max || o.x < -5 || o.y < -5) born(o); x.globalAlpha = Math.sin(Math.PI * o.life / o.max) * .75 * P; x.beginPath(); x.arc(o.x, o.y, o.r, 0, 7); x.fill(); }
  }, go = () => { if (!run) run = requestAnimationFrame(draw); };
  new IntersectionObserver(l => { vis = l[0].isIntersecting; if (vis) go(); }).observe(hero); document.addEventListener('visibilitychange', go); go();
}
