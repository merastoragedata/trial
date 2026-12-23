// Pre-commissioning tests of the ICTs (site notebook, 15–18 Sep 2021): winding and bushing tan δ at
// 5 / 10 kV, bushing test-tap C2, excitation current and voltage ratio at all taps. Shown as recorded,
// with the comparisons an engineer would make: factory → site → latest, phase-to-phase and ratio error.
import { DB, fmt, fmtDate, unitName } from './data.js?v=20261223.1444';
import { esc } from './ui.js?v=20261223.1444';
import { IC } from './icons.js?v=20261223.1444';

let P = null, BF = null;
export async function loadPrecomm() {
  if (!P) P = await fetch(`data/precomm.json?v=${Date.now() >> 16}`).then(r => r.json()).catch(() => null);
  if (!BF) BF = await fetch(`data/bushing_factory.json?v=${Date.now() >> 16}`).then(r => r.json()).catch(() => ({ items: {} }));
  return P;
}
export const hasPrecomm = (u, ph) => !!P?.units?.[`${u}|${ph}`];

const POS = { HV: 'HV 420 kV', IV: 'IV 245 kV', 'LV-3.1': 'LV 3.1 · 72.5 kV', 'LV-3.2': 'LV 3.2 · 72.5 kV' };
const pct = (a, b) => (a != null && b != null && b) ? (a - b) / b * 100 : null;
const sg = (v, dp = 2) => v == null ? '—' : (v > 0 ? '+' : '') + fmt(v, dp);
const td = (v, dp, cls = '') => `<td class="r ${cls}">${v == null || v === '' ? '—' : typeof v === 'number' ? fmt(v, dp) : esc(v)}</td>`;
const recs10 = () => DB.r10 || DB.records || [];
function latest(t, u, ph, f) {
  const rs = recs10().filter(r => r.t === t && r.unit === u && r.ph === ph && !r.excluded && r.v && r.v.C != null && f(r));
  return rs.sort((a, b) => a.date < b.date ? 1 : -1)[0] || null;
}
const phOf = (ph) => ph === '-' ? '-' : ph;
const SHORT = { ICT1: 'ICT 1', ICT2: 'ICT 2', SPARE_ICT: 'Spare ICT' };
const sn = (u) => SHORT[u] || unitName(u);
const name = (u, ph) => `${sn(u)}${ph === '-' ? '' : `, ${ph}-phase`}`;

// classifications
const c2cls = (t) => t == null ? '' : t > 2 ? 'c-alert' : t > 1 ? 'c-watch' : 'c-ok';
const dCcls = (d) => d == null ? '' : (d < -5 || d > 10) ? 'c-alert' : (d < -3 || d > 5) ? 'c-watch' : 'c-ok';
const tdCls = (t) => t == null ? '' : t > 0.7 ? 'c-alert' : t > 0.5 ? 'c-watch' : 'c-ok';
const devCls = (d) => d == null ? '' : Math.abs(d) > 0.5 ? 'c-alert' : Math.abs(d) > 0.4 ? 'c-watch' : 'c-ok';

