// Single-line diagrams (IEC 60617-style symbols) for Karjat:
//   400 kV — one-and-a-half breaker scheme, 5 diameters between Bus-I and Bus-II
//   220 kV — double main bus + transfer bus, with bus coupler (207) and TBC (208)
// 400 kV is drawn twice: across the page for desktops (.h, Dia 5 on the left, Dia 1 and the
// spare ICT on the right, as at site) and top to bottom for phones (.v). Lines, the reactor and
// the ICTs leave the dashed yard fence, hopping over the bus they cross. 220 kV keeps one wide
// drawing that scrolls sideways on phones. Conductors carry the voltage colour
// (400 kV pink, 220 kV navy, 33 kV green). Breaker boxes are coloured by CB test health,
// feeder dots by CT / LA health, transformer and reactor outlines by their own health.
// A light runs along each feeder in the direction of power. Everything is a link.
import { DB, unitName, bayRaw } from './data.js?v=20261228.1748';
import { unitStatus, worst } from './rules.js?v=20261228.1748';
import { esc } from './ui.js?v=20261228.1748';

const has = (u, ts) => DB.records.some(r => r.unit === u && ts.includes(r.t));
const st = (u, ts) => has(u, ts) ? worst(ts.map(t => unitStatus(u, t))) : 'none';
const short = (u) => (bayRaw(u) || '').replace(/^\d+\s*kV\s*/i, '').replace(/KARJAT\s*-\s*/i, '').replace(/\s*\(.*\)\s*/, '').replace(/400\/220 kV|501 MVA|125 MVAr/gi, '').trim();
const isFuture = (u) => /FUTURE/i.test(bayRaw(u));
let D = 0;                                              // reveal order inside one drawing
const dd = () => `style="--d:${D++}"`;

