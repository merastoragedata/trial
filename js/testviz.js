// Test page header: engineering facts as compact cards, a test-principle diagram (SVG) per test and
// an at-a-glance strip computed from the data.
import { DB, TESTS, fmt, fmtDate, kvOf, unitName } from './data.js?v=20270102.0328';
import { LIM, schedule, statusOf } from './rules.js?v=20270102.0328';
import { overdueEls, countEls, PNOUN, model, RANKP, NOUN, curFY, fyRange, dueTxt, fullName, progress } from './results.js?v=20270102.0328';
import { esc } from './ui.js?v=20270102.0328';
import { IC } from './icons.js?v=20270102.0328';

const SR = '@SR';   // replaced by the test's circular serial number
const FI = { '⚡': IC.bolt, '🌡': IC.thermo, '⚑': IC.flag, '🧪': IC.dga, '🛢': IC.drop, '📈': IC.trend, '🔧': IC.wrench, '⏱': IC.timer, '⚠': IC.alert, '☂': IC.umbrella };
const F = (ic, k, v, s = '') => ({ ic, k, v, s });
export const FACTS = {
  ct: [F('⚡', 'Test voltage', '10 kV · 50 Hz', '5 kV optional'), F('⎍', 'Mode', 'UST', 'via the test tap'), F('🌡', 'Correction', 'to 20 °C', 'sheet K table'), F('⚑', 'tan δ limit', '≤ 0.7 %', 'circular · 0.5 % IEC watch'),
    F('Δ', 'Change limits', 'Δtan δ ≤ 0.1 % · ΔC −5 % to +10 %', 'vs previous test'), F('⟳', 'Interval', '400 kV 2 yr · 220 kV 1 yr', 'circular Sr 18 / 19')],
  bushing: [F('⚡', 'Test voltage', '10 kV · 50 Hz', '5 kV optional'), F('⎍', 'Mode', 'UST · C₁', 'via the test tap'), F('🌡', 'Correction', 'to 20 °C', 'sheet K table'), F('⚑', 'tan δ limit', '≤ 0.7 %', 'circular · IEC 60137'),
    F('Δ', 'Change limits', 'Δtan δ ≤ 0.1 % · ΔC −5 % to +10 %', 'C change vs previous test'), F('⟳', 'Interval', 'every year', SR)],
  winding: [F('⚡', 'Test voltage', '10 kV · 50 Hz', '5 kV optional'), F('⎍', 'Modes', 'UST · GSTg · GST', 'HV-LV and LV-HV'), F('✓', 'Cross-checks', 'GST = GSTg + UST', 'C(HV-LV) both ends equal'), F('⚑', 'tan δ limit', '≤ 0.7 %', 'circular · IEEE C57.152'),
    F('🌡', 'Correction', 'to 20 °C', 'sheet K table'), F('⟳', 'Interval', 'every 2 years', SR)],
  dga: [F('🧪', 'Samples', 'Top · Bottom · OLTC', 'one main tank per phase unit'), F('⚑', 'Key limits', 'H₂ 100 · C₂H₂ 1 · TDCG 720', 'IEEE C57.104 Cond. 1'), F('◭', 'Fault type', 'Duval · IEC ratios', 'IEC 60599'), F('🛢', 'Oil quality', 'BDV ≥ 50 kV · H₂O ≤ 20 ppm', 'IS 1866'),
    F('📈', 'Rate', 'TDCG ≤ 10 ppm/day', 'IEEE normal'), F('⟳', 'Interval', 'half-yearly', SR)],
  cb_crm: [F('⚡', 'Injection', '≥ 100 A DC', '4-wire (Kelvin)'), F('Ω', 'Limit 400 kV', `≤ ${LIM.crm[400]} µΩ`, 'per break, circular'), F('Ω', 'Limit 220 kV', `≤ ${LIM.crm[220]} µΩ`, 'circular'), F('✓', 'Compare', 'R, Y, B poles', '+ previous test'),
    F('🔧', 'If high', 'clean / tighten / check contacts', 'DCRM for detail'), F('⟳', 'Interval', 'every 2 years', SR)],
  cb_timing: [F('⏱', 'Trip time', `≤ ${LIM.trip[400]} ms (400) · ≤ ${LIM.trip[220]} ms (220)`, 'TC1 and TC2'), F('⏱', 'Close time', `≤ ${LIM.close} ms`, 'circular'), F('≋', 'Pole spread', '≤ 3.3 ms open · 5 ms close', 'IEC 62271-100'), F('⇄', 'C-O time', 'recorded', 'TC1 and TC2'),
    F('🔧', 'If slow', 'lubricate · coil current', 'travel curve'), F('⟳', 'Interval', 'every 2 years', SR)],
  sf6: [F('◌', 'Measured', 'dew point · RH · ppm', 'per pole, at gas pressure'), F('⚑', 'Moisture', `≤ ${LIM.sf6.ppm} ppm`, 'test-report limit'), F('❄', 'Dew point', `≤ ${LIM.sf6.dp} °C`, 'test-report limit'), F('%', 'RH', `≤ ${LIM.sf6.rh} %`, 'test-report reference'),
    F('🔧', 'If wet', 'leak check · filter / gas treatment', 'repeat after top-up'), F('⟳', 'Interval', 'every 2 years', 'circular 06961, Sr 31 (no limit set)')],
  la: [F('∿', 'Measured', 'Itotal · Ith · Icorr', '3rd-harmonic resistive'), F('⚑', 'Icorr', '≤ 150 µA normal', 'circular'), F('⚠', 'Replace', '> 350 µA', 'circular'), F('☂', 'Seasons', 'pre- & post-monsoon', 'Apr–May · Oct–Nov'),
    F('🌡', 'Compare', 'same season, same LA', 'ambient affects Ith'), F('⟳', 'Interval', 'half-yearly', SR)],
};

