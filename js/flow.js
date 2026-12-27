// Power flow through 400/220 kV Karjat for the home page, in voltage tiers: 400 kV (pink) on top,
// the 400/220/33 kV transformation in the middle, 220 kV (navy) below. Two drawings of the same
// network: across the page for desktops (.h) and top to bottom for phones (.v); CSS shows one.
// ICT conductors blend pink to navy through the transformer. Lines draw in when the diagram
// comes on screen, then bright beads travel in the direction of power (none with reduced motion).
// Line lengths: distance-relay setting sheet. DOC (date of commissioning): 5-year loading sheet.

const still = () => { const m = document.documentElement.dataset.thMotion; if (m === 'on') return false; if (m === 'none') return true; return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; };
const FEED = [['Ahilyanagar', '79.6 km', '07.09.2022', '205'], ['Bhose', '40.7 km', '07.09.2022', '206'], ['Shirsuphal', '39.81 km', '23.08.2024', '209'], ['Bhigwan', '19.84 km', '23.08.2024', '210'], ['Jeur Ckt I', '50.69 km', '29.10.2024', '211'], ['Jeur Ckt II', '50.69 km', '29.10.2024', '212']];
const ICTS = [['ICT 3', 'proposed', 'p', '#/eq/409'], ['ICT 2', '501 MVA', '', '#/eq/ICT2'], ['ICT 1', '501 MVA', '', '#/eq/ICT1'], ['Spare ICT', '167 MVA 1-ph', 's', '#/eq/SPARE_ICT']];
const KV = { p: 'var(--kv400)', n: 'var(--kv220)', g: 'var(--kv33)' };

