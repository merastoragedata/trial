// CT capacitance and tan δ: every connection, solved live.
// Nodes P (P1-P2), C (tap) and E (earth); C1 P-C, C2 C-E, Cs P-E. The kit holds the HV node at V and the LV node and E at 0 V.
const COP = '#C8501E', GREY = '#9AA5B1', AMB = '#D97706', RED = '#D33A2C', BLUE = '#1F6FB2', INK = '#17263A', MUTE = '#5B6B7E', LINK = '#7A5A12';
const FONT = "font-family=\"'Fira Sans',Arial,sans-serif\"";
const e = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const tx = (x, y, s, size = 15, fill = INK, anchor = 'start', w = 500) => `<text x="${x}" y="${y}" ${FONT} font-size="${size}" font-weight="${w}" fill="${fill}" text-anchor="${anchor}">${e(s)}</text>`;
const cx = { add: (a, b) => [a[0] + b[0], a[1] + b[1]], mul: (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], sc: (a, k) => [a[0] * k, a[1] * k],
  div: (a, b) => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; }, abs: (a) => Math.hypot(a[0], a[1]) };
export const SITE = { V: 10000, f: 50, C1: 491.98, t1: 0.66, C2: 1000, t2: 0.5, Cs: 20, ts: 1.0 };
const TAP_MAX = 500;

export function solve(s) {
  const w = 2 * Math.PI * s.f, Y = (c, t) => [w * c * 1e-12 * t / 100, w * c * 1e-12];
  const caps = { C1: ['P', 'C', Y(s.C1, s.t1)], C2: ['C', 'E', Y(s.C2, s.t2)], Cs: ['P', 'E', Y(s.Cs, s.ts)] };
  const lvNode = s.lv === 'none' ? null : (s.hv === 'P' ? 'C' : 'P');
  const closed = s.link === 'closed';
  const r = { w, lvNode, closed, caps, short: false, split: false };
  if (closed && s.hv === 'C') { r.short = true; return r; }
  const held = { E: 0 }; held[s.hv] = s.V; if (lvNode) held[lvNode] = 0; if (closed) held.C = 0;
  const V = { E: [0, 0], P: null, C: null };
  ['P', 'C'].forEach((n) => { if (n in held) V[n] = [held[n], 0]; });
  const fl = ['P', 'C'].find((n) => !(n in held));
  if (fl) { let num = [0, 0], den = [0, 0];
    Object.values(caps).forEach(([a, b, y]) => { if (a === fl || b === fl) { const o = a === fl ? b : a; if (V[o]) { num = cx.add(num, cx.mul(y, V[o])); den = cx.add(den, y); } } });
    V[fl] = cx.div(num, den); }
  r.V = V; r.fl = fl;
  const I = {}; Object.entries(caps).forEach(([k, [a, b, y]]) => { I[k] = cx.mul(y, [V[a][0] - V[b][0], V[a][1] - V[b][1]]); });
  r.I = I; // positive from first node to second
  const into = (n) => Object.entries(caps).reduce((acc, [k, [a, b]]) => b === n ? cx.add(acc, I[k]) : a === n ? cx.add(acc, cx.sc(I[k], -1)) : acc, [0, 0]);
  const iC = into('C'), iE = into('E'), iP = into('P');
  r.split = closed && lvNode === 'C';
  r.Ilv = lvNode === 'C' ? (r.split ? [0, 0] : iC) : lvNode === 'P' ? iP : [0, 0];
  r.Ig = cx.add(iE, closed && lvNode !== 'C' ? iC : [0, 0]);
  r.Ilink = closed ? iC : [0, 0];
  if (r.split) r.Itot = cx.add(iC, iE);
  r.Isrc = cx.sc(into(s.hv), -1);
  let m;
  if (r.split) m = s.mode === 'GST' ? r.Itot : null;
  else m = s.mode === 'UST' ? r.Ilv : s.mode === 'GSTg' ? r.Ig : cx.add(r.Ilv, r.Ig);
  r.Im = m;
  if (m) { r.Cact = m[1] / (w * s.V) * 1e12; r.tan = m[1] > 1e-15 ? m[0] / m[1] * 100 : 0; r.Wl = s.V * m[0]; r.Imag = cx.abs(m); }
  // where each capacitor's current ends: lv lead or ground terminal
  r.dest = {}; Object.entries(caps).forEach(([k, [a, b]]) => {
    const ends = [a, b]; r.dest[k] = lvNode && ends.includes(lvNode) && !r.split ? 'lv' : r.split && ends.includes('C') ? 'split' : 'g'; });
  return r;
}

const CANDS = (s) => { const ser = (a, b) => a * b / (a + b); return [['C1', s.C1], ['C2', s.C2], ['Cs', s.Cs], ['C1 + Cs', s.C1 + s.Cs], ['C1 + C2', s.C1 + s.C2], ['C2 + Cs', s.C2 + s.Cs],
  ['C1 + C2 + Cs', s.C1 + s.C2 + s.Cs], ['C1 and C2 in series, plus Cs', ser(s.C1, s.C2) + s.Cs], ['C2 + (C1 and Cs in series)', s.C2 + ser(s.C1, s.Cs)], ['C1 and C2 in series', ser(s.C1, s.C2)]]; };