function cb(x, y, u, label) {
  const s = st(u, ['cb_crm', 'cb_timing', 'sf6']);
  return `<a href="#/eq/${u}" class="cb st-${s}${isFuture(u) ? ' fut' : ''}" ${dd()} aria-label="Breaker ${u}, ${esc(bayRaw(u))}"><title>Bay ${u} CB, ${esc(bayRaw(u))}: ${s === 'none' ? 'no CB test data' : 'CB tests ' + s}</title>
    <rect x="${x - 17}" y="${y - 13}" width="34" height="26"/><text x="${x}" y="${y + 3.5}" text-anchor="middle">${label || u}</text></a>`;
}
function feederDot(x, y, u) {
  const s = st(u, ['ct', 'la']);
  const col = { critical: 'var(--crit)', alert: 'var(--alert)', watch: 'var(--watch)', ok: 'var(--ok)', info: 'var(--info)', none: 'var(--line-2)' }[s];
  return `<circle class="fd" cx="${x}" cy="${y}" r="4.2" fill="${col}"><title>Bay ${u} CT / LA: ${s}</title></circle>`;
}
// transformer: two windings, first one tinted for the side it touches first; v = drawn downwards
function tf(x, y, unit, { v = false, first = 400, none = false } = {}) {
  const s = none ? 'none' : unitStatus(unit), [a, b] = first === 400 ? ['w400', 'w220'] : ['w220', 'w400'];
  const p1 = v ? [x, y + 12] : [x + 12, y], p2 = v ? [x, y + 26] : [x + 26, y];
  return `<a href="#/eq/${unit}" class="tf" ${dd()}><title>${esc(unitName(unit))}: ${s}</title><circle class="eq-${s} ${a}" cx="${p1[0]}" cy="${p1[1]}" r="10"/><circle class="eq-${s} ${b}" cx="${p2[0]}" cy="${p2[1]}" r="10"/></a>`;
}
function reactor(x, y, unit, v = false) {
  const s = unitStatus(unit), c = v ? [x, y + 14] : [x + 14, y];
  const d = v ? `M${x} ${y + 3} v11 h11` : `M${x + 3} ${y} h11 v-11`;
  return `<a href="#/eq/${unit}" class="tf" ${dd()}><title>${esc(unitName(unit))}: ${s}</title><circle class="eq-${s} w400" cx="${c[0]}" cy="${c[1]}" r="11"/><path class="eq-${s}" d="${d}" stroke-width="1.8" fill="none"/></a>`;
}
const flow = (d, kv, rev) => `<path class="flow k${kv}${rev ? ' rev' : ''}" d="${d}"/>`;
const busL = (d, kv, cls = '') => `<path class="bus k${kv} ${cls}" d="${d}" pathLength="1"/><path class="bus-sh k${kv}" d="${d}" pathLength="1"/>`;
const svg = (cls, w, h, label, g) => `<svg class="sld ${cls}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}">${g}</svg>`;
const yard = (x, y, w, h, t, tx, ty, ta) => `<rect class="yard" x="${x}" y="${y}" width="${w}" height="${h}" rx="14"/><text class="lbl-s yard-t" x="${tx}" y="${ty}" text-anchor="${ta}">${t}</text>`;
// pink → navy across a transformer, in user space so straight conductors still paint
const grad = (id, x1, y1, x2, y2, a = 400, b = 220) => `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><stop offset="0" style="stop-color:var(--kv${a})"/><stop offset="1" style="stop-color:var(--kv${b})"/></linearGradient></defs>`;
const tower = (x, y, kv, dir = -1) => `<path class="twr k${kv}" d="M${x - 9} ${y} L${x} ${y + dir * 22} L${x + 9} ${y} M${x - 6} ${y + dir * 7} H${x + 6} M${x - 3.5} ${y + dir * 14} H${x + 3.5} M${x - 9} ${y} L${x + 4} ${y + dir * 11} M${x + 9} ${y} L${x - 4} ${y + dir * 11}"/>`;
const towerH = (x, y, kv, dir = -1) => `<path class="twr k${kv}" d="M${x} ${y - 9} L${x + dir * 22} ${y} L${x} ${y + 9} M${x + dir * 7} ${y - 6} V${y + 6} M${x + dir * 14} ${y - 3.5} V${y + 3.5} M${x} ${y - 9} L${x + dir * 11} ${y + 4} M${x} ${y + 9} L${x + dir * 11} ${y - 4}"/>`;
const iso = (x, y, kv, v = true) => `<path class="wire k${kv}" d="${v ? `M${x} ${y - 8} v3 M${x} ${y + 8} v-3 M${x - 5} ${y - 4} L${x + 5} ${y + 5}` : `M${x - 8} ${y} h3 M${x + 8} ${y} h-3 M${x - 4} ${y + 5} L${x + 5} ${y - 5}`}"/>`;
const ctS = (x, y, kv) => `<circle class="ct k${kv}" cx="${x}" cy="${y}" r="5"/>`;
const node = (x, y, kv) => `<circle class="nd k${kv}" cx="${x}" cy="${y}" r="3.6"/>`;
const tfV = (x, y, unit, { none = false, first = 400 } = {}) => { const s = none ? 'none' : unitStatus(unit), [a, b] = first === 400 ? ['w400', 'w220'] : ['w220', 'w400'];
  return `<a href="#/eq/${unit}" class="tf" ${dd()}><title>${esc(unitName(unit))}: ${s}</title><circle class="eq-${s} ${a}" cx="${x}" cy="${y}" r="11"/><circle class="eq-${s} ${b}" cx="${x}" cy="${y + 15}" r="11"/></a>`; };
const tfH = (x, y, unit, { none = false } = {}) => { const s = none ? 'none' : unitStatus(unit);
  return `<a href="#/eq/${unit}" class="tf" ${dd()}><title>${esc(unitName(unit))}: ${s}</title><circle class="eq-${s} w400" cx="${x}" cy="${y}" r="11"/><circle class="eq-${s} w220" cx="${x + 15}" cy="${y}" r="11"/></a>`; };
