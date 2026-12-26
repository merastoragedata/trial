// Compact pickers: a row of 4 or more option buttons / links (.seg, .chips, .mc-chips) is shown as one
// button with the current choice; it opens a pop-up list (a bottom sheet on phones). The original
// options stay in the page, hidden, and a pick clicks the original, so every page keeps its own logic.
const SEL = '.view :is(.seg, .chips, .mc-chips, .cg-chips)';
const MIN = 4;
let OPEN = null;

const opts = (g) => [...g.children].filter((x) => x.matches('a, button') && !x.classList.contains('xp-lab'));
const isOn = (x) => x.classList.contains('on') || x.getAttribute('aria-pressed') === 'true' || x.getAttribute('aria-selected') === 'true';
const text = (x) => x.textContent.replace(/\s+/g, ' ').trim();

function label(g) {
  const o = opts(g), on = o.filter(isOn);
  if (on.length === 1) return on[0].innerHTML;
  if (!on.length) return 'Choose…';
  return on.length === o.length ? 'All' : `${on.length} selected`;
}

function refresh(g) {
  const b = g.__pk; if (!b) return;
  b.querySelector('.pk-v').innerHTML = label(g);
  const on = opts(g).find(isOn); b.title = on ? text(on) : '';
}

function close() {
  if (!OPEN) return;
  OPEN.pop.remove(); OPEN.btn.setAttribute('aria-expanded', 'false');
  document.documentElement.classList.remove('pk-lock');
  const b = OPEN.btn; OPEN = null; b.focus({ preventScroll: true });
}

function open(g, btn) {
  if (OPEN) { const same = OPEN.btn === btn; close(); if (same) return; }
  const pop = document.createElement('div');
  pop.className = 'pk-pop'; pop.setAttribute('role', 'listbox');
  const cap = btn.dataset.cap; if (cap) pop.setAttribute('aria-label', cap);
  pop.innerHTML = (cap ? `<div class="pk-cap">${cap}</div>` : '') + opts(g).map((o, i) =>
    `<button type="button" role="option" class="pk-o${isOn(o) ? ' on' : ''}" aria-selected="${isOn(o)}" data-i="${i}">${o.innerHTML}</button>`).join('');
  document.body.appendChild(pop);
  const sheet = matchMedia('(max-width:640px)').matches;
  if (sheet) { pop.classList.add('sheet'); document.documentElement.classList.add('pk-lock'); }
  else {
    const r = btn.getBoundingClientRect(), w = Math.min(Math.max(r.width, 220), 420), h = pop.offsetHeight;
    const left = Math.min(Math.max(8, r.left), innerWidth - w - 8);
    const below = innerHeight - r.bottom - 12, top = below >= Math.min(h, 260) || below > r.top ? r.bottom + 6 : Math.max(8, r.top - 6 - Math.min(h, r.top - 14));
    Object.assign(pop.style, { left: left + 'px', top: top + 'px', minWidth: w + 'px', maxHeight: Math.max(180, (top > r.top ? innerHeight - top : r.top - 6) - 12) + 'px' });
  }
  btn.setAttribute('aria-expanded', 'true');
  OPEN = { g, btn, pop };
  (pop.querySelector('.pk-o.on') || pop.querySelector('.pk-o'))?.focus({ preventScroll: true });
  pop.addEventListener('click', (e) => {
    const o = e.target.closest('.pk-o'); if (!o) return;
    const src = opts(g)[+o.dataset.i]; close();
    src?.click();
    setTimeout(() => { if (g.isConnected) refresh(g); }, 30);
  });
  pop.addEventListener('keydown', (e) => {
    const all = [...pop.querySelectorAll('.pk-o')], i = all.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); all[Math.min(all.length - 1, i + 1)]?.focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); all[Math.max(0, i - 1)]?.focus(); }
  });
}

function enhance(g) {
  if (g.__pk || g.closest('.a11y, .pk-pop, .th-panel, .no-pk')) return;
  const o = opts(g); if (o.length < MIN) return;
  const lab = g.querySelector(':scope>.xp-lab')?.textContent || g.getAttribute('aria-label')
    || g.closest('.filt-r')?.querySelector('.filt-k')?.textContent || '';
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'pk-btn'; b.setAttribute('aria-haspopup', 'listbox'); b.setAttribute('aria-expanded', 'false');
  if (lab) b.dataset.cap = lab.trim();
  b.innerHTML = `${g.querySelector(':scope>.xp-lab') ? `<span class="pk-l">${lab}</span>` : ''}<span class="pk-v"></span><svg class="pk-c" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  b.addEventListener('click', (e) => { e.stopPropagation(); open(g, b); });
  g.__pk = b; g.classList.add('pk-src'); g.after(b); refresh(g);
  new MutationObserver(() => refresh(g)).observe(g, { subtree: true, attributes: true, attributeFilter: ['class', 'aria-pressed', 'aria-selected'] });
}

let raf = 0;
const scan = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => document.querySelectorAll(SEL).forEach(enhance)); };

export function initPickers() {
  const v = document.getElementById('view'); if (!v) return;
  new MutationObserver(scan).observe(v, { childList: true, subtree: true });
  scan();
  document.addEventListener('click', (e) => { if (OPEN && !OPEN.pop.contains(e.target)) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && OPEN) close(); });
  addEventListener('hashchange', close); addEventListener('resize', () => { if (OPEN && !OPEN.pop.classList.contains('sheet')) close(); });
}
