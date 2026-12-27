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
    b.textContent = on ? (b.dataset.less || 'Key columns only') : (b.dataset.more || b.dataset.more0 || 'Show results');
  });
  document.querySelectorAll('.lim-tg').forEach(b => b.dataset.more0 = b.textContent);
  // floating buttons step aside while reading (scrolling down) and come back when scrolling up or stopping
  let y = scrollY, t;
  addEventListener('scroll', () => {
    const d = scrollY - y; y = scrollY;
    if (Math.abs(d) > 4) document.documentElement.classList.toggle('reading', d > 0 && scrollY > 120);
    clearTimeout(t); t = setTimeout(() => document.documentElement.classList.remove('reading'), 1400);
  }, { passive: true });
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => plates(document), 120); });
}

export function polish(root = document.getElementById('view') || document.body) {
  wireOnce();
  root.querySelectorAll('.lim-tg:not([data-more0])').forEach(b => b.dataset.more0 = b.textContent);
  points(root); phaseRows(root); plates(root);
}

export function watch(root) {
  let q; new MutationObserver(() => { clearTimeout(q); q = setTimeout(() => polish(root), 80); }).observe(root, { childList: true, subtree: true });
}
