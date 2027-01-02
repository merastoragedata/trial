// Test-page sections: FY cards, parameter ranking, yearly progress, sequence-wise
// results (all-time + latest) with colour rules and historic graphs, element / bay
// pop-ups, norms drawer and admin cell editing.
import { abbr, bay2, bay2Lines } from './data.js?v=20270102.0438';
import { DB, TESTS, recs, groupBy, unitName, bayTitle, kvOf, isTF, fmt, fmtDate, sortUnits, done, years, addMonths, toDate, population, refresh, ELEM, codOf, VIEW, setTestVoltage, TANT } from './data.js?v=20270102.0438';
import { findingsFor, LIM, SEV, SEV_LABEL, statusOf, worst, laWindow, oltcCorrelation, shortUnit, intervalMonths, dueFrom, codDue, elemDue, lastRowDate, schedule, oltcHeld, oltcRemark } from './rules.js?v=20270102.0438';
import { esc, chem, pill, phase, $, $$, thirds, axisPref, tickTxt, thirdsAxis, lineChart, bandsFrom, PHASE_COLOR, circularBtn, modal, avgRefs, niceStep, trendLine } from './ui.js?v=20270102.0438';
import { isAdmin, isMaster, toggleAdmin, setCell, addRow, deleteNewRow, targets, setTarget, viewPref, setViewPref, setCod } from './edit.js?v=20270102.0438';
import { art } from './art.js?v=20270102.0438';
import { oltcBar, wireOltc } from './pages.js?v=20270102.0438';
import { bushingSrChip, bushingFactory, cbInfo, ctInfo, ctSerial, ctNameplateSection, nameplateSection, wireNameplates } from './nameplate.js?v=20270102.0438';
import { dgaAnalysis } from './dga.js?v=20270102.0438';
import { shareButtons, wireShare } from './report.js?v=20270102.0438';
import { sapSection, sapChip } from './sap.js?v=20270102.0438';
import { IC } from './icons.js?v=20270102.0438';
import { ctLiterature, wireCtLiterature } from './ctlit.js?v=20270102.0438';
import { literature, wireLiterature } from './litbook.js?v=20270102.0438';
import { detailChips, wireDetailChips } from './eqdetails.js?v=20270102.0438';
import { WORKS } from './works.js?v=20270102.0438';
import { resetOf } from './resets.js?v=20270102.0438';

/** Overdue elements of a test (bushings, CTs, CB poles…), by the same rule as the Upcoming tests page:
 *  due = latest row date of the element + interval; OLTC compartments carry no date. */
/** What the yearly progress, targets and overdue counts count. Winding tan δ is one test of a phase unit
 *  (its HV–LV / LV–HV insulations in UST, GSTg and GST are readings of that one test), so it is counted per
 *  phase unit, like DGA; every other test counts its elements (bushings, CTs, CB poles, LAs). */
export const PNOUN = new Proxy({}, { get: (_, k) => k === 'winding' ? ['phase unit', 'phase units'] : NOUN[k] });
export function countEls(t, es) {
  if (t !== 'winding') return es;
  const g = new Map();
  for (const e of es) { const k = e.u + '|' + e.ph; if (!g.has(k)) g.set(k, { u: e.u, sub: e.ph, ph: e.ph, rows: [], done: [], parts: [] }); const x = g.get(k); x.rows.push(...e.rows); x.done.push(...(e.done || [])); x.parts.push(e); }
  for (const x of g.values()) { x.rows.sort((a, b) => a.date.localeCompare(b.date)); x.done.sort((a, b) => a.date.localeCompare(b.date)); x.L = x.done.at(-1); }
  return [...g.values()];
}
/** Count of a list of pending / listed elements, in the units above. */
export const countN = (t, es) => t === 'winding' ? new Set(es.map(e => e.u + '|' + e.ph)).size : es.length;
export function overdueEls(t, M = model(t)) {
  return countEls(t, M.elements).filter(e => { if (oltcHeld(t, e.sub)) return false; const d = elemDue(t, e.u, lastRowDate(e.rows), e.sub); return d && d < DB.today; });
}

let CTX = {};                     // callbacks from app.js: rerun(), rerender(), clauseCard(), standardsCard()
export const bindResults = (c) => { CTX = c; };

// ------------------------------------------------------------------ vocabulary
export const NOUN = {
  ct: ['CT', 'CTs'], bushing: ['bushing', 'bushings'], winding: ['winding insulation', 'winding insulations'], dga: ['oil sampling point', 'oil sampling points'],
  cb_crm: ['CB pole', 'CB poles'], cb_timing: ['CB pole', 'CB poles'], sf6: ['CB pole', 'CB poles'], la: ['LA', 'LAs'],
};
const HOLDER = { ct: 'bay', cb_crm: 'bay', cb_timing: 'bay', sf6: 'bay', la: 'bay', bushing: 'transformer / reactor', winding: 'transformer', dga: 'transformer / reactor' };
const subOf = (t, r) => ELEM[t](r).split('|').slice(1).join('|');
const WMODE = { 'C(HV-LV)': 'UST', 'C(HV)': 'GSTg', 'C(HV)+C(HV-LV)': 'GST', 'C(LV-HV)': 'UST', 'C(LV)': 'GSTg', 'C(LV)+C(HV-LV)': 'GST', 'C(HV-E)': 'GSTg' };
// element label within its phase unit (ICT 1 → R-phase unit → HV bushing)
const subLabel = (t, sub) => {
  const [a, b] = sub.split('|');
  if (t === 'bushing') return b ? `${b} bushing` : a === 'N' ? 'Neutral bushing' : /^[RYB]$/.test(a) ? `${a}-phase bushing` : 'Bushing';
  if (t === 'winding') return `${b} · ${WMODE[b] || ''}`;
  if (t === 'dga') return b === 'OLTC' ? 'OLTC compartment' : 'Main tank (top & bottom)';
  return a === '-' ? 'Single unit' : `${a}-phase`;
};
const TFA = { ICT1: 'ICT 1', ICT2: 'ICT 2', SPARE_ICT: 'Spare ICT', BUS_REACTOR: 'Bus Reactor' };
const PH_UNIT = (u, ph) => /^(ICT1|ICT2)$/.test(u) && /^[RYB]$/.test(ph);
export const phaseUnitName = (u, ph) => `${ph}-phase unit${DB.site.units[u]?.serials?.[ph] ? ' · Sr ' + DB.site.units[u].serials[ph] : ''}`;
/** Full name of an element, e.g. "R-phase unit · HV bushing". */
export const elemLabel = (t, u, sub) => { const ph = sub.split('|')[0]; return (['bushing', 'winding', 'dga'].includes(t) && PH_UNIT(u, ph) ? `${ph}-phase unit · ` : '') + subLabel(t, sub); };
/** Full nomenclature of an element: "ICT1, Yph, LV Bushing 3.1" · "Bay 404, Rph, CT" · "ICT2, Bph, OLTC". */
export function fullName(t, u, sub, noUnit, short) {
  const SU = (u) => short ? (TFA[u] || u) : shortUnit(u);
  const [a, b] = sub.split('|'); const ph = /^[RYB]$/.test(a) ? `${a}ph` : '';
  const part = t === 'bushing' ? (a === 'N' ? 'Neutral Bushing' : b ? (b.startsWith('LV-') ? `LV Bushing ${b.slice(3)}` : `${b} Bushing`) : 'Bushing')
    : t === 'winding' ? `${b} ${WMODE[b] || ''}`.trim() : t === 'dga' ? (b === 'OLTC' ? 'OLTC' : 'Main tank') : t === 'ct' ? 'CT' : t === 'la' ? 'LA' : 'CB pole';
  if (short) return isTF(u) ? `${SU(u)}, ${part}` : `${abbr(u).split(' · ')[1] || 'Bay ' + u} ${part}`;   // "Girawali 1 LA", not "404 LA"   // phones: phase is shown by the R/Y/B badge
  if (noUnit || isTF(u)) return [noUnit ? '' : SU(u), ph, part].filter(Boolean).join(', ');
  return [`${SU(u)} ${part}`, ph].filter(Boolean).join(', ');   // bay equipment: "400 kV Karjat - Girawali Ckt 1 CT, Rph"
}
const phOf = (t, sub) => { const p = sub.split('|')[0]; return /^[RYBN]$/.test(p) ? p : '-'; };

// ------------------------------------------------------------------ financial year
export function fyRange(fy) { const y = parseInt(fy, 10); return [new Date(y, 3, 1), new Date(y + 1, 2, 31, 23, 59)]; }
// current financial year (April–March) from today's date, not a fixed value in the data file
export const curFY = () => { const d = DB.today || new Date(), y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1; return `${y}-${String(y + 1).slice(2)}`; };
const isoLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export { isoLocal };
const inFY = (iso, fy) => { const [a, b] = fyRange(fy), d = toDate(iso); return d >= a && d <= b; };
export { codDue };
/** Next-due colour: red = overdue, yellow = due within 30 days, green = not yet due. */
export const dueCls = (d) => !d ? '' : d < DB.today ? 'due-red' : (d - DB.today) / 864e5 <= 30 ? 'due-yel' : 'due-grn';
export const dueTxt = (d) => !d ? '—' : `<b class="due ${dueCls(d)}">${fmtDate(d)}</b>`;
/** No-date marker for held OLTC sampling, with the admin's remark. */
export const heldTxt = () => `<span class="due-held" title="${esc(oltcRemark())}">Not scheduled</span><div class="held-rem">${esc(oltcRemark())}</div>`;
const months = (t, u) => intervalMonths(t, u === 'x' ? '404' : u);

// ------------------------------------------------------------------ colour rules (cell → severity)
const g = (v, th) => { for (const [lim, s] of th) if (v > lim) return s; return 'ok'; };
const TAN = [[1.0, 'critical'], [0.7, 'alert'], [0.5, 'watch']];
export function cellSev(t, k, v, r) {
  if (v == null || Number.isNaN(v)) return '';
  const kv = kvOf(r.unit), oltc = r.pos === 'OLTC';
  switch (k) {
    case 'tand': return '';                         // measured value shown for record; judged on corrected
    case 'tand20': return g(v, TAN);
    case 'dTand': return g(v, [[0.1, 'alert'], [0.07, 'watch']]);
    case 'dC': return v > 10 || v < -5 ? 'alert' : 'ok';   // circular: change in C of −5 % to +10 % is acceptable
    case 'R': return v > LIM.crm[kv] ? 'alert' : 'ok';
    case 'open1': case 'open2': return v > LIM.trip[kv] ? 'alert' : v > LIM.trip[kv] * 0.92 ? 'watch' : 'ok';
    case 'close': return v > 150 ? 'alert' : v > 130 ? 'watch' : 'ok';
    case 'dp': return t === 'sf6' ? (v > LIM.sf6.dp ? 'alert' : v > LIM.sf6.dp - 8 ? 'watch' : 'ok') : '';
    case 'ppm': return t === 'sf6' ? (v > LIM.sf6.ppm ? 'alert' : v > LIM.sf6.ppm * 0.8 ? 'watch' : 'ok') : '';
    case 'rh': return t === 'sf6' ? (v > LIM.sf6.rh ? 'alert' : 'ok') : '';
    case 'Icorr': return g(v, [[350, 'critical'], [150, 'alert']]);
    case 'BDV': return v < (oltc ? 40 : 50) ? 'alert' : !oltc && v < 60 ? 'watch' : 'ok';
    case 'H2O': return oltc ? (v > 40 ? 'watch' : 'ok') : v > 20 ? 'alert' : v > 15 ? 'watch' : 'ok';
    case 'TDCG': return oltc ? '' : g(v, [[4630, 'critical'], [1920, 'alert'], [720, 'watch']]);
    default: if (t === 'dga' && !oltc && LIM.dga[k] != null) return v > LIM.dga[k] ? (k === 'C2H2' ? 'alert' : 'watch') : 'ok';
  }
  return '';
}

// quantities that have no circular / industry limit: watched for change (> 5 % since the previous test)
export const NONORM = { ct: ['I', 'P'], bushing: ['I', 'P'], winding: ['I', 'P'], la: ['Ith', 'Itotal', 'IRt', 'IRm', 'IRb', 'IRtot'], cb_timing: ['co1', 'co2'], cb_crm: [], sf6: ['temp'], dga: ['acidity', 'DDF', 'resistivity'] };
const chg5 = (t, k, v, p) => (NONORM[t] || []).includes(k) && v != null && p != null && p !== 0 && Math.abs((v - p) / p * 100) > 5 ? (v - p) / Math.abs(p) * 100 : null;

// ------------------------------------------------------------------ columns per test (as in the sheet)
const C = (k, label, dp = 2, o = {}) => ({ k, label, dp, ...o });
const TANCOLS = (iu, pu) => [C('C', 'C (pF)', 1), C('tand', 'Tan δ %', 3), C('U', 'U (kV)', 2), C('I', `I (${iu})`, 2), C('phi', 'Ø°', 2), C('P', `P (${pu})`, 2), C('F', 'F (Hz)', 2), C('temp', 'Temp °C', 0),
  C('tand20', 'Corr. tan δ % @20 °C', 3, { f: 1, h: 'Corr. tan δ %<small>at 20 °C</small>' }), C('dTand', 'Tan δ rise (≤ 0.1)', 3, { f: 1, h: 'Tan δ rise<small>limit ≤ 0.1</small>' }), C('dC', 'C change % (−5 % to +10 %)', 2, { f: 1, h: 'C change %<small>−5 to +10</small>' })];
export const COLS = {
  ct: [C('mode', 'Mode', 0, { txt: 1 }), ...TANCOLS('µA', 'mW')],
  bushing: [C('mode', 'Mode', 0, { txt: 1 }), ...TANCOLS('mA', 'W')],
  winding: TANCOLS('mA', 'W'),
  cb_crm: [C('R', 'CB CRM (µΩ)', 1), C('I', 'Applied current (A)', 1), C('mV', 'Volts appeared (mV)', 2, { f: 1 })],
  sf6: [C('dp', 'Dew point (°C)', 1, { h: 'Dew point °C<small>limit ≤ −14</small>' }), C('rh', 'RH (%)', 2, { h: 'RH %<small>ref. ≤ 2.7</small>' }), C('temp', 'Gas temp (°C)', 1), C('ppm', 'Moisture (ppm)', 0, { h: 'Moisture ppm<small>limit ≤ 1700</small>' })],
  cb_timing: [C('open1', 'tOpen TC1 (ms)', 2), C('co1', 'tClose-Open TC1 (ms)', 2), C('close', 'tClose (ms)', 2), C('open2', 'tOpen TC2 (ms)', 2), C('co2', 'tClose-Open TC2 (ms)', 2)],
  la: [C('season', 'Season', 0, { txt: 1 }), C('Icorr', 'Icorr (µA)', 1), C('Ith', 'Ith (µA)', 1), C('Itotal', 'Itotal (µA)', 1), C('IRt', 'IR top MΩ', 0), C('IRm', 'IR mid MΩ', 0), C('IRb', 'IR bottom MΩ', 0), C('IRtot', 'IR total MΩ', 0)],
  dga: [C('pos', 'Sample', 0, { txt: 1 })].concat(['H2', 'CH4', 'CO', 'CO2', 'C2H4', 'C2H6', 'C2H2'].map(x => C(x, `${chem(x)}${LIM.dga[x] ? ` (<${LIM.dga[x]})` : ''}`, 1)).concat([C('O2', 'O₂', 0), C('N2', 'N₂', 0), C('TDCG', 'TDCG (<720)', 1, { f: 1 }), C('BDV', 'BDV (>50 kV)', 0), C('H2O', 'Water ppm', 1), C('acidity', 'Acidity', 4), C('DDF', 'DDF @90 °C', 5), C('resistivity', 'Resistivity', 1)])),
};
// gas names in small letters below the formula (table headers only; exports keep the plain label)
export const GASN = { H2: 'hydrogen', CH4: 'methane', CO: 'carbon monoxide', CO2: 'carbon dioxide', C2H4: 'ethylene', C2H6: 'ethane', C2H2: 'acetylene', O2: 'oxygen', N2: 'nitrogen', TDCG: 'total combustible', H2O: 'moisture', BDV: 'breakdown voltage' };
const hd = (t, c) => (c.h || c.label) + (t === 'dga' && GASN[c.k] ? `<i class="gn">${GASN[c.k]}</i>` : '');
const cellVal = (r, c) => c.k === 'mode' ? (r.mode || 'UST') : c.k === 'season' ? (r.season || '') : c.k === 'pos' ? (r.pos || '') : r.v[c.k];

// ------------------------------------------------------------------ ranking parameters (circular-relevant)
const P = (k, label, unit, dp, get, o = {}) => ({ k, label, unit, dp, get, ...o });
export const RANKP = {
  ct: [P('tand20', 'Corrected tan δ @20 °C', '%', 3, r => r.v.tand20), P('dTand', 'Tan δ rise since last', '%', 3, r => r.v.dTand), P('dC', 'C change since last', '%', 2, r => r.v.dC, { abs: 1 }), P('C', 'Capacitance', 'pF', 1, r => r.v.C)],
  bushing: [P('tand20', 'Corrected tan δ @20 °C', '%', 3, r => r.v.tand20), P('dTand', 'Tan δ rise since last', '%', 3, r => r.v.dTand), P('dC', 'C₁ change since last', '%', 2, r => r.v.dC, { abs: 1 })],
  winding: [P('tand20', 'Corrected tan δ @20 °C', '%', 3, r => r.v.tand20), P('dTand', 'Tan δ rise since last', '%', 3, r => r.v.dTand), P('dC', 'C change since last', '%', 2, r => r.v.dC, { abs: 1 })],
  cb_crm: [P('R', 'Contact resistance', 'µΩ', 1, r => r.v.R)],
  sf6: [P('ppm', 'Moisture', 'ppm', 0, r => r.v.ppm), P('dp', 'Dew point', '°C', 1, r => r.v.dp), P('rh', 'Relative humidity', '%', 2, r => r.v.rh)],
  cb_timing: [P('open1', 'Trip time TC1', 'ms', 2, r => r.v.open1), P('open2', 'Trip time TC2', 'ms', 2, r => r.v.open2), P('close', 'Close time', 'ms', 2, r => r.v.close), P('co1', 'Close-Open TC1', 'ms', 2, r => r.v.co1)],
  la: [P('Icorr', 'Icorr (3rd-harmonic resistive)', 'µA', 1, r => r.v.Icorr), P('Ith', 'Ith', 'µA', 1, r => r.v.Ith), P('Itotal', 'Itotal', 'µA', 0, r => r.v.Itotal)],
  dga: [P('TDCG', 'TDCG', 'ppm', 0, r => r.v.TDCG), ...['H2', 'CH4', 'C2H4', 'C2H6', 'C2H2', 'CO', 'CO2'].map(x => P(x, chem(x), 'ppm', 1, r => r.v[x])), P('BDV', 'BDV (lowest first)', 'kV', 0, r => r.v.BDV, { asc: 1 }), P('H2O', 'Water', 'ppm', 1, r => r.v.H2O)],
};

// ------------------------------------------------------------------ element health (each phase is its own entity)
const lerp = (x, pts) => { if (x <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [a, b] = pts[i - 1], [c, d] = pts[i]; return b + (d - b) * (x - a) / (c - a); } return pts.at(-1)[1]; };
const med = (a) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : NaN; };
let CRM_MED = {};
export function elemHealth(t, L) {
  if (!L) return null; const v = L.v; let s = 100;
  if (['ct', 'bushing', 'winding'].includes(t)) {
    const x = v.tand20; if (x == null) return null;
    s = lerp(x, [[0.3, 100], [0.5, 85], [0.7, 60], [1.0, 20], [1.2, 0]]);
    if (v.dTand > 0.1) s = Math.min(s, 60); if (v.dC != null && (v.dC > 10 || v.dC < -5)) s = Math.min(s, 40);
  } else if (t === 'cb_crm') { if (v.R == null) return null; s = lerp(v.R / LIM.crm[kvOf(L.unit)], [[0.8, 100], [1.0, 80], [1.2, 60], [1.5, 30], [2, 0]]); }
  else if (t === 'cb_timing') { const tr = LIM.trip[kvOf(L.unit)], op = Math.max(v.open1 ?? 0, v.open2 ?? 0); s = Math.min(lerp(op / tr, [[0.8, 100], [0.9, 90], [1, 65], [1.2, 25], [1.5, 0]]), v.close ? lerp(v.close / 150, [[0.7, 100], [0.85, 90], [1, 60], [1.5, 10], [2, 0]]) : 100); }
  else if (t === 'sf6') { if (v.ppm == null) return null; s = lerp(v.ppm / LIM.sf6.ppm, [[0.5, 100], [0.8, 80], [1.0, 60], [1.3, 25], [1.6, 0]]); if (v.dp > LIM.sf6.dp) s = Math.min(s, 50); }
  else if (t === 'la') { if (v.Icorr == null) return null; s = lerp(v.Icorr, [[30, 100], [100, 85], [150, 65], [350, 25], [500, 0]]); }
  else if (t === 'dga') {
    if (L.pos === 'OLTC') return v.H2O != null ? lerp(v.H2O, [[20, 100], [30, 85], [40, 60], [60, 20]]) : null;
    const rs = Object.entries(LIM.dga).filter(([k]) => v[k] != null && k !== 'TDCG').map(([k, l]) => v[k] / l);
    s = lerp(Math.max(0, ...rs), [[0.5, 100], [1, 70], [2, 40], [4, 10], [8, 0]]);
    if (v.BDV != null && v.BDV < 50) s = Math.min(s, 40);
  }
  return Math.round(s);
}
const hBand = (s) => s == null ? 'none' : s >= 85 ? 'b1' : s >= 70 ? 'b2' : s >= 50 ? 'b3' : s >= 30 ? 'b4' : 'b5';
const hChip = (s) => `<span class="hchip hx ${hBand(s)}" title="Element health index">${s == null ? '—' : s}</span>`;