export function actName(s, c) { if (!(c > 0.01)) return '0'; let best = null; CANDS(s).forEach(([n, v]) => { const d = Math.abs(v - c) / v; if (!best || d < best[1]) best = [n, d]; }); return best && best[1] < 0.003 ? best[0] : '–'; }
export const code = (s) => s.lv === 'none' ? null : (s.hv === 'P' ? 'A' : 'B') + ((s.link === 'closed' ? 3 : 0) + { UST: 1, GST: 2, GSTg: 3 }[s.mode]);
const VERDICT = { A1: ['main', 'Main test for C1'], A2: ['check', 'Cross-check of C1: includes stray Cs'], A3: ['check', 'Stray and surface check'], A4: ['bad', 'Not valid: open the link and repeat'],
  A5: ['check', 'Usable with the link closed: C1 + Cs'], A6: ['bad', 'Not valid: open the link and repeat'], B1: ['check', 'Low-voltage check of C1'], B2: ['check', 'Cross-check: C1 + C2'],
  B3: ['main', 'Main test for C2'], B4: ['stop', 'HV shorted to earth: do not energise'], B5: ['stop', 'HV shorted to earth: do not energise'], B6: ['stop', 'HV shorted to earth: do not energise'] };
export function verdict(s, r) {
  const c = code(s); if (c) return VERDICT[c];
  if (r.short) return VERDICT.B4;
  if (s.mode === 'UST') return ['bad', 'No LV lead: UST has nothing to read'];
  return ['check', s.hv === 'P' && s.link === 'open' ? 'Tap floating: avoid' : 'LV lead not connected'];
}
const fmtI = (a) => a >= 1e-3 ? `${(a * 1e3).toFixed(3)} mA` : `${(a * 1e6).toFixed(1)} µA`;
const fmtV = (v) => v >= 1000 ? `${(v / 1000).toFixed(2)} kV` : `${v.toFixed(0)} V`;
const fmtW = (w) => w >= 1 ? `${w.toFixed(2)} W` : `${(w * 1e3).toFixed(2)} mW`;
const fC = (c) => `${c.toFixed(2)} pF`;