// ------------------------------------------------------------------ test-principle diagrams (viewBox 420 × 230)
const T = (x, y, t, s = 11, c = '#1d2a36', a = 'middle', w = 700) => `<text x="${x}" y="${y}" font-family="Fira Sans,Arial,sans-serif" font-size="${s}" font-weight="${w}" fill="${c}" text-anchor="${a}">${t}</text>`;
const box = (x, y, w, h, t, sub = '', fill = '#eef4fb') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="${fill}" stroke="#34557a" stroke-width="1.4"/>${T(x + w / 2, y + h / 2 + (sub ? -2 : 4), t, 11.5)}${sub ? T(x + w / 2, y + h / 2 + 12, sub, 9.5, '#5b6675', 'middle', 500) : ''}`;
const arrow = (x1, y1, x2, y2, c = '#1a6fc2') => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${c}" stroke-width="2" marker-end="url(#tvArr)"/>`;
const DEF = `<defs><marker id="tvArr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#1a6fc2"/></marker></defs>`;
// Animated: orange moving dashes = test current and its direction; blue pulse = applied voltage;
// a scrolling sine = AC source. All motion stops for reduced-motion users and when off-screen,
// and the pause button stops it at will (WCAG 2.2.2). The still frame reads the same.
const EARTH = (x, y) => `<path d="M${x} ${y}v6M${x - 9} ${y + 6}h18M${x - 6} ${y + 10}h12M${x - 3} ${y + 14}h6" stroke="#334155" stroke-width="1.6"/>`;
const ACSRC = (id, cx, cy, r = 20) => { let w = ''; for (let i = 0; i <= 4 * r * 2; i += 2) w += `${i ? 'L' : 'M'}${cx - r * 2 + i} ${cy - 7 * Math.sin(i / (r * 0.9) * Math.PI)}`;
  return `<clipPath id="${id}"><circle cx="${cx}" cy="${cy}" r="${r - 3}"/></clipPath><circle cx="${cx}" cy="${cy}" r="${r}" fill="#eef4fb" stroke="#34557a" stroke-width="1.6"/>
    <g clip-path="url(#${id})"><path class="tv-wave" d="${w}" stroke="#1a6fc2" stroke-width="2.2" fill="none"/></g>`; };
const VLEAD = (d) => `<path d="${d}" stroke="#1a6fc2" stroke-width="9" stroke-opacity=".18" fill="none" class="tv-vpulse" stroke-linecap="round"/><path d="${d}" stroke="#1a6fc2" stroke-width="3" fill="none" stroke-linecap="round"/>`;
const ILEAD = (d, cls = '') => `<path d="${d}" stroke="#e8b48f" stroke-width="3" fill="none" stroke-linejoin="round"/><path d="${d}" class="tv-flow ${cls}" stroke="#c2410c" stroke-width="3" fill="none" stroke-linejoin="round" stroke-linecap="round"/>`;
const LEG = (y) => `<g transform="translate(14 ${y})" font-family="Fira Sans,Arial,sans-serif" font-size="10" fill="#475569"><path d="M0 0h22" stroke="#c2410c" stroke-width="3" stroke-dasharray="6 6" stroke-linecap="round"/><text x="28" y="3.5">test current (direction of travel)</text>
  <path d="M190 0h22" stroke="#1a6fc2" stroke-width="3"/><path d="M190 0h22" stroke="#1a6fc2" stroke-width="9" stroke-opacity=".18"/><text x="218" y="3.5">applied voltage</text></g>`;