const react = (x, y) => { const s = unitStatus('BUS_REACTOR');
  return `<a href="#/eq/BUS_REACTOR" class="tf" ${dd()}><title>${esc(unitName('BUS_REACTOR'))}: ${s}</title><circle class="eq-${s} w400" cx="${x}" cy="${y}" r="12"/><path class="eq-${s} rx" d="M${x - 9} ${y} h9 v-9" fill="none" stroke-width="2"/></a>`; };
const lab = (u, x, y, t1, t2, o = {}) => `<a href="#/eq/${u}"><text class="lbl-b ${o.c1 || ''}" x="${x}" y="${y}" text-anchor="${o.a || 'start'}">${t1}</text>${t2 ? `<text class="lbl-s ${o.c2 || ''}" x="${x}" y="${y + (o.dy || 18)}" text-anchor="${o.a || 'start'}">${t2}</text>` : ''}</a>`;
const sub2 = (t) => t.replace(/_(\d)/g, '<tspan baseline-shift="sub" font-size="72%">$1</tspan>');

const DIAS = [['401', '402', '403'], ['404', '405', '406'], ['407', '408', '409'], ['410', '411', '412'], ['413', '414', '415']];
// line lengths: distance-relay setting sheet; DOC: 5-year loading sheet
const UP = { '401': ['Bus reactor', '125 MVAr, bay 401', 'Bus reactor'], '404': ['Girawali Ckt I', '400 kV line, 214.6 km', 'Girawali 1'], '407': ['Girawali Ckt II', '400 kV line, 214.6 km', 'Girawali 2'], '410': ['Lonikand 2 Ckt I', '400 kV line, 85.4 km', 'Lonikand_2 1'], '413': ['Lonikand 2 Ckt II', '400 kV line, 85.4 km', 'Lonikand_2 2'] };
const LO = { '403': ['ICT 1, 501 MVA', 'to 220 kV bay 204', 'ICT1'], '406': ['ICT 2, 501 MVA', 'to 220 kV bay 203', 'ICT2'], '409': ['ICT 3 (proposed)', 'to 220 kV bay 202', ''], '412': ['Pune East Ckt I', 'proposed line', ''], '415': ['Pune East Ckt II', 'proposed line', ''] };
const PROP = ['409', '412', '415'], IN400 = ['404', '407'];