function kit(id) {
  let d = 0, gid = 0, gd = '';
  const defs = () => `<defs>${['p', 'n'].map(k => `<marker id="${id}h${k}" viewBox="0 0 14 14" refX="11" refY="7" markerWidth="14" markerHeight="14" markerUnits="userSpaceOnUse" orient="auto"><path d="M1 1.5 L13 7 L1 12.5 L4.5 7 Z" style="fill:${KV[k]}"/></marker>`).join('')}
    <marker id="${id}hx" viewBox="0 0 14 14" refX="11" refY="7" markerWidth="14" markerHeight="14" markerUnits="userSpaceOnUse" orient="auto"><path d="M1 1.5 L13 7 L1 12.5 L4.5 7 Z" style="fill:var(--kv400)" opacity=".45"/></marker>
    <radialGradient id="${id}bd"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>${gd}</defs>`;
  const grad = (y1, y2) => { const g = `${id}g${++gid}`; gd += `<linearGradient id="${g}" gradientUnits="userSpaceOnUse" x1="0" y1="${y1}" x2="0" y2="${y2}"><stop offset="0" style="stop-color:var(--kv400)"/><stop offset="1" style="stop-color:var(--kv220)"/></linearGradient>`; return `url(#${g})`; };
  // live conductor: soft halo, drawn core with a notched arrowhead, beads travelling along it
  const wire = (p, stroke, head, o = {}) => {
    const w = o.w || 4, prop = o.prop;
    let s = `<path class="pf3-halo" d="${p}" style="stroke:${stroke};stroke-width:${w + 8}px"${prop ? ' opacity="0"' : ''}/>`;
    s += `<path class="pf3-w${prop ? ' prop' : ''}" d="${p}"${prop ? '' : ' pathLength="1"'} style="stroke:${stroke};stroke-width:${w}px;--d:${d++}" marker-end="url(#${id}${prop ? 'hx' : head})"/>`;
    if (!prop && !still()) { const dur = o.dur || 2.4; for (let k = 0; k < 3; k++) { const b = `-${((k / 3) * dur + (o.ph || 0)).toFixed(2)}s`;
      s += `<circle class="pf3-b" r="${w * .95}" fill="url(#${id}bd)"><animateMotion dur="${dur}s" begin="${b}" repeatCount="indefinite" path="${p}"/></circle><circle class="pf3-b" r="${w * .45}" fill="#fff"><animateMotion dur="${dur}s" begin="${b}" repeatCount="indefinite" path="${p}"/></circle>`; } }
    return s;
  };
  // station card: accent bar on the left, title and up to three facts, centred
  const card = (x, y, w, h, k, title, lines, o = {}) => {
    const ts = o.ts || 19, ls = o.ls || 15, gap = ls + 6, n = lines.length, top = y + h / 2 - (ts + n * gap) / 2 + ts * .82, cx = x + w / 2 + 3;
    const body = `<rect class="pf3-c ${k}" x="${x}" y="${y}" width="${w}" height="${h}" rx="14"/><rect class="pf3-bar ${k}" x="${x}" y="${y + 10}" width="5" height="${h - 20}" rx="2.5"/>`
      + `<text class="pf3-t${k === 'x' ? ' mu' : ''}" x="${cx}" y="${top}" text-anchor="middle" style="font-size:${ts}px">${title}</text>`
      + lines.map((l, i) => `<text class="pf3-s${i === 0 && o.hi ? ' ' + o.hi : ''}" x="${cx}" y="${top + 6 + (i + 1) * gap}" text-anchor="middle" style="font-size:${ls}px">${l}</text>`).join('');
    return `<g class="pf3-n" style="--d:${d++}">${o.href ? `<a href="${o.href}">${body}</a>` : body}</g>`;
  };
  const ict = (x, y, name, sub, kind, href, o = {}) => {
    const r = o.r || 13, prop = kind === 'p', ns = o.ns || 17, ss = o.ss || 14, gx = o.gap || 10;
    const sym = `<circle class="w400" cx="${x}" cy="${y - r * .65}" r="${r}"/><circle class="w220" cx="${x}" cy="${y + r * .65}" r="${r}"/><circle class="w33" cx="${x - r * 1.8}" cy="${y}" r="${r * .48}"/>`;
    return `<g class="pf3-n pf3-ict${prop ? ' prop' : ''}" style="--d:${d++}"><a href="${href}">${sym}<text class="pf3-t" x="${x + r + gx}" y="${y - 2}" style="font-size:${ns}px">${name}</text><text class="pf3-s" x="${x + r + gx}" y="${y + ss + 3}" style="font-size:${ss}px">${sub}</text></a></g>`;
  };
  const band = (x, y, w, h, k, t, s = 15) => `<rect class="pf3-band ${k}" x="${x}" y="${y}" width="${w}" height="${h}" rx="18"/><rect class="pf3-bar ${k}" x="${x}" y="${y + 14}" width="5" height="${h - 28}" rx="2.5"/><text class="pf3-bt ${k}" x="${x + 20}" y="${y + 27}" style="font-size:${s}px">${t}</text>`;
  const txt = (x, y, t, cls, s, a = 'start') => `<text class="${cls}" x="${x}" y="${y}" text-anchor="${a}" style="font-size:${s}px">${t}</text>`;
  const bus = (p, k, w = 7) => `<path class="pf3-bus ${k}" d="${p}" pathLength="1" style="stroke-width:${w}px;--d:${d++}"/><path class="pf2-sh" d="${p}" pathLength="1"/>`;
  return { wire, card, ict, band, txt, bus, grad, defs };
}

