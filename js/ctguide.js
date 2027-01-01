// CT field guide renderer: one design for the portal section, the offline HTML guide and the PDF.
// No imports, so tools/build_ct_literature.py can inline this file into the downloadable guide.
// renderGuide(L, { mode: 'screen' | 'print', dl: { pdf, docx, html } })  →  HTML string
// wireGuide(root, L, opts)  →  tabs, open / close, count-up, meters, figure animation, pause buttons.

import { simHTML, wireSim, pcalcHTML, wirePcalc } from './ctsim.js?v=20270101.1243';
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const inl = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/_\{([^}]*)\}/g, '<sub>$1</sub>').replace(/\^\{([^}]*)\}/g, '<sup>$1</sup>');
// the Theme menu's motion choice wins over the device setting once the reader picks it
const RM = () => (() => { const m = document.documentElement.dataset.thMotion; if (m === 'on') return false; if (m === 'none') return true; return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; })();

// stroke icons, 24 × 24, drawn for this guide
const P = {
  bolt: 'M13 2 4 14h7l-1 8 9-12h-7z', drop: 'M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z',
  ct: 'M2 12h20M12 6.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 1 0 0-11zM12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6z', cb_crm: 'M3 12h4l2-5 4 10 2-5h6',
  thermo: 'M10 14V5a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0z', dga: 'M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M7 15h10',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-4.5-4.5', winding: 'M4 12c1.5-4 3-4 4 0s2.5 4 4 0 2.5-4 4 0 2.5 4 4 0',
  arrow: 'M4 8h13l-3-3M20 16H7l3 3', data: 'M4 20V10M10 20V4M16 20v-7M22 20H2', trend: 'M3 17l6-6 4 4 8-8M15 7h6v6',
  wrench: 'M14.5 5.5a4 4 0 0 0-5 5L4 16l4 4 5.5-5.5a4 4 0 0 0 5-5l-2.5 2.5-3-1-1-3z', timer: 'M12 8v5l3 2M9 2h6M12 22a8 8 0 1 0 0-16 8 8 0 0 0 0 16z',
  flag: 'M5 21V4M5 4h11l-2 4 2 4H5', norms: 'M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z', doc: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6',
  equipment: 'M4 7h16v10H4zM8 7V4h8v3M8 17v3M16 17v3', tag: 'M3 12V4h8l10 10-8 8zM7.5 7.5h.01', alert: 'M12 3 2 20h20zM12 10v4M12 17h.01',
  sld: 'M12 3v4M6 7h12M6 7v5M18 7v5M4 12h4M16 12h4M6 12v9M18 12v9', check: 'M4 12l5 5L20 6', layers: 'M12 3 2 8l10 5 10-5zM2 13l10 5 10-5',
  plug: 'M9 2v6M15 2v6M6 8h12v3a6 6 0 0 1-12 0zM12 17v5', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  calc: 'M6 3h12v18H6zM9 7h6M9 11h.01M12 11h.01M15 11h.01M9 15h.01M12 15h.01M15 15h.01', download: 'M12 3v12M7 10l5 5 5-5M4 21h16',
  pause: 'M8 5v14M16 5v14', play: 'M7 4l13 8-13 8z', chev: 'M6 9l6 6 6-6', book: 'M4 4h6a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4zM20 4h-6a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h7z',
};
const I = (k, cls = '') => `<svg class="cg-ic ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[k] || P.doc}"/></svg>`;
const HICON = [[/^what it tells/i, 'eye'], [/connection/i, 'plug'], [/theory/i, 'bolt'], [/worked|example|calculation/i, 'calc'], [/judg|limit/i, 'flag'], [/safety|warning/i, 'alert']];
const ACC = { tests: '#C8501E', cores: '#6A4FB3', burden: '#1F6FB2', build: '#0F766E', tap: '#A16207', ref: '#475569', combo: '#0E7490' };