function bushingTable(u, ph, E) {
  const rows = E.bushing.map(b => {
    const F = BF.items?.[`${u}|${ph}|${b.pos}`];
    const L = latest('bushing', u, ph, r => r.pos === b.pos);
    const dF = F ? pct(b.c10, F.C) : null, dL = L ? pct(L.v.C, b.c10) : null;
    return `<tr><td class="l"><b>${POS[b.pos] || esc(b.pos)}</b><div class="dim">${esc(b.sr)}</div>${b.note ? `<div class="pc-note">${esc(b.note)}</div>` : ''}</td>
      ${td(b.c5, 1)}${td(b.t5, 3, tdCls(b.t5))}${td(b.c10, 1)}${td(b.t10, 3, tdCls(b.t10))}
      ${td(b.c2, 1)}${td(b.t2, 3, c2cls(b.t2))}
      ${td(F?.C, 1)}${td(F?.tand, 3)}<td class="r ${dCcls(dF)}">${sg(dF)}</td>
      ${td(F?.tap?.[0], 1)}${td(F?.tap?.[1], 3)}
      <td class="r">${L ? `${fmt(L.v.C, 1)}<div class="dim">${fmtDate(L.date)}</div>` : '—'}</td><td class="r ${dCcls(dL)}">${sg(dL)}</td></tr>`;
  }).join('');
  return `<div class="ex-t"><h3>Bushings · C1 and tan δ at 5 / 10 kV, test tap C2 at 1 kV</h3>
    <p class="note">C1 judged against the circular band −5 % … +10 % (factory → site and site → latest). Tan δ limit 0.7 % for OIP bushings. C2 tan δ: up to 1 % is normal, 1–2 % check, above 2 % re-measure. C2 depends on the surface and moisture of the test-tap insulation.${E.remark ? ` <b>${esc(E.remark)}</b>` : ''}</p>
    <div class="el-tbl"><table class="t seq pc-t"><thead><tr><th rowspan="2">Bushing · serial</th><th colspan="2">5 kV</th><th colspan="2">10 kV</th><th colspan="2">Test tap C2 · 1 kV</th><th colspan="3">Factory C1 (CG, 10 kV)</th><th colspan="2">Factory C2</th><th colspan="2">Latest C1 (sheet)</th></tr>
    <tr><th>C1 pF</th><th>tan δ %</th><th>C1 pF</th><th>tan δ %</th><th>C2 pF</th><th>tan δ %</th><th>C1 pF</th><th>tan δ %</th><th>site vs factory %</th><th>pF</th><th>tan δ %</th><th>C1 pF</th><th>change since 2021 %</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
}

function windingTable(u, ph, E) {
  const rows = P.cfg.map(([lab, pos, mode], i) => {
    const [t5, c5, t10, c10] = E.winding[i];
    const L = latest('winding', u, ph, r => r.pos === pos && r.mode === mode);
    const dC = L ? pct(L.v.C, c10) : null;
    return `<tr><td class="l"><b>${esc(lab)}</b><div class="dim">${mode}</div></td>${td(t5, 3, tdCls(t5))}${td(c5, 0)}${td(t10, 3, tdCls(t10))}${td(c10, 0)}${td(t10 - t5, 3)}
      <td class="r">${L ? `${fmt(L.v.tand, 3)}<div class="dim">${fmtDate(L.date)}</div>` : '—'}</td>${td(L?.v.C, 0)}<td class="r ${dCcls(dC)}">${sg(dC)}</td></tr>`;
  }).join('');
  const [a, b, c] = [E.winding[0][3], E.winding[1][3], E.winding[2][3]], [d, e, f] = [E.winding[3][3], E.winding[4][3], E.winding[5][3]];
  const chk = (x, y, z) => `${fmt(x, 0)} + ${fmt(y, 0)} = ${fmt(x + y, 0)} vs ${fmt(z, 0)} (${sg(pct(x + y, z), 2)} %)`;
  return `<div class="ex-t"><h3>Winding insulation · tan δ and capacitance at 5 / 10 kV</h3>
    <p class="note">Measured tan δ at oil temperature (not corrected to 20 °C), compared with the latest measured value in the sheet. Self-check, UST + GSTg = GST: HV side ${chk(a, b, c)}; LV side ${chk(d, e, f)}.</p>
    <div class="el-tbl"><table class="t seq pc-t"><thead><tr><th rowspan="2">Measured between · mode</th><th colspan="2">5 kV</th><th colspan="2">10 kV</th><th rowspan="2">Tan δ tip-up 5→10 kV</th><th colspan="3">Latest (sheet)</th></tr>
    <tr><th>tan δ %</th><th>C pF</th><th>tan δ %</th><th>C pF</th><th>tan δ % (meas.)</th><th>C pF</th><th>C change since 2021 %</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
}