function horizontal() {
  const K = kit('pfh'); let g = '';
  g += K.band(16, 16, 1168, 316, 'p', '400 kV') + K.band(16, 346, 1168, 176, 't', '400/220/33 kV transformation') + K.band(16, 536, 1168, 268, 'n', '220 kV');
  g += K.card(40, 50, 270, 70, 'p', 'MSPGCL Parli', ['generation, fed at Girawali'], { ts: 18, ls: 14.5 });
  g += K.wire('M175 120 V154', KV.p, 'hp', { w: 3.4, dur: 1.4 });
  g += K.card(40, 156, 270, 150, 'p', '400 kV Girawali S/S', ['Ckt I & II, 214.6 km each', 'DOC 11.01.2022 (Ckt I)', 'DOC 29.01.2022 (Ckt II)'], { hi: 'k400', href: '#/eq/404' });
  g += K.card(890, 40, 270, 90, 'x', '765/400 kV Pune East', ['proposed, 2 circuits', 'bays 412 and 415'], { ts: 17.5, ls: 14.5, href: '#/eq/412' });
  g += K.card(890, 156, 270, 150, 'p', '400 kV Lonikand-2 S/S', ['Ckt I & II, 85.4 km each', 'DOC 11.01.2022 (Ckt I)', 'DOC 29.01.2022 (Ckt II)'], { hi: 'k400', href: '#/eq/410' });
  g += `<g class="pf3-n hub" style="--d:3"><a href="#/sld"><rect class="pf3-c hub" x="370" y="100" width="460" height="184" rx="18"/>` + K.txt(600, 138, '400/220 kV Karjat S/S', 'pf3-t', 22, 'middle') + `</a></g>`;
  g += K.bus('M400 162 H800', 'p') + `<path class="pf3-bus p b2" d="M400 178 H800" style="stroke-width:7px"/>`;
  g += K.txt(600, 212, 'Bus-I and Bus-II, one-and-a-half breaker', 'pf3-s ink', 15.5, 'middle') + K.txt(600, 236, '5 diameters, 125 MVAr bus reactor', 'pf3-s ink', 15.5, 'middle') + K.txt(600, 262, 'S/s and ICTs DOC 11.01.2022', 'pf3-s', 14.5, 'middle');
  g += K.wire('M310 214 H366', KV.p, 'hp', { dur: 1.5 }) + K.wire('M310 248 H366', KV.p, 'hp', { dur: 1.5, ph: .5 });
  g += K.wire('M830 214 H886', KV.p, 'hp', { dur: 1.5 }) + K.wire('M830 248 H886', KV.p, 'hp', { dur: 1.5, ph: .5 });
  g += K.wire('M890 66 H740 V96', KV.p, 'hp', { prop: 1 }) + K.wire('M890 112 H834', KV.p, 'hp', { prop: 1 });
  const X = [410, 560, 710, 860];
  ICTS.forEach(([n, s, k, href], i) => { g += K.wire(`M${X[i]} 284 V586`, K.grad(320, 560), 'hn', { prop: k === 'p', w: 5, dur: 2.6, ph: i * .3 }); });
  ICTS.forEach(([n, s, k, href], i) => { g += K.ict(X[i], 432, n, s, k, href); });
  g += K.txt(884, 482, 'Kept charged as RRS spare,', 'pf3-s rrs', 15) + K.txt(884, 502, 'replaces any ICT phase in an emergency', 'pf3-s rrs', 15);
  g += `<circle class="w33 pf3-key" cx="1010" cy="380" r="6.5"/>` + K.txt(1026, 386, '33 kV tertiary', 'pf3-s k33', 15);
  g += K.bus('M50 590 H1150', 'n') + K.txt(1150, 574, '220 kV bus: Main-I, Main-II and transfer', 'pf3-bt n', 15, 'end');
  FEED.forEach(([n, km, doc, bay], i) => { const x = 116 + i * 194; g += K.wire(`M${x} 590 V640`, KV.n, 'hn', { w: 3.4, dur: 1.5, ph: i * .2 }) + K.card(x - 91, 644, 182, 140, 'n', n, ['220 kV line', km, 'DOC ' + doc], { href: '#/eq/' + bay }); });
  return `<svg class="pf2 h" viewBox="0 0 1200 820" role="img" aria-label="Power flow through 400/220 kV Karjat substation">${K.defs()}${g}</svg>`;
}