// ---------------------------------------------------------------- hero: a live tank CT with current flowing
const words = (h) => h.split('<br>').map((ln) => ln.split(' ').map((w) => `<span class="cg-w">${w}</span>`).join(' ')).join('<br>');
const sheds = () => Array.from({ length: 10 }, (_, i) => `<ellipse cx="180" cy="${170 + i * 18}" rx="44" ry="7" class="cg-shed"/>`).join('');
const rings = () => [118, 149, 180, 211, 242].map((x, i) => `<ellipse cx="${x}" cy="96" rx="9" ry="31" class="cg-ring" style="--i:${i}"/>`).join('');
const HERO_ART = `<svg class="cg-art" viewBox="0 0 360 430" role="img" aria-label="Live tank current transformer with primary current flowing through the head and secondary current flowing down to the terminal box">
  <defs><linearGradient id="cgHead" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8FA3B8"/><stop offset=".55" stop-color="#4E6278"/><stop offset="1" stop-color="#2B3B50"/></linearGradient>
  <linearGradient id="cgPorc" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7A8B9E"/><stop offset=".45" stop-color="#E2E8EF"/><stop offset="1" stop-color="#8E9DAE"/></linearGradient>
  <radialGradient id="cgGlow" cx=".5" cy=".3" r=".6"><stop offset="0" stop-color="#C8501E" stop-opacity=".35"/><stop offset="1" stop-color="#C8501E" stop-opacity="0"/></radialGradient></defs>
  <circle cx="180" cy="110" r="170" fill="url(#cgGlow)" class="cg-halo"/>
  <rect x="164" y="150" width="32" height="210" fill="url(#cgPorc)"/>${sheds()}
  <polyline points="180,128 180,358" class="cg-sec"/><polyline points="180,128 180,358" class="cg-sec-f"/>
  <ellipse cx="180" cy="96" rx="122" ry="62" fill="url(#cgHead)" stroke="#1B2A3D" stroke-width="2"/>
  <ellipse cx="180" cy="78" rx="96" ry="26" fill="#fff" opacity=".12"/>
  ${rings()}
  <line x1="14" y1="96" x2="346" y2="96" class="cg-pri"/><line x1="14" y1="96" x2="346" y2="96" class="cg-pri-f"/>
  <rect x="4" y="86" width="20" height="20" rx="3" class="cg-term"/><rect x="336" y="86" width="20" height="20" rx="3" class="cg-term"/>
  <text x="14" y="76" class="cg-al" text-anchor="middle">P1</text><text x="346" y="76" class="cg-al" text-anchor="middle">P2</text>
  <rect x="104" y="358" width="152" height="34" rx="4" fill="#33465C" stroke="#1B2A3D" stroke-width="2"/>
  <rect x="226" y="366" width="22" height="18" rx="2" fill="#203247"/><circle cx="237" cy="375" r="3.5" class="cg-led"/>
  <polyline points="180,392 180,404" stroke="#9FB0C2" stroke-width="2"/><polyline points="166,404 194,404" stroke="#9FB0C2" stroke-width="2.4"/><polyline points="171,410 189,410" stroke="#9FB0C2" stroke-width="2.4"/><polyline points="176,416 184,416" stroke="#9FB0C2" stroke-width="2.4"/>
  <text x="180" y="40" class="cg-al" text-anchor="middle">5 cores round the primary</text>
  <text x="252" y="300" class="cg-al">Oil-paper column</text><text x="264" y="350" class="cg-al">Terminal box</text>
</svg>`;
const WAVE = `<svg class="cg-wave" viewBox="0 0 600 40" preserveAspectRatio="none" aria-hidden="true"><path d="${Array.from({ length: 61 }, (_, i) => `${i ? 'L' : 'M'}${i * 20} ${20 + 13 * Math.sin(i * Math.PI / 6)}`).join('')}"/></svg>`;