// ---------------------------------------------------------------- diagram
const X = 640, YP = 62, Y1 = 205, YC = 300, Y2 = 395, YE = 492, XR = 920, XS = 1060, YS = 150, T1 = 210, T2 = 300, T3 = 420, K0 = 30, K1 = 400, BUS = 62;
export function diagram(s, r) {
  const o = [`<rect x="0" y="0" width="1120" height="600" rx="14" fill="#F8FAFC"/>`];
  const wire = (d, c = INK, w = 3) => `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linejoin="round"/>`;
  const flow = (d, c, w = 4) => `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="10 12" class="cgs-flow"/>`;
  const meas = (dst) => r.short ? RED : dst === 'split' ? (s.mode === 'GST' ? COP : AMB) : (s.mode === 'GST' || (s.mode === 'UST' && dst === 'lv') || (s.mode === 'GSTg' && dst === 'g')) ? COP : GREY;
  const on = (k) => !r.short && r.I && cx.abs(r.I[k]) > 1e-9;
  const cap = (x, y, n, val, hot, small) => { const wd = small ? 96 : 124, ht = small ? 70 : 92;
    return `<g${hot ? ' class="cgs-hot"' : ''}><rect x="${x - wd / 2}" y="${y - ht / 2}" width="${wd}" height="${ht}" rx="12" fill="${hot ? '#FFF4EC' : '#FFFFFF'}" stroke="${hot ? '#E8A47E' : '#D5DCE4'}" stroke-width="1.5"/><path d="M${x - wd * 0.29} ${y - 9}H${x + wd * 0.29}M${x - wd * 0.29} ${y + 9}H${x + wd * 0.29}" stroke="${INK}" stroke-width="6" stroke-linecap="round"/></g>`; };
  const hot = (k) => on(k) && meas(r.dest[k]) === COP;
  // CT body
  o.push(wire(`M${X} ${YP + 22}V${Y1 - 9}M${X} ${Y1 + 9}V${Y2 - 9}M${X} ${Y2 + 9}V${YE}`, INK, 3.5));
  o.push(wire(`M${X + 110} ${YP}H${XS}V${YS - 9}M${XS} ${YS + 9}V${YE}H${XR}`, MUTE, 2.5));
  o.push(`<rect x="${X - 110}" y="${YP - 22}" width="220" height="44" rx="8" fill="${COP}"/>` + tx(X, YP + 7, 'P1 – P2  primary', 18, '#FFFFFF', 'middle', 700));
  o.push(cap(X, Y1, 'C1', '', hot('C1')) + tx(X + 80, Y1 - 4, 'C1', 24, INK, 'start', 700) + tx(X + 80, Y1 + 20, `main insulation, ${s.C1} pF`, 14.5, MUTE));
  o.push(cap(X, Y2, 'C2', '', hot('C2')) + tx(X + 80, Y2 - 4, 'C2', 24, INK, 'start', 700) + tx(X + 80, Y2 + 20, `tap insulation, ${s.C2} pF`, 14.5, MUTE));
  o.push(cap(XS, YS, 'Cs', '', hot('Cs'), true) + tx(XS - 62, YS - 4, 'Cs', 22, INK, 'end', 700) + tx(XS - 62, YS + 18, `stray to earth, ${s.Cs} pF`, 13.5, MUTE, 'end'));
  o.push(`<circle cx="${X}" cy="${YE}" r="9" fill="${INK}"/><path d="M${X} ${YE}V${YE + 22}M${X - 22} ${YE + 22}h44M${X - 14} ${YE + 30}h28M${X - 6} ${YE + 38}h12" stroke="${INK}" stroke-width="2.5"/>`);
  o.push(tx(X + 30, YE + 26, 'E, tank base, earth', 15, INK, 'start', 700) + tx(X + 30, YE + 45, 'all secondaries shorted to E', 13.5, '#1F6B44', 'start', 600));
  const SY1 = Y2 - 30, SY2 = Y2 + 30, closed = s.link === 'closed', lc = r.short ? RED : LINK;
  o.push(wire(`M${X + 10} ${YC}H${XR}V${SY1}M${XR} ${SY2}V${YE}H${X + 9}`, lc) + `<circle cx="${XR}" cy="${SY1}" r="5" fill="${lc}"/><circle cx="${XR}" cy="${SY2}" r="5" fill="${lc}"/>`);
  o.push((closed ? `<path d="M${XR} ${SY1}V${SY2}" stroke="${lc}" stroke-width="5" stroke-linecap="round"/>` : `<path d="M${XR} ${SY1}L${XR + 30} ${SY2 - 8}" stroke="${lc}" stroke-width="5" stroke-linecap="round"/>`) + tx(XR - 14, SY2 + 30, `link C-E ${closed ? 'closed' : 'open'}`, 14.5, lc, 'end', 700));
  // kit
  const tHV = s.hv === 'P' ? T1 : T2, lvNode = r.lvNode, tLV = s.hv === 'P' ? T2 : T1;
  o.push(`<rect x="${K0}" y="120" width="${K1 - K0}" height="370" rx="14" fill="#EEF2F6" stroke="#26323F" stroke-width="2.5"/><rect x="${K0}" y="120" width="${K1 - K0}" height="56" rx="14" fill="#26323F"/><rect x="${K0}" y="160" width="${K1 - K0}" height="16" fill="#26323F"/>`);
  o.push(tx((K0 + K1) / 2, 144, `C & tan δ kit, ${s.mode === 'GSTg' ? 'GST with guard' : s.mode === 'GST' ? 'GST (LV earthed)' : 'UST'}`, 17, '#FFFFFF', 'middle', 700) + tx((K0 + K1) / 2, 166, s.mode === 'UST' ? 'reads the LV lead only' : s.mode === 'GSTg' ? 'reads the ground lead only' : 'reads LV + ground together', 13.5, '#9FE2C3', 'middle'));
  const sy = tHV + 58;
  const mY = [tLV, T3];
  o.push(wire(`M${BUS} ${Math.min(...mY, sy)}V${Math.max(...mY, sy)}`, MUTE, 2.5) + wire(`M150 ${sy - 24}V${tHV}H${K1}`, RED) + wire(`M126 ${sy}H${BUS}`, MUTE, 2.5));
  o.push(`<circle cx="150" cy="${sy}" r="24" fill="#FFFFFF" stroke="${RED}" stroke-width="2.5"/><path d="M136 ${sy}q7 -12 14 0t14 0" stroke="${RED}" stroke-width="2.5" fill="none"/>` + tx(184, sy + 5, fmtV(s.V), 14, RED, 'start', 700));
  const term = (y, n) => `<circle cx="${K1}" cy="${y}" r="6" fill="#FFFFFF" stroke="#26323F" stroke-width="2.5"/>` + tx(K1 - 12, y - 10, n, 13.5, '#26323F', 'end', 700);
  const meter = (y, n, role, rd) => { const dim = role === 'g'; let g = wire(`M${K1 - 6} ${y}H309M271 ${y}H${BUS}`, dim ? GREY : MUTE, 2.5);
    g += `<g opacity="${dim ? 0.35 : 1}"><circle cx="290" cy="${y}" r="19" fill="#FFFFFF" stroke="${INK}" stroke-width="2.5"/>${tx(287, y + 7, 'A', 19, INK, 'middle', 700)}${tx(298, y + 11, n, 10.5, INK, 'middle', 700)}</g>`;
    if (dim) g += wire(`M${K1 - 40} ${y}V${y + 30}H${BUS + 30}V${y}`, BLUE, 3) + tx(215, y + 46, 'guard: bypasses the meter', 13, BLUE, 'middle', 700);
    else g += tx(215, y + 38, rd, 13.5, role === 'bad' ? AMB : role === 'short' ? RED : '#1F6B44', 'middle', 700);
    return g; };
  o.push(term(tHV, 'HV'));
  const roleLV = r.short ? 'short' : r.split && s.mode !== 'GST' ? 'bad' : s.mode === 'GSTg' ? 'g' : 'm', roleG = r.short ? 'short' : r.split && s.mode !== 'GST' ? 'bad' : s.mode === 'UST' ? 'g' : 'm';
  const rdLV = r.short ? 'shorted' : r.split ? (s.mode === 'GST' ? 'measured, joined with ground' : 'bypassed by the link') : `reads ${fmtI(cx.abs(r.Ilv))}`;
  const rdG = r.short ? 'shorted' : r.split ? (s.mode === 'GST' ? 'measured, joined with LV' : 'bypassed by the link') : `reads ${fmtI(cx.abs(r.Ig))}`;
  if (lvNode) o.push(term(tLV, 'LV') + meter(tLV, '1', roleLV, rdLV)); else o.push(term(tLV, 'LV') + tx(K1 - 12, tLV + 20, 'not connected', 12.5, '#8A96A3', 'end') + wire(`M${K1 - 6} ${tLV}H309M271 ${tLV}H${BUS}`, '#C9D1DA', 2) + `<g opacity=".3"><circle cx="290" cy="${tLV}" r="19" fill="#fff" stroke="${INK}" stroke-width="2.5"/>${tx(287, tLV + 7, 'A', 19, INK, 'middle', 700)}${tx(298, tLV + 11, '1', 10.5, INK, 'middle', 700)}</g>`);
  o.push(term(T3, 'Ground') + meter(T3, '2', roleG, rdG));
  // leads
  const L = { P: `M${K1} ${T1}H450V${YP}H${X - 110}`, C: `M${K1} ${T2}H${X - 10}` }, LG = `M${K1} ${T3}H440V${YE + 52}H${X}V${YE + 38}`;
  o.push(wire(L[s.hv], RED) + (lvNode ? wire(L[lvNode], BLUE) : '') + wire(LG));
  // current paths
  const P = { C1: `M${X} ${YP + 22}V${Y1 - 12}M${X} ${Y1 + 12}V${YC - 12}`, C2: `M${X} ${YC + 12}V${Y2 - 12}M${X} ${Y2 + 12}V${YE - 12}`, Cs: `M${X + 110} ${YP}H${XS}V${YS - 12}M${XS} ${YS + 12}V${YE}H${X + 12}` };
  if (r.short) { o.push(flow(`${L.C}M${X + 12} ${YC}H${XR}V${YE}H${X}V${YE + 52}H440V${T3}H${K1}`, RED, 5));
    o.push(`<g class="cgs-alarm">${tx(X + 96, YC - 12, 'HV lead earthed through the link', 17, RED, 'start', 700)}</g>`); }
  else {
    ['C1', 'C2', 'Cs'].forEach((k) => { if (on(k)) o.push(flow(P[k], meas(r.dest[k]))); });
    if (closed && cx.abs(r.Ilink) > 1e-9) o.push(flow(`M${X + 12} ${YC}H${XR}V${YE}H${X + 12}`, meas(r.split ? 'split' : 'g')));
    if (lvNode && cx.abs(r.Ilv) > 1e-9) o.push(flow(L[lvNode], meas('lv')));
    if (cx.abs(r.Ig) > 1e-9 || r.split) o.push(flow(`M${X} ${YE + 38}V${YE + 52}H440V${T3}H${K1}`, meas(r.split ? 'split' : 'g')));
    if (r.fl === 'C') o.push(`<g class="cgs-alarm"><circle cx="${X}" cy="${YC}" r="24" fill="none" stroke="${RED}" stroke-width="3"/>${tx(X + 96, YC - 12, `tap floats at ${fmtV(cx.abs(r.V.C))}`, 17, RED, 'start', 700)}</g>`);
  }
  o.push(`<circle cx="${X}" cy="${YC}" r="10" fill="${BLUE}" stroke="#fff" stroke-width="2.5"/>` + tx(X + 32, YC - 12, r.fl === 'C' || r.short ? '' : 'Tap C', 17, BLUE, 'start', 700) + tx(X + 32, YC + 24, 'test tap', 13.5, BLUE));
  // legend
  o.push(`<g transform="translate(40 582)">${[[COP, 'through the ammeter'], [GREY, 'not measured'], [AMB, 'undefined split'], [RED, 'short or danger']].map(([c, n], i) => `<path d="M${i * 200} 0h34" stroke="${c}" stroke-width="4" stroke-dasharray="10 6"/>${tx(i * 200 + 42, 5, n, 13.5, MUTE)}`).join('')}</g>`);
  return `<svg class="cgx cgs cgsim-svg" viewBox="0 0 1120 600" role="img" aria-label="Test connection diagram" ${FONT}>${o.join('')}</svg>`;
}