// ------------------------------------------------------------------ model: elements grouped by bay / unit
export function model(t) {
  CRM_MED = {};
  if (t === 'cb_crm') for (const kv of [400, 220]) CRM_MED[kv] = med(latestOf(recs('cb_crm').filter(done), r => r.unit + r.ph).filter(r => kvOf(r.unit) === kv).map(r => r.v.R));
  const pop = population(t);
  const all = recs(t);
  const el = new Map(pop.map(([u, sub]) => [u + '|' + sub, { u, sub, rows: [] }]));
  const live = (u) => isTF(u) || (DB.site.bays[u] && !/FUTURE/i.test(DB.site.bays[u]));   // future / unregistered bays are never listed
  for (const r of all) { if (!live(r.unit)) continue; const k = ELEM[t](r); if (!el.has(k)) el.set(k, { u: r.unit, sub: subOf(t, r), rows: [] }); el.get(k).rows.push(r); }
  for (const e of el.values()) { e.rows.sort((a, b) => a.date.localeCompare(b.date)); e.done = e.rows.filter(done); e.L = e.done.at(-1); e.health = elemHealth(t, e.L); e.ph = phOf(t, e.sub); }
  if (VIEW.tv === 5 && TANT.includes(t)) for (const [k, e] of [...el]) if (!e.rows.length) el.delete(k);   // 5 kV view: only elements tested at 5 kV
  const units = [...groupBy([...el.values()], e => e.u)].sort((a, b) => sortUnits(a[0], b[0])).map(([u, es]) => ({ u, es: es.sort((a, b) => subSort(t, a.sub, b.sub)) }));
  return { units, elements: [...el.values()] };
}
const PHO = { R: 1, Y: 2, B: 3, N: 4, '-': 0 };
function subSort(t, a, b) {
  if (t === 'bushing') { const o = ['HV', 'IV', 'LV-3.1', 'LV-3.2', '']; const [pa, qa] = a.split('|'), [pb, qb] = b.split('|'); return (PHO[pa] - PHO[pb]) || (o.indexOf(qa) - o.indexOf(qb)); }
  if (t === 'winding') { const o = ['C(HV-LV)', 'C(HV)', 'C(HV)+C(HV-LV)', 'C(LV-HV)', 'C(LV)', 'C(LV)+C(HV-LV)', 'C(HV-E)']; const [pa, qa] = a.split('|'), [pb, qb] = b.split('|'); return (PHO[pa] - PHO[pb]) || (o.indexOf(qa) - o.indexOf(qb)); }
  if (t === 'dga') { const o = ['Main tank', 'OLTC']; const [pa, qa] = a.split('|'), [pb, qb] = b.split('|'); return (PHO[pa] - PHO[pb]) || (o.indexOf(qa) - o.indexOf(qb)); }
  return (PHO[a] ?? 9) - (PHO[b] ?? 9);
}
const latestOf = (rs, key) => [...groupBy(rs, key).values()].map(s => s.sort((a, b) => a.date.localeCompare(b.date)).at(-1));

// ------------------------------------------------------------------ yearly progress
// Yearly progress. Policy: every year at least one more than half of the population is tested
// (⌊N/2⌋ + 1); LAs: all of them every year and half of them by the end of the first half-year (30 Sep).
// Per bay the calculated figure is what falls due under the circular; the admin may declare any target.
export const policyTarget = (t, pop) => t === 'la' ? pop : Math.floor(pop / 2) + 1;
export const prevFY = (fy) => { const y = parseInt(fy, 10) - 1; return `${y}-${String(y + 1).slice(2)}`; };
export function progress(t, M, fy) {
  const [start, end] = fyRange(fy), TG = targets(), SCH = new Map(schedule().filter(x => x.t === t).map(x => [x.unit, x]));
  const h1End = new Date(start.getFullYear(), 8, 30, 23, 59);
  const rows = M.units.map(({ u, es: es0 }) => {
    const es = countEls(t, es0);
    let pop = es.length, due = 0, prog = 0, h1 = 0, extra = 0, last = null;
    for (const e of es) {
      if (oltcHeld(t, e.sub)) { pop--; continue; }
      const m = months(t, u), dts = e.done.map(r => r.date);
      const before = dts.filter(d => toDate(d) < start).pop(), inside = dts.filter(d => inFY(d, fy));
      const isDue = m < 12 ? true : (before ? dueFrom(t, u, before) : dts.length ? start : (codDue(t, u) ?? start)) <= end;
      if (isDue) due++;
      if (inside.length) { prog++; if (!isDue) extra++; }
      if (inside.some(d => toDate(d) <= h1End)) h1++;
      const l = dts.at(-1); if (l && (!last || l > last)) last = l;
    }
    const ov = TG[`${t}|${fy}|${u}`], target = ov ?? due;
    return { u, pop, target, auto: due, prog, h1, extra, last, next: SCH.get(u)?.due ?? null, by: SCH.get(u)?.by, pct: target ? Math.min(100, Math.round(prog / target * 100)) : null, override: ov != null };
  });
  const tot = (k) => rows.reduce((a, r) => a + (r[k] || 0), 0);
  const pop = tot('pop'), policy = policyTarget(t, pop), totOv = TG[`${t}|${fy}|*`];
  const need = Math.max(policy, tot('target'));   // at least the policy, and never less than what falls due under the circular (sum of the rows)
  const T = { pop, policy, due: tot('auto'), target: totOv ?? need, autoTarget: need, prog: tot('prog'), extra: tot('extra'), h1: tot('h1'), h1Target: Math.ceil(pop / 2), override: totOv != null };
  T.pct = T.target ? Math.min(100, Math.round(T.prog / T.target * 100)) : null;
  return { rows, T };
}

