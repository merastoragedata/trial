// Page tools dock: the page's action rows (circular scan, norms, print, export, share) leave the page
// body and live in one floating button that can be dragged anywhere (position remembered). The rows
// keep their own click handlers, since they are moved, not copied.
const KEY = 'ehv-dock-pos';
const SRC = '.view :is(.th2-act, .hero .actions, .page-h .actions, .asset > div > .actions, .share[data-share-u], .share[data-page-title])';
let fab, panel, wrap;

const getPos = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
const phone = () => matchMedia('(max-width:1024px)').matches;

function place() {
  if (!wrap) return;
  const p = getPos(), w = fab.offsetWidth || 52, h = fab.offsetHeight || 52, m = 12;
  const nb = phone() ? 78 : 0;                         // clear of the phone / tablet tab bar
  const dx = phone() ? innerWidth - w - m : innerWidth - w - m, dy = phone() ? innerHeight - h - nb - 132 : innerHeight * 0.42;
  const x = p ? Math.min(innerWidth - w - m, Math.max(m, innerWidth * p.x)) : dx;
  const y = p ? Math.min(innerHeight - h - m - nb, Math.max(m + 56, innerHeight * p.y)) : dy;
  wrap.style.transform = `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px)`;
  wrap.dataset.side = x + w / 2 > innerWidth / 2 ? 'r' : 'l';
  wrap.dataset.vert = y > innerHeight / 2 ? 'b' : 't';
}

function close() { if (!wrap?.classList.contains('open')) return; wrap.classList.remove('open'); panel.classList.remove('open'); fab.setAttribute('aria-expanded', 'false'); document.documentElement.classList.remove('dock-lock'); }
function placePanel() {
  if (matchMedia('(max-width:640px)').matches) { panel.removeAttribute('style'); return; }
  const r = fab.getBoundingClientRect(), w = Math.min(360, innerWidth - 24), h = panel.offsetHeight;
  const left = Math.min(Math.max(12, r.right - w), innerWidth - w - 12), below = innerHeight - r.bottom - 12;
  const top = below >= h || below > r.top ? r.bottom + 8 : Math.max(12, r.top - 8 - h);
  Object.assign(panel.style, { left: left + 'px', top: top + 'px', width: w + 'px' });
}
function open() { panel.classList.add('open'); placePanel(); wrap.classList.add('open'); fab.setAttribute('aria-expanded', 'true'); if (matchMedia('(max-width:640px)').matches) document.documentElement.classList.add('dock-lock'); panel.querySelector('a, button, select')?.focus({ preventScroll: true }); }

function build() {
  wrap = document.createElement('div'); wrap.className = 'dock';
  wrap.innerHTML = `<div class="dock-panel" role="dialog" aria-label="Page tools"><div class="dock-h"><b>Page tools</b><button type="button" class="dock-x" aria-label="Close">×</button></div><div class="dock-b"></div><p class="dock-tip">Drag the button to move it · double-tap to put it back</p></div>
    <button type="button" class="dock-fab" aria-expanded="false" aria-label="Page tools: print, export, share, norms" title="Page tools · drag to move">
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h10M4 12h16M4 18h7"/><circle cx="17" cy="6" r="2.2"/><circle cx="14" cy="18" r="2.2"/></svg><span>Tools</span></button>`;
  document.body.appendChild(wrap);
  fab = wrap.querySelector('.dock-fab'); panel = wrap.querySelector('.dock-panel'); document.body.appendChild(panel);
  panel.querySelector('.dock-x').onclick = close;
  let drag = null, moved = false, lastTap = 0;
  fab.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; moved = false; fab.setPointerCapture(e.pointerId); });
  fab.addEventListener('pointermove', (e) => {
    if (!drag) return; if (!moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
    moved = true; close(); wrap.classList.add('dragging');
    const w = fab.offsetWidth, h = fab.offsetHeight;
    localStorage.setItem(KEY, JSON.stringify({ x: (e.clientX - w / 2) / innerWidth, y: (e.clientY - h / 2) / innerHeight })); place();
  });
  fab.addEventListener('pointerup', () => {
    drag = null; wrap.classList.remove('dragging'); if (moved) return;
    const now = Date.now(); if (now - lastTap < 320) { localStorage.removeItem(KEY); place(); close(); lastTap = 0; return; } lastTap = now;
    wrap.classList.contains('open') ? close() : open();
  });
  document.addEventListener('click', (e) => { if (wrap.classList.contains('open') && !wrap.contains(e.target) && !panel.contains(e.target) && !e.target.closest('.modal-bg, .pk-pop')) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  addEventListener('resize', place); addEventListener('hashchange', close);
}

const LABEL = (el) => el.matches('.share[data-share-u]') ? 'Share results' : el.matches('.share[data-page-title]') ? 'Export this page' : 'This page';

let raf = 0;
// The page's tool rows now live as a "Page tools" section inside the Accessibility menu (no second floating button).
const host = () => document.querySelector('#a11y .a11y-tb');
function scan() {
  const found = [...document.querySelectorAll(SRC)].filter(el => !el.closest('.a11y, .modal-bg, .th2-act .share') || el.matches('.th2-act'));
  const fresh = found.filter(el => !el.__docked);
  if (!fresh.length) return;
  const body = host(); if (!body) { raf = requestAnimationFrame(scan); return; }
  body.innerHTML = '';
  for (const el of found) {
    el.__docked = true;
    const sec = document.createElement('section'); sec.className = 'dock-s'; sec.dataset.dock = '';
    sec.innerHTML = `<h4>${LABEL(el)}</h4>`; sec.appendChild(el); body.appendChild(sec);
    el.querySelectorAll(':scope > .share').forEach(sh => { const s2 = document.createElement('section'); s2.className = 'dock-s'; s2.dataset.dock = ''; s2.innerHTML = `<h4>${LABEL(sh)}</h4>`; s2.appendChild(sh); body.appendChild(s2); });
  }
  body.closest('.a11y-tools').hidden = false;
}

export function initDock() {
  const v = document.getElementById('view'); if (!v) return;
  new MutationObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(scan); }).observe(v, { childList: true, subtree: true });
  addEventListener('hashchange', () => { const b = host(); if (b) { b.innerHTML = ''; b.closest('.a11y-tools').hidden = true; } });
  scan();
}
