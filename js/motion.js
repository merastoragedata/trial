// Page motion: staggered page entry, reveal-on-scroll, count-up figures and a scroll
// progress line. Everything is animation-only — no element is ever left hidden, so
// print, exports and screen readers always see the full page.
const RM = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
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

export function pageMotion(view) {
  if (!view) return;
  if (RM()) return;
  view.classList.remove('enter'); void view.offsetWidth;
  [...view.children].forEach((c, i) => c.style.setProperty('--i', Math.min(i, 8)));
  view.classList.add('enter');
  setTimeout(() => view.classList.remove('enter'), 1400);
  const vh = innerHeight;
  if (io) view.querySelectorAll(REVEAL).forEach(el => { if (el.getBoundingClientRect().top > vh) io.observe(el); });
  view.querySelectorAll('.hl b, .hero-stats b').forEach(countUp);
}