// ------------------------------------------------------------------ SVG historic chart
const SC = { ok: 'var(--brand-2)', watch: 'var(--watch)', alert: 'var(--alert)', critical: 'var(--crit)', '': 'var(--brand-2)' };
export function svgChart(series, o = {}) {
  const W = o.w || 360, H = o.h || 150, L = 44, R = 30, T = 16, B = 28;
  const pts = series.flatMap(s => s.pts);
  if (!pts.length) return `<div class="mc-empty">No readings yet</div>`;
  const xs = pts.map(p => +toDate(p[0])), ys = pts.map(p => p[1]), lims = (o.limits || []).map(l => l.y);
  const avg = series[0].pts.reduce((a, p) => a + p[1], 0) / series[0].pts.length;
  let lo = Math.min(...ys, ...(o.zero ? [0] : [])), hi = Math.max(...ys);
  let step = niceStep(Math.abs(avg) * 0.2) || niceStep((hi - lo) / 5) || 1;
  const near = lims.filter(l => l <= hi * 1.6 + step && l >= lo * 0.6 - step); lo = Math.min(lo, ...near); hi = Math.max(hi, ...near);
  while ((hi - lo) / step > 7) step = niceStep(step * 2.2);
  let y0 = Math.floor(lo / step) * step, y1 = Math.ceil(hi / step) * step;
  if (y1 - hi < step * 0.25) y1 += step; if (lo - y0 < step * 0.25 && !(o.zero && y0 === 0)) y0 -= step;
  const T3 = axisPref() === 'fit' ? null : thirds(ys, lims, series.length === 1, true); if (T3) { y0 = T3.lo; y1 = T3.hi; step = T3.step; }   // y axis in thirds of the normal value
  const XI = 26, x0 = Math.min(...xs), x1 = Math.max(...xs), X = (x) => L + XI + (x1 === x0 ? (W - L - R - 2 * XI) / 2 : (x - x0) / (x1 - x0) * (W - L - R - 2 * XI)), Y = (y) => Math.max(T - 6, Math.min(H - B, T + (1 - (y - y0) / (y1 - y0)) * (H - T - B)));
  const id = 'g' + Math.random().toString(36).slice(2, 8);
  const dp = Math.max(0, -Math.floor(Math.log10(step)) + (step / 10 ** Math.floor(Math.log10(step)) === 2.5 ? 1 : 0));
  let s = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${series[0].color || 'var(--brand-2)'}" stop-opacity=".25"/><stop offset="1" stop-color="${series[0].color || 'var(--brand-2)'}" stop-opacity="0"/></linearGradient></defs>`;
  const thin = (a) => { while (a.length > 3 && (H - T - B) / (a.length - 1) < 22) a = a.filter((v, i, x) => i % 2 === 0 || i === x.length - 1); if (a.length > 2 && a.at(-1) - a.at(-2) < 0.6 * (a[1] - a[0])) a.splice(-2, 1); return a; };   // at least 22 units between axis numbers
  const GT = T3 ? thin(T3.ticks) : (() => { const a = []; for (let v = y0, k = 0; v <= y1 + step / 1e6 && k < 12; v += step, k++) a.push(v); return a; })();
  for (const v of GT) {       // dotted grid: thirds of the normal value (normal in bold), or round steps when zoomed
    const yy = Y(v), nm = T3 && Math.abs(v - T3.normal) < T3.step / 100;
    s += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" class="mc-grid"/><text x="${L - 4}" y="${yy + 3}" text-anchor="end" class="mc-t"${nm ? ' font-weight="700"' : ''}>${T3 ? tickTxt(v) : (+v.toFixed(6)).toFixed(dp)}</text>`;
  }
  {   // reference zones from the allowed ranges: green inside, amber in the watch band, red beyond the limit
    const ZC = { ok: '#1a9a4a', watch: '#e0a100', alert: '#d32f2f', critical: '#b71c1c' }, ZO = { ok: .085, watch: .15, alert: .12, critical: .14 };
    const up = (o.limits || []).filter(l => !l.lo).sort((a, b) => a.y - b.y), dn = (o.limits || []).filter(l => l.lo).sort((a, b) => b.y - a.y);
    const zones = []; let from = dn.length ? dn[0].y : -Infinity;
    dn.forEach((l, i) => zones.push([dn[i + 1] ? dn[i + 1].y : -Infinity, l.y, l.sev]));
    up.forEach((l, i) => { zones.push([from, l.y, i === 0 ? 'ok' : up[i - 1].sev]); from = l.y; });
    zones.push([from, Infinity, up.length ? up.at(-1).sev : 'ok']);
    if ((o.limits || []).length) for (const [a, b2, sv] of zones) { const ya = Y(Math.max(a, y0)), yb = Y(Math.min(b2, y1)); if (Math.min(b2, y1) <= Math.max(a, y0)) continue;
      s += `<rect x="${L}" y="${yb}" width="${W - L - R}" height="${Math.max(0, ya - yb)}" fill="${ZC[sv] || ZC.ok}" opacity="${ZO[sv] || .08}"/>`; }
  }
  for (const l of o.limits || []) if (l.y >= y0 && l.y <= y1) {
    const yy = Y(l.y);
    s += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" stroke="${SC[l.sev]}" stroke-dasharray="5 3" stroke-width="1.2"/><text x="${W - R - 2}" y="${yy - 3}" text-anchor="end" class="mc-lim" fill="${SC[l.sev]}">${esc(l.label)}</text>`;
  }
  s += `<line x1="${L}" x2="${W - R}" y1="${H - B}" y2="${H - B}" class="mc-ax"/>`;
  const dates = [...new Set(pts.map(p => p[0]))].sort();
  const tickD = dates.length <= 5 ? dates : [dates[0], dates[Math.floor(dates.length / 2)], dates.at(-1)];
  s += tickD.map(d => `<text x="${X(+toDate(d))}" y="${H - 8}" text-anchor="middle" class="mc-t">${toDate(d).toLocaleDateString('en-GB', { month: 'short', year: '2-digit' })}</text>`).join('');
  const LBL = [];
  series.forEach((se, i) => {
    const ps = se.pts.map(p => [X(+toDate(p[0])), Y(p[1]), p]);
    if (!ps.length) return;
    const col = se.color || 'var(--brand-2)';
    if (o.bars) { const bw = Math.max(5, Math.min(20, (W - L - R) / (ps.length * series.length + 2))); ps.forEach(([x, y, p]) => { s += `<rect class="pt" data-date="${p[0]}" x="${x - bw * series.length / 2 + i * bw}" y="${Math.min(y, Y(Math.max(y0, 0)))}" width="${bw - 1}" height="${Math.abs(Y(Math.max(y0, 0)) - y)}" rx="2" fill="${p[2] && p[2] !== 'ok' ? SC[p[2]] : col}" opacity=".85"><title>${esc(se.name)} ${fmtDate(p[0])}: ${fmt(p[1], o.dp ?? 2)}</title></rect>`; }); }
    else {
      const d = ps.map(([x, y], j) => `${j ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
      if (i === 0 && ps.length > 1) s += `<path d="${d}L${ps.at(-1)[0].toFixed(1)} ${H - B}L${ps[0][0].toFixed(1)} ${H - B}Z" fill="url(#${id})"/>`;
      s += `<path d="${d}" fill="none" stroke="${col}" stroke-width="2" stroke-linejoin="round"/>`;
    }
    if (!o.bars) ps.forEach(([x, y, p], j) => {
      const c = p[2] && p[2] !== 'ok' ? SC[p[2]] : col;
      s += `<circle class="pt" data-date="${p[0]}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${p[2] && p[2] !== 'ok' ? 4.6 : 3.4}" fill="var(--panel)" stroke="${c}" stroke-width="2"><title>${esc(se.name)} · ${fmtDate(p[0])}: ${fmt(p[1], o.dp ?? 3)}</title></circle>`;
      if (series.length === 1 && (j === ps.length - 1 || ps.length <= 4)) LBL.push({ x, y, t: fmt(p[1], o.dp ?? 3), c, last: j === ps.length - 1 });
    });
  });
  // value labels: placed without touching the axis numbers, limit labels or each other (latest point first)
  const boxes = (o.limits || []).filter(l => l.y >= y0 && l.y <= y1).map(l => ({ x0: W - R - 46, x1: W - R, y0: Y(l.y) - 14, y1: Y(l.y) }));
  const hit = (b) => boxes.some(q => b.x0 < q.x1 && b.x1 > q.x0 && b.y0 < q.y1 && b.y1 > q.y0);
  for (const lb of LBL.sort((a, b) => b.last - a.last)) {
    const w = lb.t.length * 8.4 + 6, anchor = lb.x - w / 2 < L + 6 ? 'start' : lb.x + w / 2 > W - R + 26 ? 'end' : 'middle';
    const bx = anchor === 'start' ? lb.x + 2 : anchor === 'end' ? lb.x - w - 2 : lb.x - w / 2;
    for (const dy of [-9, 17, -22]) {
      const ty = lb.y + dy, b = { x0: bx, x1: bx + w, y0: ty - 10, y1: ty + 2 };
      if (ty < T - 2 || ty > H - B - 2 || hit(b)) continue;
      boxes.push(b); s += `<text x="${(anchor === 'start' ? lb.x + 3 : anchor === 'end' ? lb.x - 3 : lb.x).toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="${anchor}" class="mc-v" fill="${lb.c}">${lb.t}</text>`; break;
    }
  }
  const leg = series.length > 1 ? `<div class="mc-leg">${series.map(se => `<span><i style="background:${se.color}"></i>${esc(se.name)}</span>`).join('')}</div>` : '';
  return `<svg class="mchart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img">${s}</svg>${leg}`;
}
const GASCOL = { H2: '#2f6fd0', CH4: '#0f766e', C2H4: '#c2410c', C2H6: '#7c3aed', C2H2: '#c4161c', CO: '#a16207', CO2: '#64748b' };
// parameters charted per element (one at a time — each phase / point is its own unit)
const CHARTP = {
  ct: [['tand20', 'Corrected tan δ @20 °C', '%', 3], ['C', 'Capacitance', 'pF', 1], ['dTand', 'Tan δ rise', '%', 3], ['dC', 'C change', '%', 2]],
  cb_crm: [['R', 'Contact resistance', 'µΩ', 1]],
  sf6: [['ppm', 'Moisture', 'ppm', 0], ['dp', 'Dew point', '°C', 1]],
  cb_timing: [['open1', 'Trip TC1', 'ms', 1], ['open2', 'Trip TC2', 'ms', 1], ['close', 'Close', 'ms', 1], ['co1', 'Close-Open', 'ms', 1]],
  la: [['Icorr', 'Icorr', 'µA', 0], ['Ith', 'Ith', 'µA', 0], ['Itotal', 'Itotal', 'µA', 0]],
  dga: [['TDCG', 'TDCG', 'ppm', 0], ...['H2', 'CH4', 'C2H4', 'C2H6', 'C2H2', 'CO', 'CO2'].map(x => [x, chem(x), 'ppm', 1]), ['BDV', 'BDV', 'kV', 0], ['H2O', 'Water', 'ppm', 1]],
};
CHARTP.bushing = CHARTP.ct; CHARTP.winding = CHARTP.ct;
export const LIMS = (t, k, u, pos) => {
  const kv = kvOf(u);
  return ({ tand20: [{ y: 0.5, sev: 'watch', label: '0.5 %' }, { y: 0.7, sev: 'alert', label: '0.7 %' }], dTand: [{ y: 0.1, sev: 'alert', label: '0.1 %' }], dC: [{ y: 10, sev: 'alert', label: '+10 %' }, { y: -5, sev: 'alert', label: '−5 %', lo: 1 }],
    R: [{ y: LIM.crm[kv], sev: 'alert', label: `${LIM.crm[kv]} µΩ` }], open1: [{ y: LIM.trip[kv], sev: 'alert', label: `${LIM.trip[kv]} ms` }], open2: [{ y: LIM.trip[kv], sev: 'alert', label: `${LIM.trip[kv]} ms` }], close: [{ y: 150, sev: 'alert', label: '150 ms' }],
    Icorr: [{ y: 150, sev: 'alert', label: '150' }, { y: 350, sev: 'critical', label: '350' }], Ith: [{ y: 150, sev: 'alert', label: '150' }, { y: 350, sev: 'critical', label: '350' }],
    TDCG: pos === 'OLTC' ? [] : [{ y: 720, sev: 'watch', label: '720' }], BDV: [{ y: pos === 'OLTC' ? 40 : 50, sev: 'alert', label: pos === 'OLTC' ? '40 kV' : '50 kV', lo: 1 }], H2O: [{ y: pos === 'OLTC' ? 40 : 20, sev: 'alert', label: pos === 'OLTC' ? '40' : '20' }],
  })[k] || (t === 'dga' && pos !== 'OLTC' && LIM.dga[k] ? [{ y: LIM.dga[k], sev: k === 'C2H2' ? 'alert' : 'watch', label: String(LIM.dga[k]) }] : []);
};
const EREG = new Map();     // element key -> element (for the chart selectors)
const ESEL = {};            // element key -> selected parameter index
const CHARTG = { ct: [[0, 2], [1, 3]], bushing: [[0, 2], [1, 3]], winding: [[0, 2], [1, 3]] };
function elemChartSvg(t, e, i, two) {
  const [k, label, unit, dp] = CHARTP[t][i];
  const pts = e.done.filter(r => r.v[k] != null).map(r => [r.date, r.v[k], cellSev(t, k, r.v[k], r)]);
  const col = GASCOL[k] || (k === 'C' ? '#0f766e' : 'var(--brand-2)');
  const main = t === 'dga' && !e.sub.endsWith('OLTC');
  const RS = main ? resetOf(t, e.u, e.sub.split('|')[0]) : null;
  const ptsOf = (p, f) => e.done.filter(r => r.pos === p && r.v[k] != null && f(r)).map(r => [r.date, r.v[k], cellSev(t, k, r.v[k], r)]);
  const series = main ? (RS ? [['Top', '#9db8e2', '#2f6fd0'], ['Bottom', '#d7bf8e', '#a16207']].flatMap(([p, c0, c]) => [
      { name: `${p} · before filtration`, color: c0, pts: ptsOf(p, r => r.date < RS.date) }, { name: `${p} · after filtration`, color: c, pts: ptsOf(p, r => r.date >= RS.date) }])
    : [['Top', '#2f6fd0'], ['Bottom', '#a16207']].map(([p, c]) => ({ name: `${p} sample`, color: c, pts: ptsOf(p, () => true) }))).filter(x => x.pts.length) : [{ name: label, color: col, pts }];
  return `<div class="mc-t2">${label} <span class="dim">${unit}</span></div>${svgChart(series.length ? series : [{ name: label, color: col, pts }], { dp, w: two ? 600 : 720, h: two ? 240 : 230, bars: t === 'la' || t === 'cb_crm', zero: t === 'la' || t === 'cb_crm', limits: LIMS(t, k, e.u, e.sub.split('|').pop()) })}
    <div class="mc-note">${RS ? `${RS.when}: ${esc(RS.what.toLowerCase())} — the lines break there; the darker line is the post-filtration series · ` : ''}grid lines at a round step ≈ 20 % of this ${NOUN[t][0]}'s average</div>`;
}
function elemChart(t, e) {
  const key = `${t}#${e.u}|${e.sub}`; EREG.set(key, e);
  const P = CHARTP[t], G = CHARTG[t] || [P.map((_, j) => j)], two = G.length > 1;
  return `<div class="ch-row ${two ? 'two' : ''}">${G.map((g, gi) => { const gk = `${key}#${gi}`, i = g.includes(ESEL[gk]) ? ESEL[gk] : g[0];
    const chips = g.length > 1 ? `<div class="mc-chips">${g.map(j => `<button class="${j === i ? 'on' : ''}" data-ck="${esc(gk)}" data-ci="${j}">${P[j][1]}</button>`).join('')}</div>` : '';
    return `<div class="ch-cell">${chips}<div class="mc-box" data-cbox="${esc(gk)}">${elemChartSvg(t, e, i, two)}</div></div>`; }).join('')}</div><div class="ch-m">${elemChartM(t, e, key)}</div>`;
}
const MSEL = {};   // element key -> set of parameter keys shown on the phone graph
const mDef = (t) => ({ ct: ['tand20', 'C'], bushing: ['tand20', 'C'], winding: ['tand20', 'C'], dga: ['TDCG', 'H2', 'C2H2'] })[t] || CHARTP[t].map(p => p[0]);
const mPars = (t) => CHARTP[t].filter(p => !['dTand', 'dC'].includes(p[0]));
const LCOL = ['#1f5fbf', '#0f766e', '#a16207', '#7c3aed', '#be185d', '#475569', '#0369a1', '#4d7c0f', '#9a3412', '#334155', '#0e7490'];
function elemChartM(t, e, key) {
  const sel = MSEL[key] || (MSEL[key] = new Set(mDef(t))), P = mPars(t).filter(p => e.done.some(r => r.v[p[0]] != null));
  const on = P.filter(p => sel.has(p[0]));
  const chips = `<div class="mc-chips cm-chips">${P.map((p, i) => `<button type="button" class="${sel.has(p[0]) ? 'on' : ''}" data-cm="${esc(key)}" data-cp="${p[0]}" aria-pressed="${sel.has(p[0])}"><i style="background:${LCOL[i % LCOL.length]}"></i>${p[1].replace('Corrected tan δ @20 °C', 'tan δ₂₀')}</button>`).join('')}</div>`;
  if (!on.length) return chips + '<div class="dim cm-empty">Touch a quantity above to plot it.</div>';
  const dates = [...new Set(e.done.map(r => r.date))].sort(), W = 360, L = 46, R = 44, LH = 92, G = 18, T = 6;
  const x = (d) => dates.length < 2 ? (L + W - R) / 2 : L + (W - L - R) * (toDate(d) - toDate(dates[0])) / (toDate(dates.at(-1)) - toDate(dates[0]));
  let svg = '';
  on.forEach((p, li) => {
    const [k, lab, unit, dp] = p, col = LCOL[P.indexOf(p) % LCOL.length], y0 = T + li * (LH + G) + 14, pos = t === 'dga' ? (e.sub.endsWith('OLTC') ? null : 'Top') : null;
    const pts = e.done.filter(r => r.v[k] != null && (!pos || r.pos === pos)).map(r => [r.date, r.v[k], cellSev(t, k, r.v[k], r)]);
    const lims = LIMS(t, k, e.u, e.sub.split('|').pop()).map(l => l.y), vs = pts.map(q => q[1]);
    const T3 = thirds(vs, lims, false), near = T3 ? lims.filter(l => l >= T3.lo && l <= T3.hi) : [];
    const lo = T3 ? T3.lo : Math.min(...vs) - 1, hi = T3 ? T3.hi : Math.max(...vs) + 1;
    const y = (v) => y0 + LH - (v - lo) / (hi - lo) * LH;
    svg += `<text x="${L}" y="${y0 - 4}" class="cm-l" fill="${col}">${esc(lab.replace('Corrected tan δ @20 °C', 'tan δ₂₀'))} <tspan class="cm-u">${unit}${pos ? ' · top sample' : ''}</tspan></text>`;
    svg += `<rect x="${L}" y="${y0}" width="${W - L - R}" height="${LH}" class="cm-bg"/>`;
    if (T3) { let tk = T3.ticks; while (tk.length > 5) tk = tk.filter((v, i, a) => i % 2 === 0 || i === a.length - 1);
      tk.forEach(v => { const nm = Math.abs(v - T3.normal) < T3.step / 100; svg += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="cm-g${nm ? ' nm' : ''}"/><text x="${L - 4}" y="${y(v) + 3}" text-anchor="end" class="cm-ax"${nm ? ' font-weight="700"' : ''}>${tickTxt(v)}</text>`; }); }
    near.forEach(ly => { svg += `<line x1="${L}" x2="${W - R}" y1="${y(ly)}" y2="${y(ly)}" class="cm-lim"/><text x="${W - R + 3}" y="${y(ly) + 3}" class="cm-ax lim">${fmt(ly, dp)}</text>`; });
    svg += `<polyline points="${pts.map(q => `${x(q[0]).toFixed(1)},${y(q[1]).toFixed(1)}`).join(' ')}" fill="none" stroke="${col}" stroke-width="2"/>`;
    svg += pts.map(q => `<circle cx="${x(q[0]).toFixed(1)}" cy="${y(q[1]).toFixed(1)}" r="${q[2] && q[2] !== 'ok' ? 4.5 : 3.5}" fill="${q[2] && q[2] !== 'ok' ? 'var(--bad,#b3261e)' : col}" stroke="#fff" stroke-width="1.5"><title>${fmtDate(q[0])}: ${fmt(q[1], dp)} ${unit}</title></circle>`).join('');
    const lq = pts.at(-1); if (lq) svg += `<text x="${Math.min(x(lq[0]) + 5, W - R + 2)}" y="${y(lq[1]) - 6}" class="cm-v" fill="${col}">${fmt(lq[1], dp)}</text>`;
  });
  const H = T + on.length * (LH + G) + 16, yb = H - 4;
  const ticks = dates.length <= 4 ? dates : [dates[0], dates[Math.floor(dates.length / 2)], dates.at(-1)];
  svg += ticks.map(d => `<text x="${x(d)}" y="${yb}" text-anchor="middle" class="cm-ax">${d.slice(0, 7).split('-').reverse().map((v, i) => i ? v.slice(2) : MON[+v - 1]).join(' ’')}</text>`).join('');
  return `${chips}<svg class="cm-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Trend of ${on.map(p => p[1]).join(', ')}">${svg}</svg>`;
}
function wireChartChips(root) {
  if (!root._cm) root._cm = 1, root.addEventListener('click', (ev) => { const b = ev.target.closest('[data-cm]'); if (!b) return; ev.stopPropagation(); const key = b.dataset.cm, k = b.dataset.cp, e = EREG.get(key), t = key.split('#')[0];
    const s = MSEL[key]; s.has(k) ? s.delete(k) : s.add(k); const box = b.closest('.ch-m'); if (box && e) box.innerHTML = elemChartM(t, e, key); });
  $$('[data-ck]', root).forEach(b => b.onclick = (ev) => {
    ev.stopPropagation(); const key = b.dataset.ck, i = +b.dataset.ci, e = EREG.get(key.replace(/#\d+$/, '')), t = key.split('#')[0]; ESEL[key] = i;
    b.parentElement.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    const box = root.querySelector(`[data-cbox="${CSS.escape(key)}"]`); if (box) box.innerHTML = elemChartSvg(t, e, i, !!CHARTG[t]);
  });
}

// ------------------------------------------------------------------ DGA: oil filtration resets the gas history
function resetRow(RS, span) {
  return `<tr class="reset-row"><td colspan="${span}"><span class="reset-mark">⟲ ${RS.when} · ${esc(RS.what)} — DGA history reset</span><span class="reset-sub">rows above: post-filtration series · rows below: pre-filtration history</span></td></tr>`;
}
const RESETG = ['H2', 'CH4', 'CO', 'CO2', 'C2H4', 'C2H6', 'C2H2', 'TDCG', 'BDV', 'H2O'];
export function resetCard(u, ph) {
  const RS = resetOf('dga', u, ph); if (!RS) return '';
  const rs = recs('dga', { unit: u }).filter(r => r.ph === ph && r.pos !== 'OLTC' && done(r) && r.date >= RS.date);
  const tbl = (pos) => { const xs = rs.filter(r => r.pos === pos).sort((a, b) => a.date.localeCompare(b.date)); if (!xs.length) return '';
    return `<div class="rs-tbl"><h4>${pos} sample</h4><div class="tbl-wrap"><table class="t seq"><thead><tr><th style="min-width:112px">Date of test</th>${RESETG.map(g => `<th class="r">${g === 'BDV' ? 'BDV kV' : g === 'H2O' ? 'Water ppm' : chem(g)}</th>`).join('')}<th class="remh" style="min-width:240px">Remarks</th></tr></thead><tbody>
      ${xs.map((r, i) => `<tr><td class="dt">${fmtDate(r.date)}</td>${RESETG.map(g => { const v = r.v[g], sv = v == null ? '' : cellSev('dga', g, v, r); return `<td class="r ${sv ? 'c-' + sv : ''}">${fmt(v, g === 'H2O' || g === 'BDV' ? 0 : 0)}</td>`; }).join('')}<td class="rem">${esc(r.rem || '')}</td></tr>`).join('')}</tbody></table></div></div>`; };
  const T = rs.filter(r => r.pos === 'Top').sort((a, b) => a.date.localeCompare(b.date)), d0 = T[0], d1 = T.at(-1);
  const days = d0 && d1 && d1 !== d0 ? Math.round((toDate(d1.date) - toDate(d0.date)) / 864e5) : 0;
  const rise = days ? ['CH4', 'C2H4', 'C2H6'].map(g => `${chem(g)} ${fmt(d0.v[g], 0)} → ${fmt(d1.v[g], 0)}`).join(' · ') : '';
  return `<div class="card mt reset-card"><div class="card-h"><h3>Post-filtration DGA series · ${ph}-phase unit</h3><span class="sub">${RS.when}: ${esc(RS.what)}</span></div><div class="card-b">
    <p class="rs-note">${esc(RS.note)}${rise ? ` In ${days} days since the baseline (top sample): ${rise} ppm — all still below the IEEE C57.104 limits, but rising again from near zero, so the source of heating may still be active. Re-sample within 1–2 months to confirm the rate.` : ''}</p>
    <div class="rs-grid">${tbl('Top')}${tbl('Bottom')}</div>
    ${RS.caseHref ? `<a class="btn sm" href="${RS.caseHref}">Open the full case history (events, thermography, CRM, IR, site work) ${IC.arrow}</a>` : ''}</div></div>`;
}

// ------------------------------------------------------------------ DGA: same tank, two sampling points
// Top and bottom samples come from the same tank. Dissolved gases are normally near-uniform in a
// tank with circulating oil, so the two are compared with each other (and only with each other):
// a large difference points to a sampling / handling problem, a dead-leg valve or a localised fault.
const TANKG = ['H2', 'CH4', 'C2H4', 'C2H6', 'C2H2', 'CO', 'CO2', 'H2O', 'BDV'];
export function tankPair(u, ph) {
  const rs = recs('dga', { unit: u }).filter(r => r.ph === ph && done(r));
  const top = rs.filter(r => r.pos === 'Top'), bot = rs.filter(r => r.pos === 'Bottom');
  const dates = [...new Set(top.map(r => r.date))].filter(d => bot.some(b => b.date === d)).sort();
  return dates.map(d => ({ d, T: top.find(r => r.date === d), B: bot.find(r => r.date === d) }));
}
const diffSev = (g, a, b) => { if (a == null || b == null) return ''; const d = Math.abs(a - b), m = Math.max(Math.abs(a), Math.abs(b));
  if (g === 'C2H2') return (a > 0) !== (b > 0) ? 'alert' : ''; if (g === 'BDV') return d > 10 ? 'watch' : ''; if (g === 'H2O') return d > 8 ? 'watch' : '';
  return m >= 20 && d / m > 0.5 ? 'alert' : m >= 10 && d / m > 0.3 ? 'watch' : ''; };
function tankStrip(e) {
  const [ph, pos] = e.sub.split('|'); if (pos === 'OLTC') return '';
  const P = tankPair(e.u, ph); if (!P.length) return '';
  const L = P.at(-1), other = pos === 'Top' ? 'Bottom' : 'Top';
  return `<div class="tank"><span class="tank-k">Same tank · ${pos} vs ${other} · ${fmtDate(L.d)}</span>${TANKG.map(g => { const a = L[pos[0]].v[g], b = L[other[0]].v[g]; const sv = diffSev(g, a, b);
    return `<span class="tk ${sv ? 'c-' + sv : ''}" title="${chem(g)}: ${pos} ${fmt(a, 1)} · ${other} ${fmt(b, 1)}"><b>${chem(g)}</b> ${fmt(a, 0)} <i>/</i> ${fmt(b, 0)}</span>`; }).join('')}</div>`;
}
function tankSection(u, ph) {
  const P = tankPair(u, ph); if (!P.length) return ''; const RS = resetOf('dga', u, ph);
  const id = 'tk' + Math.random().toString(36).slice(2, 7);
  return `<div class="card mt tank-card" data-tank="${id}"><div class="card-h"><h3>Main tank · top vs bottom sample${ph !== '-' ? ` · ${ph}-phase unit` : ''}</h3><span class="sub">both points sample one tank, so they should agree — a large gap means a sampling issue or a localised fault near one valve (IEC 60567)</span></div>
    <div class="card-b"><div class="tbl-wrap"><table class="t seq"><thead><tr><th>Date</th>${TANKG.map(g => `<th class="r">${chem(g)} T / B<i class="gn">${GASN[g] || ''}</i></th>`).join('')}</tr></thead><tbody>
    ${P.slice().reverse().map((p, i, A) => (RS && i > 0 && (A[i - 1].d >= RS.date) !== (p.d >= RS.date) ? resetRow(RS, TANKG.length + 1) : '') + `<tr><td>${fmtDate(p.d)}</td>${TANKG.map(g => { const sv = diffSev(g, p.T.v[g], p.B.v[g]); return `<td class="r ${sv ? 'c-' + sv : ''}">${fmt(p.T.v[g], 1)} / ${fmt(p.B.v[g], 1)}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>
    <div class="g-fold"><button class="gf-btn" type="button" data-gf>${IC.trend} Show graph</button><div class="gf-body"><div class="mc-chips mt" data-tchips="${id}">${TANKG.map((g, i) => `<button class="${i ? '' : 'on'}" data-g="${g}">${chem(g)}</button>`).join('')}</div>
    <div class="chart-box" style="height:260px"><canvas data-tcv="${id}"></canvas></div></div></div></div></div>`;
}
function wireTank(root, u) {
  $$('[data-tank]', root).forEach(card => {
    const id = card.dataset.tank, ph = card.querySelector('h3').textContent.match(/· ([RYB])-phase/)?.[1] || '-';
    const draw = (g) => { const P = tankPair(u, ph), cv = card.querySelector('canvas'); const old = Chart.getChart(cv); if (old) old.destroy();
      const RS = resetOf('dga', u, ph), seg = (k, f) => P.filter(p => p[k].v[g] != null && f(p)).map(p => ({ x: p.d, y: p[k].v[g] }));
      const S = RS ? [{ label: 'Top · after filtration', color: '#2f6fd0', points: seg('T', p => p.d >= RS.date) }, { label: 'Bottom · after filtration', color: '#a16207', points: seg('B', p => p.d >= RS.date) }, { label: 'Top · before', color: '#9db8e2', points: seg('T', p => p.d < RS.date) }, { label: 'Bottom · before', color: '#d7bf8e', points: seg('B', p => p.d < RS.date) }].filter(x => x.points.length)
        : [{ label: 'Top', color: '#2f6fd0', points: seg('T', () => true) }, { label: 'Bottom', color: '#a16207', points: seg('B', () => true) }];
      lineChart(cv, { series: S, stepRef: true, unit: g === 'BDV' ? 'kV' : 'ppm', yLabel: g === 'BDV' ? 'kV' : 'ppm' }); };
    $$('button', card.querySelector('.mc-chips')).forEach(b => b.onclick = () => { $$('button', b.parentElement).forEach(x => x.classList.toggle('on', x === b)); draw(b.dataset.g); });
    draw(TANKG[0]);
  });
}

// ------------------------------------------------------------------ interactive tables ↔ graphs
export function wireInteractive(root) {
  root.addEventListener('click', (ev) => {
    const gl = ev.target.closest('[data-gl]');
    if (gl) { ev.preventDefault(); ev.stopPropagation(); const el = gl.closest('.el, .el-sec'); const on = !el.classList.contains('gx-local'); el.classList.toggle('gx-local', on); gl.classList.toggle('on', on); gl.innerHTML = `${IC.trend} ${on ? 'Hide graph' : 'Graph'}`; return; }
    const mi = ev.target.closest('[data-mi]');
    if (mi) { ev.preventDefault(); ev.stopPropagation(); const tp = mi.closest('.el')?.querySelector('template.el-info'); if (tp) modal(tp.dataset.title, tp.innerHTML, (bg) => wireDetailChips(bg || document.querySelector('.modal-bg:last-of-type'))); return; }
    const sx = ev.target.closest('[data-seqx]');
    if (sx) { ev.stopPropagation(); ev.preventDefault(); const tb = sx.closest('.el-tbl') || sx.closest('.el')?.querySelector('.el-tbl'); if (tb) { tb.classList.toggle('full'); sx.closest('.el')?.classList.toggle('el-full', tb.classList.contains('full')); } return; }
    const xt = ev.target.closest('[data-xtoggle]');
    if (xt) { ev.stopPropagation(); const tb = xt.closest('table'); tb.classList.toggle('show-x'); xt.textContent = xt.textContent.replace(/— (show|hide)$/, tb.classList.contains('show-x') ? '— hide' : '— show'); return; }
    const th = ev.target.closest('table.seq th[data-sort]'); if (!th) return; ev.stopPropagation();
    const table = th.closest('table'), tb = table.tBodies[0], idx = [...th.parentElement.children].indexOf(th);
    const dir = th.dataset.dir === 'asc' ? 'desc' : 'asc'; $$('th', table).forEach(x => { delete x.dataset.dir; const s = x.querySelector('.srt'); if (s) s.remove(); });
    th.dataset.dir = dir; th.insertAdjacentHTML('beforeend', `<span class="srt">${dir === 'asc' ? '▴' : '▾'}</span>`);
    const val = (tr) => { const c = tr.children[idx]; if (!c) return ''; if (th.dataset.sort === 'date') return tr.dataset.date; const n = parseFloat(c.textContent.replace(/,/g, '')); return isNaN(n) ? c.textContent : n; };
    [...tb.rows].sort((a, b) => { const x = val(a), y = val(b); return (x > y ? 1 : x < y ? -1 : 0) * (dir === 'asc' ? 1 : -1); }).forEach(r => tb.appendChild(r));
  });
}

// ------------------------------------------------------------------ tables
function cellHtml(t, r, c, prev) {
  const v = cellVal(r, c), sev = c.txt ? '' : cellSev(t, c.k, v, r);
  const ch = !c.txt && prev ? chg5(t, c.k, v, prev.v[c.k]) : null;
  const ed = r.edited?.[c.k], err = r.err?.[c.k];
  const title = [r.f?.[c.k] ? `Formula: ${r.f[c.k]}` : '', ed ? `Edited ${fmtDate(ed.at.slice(0, 10))}${!ed.raw.startsWith('=') && r.v0?.[c.k] != null ? ` · was ${r.v0[c.k]}` : ''}` : '', err ? `Error: ${err}` : ''].filter(Boolean).join('\n');
  const txt = c.txt ? esc(v || '') : err ? '#ERR' : fmt(v, c.dp);
  const SVT = { ok: 'Within limit', watch: 'Watch: industry-practice threshold or adverse trend', alert: 'Beyond circular limit', critical: 'Critical' };
  const tt = [sev && SVT[sev] ? SVT[sev] : '', c.f ? 'ƒ calculated by formula' : '', title, ch != null ? `${ch > 0 ? '+' : ''}${fmt(ch, 1)} % since the previous test — no limit exists for this quantity, so a change above 5 % is marked for attention` : ''].filter(Boolean).join('\n');
  return `<td class="r c-${ch != null && !sev ? 'watch chg5' : sev} ${c.f ? 'fx' : ''} ${['dTand', 'dC'].includes(c.k) ? 'chgc' : ''} ${ed ? 'edited' : ''} ${isAdmin() ? 'ed' : ''}" data-src="${esc(r.src)}" data-k="${c.k}"${tt ? ` title="${esc(tt)}"` : ''}>${txt}${ch != null ? `<sup class="c5">${ch > 0 ? '▲' : '▼'}${fmt(Math.abs(ch), 0)}%</sup>` : ''}</td>`;
}
// width of a column = enough for its longest header word and for its numbers, so headers wrap at most once
function colW(c) {
  const words = String(c.h || c.label).replace(/<[^>]+>/g, '').split(/\s+/);
  const longest = Math.max(...words.map(w => w.length));
  return Math.round(Math.min(118, Math.max(58, longest * 8.2 + 18, (c.dp ?? 2) * 9 + 46)));
}
/** Remarks are shown only for DGA (and SF₆ dew point when added). */
export const remOn = (t) => ['dga', 'sf6'].includes(t);
const remW = (rows) => { const L = Math.max(0, ...rows.map(r => (r.rem || '').length)); return Math.round(Math.min(460, Math.max(180, Math.ceil(L / 3) * 7.6 + 28))); };
// short-form cells for phones: main value large, a small italic line below it
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const dt2 = (d) => { if (!d) return '—'; const [y, m, dd] = d.split('-'); return `<span class="d2"><b>${dd}-${MON[+m - 1]}</b><i>${y}</i></span>`; };
const sub2 = (td, html) => td.replace(/<\/td>$/, `<i class="s2">${html}</i></td>`);
const sgn2 = (x, dp) => { const m = fmt(Math.abs(x), dp); return (/^[0.]+$/.test(m) ? '' : x > 0 ? '+' : x < 0 ? '−' : '') + m; };
// phone view: only the main results; "Full table" shows the desktop table with sideways scroll
const MINI = { bushing: ['mode', 'C', 'tand20'], ct: ['mode', 'C', 'tand20'], winding: ['C', 'tand20'], cb_crm: ['R'], la: ['Icorr'] };
const MINI_H = { mode: 'Mode', C: 'C pF<i class="s2">Δ vs last</i>', tand20: 'tan δ₂₀ %<i class="s2">rise</i>', R: 'CRM µΩ<i class="s2">Δ vs last</i>', Icorr: 'Icorr µA<i class="s2">Δ vs last</i>' };
/** One cell of a short-form table: the value, and below it (small italic) the change vs the previous test. */
export function miniCell(t, r, c, p) {
  const td = cellHtml(t, r, c, p), v = r.v[c.k];
  if (c.k === 'C' || c.k === 'R' || c.k === 'Icorr') { const y = p?.v[c.k]; if (v == null || y == null || !y) return td; const d = (v - y) / Math.abs(y) * 100;
    const bad = c.k === 'C' ? (d < -5 || d > 10) : false; return sub2(td, `<span class="${bad ? 's2-bad' : dCls(d, 1)}">${sgn2(d, 1)} %</span>`); }
  if (c.k === 'tand20') { const d = r.v.dTand; if (d == null) return td; const sv = cellSev(t, 'dTand', d, r); return sub2(td, `<span class="${sv && sv !== 'ok' ? 's2-bad' : dCls(d, 3)}" title="Rise in tan δ (circular)">${sgn2(d, 3)}</span>`); }
  return td;
}
// colour of a change: rise warm, fall cool, no change plain
const dCls = (d, dp) => /^[0.]+$/.test(fmt(Math.abs(d), dp)) ? 's2-0' : d > 0 ? 's2-up' : 's2-dn';
export const fullCell = (t, r, c, p) => cellHtml(t, r, c, p);
export const plainVal = (r, c) => c.txt ? String(cellVal(r, c) || '') : fmt(cellVal(r, c), c.dp);
function seqMini(t, e, rows, prevOf) {
  const shown = rows.filter(r => !r.excluded);
  if (!shown.length || !(MINI[t] || t === 'cb_timing' || t === 'dga')) return '';
  const btn = '<button type="button" class="btn sm ghost seq-x" data-seqx>⇔ Full table</button>';
  const dt = (r) => `<td class="dt">${dt2(r.date)}</td>`;
  let head, body;
  if (t === 'cb_timing') {
    head = '<th>Date · operating times (ms)</th>';
    const L = { open1: 'Open TC1', open2: 'Open TC2', close: 'Close', co1: 'CO TC1', co2: 'CO TC2' };
    body = shown.map(r => `<tr><td class="tm"><b class="tm-d">${dt2(r.date)}</b><span class="tm-g">${Object.keys(L).map(k => { const c = COLS[t].find(x => x.k === k), v = r.v[k], sv = v == null ? '' : cellSev(t, k, v, r); return `<span class="tm-i c-${sv}"><small>${L[k]}</small>${fmt(v, c.dp)}</span>`; }).join('')}</span></td></tr>`).join('');
  } else if (t === 'dga') {
    const cols = COLS.dga.filter(c => !c.txt && shown.some(r => { const v = r.v[c.k]; const sv = v == null ? '' : cellSev(t, c.k, v, r); return sv && sv !== 'ok'; }));
    head = `<th>Date</th><th>Sample</th>${cols.length ? cols.map(c => `<th class="r">${c.label.replace(/\s*\(.*\)/, '')}${GASN[c.k] ? `<i class="gn">${GASN[c.k]}</i>` : ''}</th>`).join('') : '<th>Gases</th>'}`;
    body = shown.map(r => `<tr>${dt(r)}<td>${esc(r.pos || '')}</td>${cols.length ? cols.map(c => cellHtml(t, r, c, prevOf(r))).join('') : `<td class="dim">OK · TDCG ${fmt(r.v.TDCG, 0)}</td>`}</tr>`).join('');
  } else if (t === 'cb_crm') {
    const rem = (r) => (r.rem && !/^No reading recorded/i.test(r.rem) && !/^[\d.]+$/.test(r.rem)) ? r.rem : '';
    const anyRem = shown.some(r => rem(r)), longRem = shown.some(r => rem(r).length > 28);
    const ks = ['R', ...(longRem ? [] : ['I']), ...(anyRem ? [] : ['mV'])], cols = ks.map(k => COLS[t].find(c => c.k === k));
    const H = { R: MINI_H.R, I: 'Amps<i class="s2">A</i>', mV: 'Volts<i class="s2">mV</i>' };
    head = `<th>Date</th>${cols.map(c => `<th class="r">${H[c.k]}</th>`).join('')}${anyRem ? '<th>Remarks</th>' : ''}`;
    body = shown.map(r => `<tr>${dt(r)}${cols.map(c => c.k === 'R' ? miniCell(t, r, c, prevOf(r)) : cellHtml(t, r, c, null)).join('')}${anyRem ? `<td class="rem2">${esc(rem(r))}</td>` : ''}</tr>`).join('');
  } else {
    const cols = MINI[t].map(k => COLS[t].find(c => c.k === k)).filter(Boolean);
    head = `<th>Date</th>${cols.map(c => `<th class="${c.txt ? '' : 'r'}">${MINI_H[c.k] || c.label}</th>`).join('')}`;
    const cell = (r, c) => miniCell(t, r, c, prevOf(r));
    body = shown.map(r => `<tr>${dt(r)}${cols.map(c => cell(r, c)).join('')}</tr>`).join('');
  }
  return `<div class="seq-m"><table class="t seq-mt"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}
function seqTable(t, e, latestOnly) {
  const cols = COLS[t], rows = latestOnly ? (e.L ? [e.L] : []) : [...e.rows].sort((x, y) => y.date.localeCompare(x.date));   // newest test first
  const head = `<thead><tr><th data-sort="ses" style="min-width:70px">Session</th><th data-sort="date" data-dir="desc" style="min-width:112px" title="Newest first · click to reverse">Date of test <span class="srt">▾</span></th>${cols.map(c => `<th class="r ${['dTand', 'dC'].includes(c.k) ? 'chgc' : ''} ${c.h ? 'calc' : ''}" data-sort="${c.k}" style="min-width:${colW(c)}px">${hd(t, c)}</th>`).join('')}${remOn(t) ? `<th class="remh" style="min-width:${remW(rows)}px">Remarks</th>` : ''}${isAdmin() && !latestOnly ? '<th></th>' : ''}</tr></thead>`;
  // the latest two tests stay visible; the admin may fold older history away (accessibility menu)
  const ds = [...new Set(e.done.map(r => r.date))], cut = ds.length > 2 ? ds.at(-2) : '';   // latest two tests + any later attempt stay
  const keep = { has: (d) => d >= cut };
  const prevOf = (r) => { const i = e.done.indexOf(r); return i > 0 ? e.done.slice(0, i).reverse().find(x => (x.pos || '') === (r.pos || '')) : null; };
  const nOld = rows.filter(r => !keep.has(r.date) && !r.excluded).length;
  const RS = t === 'dga' && !e.sub.endsWith('OLTC') ? resetOf(t, e.u, e.sub.split('|')[0]) : null;
  const divAt = (r, i) => RS && i > 0 && ((rows[i - 1].date >= RS.date) !== (r.date >= RS.date)) ? resetRow(RS, cols.length + 3) : '';
  const body = rows.map((r, i) => divAt(r, i) + `<tr data-date="${r.date}" class="${done(r) ? '' : 'nd'} ${r.excluded ? 'xcl' : ''} ${!keep.has(r.date) && !r.excluded ? 'old' : ''} ${r.src.startsWith('new!') ? 'newrow' : ''}" ${r.excluded ? `title="${esc(r.excluded)}"` : ''}><td>${esc(r.ses || '')}</td><td class="dt ${isAdmin() ? 'ed' : ''} ${inFY(r.date, curFY()) ? 'c-fy' : ''}" data-src="${esc(r.src)}" data-k="date">${fmtDate(r.date)}</td>${cols.map(c => cellHtml(t, r, c, done(r) ? prevOf(r) : null)).join('')}${remOn(t) ? `<td class="rem ${isAdmin() ? 'ed' : ''} ${r.edited?.rem ? 'edited' : ''}" data-src="${esc(r.src)}" data-k="rem">${r.excluded ? '<span class="tag chg">hidden template row · not in PDF</span> ' : ''}${r.note ? `<span class="tag ver" title="${esc(r.note)}">same readings in other bays · verify</span> ` : ''}${esc(r.rem || (done(r) || r.excluded ? '' : 'Not recorded'))}</td>` : ''}${isAdmin() && !latestOnly ? `<td>${r.src.startsWith('new!') ? `<button class="btn sm ghost" data-del="${esc(r.src)}" title="Delete added row">✕</button>` : ''}</td>` : ''}</tr>`).join('') || `<tr><td colspan="${cols.length + 3}" class="dim">No test on record — counted as pending.</td></tr>`;
  const nx = rows.filter(r => r.excluded).length;
  const xrow = nx ? `<tr class="xtoggle"><td colspan="${cols.length + 3}"><button class="btn sm ghost" data-xtoggle>${nx} copied / template row${nx === 1 ? '' : 's'} not printed in the sheet PDF (excluded) — show</button></td></tr>` : '';
  const orow = '';
  const mini = latestOnly ? '' : seqMini(t, e, rows, prevOf);
  return `${mini}<div class="seq-fw"><table class="t seq ${mini ? 'has-m' : ''}">${head}<tbody>${orow}${body}${xrow}</tbody></table></div>${!latestOnly ? `<div class="ent-addw"><a class="btn sm ent-add" href="#/add?t=${t}&u=${encodeURIComponent(e.u)}&sub=${encodeURIComponent(e.sub)}" title="Enter new readings; they go straight to the Google Sheet">＋ Add test results</a>${mini ? '<button type="button" class="btn sm ghost seq-x seq-x1" data-seqx>⇔ Full table</button><button type="button" class="btn sm ghost seq-x seq-x2" data-seqx>⇔ Main results only</button>' : ''}</div>` : ''}`;
}
// Latest results: the latest test with everything needed to verify it — previous and first test of the
// same element, and the change since each (absolute and %), coloured by the circular's change rules.
const NODIFF = new Set(['dTand', 'dC', 'F', 'U', 'I', 'P', 'phi', 'temp', 'O2', 'N2', 'mV']);
// tests where only the main result carries a change from the previous test
const DIFFONLY = { la: ['Icorr'] };
const noDiff = (t, k) => NODIFF.has(k) || (DIFFONLY[t] && !DIFFONLY[t].includes(k));
function latestTable(t, e) {
  const cols = COLS[t], dates = [...new Set(e.done.map(r => r.date))];
  if (!dates.length) return `<div class="lt-none">No test on record since commissioning (${fmtDate(codOf(e.u))}).</div>`;
  const at = (d) => e.done.filter(r => r.date === d).sort((a, b) => (a.pos || '').localeCompare(b.pos || '')).reverse();
  const RS = resetOf(t, e.u, e.sub.split('|')[0]), postD = RS ? dates.filter(d => d >= RS.date) : dates;
  const Ld = dates.at(-1), Pd = dates.at(-2), Fd = postD.length > 2 ? postD[0] : null;
  const L = at(Ld), P = Pd ? at(Pd) : [], F = Fd ? at(Fd) : [];
  const twin = (r, set) => set.find(x => (x.pos || '') === (r.pos || '')) || (set.length === 1 ? set[0] : null);
  const plain = (r, c) => `<td class="r">${c.txt ? esc(cellVal(r, c) || '') : fmt(cellVal(r, c), c.dp)}</td>`;
  const row = (cls, tag, r) => `<tr class="${cls}" data-date="${r.date}"><td class="lt-tag">${tag}</td><td class="dt ${cls === 'lt-l' && inFY(r.date, curFY()) ? 'c-fy' : ''}">${fmtDate(r.date)}</td>${cols.map(c => cls === 'lt-l' ? cellHtml(t, r, c, twin(r, P)) : plain(r, c)).join('')}${remOn(t) ? `<td class="rem">${esc(r.rem || '')}</td>` : ''}</tr>`;
  const diff = (tag, a, b, pct) => !b ? '' : `<tr class="lt-d ${pct ? 'pct' : ''}"><td class="lt-tag">${tag}</td><td class="dim rng">${fmtDate(b.date)} →<br>${fmtDate(a.date)}</td>${cols.map(c => {
      if (c.txt) return `<td>${c.k === 'pos' ? esc(a.pos || '') : ''}</td>`;
      if (noDiff(t, c.k)) return '<td class="r dim">·</td>';
      const x = a.v[c.k], y = b.v[c.k]; if (x == null || y == null) return '<td class="r dim">—</td>';
      const d = pct ? (y ? (x - y) / Math.abs(y) * 100 : null) : x - y;
      const sv = !pct && c.k === 'tand20' ? cellSev(t, 'dTand', d, a) : pct && c.k === 'C' ? cellSev(t, 'dC', d, a) : pct && (NONORM[t] || []).includes(c.k) && d != null && Math.abs(d) > 5 ? 'watch' : '';
      return `<td class="r ${sv ? 'c-' + sv : ''}">${d == null ? '—' : (d > 0 ? '+' : d < 0 ? '−' : '') + fmt(Math.abs(d), pct ? 2 : Math.max(c.dp, 1))}${pct && d != null ? ' %' : ''}</td>`; }).join('')}${remOn(t) ? '<td></td>' : ''}</tr>`;
  const head = `<thead><tr><th style="min-width:128px">Row</th><th style="min-width:116px">Date of test</th>${cols.map(c => `<th class="r ${['dTand', 'dC'].includes(c.k) ? 'chgc' : ''} ${c.h ? 'calc' : ''}" style="min-width:${colW(c)}px">${hd(t, c)}</th>`).join('')}${remOn(t) ? `<th class="remh" style="min-width:${remW([...L, ...P, ...F])}px">Remarks</th>` : ''}</tr></thead>`;
  const body = L.map(r => row('lt-l', 'Latest test', r)).join('')
    + P.map(r => row('lt-p', 'Previous test', r)).join('')
    + L.map(r => diff('Change since previous', r, twin(r, P), false)).join('')
    + F.map(r => row('lt-p lt-f', 'First test (baseline)', r)).join('')
    + L.map(r => diff('Change since first', r, twin(r, F), false)).join('');
  return `<table class="t seq lt">${head}<tbody>${body}</tbody></table>`;
}
function latestBlock(t, e) {
  const ds = [...new Set(e.done.map(r => r.date))], keep = new Set(ds.slice(-2));
  const rows = e.done.filter(r => keep.has(r.date)).sort((x, y) => y.date.localeCompare(x.date));
  const prevOf = (r) => { const i = e.done.indexOf(r); return i > 0 ? e.done.slice(0, i).reverse().find(x => (x.pos || '') === (r.pos || '')) : null; };
  const mini = rows.length ? seqMini(t, e, rows, prevOf) : '';
  return `${mini}<div class="seq-fw">${latestTable(t, e).replace('class="t seq lt"', `class="t seq lt ${mini ? 'has-m' : ''}"`)}</div>${mini ? '<div class="ent-addw"><button type="button" class="btn sm ghost seq-x seq-x1" data-seqx>⇔ Full comparison</button><button type="button" class="btn sm ghost seq-x seq-x2" data-seqx>⇔ Main results only</button></div>' : ''}`;
}
// ------------------------------------------------------------------ DGA main tank: top and bottom kept apart
// Top sample = the main series. Bottom sample = its own collapsed section; until it is opened, each top value
// carries the bottom value of the same date in small type. After an oil filtration the post-filtration
// series is the new normal; the pre-filtration history and the reason for the restart sit in two folds.
const subEl = (e, f) => { const rows = e.rows.filter(f), dn = e.done.filter(f); return { ...e, rows, done: dn, L: dn.at(-1) || null }; };
const noAdd = (h) => h.replace(/<div class="ent-addw">[\s\S]*<\/div>$/, '');
function withBottom(html, bot) {
  const by = new Map(bot.map(r => [r.date, r]));
  return html.replace(/<tr ([^>]*)data-date="([\d-]+)"([\s\S]*?)<\/tr>/g, (tr, a, d) => { const b = by.get(d); if (!b) return tr;
    return tr.replace(/(<td [^>]*data-k="(\w+)"[^>]*>)([\s\S]*?)<\/td>/g, (m, open, k, inner) => { if (k === 'pos') return `${open}${inner}<i class="s2 bt">bottom ↓</i></td>`;
      const c = COLS.dga.find(x => x.k === k), v = b.v[k]; return v == null || !c ? m : `${open}${inner}<i class="s2 bt" title="Bottom sample, same date">${fmt(v, c.dp)}</i></td>`; }); });
}
function dgaSplit(t, e, latestOnly) {
  if (t !== 'dga' || e.sub.endsWith('OLTC')) return '';
  const ph = e.sub.split('|')[0], RS = resetOf('dga', e.u, ph);
  const hasB = e.rows.some(r => r.pos === 'Bottom'); if (!hasB && !RS) return '';
  const post = (r) => !RS || r.date >= RS.date;
  const top = subEl(e, r => r.pos !== 'Bottom' && post(r)), bot = subEl(e, r => r.pos === 'Bottom' && post(r)), pre = RS ? subEl(e, r => r.date < RS.date) : null;
  const tb = (x) => latestOnly ? latestBlock(t, x) : seqTable(t, x, false);
  const nT = (x) => new Set(x.done.map(r => r.date)).size;
  let h = `<div class="dg-split"><div class="dg-sh"><b>Top sample</b><span class="dim">${nT(top)} test${nT(top) === 1 ? '' : 's'}${RS ? ` since the ${RS.when} filtration — the new normal` : ''}<span class="nm-l"> · small figures below each value = bottom sample of the same date</span></span></div>`;
  h += withBottom(tb(top), bot.done);
  if (bot.rows.length) h += `<details class="dg-bot"><summary><span class="dg-st">Bottom sample</span><span class="dim">${nT(bot)} test${nT(bot) === 1 ? '' : 's'}${bot.L ? ` · latest ${fmtDate(bot.L.date)}` : ''}<span class="nm-l"> · its own results, kept separate from the top sample</span></span><span class="caret">▾</span></summary>${noAdd(tb(bot))}</details>`;
  if (RS && pre.rows.length) {
    const pk = (g) => { const xs = pre.done.filter(r => r.v[g] != null); if (!xs.length) return ''; const m = xs.reduce((a, r) => r.v[g] > a.v[g] ? r : a); return `${chem(g)} ${fmt(m.v[g], 0)} ppm (${fmtDate(m.date)}, ${m.pos.toLowerCase()})`; };
    h += `<div class="dg-pre2"><details class="dg-pre"><summary><span class="dg-st">Pre-filtration history</span><span class="dim">${nT(pre)} sample date${nT(pre) === 1 ? '' : 's'} before ${RS.when} · top and bottom · kept for reference</span><span class="caret">▾</span></summary>${noAdd(seqTable(t, pre, false))}</details>
      <details class="dg-why"><summary><span class="dg-st">Why the results restart in ${RS.when}</span><span class="dim">what was done, what the portal uses now, and when the old results matter again</span><span class="caret">▾</span></summary><div class="dg-why-b">
        <p><b>What was done.</b> ${esc(RS.what)} (${RS.when}). Filtering and degassing the oil removes the dissolved gases, so the gas levels drop to near zero and start building up again from the baseline sample of ${fmtDate(RS.date)}.</p>
        <p><b>What the portal shows now.</b> The post-filtration samples are the new normal: the tables above, the limits, the generation rates, the Duval triangle path and the analysis report use only samples from ${fmtDate(RS.date)} onwards. Comparing a new sample with a pre-filtration one would show a false "improvement".</p>
        <p><b>Before filtration (highest values).</b> ${['CH4', 'C2H4', 'C2H6', 'H2', 'TDCG'].map(pk).filter(Boolean).join(' · ')}.</p>
        <p><b>When the old results matter again.</b> If the same gases (here mainly CH₄, C₂H₄, C₂H₆ — a thermal pattern) climb back, compare the new rate of rise with the rate before the repair: a similar rate means the heating source is still active. The pre-filtration history also sets the gas pattern to watch for.</p>
        ${RS.caseHref ? `<p><a class="btn sm" href="${RS.caseHref}">Open the full case history ${IC.arrow}</a></p>` : ''}</div></details></div>`;
  }
  return h + '</div>';
}
// latest values of sister phases side by side (same bay / unit, same design) — a cross-check, not a pass/fail rule
const PCP = { ct: ['tand20', 'C'], bushing: ['tand20', 'C'], winding: ['tand20', 'C'], cb_crm: ['R'], cb_timing: ['open1', 'open2', 'close'], sf6: ['ppm', 'dp'], la: ['Icorr', 'Ith', 'Itotal'], dga: ['TDCG', 'H2', 'C2H2', 'CO', 'H2O', 'BDV'] };
const PCL = { ppm: ['SF6 moisture', 'ppm', 0], dp: ['Dew point', '°C', 1], tand20: ['Corr. tan δ @20 °C', '%', 3], C: ['Capacitance', 'pF', 1], R: ['Contact resistance', 'µΩ', 1], open1: ['Trip TC1', 'ms', 2], open2: ['Trip TC2', 'ms', 2], close: ['Close', 'ms', 2], Icorr: ['Icorr', 'µA', 1], Ith: ['Ith', 'µA', 1], Itotal: ['Itotal', 'µA', 1], TDCG: ['TDCG', 'ppm', 0], H2: ['H₂', 'ppm', 1], C2H2: ['C₂H₂', 'ppm', 1], CO: ['CO', 'ppm', 0], H2O: ['Water', 'ppm', 1], BDV: ['BDV', 'kV', 0] };
function phaseCompare(t, U) {
  const groups = [...groupBy(U.es.filter(e => e.L && /^[RYB]$/.test(e.ph)), e => e.sub.split('|').slice(1).join('|'))].filter(([, es]) => es.length >= 2);
  if (!groups.length) return '';
  const rows = groups.flatMap(([k, es]) => es.sort((a, b) => PHO[a.ph] - PHO[b.ph]) && PCP[t].map(p => {
    const vals = ['R', 'Y', 'B'].map(ph => es.find(e => e.ph === ph)), nums = vals.map(e => e?.L?.v[p]).filter(x => x != null);
    if (nums.length < 2) return '';
    const mean = nums.reduce((a, b) => a + b, 0) / nums.length, dev = mean ? Math.max(...nums.map(x => Math.abs(x - mean) / Math.abs(mean) * 100)) : 0;
    const dates = new Set(vals.filter(Boolean).map(e => e.L.date));
    const [lab, unit, dp] = PCL[p];
    return `<tr><td>${esc(k ? fullName(t, U.u, 'R|' + k, true).replace(/^Rph, /, '') : NOUN[t][0].toUpperCase())}</td><td>${lab} <span class="dim">${unit}</span></td>${vals.map(e => `<td class="r">${e?.L?.v[p] != null ? fmt(e.L.v[p], dp) + (dates.size > 1 ? `<div class="dim sm">${fmtDate(e.L.date)}</div>` : '') : '—'}</td>`).join('')}<td class="r">${fmt(mean, dp)}</td><td class="r">${fmt(dev, 1)} %</td></tr>`; })).join('');
  if (!rows) return '';
  return `<div class="pcmp"><div class="pcmp-h"><b>Phase comparison · latest values</b><span class="dim">sister phases of the same ${HOLDER[t].includes('bay') ? 'bay' : 'unit'} side by side, to verify the readings — judgement stays with the circular limits above</span></div>
    <div class="el-tbl"><table class="t seq pc"><thead><tr><th style="min-width:150px">Element</th><th style="min-width:170px">Parameter</th><th class="r" style="min-width:96px"><span class="ph R">R</span></th><th class="r" style="min-width:96px"><span class="ph Y">Y</span></th><th class="r" style="min-width:96px"><span class="ph B">B</span></th><th class="r" style="min-width:90px">Mean</th><th class="r" style="min-width:150px">Largest deviation from mean</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
}
// everything the short phone header hides, for the # pop-up
function elInfo(t, e, sch) {
  const L = e.L, mk = e.rows.find(r => r.mk)?.mk, sr = isTF(e.u) ? DB.site.units[e.u]?.serials?.[e.ph] : null;
  const st = L ? statusOf(L) : 'none', nT = new Set(e.done.map(r => r.date)).size;
  const prev = L ? e.done.slice(0, e.done.indexOf(L)).reverse().find(x => (x.pos || '') === (L.pos || '')) : null;
  const tile = (k, v, s) => `<div class="i2-k"><span>${k}</span><b>${v}</b>${s ? `<small>${s}</small>` : ''}</div>`;
  const kv = (k, v) => v ? `<div><dt>${k}</dt><dd>${v}</dd></div>` : '';
  const idn = [kv('Unit Sr no.', sr ? esc(sr) : ''), kv('Make', mk ? esc(mk) : ''), kv('Serial / factory test', t === 'bushing' ? bushingSrChip(e.u, e.sub, mk) : ''),
    kv('SAP / nameplate', ['ct', 'la', 'cb_crm', 'cb_timing', 'sf6'].includes(t) ? sapChip(t, e.u, e.ph) : ''), kv('Bay / unit', esc(unitName(e.u))), kv('Test', esc(TESTS[t].name))].join('');
  const cols = COLS[t].filter(c => L && cellVal(L, c) != null && cellVal(L, c) !== '' && !c.txt);
  const rd = (c) => { const v = cellVal(L, c), sv = cellSev(t, c.k, v, L), y = prev?.v[c.k];
    const d = !noDiff(t, c.k) && v != null && y != null && y ? (v - y) / Math.abs(y) * 100 : null;
    return `<div class="i2-r ${sv ? 'sv-' + sv : ''}"><span class="i2-l">${hd(t, c)}</span><b>${fmt(v, c.dp)}</b>${d != null ? `<i class="s2"><span class="${dCls(d, 1)}">${sgn2(d, 1)} %</span> vs ${fmtDate(prev.date)}</i>` : ''}</div>`; };
  const KEYS = (MINI[t] || PCP[t] || []).filter(k => k !== 'mode' && COLS[t].some(c => c.k === k)).slice(0, 4), kc = KEYS.map(k => COLS[t].find(c => c.k === k));
  const hist = [...e.done].reverse().slice(0, 6);
  const hx = hist.length > 1 && kc.length ? `<h4 class="i2-h">Test history <span class="dim">latest ${hist.length} of ${e.done.length}</span></h4><div class="i2-tw"><table class="t i2-t"><thead><tr><th>Date</th>${t === 'dga' ? '<th>Sample</th>' : ''}${kc.map(c => `<th>${hd(t, c)}</th>`).join('')}</tr></thead><tbody>${hist.map(r => `<tr><td>${dt2(r.date)}</td>${t === 'dga' ? `<td>${esc(r.pos || '')}</td>` : ''}${kc.map(c => cellHtml(t, r, c, null)).join('')}</tr>`).join('')}</tbody></table></div>` : '';
  const body = `<div class="inf2">
    <div class="i2-hero ph-${e.ph}">${e.ph !== '-' ? phase(e.ph) : ''}<div class="i2-n"><b>${esc(fullName(t, e.u, e.sub))}</b><span>${[TESTS[t].name, isTF(e.u) ? DB.site.units[e.u]?.rating : bayTitle(e.u)].filter(Boolean).map(esc).join(' · ')}</span></div><span class="pill s-${st}">${esc(SEV_LABEL[st] || st)}</span></div>
    <div class="i2-kpi">${tile('Last test', L ? dt2(L.date) : 'never', L?.ses ? 'session ' + esc(L.ses) : '')}${tile('Next due', oltcHeld(t, e.sub) ? heldTxt() : dueTxt(sch), '')}${tile('Tests on record', String(nT), e.done[0] ? 'since ' + fmtDate(e.done[0].date) : '')}${tile('Commissioned', codOf(e.u) ? dt2(codOf(e.u)) : '—', '')}</div>
    <div class="i2-det"><h4 class="i2-h">Equipment details <span class="dim">tap a value to change it · shared with every device</span></h4>${detailChips(t, e.u, e.sub)}${['ct', 'la', 'cb_crm', 'cb_timing', 'sf6'].includes(t) ? `<div class="i2-sap">${sapChip(t, e.u, e.ph)}</div>` : ''}</div>
    ${L ? `<h4 class="i2-h">Latest test · ${fmtDate(L.date)}${L.pos ? ' · ' + esc(L.pos) + ' sample' : ''}${L.mode ? ' · ' + esc(L.mode) : ''} <span class="dim">all readings</span></h4><div class="i2-g">${cols.map(rd).join('')}</div>${L.rem ? `<div class="i2-rem"><span>Remarks</span>${esc(L.rem)}</div>` : ''}` : '<div class="empty">No test on record yet.</div>'}
    ${hx}</div>`;
  return `<template class="el-info" data-title="${esc(fullName(t, e.u, e.sub, false, true))}">${body}</template>`;
}
/** Element page: the record around this result: service age, trend since the first test, works, resets and the other tests of the same unit / phase. */
function historyCard(t, e) {
  const u = e.u, L = [], cod = codOf(u), ph0 = /^[RYB]$/.test(e.ph) ? e.ph : '-', RS0 = resetOf(t, u, ph0);
  const D = e.done.filter(r => r.pos !== 'Bottom' && (!RS0 || r.date >= RS0.date)), d0 = D[0], dl = D.at(-1);
  if (cod) L.push(`Commissioned ${fmtDate(cod)} — about ${fmt((Date.parse(DB.today) - Date.parse(cod)) / 3.156e10, 1)} years in service.`);
  if (e.done.length) L.push(`${new Set(e.done.map(r => r.date)).size} test date(s) on record, ${fmtDate(e.done[0].date)} to ${fmtDate(e.done.at(-1).date)}${RS0 || D.length < e.done.length ? ` · trend below uses ${RS0 ? 'post-' + esc(RS0.when) + ' ' : ''}${t === 'dga' ? 'top-sample ' : ''}results` : ''}.`);
  else L.push('Never tested since commissioning.');
  const ks = (PCP[t] || []).filter(k => COLS[t].some(c => c.k === k)).slice(0, 3);
  if (D.length > 1) ks.forEach(k => { const c = COLS[t].find(x => x.k === k), a = d0.v[k], b = dl.v[k]; if (a == null || b == null) return;
    const ch = a ? (b - a) / Math.abs(a) * 100 : null;
    L.push(`${c.label || k}: ${fmt(a, c.dp)} at the first test → ${fmt(b, c.dp)} now${ch != null ? ` (<span class="${dCls(ch, 1)}">${sgn2(ch, 1)} %</span>)` : ''}.`); });
  const ph = /^[RYB]$/.test(e.ph) ? e.ph : null, RS = resetOf(t, u, ph || '-');
  if (RS) L.push(`${esc(RS.when)}: ${esc(RS.what)} — results before this are kept for reference only.`);
  WORKS.filter(w => w.eqHref && (w.eqHref.endsWith(`/${u}`) || (ph && w.eqHref.endsWith(`/${u}/${ph}`)))).forEach(w => L.push(`Major work: ${esc(w.title)} (${esc(w.period)}) · status: ${esc(w.status || '')}.`));
  const oth = Object.keys(TESTS).filter(x => x !== t).map(x => { const rs = recs(x, { unit: u }).filter(r => done(r) && (!ph || r.ph === ph || r.ph === '-')); if (!rs.length) return null;
    const r = rs.sort((a, b) => a.date.localeCompare(b.date)).at(-1), st = statusOf(r); return `<a href="#/eq/${encodeURIComponent(u)}?t=${x}">${esc(TESTS[x].short || TESTS[x].name)}</a> ${fmtDate(r.date)}${st && st !== 'ok' && st !== 'none' ? ` · <b>${esc(SEV_LABEL[st])}</b>` : ''}`; }).filter(Boolean);
  if (oth.length) L.push(`Other tests of this ${isTF(u) ? (ph ? 'phase unit' : 'unit') : 'bay'}: ${oth.join(' · ')}.`);
  return `<details class="card mt hx-card"><summary class="card-h"><h3>History and related results</h3><span class="sub">read this result with the equipment's past and its other tests</span></summary><div class="card-b"><ul class="dg-ul">${L.map(x => `<li>${x}</li>`).join('')}</ul></div></details>`;
}
// phones: the table buttons sit in the element header beside # and Graph
function hdrBtns(t, e, latestOnly) {
  if (!(MINI[t] || t === 'cb_timing' || t === 'dga') || !e.done.length) return '';
  const add = latestOnly ? '' : `<a class="hb ent-add" href="#/add?t=${t}&u=${encodeURIComponent(e.u)}&sub=${encodeURIComponent(e.sub)}" title="Add test results">＋<span>Add</span></a>`;
  return `<span class="el-hb">${add}<button type="button" class="hb" data-seqx title="${latestOnly ? 'Full comparison' : 'Full table'}"><span class="hb-on">⇔<span>${latestOnly ? 'Compare' : 'Full'}</span></span><span class="hb-off">⇔<span>Main</span></span></button></span>`;
}
function elementBlock(t, e, latestOnly) {
  if (latestOnly && !e.done.length) return '';
  const sch = elemDue(t, e.u, lastRowDate(e.rows), e.sub);
  const st = e.L ? statusOf(e.L) : 'none', od = sch && sch < DB.today;
  return `<div class="el" data-ph="${e.ph}" data-el="${esc(e.u + '|' + e.sub)}">
    <div class="el-h" data-open="${esc(e.u)}" data-sub="${esc(e.sub)}" title="Open this ${NOUN[t][0]} with full history">
      ${e.ph !== '-' && !(PH_UNIT(e.u, e.ph) && ['bushing', 'winding', 'dga'].includes(t)) ? phase(e.ph) : ''}<b class="nm-l">${esc(fullName(t, e.u, e.sub))}</b><b class="nm-s">${esc(fullName(t, e.u, e.sub, false, true))}</b>${hChip(e.health)}
      <span class="el-due">${oltcHeld(t, e.sub) ? heldTxt() : `<span class="el-dk">${e.L ? 'Next due' : 'Never tested · due'}</span> ${dueTxt(sch)}`}</span>
      <button type="button" class="el-mi" data-mi title="All details: serial numbers, make, dates, latest readings" aria-label="Show all details">#</button>${hdrBtns(t, e, latestOnly)}<span class="el-meta">${t === 'bushing' ? bushingSrChip(e.u, e.sub, e.rows.find(r => r.mk)?.mk) : ''}${isTF(e.u) && DB.site.units[e.u]?.serials?.[e.ph] ? `<span class="el-sr">Unit Sr no. ${esc(DB.site.units[e.u].serials[e.ph])}</span>` : ''}</span><button class="gl-btn" data-gl title="Show the graphs of this element only (until the page is reloaded)">${IC.trend} Graph</button><span class="el-open">${IC.arrow}</span></div>
    ${elInfo(t, e, sch)}<div class="el-b"><div class="el-tbl">${dgaSplit(t, e, latestOnly) || (latestOnly ? latestBlock(t, e) : seqTable(t, e, false))}</div>${e.done.length ? `<div class="el-ch gx ${CHARTG[t] ? 'two' : ''}">${elemChart(t, e)}</div>` : ''}</div></div>`;
}
function unitBlock(t, U, latestOnly) {
  const hs = U.es.map(e => e.health).filter(x => x != null), worstH = hs.length ? Math.min(...hs) : null;
  return `<section class="ub" data-unit="${esc(U.u)}"><header class="ub-h" data-open="${esc(U.u)}" title="Open all ${NOUN[t][1]} of this ${HOLDER[t].split(' ')[0]}">
    <div><div class="ub-k">${isTF(U.u) ? esc(DB.site.units[U.u].rating) : `${kvOf(U.u)} kV bay`}</div><div class="ub-n"><span class="nm-l">${bay2(U.u, true)}</span><span class="nm-s">${bay2(U.u)}</span></div></div>
    <div class="ub-s"><span class="dim">${U.es.length} ${NOUN[t][U.es.length === 1 ? 0 : 1]}</span><span title="Weakest element health">${hChip(worstH)}</span><span class="btn sm">Open ${IC.arrow}</span></div></header>
    ${groupPU(t, U).map(([ph, es]) => (ph ? `<div class="pu-h"><span class="ph ${ph}">${ph}</span><b>${esc(phaseUnitName(U.u, ph))}</b><span class="dim">${es.length} ${NOUN[t][es.length === 1 ? 0 : 1]}</span><a class="btn sm ghost" href="${elHref(t, U.u, ph)}">Open phase unit ${IC.arrow}</a></div>` : '') + es.map(e => elementBlock(t, e, latestOnly)).join('') + (t === 'dga' && ph ? oltcStrip(U.u, ph) : '') + (t === 'dga' && !latestOnly && es.some(e => !e.sub.endsWith('OLTC') && e.done.length) ? resetCard(U.u, ph || '-') + dgaAnalysis(U.u, ph || '-') : '')).join('')}${latestOnly && t !== 'winding' ? phaseCompare(t, U) : ''}</section>`;
}
// ICTs: R / Y / B single-phase units each hold their own bushings, windings and tank
function groupPU(t, U) {
  if (!['bushing', 'winding', 'dga'].includes(t) || !/^(ICT1|ICT2)$/.test(U.u)) return [[null, U.es]];
  return [...groupBy(U.es, e => e.ph)];
}
function oltcStrip(u, ph) {
  const c = oltcCorrelation(u, ph); if (!c) return '';
  return `<div class="oltc-strip c-${c.verdict}"><b>OLTC ↔ main tank</b><span>${esc(c.text)}</span>${c.lag ? `<span class="dim">${esc(c.lag)}</span>` : ''}</div>`;
}
function oltcSection(u, ph) {
  const c = oltcCorrelation(u, ph); if (!c) return '';
  return `<div class="card mt"><div class="card-h"><h3>OLTC ↔ main tank${ph !== '-' ? ` · ${ph}-phase unit` : ''}</h3><span class="sub">the OLTC is a separate compartment of the same unit — its arcing gases must not appear in the main tank</span></div>
    <div class="card-b"><div class="oltc-strip c-${c.verdict}" style="margin:0 0 12px"><b>${c.verdict === 'ok' ? 'Contained' : c.verdict === 'alert' ? 'Suspect leakage' : 'Watch'}</b><span>${esc(c.text)}</span>${c.lag ? `<span class="dim">${esc(c.lag)}</span>` : ''}</div>
    <div class="tbl-wrap"><table class="t seq"><thead><tr><th>Main-tank sample</th><th class="r">Main C₂H₂</th><th class="r">Main H₂</th><th class="r">Main C₂H₂ / H₂</th><th>OLTC sample used</th><th class="r">OLTC C₂H₂</th><th class="r">OLTC H₂</th></tr></thead><tbody>
    ${c.rows.slice().reverse().map(r => `<tr><td>${fmtDate(r.d)}</td><td class="r ${r.mC2H2 > 0 ? 'c-watch' : ''}">${fmt(r.mC2H2, 1)}</td><td class="r">${fmt(r.mH2, 0)}</td><td class="r ${r.ratio > 2 ? 'c-alert' : ''}">${r.ratio == null ? '—' : fmt(r.ratio, 2)}</td><td>${r.oDate ? fmtDate(r.oDate) : '<span class="dim">none before</span>'}</td><td class="r">${fmt(r.oC2H2, 1)}</td><td class="r">${fmt(r.oH2, 0)}</td></tr>`).join('')}</tbody></table></div>
    <p class="note">IEC 60599: in a main tank, C₂H₂/H₂ above 2–3 together with acetylene in the OLTC oil indicates OLTC oil reaching the main tank (barrier or seal leak) rather than a fault inside the main tank.</p></div></div>`;
}

// ------------------------------------------------------------------ filter state
const FILTER = {};   // t -> Set of units (null = all)
function filterUI(t, M) {
  const sel = FILTER[t], all = M.units.map(x => x.u), on = (u) => !sel || sel.has(u);
  const kvs = [400, 220, 132, 33, 11];
  const cnt = sel ? sel.size : all.length;
  return `<details class="dd" id="flt"><summary>${IC.equipment}<span>${cnt === all.length ? `All ${HOLDER[t].includes('bay') ? 'bays' : 'units'} (${all.length})` : `${cnt} of ${all.length} selected`}</span><span class="caret">▾</span></summary>
    <div class="dd-m"><div class="dd-row"><button class="btn sm" data-f="all">Check all</button><button class="btn sm" data-f="none">Uncheck all</button></div>
      <div class="dd-g">${kvs.map(kv => { const n = all.filter(u => kvOf(u) === kv && !isTF(u)).length; return `<label class="${n ? '' : 'dis'}"><input type="checkbox" data-kv="${kv}" ${n ? '' : 'disabled'} ${n && all.filter(u => kvOf(u) === kv && !isTF(u)).every(on) ? 'checked' : ''}> ${kv} kV bays <span class="dim">${n || 'none'}</span></label>`; }).join('')}</div>
      <div class="dd-l">${all.map(u => `<label><input type="checkbox" data-u="${esc(u)}" ${on(u) ? 'checked' : ''}> <b>${esc(unitName(u))}</b> <span class="dim">${esc(isTF(u) ? DB.site.units[u].rating : bayTitle(u))}</span></label>`).join('')}</div></div></details>`;
}
function wireFilter(root, t, M, rerender) {
  const all = M.units.map(x => x.u), set = () => FILTER[t] || new Set(all);
  $$('[data-f]', root).forEach(b => b.onclick = () => { FILTER[t] = b.dataset.f === 'all' ? null : new Set(); rerender(); });
  $$('[data-kv]', root).forEach(c => c.onchange = () => { const s = set(); all.filter(u => kvOf(u) === +c.dataset.kv && !isTF(u)).forEach(u => c.checked ? s.add(u) : s.delete(u)); FILTER[t] = s.size === all.length ? null : s; rerender(); });
  $$('[data-u]', root).forEach(c => c.onchange = () => { const s = set(); c.checked ? s.add(c.dataset.u) : s.delete(c.dataset.u); FILTER[t] = s.size === all.length ? null : s; rerender(); });
}

// ------------------------------------------------------------------ admin inline editing
function wireEditing(root) {
  $$('td.ed', root).forEach(td => td.onclick = (ev) => {
    if (td.querySelector('input')) return; ev.stopPropagation();
    const src = td.dataset.src, k = td.dataset.k, r = DB.records.find(x => x.src === src); if (!r) return;
    const cur = r.edited?.[k]?.raw ?? (k === 'rem' ? r.rem || '' : k === 'date' ? r.date : r.f?.[k] && !r.edited?.[k] ? r.f[k] : (r.v[k] ?? ''));
    const inp = document.createElement('input'); inp.className = 'cell-in'; inp.value = cur; inp.placeholder = k === 'date' ? 'YYYY-MM-DD' : 'value or =formula';
    td.textContent = ''; td.appendChild(inp); inp.focus(); inp.select();
    const save = (keep) => { if (keep) { const raw = inp.value.trim(); const orig = k === 'rem' ? r.rem0 : k === 'date' ? r.date0 : r.v0?.[k]; setCell(src, k, raw === String(orig ?? '') ? null : raw); refresh(); CTX.rerun(); } CTX.rerender(); };
    inp.onkeydown = (e) => { if (e.key === 'Enter') save(true); if (e.key === 'Escape') save(false); };
    inp.onblur = () => save(true);
  });
  $$('[data-add]', root).forEach(b => b.onclick = (ev) => {
    ev.stopPropagation(); const [t, u, ...sub] = b.dataset.add.split('|'); const s = sub.join('|'), L = DB.records.filter(r => r.t === t && r.unit === u && ELEM[t](r) === `${u}|${s}`).at(-1);
    const today = isoLocal(new Date());
    addRow({ t, ...(TANT.includes(t) && VIEW.tv === 5 ? { tv: 5 } : {}), unit: u, pos: L?.pos ?? (t === 'bushing' || t === 'dga' ? s.split('|')[t === 'bushing' ? 0 : 1] : ''), ph: L?.ph ?? phOf(t, s), acting: L?.acting, mode: L?.mode, date: today, ses: '', v: {}, rem: '' });
    refresh(); CTX.rerun(); CTX.rerender();
  });
  $$('[data-del]', root).forEach(b => b.onclick = (ev) => { ev.stopPropagation(); if (confirm('Delete this added row?')) { deleteNewRow(b.dataset.del); refresh(); CTX.rerun(); CTX.rerender(); } });
}

// ------------------------------------------------------------------ test voltage (tan δ tests): 10 kV default, 5 kV on request
export const tvSwitch = (t) => TANT.includes(t) && viewPref('show5') ? `<div class="seg tvseg" title="Tan δ / capacitance results at the chosen test voltage; 10 kV is the default and is used for every judgement">${[10, 5].map(v => `<button class="${VIEW.tv === v ? 'on' : ''}" data-tv="${v}">${v} kV${v === 10 ? ' (default)' : ''}</button>`).join('')}</div>` : '';
const tvBanner = (t) => TANT.includes(t) && VIEW.tv === 5 ? `<div class="tv-ban">Showing <b>5 kV</b> results (${DB.r5.filter(r => r.t === t).length} on record). Health, findings, due dates and targets always use the 10 kV results.</div>` : '';
function wireTV(root) { $$('[data-tv]', root).forEach(b => b.onclick = (ev) => { ev.preventDefault(); ev.stopPropagation(); setTestVoltage(+b.dataset.tv); CTX.rerender({ keepScroll: true }); }); }

// ------------------------------------------------------------------ admin view toggles
export const applyView = () => { const h = document.documentElement; h.classList.toggle('sev-on', isAdmin() && !!viewPref('sev')); if (!viewPref('show5') && VIEW.tv === 5) setTestVoltage(10); h.classList.toggle('no-graphs', !viewPref('graphs')); h.classList.toggle('no-health', !(isMaster() && viewPref('health'))); h.classList.toggle('no-history', !viewPref('history')); h.dataset.ts = tsLevel(); };
/** Text size step −2 … +2; default standard. */
export const tsLevel = () => { const v = viewPref('tsz'); return v == null ? 0 : v; };
const gBtn = () => isAdmin() ? `<button class="tg-btn ${viewPref('graphs') ? 'on' : ''}" data-gtog title="Admin: show or hide all graphs in the results">${IC.trend || ''}<span>Graphs ${viewPref('graphs') ? 'on' : 'off'}</span><i></i></button>` : '';
function wireToggles(root) {
  $$('[data-gtog]', root).forEach(b => b.onclick = (ev) => { ev.preventDefault(); ev.stopPropagation(); setViewPref('graphs', !viewPref('graphs')); applyView();
    $$('[data-gtog]').forEach(x => { x.classList.toggle('on', viewPref('graphs')); x.querySelector('span').textContent = `Graphs ${viewPref('graphs') ? 'on' : 'off'}`; }); });
  $$('[data-btog]', root).forEach(b => b.onclick = (ev) => { ev.preventDefault(); ev.stopPropagation(); setViewPref('blank', !viewPref('blank')); CTX.rerender({ keepScroll: true }); });
  $$('[data-cod]', root).forEach(i => i.onchange = () => { setCod(i.dataset.cod, i.value || null); CTX.rerender({ keepScroll: true }); });
}

// ------------------------------------------------------------------ never tested since commissioning
function neverPanel(t, M) {
  const N = NOUN[t], holder = HOLDER[t].includes('bay') ? 'bays' : 'units';
  if (VIEW.tv === 5 && TANT.includes(t)) return '';
  const blank = M.elements.filter(e => !e.done.length); if (!blank.length || !M.elements.some(e => e.done.length)) return '';
  const blankUnits = M.units.filter(U => U.es.every(e => !e.done.length));
  const interval = t === 'la' ? 'first monsoon window' : t === 'ct' ? '12 / 24 months' : `${months(t, 'x')} months`;
  const tog = isAdmin() ? `<button class="tg-btn ${viewPref('blank') ? 'on' : ''}" data-btog title="Admin: show or hide ${holder} with no test at all in the results below"><span>Blank ${holder} ${viewPref('blank') ? 'shown' : 'hidden'} (${blankUnits.length})</span><i></i></button>`
    : !viewPref('blank') && blankUnits.length ? `<span class="note">${blankUnits.length} blank ${holder} hidden by admin</span>` : '';
  return `<section class="card never mt"><div class="card-h"><span class="nv-ic">${IC.schedule}</span><h3>Never tested since commissioning</h3>
      <span class="sub">${blank.length} ${N[blank.length === 1 ? 0 : 1]} in ${new Set(blank.map(e => e.u)).size} ${holder} have no result on record · due = commissioning date + circular interval (${interval})</span><div class="sp"></div>${tog}</div>
    <div class="tbl-wrap"><table class="t never-t"><thead><tr><th class="nv-u">${holder === 'bays' ? 'Bay' : 'Unit'}</th><th class="nv-e">Never-tested ${N[1]}</th><th class="r nv-x">Commissioned</th><th class="r nv-d">Due<small class="nm-l"> (commissioning + interval)</small></th><th class="nv-x">Status</th></tr></thead><tbody>
    ${[...groupBy(blank, e => e.u)].map(([u, es]) => { const cod = codOf(u), due = codDue(t, u), od = due && due < DB.today, all = es.length === M.units.find(x => x.u === u)?.es.length;
      return `<tr><td class="nv-u"><a href="${elHref(t, u)}"><span class="nm-l">${bay2(u, true)}</span><span class="nm-s">${bay2(u)}</span></a> <span class="dim nm-l">${esc(isTF(u) ? DB.site.units[u].rating : bayTitle(u))}</span>${all ? ' <span class="tag">blank</span>' : ''}<i class="s2 nv-cod">commissioned ${fmtDate(cod) || '—'}</i></td>
        <td class="nv-e">${all ? `all ${es.length} ${N[es.length === 1 ? 0 : 1]}` : `<span class="nm-l">${es.map(e => esc(fullName(t, u, e.sub, true))).join(' · ')}</span><span class="nm-s">${es.map(e => esc(fullName(t, u, e.sub, false, true))).join(' · ')}</span>`}</td>
        <td class="r nv-x">${isAdmin() ? `<input type="date" class="cod-in" data-cod="${esc(u)}" value="${cod || ''}" title="Admin: commissioning date">` : fmtDate(cod)}</td>
        <td class="r nv-d">${dueTxt(due)}</td><td class="nv-x">${od ? 'overdue' : 'due'}</td></tr>`; }).join('')}
    </tbody></table></div></section>`;
}

// ------------------------------------------------------------------ winding: latest results cross-checked (as the sheet's "Last Test Results")
// The six capacitances of one two-winding unit are not independent: C(HV-LV) measured from either end must agree,
// and each GST reading must equal the sum of its GSTg and UST parts (C, and the capacitance-weighted tan δ).
const WG = [['HV-LV', ['C(HV-LV)', 'C(HV)', 'C(HV)+C(HV-LV)']], ['LV-HV', ['C(LV-HV)', 'C(LV)', 'C(LV)+C(HV-LV)']]];
const cSev = (d) => d == null ? '' : Math.abs(d) > 2 ? 'alert' : Math.abs(d) > 1 ? 'watch' : 'ok';
const tSev = (d) => d == null ? '' : Math.abs(d) > 25 ? 'alert' : Math.abs(d) > 10 ? 'watch' : 'ok';
const CHK = { ok: 'consistent', watch: 'check set-up', alert: 're-test / verify connections', '': '' };
export function windingChecks(L) {
  const v = (a, k) => L[a]?.v[k], out = [];
  if (L['C(HV-LV)'] && L['C(LV-HV)']) { const a = v('C(HV-LV)', 'C'), b = v('C(LV-HV)', 'C'), d = (a - b) / a * 100;
    out.push({ k: 'Inter-winding C from both ends (UST)', f: '[C(HV-LV) − C(LV-HV)] ÷ C(HV-LV)', calc: a, meas: b, cl: 'C(HV-LV)', ml: 'C(LV-HV)', d, u: 'pF', dp: 1, sev: cSev(d) }); }
  for (const [side, [ust, gstg, gst]] of WG) if (L[ust] && L[gstg] && L[gst]) {
    const calc = v(gstg, 'C') + v(ust, 'C'), meas = v(gst, 'C'), d = (calc - meas) / meas * 100;
    out.push({ k: `${side}: ${gstg} + ${ust} = GST`, f: '(GSTg + UST − GST) ÷ GST', calc, meas, cl: 'calculated', ml: 'measured GST', d, u: 'pF', dp: 1, sev: cSev(d) });
    const tc = (v(gstg, 'C') * v(gstg, 'tand') + v(ust, 'C') * v(ust, 'tand')) / calc, tm = v(gst, 'tand'), dt = tm ? (tc - tm) / tm * 100 : null;
    out.push({ k: `${side}: GST tan δ = C-weighted tan δ of its parts`, f: '(C·tanδ GSTg + C·tanδ UST) ÷ (C GSTg + C UST)', calc: tc, meas: tm, cl: 'calculated', ml: 'measured GST', d: dt, u: '%', dp: 3, sev: tSev(dt) });
  }
  return out;
}
function windingLatest(M) {
  const blocks = [];
  for (const U of M.units) {
    const pus = groupPU('winding', U).filter(([, es]) => es.some(e => e.L)); if (!pus.length) continue;
    const cards = pus.map(([ph, es]) => {
      const L = {}; for (const e of es) if (e.L) L[e.sub.split('|')[1]] = e.L;
      const name = ph ? `${shortUnit(U.u)}, ${ph}ph` : shortUnit(U.u);
      const groups = U.u === 'BUS_REACTOR' ? [['HV-E', Object.keys(L)]] : WG;
      const dates = new Set(Object.values(L).map(r => r.date));
      const REA = U.u === 'BUS_REACTOR';
      const IP = Object.values(L).some(r => r.v.I != null || r.v.P != null);   // the sheet leaves I and P blank for windings
      const rows = groups.map(([side, acts]) => acts.filter(a => L[a]).map((a, i, arr) => { const r = L[a], x = r.v;
        return `<tr data-date="${r.date}">${i === 0 && !REA ? `<td rowspan="${arr.length}" class="wl-side">${side}</td>` : ''}<td>${esc(r.mode || WMODE[a] || '')}</td><td><b>${esc(a)}</b></td><td>${esc(r.ses || '')}</td><td>${fmtDate(r.date)}</td>
          <td class="r">${fmt(x.C, 1)}</td><td class="r">${fmt(x.tand, 3)}</td><td class="r">${fmt(x.U, 2)}</td>${IP ? `<td class="r">${fmt(x.I, 2)}</td><td class="r">${fmt(x.P, 2)}</td>` : ''}<td class="r">${fmt(x.F, 2)}</td><td class="r">${fmt(x.temp, 0)}</td>
          <td class="r c-${cellSev('winding', 'tand20', x.tand20, r)}"><b>${fmt(x.tand20, 3)}</b></td><td class="r c-${cellSev('winding', 'dTand', x.dTand, r)}">${fmt(x.dTand, 3)}</td><td class="r c-${cellSev('winding', 'dC', x.dC, r)}">${fmt(x.dC, 2)}</td></tr>`; }).join('')).join('');
      const ck = windingChecks(L);
      return `<div class="wl-pu" data-ph="${ph || '-'}"><div class="wl-h">${ph ? `<span class="ph ${ph}">${ph}</span>` : ''}<b>${esc(name)}</b>${ph && DB.site.units[U.u]?.serials?.[ph] ? `<span class="dim">Sr ${esc(DB.site.units[U.u].serials[ph])}</span>` : ''}${dates.size > 1 ? `<span class="lg d-fy">readings from ${dates.size} different dates</span>` : ''}<a class="btn sm ghost" href="${elHref('winding', U.u, ph || null)}">Open ${IC.arrow}</a></div>
        <div class="el-tbl"><table class="t seq wl"><thead><tr>${REA ? '' : '<th style="min-width:70px">Winding</th>'}<th style="min-width:56px">Mode</th><th style="min-width:128px">C (acting)</th><th style="min-width:68px">Session</th><th style="min-width:100px">Date of test</th><th class="r" style="min-width:90px">C (pF)</th><th class="r" style="min-width:78px">Tan δ %</th><th class="r" style="min-width:62px">U (kV)</th>${IP ? '<th class="r" style="min-width:62px">I (mA)</th><th class="r" style="min-width:62px">P (W)</th>' : ''}<th class="r" style="min-width:62px">F (Hz)</th><th class="r" style="min-width:60px">Temp °C</th><th class="r calc">Corr. tan δ %<small>at 20 °C</small></th><th class="r calc">Tan δ rise<small>vs previous</small></th><th class="r calc">C change %<small>vs previous</small></th></tr></thead><tbody>${rows}</tbody></table></div>
        ${ck.length ? `<div class="wl-ck">${ck.map(c => `<div class="ck c-${c.sev}"><div class="ck-k">${esc(c.k)}</div><div class="ck-v"><span>${c.cl} <b>${fmt(c.calc, c.dp)}</b></span><span>${c.ml} <b>${fmt(c.meas, c.dp)}</b></span><span class="ck-d">${c.d > 0 ? '+' : c.d < 0 ? '−' : ''}${fmt(Math.abs(c.d), 2)} %</span></div><div class="ck-f">${esc(c.f)} · <b>${CHK[c.sev]}</b></div></div>`).join('')}</div>` : ''}</div>`;
    });
    // sister phase units side by side
    const sis = pus.length > 1 ? (() => { const acts = WG.flatMap(([, a]) => a);
      const rows = acts.map(a => { const es = ['R', 'Y', 'B'].map(ph => U.es.find(e => e.ph === ph && e.sub.endsWith('|' + a))?.L); if (es.filter(Boolean).length < 2) return '';
        const cs = es.filter(Boolean).map(r => r.v.C), m = cs.reduce((x, y) => x + y, 0) / cs.length, dev = Math.max(...cs.map(c => Math.abs(c - m) / m * 100));
        const ts = es.filter(Boolean).map(r => r.v.tand20), spread = Math.max(...ts) - Math.min(...ts);
        return `<tr><td><b>${esc(a)}</b> <span class="dim">${WMODE[a] || ''}</span></td>${es.map(r => `<td class="r">${r ? fmt(r.v.C, 1) : '—'}</td>`).join('')}<td class="r ${dev > 3 ? 'c-watch' : ''}">${fmt(dev, 2)} %</td>${es.map(r => `<td class="r c-${r ? cellSev('winding', 'tand20', r.v.tand20, r) : ''}">${r ? fmt(r.v.tand20, 3) : '—'}</td>`).join('')}<td class="r ${spread > 0.1 ? 'c-watch' : ''}">${fmt(spread, 3)}</td></tr>`; }).join('');
      return rows ? `<div class="wl-pu wl-sis"><div class="wl-h"><b>${esc(shortUnit(U.u))} · R / Y / B phase units compared</b><span class="dim">identical single-phase units — capacitance within ~3 % and corrected tan δ within 0.1 % of each other is expected</span></div>
        <div class="el-tbl"><table class="t seq"><thead><tr><th style="min-width:170px">C (acting)</th><th class="r" style="min-width:90px">C Rph (pF)</th><th class="r" style="min-width:90px">C Yph (pF)</th><th class="r" style="min-width:90px">C Bph (pF)</th><th class="r" style="min-width:110px">C largest dev. from mean</th><th class="r" style="min-width:90px">tan δ20 Rph</th><th class="r" style="min-width:90px">tan δ20 Yph</th><th class="r" style="min-width:90px">tan δ20 Bph</th><th class="r" style="min-width:100px">tan δ20 spread</th></tr></thead><tbody>${rows}</tbody></table></div></div>` : ''; })() : '';
    blocks.push(`<section class="ub" data-unit="${esc(U.u)}"><header class="ub-h" data-open="${esc(U.u)}"><div><div class="ub-k">${esc(DB.site.units[U.u]?.rating || '')}</div><div class="ub-n">${esc(unitName(U.u))}</div></div><div class="ub-s"><span class="btn sm">Open ${IC.arrow}</span></div></header>${cards.join('')}${sis}</section>`);
  }
  return blocks.join('');
}

// ------------------------------------------------------------------ sections
const FYS = () => { const y = parseInt(curFY(), 10); return [-1, 0, 1, 2].map(i => `${y - i}-${String(y - i + 1).slice(2)}`); };
export const nextFY = () => { const y = parseInt(curFY(), 10) + 1; return `${y}-${String(y + 1).slice(2)}`; };
let FY_SEL = null, RANK_SEL = {}, CLASS_SEL = {}, LT_MODE = 'date';

export function renderSections(t, mount) {
  const T = TESTS[t], M = model(t), fy = FY_SEL || curFY(), N = NOUN[t];
  const pr = progress(t, M, fy);
  const latest = M.elements.filter(e => e.L);
  const sevs = latest.map(e => statusOf(e.L));
  const testedFY = countEls(t, M.elements).filter(e => e.done.some(r => inFY(r.date, fy))).length;
  const unitsFY = new Set(M.elements.filter(e => e.done.some(r => inFY(r.date, fy))).map(e => e.u)).size;
  const bad = sevs.filter(s => SEV[s] >= 3).length, watch = sevs.filter(s => s === 'watch').length;
  const hs = latest.map(e => e.health).filter(x => x != null), avgH = hs.length ? Math.round(hs.reduce((a, b) => a + b, 0) / hs.length) : null;
  const weakest = latest.filter(e => e.health != null).sort((a, b) => a.health - b.health)[0];
  const holder = HOLDER[t].includes('bay') ? 'bays' : 'units';
  const card = (cls, ic, k, v, d, extra = '') => `<div class="fcard ${cls}"><div class="fc-ic">${ic}</div><div class="fc-k">${k}</div><div class="fc-v">${v}</div><div class="fc-d">${d}</div>${extra}</div>`;
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  const ringPct = pr.T.pct ?? 0;
  const html = `
  ${t === 'dga' ? oltcBar() : ''}
  ${neverPanel(t, M)}

  ${viewPref('ranking') ? '' : '<!--rank-off-->'}<details class="sec" id="secRank" ${viewPref('ranking') ? '' : 'hidden'}><summary><span class="sec-t">${IC.standards} Fleet ranking</span><span class="dim">${N[1]} of the same voltage class / rating ranked by any circular parameter</span><span class="caret">▾</span></summary>
    <div class="sec-b"><div class="rank-class"><span class="note">Comparable class</span><div class="seg" id="classSeg"></div></div><div class="seg" id="rankSeg">${RANKP[t].map((p, i) => `<button class="${(RANK_SEL[t] ?? 0) === i ? 'on' : ''}" data-i="${i}">${p.label}</button>`).join('')}</div>
    <div class="rank-wrap"><canvas id="rankCv2"></canvas></div><p class="note" id="rankNote"></p></div></details>

  <details class="sec" open><summary><span class="sec-t">${IC.schedule} Yearly progress · ${esc(T.name)}</span><span class="dim">target: the larger of what the circular makes due and one more than half the population${t === 'la' ? ' (LA: all every year, half by 30 Sep)' : ''} · admin can declare the target</span><span class="caret">▾</span></summary>
    <div class="sec-b"><div class="toolbar"><a class="btn pri" href="#/targets?t=${t}">${IC.schedule} Set FY targets</a><span class="note">${months(t, 'x') < 12 || t === 'ct' ? `Frequency: ${t === 'ct' ? '400 kV 2-yearly · 220 kV yearly' : t === 'la' ? 'pre- and post-monsoon (2 per year)' : t === 'dga' ? '½-yearly (2 per year)' : ''}` : `Frequency: every ${months(t, 'x') / 12 === 1 ? 'year' : months(t, 'x') / 12 + ' years'}`}</span></div>
    ${lastFyStrip(t, M, fy, pr)}${progressTable(t, pr, fy)}</div></details>

  ${t === 'winding' ? `<details class="sec" id="secWL"><summary><span class="sec-t">${IC.findings} Latest tan δ results · cross-checked</span><span class="dim">latest test of each phase unit with the sheet's checks — C(HV-LV) from both ends, GST = GSTg + UST (C and tan δ), and R / Y / B compared</span><span class="caret">▾</span></summary>
    <div class="sec-b"><div id="secWLb">${windingLatest(M)}</div><p class="note">Checks are measurement-consistency rules used in practice (Doble / IEEE C57.152 test-set-up checks): within 1 % consistent, 1–2 % check the set-up, over 2 % re-test. They validate the readings; the insulation itself is judged on corrected tan δ against the circular.</p></div></details>` : ''}

  <details class="sec" id="secLatest"><summary><span class="sec-t">${IC.findings} Latest test results</span><span class="dim">latest completed test of each ${N[0]} with previous & first test and the change since each · graphs always show the full history</span><span class="caret">▾</span></summary>
    <div class="sec-b"><div class="toolbar"><div class="seg lt-mode" role="group" aria-label="Arrange latest results"><button type="button" data-ltm="date" class="${LT_MODE === 'date' ? 'on' : ''}" aria-pressed="${LT_MODE === 'date'}">Latest by date</button><button type="button" data-ltm="bay" class="${LT_MODE === 'bay' ? 'on' : ''}" aria-pressed="${LT_MODE === 'bay'}">Bay sequence</button></div>${tvSwitch(t)}<details class="lg-key"><summary title="What the colours mean">ⓘ Colour key</summary><span class="legend">${legend(t)}</span></details></div>${tvBanner(t)}<div id="seqLatest" class="lt-root"></div></div></details>

  <details class="sec" open id="secAll"><summary><span class="sec-t">${IC.norms} Detailed test results · sequence-wise</span><span class="dim">every test of every ${N[0]}, as in the sheet — click a ${HOLDER[t].split(' ')[0]} or ${N[0]} to open it</span><span class="caret">▾</span></summary>
    <div class="sec-b"><div class="toolbar">${filterUI(t, M)}${tvSwitch(t)}<details class="lg-key"><summary title="What the colours mean">ⓘ Colour key</summary><span class="legend">${legend(t)}</span></details></div>${tvBanner(t)}<div id="seqAll"></div></div></details>

  ${literature(t, TESTS[t].name)}
  ${t === 'ct' ? ctLiterature() : ''}
`;
  mount.innerHTML = html;
  wireCtLiterature(mount); wireLiterature(mount);
  const drawSeq = () => {
    const sel = FILTER[t], us = M.units.filter(U => (!sel || sel.has(U.u)) && (viewPref('blank') || U.es.some(e => e.done.length)));
    $('#seqAll', mount).innerHTML = us.map(U => unitBlock(t, U, false)).join('') || '<div class="empty">Nothing selected — use the filter.</div>';
    LT_US = us; $('#seqLatest', mount).innerHTML = ''; if ($('#secLatest', mount)?.open) drawLatest();
    $$('#seqAll [data-open]', mount).forEach(el => el.onclick = (ev) => { if (ev.target.closest('td.ed, input, button[data-add], button[data-del], [data-gl], [data-fr], [data-mi], [data-seqx], .el-meta, .el-hb, a')) return; openElement(t, el.dataset.open, el.dataset.sub || null); });
    wireEditing(mount); wireChartChips(mount);
  };
  let LT_US = [];
  const drawLatest = () => {
    const box = $('#seqLatest', mount); if (!box) return;
    if (LT_MODE === 'bay') box.innerHTML = LT_US.map(U => unitBlock(t, U, true)).join('') || '<div class="empty">Nothing selected.</div>';
    else {
      const all = LT_US.flatMap(U => U.es), ord = new Map(all.map((e, i) => [e, i]));
      const es = all.filter(e => e.L).sort((a, b) => b.L.date.localeCompare(a.L.date) || ord.get(a) - ord.get(b));
      box.innerHTML = [...groupBy(es, e => e.L.date)].map(([d, xs]) => `<section class="ltd"><header class="ltd-h">${dt2(d)}<span class="ltd-n">${xs.length} ${NOUN[t][xs.length === 1 ? 0 : 1]} tested</span><span class="ltd-u">${[...new Set(xs.map(e => e.u))].map(u => `<span class="nm-l">${esc(unitName(u))}</span><span class="nm-s">${esc(abbr(u))}</span>`).join(' · ')}</span></header>${xs.map(e => elementBlock(t, e, true)).join('')}</section>`).join('') || '<div class="empty">No completed test on record.</div>';
    }
    box.querySelectorAll('.el-h[data-open]').forEach(h => { h.removeAttribute('data-open'); h.removeAttribute('title'); });
    box.querySelectorAll('.ub-h[data-open]').forEach(h => h.removeAttribute('data-open'));
    wireEditing(box); applyView();
  };
  $('#secLatest', mount)?.addEventListener('toggle', (ev) => { if (ev.target.id === 'secLatest' && ev.target.open && !$('#seqLatest', mount).children.length) drawLatest(); });
  $$('[data-ltm]', mount).forEach(b => b.onclick = (ev) => { ev.preventDefault(); ev.stopPropagation(); LT_MODE = b.dataset.ltm; $$('[data-ltm]', mount).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); drawLatest(); });
  drawSeq();
  applyView(); wireToggles(mount); wireTV(mount);
  $$('#secWLb [data-open]', mount).forEach(el => el.onclick = () => openElement('winding', el.dataset.open));
  wireInteractive(mount); wireOltc(mount, () => CTX.rerender({ keepScroll: true }));
  wireFilter(mount, t, M, () => CTX.rerender({ keepScroll: true }));
  $$('#fySeg button, .ly-prev, .ly-nav[data-fy], .ly-now', mount).forEach(b => b.onclick = () => { FY_SEL = b.dataset.fy; CTX.rerender({ keepScroll: true }); });
  $$('[data-tgt]', mount).forEach(inp => inp.onchange = () => { setTarget(inp.dataset.tgt, inp.value === '' ? null : inp.value); CTX.rerender({ keepScroll: true }); });
  // ranking (drawn when opened)
  const drawRank = () => rankChart(t, M, RANK_SEL[t] ?? 0, mount);
  $('#secRank', mount).addEventListener('toggle', (e) => { if (e.target.open) drawRank(); });
  $$('#rankSeg button', mount).forEach(b => b.onclick = () => { RANK_SEL[t] = +b.dataset.i; $$('#rankSeg button', mount).forEach(x => x.classList.toggle('on', x === b)); drawRank(); });
}

function legend(t) {
  return `<span class="lg c-ok">within limit</span><span class="lg c-watch">watch</span><span class="lg c-alert">beyond circular</span><span class="lg c-critical">critical</span><span class="lg fxl">ƒ formula</span><span class="lg c-fy">tested this FY</span>`;
}

function lastFyStrip(t, M, fy, pr) {
  // one FY at a time (current by default) with small previous / next buttons
  const chip = (k, v, d = '') => `<div class="ly-c"><span>${k}</span><b>${v}</b>${d ? `<small>${d}</small>` : ''}</div>`;
  const all = [...FYS()].sort(), i = all.indexOf(fy), prev = all[i - 1], next = all[i + 1], cur = curFY();
  const tag = fy === cur ? 'current FY' : fy === nextFY() ? 'next FY' : fy < cur ? 'past FY' : '';
  const nav = (f, dir) => f ? `<button type="button" class="ly-nav" data-fy="${f}" aria-label="Show FY ${f}" title="FY ${f}">${dir < 0 ? '‹' : ''}<span>FY ${f}</span>${dir > 0 ? '›' : ''}</button>` : '<span class="ly-nav off" aria-hidden="true"></span>';
  return `<div class="ly ly1">${nav(prev, -1)}
    <div class="ly-g cur"><div class="ly-h">FY ${fy} <span class="dim">${tag}</span>${fy !== cur ? ` <button type="button" class="ly-now" data-fy="${cur}">back to FY ${cur}</button>` : ''}</div>${chip('Target', pr.T.target, pr.T.override ? 'declared' : 'calculated')}${chip('Achieved', pr.T.prog, `${pr.T.pct ?? 0} %`)}${t === 'la' ? chip('By 30 Sep', `${pr.T.h1} / ${pr.T.h1Target}`, 'half-year: 50 %') : ''}${chip('Pending', Math.max(0, pr.T.target - pr.T.prog))}</div>
    ${nav(next, 1)}</div>`;
}
function progressTable(t, pr, fy) {
  const adm = isAdmin(), [, end] = fyRange(fy);
  const NN = PNOUN[t][1];
  const pt = (prog, target, pop, inp, extra) => `<div class="pg-pt"><b class="pg-p">${prog}</b><span class="pg-s">/</span>${inp || `<span class="pg-t">${target}</span>`}${extra || ''}</div><div class="pg-n tot">total ${pop} ${pop === 1 ? PNOUN[t][0] : NN}</div>`;
  const pm = (pct) => pct == null ? '' : `<div class="pg-pm">${pct} %</div>`;
  const pc = (pct, full, prog) => pct == null ? (prog ? `<span class="dim">tested ahead of due</span>` : '<span class="dim">not due this FY</span>') : `<div class="pg-pc"><span class="pnum">${pct} %</span><div class="pbar ${full ? 'big' : ''}"><span style="width:${pct}%" class="${pct >= 100 ? 'full' : ''}"></span></div></div>`;
  const ld = (last, next, by) => `<div class="pg-ld"><span class="pg-l ${last && inFY(last, fy) ? 'c-fy' : ''}">${last ? fmtDate(last) : '<span class="dim">never tested</span>'}</span><span class="pg-nx">${dueTxt(next)}</span>${by || ''}</div>`;
  return `<div class="tbl-wrap"><table class="t prog pg2"><thead><tr><th>${HOLDER[t].includes('bay') ? 'Bay' : 'Unit'}</th><th>Progress / target<small class="nm-l">FY ${fy} · population</small></th><th class="pg-pch" style="min-width:120px">%</th><th>Last tested<small>next due</small></th><th>Pending</th></tr></thead><tbody>
  ${pr.rows.map(r => `<tr><td><a href="#/eq/${r.u}?t=${t}"><span class="nm-l">${bay2(r.u, true)}</span><span class="nm-s">${bay2(r.u)}</span></a>${isTF(r.u) ? '' : ` <span class="dim">${esc(bayTitle(r.u))}</span>`}</td>
    <td class="pg-c">${pm(r.pct)}${pt(r.prog, r.target, r.pop, adm ? `<input class="tgt" type="number" min="0" data-tgt="${t}|${fy}|${esc(r.u)}" value="${r.override ? r.target : ''}" placeholder="${r.auto}" title="Admin: target (blank = calculated)">` : '', `${r.override && !adm ? ' <span class="tag ver" title="Set by admin">set</span>' : ''}${r.extra ? ` <span class="dim" title="Tested though not due">+${r.extra}</span>` : ''}`)}</td>
    <td class="pg-pcc">${pc(r.pct, false, r.prog)}</td>
    <td class="pg-c">${ld(r.last, r.next, r.by && r.next && (!r.last || r.by.last !== r.last) ? `<div class="due-by">${esc(r.by.k)} · ${r.by.last ? 'last ' + fmtDate(r.by.last) : 'never tested'}</div>` : '')}</td><td class="pg-c"><b class="pg-pend">${Math.max(0, r.target - r.prog)}</b></td></tr>`).join('')}
  </tbody><tfoot><tr><td><b>Total</b></td><td class="pg-c">${pm(pr.T.pct)}${pt(pr.T.prog, pr.T.target, pr.T.pop, adm ? `<input class="tgt" type="number" min="0" data-tgt="${t}|${fy}|*" value="${pr.T.override ? pr.T.target : ''}" placeholder="${pr.T.autoTarget}" title="Annual target (blank = policy ⌊N/2⌋+1${t === 'la' ? ', LA 100 %' : ''})">` : '')}</td><td class="pg-pcc">${pc(pr.T.pct, true)}</td><td></td><td class="pg-c"><b class="pg-pend">${Math.max(0, pr.T.target - pr.T.prog)}</b></td></tr></tfoot></table></div>
  <p class="note"><b>Target:</b> ${t === 'la' ? `all ${pr.T.pop} LAs every year (100 %) and half of them (${pr.T.h1Target}) by 30 Sep` : `the larger of what falls due under the circular (${pr.T.due}, the sum of the rows) and the policy of one more than half the population (⌊${pr.T.pop} ÷ 2⌋ + 1 = ${pr.T.policy}) — <b>${pr.T.autoTarget}</b>`}; per ${HOLDER[t].includes('bay') ? 'bay' : 'unit'} the calculated figure is what falls due under the circular (${pr.T.due} in total). </p>
  <p class="note">Next due: <b class="due due-red">overdue</b> <b class="due due-yel">within a month</b> <b class="due due-grn">not yet due</b> · <span class="lg c-fy">tested in FY ${fy}</span>. ${adm ? 'Type a number in "Target" to declare the annual target (leave blank for the calculated value).' : 'Admin can declare the annual target.'}</p>`;
}

// Comparable class of an element: same voltage class, rating and position (make where known).
export function classOf(t, e) {
  if (isTF(e.u)) {
    const rating = e.u === 'BUS_REACTOR' ? '125 MVAr reactor' : e.u === 'SPARE_ICT' ? '167 MVA 1-ph ICT' : '501 MVA ICT (167 MVA 1-ph units)';
    const make = DB.site.units[e.u]?.make ? ` · ${DB.site.units[e.u].make}` : '';
    if (t === 'bushing') return `${e.sub.split('|')[1] || 'Phase'} bushings · ${rating}`;
    if (t === 'winding') return `${e.sub.split('|')[1]} · ${rating}${make}`;
    if (t === 'dga') return `${e.sub.split('|')[1] === 'OLTC' ? 'OLTC compartments' : 'Main tanks'} · ${rating}${make}`;
    return rating;
  }
  return `${kvOf(e.u)} kV ${NOUN[t][1]}`;
}
// bay / unit name first, then the element: "Bay 205 Ahilyanagar · R · CT" (short form on phones)
function rankLabel(t, e) {
  const ph = /^[RYB]$/.test(e.ph) ? e.ph : '', sm = matchMedia('(max-width:640px)').matches;
  const own = fullName(t, e.u, e.sub, false, true), bay = sm ? abbr(e.u) : unitName(e.u).replace(/^Bay (\d+) - /, 'Bay $1 ');
  const rest = [ph, own.replace(new RegExp('^' + (ph ? ph + 'ph,? ?' : '')), '').replace(new RegExp('^(Bay )?' + e.u + '\\b,? ?'), '').replace((abbr(e.u).split(' · ')[1] || '\u0000') + ' ', '')].filter(Boolean).join(' · ');
  const [b1, b2] = bay2Lines(e.u); return [b1, [b2, rest].filter(Boolean).join(' · ')];
}
function rankChart(t, M, i, mount) {
  const p = RANKP[t][i], cv = $('#rankCv2', mount); if (!cv) return;
  const classes = [...new Set(M.elements.filter(e => e.L).map(e => classOf(t, e)))].sort();
  const cls = classes.includes(CLASS_SEL[t]) ? CLASS_SEL[t] : classes[0];
  const cs = $('#classSeg', mount);
  if (cs) { cs.innerHTML = classes.map(c => `<button class="${c === cls ? 'on' : ''}" data-c="${esc(c)}">${esc(c)}</button>`).join(''); $$('button', cs).forEach(b => b.onclick = () => { CLASS_SEL[t] = b.dataset.c; rankChart(t, M, RANK_SEL[t] ?? 0, mount); }); }
  const rows = M.elements.filter(e => e.L && p.get(e.L) != null && classOf(t, e) === cls).map(e => ({ e, v: p.get(e.L), sev: cellSev(t, p.k, p.get(e.L), e.L) || 'ok' }))
    .sort((a, b) => p.asc ? a.v - b.v : (p.abs ? Math.abs(b.v) - Math.abs(a.v) : b.v - a.v)).slice(0, 40);
  const old = Chart.getChart(cv); if (old) old.destroy();
  cv.parentElement.style.height = Math.max(160, 40 + rows.length * 32) + 'px';
  const c = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const col = { ok: c('--brand-2'), watch: c('--watch'), alert: c('--alert'), critical: c('--crit') };
  new Chart(cv, { type: 'bar', data: { labels: rows.map(r => rankLabel(t, r.e)), datasets: [{ data: rows.map(r => r.v), backgroundColor: rows.map(r => col[r.sev] + (r.sev === 'ok' ? '99' : '')), borderRadius: 4, barThickness: 13 }] },
    options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, animation: { duration: 400 }, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (it) => `${fmt(it.raw, p.dp)} ${p.unit} · ${fmtDate(rows[it.dataIndex].e.L.date)}` } } },
      onClick: (_e, els) => { if (els[0]) { const r = rows[els[0].index]; openElement(t, r.e.u, r.e.sub); } },
      scales: { x: (() => { const ta = thirdsAxis(rows.map(r => r.v)); return { grid: { color: c('--line') }, ...ta, ticks: { color: c('--ink-3'), ...(ta.ticks || {}) }, title: { display: true, text: `${p.label} (${p.unit})`, color: c('--ink-3') } }; })(), y: { grid: { display: false }, ticks: { color: c('--ink-2'), font: { size: 11 } } } } } });
  $('#rankNote', mount).textContent = `Compared only within one class — same voltage class, rating and position (make where recorded). Latest completed test of each ${NOUN[t][0]}; colours follow the circular / industry rule; click a bar to open it.`;
}


