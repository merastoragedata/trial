// Literature: one section per test, merging "how the test works". Each test has an animated drawing of the
// actual site set-up (test set, leads, the equipment, live readings) and five short chapters.
// Drawings are original and simplified, not to scale; limits are those applied on this portal.
import { esc } from './ui.js?v=20270101.1424';
import { IC } from './icons.js?v=20270101.1424';
import { LIM } from './rules.js?v=20270101.1424';

// ---------------------------------------------------------------- drawing kit
const D = `<defs>
  <linearGradient id="lbPor" x1="0" x2="1"><stop offset="0" stop-color="#8a5a3c"/><stop offset=".45" stop-color="#c28a62"/><stop offset="1" stop-color="#7a4d32"/></linearGradient>
  <linearGradient id="lbSteel" x1="0" x2="1"><stop offset="0" stop-color="#8d99a6"/><stop offset=".5" stop-color="#c9d1d9"/><stop offset="1" stop-color="#7d8995"/></linearGradient>
  <linearGradient id="lbTank" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#9aa6b0"/><stop offset="1" stop-color="#6f7b86"/></linearGradient>
  <linearGradient id="lbOil" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#e9b949"/><stop offset="1" stop-color="#b9821a"/></linearGradient>
  <marker id="lbArr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="#334155"/></marker>
</defs>`;
const T = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-size="${o.fs || 12}" font-weight="${o.fw || 500}" fill="${o.c || '#1f2937'}" text-anchor="${o.a || 'middle'}" font-family="Fira Sans, sans-serif">${s}</text>`;
const earth = (x, y) => `<path d="M${x} ${y}v8M${x - 9} ${y + 8}h18M${x - 6} ${y + 12}h12M${x - 3} ${y + 16}h6" stroke="#334155" stroke-width="1.6" fill="none"/>`;
// insulator stack with sheds
const sheds = (x, top, bot, w, n) => { let s = `<rect x="${x - w / 2}" y="${top}" width="${w}" height="${bot - top}" fill="url(#lbPor)"/>`; for (let i = 0; i < n; i++) { const y = top + 6 + i * (bot - top - 12) / Math.max(1, n - 1); s += `<ellipse cx="${x}" cy="${y}" rx="${w * 0.95}" ry="3.6" fill="url(#lbPor)" stroke="#5c3a26" stroke-width=".6"/>`; } return s; };
// test set with a live display: rows of [label, values...] cycling
function testSet(x, y, title, rows, w = 170, on = 'HV ON') {
  const h = 34 + rows.length * 19;
  const lines = rows.map(([lab, ...vals], i) => `<text x="${x + 12}" y="${y + 50 + i * 19}" font-size="12" fill="#a7f3d0" font-family="Fira Code, monospace">${lab}</text><text x="${x + w - 12}" y="${y + 50 + i * 19}" font-size="12.5" fill="#d1fae5" text-anchor="end" font-family="Fira Code, monospace" font-weight="600">${vals.length > 1 ? `<tspan>${vals[0]}<animate attributeName="opacity" values="1;1;0;0;1" dur="${vals.length * 2}s" repeatCount="indefinite"/></tspan>` : vals[0]}</text>`).join('');
  return `<g class="lb-set"><rect x="${x}" y="${y}" width="${w}" height="${h + 18}" rx="8" fill="#2b333d" stroke="#151a20"/><rect x="${x + 6}" y="${y + 6}" width="${w - 12}" height="16" rx="3" fill="#3a444f"/>${T(x + w / 2, y + 18, title, { fs: 10.5, c: '#e5e7eb', fw: 600 })}
    <rect x="${x + 6}" y="${y + 28}" width="${w - 12}" height="${h - 14}" rx="4" fill="#0b3d2e"/><g class="lb-lcd">${lines}</g>
    <circle cx="${x + 16}" cy="${y + h + 8}" r="4" fill="#ef4444" class="lb-led"/>${T(x + 26, y + h + 12, on, { fs: 9.5, c: '#fca5a5', a: 'start', fw: 600 })}</g>`;
}
const lead = (d, col = '#b91c1c', flow = true, w = 2.6) => `<path d="${d}" stroke="${col}" stroke-width="${w}" fill="none" stroke-linecap="round"/>${flow ? `<path d="${d}" class="lb-flow" stroke="#fde68a" stroke-width="${w}" fill="none" stroke-dasharray="4 14" stroke-linecap="round"/>` : ''}`;
const clip = (x, y, c = '#111827') => `<path d="M${x - 5} ${y - 3}l10 0l-2 6l-6 0z" fill="${c}"/>`;
// rotating phasor inset: V reference, I leads by (90 − δ)
const phasor = (x, y, lab = 'δ') => `<g transform="translate(${x} ${y})"><circle r="38" fill="#fff" stroke="#cbd5e1"/><path d="M0 0H32" stroke="#1d4ed8" stroke-width="2" marker-end="url(#lbArr)"/><g class="lb-ph"><path d="M0 0L-4 -31" stroke="#b91c1c" stroke-width="2" marker-end="url(#lbArr)"/></g><path d="M0 -31V0" stroke="#94a3b8" stroke-dasharray="2 2"/><path d="M0 -18A18 18 0 0 0 -2.3 -17.8" stroke="#b91c1c" fill="none"/>${T(-9, -20, lab, { fs: 11, c: '#b91c1c', fw: 700 })}${T(30, 14, 'V', { fs: 11, c: '#1d4ed8', fw: 700 })}${T(-14, -32, 'I', { fs: 11, c: '#b91c1c', fw: 700 })}</g>`;

// ---------------------------------------------------------------- scenes per test
const SCN = {};
SCN.bushing = () => D + `
  <rect x="20" y="210" width="300" height="80" rx="4" fill="url(#lbTank)"/><rect x="20" y="204" width="300" height="10" fill="#7b8792"/>
  ${[0, 1, 2, 3, 4].map(i => `<rect x="${34 + i * 56}" y="222" width="10" height="60" fill="#66727d"/>`).join('')}
  ${sheds(200, 70, 196, 22, 12)}<rect x="186" y="196" width="28" height="10" fill="url(#lbSteel)"/><rect x="194" y="54" width="12" height="18" fill="url(#lbSteel)"/>
  <rect x="216" y="192" width="16" height="12" rx="2" fill="#475569"/>${T(224, 228, 'test tap', { fs: 11, a: 'middle', c: '#fff', fw: 700 })}
  ${T(200, 44, 'HV terminal · windings shorted', { fs: 11, c: '#334155', fw: 600 })}
  ${testSet(440, 60, 'C & tan δ test set · UST', [['U', '10.00 kV'], ['C1', '553.4 pF'], ['I', '1.739 mA'], ['tan δ', '0.252 %']])}
  ${lead('M440 92 C380 90 300 40 206 60')}${clip(206, 62)}
  ${lead('M440 142 C380 160 300 210 232 198', '#1d4ed8')}${clip(232, 198, '#1d4ed8')}
  ${earth(460, 196)}<path d="M460 168V196" stroke="#334155" stroke-width="1.6"/>
  <g transform="translate(560 250)">${phasor(0, 0)}</g>
  ${T(320, 315, 'Test current flows from the HV lead through the condenser core (C1) to the test tap and back to the set', { fs: 11.5, c: '#334155' })}`;
SCN.ct = () => D + `
  <rect x="150" y="28" width="100" height="46" rx="20" fill="url(#lbSteel)" stroke="#6b7785"/>${T(200, 22, 'P1 — P2 shorted (primary head)', { fs: 11, c: '#334155', fw: 600 })}
  <path d="M138 50h-14M262 50h14" stroke="#4b5563" stroke-width="5"/><path d="M124 50 C110 50 110 36 124 36 H276 C290 36 290 50 276 50" stroke="#b45309" stroke-width="2" fill="none" stroke-dasharray="3 2"/>
  ${sheds(200, 74, 232, 24, 14)}<rect x="176" y="232" width="48" height="40" rx="3" fill="url(#lbTank)"/>${T(200, 300, 'secondary box: cores shorted & earthed', { fs: 11, c: '#334155', fw: 600 })}
  <rect x="226" y="240" width="14" height="10" rx="2" fill="#475569"/>${T(246, 266, 'test tap', { fs: 11, a: 'start', c: '#334155', fw: 600 })}
  <path d="M170 272h60" stroke="#334155" stroke-width="2"/>${earth(200, 274)}
  ${testSet(440, 60, 'C & tan δ test set · UST', [['U', '10.00 kV'], ['C1', '491.7 pF'], ['I', '1.545 mA'], ['tan δ', '0.154 %']])}
  ${lead('M440 92 C380 80 330 40 262 46')}${clip(262, 48)}
  ${lead('M440 142 C380 170 300 250 240 246', '#1d4ed8')}${clip(240, 246, '#1d4ed8')}
  <g transform="translate(560 250)">${phasor(0, 0)}</g>`;
SCN.winding = () => D + `
  <rect x="40" y="120" width="300" height="160" rx="6" fill="url(#lbTank)"/>${[0, 1, 2, 3, 4, 5].map(i => `<rect x="${56 + i * 46}" y="134" width="10" height="132" fill="#66727d"/>`).join('')}
  ${[90, 150, 210].map(x => sheds(x, 50, 120, 14, 7)).join('')}${[270, 310].map(x => sheds(x, 82, 120, 10, 4)).join('')}
  <path d="M90 48H210" stroke="#b45309" stroke-width="2.4"/><path d="M270 80H310" stroke="#0f766e" stroke-width="2.4"/>
  ${T(150, 40, 'HV + IV terminals shorted', { fs: 11, c: '#b45309', fw: 600 })}${T(290, 72, 'LV shorted', { fs: 11, c: '#0f766e', fw: 600 })}
  <g class="lb-caps" transform="translate(70 170)">
    <rect x="0" y="0" width="240" height="90" rx="6" fill="#ffffffcc" stroke="#cbd5e1"/>
    <path d="M30 20h40M30 26h40M50 20V8M50 26V50" stroke="#b45309" stroke-width="2"/>${T(84, 28, 'C<tspan font-size="9">H</tspan>', { fs: 12, a: 'start', fw: 700, c: '#b45309' })}
    <path d="M110 40h40M110 46h40M130 40V20M130 46V70" stroke="#7c3aed" stroke-width="2"/>${T(156, 48, 'C<tspan font-size="9">HL</tspan>', { fs: 12, a: 'start', fw: 700, c: '#7c3aed' })}
    <path d="M190 20h40M190 26h40M210 20V8M210 26V50" stroke="#0f766e" stroke-width="2"/>${T(196, 70, 'C<tspan font-size="9">L</tspan>', { fs: 12, a: 'start', fw: 700, c: '#0f766e' })}
    <path d="M20 50H230" stroke="#334155" stroke-width="1.4"/>${T(120, 84, 'tank / earth', { fs: 10.5, c: '#334155' })}
    <rect class="lb-hl h1" x="24" y="2" width="56" height="52" rx="6" fill="none" stroke="#b45309" stroke-width="2.4"/><rect class="lb-hl h2" x="104" y="16" width="56" height="58" rx="6" fill="none" stroke="#7c3aed" stroke-width="2.4"/><rect class="lb-hl h3" x="184" y="2" width="56" height="52" rx="6" fill="none" stroke="#0f766e" stroke-width="2.4"/></g>
  ${testSet(440, 60, 'C & tan δ test set', [['mode', 'GSTg · UST · GST'], ['U', '10.00 kV'], ['C', '2 420 pF'], ['tan δ', '0.204 %']], 190)}
  ${lead('M440 92 C380 70 260 20 150 46')}${lead('M440 140 C400 140 340 70 300 80', '#1d4ed8')}${earth(470, 214)}<path d="M470 186V214" stroke="#334155" stroke-width="1.6"/>
  ${T(320, 315, 'Modes switch which capacitance the set measures: UST → C(HV-LV) · GSTg → C(HV) · GST → C(HV)+C(HV-LV)', { fs: 11.5, c: '#334155' })}`;
SCN.dga = () => D + `
  <rect x="30" y="80" width="250" height="190" rx="6" fill="url(#lbTank)"/>${[0, 1, 2, 3, 4].map(i => `<rect x="${46 + i * 46}" y="94" width="10" height="162" fill="#66727d"/>`).join('')}
  <rect x="270" y="236" width="40" height="14" fill="url(#lbSteel)"/><circle cx="300" cy="243" r="9" fill="#475569"/>${T(290, 228, 'drain valve', { fs: 11, c: '#334155', fw: 600 })}
  <path d="M310 243 C330 243 340 250 350 250" stroke="#94a3b8" stroke-width="4" fill="none"/>
  <g transform="translate(350 236)"><rect x="0" y="6" width="110" height="18" rx="4" fill="#f8fafc" stroke="#94a3b8"/><rect class="lb-oil" x="2" y="8" width="20" height="14" fill="url(#lbOil)"/><rect class="lb-plg" x="22" y="4" width="6" height="22" fill="#475569"/><path class="lb-plg" d="M25 15H130" stroke="#475569" stroke-width="3"/>${T(56, 44, 'gas-tight syringe · no bubbles', { fs: 11, c: '#334155', fw: 600 })}</g>
  <g transform="translate(410 40)"><rect width="200" height="150" rx="8" fill="#fff" stroke="#cbd5e1"/>${T(100, 20, 'Gas chromatograph · ppm', { fs: 11, fw: 600, c: '#334155' })}
    <path d="M14 130H190" stroke="#334155"/>${[['H₂', 30, '#2f6fd0'], ['CH₄', 60, '#0f766e'], ['C₂H₆', 88, '#7c3aed'], ['C₂H₄', 116, '#c2410c'], ['C₂H₂', 144, '#b91c1c'], ['CO', 172, '#a16207']].map(([g, x, c], i) => `<path class="lb-pk p${i}" d="M${x - 10} 130 Q${x} ${50 + i * 9} ${x + 10} 130" fill="${c}" fill-opacity=".75" stroke="${c}"/>${T(x, 144, g, { fs: 10, c, fw: 700 })}`).join('')}</g>
  ${T(320, 315, 'Oil drawn without air, sealed from light, analysed within days: each dissolved gas points to a fault energy', { fs: 11.5, c: '#334155' })}`;
SCN.cb_crm = () => D + `
  <rect x="120" y="150" width="260" height="56" rx="26" fill="url(#lbPor)"/>${[0, 1, 2, 3, 4, 5, 6].map(i => `<ellipse cx="${150 + i * 33}" cy="178" rx="4" ry="31" fill="url(#lbPor)" stroke="#5c3a26" stroke-width=".6"/>`).join('')}
  <rect x="94" y="162" width="30" height="32" fill="url(#lbSteel)"/><rect x="376" y="162" width="30" height="32" fill="url(#lbSteel)"/>${T(250, 140, 'breaker pole · CLOSED', { fs: 11.5, c: '#334155', fw: 600 })}
  <path d="M240 178h20" stroke="#16a34a" stroke-width="5"/>${T(250, 228, 'main contacts', { fs: 10.5, c: '#166534', fw: 600 })}
  ${testSet(440, 40, 'Micro-ohmmeter · 4-wire', [['I', '100.0 A DC'], ['V', '4.21 mV'], ['R', '42.1 µΩ']], 170, 'DC OUTPUT')}
  ${lead('M440 70 C300 30 110 60 100 162', '#b91c1c', true, 3.4)}${lead('M440 100 C420 120 420 140 400 162', '#111827', true, 3.4)}
  ${lead('M440 130 C330 100 140 110 116 162', '#1d4ed8', false, 1.8)}${lead('M440 150 C430 160 400 160 386 162', '#1d4ed8', false, 1.8)}
  ${earth(94, 220)}<path d="M100 194V220" stroke="#334155" stroke-width="1.6" stroke-dasharray="3 3"/>${T(60, 252, 'one earth lifted (or dual-ground set)', { fs: 10.5, c: '#334155', a: 'start' })}
  ${T(320, 315, 'Outer clips inject the DC current; inner clips sense the voltage across the contacts only → R = V / I', { fs: 11.5, c: '#334155' })}`;
SCN.cb_timing = () => D + `
  <g transform="translate(40 60)"><rect x="0" y="40" width="160" height="40" rx="18" fill="url(#lbPor)"/><rect x="-20" y="48" width="22" height="24" fill="url(#lbSteel)"/><rect x="158" y="48" width="22" height="24" fill="url(#lbSteel)"/>
    <rect x="40" y="56" width="40" height="8" fill="#4b5563"/><rect class="lb-mov" x="80" y="56" width="40" height="8" fill="#16a34a"/>${T(80, 30, 'pole: moving contact parts on trip', { fs: 11, c: '#334155', fw: 600 })}
    <rect x="40" y="110" width="80" height="60" rx="6" fill="#475569"/>${T(80, 136, 'mechanism', { fs: 10.5, c: '#e5e7eb', fw: 600 })}${T(80, 152, 'TC1 · TC2 · CC', { fs: 10, c: '#cbd5e1' })}</g>
  <g transform="translate(270 40)"><rect width="350" height="200" rx="8" fill="#0f172a"/>${T(175, 20, 'Breaker analyser · traces', { fs: 11, c: '#e2e8f0', fw: 600 })}
    <path d="M40 46H330" stroke="#a78bfa" stroke-width="2"/><path class="lb-cmd" d="M60 46V34H90V46" stroke="#a78bfa" stroke-width="2" fill="none"/>${T(30, 50, 'TC', { fs: 10.5, c: '#a78bfa', a: 'end' })}
    ${[['R', 80, '#f87171', 150], ['Y', 112, '#facc15', 156], ['B', 144, '#60a5fa', 152]].map(([p, y, c, o], i) => `<path class="lb-tr t${i}" pathLength="1" d="M40 ${y}H${40 + o * 0.9}V${y + 14}H330" stroke="${c}" stroke-width="2.4" fill="none"/>${T(30, y + 4, p, { fs: 10.5, c, a: 'end', fw: 700 })}`).join('')}
    <path d="M${40 + 25 * 7 * 0.9 + 18} 40V176" stroke="#f87171" stroke-dasharray="4 3"/>${T(40 + 25 * 7 * 0.9 + 22, 190, `limit ${LIM.trip[400]} ms (400 kV)`, { fs: 10, c: '#fca5a5', a: 'start' })}
    <path class="lb-sweep" d="M40 40V176" stroke="#e2e8f0" stroke-width="1"/></g>
  ${T(320, 290, 'Open time = trip command → last pole contacts part · spread = latest − earliest pole', { fs: 11.5, c: '#334155' })}`;
SCN.sf6 = () => D + `
  <rect x="60" y="120" width="220" height="60" rx="28" fill="url(#lbSteel)" stroke="#6b7785"/>${T(170, 110, 'SF₆ compartment at rated pressure', { fs: 11.5, c: '#334155', fw: 600 })}
  <rect x="270" y="190" width="20" height="18" fill="#475569"/><path d="M280 180V190" stroke="#475569" stroke-width="5"/>${T(250, 228, 'self-sealing coupling', { fs: 10.5, c: '#334155' })}
  <path d="M290 199 C340 199 360 170 410 170" stroke="#1e293b" stroke-width="5" fill="none"/><path class="lb-gas" d="M290 199 C340 199 360 170 410 170" stroke="#93c5fd" stroke-width="3" fill="none" stroke-dasharray="3 9"/>
  ${testSet(410, 60, 'Dew-point hygrometer', [['DP', '−18.4 °C', '−22.1 °C'], ['ppmv', '1 040'], ['P', '6.2 bar g'], ['T', '31.5 °C']], 170, 'FLOW')}
  <g transform="translate(470 250)"><circle r="22" fill="#e2e8f0" stroke="#94a3b8"/><circle class="lb-dew" r="9" fill="#93c5fd" opacity=".0"/>${T(0, 40, 'mirror cools until dew forms', { fs: 10.5, c: '#334155' })}</g>
  <path d="M580 210 v50 h30" stroke="#94a3b8" stroke-width="3" fill="none"/>${T(612, 278, 'exhaust to', { fs: 10, c: '#334155', a: 'end' })}${T(612, 291, 'recovery bag', { fs: 10, c: '#334155', a: 'end' })}
  ${T(200, 315, 'Purge the hose, measure at stable flow, record pressure and temperature', { fs: 11.5, c: '#334155' })}`;
SCN.la = () => D + `
  ${sheds(160, 40, 220, 28, 16)}<rect x="146" y="26" width="28" height="14" fill="url(#lbSteel)"/><path d="M160 26V8" stroke="#475569" stroke-width="3"/>${T(200, 18, 'line', { fs: 11, a: 'start', c: '#334155' })}
  <rect x="140" y="220" width="40" height="14" fill="url(#lbSteel)"/><path d="M160 234V260" stroke="#475569" stroke-width="4"/>
  <rect x="134" y="256" width="52" height="30" rx="4" fill="#1f2937"/>${T(160, 276, '0 0 1 2', { fs: 11, c: '#a7f3d0' })}${T(200, 276, 'surge counter', { fs: 10.5, a: 'start', c: '#334155' })}
  <path d="M160 286V300" stroke="#475569" stroke-width="4"/>${earth(160, 300)}
  <ellipse cx="160" cy="246" rx="16" ry="7" fill="none" stroke="#b45309" stroke-width="4"/>${T(110, 250, 'clamp CT', { fs: 10.5, c: '#b45309', a: 'end', fw: 600 })}
  ${lead('M176 246 C260 250 330 210 410 170', '#b45309', true, 2)}
  <g transform="translate(410 50)"><rect width="210" height="190" rx="8" fill="#0f172a"/>${T(105, 20, 'Leakage current monitor', { fs: 11, c: '#e2e8f0', fw: 600 })}
    <clipPath id="lbLaC"><rect x="14" y="32" width="182" height="96"/></clipPath><path d="M14 80H196" stroke="#334155"/>
    <g clip-path="url(#lbLaC)"><g class="lb-scr">${(() => { let a = '', b = ''; for (let i = 0; i <= 380; i += 3) { const t = i / 60 * Math.PI * 2; a += `${i ? 'L' : 'M'}${14 + i} ${80 - 38 * Math.cos(t)}`; b += `${i ? 'L' : 'M'}${14 + i} ${80 - (6 * Math.sin(t) + 5 * Math.sin(3 * t))}`; } return `<path d="${a}" stroke="#60a5fa" stroke-width="2" fill="none"/><path d="${b}" stroke="#fb923c" stroke-width="2" fill="none"/>`; })()}</g></g>
    ${T(18, 148, 'I total  612 µA', { fs: 11.5, c: '#93c5fd', a: 'start' })}${T(18, 166, 'I resistive (3rd harm.)  48 µA', { fs: 11.5, c: '#fdba74', a: 'start' })}${T(18, 182, `limits ${LIM.la.normal} / ${LIM.la.replace} µA`, { fs: 10.5, c: '#cbd5e1', a: 'start' })}</g>
  ${T(515, 262, 'Live-line test: the clamp reads the', { fs: 11.5, c: '#334155' })}${T(515, 278, 'earth-lead current; a field probe', { fs: 11.5, c: '#334155' })}${T(515, 294, 'gives the voltage reference', { fs: 11.5, c: '#334155' })}`;
SCN.cb_crm_ = null;

// ---------------------------------------------------------------- chapters
const L7 = `${LIM.tand} %`;
const CH = {
  bushing: {
    why: ['A condenser (OIP / RIP) bushing is a stack of foil layers in oil-impregnated paper. Moisture, ageing and contamination raise the dielectric loss — tan δ rises. A punctured layer shorts part of the stack — capacitance C1 rises in steps of about 1/N of C1 for N layers.', 'Most bushing failures are violent and take the transformer with them, so a yearly reading of C1 and tan δ is cheap insurance.'],
    site: ['Permit, isolate, earth both sides; disconnect the line jumper from the bushing top.', 'Short all line terminals of the winding together (and the neutral if it is not part of the test); keep the other windings shorted and earthed.', 'Open the test-tap cover; connect the measuring (LV) lead to the tap, the HV lead to the bushing top conductor.', 'UST mode at 10 kV, 50 Hz → C1 and tan δ of the core. Optional GST-guard at low voltage (as per the maker, usually ≤ 2 kV) on the tap → C2.', 'Record oil / ambient temperature and humidity. Refit the tap cap and prove the tap is earthed before removing the permit — an open tap flashes over in service.'],
    calc: ['C = I / (2π·f·U) and tan δ = I<sub>R</sub> / I<sub>C</sub> = P / (U·I<sub>C</sub>).', 'Worked check (from a Karjat reading): 553 pF at 10 kV, 50 Hz → I = 2π × 50 × 553 × 10⁻¹² × 10 000 ≈ 1.74 mA — the set should show about this current.', 'Temperature correction to 20 °C: tan δ<sub>20</sub> = tan δ<sub>t</sub> × K(t), K from the sheet\'s table for the measured temperature.', 'Rise = tan δ<sub>20</sub>(now) − tan δ<sub>20</sub>(previous). C change % = (C − C<sub>first</sub>) / C<sub>first</sub> × 100.'],
    judge: [`Corrected tan δ ≤ ${L7} (circular Sr 1).`, `Rise of tan δ ≤ ${LIM.rise} % per year.`, `Capacitance change from the first test within ${LIM.cLo} % to +${LIM.cHi} %.`, 'Beyond any limit: follow-up measurement for the next two quarters; decide replacement on the observed rate of change and the oil DGA.'],
    pit: ['Wet or dirty porcelain adds surface leakage: clean and dry the sheds, test in dry weather, guard where possible.', 'Negative or very low tan δ usually means surface leakage or a guarding error, not a perfect bushing.', 'Induced pick-up from live adjacent bays: use the set\'s interference suppression; repeat if readings drift.', 'Readings below 5 °C or at high humidity are not reliable for trend — note them.'],
  },
  ct: {
    why: ['A live-tank CT carries its primary inside an oil-paper condenser insulation at full line voltage. As with a bushing, moisture and ageing raise tan δ and a punctured layer raises C1. CT failures are explosive and scatter porcelain across the yard.'],
    site: ['Permit, isolate, earth both sides of the CT; disconnect the primary jumpers.', 'Short P1 and P2 together. Short every secondary core and earth it at the terminal box — never leave a core open.', 'Connect the HV lead to the shorted primary and the measuring lead to the test tap in the secondary box.', 'UST at 10 kV → C1 and tan δ. GST-guard at low voltage on the tap → C2 (tap to earth) where the maker allows.', 'Refit the tap link to earth before removing the permit.'],
    calc: ['Same as a bushing: C = I / (2π·f·U), tan δ = I<sub>R</sub> / I<sub>C</sub>, corrected to 20 °C with the sheet\'s K table.', 'Worked check (from a Karjat reading): 491.7 pF at 10 kV → I ≈ 1.54 mA.'],
    judge: [`Corrected tan δ ≤ ${L7} (circular Sr 18 / 19 / 20).`, `Rise ≤ ${LIM.rise} % per year; capacitance change ${LIM.cLo} % to +${LIM.cHi} % from the first test.`, 'Industry practice adds a hard limit of 1.0 % (replace) — shown for context; this portal judges on the circular.'],
    pit: ['An unshorted secondary core makes the reading meaningless and can damage the core.', 'Oil level low in the head (sight glass) — record it; low oil raises tan δ.', 'Compare R / Y / B of the same bay: identical CTs should agree within a few per cent in C.'],
    more: 'The detailed CT field guide (cores, burden, construction, every CT test with connection and limits) is below this section.',
  },
  winding: {
    why: ['The insulation between windings and to the tank (paper, pressboard, oil) is a set of capacitors. Moisture in the paper and contamination of the oil raise tan δ; winding movement after a through-fault changes the inter-winding capacitance.'],
    site: ['Permit, isolate, earth; disconnect all line and neutral leads from the bushings; neutral earth link removed.', 'Short each winding on itself: HV + IV (auto-transformer common winding) together, LV / tertiary together.', 'HV lead on the HV short, measuring lead on the LV short.', 'Run three modes at 10 kV: UST → C(HV-LV); GSTg (LV guarded) → C(HV); GST → C(HV)+C(HV-LV). Repeat from the LV side.', 'Record top-oil temperature for the correction.'],
    calc: ['Consistency checks used on this portal: C(HV-LV) from the HV end and from the LV end must agree within about 1 %.', 'GST must equal GSTg + UST, both for C and for the capacitance-weighted tan δ — a mismatch over 2 % means a set-up error, not a winding fault.', 'Temperature correction to 20 °C with the sheet\'s K table.'],
    judge: [`Corrected tan δ ≤ ${L7}; rise ≤ ${LIM.rise} % per year; C change ${LIM.cLo} % to +${LIM.cHi} % from the first test.`, 'R / Y / B single-phase units of one bank should agree within about 3 % in capacitance.'],
    pit: ['Bushings are in the measured circuit: a bad bushing shows up in C(HV) — check the bushing results first.', 'Moisture shows most at high oil temperature; compare at similar temperatures.', 'Forgotten neutral earth link gives wrong GST readings.'],
  },
  dga: {
    why: ['Faults inside the tank break oil and paper into gases that dissolve in the oil. Which gases, and in what ratio, tell the type and energy of the fault long before a Buchholz alarm.'],
    site: ['Sample from the main-tank drain valve (and top valve where provided), after flushing at least a litre of oil.', 'Use a clean gas-tight glass syringe; no air bubble; seal, label (unit, phase, top / bottom, date, oil temperature), protect from light.', 'OLTC compartment is sampled separately and judged separately — arcing gas there is normal.', 'Send to the lab within days; the lab extracts the gas and runs gas chromatography.'],
    calc: ['TDCG = H₂ + CH₄ + C₂H₆ + C₂H₄ + C₂H₂ + CO (combustible gases).', 'Rate of rise = Δ gas / Δ days — the trend matters more than one value.', 'Duval Triangle 1 uses the relative shares of CH₄, C₂H₄ and C₂H₂ — only meaningful once gases exceed typical values (IEC 60599).'],
    judge: [`Typical-value limits used here (ppm): H₂ ${LIM.dga.H2}, CH₄ ${LIM.dga.CH4}, C₂H₆ ${LIM.dga.C2H6}, C₂H₄ ${LIM.dga.C2H4}, C₂H₂ ${LIM.dga.C2H2}, CO ${LIM.dga.CO}, CO₂ ${LIM.dga.CO2}; TDCG ${LIM.dga.TDCG}.`, 'Oil quality: BDV > 50 kV; water < 20 ppm (main tank).', 'Any acetylene in a main tank deserves a re-sample; top and bottom samples of one tank should agree.'],
    pit: ['Air in the syringe strips hydrogen and dilutes everything — discard and re-sample.', 'Oil filtration resets the gas history: the portal breaks the trend at the filtration date.', 'OLTC oil leaking into the main tank shows as C₂H₂ with a high C₂H₂ / H₂ ratio.'],
  },
  cb_crm: {
    why: ['Main-contact resistance rises with contact wear, erosion from interruptions, loose joints and contamination. At load current every extra micro-ohm becomes heat; a hot contact degrades fast.'],
    site: ['Permit; breaker CLOSED; isolators open; earths applied on both sides.', 'Lift one side\'s earth during the reading (or use a dual-ground set) so the current does not bypass the contacts through the earth loop.', 'Four-wire (Kelvin) connection: current clips outermost on the terminal pads, voltage clips inside them, as close to the interrupter as possible.', 'Inject at least 100 A DC (IEC 62271-1 asks for ≥ 50 A); read after the value settles; reverse polarity and average if the set allows.'],
    calc: ['R = V / I. Worked example (illustrative): 100 A and 4.21 mV → 42.1 µΩ.', 'Compare with the maker\'s value and with the other two poles of the same breaker.'],
    judge: [`Limits applied here: 400 kV ≤ ${LIM.crm[400]} µΩ, 220 kV ≤ ${LIM.crm[220]} µΩ per pole (circular Sr 24; IEC 62271-1 compares with 1.2 × the maker's value).`],
    pit: ['Two-wire measurement includes the lead and clip resistance — always use four wires.', 'Oxide on terminal pads gives high, unstable readings: clean the pads.', 'A low current (a few amps) does not break through contact films — use the full test current.'],
  },
  cb_timing: {
    why: ['A breaker must part its contacts within the time the protection scheme expects. A slow mechanism (dry linkages, weak springs, low coil voltage) lets a fault last longer; unequal poles stress the system.'],
    site: ['Permit; isolate and earth both sides (with dual-ground analysers one earth may stay on).', 'Connect a contact channel across each pole\'s main contacts; connect the analyser\'s command outputs to the trip coils (TC1, TC2) and the closing coil.', 'Operate: Close, Open on TC1, Open on TC2, and Close-Open (CO). Record the control voltage during each operation.', 'Restore the coil wiring and check the breaker status indication afterwards.'],
    calc: ['Open time = command to the instant the LAST pole\'s contacts part.', 'Pole spread = latest pole − earliest pole.', 'CO time = close command to opening of contacts in a close-open cycle.'],
    judge: [`Trip (open) time: 400 kV ≤ ${LIM.trip[400]} ms, 220 kV ≤ ${LIM.trip[220]} ms; close time ≤ ${LIM.close} ms (as applied on this portal, circular Sr 26).`, 'Pole spread within about 3.3 ms on opening (one-sixth of a cycle) is common practice — shown for context.'],
    pit: ['Low control voltage gives slow times: measure the coil voltage during the operation, not before.', 'Compare TC1 and TC2: one slow coil points to that coil or its latch.', 'A first operation after a long idle period is often slower — record it, it is the realistic one.'],
  },
  sf6: {
    why: ['Moisture in SF₆ condenses on insulating surfaces at low temperature and, with arc by-products, forms acids that attack the insulation and contacts. Dew point is the most direct measure of that moisture.'],
    site: ['Connect the hygrometer to the breaker\'s self-sealing coupling with a short, dry, clean hose.', 'Purge the hose until the reading stabilises; measure at a steady small flow.', 'Record compartment pressure, gas temperature and the dew point; vent to a recovery bag, not to air.'],
    calc: ['The instrument converts the dew point to moisture in ppmv and, where asked, to the dew point at atmospheric pressure.', 'RH (%) is reported for reference at the gas temperature.'],
    judge: [`Test-report reference limits used here: dew point ≤ ${LIM.sf6.dp} °C, moisture ≤ ${LIM.sf6.ppm} ppm, RH ≤ ${LIM.sf6.rh} %. The circular (Sr 31) sets the 2-year interval but no limit.`],
    pit: ['A wet or long hose makes the reading worse than the gas — purge longer.', 'Measure with the breaker at normal temperature; compare R / Y / B of one breaker.', 'Large difference between phases points to a leak path or a recent gas top-up.'],
  },
  la: {
    why: ['A gapless ZnO arrester conducts a small leakage current all the time. As the ZnO blocks age or get damp, the resistive part of that current rises — and with it the heat. Measuring it live warns before thermal runaway.'],
    site: ['Live-line test: no outage. Clamp the CT of the monitor around the arrester earth lead below the surge counter.', 'Place the field probe (voltage reference) on the ground at the set distance, or use a PT reference.', 'Read total current and the third-harmonic resistive current; note weather, humidity and system voltage.', 'Twice a year: before the monsoon (by 31 May) and after it (by 30 Nov). Insulation resistance of each stack section with a 5 kV tester when an outage is available.'],
    calc: ['Total current is about 90 % capacitive — useful only for trend.', 'The resistive component is estimated from the third harmonic (compensated for the system\'s own harmonics) → Icorr.'],
    judge: [`Icorr ≤ ${LIM.la.normal} µA normal; ${LIM.la.normal}–${LIM.la.replace} µA investigate; > ${LIM.la.replace} µA replace (circular Sr 17).`],
    pit: ['Wet, polluted porcelain adds surface current — readings after rain are high but not internal.', 'System harmonics inflate the third-harmonic value; use the compensated reading.', 'Compare R / Y / B of the same bay and the pre- / post-monsoon pair.'],
  },
};
const TABS = [['why', 'Why we test'], ['site', 'On site, step by step'], ['calc', 'Calculation'], ['judge', 'Judging the result'], ['pit', 'Field pitfalls']];