function sld400h() {
  D = 0;
  const W = 1200, H = 684, b1 = 124, b2 = 494;
  let g = grad('g4h', 0, b2, 0, 600) + yard(24, 74, 1152, 470, '400 kV switchyard, Karjat', 1166, 64, 'end');
  g += busL(`M64 ${b1} H1150`, 400) + busL(`M64 ${b2} H1150`, 400);
  g += `<text class="busl k400" x="1150" y="${b1 - 12}" text-anchor="end">400 kV BUS-I</text><text class="busl k400" x="880" y="${b2 + 26}">400 kV BUS-II</text>`;
  [4, 3, 2, 1, 0].forEach((i, j) => {
    const d = DIAS[i], x = 150 + j * 190, yA = 180, yT = 309, yB = 438, fA = 244, fB = 374, ex = x - 40;
    g += `<path class="wire k400" d="M${x} ${b1} V${yA - 13} M${x} ${yA + 13} V${yT - 13} M${x} ${yT + 13} V${yB - 13} M${x} ${yB + 13} V${b2}"/>`;
    g += cb(x, yA, d[0]) + cb(x, yT, d[1]) + cb(x, yB, d[2]);
    g += `<text class="lbl-s" x="${x + 24}" y="${yA + 4}">Dia ${i + 1}</text><text class="lbl-s" x="${x + 24}" y="${yT + 4}">tie</text>` + node(x, fA, 400) + node(x, fB, 400);
    const u = d[0], [n1, n2] = UP[u], top = u === '401' ? 52 : 40;
    g += `<path class="wire k400 out" pathLength="1" d="M${x} ${fA} H${ex} V${b1 + 8} A8 8 0 0 1 ${ex} ${b1 - 8} V${top}"/>` + iso(ex, 212, 400) + ctS(ex, 170, 400) + feederDot(ex, 191, u);
    g += flow(`M${x} ${fA} H${ex} V${top}`, 400, IN400.includes(u));
    g += (u === '401' ? react(ex, 38) : tower(ex, 40, 400)) + lab(u, ex + 18, 30, n1, n2, { c1: 'k400' });
    const lo = d[2], [m1, m2, unit] = LO[lo], fut = PROP.includes(lo), isI = ['403', '406', '409'].includes(lo);
    g += `<g class="${fut ? 'fut' : ''}"><path class="wire ${isI && !fut ? 'gr' : 'k400'} out" pathLength="1" ${isI && !fut ? 'style="stroke:url(#g4h)"' : ''} d="M${x} ${fB} H${ex} V${b2 - 8} A8 8 0 0 0 ${ex} ${b2 + 8} V${isI ? 566 : 578}"/>` + iso(ex, 404, 400) + ctS(ex, 446, 400) + feederDot(ex, 425, lo);
    if (!fut) g += flow(`M${x} ${fB} H${ex} V566`, 400);
    if (isI) g += tfV(ex, 578, unit || 'ICT1', { none: fut }) + lab(lo, ex + 20, 590, m1, m2, { c2: 'k220' });
    else g += tower(ex, 600, 400) + lab(lo, ex + 16, 590, m1, m2, { c1: 'k400' });
    g += '</g>';
  });
  { const sx = 1110, s = unitStatus('SPARE_ICT');                       // spare ICT, bay 400: Bus-II Y-phase only, kept charged
    g += node(sx, b2, 400) + `<path class="wire gr out" pathLength="1" style="stroke:url(#g4h)" d="M${sx} ${b2} V566"><title>Bus-II Y-phase keeps the spare ICT charged</title></path>` + iso(sx, 520, 400) + flow(`M${sx} ${b2} V566`, 400) + feederDot(sx, 542, '400');
    g += tfV(sx, 578, 'SPARE_ICT') + `<a href="#/eq/400"><text class="lbl-b" x="${sx}" y="630" text-anchor="middle">Spare ICT</text><text class="lbl-s k220" x="${sx}" y="648" text-anchor="middle">167 MVA, Bus-II Y-ph</text><text class="lbl-s" x="${sx}" y="665" text-anchor="middle">charged RRS spare</text></a>`; }
  return svg('h', W, H, '400 kV one-and-a-half breaker single-line diagram', g);
}