// ------------------------------------------------------------------ scorecards (CT / bushing element pages)
const SC_T = ['ct', 'bushing'];
const sgn = (x, dp) => x == null ? '—' : (x > 0 ? '+' : x < 0 ? '−' : '') + fmt(Math.abs(x), dp);
/** Range strip: coloured limit bands, the value as a bar and (tan δ) the previous test as a hollow dot. */
function bandStrip(kind, v, prev) {
  const [lo, hi, bands, ticks] = kind === 't' ? [0, 1, [[0, .5, 'g'], [.5, .7, 'y'], [.7, 1, 'r']], [0, .5, .7, 1]] : [-10, 15, [[-10, -5, 'r'], [-5, 10, 'g'], [10, 15, 'r']], [-10, -5, 0, 10, 15]];
  const X = (x) => ((Math.max(lo, Math.min(hi, x)) - lo) / (hi - lo) * 100).toFixed(2) + '%';
  return `<div class="bstrip">${bands.map(([a, b, c]) => `<i class="bz ${c}" style="left:${X(a)};width:calc(${X(b)} - ${X(a)})"></i>`).join('')}${kind === 'c' ? `<i class="b0" style="left:${X(0)}"></i>` : ''}${prev != null ? `<i class="bp" style="left:${X(prev)}"></i>` : ''}${v != null ? `<i class="bm" style="left:${X(v)}"></i>` : ''}${ticks.map(x => `<span style="left:${X(x)}">${x > 0 && kind === 'c' ? '+' : ''}${x}</span>`).join('')}</div>`;
}
function spark(vals, lo, hi, cls) {
  const v = vals.filter(x => x != null); if (v.length < 2) return '<svg class="spk"></svg>';
  if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
  const w = 150, h = 26, xs = v.map((_, i) => 5 + i * (w - 10) / (v.length - 1)), ys = v.map(y => h - 4 - (y - lo) / (hi - lo) * (h - 8));
  return `<svg class="spk ${cls}" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><polyline pathLength="1" points="${xs.map((x, i) => `${x.toFixed(1)},${ys[i].toFixed(1)}`).join(' ')}"/>${xs.map((x, i) => `<circle cx="${x.toFixed(1)}" cy="${ys[i].toFixed(1)}" r="2.5"/>`).join('')}</svg>`;
}
const elFindings = (t, u, e) => { const ids = new Set(e.done.map(r => r.id)); return findingsFor({ t, unit: u }).filter(f => (f.recIds || []).some(id => ids.has(id))).sort((a, b) => (SEV[b.sev] ?? 0) - (SEV[a.sev] ?? 0)); };
const unitOf = (t, k) => COLS[t].find(c => c.k === k)?.label.match(/\(([^)]+)\)/)?.[1] || '';
function scoreCard(t, u, e) {
  const L = e.L, sch = elemDue(t, e.u, lastRowDate(e.rows), e.sub), od = sch && sch < DB.today;
  if (!L) return `<div class="scard none"><div class="sc-empty">Never tested · due ${dueTxt(sch)}</div></div>`;
  const P = e.done.at(-2), B = e.done[0], v = L.v;
  const dCb = B && B !== L && B.v.C && v.C != null ? (v.C - B.v.C) / B.v.C * 100 : null, cbad = dCb != null && (dCb < LIM.cLo || dCb > LIM.cHi);
  const rise = v.dTand, dC = v.dC;
  const meas = [['I', v.I, unitOf(t, 'I'), 0], ['Ø', v.phi, '°', 2], ['P', v.P, unitOf(t, 'P'), 2], ['F', v.F, 'Hz', 2]].filter(m => m[1] != null).map(([k, x, un, dp]) => `${k} <b class="num">${fmt(x, dp)}</b> ${un}`).join(' · ');
  const tds = e.done.map(r => r.v.tand20).filter(x => x != null), cs = e.done.map(r => r.v.C).filter(x => x != null);
  const fs = elFindings(t, u, e), rm = remOn(t) ? [...e.rows].reverse().find(r => r.rem && !r.excluded) : null;
  const arrow = (x) => x == null ? '' : x > 0 ? '▲' : x < 0 ? '▼' : '';
  return `<div class="scard"><div class="sc-grid">
    <div class="sc-m"><div class="sc-l">Corrected tan δ at 20 °C</div><div class="sc-v"><b class="num">${fmt(v.tand20, 3)}</b><small>%</small><span class="sc-d ${rise == null ? 'nt' : 'z-' + (cellSev(t, 'dTand', rise, L) || 'ok')}">${rise == null ? 'first test' : `${arrow(rise)} ${sgn(rise, 3)}`}</span></div>${bandStrip('t', v.tand20, P?.v.tand20)}</div>
    <div class="sc-m"><div class="sc-l">Capacitance</div><div class="sc-v"><b class="num">${fmt(v.C, 1)}</b><small>pF</small><span class="sc-d ${dC == null ? 'nt' : 'z-' + (cellSev(t, 'dC', dC, L) || 'ok')}">${dC == null ? 'first test' : `${sgn(dC, 2)} %<small> vs prev.</small>`}</span></div>${bandStrip('c', dCb)}<div class="sc-cb ${cbad ? 'bad' : ''}">${dCb == null ? '—' : `${sgn(dCb, 1)} % vs first test (${fmtDate(B.date)})${cbad ? ' · outside −5 to +10 %' : ''}`}</div></div>
    <div class="sc-tr"><span>tan δ trend</span>${spark(tds, 0, (thirds(tds)?.hi) || 1, 't')}<span>C trend</span>${spark(cs, Math.min(0, (thirds(cs)?.lo) ?? 0), (thirds(cs)?.hi) || 1, 'c')}</div>
    <div class="sc-info"><span>Tested <b>${fmtDate(L.date)}</b> · ${esc(L.ses || '')}</span><span>${esc(L.mode || 'UST')} · <b class="num">${fmt(v.U, 2)}</b> kV · tan δ <b class="num">${fmt(v.tand, 3)}</b> % at <b class="num">${fmt(v.temp, 0)}</b> °C</span>${meas ? `<span>${meas}</span>` : ''}<span>${e.done.length} test${e.done.length === 1 ? '' : 's'} since ${fmtDate(B.date)}</span></div>
    <div class="sc-due">Next due${dueTxt(sch)}${od ? '<em>overdue</em>' : ''}</div></div>
    ${fs.length || rm ? `<div class="sc-ft">${fs.slice(0, 2).map(f => `<b>${esc(f.title)}</b><span class="dim"> · ${esc(f.basis || '')}</span>`).join(' ')}${rm ? `<span class="dim">${fs.length ? ' · ' : ''}Remark (${fmtDate(rm.date)}): ${esc(rm.rem)}</span>` : ''}</div>` : ''}</div>`;
}
function summaryBar(t, u, es) {
  const T = es.filter(e => e.L), bad = T.filter(e => !['ok', 'none'].includes(statusOf(e.L)));
  const dues = es.map(e => elemDue(t, e.u, lastRowDate(e.rows), e.sub)).filter(Boolean).sort((a, b) => a - b), d0 = dues[0];
  const last = T.map(e => e.L.date).sort().pop(), tv = T.map(e => e.L.v.tand20).filter(x => x != null);
  const n = NOUN[t], od = d0 && d0 < DB.today;
  return `<div class="sumbar"><div><b class="num">${T.length} / ${es.length}</b>${n[1]} tested</div>
    <div><b class="num">${last ? fmtDate(last) : '—'}</b>Latest test</div><div class="${od ? 'sb-od' : ''}"><b class="num">${d0 ? fmtDate(d0) : '—'}</b>Next due${od ? ' · overdue' : ''}</div>
    ${tv.length ? `<div><b class="num">${fmt(Math.min(...tv), 3)}${tv.length > 1 ? '–' + fmt(Math.max(...tv), 3) : ''}</b>Corrected tan δ %</div>` : ''}</div>`;
}
/** Small range bars inside the history table: C (change from the first test) and corrected tan δ. */
function tableBars(root) {
  root.querySelectorAll('.el-sec[data-sc] table.seq:not(.lt)').forEach(tb => {
    const ths = [...tb.querySelectorAll('thead th')], iC = ths.findIndex(h => h.dataset.sort === 'C'), iT = ths.findIndex(h => h.dataset.sort === 'tand20');
    let base = null;
    [...tb.querySelectorAll('tbody tr[data-date]:not(.xcl)')].forEach(tr => {
      const td = tr.cells, c = parseFloat((td[iC]?.textContent || '').replace(/,/g, '')), tv = parseFloat(td[iT]?.textContent || '');
      if (iC > 0 && !isNaN(c)) { if (base == null) base = c; else td[iC].insertAdjacentHTML('beforeend', `<span class="tbar">${bandStrip('c', (c - base) / base * 100)}</span>`); }
      if (iT > 0 && !isNaN(tv)) td[iT].insertAdjacentHTML('beforeend', `<span class="tbar">${bandStrip('t', tv)}</span>`);
    });
  });
}
// ------------------------------------------------------------------ pop-up: a bay / unit with its elements
const BIG = {
  ct: [['tand20', 'Corrected tan δ % @20 °C', [{ y: 0.5, label: 'IEC 0.5 %', sev: 'watch' }, { y: 0.7, label: 'Circular 0.7 %', sev: 'alert' }, { y: 1.0, label: 'Replace 1.0 %', sev: 'critical' }]], ['dTand', 'Tan δ rise since previous test (%)', [{ y: 0.1, label: '0.1 %', sev: 'alert' }]], ['C', 'Capacitance (pF)', []], ['dC', 'C change since previous test (%)', [{ y: 10, label: '+10 %', sev: 'alert' }, { y: -5, label: '−5 %', sev: 'alert', lo: true }]]],
  cb_crm: [['R', 'Contact resistance (µΩ)', u => [{ y: LIM.crm[kvOf(u)], label: `Circular ${LIM.crm[kvOf(u)]} µΩ`, sev: 'alert' }]], ['I', 'Applied current (A)', []]],
  sf6: [['ppm', 'Moisture (ppm)', [{ y: 1700, label: 'Report limit 1700 ppm', sev: 'alert' }]], ['dp', 'Dew point (°C)', [{ y: -14, label: 'Report limit −14 °C', sev: 'alert' }]], ['rh', 'Relative humidity (%)', [{ y: 2.7, label: 'Report ref. 2.7 %', sev: 'alert' }]]],
  cb_timing: [['open1', 'Trip time TC1 (ms)', u => [{ y: LIM.trip[kvOf(u)], label: `${LIM.trip[kvOf(u)]} ms`, sev: 'alert' }]], ['open2', 'Trip time TC2 (ms)', u => [{ y: LIM.trip[kvOf(u)], label: `${LIM.trip[kvOf(u)]} ms`, sev: 'alert' }]], ['close', 'Close time (ms)', [{ y: 150, label: '150 ms', sev: 'alert' }]], ['co1', 'Close-Open TC1 (ms)', []]],
  la: [['Icorr', 'Icorr — 3rd-harmonic resistive (µA)', [{ y: 150, label: '150 µA', sev: 'alert' }, { y: 350, label: '350 µA', sev: 'critical' }]], ['Ith', 'Ith (µA)', []], ['Itotal', 'Itotal (µA)', []]],
  dga: [['H2', 'H₂ (ppm)', [{ y: 100, label: '100', sev: 'watch' }]], ['CH4', 'CH₄ (ppm)', [{ y: 120, label: '120', sev: 'watch' }]], ['C2H4', 'C₂H₄ (ppm)', [{ y: 50, label: '50', sev: 'watch' }]], ['C2H2', 'C₂H₂ (ppm)', [{ y: 1, label: '1', sev: 'alert' }]], ['CO', 'CO (ppm)', [{ y: 350, label: '350', sev: 'watch' }]], ['TDCG', 'TDCG (ppm)', [{ y: 720, label: '720', sev: 'watch' }]], ['BDV', 'BDV (kV)', [{ y: 50, label: '50 kV', sev: 'alert', lo: true }]], ['H2O', 'Water (ppm)', [{ y: 20, label: '20 ppm', sev: 'alert' }]]],
};
BIG.bushing = BIG.ct.map(x => x[0] === 'C' ? ['C', 'Capacitance C₁ (pF)', []] : x);
BIG.winding = BIG.ct.map(x => x);