function principle(t) {
  if (['ct', 'bushing', 'winding'].includes(t)) {
    const ins = t === 'winding' ? 'HV–LV insulation' : t === 'ct' ? 'CT main insulation' : 'Bushing core C₁';
    const tap = t === 'winding' ? 'LV winding' : 'test tap';
    return DEF + `
    ${T(14, 16, 'Measuring circuit', 11, '#5b6675', 'start', 600)}
    ${ACSRC('tvSrc', 46, 54)}${T(46, 90, '10 kV · 50 Hz', 9.5, '#334155', 'middle', 600)}
    ${VLEAD('M66 54H152')}${T(108, 45, 'U applied', 10, '#1a6fc2')}
    <rect x="156" y="36" width="12" height="36" fill="#fbeccb"/><path d="M155 32V76M169 32V76" stroke="#8a6a1a" stroke-width="3.2"/>${T(162, 90, ins, 9.5, '#7a5a12')}
    ${ILEAD('M170 54H252')}${T(211, 45, tap + ' · I', 10, '#c2410c')}
    <rect x="252" y="30" width="76" height="48" rx="8" fill="#eef4fb" stroke="#34557a" stroke-width="1.4"/>${T(290, 46, t === 'winding' ? 'Bridge · UST/GST' : 'Bridge · UST', 10.5)}
    <path d="M272 72a18 18 0 0 1 36 0" stroke="#94a3b8" stroke-width="1.4" fill="none"/><path class="tv-needle" d="M290 72L300 61" stroke="#0b3d6e" stroke-width="2" stroke-linecap="round"/>
    ${ILEAD('M290 78V104H12V54H26', 'tv-ret')}${EARTH(176, 104)}${T(110, 117, 'return through earth', 9, '#64748b', 'middle', 500)}
    ${T(374, 50, 'tan δ = I_R / I_C', 9.5, '#0b3d6e', 'middle')}${T(374, 66, 'C = I_C / (ωU)', 9.5, '#0b3d6e', 'middle')}
    <g transform="translate(250 120)">${T(70, 8, 'Phasor', 11, '#5b6675', 'middle', 600)}
      <path d="M20 96H150" stroke="#9aa6b1" stroke-width="1"/><path d="M20 96V14" stroke="#9aa6b1" stroke-width="1"/>
      <path class="tv-draw" pathLength="1" d="M20 96L20 22" stroke="#0f766e" stroke-width="3"/>${T(10, 26, 'I_C', 10.5, '#0f766e', 'end')}
      <path class="tv-draw d2" pathLength="1" d="M20 96L46 96" stroke="#c2410c" stroke-width="3"/>${T(46, 110, 'I_R', 10.5, '#c2410c')}
      <path class="tv-draw d3" pathLength="1" d="M20 96L46 22" stroke="#1a6fc2" stroke-width="3" marker-end="url(#tvArr)"/>${T(54, 30, 'I', 10.5, '#1a6fc2', 'start')}
      <path class="tv-draw d4" pathLength="1" d="M20 60A36 36 0 0 1 32 62" stroke="#7c3aed" stroke-width="2" fill="none"/>${T(36, 56, 'δ', 13, '#7c3aed', 'start')}
      ${T(84, 60, 'small δ = dry,', 9.5, '#334155', 'start', 500)}${T(84, 74, 'clean insulation', 9.5, '#334155', 'start', 500)}</g>
    <g transform="translate(14 120)">${T(110, 8, 'Judged on', 11, '#5b6675', 'middle', 600)}
      ${[['tan δ @20 °C', '≤ 0.7 %', '#0f766e'], ['Δ tan δ', '≤ 0.1 %', '#1a6fc2'], ['Δ C', '−5 % to +10 %', '#c2410c']].map(([a, b, c], i) => `<rect x="0" y="${18 + i * 28}" width="220" height="23" rx="6" fill="#fff" stroke="${c}" stroke-width="1.3"/>${T(10, 33.5 + i * 28, a, 10.5, c, 'start')}${T(210, 33.5 + i * 28, b, 10.5, '#1d2a36', 'end')}`).join('')}</g>
    ${LEG(243)}`;
  }
  if (t === 'cb_crm') return DEF + `
    <g transform="translate(20 22)">${T(190, 0, 'DC current through the closed contacts; voltage sensed across them', 11, '#5b6675', 'middle', 600)}
      <path d="M60 80H320" stroke="#5b6675" stroke-width="6" stroke-linecap="round"/>
      ${ILEAD('M70 80H310', 'thin')}
      <rect x="160" y="62" width="60" height="36" rx="6" fill="#e3e8ee" stroke="#34557a" stroke-width="1.5"/>${T(190, 84, 'contacts', 10.5)}
      <rect x="150" y="138" width="80" height="42" rx="8" fill="#fbeccb" stroke="#34557a" stroke-width="1.4"/>${T(190, 156, 'DC ≥ 100 A', 11.5)}${T(190, 170, 'current source', 9.5, '#5b6675', 'middle', 500)}
      ${ILEAD('M150 160H70V86')}${ILEAD('M310 86V160H230')}${T(80, 124, 'I', 11, '#c2410c', 'start')}
      <path d="M110 80V20H150M270 80V20H230" stroke="#0f766e" stroke-width="2" fill="none" stroke-dasharray="5 3"/>
      <rect x="150" y="4" width="80" height="32" rx="8" fill="#e6f5ec" stroke="#34557a" stroke-width="1.4"/>${T(190, 19, 'mV', 11.5)}${T(190, 31, 'sense', 9.5, '#5b6675', 'middle', 500)}
      ${T(190, 198, 'R = V / I   (4-wire Kelvin: leads do not add resistance)', 10.5, '#0b3d6e')}</g>
    <g transform="translate(14 244)" font-family="Fira Sans,Arial,sans-serif" font-size="10" fill="#475569"><path d="M0 -2h22" stroke="#c2410c" stroke-width="3" stroke-dasharray="6 6" stroke-linecap="round"/><text x="28" y="1.5">test current (direction of travel)</text><path d="M190 -2h22" stroke="#0f766e" stroke-width="2" stroke-dasharray="5 3"/><text x="218" y="1.5">voltage sense leads</text></g>`;
  if (t === 'sf6') {
    const bar = (x, w, c) => `<rect x="${x}" y="186" width="${w}" height="12" rx="3" fill="${c}"/>`;
    return DEF + `<g transform="translate(0 6)">${T(210, 14, 'Gas drawn from the pole through a dew-point hygrometer', 11, '#5b6675', 'middle', 600)}
      <rect x="40" y="40" width="70" height="120" rx="12" fill="#eef3f8" stroke="#34557a" stroke-width="1.6"/>${T(75, 34, 'CB pole', 10.5)}
      ${[0, 1, 2, 3, 4, 5].map((i) => `<circle cx="${58 + (i % 3) * 17}" cy="${70 + Math.floor(i / 3) * 40 + (i % 2) * 8}" r="4" fill="#9fb8d6"/>`).join('')}${T(75, 150, 'SF6', 12, '#0b3d6e')}
      <path d="M110 100H170" stroke="#0f766e" stroke-width="3" fill="none"/><path d="M170 100H200" stroke="#0f766e" stroke-width="3" stroke-dasharray="5 3"/>${T(150, 92, 'DN8 hose', 9.5, '#5b6675', 'middle', 500)}
      <rect x="200" y="60" width="130" height="86" rx="10" fill="#fff" stroke="#34557a" stroke-width="1.6"/>${T(265, 54, 'Hygrometer (chilled mirror)', 10.5)}
      <rect x="214" y="72" width="102" height="34" rx="5" fill="#0b3d6e"/>${T(265, 95, '−35.4 °C', 15, '#e6f5ec', 'middle', 700)}${T(265, 124, 'RH 0.30 %  ·  211 ppm', 10.5, '#1d2a36', 'middle', 600)}
      <path d="M330 100H380V130" stroke="#94a3b8" stroke-width="2" fill="none"/>${T(380, 146, 'vent / recover', 9.5, '#5b6675', 'middle', 500)}
      ${bar(40, 340, '#e6edf5')}${bar(68, 69, "#3f7d5a")}<path d="M380 182v20" stroke="#b42318" stroke-width="2"/>${T(380, 216, '1700 ppm limit', 9.5, '#b42318')}${T(106, 216, 'Karjat range 139–486 ppm', 9.5, '#3f7d5a', 'start', 600)}</g>`;
  }
  if (t === 'cb_timing') {
    const lane = (y, lab, open, c, k) => `${T(40, y + 4, lab, 10.5, c, 'end')}<path class="tv-lane l${k}" pathLength="1" d="M48 ${y}H${48 + open}" stroke="${c}" stroke-width="7" stroke-linecap="round"/><path d="M${48 + open} ${y}H380" stroke="${c}" stroke-width="2" stroke-dasharray="3 4" class="tv-after l${k}"/>`;
    return DEF + `<g transform="translate(0 10)">${T(210, 14, 'Trip command → main contacts part (open time)', 11, '#5b6675', 'middle', 600)}
      <path d="M48 40H80V28H120V40H380" stroke="#7c3aed" stroke-width="2" fill="none"/>${T(40, 38, 'TC', 10.5, '#7c3aed', 'end')}
      ${lane(80, 'R', 150, '#c4161c', 1)}${lane(112, 'Y', 156, '#b78a00', 2)}${lane(144, 'B', 152, '#1a5fc2', 3)}
      <path class="tv-sweep" d="M48 52V160" stroke="#0b3d6e" stroke-width="1.4"/>
      <path d="M${48 + 25 * 7} 56V170" stroke="#c4161c" stroke-width="1.6" stroke-dasharray="5 3"/>${T(48 + 25 * 7 + 4, 186, `limit ${LIM.trip[400]} ms (400 kV)`, 10, '#c4161c', 'start')}
      ${T(170, 205, 'pole spread = latest − earliest pole', 10.5, '#0b3d6e')}</g>`;
  }
  if (t === 'la') { let tot = '', res = ''; for (let i = 0; i <= 450; i += 3) { const a = i / 300 * Math.PI * 4; tot += `${i ? 'L' : 'M'}${60 + i} ${100 - 46 * Math.cos(a)}`; res += `${i ? 'L' : 'M'}${60 + i} ${100 - (8 * Math.sin(a) + 6 * Math.sin(3 * a))}`; }
    return DEF + `<g transform="translate(0 10)">${T(210, 14, 'LA leakage current: mostly capacitive, small resistive part', 11, '#5b6675', 'middle', 600)}
      <clipPath id="tvLaClip"><rect x="60" y="30" width="300" height="130"/></clipPath>
      <path d="M60 100H370" stroke="#9aa6b1"/><g clip-path="url(#tvLaClip)"><g class="tv-scroll"><path d="${tot}" stroke="#1a6fc2" stroke-width="2.4" fill="none"/><path d="${res}" stroke="#c2410c" stroke-width="2.4" fill="none"/></g></g>
      ${T(372, 60, 'Itotal', 10.5, '#1a6fc2', 'end')}${T(372, 128, 'resistive (3rd harmonic)', 10.5, '#c2410c', 'end')}
      ${[['≤ 150 µA', 'normal', '#0f766e'], ['150–350', 'investigate', '#b45309'], ['> 350 µA', 'replace', '#c4161c']].map(([a, b, c], i) => `<rect x="${40 + i * 118}" y="162" width="108" height="34" rx="7" fill="#fff" stroke="${c}" stroke-width="1.4"/>${T(94 + i * 118, 177, a, 10.5, c)}${T(94 + i * 118, 190, b, 9.5, '#334155', 'middle', 500)}`).join('')}</g>`; }
  // DGA: gas formation vs fault temperature (Halstead)
  const g = [['H₂', 'PD / corona', 62, '#2f6fd0'], ['CH₄ · C₂H₆', '150–300 °C', 136, '#0f766e'], ['C₂H₄', '300–700 °C', 210, '#c2410c'], ['C₂H₂', 'arcing > 700 °C', 284, '#c4161c'], ['CO · CO₂', 'paper', 358, '#a16207']];
  return DEF + `<g transform="translate(0 10)">${T(210, 14, 'Which gas points to which fault (key-gas principle)', 11, '#5b6675', 'middle', 600)}
    <path d="M30 150H410" stroke="#334155" stroke-width="1.5" marker-end="url(#tvArr)"/>${T(405, 170, 'fault energy / temperature →', 10, '#334155', 'end', 600)}
    ${g.map(([n, d, x, c], i) => `<rect class="tv-bar b${i}" x="${x - 34}" y="${142 - (40 + i * 18)}" width="68" height="${40 + i * 18}" rx="6" fill="${c}" fill-opacity=".85"/>${T(x, 142 - (40 + i * 18) - 8, n, 11, c)}${T(x, 190, d, 9.5, '#334155', 'middle', 500)}`).join('')}
    ${T(210, 212, 'Top + bottom samples of one tank should agree · OLTC gas must not reach it', 10, '#0b3d6e')}</g>`;
}

