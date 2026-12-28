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
function limitCols(root) {
  root.querySelectorAll('table').forEach(tb => {
    if (tb.dataset.lim || tb.closest('.lim-wrap,.np-plate,.no-lim,.modal-bg') || tb.classList.contains('no-lim')) return;
    tb.dataset.lim = '1';
    const hr = tb.tHead?.rows; if (!hr || hr.length !== 1) return;
    const ths = [...hr[0].cells]; if (ths.length < 6 || ths.some(c => c.colSpan > 1)) return;
    const idx = ths.map((c, i) => i > 0 && SECOND.test(c.textContent.trim()) ? i : -1).filter(i => i > 0);
    if (!idx.length || ths.length - idx.length < 3) return;
    idx.forEach(i => ths[i].classList.add('x'));
    [...tb.tBodies].forEach(b => [...b.rows].forEach(r => { if (r.cells.length === ths.length) idx.forEach(i => r.cells[i].classList.add('x')); }));
    const host = tb.closest('.tbl-wrap') || tb;
    const w = document.createElement('div'); w.className = 'lim-wrap';
    host.parentNode.insertBefore(w, host);
    w.innerHTML = `<button class="btn sm lim-tg" type="button" data-more0="All columns" data-less="Key columns only">All columns</button>`;
    w.appendChild(host);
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
  root.querySelectorAll('.np-plate').forEach(pl => {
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
    b.textContent = on ? (b.dataset.less || 'Key columns only') : (b.dataset.more0 || 'Show results');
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
}


// voltage identity: "400 kV" pink, "220 kV" navy, "33 kV" green wherever it is written in page text,
// and a voltage stripe on bay pages (4xx bays 400 kV, 2xx bays 220 kV)
const KVRE = /(^|[^\/\d])(400|220|33) kV\b/g;
const KVSKIP = 'svg,script,style,textarea,input,select,option,code,.kvt,.hero,.top,.np-plate,.tnav,.th-panel,.cr-shell';
function kvTint(root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (KVRE.lastIndex = 0, KVRE.test(n.data)) && !n.parentElement.closest(KVSKIP) ? 1 : 2 });
  const hits = []; while (w.nextNode()) hits.push(w.currentNode);
  hits.forEach((n) => {
    const f = document.createDocumentFragment(); let last = 0; KVRE.lastIndex = 0; let m;
    while ((m = KVRE.exec(n.data))) { const at = m.index + m[1].length;
      f.append(n.data.slice(last, at)); const sp = document.createElement('span'); sp.className = 'kvt k' + m[2]; sp.textContent = m[2] + ' kV'; f.append(sp); last = at + m[2].length + 3; }
    f.append(n.data.slice(last)); n.replaceWith(f);
  });
  const b = /#\/(?:eq|bay)\/(\d)\d\d\b/.exec(location.hash), kv = b ? (b[1] === '4' ? '400' : b[1] === '2' ? '220' : '') : '';
  if (root.dataset) { if (kv) root.dataset.kv = kv; else delete root.dataset.kv; }
}

export function polish(root = document.getElementById('view') || document.body) {
  wireOnce();
  root.querySelectorAll('.lim-tg:not([data-more0])').forEach(b => b.dataset.more0 = b.textContent);
  points(root); headPoints(root); phaseRows(root); limitCols(root); plates(root); kvTint(root);
}

export function watch(root) {
  let q; new MutationObserver(() => { clearTimeout(q); q = setTimeout(() => polish(root), 80); }).observe(root, { childList: true, subtree: true });
}