function sld400v() {
  D = 0;
  const W = 420, B1 = 128, B2 = 292, y0 = 270, dy = 140, H = y0 + 5 * dy - 20;
  let g = grad('g4v', B2, 0, 330, 0) + yard(104, 70, 212, H - 96, '400 kV switchyard', 210, 40, 'middle');
  g += busL(`M${B1} 84 V${H - 40}`, 400) + busL(`M${B2} 84 V${H - 40}`, 400);
  g += `<text class="busl k400" x="${B1}" y="62" text-anchor="middle">BUS-I</text><text class="busl k400" x="${B2}" y="62" text-anchor="middle">BUS-II</text>`;
  { const y = 130;                                                            // spare ICT first, beside ICT 1
    g += node(B2, y, 400) + `<path class="wire gr out" pathLength="1" style="stroke:url(#g4v)" d="M${B2} ${y} H326"/>` + flow(`M${B2} ${y} H326`, 400) + tfH(338, y, 'SPARE_ICT');
    g += `<a href="#/eq/400"><text class="lbl-b" x="322" y="${y + 32}">Spare ICT</text><text class="lbl-s k220" x="322" y="${y + 50}">167 MVA, Y-ph</text></a><text class="lbl-s" x="282" y="${y - 14}" text-anchor="end">bay 400</text>`; }
  DIAS.forEach((d, r) => {
    const y = y0 + r * dy;
    g += `<path class="wire k400" d="M${B1} ${y} H${160 - 17} M${160 + 17} ${y} H${210 - 17} M${210 + 17} ${y} H${260 - 17} M${260 + 17} ${y} H${B2}"/>`;
    g += cb(160, y, d[0]) + cb(210, y, d[1]) + cb(260, y, d[2]);
    g += `<text class="lbl-s" x="210" y="${y - 60}" text-anchor="middle">Dia ${r + 1}</text><text class="lbl-s" x="210" y="${y + 28}" text-anchor="middle">tie</text>` + node(186, y, 400) + node(234, y, 400);
    const u = d[0], [n1, , sh] = UP[u], end = u === '401' ? 42 : 20;
    g += `<path class="wire k400 out" pathLength="1" d="M186 ${y} V${y - 30} H${B1 + 8} A8 8 0 0 0 ${B1 - 8} ${y - 30} H${end}"/>` + flow(`M186 ${y} V${y - 30} H${end}`, 400, IN400.includes(u)) + feederDot(186, y - 18, u);
    if (u === '401') g += react(28, y - 30) + lab(u, 10, y - 50, 'Bus reactor', '', { c1: 'k400' }) + `<text class="lbl-s" x="10" y="${y - 4}">125 MVAr</text>`;
    else g += `<path class="wire k400" d="M30 ${y - 36} L20 ${y - 30} L30 ${y - 24}"/>` + lab(u, 10, y - 40, sub2(sh), '', { c1: 'k400' }) + `<text class="lbl-s" x="10" y="${y - 12}">400 kV line</text>`;
    const lo = d[2], [m1, m2, unit] = LO[lo], fut = PROP.includes(lo), isI = ['403', '406', '409'].includes(lo);
    g += `<g class="${fut ? 'fut' : ''}"><path class="wire ${isI && !fut ? 'gr' : 'k400'} out" pathLength="1" ${isI && !fut ? 'style="stroke:url(#g4v)"' : ''} d="M234 ${y} V${y + 30} H${B2 - 8} A8 8 0 0 1 ${B2 + 8} ${y + 30} H${isI ? 326 : 398}"/>` + feederDot(234, y + 18, lo);
    if (!fut) g += flow(`M234 ${y} V${y + 30} H326`, 400);
    if (isI) g += tfH(338, y + 30, unit || 'ICT1', { none: fut }) + lab(lo, 322, y + 60, m1.replace(', 501 MVA', '').replace(' (proposed)', ''), fut ? 'proposed' : m2.replace(' bay', ''), { c2: 'k220' });
    else g += `<path class="wire k400" d="M388 ${y + 24} L398 ${y + 30} L388 ${y + 36}"/>` + lab(lo, 322, y + 54, m1.replace(' Ckt I', ' 1').replace(' Ckt II', ' 2').replace('1I', '2'), 'proposed line', { c1: 'k400' });
    g += '</g>';
  });
  return svg('v', W, H, '400 kV one-and-a-half breaker single-line diagram, top to bottom', g);
}

const BAYS220 = ['201', '202', '203', '204', '205', '206', '207', '208', '209', '210', '211', '212'];
const NM220 = { '201': ['Future bay 1', ''], '202': ['ICT 3', 'proposed'], '203': ['ICT 2', '← bay 406'], '204': ['ICT 1', '← bay 403'], '205': ['Ahilyanagar', '79.6 km'], '206': ['Bhose', '40.7 km'], '209': ['Shirsuphal', '39.81 km'], '210': ['Bhigwan', '19.84 km'], '211': ['Jeur Ckt I', '50.69 km'], '212': ['Jeur Ckt II', '50.69 km'] };
const ICT220 = { '202': 'ICT1', '203': 'ICT2', '204': 'ICT1' };

