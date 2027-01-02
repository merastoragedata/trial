// One pass after every render: things that belong to the whole site rather than to one page.
// Idempotent, so it can run again whenever the view changes (async pages, live sync).
const SKIP = 'td,th,button,a,select,option,svg,h1,h2,h3,label,.crumbs,.pathbar,.chip,.pill,.tag,.seg,.tnav,.top,.np-plate,.btn,.num,code,kbd,textarea,input,.pts';
const META = '.sub,.eyebrow,.d,.s2,.dim,.note-s,.k-sub,.pc-sub,.lr-d,.meta,.hint,.xc-sub,.tc-sub,.hl small,.kpi small,.tile small,summary .dim,.card-h .sub,.sc-l small,.ob-s';
const balanced = (h) => (h.match(/<[a-z]/gi) || []).length === (h.match(/<\//g) || []).length;

function points(root) {
  root.querySelectorAll(META).forEach(el => {
    if (el.dataset.pts || el.closest(SKIP) || el.querySelector('div,p,ul,table,.pts')) return;
    el.dataset.pts = '1';
    const h = el.innerHTML, n = (el.textContent.match(/ · /g) || []).length;
    if (!n || (h.match(/ · /g) || []).length !== n) return;      // a separator inside an attribute: leave it
    const parts = h.split(' · ').map(x => x.trim()).filter(Boolean);
    if (parts.length < 2 || !parts.every(balanced)) return;
    // a bare keyword list ("capacity · power flow · feeders") tells the reader nothing: drop it
    if (el.matches('.card-h .sub,.sub,summary .dim,.eyebrow') && parts.every(x => !/[\d<]/.test(x) && x.split(/\s+/).length <= 3 && /^[a-z]/.test(x))) { el.remove(); return; }
    el.innerHTML = parts.map(x => `<span class="pt">${x}</span>`).join('');
    el.classList.add('pts');
  });
}

// headings: the name stays on top, the qualifiers drop below it as points
const HEADS = 'h1,h2,h3,h4,summary .sec-t,.puc-t,.puc-s,.xc-t,.tc-t';
function headPoints(root) {
  root.querySelectorAll(HEADS).forEach(el => {
    if (el.dataset.hpts || el.closest('td,th,button,.pathbar,.top,.np-plate,.chip,svg')) return;
    el.dataset.hpts = '1';
    const h = el.innerHTML, n = (el.textContent.match(/ · /g) || []).length;
    if (!n || (h.match(/ · /g) || []).length !== n) return;
    const parts = h.split(' · ').map(x => x.trim()).filter(Boolean);
    if (parts.length < 2 || !parts.every(balanced)) return;
    el.innerHTML = `${parts[0]}<span class="h-pts">${parts.slice(1).map(x => `<span class="pt">${x}</span>`).join('')}</span>`;
  });
}

// phones: a wide table shows its key columns; measurement details come back with one tap
const SECOND = /^(u\b|u \(|i\b|i \(|ø|θ|p\b|p \(|f\b|f \(|temp|tan δ %$|tan δ \(|session|year|type|make|mode|remarks?|ambient|oil temp|humidity|source|capacitance \(|c \(pf\)|watts?|itotal|ith|tap)/i;
// limited view on phones, on every page and pop-up: each table wider than 4 columns keeps its name
// column plus key columns (status, result, due, then the earliest), whole header groups at a time;
// the rest wait behind "All columns". Merged cells shrink with the view so the grid stays true.
const KEYCOL = /status|health|result|verdict|judg|next due|due|condition|value|reading|tdcg|tdg|dew|ppm|tan δ|capacitance|resist|µω|μω|ms\b|limit|norm|done|date/i;
const PRIO = /status|health|result|verdict|next due/i;
const narrow = () => matchMedia('(max-width:720px)').matches;
function spans(tb) {
  const occ = []; let n = 0;
  [...tb.rows].forEach((row, r) => { let c = 0; occ[r] = occ[r] || new Set();
    [...row.cells].forEach(cell => { while (occ[r].has(c)) c++; const s = c, w = cell.colSpan || 1;
      for (let rr = r; rr < r + (cell.rowSpan || 1); rr++) { occ[rr] = occ[rr] || new Set(); for (let cc = s; cc < s + w; cc++) occ[rr].add(cc); }
      cell._s = s; cell._e = s + w; c += w; n = Math.max(n, c); }); });
  return n;
}
function syncSpans(w) {
  const lim = narrow() && !w.classList.contains('all');
  w.querySelectorAll('[data-cs-all]').forEach(c => { c.colSpan = +(lim ? c.dataset.csLim : c.dataset.csAll); });
}
function limitCols(root) {
  root.querySelectorAll('table').forEach(tb => {
    if (tb.dataset.lim || tb.closest('.np-plate,.no-lim') || tb.classList.contains('no-lim')) return;
    tb.dataset.lim = '1';
    const head = tb.tHead; if (!head || !head.rows.length) return;
    const pre = tb.querySelector('.x') !== null, max = pre ? 5 : 4;
    const n = spans(tb);
    const hidden0 = new Set(); if (pre) [...head.rows].forEach(r => [...r.cells].forEach(c => { if (c.classList.contains('x')) for (let i = c._s; i < c._e; i++) hidden0.add(i); }));
    if (n - hidden0.size <= max) return;
    const label = Array.from({ length: n }, (_, i) => [...head.rows].flatMap(r => [...r.cells].filter(c => c._s <= i && i < c._e)).map(c => c.textContent.trim()).join(' '));
    const groups = [...head.rows[0].cells].map(c => [c._s, c._e]).filter(([s0, e0]) => ![...Array(e0 - s0).keys()].every(k => hidden0.has(s0 + k)));
    const g0 = groups.find(([s0]) => s0 === 0) || [0, 1]; const keep = new Set(); for (let i = g0[0]; i < g0[1]; i++) keep.add(i);
    const width = ([s0, e0]) => e0 - s0, lab = ([s0, e0]) => label.slice(s0, e0).join(' ');
    const add = (g) => { if (g[0] === g0[0] || keep.has(g[0]) || hidden0.has(g[0])) return; if (keep.size + width(g) <= max || (keep.size <= g0[1] - g0[0] && width(g) <= max)) for (let i = g[0]; i < g[1]; i++) keep.add(i); };
    groups.filter(g => PRIO.test(lab(g)) && !SECOND.test(lab(g))).forEach(add);
    groups.filter(g => KEYCOL.test(lab(g)) && !SECOND.test(lab(g))).forEach(add);
    groups.filter(g => !SECOND.test(lab(g))).forEach(add);
    const hide = (i) => !keep.has(i);
    if (![...Array(n).keys()].some(i => hide(i) && !hidden0.has(i))) return;
    [...tb.rows].forEach(r => [...r.cells].forEach(c => {
      const cols = [...Array(c._e - c._s).keys()].map(k => c._s + k), kept = cols.filter(i => !hide(i)).length;
      if (!kept) c.classList.add('x'); else if (kept < cols.length) { c.dataset.csAll = cols.length; c.dataset.csLim = kept; }
    }));
    let w = tb.closest('.lim-wrap');
    if (!w) { const host = tb.closest('.tbl-wrap') || tb; w = document.createElement('div'); w.className = 'lim-wrap';
      host.parentNode.insertBefore(w, host);
      w.innerHTML = `<button class="btn sm lim-tg" type="button" data-more0="All columns" data-less="Key columns only">All columns</button>`;
      w.appendChild(host); }
    syncSpans(w);
  });
}

function phaseRows(root) {
  root.querySelectorAll('table tbody tr:not([data-ph])').forEach(tr => {
    const c = [...tr.children].slice(0, 2);
    for (const td of c) {
      const p = td.querySelector(':scope .ph.R, :scope .ph.Y, :scope .ph.B');
      const t = td.textContent.trim();
      const k = p ? [...p.classList].find(x => /^[RYB]$/.test(x)) : /^[RYB]$/.test(t) ? t : /^[RYB]ph\b|^[RYB]-phase/.test(t) ? t[0] : '';
      if (k) { tr.dataset.ph = k; break; }
    }
  });
}

// nameplates keep their desktop proportions; on a narrow screen the whole plate is scaled down (pinch to read)
const PLATE_W = 720;
function plates(root) {
  root.querySelectorAll('.np-plate:not(.isop)').forEach(pl => {   // isolator plates reflow on their own (container query)
    const box = pl.parentElement; if (!box) return;
    pl.style.zoom = '';
    const w = box.clientWidth;
    if (window.innerWidth > 760 || !w || w >= PLATE_W) { pl.classList.remove('np-fit'); pl.style.width = ''; return; }
    pl.classList.add('np-fit'); pl.style.width = PLATE_W + 'px'; pl.style.zoom = (w / PLATE_W).toFixed(4);
  });
}

let wired = false;
function wireOnce() {
  if (wired) return; wired = true;
  document.addEventListener('click', (e) => {
    const b = e.target.closest('.lim-tg'); if (!b) return;
    const w = b.closest('.lim-wrap'); const on = w.classList.toggle('all');
    b.textContent = on ? (b.dataset.less || 'Key columns only') : (b.dataset.more0 || 'Show results'); syncSpans(w);
  });
  document.querySelectorAll('.lim-tg').forEach(b => b.dataset.more0 = b.textContent);
  // floating buttons step aside while reading (scrolling down) and come back when scrolling up or stopping
  let y = scrollY, t;
  addEventListener('scroll', () => {
    const d = scrollY - y; y = scrollY;
    if (Math.abs(d) > 4) document.documentElement.classList.toggle('reading', d > 0 && scrollY > 120);
    clearTimeout(t); t = setTimeout(() => document.documentElement.classList.remove('reading'), 1400);
  }, { passive: true });
  document.addEventListener('toggle', (e) => { if (e.target.open) plates(e.target); }, true);   // plates inside a section that was closed
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => plates(document), 120); });
  matchMedia('(max-width:720px)').addEventListener('change', () => document.querySelectorAll('.lim-wrap').forEach(syncSpans));
}


// voltage identity, bay-wise: text keeps its own colour; a bay's card, list row or table row carries
// a thin bar in its voltage colour (4xx bays 400 kV pink, 2xx bays 220 kV navy), and so does a bay page
const BAYHREF = /^#\/(?:eq|bay)\/([24])\d\d(?:\?|$)/;
function kvTint(root) {
  root.querySelectorAll('a[href^="#/eq/"]:not([data-kv]),a[href^="#/bay/"]:not([data-kv])').forEach((a) => {
    const m = BAYHREF.exec(a.getAttribute('href')); a.dataset.kv = m ? (m[1] === '4' ? '400' : '220') : '';
    if (!m) return;
    const card = a.matches('.tile,.pcard,.tcard,.asset,.hl,.card,.bay-card') ? a : a.closest('.tile,.pcard,.tcard,.asset,.bay-card');
    if (card && !card.dataset.kv) card.dataset.kv = a.dataset.kv;
    const tr = a.closest('tr'); if (tr && !tr.dataset.kv && tr.querySelector('a[href^="#/eq/"]') === a) tr.dataset.kv = a.dataset.kv;
  });
  const b = /#\/(?:eq|bay)\/(\d)\d\d\b/.exec(location.hash), kv = b ? (b[1] === '4' ? '400' : b[1] === '2' ? '220' : '') : '';
  const vw = document.getElementById('view'); if (vw) { if (kv) vw.dataset.kv = kv; else delete vw.dataset.kv; }
}

// Status columns (Healthy / Monitor / action): marked so they stay hidden unless the admin switches status labels on
function sevCols(root) {
  root.querySelectorAll('table:not([data-sevc])').forEach(t => {
    t.dataset.sevc = '1';
    const hr = t.tHead?.rows; if (!hr?.length) return;
    const row = hr[hr.length - 1]; let x = 0; const idx = [];
    for (const c of row.cells) { if (/^\s*(status|health status|verdict)\s*$/i.test(c.textContent)) { idx.push(x); c.classList.add('sev-col'); } x += c.colSpan || 1; }
    if (!idx.length) return;
    for (const b of t.tBodies) for (const r of b.rows) { let k = 0; for (const c of r.cells) { if (idx.includes(k) && (c.colSpan || 1) === 1) c.classList.add('sev-col'); k += c.colSpan || 1; } }
  });
}

export function polish(root = document.getElementById('view') || document.body) {
  wireOnce();
  root.querySelectorAll('.lim-tg:not([data-more0])').forEach(b => b.dataset.more0 = b.textContent);
  points(root); headPoints(root); phaseRows(root); sevCols(root); plates(root);   // no key-columns view: tables always show every column
  kvTint(root);
}

export function watch(root) {
  // tables and lists that arrive later (opened sections, lazy pages, pop-ups) get the same pass
  let q; new MutationObserver((ms) => {
    if (!ms.some(m => [...m.addedNodes].some(n => n.nodeType === 1 && !n.closest?.('svg,.scene,.th-panel') && (n.matches('table,.tile,.pcard,.tcard,a') || n.querySelector?.('table,a[href^="#/eq/"],.sub,.eyebrow'))))) return;
    clearTimeout(q); q = setTimeout(() => polish(root), 80); }).observe(root, { childList: true, subtree: true });
}