export const elHref = (t, u, sub) => `#/el/${t}/${encodeURIComponent(u)}${sub ? '/' + encodeURIComponent(sub) : ''}`;
export function openElement(t, u, sub) { location.hash = elHref(t, u, sub); }

/** Dedicated page for one bay / unit (all its elements) or one element (phase, bushing, point…). */
export function renderElementPage(t, u, sub, mount) {
  const M = model(t), U = M.units.find(x => x.u === u);
  const T = TESTS[t];
  if (!U) { mount.innerHTML = '<div class="empty">No such equipment for this test.</div>'; return; }
  const isPU = sub && !sub.includes('|') && groupPU(t, U)[0][0] !== null;          // a whole phase unit (R / Y / B)
  const es = !sub ? U.es : isPU ? U.es.filter(e => e.ph === sub) : U.es.filter(e => e.sub === sub);
  const one = es.length === 1 ? es[0] : null;
  const big = BIG[t] || [], colors = PHASE_COLOR();
  const kind = isTF(u) ? (u === 'BUS_REACTOR' ? 'reactor' : 'transformer') : t === 'ct' ? 'ct' : t === 'la' ? 'la' : kvOf(u) === 400 ? 'breaker2' : 'breaker1';
  const sr = t === 'ct' ? (kvOf(u) === 220 ? 19 : 18) : T.sr;
  const k = RANKP[t][0];
  const pus = groupPU(t, U);
  const title = one ? fullName(t, u, one.sub, true) : isPU ? phaseUnitName(u, sub) : '';
  const stats = es.map(e => { const L = e.L, Pv = e.done.at(-2), B = e.done[0]; const v = L ? k.get(L) : null, pv = Pv ? k.get(Pv) : null, bv = B ? k.get(B) : null;
    return `<a class="ph-card hc-${L ? statusOf(L) : 'none'}" href="${elHref(t, u, e.sub)}"><div class="k">${e.ph !== '-' ? phase(e.ph) : ''} <span class="pc-nm">${esc(fullName(t, u, e.sub, true).replace(/^[RYBN]ph, /, "")) || esc(fullName(t, u, e.sub, true))}</span> ${hChip(e.health)}</div><div class="v num">${fmt(v, k.dp)} <span class="u">${k.unit}</span></div>
      <div class="d ${pv != null ? 'z-' + ((k.k === 'tand20' ? cellSev(t, 'dTand', v - pv, L) : cellSev(t, k.k, v, L)) || 'ok') : ''}">${pv != null ? `${v > pv ? '▲' : v < pv ? '▼' : '='} ${fmt(Math.abs(v - pv), k.dp)} since ${fmtDate(Pv.date)}` : L ? 'single test' : 'never tested'}</div>
      <div class="d dim">${B && B !== L ? `first ${fmt(bv, k.dp)} (${fmtDate(B.date)}) · ` : ''}${e.done.length} test${e.done.length === 1 ? '' : 's'}</div></a>`; }).join('');
  const GRP = ['ct', 'bushing', 'winding'].includes(t) ? [['tand20', 'dTand'], ['C', 'dC']] : big.map(b => [b[0]]);
  const bl = (k) => big.find(b => b[0] === k)?.[1] || k;
  const charts = (e, n) => GRP.slice(0, n ?? GRP.length).map((g) => `<div class="chart-card gx"><div class="card-h"><h3>${g.length > 1 ? (g[0] === 'tand20' ? 'Tan δ' : 'Capacitance') : bl(g[0])}</h3><span class="sub">${esc(fullName(t, u, e.sub))}</span>${g.length > 1 ? `<div class="mc-chips sm">${g.map((k, j) => `<button class="${j ? '' : 'on'}" data-bk="${k}">${bl(k)}</button>`).join('')}</div>` : ''}</div><div class="chart-box" style="height:270px"><canvas data-k="${g[0]}" data-e="${esc(e.sub)}"></canvas></div><div class="legend-note">axis from zero in thirds of the normal value (bold), up to the highest limit · straight lines join the test dates · 1 April (FY) lines · shaded / dashed = circular / industry limit bands</div></div>`).join('');
  const tabs = `${TANT.includes(t) ? `<div class="row-flex mb">${tvSwitch(t)}${tvBanner(t)}</div>` : ''}<nav class="tabs el-tabs"><a class="${sub ? '' : 'on'}" href="${elHref(t, u, null)}">All ${NOUN[t][1]} (${U.es.length})</a>${pus[0][0] !== null
      ? pus.map(([ph, list]) => `<a class="${sub === ph || (one && one.ph === ph) ? 'on' : ''}" href="${elHref(t, u, ph)}"><span class="dot-ph ph-${ph}"></span>${ph}-phase unit <span class="dim">(${list.length})</span></a>`).join('')
      : U.es.map(e => `<a class="${e.sub === sub ? 'on' : ''}" href="${elHref(t, u, e.sub)}">${e.ph !== '-' ? `<span class="dot-ph ph-${e.ph}"></span>` : ''}${esc(subLabel(t, e.sub))}</a>`).join('')}</nav>
    ${(isPU || (one && pus[0][0] !== null)) ? `<nav class="tabs el-tabs sub">${pus.find(p => p[0] === (isPU ? sub : one.ph))[1].map(e => `<a class="${one && e.sub === one.sub ? 'on' : ''}" href="${elHref(t, u, e.sub)}">${esc(subLabel(t, e.sub))}</a>`).join('')}</nav>` : ''}`;
  const dgaPanels = t === 'dga' ? [...new Set(es.map(e => e.ph))].map(ph => (es.some(e => e.ph === ph && !e.sub.endsWith('OLTC')) ? resetCard(u, ph) + tankSection(u, ph) + dgaAnalysis(u, ph) : '') + oltcSection(u, ph)).join('') : '';
  mount.innerHTML = `
    <section class="el-hero"><div class="eh-art">${art(kind, { photo: one ? `${u}-${one.ph}` : u, alt: T.name })}</div>
      <div class="eh-body"><div class="eyebrow">${esc(T.name)} · ${isTF(u) ? esc(DB.site.units[u].rating) : `${kvOf(u)} kV bay`} · circular Sr ${sr}</div>
        <h1>${esc(unitName(u, true))}${title ? `<span class="h1-sub">${esc(title)}</span>` : ''}</h1>${['cb_crm', 'cb_timing', 'sf6'].includes(t) && cbInfo(u) ? `<div class="row-flex"><span class="el-sr">CB ${esc(cbInfo(u).type)} · Sr no. ${esc(cbInfo(u).serial)} · ${esc(cbInfo(u).operation)} · mfg ${cbInfo(u).year}</span></div>` : ''}${t === 'ct' && ctInfo(u) && one?.ph && ctSerial(u, one.ph) ? `<div class="row-flex"><span class="el-sr">CT Mehru 245 kV · Sr no. ${esc(ctSerial(u, one.ph))} · mfg ${ctInfo(u).year}</span></div>` : ''}
        <p class="lede">${one ? `An independent unit with its own history and health, judged only against the MSETCL circular and industry standards.` : isPU ? `The ${sub}-phase single-phase unit of ${esc(unitName(u))} — ${es.length} ${NOUN[t][1]}, each monitored on its own.` : `${U.es.length} ${NOUN[t][1]} — each monitored on its own. Open a ${pus[0][0] !== null ? 'phase unit' : NOUN[t][0]} to see it alone.`}</p>
        <div class="row-flex mt">${circularBtn(sr, 'Circular scan')}<button class="btn" data-norms>${IC.standards}Norms & standards</button><a class="btn" href="#/test/${t}">${IC.arrow} All ${NOUN[t][1]}</a></div>
        <div class="row-flex mt">${shareButtons(u, isPU ? sub : one && one.ph !== '-' && one.ph !== 'N' ? one.ph : null)}</div></div></section>
    ${tabs}
    ${SC_T.includes(t) ? summaryBar(t, u, es) : `<div class="ph-cards">${stats}</div>`}
    ${es.map(e => `<section class="el-sec el" data-ph="${e.ph}" ${SC_T.includes(t) ? 'data-sc' : ''}><div class="row-flex"><h2 style="margin:0">${e.ph !== '-' ? phase(e.ph) : ''} ${esc(fullName(t, u, e.sub))}</h2>${hChip(e.health)}${['ct', 'la', 'cb_crm', 'cb_timing', 'sf6'].includes(t) ? sapChip(t, u, e.ph) : ''}${t === 'bushing' ? bushingSrChip(u, e.sub, e.rows.find(r => r.mk)?.mk) : ''}${e.L ? '' : `<span class="el-sr">never tested · due ${fmtDate(codDue(t, u))}</span>`}${!one ? `<a class="btn sm" href="${elHref(t, u, e.sub)}">Open this ${NOUN[t][0]} only ${IC.arrow}</a>` : ''}<button class="gl-btn" data-gl title="Show the graphs of this element only (until the page is reloaded)">${IC.trend} Graph</button></div>
      <div class="el-det">${detailChips(t, u, e.sub, { compact: true })}</div>
      ${SC_T.includes(t) ? scoreCard(t, u, e) + `<details class="el-hist" ${one ? 'open' : ''}><summary><span class="eh-on">▾ History</span><span class="eh-off">▴ Hide history</span><span class="dim">${e.rows.length} rows · all readings and graphs</span></summary>` : ''}
      <div class="card mt"><div class="card-h"><h3>Test results</h3><span class="sub">click a column header to sort</span><div class="sp"></div><span class="note">${e.rows.length} rows</span></div><div class="tbl-wrap">${dgaSplit(t, e, false) || seqTable(t, e, false)}</div></div>
      <div class="grid g2 mt">${charts(e, one ? null : 2)}</div>${SC_T.includes(t) ? '</details>' : ''}${historyCard(t, e)}</section>`).join('')}
    ${findingsSection([t], u, isPU ? sub : one && /^[RYB]$/.test(one.ph) ? one.ph : null)}
    ${dgaPanels}`;
  $$('[data-norms]', mount).forEach(b => b.onclick = () => openNorms(t));
  wireDetailChips(mount);
  if (SC_T.includes(t)) tableBars(mount);
  const drawBig = (cv) => { Chart.getChart(cv)?.destroy(); const e = es.find(x => x.sub === cv.dataset.e); const def = big.find(b => b[0] === cv.dataset.k); if (!def) return; const lim = typeof def[2] === 'function' ? def[2](u) : def[2];
    const key = cv.dataset.k, mk = (rs) => rs.filter(r => r.v[key] != null).map(r => ({ x: r.date, y: +r.v[key].toFixed(4), meta: r.season || (r.v.temp != null ? `${r.v.temp} °C` : r.pos || '') }));
    const mainTank = t === 'dga' && !e.sub.endsWith('OLTC');
    const col = e.ph !== '-' && ['ct', 'cb_crm', 'cb_timing', 'sf6', 'la', 'bushing'].includes(t) ? colors[e.ph] : '#1a6fc2';
    const series = mainTank ? [['Top', '#2f6fd0'], ['Bottom', '#a16207']].map(([p, c]) => ({ label: `${p} sample`, color: c, points: mk(e.done.filter(r => r.pos === p)) })).filter(x => x.points.length) : [{ label: fullName(t, u, e.sub), color: col, points: mk(e.done) }];
    if (!series.length || !series[0].points.length) { cv.parentElement.innerHTML = '<div class="empty">No readings</div>'; return; }
    const c = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim(); const sc = { alert: c('--alert'), critical: c('--crit'), watch: c('--watch') };
    cv.__chart = lineChart(cv, { series, limits: lim.map(l => ({ ...l, color: sc[l.sev] })), bands: bandsFrom(lim), stepRef: true, zero: ['la', 'cb_crm'].includes(t), full: key === 'tand20', dp: ['tand20', 'dTand'].includes(key) ? 3 : undefined,
      sevOf: (y) => cellSev(t, key, y, { unit: u, pos: e.sub.split('|').pop(), v: {} }) }); };
  $$('canvas[data-k]', mount).forEach(drawBig);
  $$('[data-bk]', mount).forEach(b => b.onclick = () => { const card = b.closest('.chart-card'), cv = card.querySelector('canvas'); $$('[data-bk]', card).forEach(x => x.classList.toggle('on', x === b)); cv.dataset.k = b.dataset.bk; drawBig(cv); });
  applyView(); wireToggles(mount);
  { const npPh = isPU ? sub : (one && PH_UNIT(u, one.ph) ? one.ph : null);   // nameplate of the phase unit / reactor / spare ICT
    const np = isTF(u) ? (npPh ? nameplateSection(u, npPh) : (!/^(ICT1|ICT2)$/.test(u) ? nameplateSection(u, null) : '')) : t === 'ct' ? ctNameplateSection(u, one?.ph || null) : '';
    if (np) { const anchor = $('.el-hero', mount) || $('.ph-cards', mount); (anchor || mount.firstElementChild)?.insertAdjacentHTML('afterend', `<div class="np-wrap">${np}</div>`); wireNameplates(mount); } }
  { const sp = sapSection(t, u, isPU ? sub : one ? one.ph : null); if (sp) { const a = $('.np-wrap', mount) || $('.el-hero', mount); a?.insertAdjacentHTML('afterend', sp); } }
  if (t === 'ct') { mount.insertAdjacentHTML('beforeend', ctLiterature()); wireCtLiterature(mount); }
  wireTank(mount, u); wireEditing(mount); wireInteractive(mount); wireShare(mount); wireTV(mount);
}