function sld220h() {
  D = 0;
  const W = 1190, H = 462, b1 = 60, b2 = 86, tb = 300, yc = 160, fy = 222, ex = 352;
  let g = grad('g2h', 0, tb, 0, 392, 220, 400) + yard(12, 26, 1166, 306, '220 kV switchyard, Karjat', 26, 18, 'start');
  g += busL(`M28 ${b1} H1160`, 220) + busL(`M28 ${b2} H1160`, 220) + `<path class="bus k220 tbus" d="M28 ${tb} H1160"/>`;
  g += `<text class="busl k220" x="28" y="${b1 - 10}">220 kV MAIN BUS-I</text><text class="busl k220" x="28" y="${b2 + 20}">MAIN BUS-II</text><text class="busl k220" x="28" y="${tb + 22}">TRANSFER BUS</text>`;
  BAYS220.forEach((u, i) => {
    const x = 166 + i * 88, fut = u === '201' || u === '202', isI = !!ICT220[u];
    if (u === '207') { g += `<path class="wire k220" d="M${x - 12} ${b1} V${yc} H${x - 17} M${x + 12} ${b2} V${yc} H${x + 17}"/>` + cb(x, yc, u) + `<text class="lbl-b" x="${x}" y="${yc + 34}" text-anchor="middle">Bus</text><text class="lbl-b" x="${x}" y="${yc + 49}" text-anchor="middle">coupler</text>`; return; }
    if (u === '208') { g += `<path class="wire k220" d="M${x - 6} ${b1} V${b2 + 26} M${x + 6} ${b2} V${b2 + 26} M${x - 6} ${b2 + 26} H${x + 6} M${x} ${b2 + 26} V${yc - 13} M${x} ${yc + 13} V${tb}"/>` + cb(x, yc, u) + `<text class="lbl-b" x="${x + 22}" y="${yc + 40}">TBC</text>`; return; }
    g += `<g class="${fut ? 'fut' : ''}"><path class="wire k220" d="M${x - 6} ${b1} V${b2 + 26} M${x + 6} ${b2} V${b2 + 26} M${x - 6} ${b2 + 26} H${x + 6} M${x} ${b2 + 26} V${yc - 13}"/>`;
    g += `<path class="wire ${isI && !fut ? 'gr' : 'k220'} out" pathLength="1" ${isI && !fut ? 'style="stroke:url(#g2h)"' : ''} d="M${x} ${yc + 13} V${tb - 8} A8 8 0 0 1 ${x} ${tb + 8} V${isI ? ex - 4 : ex}"/>`;
    g += `<path class="wire k220 byp" d="M${x} ${fy} H${x + 36} V${tb}"><title>Transfer-bus bypass isolator</title></path>` + node(x, fy, 220) + iso(x, yc + 40, 220) + cb(x, yc, u) + feederDot(x + 10, fy + 26, u);
    if (!fut) g += flow(`M${x} ${yc + 13} V${ex - 4}`, 220, isI);
    const [n1, n2] = NM220[u];
    if (isI) g += tfV(x, ex + 8, ICT220[u], { none: fut, first: 220 }) + lab(u, x, ex + 52, n1, n2, { a: 'middle', c2: 'k400' });
    else if (u === '201') g += `<text class="lbl-s" x="${x}" y="${ex + 18}" text-anchor="middle">${n1}</text>`;
    else g += tower(x, ex + 22, 220, -1) + lab(u, x, ex + 42, n1, n2, { a: 'middle', c1: 'k220' });
    g += '</g>';
  });
  return svg('h keep', W, H, '220 kV double main and transfer bus single-line diagram', g);
}

export const sld400 = () => sld400h() + sld400v();
export const sld220 = () => sld220h();

export const SLD_LEGEND = `<div class="sld-legend"><span class="kvl k400"><b></b>400 kV</span><span class="kvl k220"><b></b>220 kV</span><span class="kvl k33"><b></b>33 kV</span><span><i style="border-color:var(--ink-3);background:var(--panel)"></i>Healthy</span><span><i style="border-color:var(--watch);background:var(--watch-bg)"></i>Monitor</span><span><i style="border-color:var(--alert);background:var(--alert-bg)"></i>Planned action</span><span><i style="border-color:var(--crit);background:var(--crit-bg)"></i>Priority action</span><span><i style="border-color:var(--line-2);border-style:dashed;background:var(--panel-3)"></i>Proposed / no data</span><span><svg width="10" height="10"><circle cx="5" cy="5" r="4" fill="var(--ok)"/></svg>CT / LA health</span></div>`;