function excTable(E) {
  const rows = E.exc.map(x => `<tr><td class="r">${esc(x.tap)}</td><td class="l"><b>${x.w}</b> <span class="dim">${esc(x.term)}</span>${x.note ? `<div class="pc-note">${esc(x.note)}</div>` : ''}</td>${td(x.kv, 0)}${td(x.L, 2)}${td(x.P, 2)}${td(x.I, 2)}</tr>`).join('');
  return `<div class="ex-t"><h3>Excitation current (magnetising) · single-phase, other windings open</h3>
    <div class="el-tbl"><table class="t seq pc-t"><thead><tr><th>Tap</th><th>Winding · terminals</th><th>Applied kV</th><th>Inductance H</th><th>Power W</th><th>Current mA</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
}

function ratioTable(E) {
  const R = E.ratio; if (!R) return '';
  const rows = P.nomIV.map((n, i) => { const d1 = pct(R.iv[i], n), d2 = pct(R.lv[i], P.nomLV[i]), nt = R.notes?.[String(i + 1)];
    return `<tr><td class="r">${i === 8 ? '9b (nominal)' : i + 1}</td>${td(n, 4)}${td(R.iv[i], 4)}<td class="r ${devCls(d1)}">${sg(d1, 3)}</td>${td(P.nomLV[i], 4)}${td(R.lv[i], 4)}<td class="r ${devCls(d2)}">${sg(d2, 3)}</td><td class="l pc-note">${nt ? esc(nt) : ''}</td></tr>`; }).join('');
  const d3 = pct(R.ivlv, P.nomIVLV);
  return `<div class="ex-t"><h3>Voltage ratio at all taps</h3>
    <p class="note">Error = (measured − nominal) ÷ nominal. IEC 60076-1 tolerance ±0.5 %. IV–LV: nominal ${fmt(P.nomIVLV, 4)}, measured ${fmt(R.ivlv, 4)} (${sg(d3, 3)} %).</p>
    <div class="el-tbl"><table class="t seq pc-t"><thead><tr><th rowspan="2">Tap</th><th colspan="3">HV – IV</th><th colspan="3">HV – LV</th><th rowspan="2">Reading note</th></tr>
    <tr><th>Nominal</th><th>Measured</th><th>Error %</th><th>Nominal</th><th>Measured</th><th>Error %</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
}

/** Collapsed section for a phase-unit (or spare ICT) page. */
export function precommSection(u, ph, { open = false } = {}) {
  const E = P?.units?.[`${u}|${ph}`]; if (!E) return '';
  return `<details class="sec pc-sec" ${open ? 'open' : ''}><summary><span class="sec-t">${IC.doc} Pre-commissioning tests · ${esc(name(u, ph))}</span><span class="dim">Sr ${esc(E.serial)} · ${E.dates.map(fmtDate).join(', ')} · bushings, winding, excitation${E.ratio ? ', ratio' : ''}</span></summary>
    <div class="sec-b"><p class="note">${esc(P.source)} ${esc(P.note)}${E.oti ? ` Oil temperature ${esc(E.oti)}.` : ''} <a href="#/precomm">Summary of all units →</a></p>
    ${bushingTable(u, ph, E)}${windingTable(u, ph, E)}${excTable(E)}${ratioTable(E)}</div></details>`;
}

// ---------------------------------------------------------------- the summary page
function crossBushing() {
  const out = [];
  for (const [k, E] of Object.entries(P.units)) { const [u, ph] = k.split('|');
    for (const b of E.bushing) { const F = BF.items?.[`${k}|${b.pos}`]; const L = latest('bushing', u, ph, r => r.pos === b.pos);
      out.push({ u, ph, b, F, L, dF: F ? pct(b.c10, F.C) : null, dL: L ? pct(L.v.C, b.c10) : null }); } }
  return out;
}
function excMatrix() {
  const keys = ['ICT1|R', 'ICT1|Y', 'ICT1|B', 'ICT2|R', 'ICT2|Y', 'ICT2|B', 'SPARE_ICT|-'];
  const pick = (k, w, kv) => (P.units[k]?.exc || []).filter(x => x.tap === '9b' && x.w === w && x.kv === kv && !x.note).pop();
  return { keys, rows: [['HV', 10], ['IV', 10], ['LV', 3]].map(([w, kv]) => ({ w, kv, v: keys.map(k => pick(k, w, kv)?.I ?? null) })) };
}