/** At-a-glance numbers from the data. */
function glance(t) {
  const M = model(t), [fs, fe] = fyRange(curFY()), P = RANKP[t][0];
  const L = M.elements.filter(e => e.L), vals = L.map(e => ({ e, v: P.get(e.L) })).filter(x => x.v != null);
  const worst = vals.sort((a, b) => P.asc ? a.v - b.v : b.v - a.v)[0];
  const lastAll = L.map(e => e.L.date).sort().pop();
  const loc = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const testedFY = countEls(t, M.elements).filter(e => e.done.some(r => r.date >= loc(fs) && r.date <= loc(fe))).length;
  const sch = schedule().filter(s => s.t === t), odE = overdueEls(t, M), od = odE.length, odU = new Set(odE.map(e => e.u)).size, nx = sch.filter(s => s.due >= DB.today).sort((a, b) => a.due - b.due)[0];
  const med = vals.length ? vals.map(x => x.v).sort((a, b) => a - b)[vals.length >> 1] : null;
  const bad = L.filter(e => ['alert', 'critical'].includes(statusOf(e.L))).length, lim = t === 'sf6' ? 'report limit' : 'circular';
  const hold = ['bushing', 'winding', 'dga'].includes(t) ? 'units' : 'bays';
  const pr = progress(t, M, curFY()).T, pct = pr.pct ?? 0, pop = countEls(t, M.elements).length, pTest = pop ? Math.round(testedFY / pop * 100) : 0;
  const pOk = L.length ? Math.round((L.length - bad) / L.length * 100) : null, N = PNOUN[t];
  // option A: the FY target percent in a ring, then three big figures
  return `<section class="tga card" aria-label="At a glance">
    <div class="tga-ring"><div class="ring" style="--p:${Math.min(100, pct)}" role="img" aria-label="${pct} % of the FY ${curFY()} target"><i>${pct}<sup>%</sup></i></div>
      <div><b>FY ${curFY()} target</b><small>${pr.prog} of ${pr.target} ${N[1]} · ${Math.max(0, pr.target - pr.prog)} to go</small></div></div>
    <div class="tga-c"><span class="k">Tested this FY</span><b class="v">${pTest}<em> %</em></b><small>${testedFY} tested <span class="tot">of total ${pop} ${N[pop === 1 ? 0 : 1]}</span> · latest ${lastAll ? fmtDate(lastAll) : '—'}</small></div>
    <div class="tga-c"><span class="k">Within the ${lim}</span><b class="v ${bad ? 'bad' : ''}">${pOk ?? '—'}<em>${pOk == null ? '' : ' %'}</em></b><small>${L.length} latest results · ${bad} beyond</small></div>
    <div class="tga-c"><span class="k">Overdue</span><b class="v ${od ? 'bad' : ''}">${od}</b><small>${od ? `${N[od === 1 ? 0 : 1]} in ${odU} ${hold === 'units' ? (odU === 1 ? 'unit' : 'units') : (odU === 1 ? 'bay' : 'bays')}` : N[1]}${nx ? ` · next due ${fmtDate(nx.due)}` : ''}</small></div>
  </section>`;
}

export function testHeader(t, artHtml, actions) {
  const Tt = TESTS[t];
  return `<section class="th2">
    <div class="th2-art">${artHtml}</div>
    <div class="th2-mid"><div class="eyebrow">${esc(Tt.eq)} · circular Sr ${Tt.sr}</div><h1>${esc(Tt.name)}</h1>
      <div class="facts">${FACTS[t].filter(f => /limit|interval/i.test(f.k)).map(f => `<div class="fact"><span class="fi">${FI[f.ic] || f.ic}</span><div><span class="fk">${f.k}</span><b>${f.v}</b>${f.s ? `<small>${f.s === SR ? `circular Sr ${t === 'ct' ? '18 / 19' : Tt.sr}` : f.s}</small>` : ''}</div></div>`).join('')}</div>
      <div class="th2-act">${actions}</div></div>
  </section>${glance(t)}`;
}
