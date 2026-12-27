// Page motion: staggered page entry, reveal-on-scroll, count-up figures and a scroll
// progress line. Everything is animation-only — no element is ever left hidden, so
// print, exports and screen readers always see the full page.
// the Theme menu's motion choice wins over the device setting once the reader picks it
const RM = () => (() => { const m = document.documentElement.dataset.thMotion; if (m === 'on') return false; if (m === 'none') return true; return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; })();
const REVEAL = '.card, details.sec, .tile, .test-card, .chart-card, .ph-card, .dl-step, .ub, section.el-sec, .hl, .kpis, .asset';
let io = null, bar = null;

export function initMotion() {
  bar = document.createElement('div'); bar.className = 'scroll-prog'; bar.setAttribute('aria-hidden', 'true'); document.body.appendChild(bar);
  let raf = 0;
  const upd = () => { raf = 0; const h = document.documentElement, max = h.scrollHeight - h.clientHeight; bar.style.transform = `scaleX(${max > 0 ? Math.min(1, h.scrollTop / max) : 0})`; };
  addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(upd); }, { passive: true });
  if ('IntersectionObserver' in window) io = new IntersectionObserver((es) => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -40px 0px' });
}

function countUp(el) {
  const txt = el.textContent, parts = txt.split(/([\d,]+(?:\.\d+)?)/);
  const nums = parts.map((p, i) => i % 2 ? { v: parseFloat(p.replace(/,/g, '')), dp: (p.split('.')[1] || '').length, comma: p.includes(',') } : null);
  if (!nums.some(n => n && n.v > 0)) return;
  const t0 = performance.now(), D = 1100;
  const fmt = (n, x) => { const s = (x * n.v).toFixed(n.dp); return n.comma ? Number(s).toLocaleString('en-IN', { minimumFractionDigits: n.dp }) : s; };
  const step = (now) => { const k = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - k, 3);
    el.textContent = parts.map((p, i) => nums[i] ? fmt(nums[i], e) : p).join('');
    if (k < 1) requestAnimationFrame(step); else el.textContent = txt; };
  requestAnimationFrame(step);
}

let tvIO = null;
/** Animated test diagrams run only while on screen; the button pauses / resumes them. */
function wireTestViz(view) {
  const els = view.querySelectorAll('.tv-anim'); if (!els.length) return;
  if (!tvIO && 'IntersectionObserver' in window) tvIO = new IntersectionObserver((es) => es.forEach(e => e.target.classList.toggle('run', e.isIntersecting)), { threshold: 0.15 });
  els.forEach(el => { tvIO ? tvIO.observe(el) : el.classList.add('run'); });
}
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-tvp]'); if (!b) return;
  const box = b.closest('.tv-anim'), p = !box.classList.contains('paused');
  box.classList.toggle('paused', p); b.setAttribute('aria-pressed', String(p));
  b.innerHTML = `${p ? PLAY : PAUSE}<span>${p ? 'Play animation' : 'Pause animation'}</span>`;
});
const PAUSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>';
const PLAY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M7 5l12 7-12 7z"/></svg>';

let dIO = null;
/** Diagrams draw themselves in when they come on screen. */
function wireDiagrams(view) {
  const els = view.querySelectorAll('.pf2-wrap, .sld-wrap'); if (!els.length) return;
  if (!('IntersectionObserver' in window)) { els.forEach(e => e.classList.add('in')); return; }
  if (!dIO) dIO = new IntersectionObserver((es) => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); dIO.unobserve(e.target); } }), { threshold: 0.12 });
  els.forEach(el => dIO.observe(el));
}

export function pageMotion(view) {
  if (!view) return;
  wireTestViz(view); wireDiagrams(view);
  if (RM()) return;
  view.classList.remove('enter'); void view.offsetWidth;
  [...view.children].forEach((c, i) => c.style.setProperty('--i', Math.min(i, 8)));
  view.classList.add('enter');
  setTimeout(() => view.classList.remove('enter'), 1400);
  const vh = innerHeight;
  view.querySelectorAll('.hl b, .hero-stats b').forEach(countUp);
}