function checkSection() {
  const K = P.check; if (!K) return '';
  const D = K.rows.filter(r => r.s !== 'same'), N = { notebook: 'Notebook is right', sheet: 'Sheet is right', open: 'Cannot tell' };
  const cls = { notebook: 'c-watch', sheet: 'c-ok', open: '' };
  const mk = (a, b, dp) => Math.abs(a - b) > (dp ? 0.0015 : 0.6) && !(dp ? Math.abs(b - Math.floor(a * 100 + 1e-9) / 100) < 5e-4 || Math.abs(b - Math.round(a * 100) / 100) < 5e-4 : Math.abs(b - Math.floor(a)) < .01);
  return `<section class="card pad pc-chk"><h2>Scanned pages vs diagnostic sheet</h2>
    <p class="pc-lead">Every 10 kV reading on the scanned notebook pages that also appears in the sheet (Sep 2021 rows) was compared: <b>${K.n} readings</b> — 28 bushings and 42 winding measurements.</p>
    <div class="pc-kpi"><div><b>${K.same - 1}</b><span>identical</span><small>the sheet keeps 2 decimals of tan δ and whole pF</small></div><div><b>${D.filter(r => r.s === 'fixed').length}</b><span>sheet entries corrected</span><small>notebook confirmed by the GST = UST + GSTg check and the photo; corrected in the sheet on 19 Dec 2026</small></div><div><b>1</b><span>notebook slip</span><small>ICT 2 R HV bushing, 526.8 → 536.8 pF; sheet confirmed by 5 kV and later tests</small></div><div><b>16</b><span>bushing serials corrected</span><small>ICT 2 and spare ICT, in the sheet on 19 Dec 2026</small></div></div>
    <h3 class="mt">The ${D.length} sheet entries that were wrong, now corrected</h3>
    <div class="el-tbl"><table class="t seq pc-t"><thead><tr><th>Unit</th><th>Reading</th><th>C pF · notebook</th><th>C pF · sheet (was)</th><th>tan δ % · notebook</th><th>tan δ % · sheet (was)</th><th>Verdict</th><th>Why</th><th>Action</th></tr></thead><tbody>
    ${D.map(r => `<tr><td class="l">${esc(r.unit)}</td><td class="l">${esc(r.item)}</td><td class="${mk(r.cN, r.cS, 0) ? 'c-alert' : ''}">${fmt(r.cN, 1)}</td><td class="${mk(r.cN, r.cS, 0) ? 'c-alert' : ''}">${fmt(r.cS, 0)}</td><td class="${mk(r.tN, r.tS, 1) ? 'c-alert' : ''}">${fmt(r.tN, 3)}</td><td class="${mk(r.tN, r.tS, 1) ? 'c-alert' : ''}">${fmt(r.tS, 2)}</td><td class="${cls[r.who]}"><b>${N[r.who]}</b></td><td class="l">${esc(r.why)}</td><td class="l">${esc(r.act)}</td></tr>`).join('')}</tbody></table></div>
    <p class="pc-lead mt"><b>Only on the scanned pages, not in the sheet:</b> the 5 kV readings of every bushing and winding, bushing test-tap C2, excitation current at all taps, and voltage ratio. These are shown in the sections below. The sheet’s bushing serial numbers for ICT 2 and the spare ICT were copies of ICT 1’s; they have been corrected in the sheet from the notebook and the factory reports (table further down).</p>
    <details class="sec mt"><summary><span class="sec-t">All ${K.n} readings compared</span><span class="caret">▾</span></summary><div class="sec-b"><div class="el-tbl"><table class="t seq pc-t"><thead><tr><th>Unit</th><th>Reading</th><th>Date in sheet</th><th>C pF · notebook</th><th>C pF · sheet</th><th>tan δ % · notebook</th><th>tan δ % · sheet</th><th>Match</th></tr></thead><tbody>
    ${K.rows.map(r => `<tr><td class="l">${esc(r.unit)}</td><td class="l">${esc(r.item)}</td><td>${fmtDate(r.date)}</td><td>${fmt(r.cN, 1)}</td><td>${fmt(r.cS, 0)}</td><td>${fmt(r.tN, 3)}</td><td>${fmt(r.tS, 2)}</td><td class="${r.s === 'same' ? 'c-ok' : r.s === 'fixed' ? 'c-watch' : 'c-alert'}">${r.s === 'same' ? 'Same' : r.s === 'fixed' ? 'Corrected in sheet' : 'Differs'}</td></tr>`).join('')}</tbody></table></div></div></details></section>`;
}
export function precommPage(mount, headFn) {
  if (!P) { mount.innerHTML = '<div class="empty">Pre-commissioning data not available.</div>'; return; }
  const B = crossBushing();
  const c1F = B.filter(x => x.dF != null).map(x => x.dF), c1L = B.filter(x => x.dL != null).map(x => x.dL);
  const t10 = B.map(x => x.b.t10), t2 = B.map(x => x.b.t2);
  const hi2 = B.filter(x => x.b.t2 > 2), mid2 = B.filter(x => x.b.t2 > 1 && x.b.t2 <= 2);
  const mm = (a) => `${sg(Math.min(...a))} … ${sg(Math.max(...a))} %`;
  const X = excMatrix();
  const spread = (vs) => { const v = vs.filter(x => x != null); return v.length ? (Math.max(...v) - Math.min(...v)) / Math.min(...v) * 100 : null; };
  const ratioErr = Object.values(P.units).filter(E => E.ratio).flatMap(E => [...E.ratio.iv.map((v, i) => pct(v, P.nomIV[i])), ...E.ratio.lv.map((v, i) => pct(v, P.nomLV[i]))]);
  const serialFix = [['ICT2', 'R'], ['ICT2', 'Y'], ['ICT2', 'B'], ['SPARE_ICT', '-']].map(([u, ph]) => {
    const E = P.units[`${u}|${ph}`]; const hv = E.bushing.find(b => b.pos === 'HV');
    const s = { 'ICT2|R': 'S74220', 'ICT2|Y': 'S74209', 'ICT2|B': 'S74221', 'SPARE_ICT|-': 'S74220' }[`${u}|${ph}`]; // sheet value before the 19 Dec 2026 correction
    return `<tr><td class="l">${esc(name(u, ph))}</td><td class="l">${esc(s || '—')}</td><td class="l"><b>${esc(hv.sr)}</b></td></tr>`; }).join('');
  const nm = (x) => `${sn(x.u)}${x.ph === '-' ? '' : ' ' + x.ph}, ${POS[x.b.pos].split(' ·')[0]}`;

  mount.innerHTML = headFn('Baseline', 'Pre-commissioning tests (Sep 2021)', `Site readings of 15–18 Sep 2021 on ICT 1, ICT 2 and the spare ICT, taken before energisation and transcribed from the test notebook. They are the baseline for every later bushing and winding result. The 10 kV values are already in the sheet. The notebook adds 5 kV readings, the bushing test-tap C2, excitation current and voltage ratio at all taps.`, '<button class="btn" onclick="window.print()">Print / PDF</button>')
  + `<section class="card pad pc-sum"><h2>What the readings say about the bushings</h2>
    <ol class="pc-list">
      <li><b>Main insulation C1 is sound on all 28 bushings.</b> C1 at site was within ${mm(c1F)} of the CG factory value. Tan δ at 10 kV was ${fmt(Math.min(...t10), 3)}–${fmt(Math.max(...t10), 3)} %, well under the 0.7 % limit and close to the factory 0.27–0.39 %. The tan δ rise from 5 to 10 kV is at most ${fmt(Math.max(...B.map(x => x.b.t10 - x.b.t5)), 3)} %, so there is no sign of partial discharge or moisture in the condenser core.</li>
      <li><b>C1 has hardly moved since commissioning.</b> The latest sheet values differ from the 2021 baseline by ${mm(c1L)}, inside the −5 % … +10 % band. No condenser layer has shorted. ${(() => { const w = B.filter(x => x.dL != null).sort((a, b) => a.dL - b.dL)[0]; return w && w.dL < -3 ? `The largest fall is ${nm(w)} (${w.b.sr}): ${fmt(w.b.c10, 1)} → ${fmt(w.L.v.C, 1)} pF on ${fmtDate(w.L.date)}, ${sg(w.dL)} %. This is still inside the band but the closest to the −5 % limit, so compare it first at the next test. ` : ''; })()}On ICT 2 R-phase the two LV bushings seem to have been swapped in later years: 3.1 moved from 257 to 251 pF and 3.2 from 251 to 256 pF. Keep the serial number with each reading to avoid this.</li>
      <li><b>The test-tap (C2) readings are the weak point, and need re-measuring in dry conditions.</b> C2 tan δ ranges ${fmt(Math.min(...t2), 3)}–${fmt(Math.max(...t2), 3)} %, against factory values of 0.29–0.92 %. ${hi2.length} bushings were above 2 %: ${hi2.map(x => `${nm(x)} (${fmt(x.b.t2, 2)} %)`).join('; ')}. ${mid2.length} more were between 1 and 2 %. Most C2 readings were taken after 18:30 h, and the notebook itself notes that bushing values were "on the higher side". Evening dew on the small tap insulator raises C2 tan δ without any fault in the bushing. C2 is not in the sheet, so it has never been repeated.</li>
      <li><b>ICT 1 B-phase HV bushing (S74221) stands out.</b> Its C2 is 871.4 pF (the first digit is overwritten and may be 671.4) with tan δ 3.01 %, against 536.8 pF and 0.40 % at the factory. Its C1 (552.6 pF, 0.280 %) is normal, so the main insulation is fine. Even so, this is the first bushing to re-test for C2, after cleaning and drying the tap and checking its cover gasket for water.</li>
      <li><b>C2 capacitance cannot be compared with the factory value.</b> At site the bushing sits in the transformer, so C2 also includes the flange-to-tank stray capacitance. Use the 2021 site values as the C2 baseline instead.</li>
      <li><b>The serial numbers in the sheet were wrong for ICT 2 and the spare, and have been corrected.</b> The sheet had copied ICT 1's bushing serials onto ICT 2 and the spare ICT. On 19 Dec 2026 they were replaced with the real ones from the notebook and the factory reports (table below). The notebook also gives ICT 2 R-phase serials, whose factory reports are missing. On ICT 2 Y-phase the notebook swaps the 3.1 and 3.2 labels; the capacitance shows that the sheet's positions are right.</li>
      <li><b>One C1 value corrected:</b> ICT 2 R-phase HV (S74216) was written 526.8 pF at 10 kV in the notebook. Its 5 kV reading (537.0 pF), the sheet (536) and every later test (537–540 pF) show it is 536.8 pF, which the portal now uses.</li>
    </ol>
    <h3 class="mt">Recommended</h3>
    <ul class="pc-list"><li>At the next shutdown of each ICT, add <b>C2 capacitance and tan δ at 1–2 kV</b> to the bushing test. Do it around midday in dry weather, after wiping and drying the test tap. Re-test ICT 1 B-phase HV and IV first, then the other bushings above 2 %.</li>
    <li>If C2 tan δ is still above 2 % in dry conditions, inspect the tap cover seal and the tap insulator for moisture ingress. C1 and DGA stay the primary health indicators.</li>
    <li>Done on 19 Dec 2026: the bushing serial numbers for ICT 2 and the spare ICT, and the four winding entries listed under <i>Scanned pages vs diagnostic sheet</i>, were corrected in the source sheet.</li></ul></section>
  ${checkSection()}

  <section class="card pad"><h2>Other tests: windings, excitation and ratio</h2>
    <ul class="pc-list">
      <li><b>Winding insulation:</b> tan δ 0.19–0.34 % at 30–33 °C oil on every unit, under the IEEE C57.152 new-unit benchmark of 0.5 % even before correction to 20 °C. The 5 → 10 kV tip-up is small, and UST + GSTg adds up to GST within 0.3 % on every unit, so the readings are consistent.</li>
      <li><b>Excitation current at tap 9b:</b> the three phases agree within ${fmt(Math.max(...X.rows.flatMap(r => [spread(r.v.slice(0, 3)), spread(r.v.slice(3, 6))]).filter(x => x != null)), 1)} % on each ICT. This is the fingerprint for later core or winding checks. ICT 1 draws 6–9 % less current than ICT 2 and the spare on all three windings, which points to a difference between units or in the test set-up, not a fault. It is the reference to compare with when the test is next repeated.</li>
      <li><b>Voltage ratio:</b> every tap of ICT 1 R, ICT 2 R / Y / B and the spare is within ${fmt(Math.min(...ratioErr), 2)} … ${sg(Math.max(...ratioErr), 2)} % (limit ±0.5 %). The HV–LV error grows from −0.09 % at tap 1 to +0.23 % at tap 17 in exactly the same way on every unit, so it is a design feature of the tap winding, not a fault. No ratio readings are recorded for ICT 1 Y and B.</li>
    </ul>
    <h3 class="mt">Excitation current at tap 9b, mA</h3>
    <div class="el-tbl"><table class="t seq pc-t"><thead><tr><th>Winding · kV</th>${X.keys.map(k => { const [u, ph] = k.split('|'); return `<th>${sn(u)}${ph === '-' ? '' : ' ' + ph}</th>`; }).join('')}</tr></thead>
    <tbody>${X.rows.map(r => `<tr><td class="l"><b>${r.w}</b> · ${r.kv} kV</td>${r.v.map(v => td(v, 2)).join('')}</tr>`).join('')}</tbody></table></div>
    <h3 class="mt">Bushing serial numbers corrected in the sheet (HV shown; IV and LV were corrected the same way)</h3>
    <div class="el-tbl"><table class="t seq pc-t" style="max-width:760px"><thead><tr><th>Unit</th><th>Was in the sheet (ICT 1's)</th><th>Actual serial, now in the sheet</th></tr></thead><tbody>${serialFix}</tbody></table></div></section>

  <section class="card pad"><h2>Bushing test-tap C2, all units</h2>
    <div class="el-tbl"><table class="t seq pc-t"><thead><tr><th>Unit</th><th>Bushing · serial</th><th>C2 pF (site)</th><th>C2 tan δ % (site)</th><th>C2 pF (factory)</th><th>C2 tan δ % (factory)</th><th>C1 tan δ % at 10 kV</th></tr></thead>
    <tbody>${B.map(x => `<tr><td class="l">${esc(name(x.u, x.ph))}</td><td class="l">${POS[x.b.pos]}<div class="dim">${esc(x.b.sr)}</div></td>${td(x.b.c2, 1)}${td(x.b.t2, 3, c2cls(x.b.t2))}${td(x.F?.tap?.[0], 1)}${td(x.F?.tap?.[1], 3)}${td(x.b.t10, 3, tdCls(x.b.t10))}</tr>`).join('')}</tbody></table></div></section>

  <h2 class="mt">Readings unit by unit</h2>
  ${Object.keys(P.units).map(k => { const [u, ph] = k.split('|'); return precommSection(u, ph); }).join('')}`;
}