// ---------------------------------------------------------------- analysis panel
function analysis(s, r) {
  const [kind, msg] = verdict(s, r), c = code(s);
  const head = `<div class="sim-v ${kind}"><b>${c ? `Case ${c}` : 'Custom'}</b><span>${e(msg)}</span></div>`;
  if (r.short) return head + `<p class="sim-p">With HV on tap C and the link closed, the HV lead is connected straight to earth. Voltage across C1 and C2 is about 0, and the current is limited only by the kit and the leads, so C = I / (2πf × V) means nothing. The kit should trip on overcurrent. <b>Open the link before energising.</b></p>`;
  const wv = r.w.toFixed(2), lines = [];
  const pth = { lv: 'returns by the LV lead (A1)', g: 'returns through earth and the ground lead (A2)', split: 'returns through the closed link, shared with the LV lead in an undefined way' };
  const mOf = (d) => d === 'split' ? (s.mode === 'GST' ? 'measured' : 'not valid') : (s.mode === 'GST' || (s.mode === 'UST' && d === 'lv') || (s.mode === 'GSTg' && d === 'g')) ? 'measured' : 'guarded, not measured';
  ['C1', 'C2', 'Cs'].forEach((k) => { const a = cx.abs(r.I[k]); lines.push(`<tr><td>${k}</td><td class="n">${a > 1e-9 ? fmtI(a) : '0'}</td><td>${a > 1e-9 ? pth[r.dest[k]] : 'no voltage across it'}</td><td>${a > 1e-9 ? mOf(r.dest[k]) : '–'}</td></tr>`); });
  let out = head + `<table class="sim-t"><thead><tr><th>Element</th><th>Current</th><th>Path</th><th>Ammeter</th></tr></thead><tbody>${lines.join('')}</tbody></table>`;
  if (!r.Im) return out + `<p class="sim-p"><b>Reading not valid.</b> The closed link joins the tap, which carries the LV lead, to earth. The ${s.mode === 'UST' ? 'LV' : 'ground'} ammeter is bypassed and the current divides by lead and link resistance. Total drawn from the kit is still ${fmtI(cx.abs(r.Isrc))}, but C cannot be calculated from the reading. Open the link and repeat.</p>`;
  const nm = actName(s, r.Cact);
  const parts = nm === 'C1 + Cs' ? [['C1', s.C1, s.t1], ['Cs', s.Cs, s.ts]] : nm === 'C1 + C2' ? [['C1', s.C1, s.t1], ['C2', s.C2, s.t2]] : nm === 'C2 + Cs' ? [['C2', s.C2, s.t2], ['Cs', s.Cs, s.ts]] : nm === 'C1 + C2 + Cs' ? [['C1', s.C1, s.t1], ['C2', s.C2, s.t2], ['Cs', s.Cs, s.ts]] : null;
  const eqs = [`ω = 2π × ${s.f} = ${wv} rad/s`, `Acting C = ${nm}${parts ? ` = ${parts.map((p) => p[1]).join(' + ')}` : ''} = ${fC(r.Cact)}`,
    `I = ω × C × V = ${wv} × ${r.Cact.toFixed(2)}×10⁻¹² × ${s.V} = ${fmtI(r.Imag)}`, `Back-check: C = I / (ω × V) = ${fC(r.Cact)}`];
  if (parts) eqs.push(`tan δ = (${parts.map((p) => `${p[1]} × ${p[2]}`).join(' + ')}) / ${parts.reduce((a, p) => a + p[1], 0).toFixed(2)} = ${r.tan.toFixed(3)} %`);
  else eqs.push(`tan δ = ${r.tan.toFixed(3)} %`);
  eqs.push(`Loss: W = V × I × tan δ = ${fmtW(r.Wl)}`);
  out += `<div class="sim-kv"><div><b>Acting C</b><span>${fC(r.Cact)}</span><em>${e(nm)}</em></div><div><b>tan δ</b><span>${r.tan.toFixed(3)} %</span><em>at ${fmtV(s.V)}</em></div><div><b>Meter current</b><span>${fmtI(r.Imag)}</span><em>${s.mode === 'GST' ? 'A1 + A2' : s.mode === 'UST' ? 'A1' : 'A2'}</em></div><div><b>Loss</b><span>${fmtW(r.Wl)}</span><em>V × I × tan δ</em></div></div>`;
  out += `<div class="cg-calc sim-calc">${eqs.map((x) => `<div>${e(x)}</div>`).join('')}</div>`;
  const notes = [];
  if (r.fl === 'C') notes.push(`<b>Tap floating.</b> With no LV lead on it and the link open, the tap sits at V × C1 / (C1 + C2) = ${fmtV(cx.abs(r.V.C))}. Never leave the tap floating with HV applied.`);
  if (r.fl === 'P') notes.push(`P1-P2 is not connected to the kit; it floats at ${fmtV(cx.abs(r.V.P))}. C1 and Cs act in series from the tap.`);
  if (s.hv === 'C' && s.V > TAP_MAX) notes.push(`<b>Tap voltage ${fmtV(s.V)} is above ${TAP_MAX} V.</b> Never apply more than 500 V to tap C on this CT.`);
  if (s.mode === 'GST' && s.lv !== 'none' && !r.split) notes.push('GST measures A1 + A2: the capacitances on both return paths add, as parallel branches.');
  if (r.split && s.mode === 'GST') notes.push('The LV lead is optional here: the tap is earthed by the link and both returns pass the meters, so the reading equals case A2.');
  return out + notes.map((n) => `<p class="sim-p">${n}</p>`).join('');
}