// ------------------------------------------------------------------ FY targets page
const FREQ_TXT = { ct: '400 kV every 2 years · 220 kV every year', bushing: 'every year', winding: 'every 2 years', dga: 'half-yearly (2 per year)', la: 'pre- & post-monsoon (2 per year)', cb_crm: 'every 2 years', cb_timing: 'every 2 years', sf6: 'every 2 years' };
export function targetsPage(mount, focusT) {
  const fyC = curFY(), fyN = nextFY(), adm = isAdmin(), TG = targets();
  const cards = Object.values(TESTS).map(T => {
    const t = T.key, M = model(t), pc = progress(t, M, fyC), pn = progress(t, M, fyN), pl = progress(t, M, prevFY(fyC));
    const row = (fy, p, label) => `<tr><td><b>FY ${fy}</b> <span class="dim">${label}</span></td><td class="r"><span class="tot">${p.T.pop}</span></td><td class="r">${p.T.autoTarget}</td>
      <td class="r">${adm ? `<input class="tgt big" type="number" min="0" data-tgt="${t}|${fy}|*" value="${p.T.override ? p.T.target : ''}" placeholder="${p.T.autoTarget}">` : `<b>${p.T.target}</b>${p.T.override ? ' <span class="tag ver">declared</span>' : ' <span class="dim">(calculated)</span>'}`}</td>
      <td class="r">${p.T.prog}</td><td>${p.T.pct == null ? '<span class="dim">—</span>' : `<div class="pbar big"><span style="width:${p.T.pct}%"></span></div><span class="pnum">${p.T.pct}%</span>`}</td></tr>`;
    return `<section class="card tgt-card ${focusT === t ? 'focus' : ''}" id="tg-${t}"><div class="card-h"><span class="tc-ic">${IC[t]}</span><h2>${esc(T.name)}</h2><span class="sub">${PNOUN[t][1]} · ${FREQ_TXT[t]} · circular Sr ${T.sr}</span><div class="sp"></div><a class="btn sm" href="#/test/${t}">Open test ${IC.arrow}</a></div>
      <div class="tbl-wrap"><table class="t prog"><thead><tr><th>Financial year</th><th class="r">${PNOUN[t][0][0].toUpperCase() + PNOUN[t][0].slice(1)} population</th><th class="r">Calculated target</th><th class="r">Declared annual target</th><th class="r">Done</th><th style="min-width:160px">Progress</th></tr></thead>
      <tbody>${row(prevFY(fyC), pl, '(last year)')}${row(fyC, pc, '(current)')}${row(fyN, pn, '(next)')}</tbody></table></div>
      <details class="sec inner" ${focusT === t ? 'open' : ''}><summary><span class="sec-t">${HOLDER[t].includes('bay') ? 'Bay' : 'Unit'}-wise targets</span><span class="dim">calculated from last completed test + circular frequency; overwrite any of them</span><span class="caret">▾</span></summary>
        <div class="sec-b"><div class="stack">${[[fyC, pc], [fyN, pn]].map(([fy, p]) => `<div><h3 class="mb">FY ${fy}</h3>${progressTable(t, p, fy)}</div>`).join('')}</div></div></details></section>`;
  }).join('');
  mount.innerHTML = `<section class="hero hero-s"><div class="hero-in"><div class="eyebrow">Planning · annual targets</div><h1>FY targets — ${fyC} and ${fyN}</h1>
      <p class="lede">For every diagnostic test, the calculated target is the number of phase units (CTs, CB poles, LAs, bushings, transformer phase units for winding tan δ, oil sampling points) falling due in the financial year (overdue and never-tested included; LA and DGA count each season / half-year). Admin can declare the annual target for the whole test or per bay; progress is measured against the declared figure.</p>
      <div class="actions" style="display:flex;gap:8px;margin-top:14px">${adm ? '<span class="tag ver" style="font-size:12.5px">Admin mode · type a number to declare, clear it to return to the calculated target</span>' : '<button class="btn pri" id="tgAdmin">Sign in as admin to set targets</button>'}</div></div></section>
    <div class="stack">${cards}</div>`;
  $$('[data-tgt]', mount).forEach(inp => inp.onchange = () => { setTarget(inp.dataset.tgt, inp.value === '' ? null : inp.value); CTX.rerender({ keepScroll: true }); });
  const ab = $('#tgAdmin', mount); if (ab) ab.onclick = () => { if (toggleAdmin()) CTX.rerender({ keepScroll: true }); };
  if (focusT) setTimeout(() => $(`#tg-${focusT}`)?.scrollIntoView({ block: 'start' }), 50);
}

