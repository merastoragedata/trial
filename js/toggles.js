/* Toggles and tabs: one moving marker per segmented control, tab row and the
   top navigation, in the style chosen in the Theme menu. Classic script.
   Styles: liquid glass, glow line, expand pill, bounce dot, magnifier. */
(function () {
  const root = document.documentElement;
  const SEL = '.seg, .tnav, .ph-tabs, [role="tablist"]';
  let style = 'liquid';
  const RM = () => { const m = root.dataset.thMotion; if (m === 'on') return false; if (m === 'none') return true; return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; };
  const items = (c) => [...c.querySelectorAll(':scope > :is(button,a,[role="tab"]), :scope > .tn-dd > .tn')];
  const active = (c) => items(c).find((x) => x.classList.contains('on') || x.getAttribute('aria-selected') === 'true' || x.getAttribute('aria-pressed') === 'true');

  function geo(c, el) {
    const a = c.getBoundingClientRect(), r = el.getBoundingClientRect();
    if (!r.width || !a.width) return null;
    return { x: r.left - a.left + c.scrollLeft - c.clientLeft, y: r.top - a.top + c.scrollTop - c.clientTop, w: r.width, h: r.height };
  }
  /* the marker's resting box for each style */
  function box(g, v) {
    if (v && style === 'glow') return { x: g.x + 2, y: g.y + 8, w: 3, h: Math.max(12, g.h - 16) };
    if (v && style === 'dot') return { x: g.x + 3, y: g.y + g.h / 2 - 3.5, w: 7, h: 7 };
    if (style === 'glow') return { x: g.x + 10, y: g.y + g.h - 3, w: Math.max(12, g.w - 20), h: 3 };
    if (style === 'dot') return { x: g.x + g.w / 2 - 3.5, y: g.y + g.h - 6, w: 7, h: 7 };
    if (style === 'lens') return { x: g.x - 3, y: g.y - 3, w: g.w + 6, h: g.h + 6 };
    return { x: g.x, y: g.y, w: g.w, h: g.h };
  }
  const px = (b) => ({ left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px' });
  const place = (m, b) => Object.assign(m.style, px(b));

  /* keyframes from box a to box b, per style */
  /* a move that is mostly vertical (the left rail) runs the same choreography turned 90 degrees */
  const T = (o) => ({ x: o.y, y: o.x, w: o.h, h: o.w });
  function frames(a, b) {
    if (Math.abs(b.y - a.y) > Math.abs(b.x - a.x) + 2) {
      const [k, o] = frames0(T(a), T(b));
      const swap = { left: 'top', top: 'left', width: 'height', height: 'width' };
      return [k.map((f) => { const n = {}; for (const [key, v] of Object.entries(f)) {
        if (swap[key]) n[swap[key]] = v;
        else if (key === 'transform') n.transform = v.replace(/scaleY\(/g, 'scaleX(').replace(/translate\(([^,]+),([^)]+)\)/, 'translate($2,$1)').replace(/scale\(([^,()]+),([^)]+)\)/, 'scale($2,$1)');
        else n[key] = v; } return n; }), o];
    }
    return frames0(a, b);
  }
  function frames0(a, b) {
    const d = Math.sign(b.x - a.x) || 1;
    const L = (x, w, extra = {}) => ({ left: x + 'px', width: w + 'px', top: b.y + 'px', height: b.h + 'px', ...extra });
    if (style === 'liquid') {
      // leading edge rushes out and the body thins, then the drop gathers, overshoots and settles like liquid
      const lead = d > 0 ? b.x + b.w * 0.55 : b.x + b.w * 0.45, tail = d > 0 ? a.x + a.w * 0.25 : a.x + a.w * 0.75;
      const x1 = Math.min(lead, tail), w1 = Math.abs(lead - tail);
      return [[L(a.x, a.w, { transform: 'scaleY(1)' }), L(x1, w1, { transform: 'scaleY(.74)', offset: 0.32 }),
        L(b.x + d * b.w * 0.07, b.w * 1.06, { transform: 'scaleY(1.12)', offset: 0.56 }), L(b.x - d * b.w * 0.035, b.w * 0.97, { transform: 'scaleY(.95)', offset: 0.72 }),
        L(b.x + d * 1.5, b.w * 1.01, { transform: 'scaleY(1.025)', offset: 0.86 }), L(b.x, b.w, { transform: 'scaleY(1)' })].map((f, i) => (i < 5 ? { ...f, easing: i === 0 ? 'cubic-bezier(.5,0,.75,.4)' : 'cubic-bezier(.25,.6,.4,1)' } : f)), { duration: 820, easing: 'linear' }];
    }
    if (style === 'glow') {
      // a comet: the head leaves first and flares, the tail catches up
      const x1 = d > 0 ? a.x + a.w * 0.5 : b.x, w1 = d > 0 ? b.x + b.w * 0.4 - x1 : a.x + a.w * 0.5 - b.x;
      return [[L(a.x, a.w, { opacity: 1, filter: 'brightness(1)' }), L(x1, Math.max(w1, 12), { opacity: 1, filter: 'brightness(1.7)', offset: 0.45 }), L(b.x, b.w, { opacity: 1, filter: 'brightness(1)' })], { duration: 560, easing: 'cubic-bezier(.65,0,.35,1)' }];
    }
    if (style === 'pill') {
      // stretch to cover both, then let go of the old one
      const x1 = Math.min(a.x, b.x), w1 = Math.max(a.x + a.w, b.x + b.w) - x1;
      return [[{ ...L(a.x, a.w), easing: 'cubic-bezier(.55,0,.8,.5)' }, { ...L(x1, w1), offset: 0.48, easing: 'cubic-bezier(.2,.6,.3,1)' }, L(b.x, b.w)], { duration: 600 }];
    }
    if (style === 'dot') {
      // crouch, hop in an arc, squash on landing, settle
      const dx = a.x - b.x;
      // x glides at an even pace while y follows gravity: decelerate up, accelerate down
      const up = Math.min(16, 8 + Math.abs(dx) / 25);
      return [[{ transform: `translate(${dx}px,0) scale(1,1)`, easing: 'ease-out' },
        { transform: `translate(${dx}px,1px) scale(1.4,.65)`, offset: 0.12, easing: 'cubic-bezier(.2,.65,.45,1)' },
        { transform: `translate(${dx * 0.48}px,-${up}px) scale(.88,1.18)`, offset: 0.44, easing: 'cubic-bezier(.55,0,.85,.45)' },
        { transform: 'translate(0,0) scale(1.55,.58)', offset: 0.72, easing: 'ease-out' },
        { transform: 'translate(0,-4px) scale(.92,1.1)', offset: 0.86, easing: 'ease-in-out' },
        { transform: 'translate(0,0) scale(1,1)' }], { duration: 720, easing: 'linear' }];
    }
    // magnifier: lift the lens, glide, set it down with a small give
    return [[L(a.x, a.w, { transform: 'scale(1)' }), L(a.x, a.w, { transform: 'scale(1.14)', offset: 0.18 }), L(b.x, b.w, { transform: 'scale(1.14)', offset: 0.74 }),
      L(b.x, b.w, { transform: 'scale(.97)', offset: 0.88 }), L(b.x, b.w, { transform: 'scale(1)' })], { duration: 700, easing: 'cubic-bezier(.4,0,.2,1)' }];
  }

  /* blocks are often re-drawn on click, so remember each control's last marker box by a stable key */
  const LAST = new Map(); /* key -> { el, b, from, start, dur } */
  let lastInput = 0;
  ['pointerdown', 'keydown'].forEach((ev) => addEventListener(ev, () => { lastInput = Date.now(); }, true));
  function key(c) {
    if (c.id) return '#' + c.id;
    const host = c.parentElement && c.parentElement.closest('[id]');
    const same = host ? [...host.querySelectorAll(SEL)] : [];
    return (host ? '#' + host.id : '') + '>' + c.className.replace(/\s*tg-on/, '') + ':' + same.indexOf(c) + ':' + location.hash.split('?')[0];
  }
  function sync(c, animate) {
    let m = c.querySelector(':scope > .tg-ind');
    if (style === 'plain') { if (m) m.remove(); if (c.classList.contains('tg-on')) c.classList.remove('tg-on'); c._tgB = null; return; }
    const el = active(c), g = el && geo(c, el);
    if (!g) { if (m) m.style.opacity = '0'; c._tgB = null; return; }
    if (!m) { m = document.createElement('span'); m.className = 'tg-ind'; m.setAttribute('aria-hidden', 'true'); c.appendChild(m); }
    if (!c.classList.contains('tg-on')) c.classList.add('tg-on'); if (c.dataset.tg !== style) c.dataset.tg = style; m.style.opacity = '1';
    const k0 = key(c), mem = LAST.get(k0), now = performance.now(), b = box(g, root.dataset.thLayout === 'rail' && c.classList.contains('tnav'));
    const near = (p, q) => p && q && Math.abs(p.x - q.x) < 1 && Math.abs(p.w - q.w) < 1;
    let a = c._tgB, skip = 0;
    if (!a && mem && mem.el !== c && !mem.el.isConnected && Date.now() - lastInput < 1500) {
      // the block was re-drawn: carry on the move that was under way, or start it from the old spot
      if (mem.from && near(mem.b, b) && now - mem.start < mem.dur) { a = mem.from; skip = now - mem.start; }
      else if (!near(mem.b, b)) a = mem.b;
      animate = !!a;
    }
    place(m, b);
    let from = null, start = 0, dur = 0;
    if (animate && a && !near(a, b) && !RM()) {
      const [k, o] = frames(a, b);
      m.getAnimations().forEach((x) => x.cancel());
      const an = m.animate(k, o); an.currentTime = skip;
      m.classList.add('tg-moving'); c.classList.add('tg-anim');
      an.finished.then(() => { m.classList.remove('tg-moving'); c.classList.remove('tg-anim'); }, () => {});
      from = a; start = now - skip; dur = o.duration;
    } else if (mem && mem.from && near(mem.b, b) && now - mem.start < mem.dur) { from = mem.from; start = mem.start; dur = mem.dur; }
    c._tgB = b; c._tgEl = el; LAST.set(k0, { el: c, b, from, start, dur });
  }

  const seen = new WeakSet();
  const ro = 'ResizeObserver' in window ? new ResizeObserver((es) => es.forEach((e) => sync(e.target, false))) : null;
  function hook(c) {
    if (seen.has(c) || c.closest('.th-panel')) return; seen.add(c);
    new MutationObserver((ms) => { if (ms.some((x) => x.target !== c)) sync(c, true); }).observe(c, { subtree: true, attributes: true, attributeFilter: ['class', 'aria-selected', 'aria-pressed'] });
    if (ro) ro.observe(c);
    sync(c, false);
  }
  let t = 0;
  const scan = () => { t = 0; document.querySelectorAll(SEL).forEach(hook); };
  function start() {
    scan();
    new MutationObserver(() => { if (!t) t = requestAnimationFrame(scan); }).observe(document.body, { childList: true, subtree: true });
    document.addEventListener('toggle', (e) => e.target.querySelectorAll?.(SEL).forEach((c) => sync(c, false)), true);
    addEventListener('load', () => document.querySelectorAll(SEL).forEach((c) => sync(c, false)));
    if (document.fonts) document.fonts.ready.then(() => document.querySelectorAll(SEL).forEach((c) => sync(c, false)));
  }
  window.__tg = (s) => { style = s || 'liquid'; root.dataset.thToggle = style; document.querySelectorAll(SEL).forEach((c) => sync(c, false)); };
  try { style = (JSON.parse(localStorage.getItem('ehv-theme-v1')) || {}).toggle || 'liquid'; } catch (e) { /* default */ }
  root.dataset.thToggle = style;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