function cases(s) {
  const rows = []; ['P', 'C'].forEach((hv) => ['open', 'closed'].forEach((link) => ['UST', 'GST', 'GSTg'].forEach((mode) => {
    const q = { ...s, hv, lv: 'other', link, mode, V: hv === 'P' ? (s.hv === 'P' ? s.V : SITE.V) : Math.min(s.hv === 'C' ? s.V : TAP_MAX, TAP_MAX) }, r = solve(q), c = code(q), [k, m] = verdict(q, r);
    rows.push(`<tr data-case="${hv}|${link}|${mode}" class="sk-${k}${q.hv === s.hv && q.link === s.link && q.mode === s.mode && s.lv === 'other' ? ' sk-on' : ''}"><td><b>${c}</b></td><td>${hv === 'P' ? 'P1-P2' : 'Tap C'}</td><td>${hv === 'P' ? 'Tap C' : 'P1-P2'}</td><td>${link === 'open' ? 'Open' : 'Closed'}</td><td>${mode === 'GSTg' ? 'GST guard' : mode}</td><td>${r.Im ? e(actName(q, r.Cact)) : '–'}</td><td class="n">${r.Im ? fC(r.Cact) : '–'}</td><td class="n">${r.Im ? r.tan.toFixed(3) + ' %' : '–'}</td><td>${e(m)}</td></tr>`); })));
  return `<table class="sim-t sim-cases"><thead><tr><th>Case</th><th>HV on</th><th>LV on</th><th>Link</th><th>Mode</th><th>Acting C</th><th>C</th><th>tan δ</th><th>Verdict</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
}

function checks(s) {
  const g = (hv, link, mode) => { const q = { ...s, hv, lv: 'other', link, mode, V: hv === 'P' ? SITE.V : TAP_MAX }, r = solve(q); return r.Im ? r.Cact : NaN; };
  const A1 = g('P', 'open', 'UST'), A2 = g('P', 'open', 'GST'), A3 = g('P', 'open', 'GSTg'), A5 = g('P', 'closed', 'GST'), B1 = g('C', 'open', 'UST'), B2 = g('C', 'open', 'GST'), B3 = g('C', 'open', 'GSTg');
  const r2 = (x) => x.toFixed(2);
  return `<table class="sim-t"><thead><tr><th>Check</th><th>With these values</th></tr></thead><tbody><tr><td>A2 = A1 + A3</td><td class="n">${r2(A2)} = ${r2(A1)} + ${r2(A3)} pF</td></tr><tr><td>B2 = B1 + B3</td><td class="n">${r2(B2)} = ${r2(B1)} + ${r2(B3)} pF</td></tr><tr><td>B1 = A1</td><td class="n">${r2(B1)} = ${r2(A1)} pF</td></tr><tr><td>A5 = A2</td><td class="n">${r2(A5)} = ${r2(A2)} pF</td></tr></tbody></table><p class="sim-p">Add or subtract capacitance, current at the same voltage, or watts. Never add or subtract tan δ values. If a check fails, look for a wrong or loose lead, a link left closed, poor earthing or surface leakage.</p>`;
}

const chip = (k, v, lbl, s) => `<button type="button" data-sk="${k}" data-sv="${v}" aria-pressed="${s[k] === v}">${lbl}</button>`;
const num = (k, lbl, s, unit, step) => `<label><span>${lbl}</span><input type="number" inputmode="decimal" data-sn="${k}" value="${s[k]}" step="${step}" min="0"><em>${unit}</em></label>`;
export function simHTML() { return '<div class="cgsim" data-cgsim></div>'; }
function render(el, s) {
  const r = solve(s);
  el.innerHTML = `<div class="sim-ctl"><div class="sim-g"><b>HV lead on</b><div class="sim-chips">${chip('hv', 'P', 'P1-P2', s)}${chip('hv', 'C', 'Tap C', s)}</div></div>
    <div class="sim-g"><b>LV lead on</b><div class="sim-chips">${chip('lv', 'other', s.hv === 'P' ? 'Tap C' : 'P1-P2', s)}${chip('lv', 'none', 'Not connected', s)}</div></div>
    <div class="sim-g"><b>Link C-E</b><div class="sim-chips">${chip('link', 'open', 'Open', s)}${chip('link', 'closed', 'Closed', s)}</div></div>
    <div class="sim-g"><b>Kit mode</b><div class="sim-chips">${chip('mode', 'UST', 'UST', s)}${chip('mode', 'GST', 'GST', s)}${chip('mode', 'GSTg', 'GST guard', s)}</div></div></div>
    <details class="sim-vals"><summary>Values used: V ${fmtV(s.V)}, C1 ${s.C1} pF, C2 ${s.C2} pF, Cs ${s.Cs} pF. Change</summary><div class="sim-nums">${num('V', 'Test voltage', s, 'V', 100)}${num('f', 'Frequency', s, 'Hz', 0.01)}${num('C1', 'C1', s, 'pF', 0.01)}${num('t1', 'tan δ C1', s, '%', 0.01)}${num('C2', 'C2', s, 'pF', 1)}${num('t2', 'tan δ C2', s, '%', 0.01)}${num('Cs', 'Cs', s, 'pF', 1)}${num('ts', 'tan δ Cs', s, '%', 0.01)}<button type="button" data-sreset>Site values</button></div></details>
    <div class="sim-main"><figure class="cg-fig conn real sim-fig">${diagram(s, r)}</figure><div class="sim-an">${analysis(s, r)}</div></div>
    <h5 class="sim-h">All twelve connections with these values</h5>${cases(s)}<h5 class="sim-h">Cross-checks</h5>${checks(s)}`;
}
export function wireSim(root) {
  root.querySelectorAll('[data-cgsim]').forEach((el) => {
    if (el.dataset.on) return; el.dataset.on = '1';
    const s = { ...SITE, hv: 'P', lv: 'other', link: 'open', mode: 'UST' };
    render(el, s);
    el.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-sk]'), row = ev.target.closest('[data-case]'), rs = ev.target.closest('[data-sreset]');
      if (b) { const k = b.dataset.sk, v = b.dataset.sv; if (k === 'hv' && v !== s.hv) s.V = v === 'P' ? SITE.V : TAP_MAX; s[k] = v; }
      else if (row) { const [hv, link, mode] = row.dataset.case.split('|'); if (hv !== s.hv) s.V = hv === 'P' ? SITE.V : TAP_MAX; Object.assign(s, { hv, link, mode, lv: 'other' }); el.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
      else if (rs) Object.assign(s, SITE, { V: s.hv === 'P' ? SITE.V : TAP_MAX });
      else return;
      const open = el.querySelector('.sim-vals')?.open; render(el, s); if (open) el.querySelector('.sim-vals').open = true;
    });
    el.addEventListener('change', (ev) => { const i = ev.target.closest('[data-sn]'); if (!i) return; const v = parseFloat(i.value); if (!(v >= 0)) return; s[i.dataset.sn] = v; render(el, s); el.querySelector('.sim-vals').open = true; });
  });
}

/* ---- parameter calculator: everything from C and tan δ, and back */
const PI2 = 2 * Math.PI;
const PFX = [[1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']];
function eng(v, u, d = 5) {
  if (!isFinite(v)) return '–';
  if (v === 0) return `0 ${u}`;
  const a = Math.abs(v); const [m, p] = PFX.find(([m]) => a >= m * 0.9995) || PFX[PFX.length - 1];
  return `${(v / m).toPrecision(d)} ${p}${u}`;
}
const PCT = [
  { id: 'fwd', label: 'From C and tan δ', inp: [['C', 'C', 'pF', 491.98], ['t', 'tan δ', '%', 0.66]] },
  { id: 'iw', label: 'From I and W', inp: [['I', 'Total current I', 'mA', 1.54563], ['W', 'Loss W', 'mW', 102.01]] },
  { id: 'pf', label: 'From I and power factor', inp: [['I', 'Total current I', 'mA', 1.54563], ['pf', 'Power factor cos φ', '%', 0.65999]] },
  { id: 'ir', label: 'From I_C and I_R', inp: [['Ic', 'Capacitive current I_C', 'mA', 1.54563], ['Ir', 'Loss current I_R', 'µA', 10.201]] },
  { id: 'zp', label: 'From Z and phase angle', inp: [['Z', 'Impedance Z', 'MΩ', 6.46984], ['ph', 'Phase angle φ', '°', 89.62185]] },
  { id: 'qw', label: 'From Q and W', inp: [['Q', 'Reactive power Q', 'VAr', 15.456], ['W', 'Loss W', 'mW', 102.01]] },
  { id: 'rs', label: 'From series R_s and C_s', inp: [['Cs', 'Series C_s', 'pF', 492.0014], ['Rs', 'Series R_s', 'kΩ', 42.700]] },
];
const SC = { pF: 1e-12, '%': 0.01, mA: 1e-3, mW: 1e-3, 'µA': 1e-6, 'MΩ': 1e6, 'kΩ': 1e3, VAr: 1, '°': Math.PI / 180 };
function pcSolve(id, x, V, f) {
  const w = PI2 * f; const L = [];
  let C, t;
  const s = (k) => x[k];
  if (id === 'fwd') { C = s('C'); t = s('t'); }
  else if (id === 'iw') { const Ir = s('W') / V, Ic = Math.sqrt(Math.max(s('I') ** 2 - Ir ** 2, 0)); C = Ic / (w * V); t = Ir / Ic;
    L.push(`I_{R} = W / V = ${eng(s('W'), 'W')} / ${eng(V, 'V')} = ${eng(Ir, 'A')}`, `I_{C} = √(I² − I_{R}²) = ${eng(Ic, 'A')}`); }
  else if (id === 'pf') { const Ir = s('I') * s('pf'), Ic = s('I') * Math.sqrt(1 - s('pf') ** 2); C = Ic / (w * V); t = Ir / Ic;
    L.push(`I_{R} = I × cos φ = ${eng(Ir, 'A')}`, `I_{C} = I × sin φ = I × √(1 − cos² φ) = ${eng(Ic, 'A')}`); }
  else if (id === 'ir') { C = s('Ic') / (w * V); t = s('Ir') / s('Ic'); }
  else if (id === 'zp') { C = Math.sin(s('ph')) / (w * s('Z')); t = 1 / Math.tan(s('ph'));
    L.push(`C = sin φ / (ω × Z): V cancels, Z and φ alone fix C`, `tan δ = cot φ = 1 / tan φ, since δ = 90° − φ`); }
  else if (id === 'qw') { C = s('Q') / (w * V * V); t = s('W') / s('Q'); L.push(`Q = V² ω C, so C = Q / (ω V²)`, `tan δ = W / Q`); }
  else if (id === 'rs') { t = w * s('Rs') * s('Cs'); C = s('Cs') / (1 + t * t); L.push(`tan δ = ω R_{s} C_{s} = ${(t * 100).toFixed(4)} %`, `C_{p} = C_{s} / (1 + tan² δ)`); }
  const Ic = w * C * V, Ir = Ic * t, I = Math.hypot(Ic, Ir), d = Math.atan(t), ph = Math.PI / 2 - d;
  const r = { w, C, t, Ic, Ir, I, W: V * Ir, Q: V * Ic, S: V * I, pf: Math.cos(ph), ph, d, Xc: 1 / (w * C), Z: V / I, Rp: 1 / (w * C * t), Rs: t / (w * C * (1 + t * t)), Cs: C * (1 + t * t), L };
  return r;
}
function pcRows(r, V, f) {
  const D = (x) => (x * 180 / Math.PI);
  return [
    ['Angular frequency', 'ω', '2πf', `${r.w.toFixed(2)} rad/s`],
    ['Capacitance', 'C', id0 => 'given or solved', eng(r.C, 'F')],
    ['Dissipation factor', 'tan δ', 'I_{R} / I_{C}', `${(r.t * 100).toFixed(4)} %`],
    ['Capacitive reactance', 'X_{C}', '1 / (ωC)', eng(r.Xc, 'Ω')],
    ['Capacitive current', 'I_{C}', 'V / X_{C} = ωCV', eng(r.Ic, 'A')],
    ['Loss (resistive) current', 'I_{R}', 'I_{C} × tan δ', eng(r.Ir, 'A')],
    ['Total current', 'I', '√(I_{C}² + I_{R}²)', eng(r.I, 'A')],
    ['Impedance', 'Z', 'V / I', eng(r.Z, 'Ω')],
    ['Loss angle', 'δ', 'arctan(tan δ)', `${D(r.d).toFixed(4)}°`],
    ['Phase angle', 'φ', '90° − δ', `${D(r.ph).toFixed(4)}°`],
    ['Power factor', 'cos φ', 'sin δ = tan δ / √(1 + tan² δ)', `${(r.pf * 100).toFixed(4)} %`],
    ['Dielectric loss', 'W', 'V × I_{R} = V² ωC tan δ', eng(r.W, 'W')],
    ['Reactive power', 'Q', 'V × I_{C} = V² ωC', eng(r.Q, 'VAr')],
    ['Apparent power', 'S', 'V × I', eng(r.S, 'VA')],
    ['Equivalent parallel R', 'R_{p}', '1 / (ωC tan δ)', eng(r.Rp, 'Ω')],
    ['Equivalent series R', 'R_{s}', 'tan δ / (ωC(1 + tan² δ))', eng(r.Rs, 'Ω')],
    ['Equivalent series C', 'C_{s}', 'C (1 + tan² δ)', eng(r.Cs, 'F')],
  ];
}
const sub = (x) => String(x).replace(/_\{([^}]*)\}/g, '<sub>$1</sub>');
function pcRender(el) {
  const st = el._pc; const T = PCT.find((q) => q.id === st.tab);
  const x = {}; T.inp.forEach(([k, , u]) => { x[k] = st.v[st.tab][k] * SC[u]; });
  const r = pcSolve(st.tab, x, st.V, st.f);
  const ok = isFinite(r.C) && r.C > 0 && isFinite(r.t) && r.t >= 0;
  const lines = [`ω = 2π × ${st.f} = ${r.w.toFixed(2)} rad/s`, ...r.L];
  if (st.tab !== 'fwd') lines.push(`C = ${eng(r.C, 'F')},  tan δ = ${(r.t * 100).toFixed(4)} %`);
  else lines.push(`I_{C} = ωCV = ${r.w.toFixed(2)} × ${eng(r.C, 'F')} × ${eng(st.V, 'V')} = ${eng(r.Ic, 'A')}`, `W = V × I_{C} × tan δ = ${eng(r.W, 'W')}`);
  el.querySelector('.pc-body').innerHTML = `
   <div class="pc-in">${T.inp.map(([k, lab, u]) => `<label><span>${sub(lab)}</span><input type="number" step="any" data-pk="${k}" value="${st.v[st.tab][k]}"><em>${u}</em></label>`).join('')}
    <label><span>Test voltage V</span><input type="number" step="any" data-pg="V" value="${st.V / 1000}"><em>kV</em></label>
    <label><span>Frequency f</span><input type="number" step="any" data-pg="f" value="${st.f}"><em>Hz</em></label></div>
   ${ok ? `<div class="sim-kv"><div><b>Capacitance C</b><span>${eng(r.C, 'F')}</span></div><div><b>tan δ</b><span>${(r.t * 100).toFixed(4)} %</span></div></div>
   <div class="cg-calc">${lines.map((l) => `<div>${sub(l)}</div>`).join('')}</div>
   <table class="sim-t pc-t"><thead><tr><th>Parameter</th><th>Symbol</th><th>Formula</th><th>Value</th></tr></thead><tbody>${pcRows(r, st.V, st.f).map(([a, b, c, d]) => `<tr><td>${a}</td><td class="n">${sub(b)}</td><td>${sub(typeof c === 'function' ? (st.tab === 'fwd' ? 'given' : 'solved above') : c)}</td><td class="n">${d}</td></tr>`).join('')}</tbody></table>`
   : `<div class="sim-v bad"><b>Check the inputs</b><span>These values do not give a real capacitance. The loss part cannot be larger than the total.</span></div>`}`;
  el.querySelectorAll('[data-pct]').forEach((b) => b.setAttribute('aria-selected', b.dataset.pct === st.tab));
}
export function pcalcHTML() {
  return `<div class="cgsim cgpc" data-cgpc><div class="sim-chips pc-tabs" role="tablist">${PCT.map((q) => `<button type="button" role="tab" data-pct="${q.id}">${sub(q.label)}</button>`).join('')}</div><div class="pc-body"></div></div>`;
}
export function wirePcalc(root) {
  root.querySelectorAll('[data-cgpc]').forEach((el) => {
    if (el.dataset.on) return; el.dataset.on = '1';
    el._pc = { tab: 'fwd', V: 10000, f: 50, v: Object.fromEntries(PCT.map((q) => [q.id, Object.fromEntries(q.inp.map(([k, , , d]) => [k, d]))])) };
    pcRender(el);
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-pct]'); if (b) { el._pc.tab = b.dataset.pct; pcRender(el); } });
    el.addEventListener('change', (e) => {
      const i = e.target; const v = parseFloat(i.value); if (!isFinite(v)) return;
      if (i.dataset.pk) el._pc.v[el._pc.tab][i.dataset.pk] = v;
      if (i.dataset.pg === 'V') el._pc.V = v * 1000; if (i.dataset.pg === 'f') el._pc.f = v;
      pcRender(el);
    });
  });
}