export function literature(t, name) {
  const c = CH[t]; if (!c || !SCN[t]) return '';
  const list = (k) => k === 'site' ? `<ol class="lb-ol">${c[k].map(x => `<li>${x}</li>`).join('')}</ol>` : `<ul class="lb-ul">${c[k].map(x => `<li>${x}</li>`).join('')}</ul>`;
  return `<details class="sec lit lb" data-lb><summary><span class="sec-t">${IC.standards} Literature · ${esc(name)}</span><span class="dim">how the test works, on site, calculation, limits and pitfalls · animated set-up</span><span class="caret">▾</span></summary>
    <div class="sec-b"><div class="lb-g">
      <figure class="lb-fig tv-anim"><button type="button" class="btn sm tv-pp" data-tvp aria-pressed="false">${IC.pause || ''}<span>Pause animation</span></button><svg viewBox="0 0 640 330" role="img" aria-label="${esc(name)}: site set-up with test set, leads and the equipment">${SCN[t]()}</svg><figcaption>Simplified site set-up, not to scale. Readings on the display are illustrative or from a Karjat test.</figcaption></figure>
      <div class="lb-txt"><div class="lb-tabs" role="tablist">${TABS.map(([k, l], i) => `<button type="button" role="tab" data-lbt="${k}" class="${i ? '' : 'on'}" aria-selected="${!i}">${l}</button>`).join('')}</div>
        ${TABS.map(([k], i) => `<div class="lb-p" data-lbp="${k}" ${i ? 'hidden' : ''}>${list(k)}</div>`).join('')}${c.more ? `<p class="lb-more">${esc(c.more)}</p>` : ''}</div>
    </div></div></details>`;
}
export function wireLiterature(root) {
  root.querySelectorAll('[data-lb]').forEach(sec => sec.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-lbt]'); if (!b) return; ev.preventDefault();
    sec.querySelectorAll('[data-lbt]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b); });
    sec.querySelectorAll('[data-lbp]').forEach(p => p.hidden = p.dataset.lbp !== b.dataset.lbt);
  }));
}