function vertical() {
  const K = kit('pfv'); let g = '';
  g += K.band(6, 6, 408, 556, 'p', '400 kV', 16) + K.band(6, 574, 408, 276, 't', '400/220/33 kV', 16) + K.band(6, 862, 408, 594, 'n', '', 16);
  g += K.card(24, 40, 240, 62, 'p', 'MSPGCL Parli', ['generation'], { ts: 19, ls: 15.5 });
  g += K.card(276, 40, 124, 128, 'x', 'Pune East', ['765/400 kV', 'proposed', '2 circuits'], { ts: 17.5, ls: 15, href: '#/eq/412' });
  g += K.wire('M144 102 V126', KV.p, 'hp', { w: 3, dur: 1.2 });
  g += K.card(24, 128, 240, 132, 'p', 'Girawali S/S', ['400 kV, 214.6 km', 'DOC 11.01.2022 (I)', 'DOC 29.01.2022 (II)'], { ts: 19.5, ls: 16, hi: 'k400', href: '#/eq/404' });
  g += K.wire('M114 260 V300', KV.p, 'hp', { dur: 1.3 }) + K.wire('M174 260 V300', KV.p, 'hp', { dur: 1.3, ph: .4 });
  g += K.wire('M338 168 V286 H300 V300', KV.p, 'hp', { prop: 1 });
  g += `<g class="pf3-n hub" style="--d:3"><a href="#/sld"><rect class="pf3-c hub" x="24" y="304" width="376" height="128" rx="16"/>` + K.txt(212, 336, 'Karjat S/S, 400/220 kV', 'pf3-t', 21, 'middle') + `</a></g>`;
  g += K.bus('M48 356 H376', 'p', 6) + `<path class="pf3-bus p b2" d="M48 370 H376" style="stroke-width:6px"/>`;
  g += K.txt(212, 398, '1½ breaker, 5 diameters', 'pf3-s ink', 16, 'middle') + K.txt(212, 420, '125 MVAr reactor, DOC 11.01.2022', 'pf3-s', 15, 'middle');
  g += K.wire('M60 432 V466', KV.p, 'hp', { dur: 1.3 }) + K.wire('M100 432 V466', KV.p, 'hp', { dur: 1.3, ph: .4 });
  g += K.card(24, 470, 180, 108, 'p', 'Lonikand-2 S/S', ['400 kV, 85.4 km', 'DOC 11 & 29.01.2022'], { ts: 18.5, ls: 15, hi: 'k400', href: '#/eq/410' });
  const TOP = [238, 290, 342, 388], X = [40, 142, 244, 346];
  ICTS.forEach(([n, s, k], i) => { g += K.wire(`M${TOP[i]} 432 V600 C${TOP[i]} 640 ${X[i]} 630 ${X[i]} 670 V924`, K.grad(470, 920), 'hn', { prop: k === 'p', w: 3.8, dur: 3, ph: i * .3 }); });
  ICTS.forEach(([n, s, k, href], i) => { g += K.ict(X[i], 724, n.replace(' ICT', ''), k === 's' ? '167 MVA' : s, k, href, { r: 11, ns: 17, ss: 13, gap: 5 }); });
  g += K.txt(54, 796, '33 kV tertiary', 'pf3-s k33', 15);
  g += K.bus('M30 928 H390', 'n', 6) + K.txt(24, 958, '220 kV bus', 'pf3-bt n', 16) + K.txt(224, 958, 'Main-I, II, transfer', 'pf3-s', 14.5);
  g += `<path class="pf3-bus n" d="M210 928 V1340" style="stroke-width:6px"/>`;
  FEED.forEach(([n, km, doc, bay], i) => { const left = i % 2 === 0, r = Math.floor(i / 2), y = 976 + r * 136, bx = left ? 18 : 244;
    g += K.wire(left ? `M207 ${y + 58} H${bx + 162}` : `M213 ${y + 58} H${bx - 4}`, KV.n, 'hn', { w: 3, dur: 1.2, ph: i * .2 }) + K.card(bx, y, 158, 116, 'n', n, [km, 'DOC ' + doc], { ts: 19, ls: 16, href: '#/eq/' + bay }); });
  g += K.txt(20, 1478, 'Spare: 167 MVA unit kept charged', 'pf3-s rrs', 16) + K.txt(20, 1500, 'as RRS spare, replaces any ICT phase', 'pf3-s rrs', 16) + K.txt(20, 1522, 'in an emergency', 'pf3-s rrs', 16);
  return `<svg class="pf2 v" viewBox="0 0 420 1536" role="img" aria-label="Power flow through 400/220 kV Karjat substation, top to bottom">${K.defs()}${g}</svg>`;
}

export const KV_KEY = `<div class="kv-key" aria-label="Colour key"><span class="k400"><i></i>400 kV</span><span class="k220"><i></i>220 kV</span><span class="k33"><i></i>33 kV</span><span class="kp"><i></i>Proposed</span></div>`;

export function flowDiagram() {
  return `<div class="pf2-wrap">${horizontal()}${vertical()}</div>${KV_KEY}`;
}