function hero(L, o) {
  const dl = o.dl ? `<div class="cg-dl">${o.dl.pdf ? `<a class="cg-btn pri" href="${o.dl.pdf}" download="CT_Literature.pdf">${I('download')} PDF</a>` : ''}${o.dl.docx ? `<a class="cg-btn" href="${o.dl.docx}" download="CT_Literature.docx">${I('download')} Word</a>` : ''}${o.dl.html ? `<a class="cg-btn" href="${o.dl.html}" download="CT_Literature.html">${I('download')} Interactive guide</a>` : ''}</div>` : '';
  const facts = (L.facts || []).map(([v, u]) => `<div class="cg-fact"><b data-count="${/^\d+$/.test(v) ? v : ''}">${esc(v)}</b><span>${esc(u)}</span></div>`).join('');
  return `<header class="cg-hero"><div class="cg-hero-t"><div class="cg-kick">${I('book')} Field guide · current transformers</div><h2>${words('Current transformers,<br>tested right.')}</h2>
    <p class="cg-lead">${esc(L.subtitle)}. What each test tells you, how to connect it, how to judge it, and what to watch for.</p><div class="cg-facts">${facts}</div>${dl}</div>
    <div class="cg-hero-a">${HERO_ART}</div>${WAVE}</header>`;
}
function meter(m) {
  const pct = (v) => ((v - m.lo) / (m.hi - m.lo) * 100).toFixed(1);
  const fill = m.band ? `<i class="cg-band" style="left:${pct(m.band[0])}%;width:${(pct(m.band[1]) - pct(m.band[0])).toFixed(1)}%"></i><i class="cg-zero" style="left:${pct(0)}%"></i>`
    : `<i class="cg-ok" style="width:${pct(m.mark)}%"></i><i class="cg-mark" style="left:${pct(m.mark)}%"></i>`;
  return `<div class="cg-meter" role="img" aria-label="${esc(m.name)}: ${esc(m.value)}">${fill}</div><div class="cg-scale"><span>${m.lo}</span><span>${m.hi} ${esc(m.unit)}</span></div>`;
}
const limits = (L) => (L.limits || []).length ? `<section class="cg-lims"><div class="cg-lims-h"><h3>The three limits that decide a CT</h3><span>MSETCL circular 06961, 18 Oct 2024</span></div>
  <div class="cg-lims-g">${L.limits.map((m, i) => `<div class="cg-lim" style="--i:${i}"><div class="cg-lim-n">${esc(m.name)}</div><div class="cg-lim-v">${esc(m.value)}</div>${meter(m)}<div class="cg-lim-note">${esc(m.note)}</div></div>`).join('')}</div></section>` : '';