// ------------------------------------------------------------------ norms drawer (accessibility)
export function openNorms(t) {
  $$('.drawer').forEach(d => d.remove());
  const d = document.createElement('aside'); d.className = 'drawer'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Norms and standards');
  d.innerHTML = `<div class="dr-h"><span style="width:20px;display:grid">${IC.norms}</span><h2>Norms for ${esc(TESTS[t].name)}</h2><div class="sp"></div><button class="x" aria-label="Close">×</button></div>
    <div class="dr-b"><div class="callout mb"><b>How results are coloured here.</b> Each cell is judged against the MSETCL circular first; amber marks an industry-practice threshold or adverse trend inside the circular limit. <span class="lg c-ok">ok</span> <span class="lg c-watch">watch</span> <span class="lg c-alert">beyond circular</span> <span class="lg c-critical">critical</span></div>
    ${CTX.clauseCard(t === 'ct' ? 18 : TESTS[t].sr, t)}<div class="mt"></div>${CTX.standardsCard(t)}</div>`;
  document.body.appendChild(d);
  requestAnimationFrame(() => d.classList.add('open'));
  const close = () => { d.classList.remove('open'); setTimeout(() => d.remove(), 200); };
  d.querySelector('.x').onclick = close;
  document.addEventListener('keydown', function k(e) { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', k); } });
}

/** Collapsed findings section for an element / phase-unit page (exports include it only when open). */
// one finding, formatted for engineers: severity edge, what and where, measured detail, basis, date, action
export function findingCard(f, href) {
  const hl = (s) => esc(s || '').replace(/(?<![\w&#;.,−-])([≤≥±]?\s?−?\d[\d,.]*\s?(?:%|ppm|µΩ|µA|mA|ms|kV|pF|°C|MΩ)(?![\w]))/g, '<b class="num">$1</b>');
  return `<article class="fcard2 fs-${f.sev}"><div class="fc2-h"><span class="pill s-${f.sev}">${esc(SEV_LABEL[f.sev] || f.sev)}</span><span class="fc2-t">${esc(chem(f.title))}</span>${href ? `<a class="btn sm ghost fc2-o" href="${href}">Open ${IC.arrow}</a>` : ''}</div>
    ${f.where ? `<div class="fc2-w">${esc(f.where)}</div>` : ''}${f.detail ? `<div class="fc2-d">${hl(f.detail)}</div>` : ''}
    <dl class="fc2-m"><div><dt>Test</dt><dd>${esc(TESTS[f.t]?.name || f.t)}</dd></div><div><dt>Basis</dt><dd>${esc(f.basis || '—')}</dd></div><div><dt>Date of test</dt><dd>${fmtDate(f.date)}</dd></div></dl>
    ${f.action ? `<div class="fc2-a"><span>Action</span>${hl(f.action)}</div>` : ''}</article>`;
}
export const findingsOn = () => !!viewPref('findings');
export function findingsSection(ts, u, ph) {
  if (!findingsOn()) return '';
  const fs = ts.flatMap(t => findingsFor({ t, unit: u })).filter(f => !ph || !f.ph || f.ph === ph || f.ph === '-').sort((a, b) => (SEV[b.sev] ?? 0) - (SEV[a.sev] ?? 0));
  const li = fs.map(f => findingCard(f)).join('');
  return `<details class="sec fnd-sec"><summary><span class="sec-t">Findings</span><span class="dim">${fs.length ? `${fs.length} observation${fs.length > 1 ? 's' : ''} with recommended action` : 'all evaluated values within limits'} · included in image / PDF exports only when this section is open</span><span class="caret">▾</span></summary><div class="sec-b">${li || '<div class="empty">All evaluated values within limits.</div>'}</div></details>`;
}