// ---------------------------------------------------------------- blocks
const NUM = /^[\s−\-+≥≤<>~]*[\d.,]+\s*(%|V|A|mA|µA|Ω|mΩ|µΩ|MΩ|GΩ|pF|kV|VA|°C|mm²|m|s|Hz)?\s*$/;
const LEAD = /<polyline points="([^"]+)" fill="none" stroke="(#C8501E|#1F6FB2|#17263A)" stroke-width="(1\.[6-9]|2(\.\d)?|2\.5)"([^>]*)\/>/g;
const leads = (svg) => svg.replace(LEAD, (m, pts, c, w, _d, rest) => `<polyline class="cg-lead" pathLength="1" points="${pts}" fill="none" stroke="${c}" stroke-width="${w}"${rest}/><polyline class="cg-flow" points="${pts}" fill="none" stroke="#fff" stroke-width="${Math.max(1, w - 0.6)}" stroke-linecap="round"${rest}/>`);
const NODE = /<circle ([^>]*?)r="(4|4\.5|5|5\.5)" fill="#fff"/g;
const live = (svg) => leads(svg).replace(NODE, (m, a, r) => `<circle class="cg-node" ${a}r="${r}" fill="#fff"`);
let dn = 0;
const DRAW = /<(line|polyline|path) (?![^>]*stroke-dasharray)(?=[^>]*stroke="#)([^>]*?)(\/?)>/g;
const draw = (svg) => { dn = 0; return svg.replace(DRAW, (m, t, a, c) => `<${t} class="cg-dr" pathLength="1" style="--d:${Math.min(dn++, 14)}" ${a}${c}>`); };
let figN = 0;
let BASE = '';
const BLK = {
  sim: (b, o) => o.mode === 'print' ? '' : simHTML(),
  pcalc: (b, o) => o.mode === 'print' ? '' : pcalcHTML(),
  p: (b) => `<p>${inl(b[1])}</p>`,
  h: (b) => `<h5>${I((HICON.find(([r]) => r.test(b[1])) || [0, 'doc'])[1])}<span>${inl(b[1])}</span></h5>`,
  ul: (b) => `<ul class="cg-ul">${b[1].map((x) => `<li>${inl(x)}</li>`).join('')}</ul>`,
  ol: (b) => `<ol class="cg-steps">${b[1].map((x) => `<li>${inl(x)}</li>`).join('')}</ol>`,
  eq: (b) => `<div class="cg-calc">${b[1].map((x, i) => `<div style="--j:${i}">${inl(x)}</div>`).join('')}</div>`,
  warn: (b) => `<div class="cg-safe" role="note">${I('alert')}<div><b class="cg-tagl">Safety</b>${inl(b[1])}</div></div>`,
  tip: (b) => `<div class="cg-tip">${I('check')}<div><b class="cg-tagl">Good to know</b>${inl(b[1])}</div></div>`,
  facts: (b) => `<div class="cg-kvs">${b[1].map(([k, v]) => `<div class="cg-kv"><b>${inl(k)}</b><span>${inl(v)}</span></div>`).join('')}</div>`,
  cols: (b, o) => `<div class="cg-cols">${b[1].map((col) => `<div>${col.map((x) => BLK[x[0]]?.(x, o) ?? '').join('')}</div>`).join('')}</div>`,
  video: (b, o) => o.mode === 'print' ? '' : `<figure class="cg-vid"><video src="${BASE}${b[1]}" poster="${BASE}${b[2]}" autoplay muted loop playsinline controls preload="metadata"></video><figcaption>${inl(b[3])}</figcaption></figure>`,
  table: (b) => `<div class="cg-tw"><table class="cg-t"><thead><tr>${b[1].map((x) => `<th>${inl(x)}</th>`).join('')}</tr></thead><tbody>${b[2].map((r, ri) => `<tr style="--r:${Math.min(ri, 12)}">${r.map((x) => `<td class="${NUM.test(x) ? 'n' : ''}">${inl(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`,
  fig: (b, o) => { const real = b[1].includes('class="cgx'), conn = real || b[1].includes('fill="#F5F2FB"'); figN++;
    return `<figure class="cg-fig${conn ? ' conn' : ''}${real ? ' real' : ''}">${o.mode === 'print' || real ? b[1] : conn ? live(b[1]) : draw(b[1])}<figcaption><span>${o.mode === 'print' ? `<b>Figure ${figN}.</b> ` : ''}${inl(b[2])}</span>${conn && o.mode !== 'print' ? `<button type="button" class="cg-pp" data-cgp aria-pressed="false">${I('pause')}<span>Pause</span></button>` : ''}</figcaption></figure>`; },
};
const body = (t, o) => `<div class="cg-take">${I('flag')}<div><b class="cg-tagl">Remember</b>${inl(t.take || '')}</div></div>` + t.blocks.map((b, i) => (BLK[b[0]]?.(b, o) ?? '').replace(/^<(\w+)/, `<$1 style="--k:${Math.min(i, 12)}"`)).join('');
const head = (t) => `<span class="cg-ico">${I(t.icon)}</span><span class="cg-tt"><b>${esc(t.title)}</b><small>${esc(t.sub)}</small><em>${inl(t.key || '')}</em></span>`;
const card = (t, k, acc) => // print / legacy
  `<details class="cg-card" style="--k:${Math.min(k, 9)};--acc:${acc}" data-id="${esc(t.id)}"><summary>${head(t)}<span class="cg-chev">${I('chev')}</span></summary><div class="cg-body">${body(t, { mode: 'screen' })}</div></details>`;

// ---------------------------------------------------------------- whole guide
const ST = { tab: 'tests', grp: 'primary' };
export function renderGuide(L, o = {}) { BASE = o?.dl?.base || '';
  figN = 0;
  if (o.mode === 'print') {
    const toc = L.tabs.map((t) => `<div class="cg-toc-t" style="--acc:${ACC[t.id] || '#17263A'}"><b>${esc(t.label)}</b>${t.groups.flatMap((g) => g.items).map((it) => `<div class="cg-toc-i"><span>${esc(it.title)}</span><em>${inl(it.key || '')}</em></div>`).join('')}</div>`).join('');
    const chapters = L.tabs.map((t) => `<section class="cg-ch" style="--acc:${ACC[t.id] || '#17263A'}"><h3 class="cg-ch-h">${esc(t.label)}</h3>${t.groups.map((g) => `${g.label ? `<div class="cg-grp">${esc(g.label)}</div>` : ''}${g.items.map((it) => `<article class="cg-card open"><div class="cg-sum">${head(it)}</div><div class="cg-body">${body(it, o)}</div></article>`).join('')}`).join('')}</section>`).join('');
    return `<div class="cg print">${hero(L, {})}${limits(L)}<section class="cg-toc"><h3>Inside this guide</h3>${toc}<p class="cg-src">${esc(L.note)}</p></section>${chapters}<p class="cg-src">${esc(L.note)}</p></div>`;
  }
  return `<div class="cg lx" data-cg>${hero(L, o)}${limits(L)}<div class="lx-g" data-lx></div><p class="cg-src">${esc(L.note)}</p></div>`;
}
// ---------------------------------------------------------------- lesson viewer: syllabus + one lesson at a time
const LK = 'ehv-ctlit-v2';
const lget = () => { try { return JSON.parse(localStorage.getItem(LK)) || {}; } catch { return {}; } };
const lset = (v) => { try { localStorage.setItem(LK, JSON.stringify(v)); } catch { } };
function lessons(L) {
  const out = []; L.tabs.forEach((t, ci) => { let n = 0; const tot = t.groups.reduce((a, g) => a + g.items.length, 0);
    t.groups.forEach((g) => g.items.forEach((it) => out.push({ it, t, g, ci, n: ++n, tot, acc: ACC[t.id] || '#17263A' }))); });
  return out;
}
function syllabus(L, X, cur, seen) {
  return L.tabs.map((t, ci) => { const mine = X.filter((x) => x.ci === ci), open = mine.includes(cur), done = mine.filter((x) => seen.has(x.it.id)).length;
    let lastG = null;
    return `<details class="lx-ch" style="--acc:${ACC[t.id] || '#17263A'}" ${open ? 'open' : ''}><summary><span class="lx-cn">${ci + 1}</span><span class="lx-ct"><b>${esc(t.label)}</b><small>${done}/${mine.length} read</small></span><i class="lx-cp" style="--p:${(done / mine.length * 100).toFixed(0)}%"></i></summary><ol class="lx-ls">${mine.map((x) => {
      const gh = x.g.label && x.g !== lastG ? `<li class="lx-gh">${esc(x.g.label)}</li>` : ''; lastG = x.g;
      return gh + `<li><button type="button" data-lxi="${esc(x.it.id)}" class="${x === cur ? 'on' : ''} ${seen.has(x.it.id) ? 'seen' : ''}" ${x === cur ? 'aria-current="step"' : ''}><span class="lx-dot">${seen.has(x.it.id) ? I('check') : x.n}</span><span>${esc(x.it.title)}</span></button></li>`; }).join('')}</ol></details>`; }).join('');
}
function lessonHTML(x, X, i) {
  const prv = X[i - 1], nxt = X[i + 1], it = x.it;
  const nav = (y, d) => y ? `<button type="button" class="lx-go ${d}" data-lxi="${esc(y.it.id)}" style="--acc:${y.acc}">${d === 'prev' ? I('chev', 'l') : ''}<span><small>${d === 'prev' ? 'Previous' : y.ci !== x.ci ? 'Next chapter · ' + esc(y.t.label) : 'Next lesson'}</small><b>${esc(y.it.title)}</b></span>${d === 'next' ? I('chev', 'r') : ''}</button>` : '<span></span>';
  return `<article class="lx-les" style="--acc:${x.acc}">
    <header class="lx-h"><div class="lx-crumb"><span class="lx-ico">${I(it.icon)}</span><span>Chapter ${x.ci + 1} · ${esc(x.t.label)}${x.g.label ? ' · ' + esc(x.g.label) : ''}</span><b>Lesson ${x.n} of ${x.tot}</b></div>
      <h3>${esc(it.title)}</h3><p class="lx-sub">${esc(it.sub)}</p>${it.key ? `<div class="lx-key"><span>In one line</span><p>${inl(it.key)}</p></div>` : ''}
      <div class="lx-bar" aria-hidden="true"><i style="--p:${(x.n / x.tot * 100).toFixed(1)}%"></i></div></header>
    <div class="lx-body cg-body">${it.blocks.map((b, k) => (BLK[b[0]]?.(b, { mode: 'screen' }) ?? '').replace(/^<(\w+)/, `<$1 style="--k:${Math.min(k, 12)}"`)).join('')}</div>
    ${it.take ? `<aside class="lx-take">${I('flag')}<div><b>Teacher's note</b><p>${inl(it.take)}</p></div></aside>` : ''}
    <nav class="lx-nav" aria-label="Lessons">${nav(prv, 'prev')}${nav(nxt, 'next')}</nav></article>`;
}
function pane(root, L, id, dir = 0) {
  const X = lessons(L), st = lget(), seen = new Set(st.seen || []);
  let i = X.findIndex((x) => x.it.id === (id || st.at)); if (i < 0) i = 0;
  const x = X[i]; seen.add(x.it.id); lset({ at: x.it.id, seen: [...seen] });
  const g = root.querySelector('[data-lx]'), first = !g.dataset.on; g.dataset.on = '1';
  const pct = Math.round(seen.size / X.length * 100);
  if (first) g.innerHTML = `<aside class="lx-rail"><div class="lx-rh"><b>Syllabus</b><span class="lx-pc"><i style="--p:${pct}%"></i><em>${seen.size}/${X.length} lessons read</em></span></div><div class="lx-syl"></div></aside>
    <div class="lx-main"><div class="lx-stage"></div></div>`;
  if (first) g.insertAdjacentHTML('afterbegin', '<button type="button" class="lx-mob" data-lxsyl aria-expanded="false"></button>');
  g.querySelector('.lx-syl').innerHTML = syllabus(L, X, x, seen);
  g.querySelector('.lx-pc').innerHTML = `<i style="--p:${pct}%"></i><em>${seen.size}/${X.length} lessons read</em>`;
  g.querySelector('[data-lxsyl]').innerHTML = `<span class="lx-cn" style="--acc:${x.acc}">${x.ci + 1}</span><span><small>${esc(x.t.label)} · lesson ${x.n} of ${x.tot}</small><b>${esc(x.it.title)}</b></span>${I('chev')}`;
  const stage = g.querySelector('.lx-stage');
  stage.innerHTML = lessonHTML(x, X, i);
  const les = stage.firstElementChild; les.classList.add(dir > 0 ? 'in-r' : dir < 0 ? 'in-l' : 'in-0');
  wireSim(stage); wirePcalc(stage);
  if (!first && dir) { const top = g.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hdr-h')) || 72) - 8; if (scrollY > top) scrollTo({ top, behavior: RM() ? 'auto' : 'smooth' }); }
}
function wireLessons(g, L) {
  g.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-lxi]');
    if (b) { const X = lessons(L), a = X.findIndex((x) => x.it.id === lget().at), z = X.findIndex((x) => x.it.id === b.dataset.lxi); g.querySelector('[data-lx]').classList.remove('syl-open'); g.querySelector('[data-lxsyl]').setAttribute('aria-expanded', 'false'); pane(g, L, b.dataset.lxi, Math.sign(z - a) || 1); return; }
    const m = ev.target.closest('[data-lxsyl]'); if (m) { const o = g.querySelector('[data-lx]').classList.toggle('syl-open'); m.setAttribute('aria-expanded', String(o)); if (o) m.scrollIntoView({ block: 'start', behavior: RM() ? 'auto' : 'smooth' }); }
  });
  g.addEventListener('keydown', (ev) => { if (!ev.target.closest('.lx-les') || /INPUT|SELECT|TEXTAREA/.test(ev.target.tagName)) return;
    if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') { const btn = g.querySelector(`.lx-go.${ev.key === 'ArrowRight' ? 'next' : 'prev'}`); if (btn) { ev.preventDefault(); btn.click(); } } });
}
function countUp(root) {
  root.querySelectorAll('[data-count]').forEach((b) => { const n = +b.dataset.count; if (!n || RM()) return; const t0 = performance.now(), d = 1100;
    const f = (t) => { const k = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - k, 3); b.textContent = Math.round(n * e); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); });
}
export function wireGuide(root, L) {
  const g = root.querySelector('[data-cg]') || root; if (!g || g.dataset.wired) return; g.dataset.wired = '1';
  pane(g, L); wireLessons(g, L);
  const go = () => { g.classList.add('in'); countUp(g); };
  if (typeof IntersectionObserver === 'function' && !RM()) { const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { go(); io.disconnect(); } }, { threshold: 0.15 }); io.observe(g); } else go();
  g.addEventListener('click', (ev) => { const b = ev.target.closest('[data-cgp]'); if (!b) return; const f = b.closest('figure'), p = !f.classList.contains('paused');
    f.classList.toggle('paused', p); b.setAttribute('aria-pressed', String(p)); b.innerHTML = `${I(p ? 'play' : 'pause')}<span>${p ? 'Play' : 'Pause'}</span>`; });
}
