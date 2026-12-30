// Places of the moving landscape (shown by scenes.js): eight places in Maharashtra, each with its source of energy,
// by day in the light themes and at sunset in the evening themes. Original drawings in SVG, moved by CSS only
// (transform, opacity and dash offset), still when animations are off, never in reports, files or print.
const W = 1600, H = 340;
export const PLACES = {
  khandala: ['Khandala ghat, Pune', '400 kV lines over the Sahyadri'],
  koyna: ['Koyna, Satara', 'hydro power'],
  chalkewadi: ['Chalkewadi plateau, Satara', 'wind power'],
  bhigwan: ['Bhigwan, Ujani backwater', 'transmission and flamingos'],
  chandrapur: ['Chandrapur', 'thermal power'],
  sakri: ['Sakri, Dhule', 'solar power'],
  bhandardara: ['Bhandardara, below Kalsubai', 'hydro power'],
  dabhol: ['Dabhol, Ratnagiri coast', 'gas power'],
};
const KEYS = Object.keys(PLACES);
const DAY = { far: '#A9C6D8', mid: '#86B0A4', near: '#5F9668', ground: '#47794B', soil: '#8A7A50', water: '#6DB4D3', shine: '#FFFFFF', metal: '#435566', wall: '#DCE3E8', wall2: '#B9C5CE', glass: '#7E93A3', leaf: '#3B7042', smoke: '#FFFFFF', bird: '#33475A', cloud: '#FFFFFF', panel: '#2B5C96', wire: '#4F6172', pulse: '#FF8A00' };
const EVE = { far: '#A9628C', mid: '#754878', near: '#4C3464', ground: '#35274F', soil: '#5A3A52', water: '#B5607A', shine: '#FFD9A0', metal: '#231B3A', wall: '#57406B', wall2: '#413058', glass: '#FFD27A', leaf: '#2B2144', smoke: '#E7A9A0', bird: '#2A2040', cloud: '#F2A08E', panel: '#3C3568', wire: '#2B2144', pulse: '#FFE08A' };
const SKY = { // day, evening: top, middle, horizon
  khandala: [['#79BDE6', '#B5DDF0', '#EDF3E4'], ['#4A3A70', '#AE5480', '#FFA063']],
  koyna: [['#6FB6E3', '#ACDAEE', '#E6F3EC'], ['#40386F', '#B8577C', '#FFB56C']],
  chalkewadi: [['#66B3E6', '#A9D8F2', '#F2F2DA'], ['#355079', '#CC6C7B', '#FFC873']],
  bhigwan: [['#84C6E8', '#C3E4EF', '#FBE9DF'], ['#4A427A', '#CE6488', '#FFC2A2']],
  chandrapur: [['#86BEDD', '#C3DDE6', '#F5ECD6'], ['#5E3357', '#C6524A', '#FFA856']],
  sakri: [['#5FB0E8', '#A6D5F1', '#FFF0CC'], ['#4B4274', '#DD765F', '#FFD683']],
  bhandardara: [['#74BADF', '#B0DBE6', '#E9F4E6'], ['#3A3F78', '#8E589C', '#FFA792']],
  dabhol: [['#62B4E4', '#A5DAEE', '#E8F6F0'], ['#2F5178', '#D9705F', '#FFCE80']],
};
const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const f = n => +n.toFixed(1);
const P = (d, fill, x = '') => `<path d="${d}" fill="${fill}" ${x}/>`;
const line = (d, c, w, x = '') => `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
const mv = (cls, dur, del, x = '') => `class="${cls}" style="--u:${f(dur)}s;--d:${f(-del)}s;${x}"`;

// a flat-topped basalt hill of the Sahyadri, with its steps
function mesa(cx, w, top, base, c, strata, k = 1) {
  const h = base - top, p = [[-1.25, 1], [-.82, .66], [-.72, .6], [-.68, .36], [-.56, .32], [-.52, .04], [-.3, 0], [.1, .025 * k], [.34, 0], [.42, .09], [.47, .3], [.6, .35], [.65, .6], [.8, .68], [1.3, 1]].map(([a, b]) => [cx + a * w, top + b * h]);
  const at = (a, b) => `${f(cx + a * w)} ${f(top + b * h)}`;
  return P('M' + p.map(q => q.map(f).join(' ')).join('L') + 'Z', c) + (strata ? line(`M${at(-.5, .16)}L${at(.4, .18)}M${at(-.62, .45)}L${at(.55, .47)}M${at(-.76, .72)}L${at(.7, .73)}`, strata, 2.4, 'opacity=".35"') : '');
}
function ridge(seed, y, amp, c, step = 90) { const r = rnd(seed); let d = `M-20 ${H}L-20 ${f(y)}`; for (let x = -20; x < W + step; x += step) d += `Q${f(x + step * .5)} ${f(y - amp * r())} ${x + step} ${f(y - amp * .4 * r())}`; return P(d + `L${W + 200} ${H}Z`, c); }
const sun = (x, y, r, eve, id) => `<g ${mv(eve ? 'sc-set' : 'sc-rise', 60, 0)}><circle cx="${x}" cy="${y}" r="${r * 5}" fill="url(#g${id})"/><circle ${mv('sc-glow', 6, 0, `transform-origin:${x}px ${y}px`)} cx="${x}" cy="${y}" r="${r * 1.5}" fill="${eve ? '#FFE2A6' : '#FFF6CF'}" opacity=".45"/><circle cx="${x}" cy="${y}" r="${r}" fill="${eve ? '#FFEBB8' : '#FFF3B8'}"/></g>`;
function clouds(seed, n, C, eve) { const r = rnd(seed); return Array.from({ length: n }, (_, i) => { const s = .8 + r(), y = 40 + r() * 80, u = 90 + r() * 80; return `<g ${mv('sc-drift', u, u * (i + r()) / n)}><g transform="translate(0 ${f(y)}) scale(${f(s)} ${f(eve ? s * .55 : s)})" fill="${C.cloud}" opacity="${eve ? .6 : .85}"><ellipse rx="60" ry="13"/><ellipse cx="-20" cy="-9" rx="26" ry="15"/><ellipse cx="15" cy="-13" rx="31" ry="20"/></g></g>`; }).join(''); }
function birds(seed, n, y, C, c = C.bird, s = 1) { const r = rnd(seed); return `<g ${mv('sc-fly', 38, r() * 38)}>` + Array.from({ length: n }, (_, i) => `<g transform="translate(${-i * 26 * s} ${f(y + Math.abs(i - n / 3) * 9 * s + r() * 5)}) scale(${s})"><path ${mv('sc-flap', .9, r())} d="M-13 -5Q-6 -9 0 0Q6 -9 13 -5" stroke="${c}" stroke-width="2.6" fill="none" stroke-linecap="round"/></g>`).join('') + '</g>'; }
const stars = seed => { const r = rnd(seed); return Array.from({ length: 16 }, () => `<circle ${mv('sc-twk', 3 + 3 * r(), 5 * r())} cx="${f(r() * W)}" cy="${f(r() * 90)}" r="${f(1 + r())}" fill="#FFF3D6"/>`).join(''); };

// lattice tower with three arms; its wire points are returned too
function tower(x, base, h, C, w = 1) {
  const b = h * .15, t = h * .028, top = base - h, L = [`M${f(x - b)} ${base}L${f(x - t)} ${f(top + h * .12)}L${x} ${f(top)}L${f(x + t)} ${f(top + h * .12)}L${f(x + b)} ${base}`], wd = q => t + (b - t) * (1 - q) ** 1.5;
  for (let i = 0; i < 7; i++) { const a = i / 8, c = (i + 1) / 8, y1 = base - h * a, y2 = base - h * c; L.push(`M${f(x - wd(a))} ${f(y1)}L${f(x + wd(c))} ${f(y2)}M${f(x + wd(a))} ${f(y1)}L${f(x - wd(c))} ${f(y2)}`); }
  const tips = []; [[.13, .17], [.25, .215], [.37, .18]].forEach(([q, a]) => { const y = top + h * q, e = h * a; L.push(`M${f(x - e)} ${f(y)}L${x} ${f(y - h * .045)}L${f(x + e)} ${f(y)}Z`); [-1, 1].forEach(s => { L.push(`M${f(x + s * e)} ${f(y)}v${f(h * .045)}`); tips.push([x + s * e, y + h * .045]); }); });
  return { s: line(L.join(''), C.metal, w * Math.max(1.3, h / 85)), tips, top: [x, top] };
}
// wires between towers, with the power moving along them
function wires(T, C, w = 1.3, sag = .07) {
  let s = ''; for (let i = 0; i < T.length - 1; i++) T[i].tips.forEach(([a, b], k) => { const [c, d] = T[i + 1].tips[k], p = `M${f(a)} ${f(b)}Q${f((a + c) / 2)} ${f((b + d) / 2 + Math.abs(c - a) * sag)} ${f(c)} ${f(d)}`; s += line(p, C.wire, w, 'opacity=".85"'); if (k % 2 === 0 || k === 3) s += `<path ${mv('sc-flow', 2.6, k * .7)} d="${p}" stroke="${C.pulse}" stroke-width="${w * 2.6}" fill="none" stroke-linecap="round" stroke-dasharray="9 81"/>`; });
  return s;
}
const run = (L, C, w) => { const T = L.map(([x, y, h]) => tower(x, y, h, C)); return wires(T, C, w) + T.map(t => t.s).join(''); };
function turbine(x, base, h, C, eve, u) {
  const t = base - h, r = h * .56, c = eve ? '#F3D9D2' : '#FFFFFF', e = eve ? '#7A5877' : '#93A8B6', bl = `<path d="M-2.5 0C-6 ${f(-r * .25)} -3 ${f(-r * .7)} 0 ${f(-r)}C2.5 ${f(-r * .6)} 3.5 ${f(-r * .3)} 2.5 0Z" fill="${c}" stroke="${e}" stroke-width=".9"/>`;
  return P(`M${x - h * .024} ${base}L${x - h * .011} ${f(t)}h${f(h * .022)}L${f(x + h * .024)} ${base}Z`, c, `stroke="${e}" stroke-width=".9"`) + `<rect x="${f(x - 6)}" y="${f(t - 5)}" width="17" height="9" rx="4" fill="${c}" stroke="${e}" stroke-width=".9"/><g transform="translate(${x} ${f(t)})"><g ${mv('sc-spin', u, x % 7)}>${[0, 120, 240].map(a => `<g transform="rotate(${a})">${bl}</g>`).join('')}</g><circle r="4.5" fill="${e}"/></g>`;
}
const puffs = (x, y, C, s = 1, n = 5, op = .7) => Array.from({ length: n }, (_, i) => `<g transform="translate(${x} ${y})"><circle ${mv('sc-puff', 9, i * 9 / n, `--op:${op}`)} r="${f(11 * s)}" fill="${C.smoke}"/></g>`).join('');
const windows = (x, y, cols, rows, dx, dy, C, eve, seed) => { const r = rnd(seed); let s = ''; for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) s += `<rect ${eve && r() > .6 ? mv('sc-twk', 4 + 4 * r(), 6 * r()) : ''} x="${x + i * dx}" y="${y + j * dy}" width="${f(dx * .5)}" height="${f(dy * .5)}" fill="${C.glass}"/>`; return s; };
function tree(x, y, s, C) { return `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-2 0L-1 -16h2L2 0Z" fill="${C.metal}"/><g ${mv('sc-sway', 5, x % 5)}><circle cy="-24" r="13" fill="${C.leaf}"/><circle cx="-10" cy="-18" r="9" fill="${C.leaf}"/><circle cx="10" cy="-18" r="10" fill="${C.leaf}"/></g></g>`; }
const trees = (seed, n, y, C, a = 0, b = W) => { const r = rnd(seed); return Array.from({ length: n }, () => tree(Math.round(a + r() * (b - a)), f(y + r() * 14), f(.6 + r() * .7), C)).join(''); };
function palm(x, y, s, C) { const l = [-165, -130, -95, -55, -15].map(a => `<path transform="rotate(${a})" d="M0 0Q24 -13 48 9Q24 -3 0 0" fill="${C.leaf}"/>`).join(''); return `<g transform="translate(${x} ${y}) scale(${s})">${line('M0 0Q5 -45 -5 -86', C.metal, 5)}<g transform="translate(-5 -86)"><g ${mv('sc-sway', 4.4, x % 4)}>${l}</g></g></g>`; }
function water(y, C, seed, n = 16, a = 0, b = W) { const r = rnd(seed); return `<rect x="${a}" y="${y}" width="${b - a}" height="${H - y}" fill="${C.water}"/>` + Array.from({ length: n }, () => { const x = a + r() * (b - a - 90), yy = y + 6 + r() * (H - y - 10), w = 30 + r() * 80; return `<path ${mv('sc-wave', 4 + r() * 4, r() * 8)} d="M${f(x)} ${f(yy)}h${f(w)}" stroke="${C.shine}" stroke-width="2.2" stroke-linecap="round"/>`; }).join(''); }
const glitter = (x, y, C) => Array.from({ length: 7 }, (_, i) => `<path ${mv('sc-wave', 2.4 + i * .3, i * .7)} d="M${x - 14 - i * 5} ${y + 5 + i * 8}h${28 + i * 10}" stroke="#FFF0C2" stroke-width="3" stroke-linecap="round"/>`).join('');
function dam(x, y, w, h, C, eve, gates, seed) { // wall, piers, and water falling through the open gates
  const s = w / gates; let o = P(`M${x} ${y}h${w}l${f(h * .1)} ${h}h${f(-w - h * .2)}Z`, C.wall) + `<rect x="${x - 26}" y="${y - 9}" width="${w + 52}" height="11" fill="${C.wall2}"/>`;
  for (let i = 0; i < gates; i++) { const gx = x + i * s; o += `<rect x="${f(gx)}" y="${y - 22}" width="${f(s * .18)}" height="${h * .55}" fill="${C.wall2}"/>`; if (i > 0 && i < gates - 1) { const a = gx + s * .24, b = s * .7; o += P(`M${f(a)} ${y + 6}h${f(b)}l2 ${h - 4}h${f(-b - 4)}Z`, eve ? '#F6C9BE' : '#EAF7FC'); for (let k = 0; k < 4; k++) o += `<path ${mv('sc-fall', .9 + k * .13, k * .3)} d="M${f(a + b * (k + .5) / 4)} ${y + 8}v${h - 8}" stroke="${eve ? '#FFF1DC' : '#9BD0E6'}" stroke-width="3" stroke-dasharray="16 14" stroke-linecap="round"/>`; } }
  return o + Array.from({ length: 6 }, (_, i) => `<g transform="translate(${f(x + w * (i + .5) / 6)} ${y + h})"><circle ${mv('sc-mist', 4, i * .7)} r="24" fill="${eve ? '#FFE3D2' : '#FFFFFF'}"/></g>`).join('');
}
const flamingo = (x, y, s, i, eve) => { const c = eve ? '#FF9DB0' : '#FF8FA6'; return `<g transform="translate(${x} ${y}) scale(${i % 2 ? -s : s} ${s})">${line('M-2 -18V0M3 -18V0', eve ? '#A5405F' : '#E0607D', 1.6)}<ellipse cy="-23" rx="12" ry="7" fill="${c}"/><g ${mv('sc-bob', 4 + i % 3, i * 1.3, 'transform-origin:9px -24px')}>${line('M9 -25Q19 -33 11 -41Q7 -48 14 -49', c, 3)}<path d="M14 -51l7 4-6 1Z" fill="#2B2233"/></g></g>`; };

const DRAW = {
  khandala: (C, e) => mesa(330, 260, 120, 300, C.far) + mesa(900, 330, 96, 300, C.far, C.shine) + mesa(1420, 230, 130, 300, C.far) + ridge(7, 236, 44, C.mid) + mesa(560, 210, 166, 320, C.mid, C.shine) + mesa(1190, 200, 172, 320, C.mid, C.shine, -1)
    + run([[-40, 250, 150], [330, 252, 150], [720, 238, 165], [1110, 250, 155], [1480, 246, 160], [1760, 250, 150]], C) + ridge(23, 268, 26, C.near)
    // the railway on its viaduct, a train going over it
    + `<rect x="-10" y="284" width="${W + 20}" height="7" fill="${C.wall2}"/>` + P(Array.from({ length: 28 }, (_, i) => `M${i * 60 - 10} 291h60v50h-13q0 -34 -17 -34t-17 34h-13Z`).join(''), C.wall)
    + `<g ${mv('sc-train', 26, 9)}>${Array.from({ length: 8 }, (_, i) => `<g transform="translate(${-i * 74} 0)"><rect y="262" width="70" height="21" rx="${i ? 3 : 8}" fill="${i ? (e ? '#7B4A86' : '#2E6FA7') : (e ? '#E0664F' : '#D9482B')}"/>${[0, 1, 2, 3].map(k => `<rect x="${9 + k * 15}" y="267" width="9" height="7" fill="${e ? '#FFDF8E' : '#E8F4FA'}"/>`).join('')}</g>`).join('')}</g>` + trees(5, 9, 326, C),
  koyna: (C, e) => mesa(200, 280, 100, 300, C.far, C.shine) + mesa(820, 300, 118, 300, C.far) + mesa(1400, 290, 92, 300, C.far, C.shine) + ridge(11, 214, 50, C.mid) + water(206, C, 4, 12, 380, 1220) + ridge(31, 330, 0, C.ground)
    + water(296, C, 9, 14, 440, 1160) + dam(520, 206, 560, 96, C, e, 8, 3) + P('M-20 340V196Q180 170 330 200T528 240L500 340Z', C.near) + P('M1620 340V186Q1400 176 1270 204T1070 240L1100 340Z', C.near)
    + `<rect x="1150" y="262" width="150" height="46" fill="${C.wall}"/><rect x="1142" y="254" width="166" height="10" fill="${C.wall2}"/>` + windows(1162, 274, 8, 2, 17, 14, C, e, 5) + run([[1225, 256, 90], [1420, 214, 120], [1660, 200, 130]], C, 1.2) + trees(15, 9, 292, C, 20, 440) + trees(19, 6, 312, C, 1310, 1590),
  chalkewadi: (C, e) => mesa(250, 300, 150, 310, C.far) + mesa(1000, 380, 134, 310, C.far, C.shine) + mesa(1500, 200, 160, 310, C.far) + [[110, 256, 108, 5], [330, 252, 112, 5.6], [890, 250, 116, 5.2], [1290, 252, 110, 6]].map(([x, y, h, u]) => turbine(x, y, h, C, e, u)).join('') + ridge(17, 236, 26, C.mid, 160)
    + [[210, 272, 150, 6.4], [470, 262, 164, 7], [700, 266, 158, 6], [1060, 264, 166, 7.4], [1400, 270, 156, 6.6]].map(([x, y, h, u]) => turbine(x, y, h, C, e, u)).join('') + ridge(41, 274, 20, C.near, 200) + run([[-60, 316, 84], [240, 318, 84], [560, 314, 86], [880, 318, 84], [1200, 316, 84], [1500, 318, 86], [1800, 316, 84]], C, 1) + ridge(43, 318, 10, C.ground, 220) + trees(8, 8, 336, C),
  bhigwan: (C, e) => ridge(3, 206, 18, C.far, 260) + mesa(1240, 150, 176, 214, C.far) + ridge(5, 220, 12, C.mid, 180) + run([[-80, 236, 120], [240, 234, 128], [600, 232, 132], [980, 232, 134], [1340, 234, 128], [1700, 236, 124]], C) + ridge(9, 238, 9, C.near, 120) + water(236, C, 12, 26) + (e ? glitter(790, 238, C) : '')
    + `<g ${mv('sc-boat', 70, 30)}><path d="M0 268h86q-10 15 -20 15H20Q8 283 0 268Z" fill="${C.metal}"/><circle cx="50" cy="248" r="6" fill="${C.metal}"/><path d="M42 268l3 -16h10l5 16Z" fill="${e ? '#D9705F' : '#D9482B'}"/>${line('M58 256L82 288', C.metal, 2.4)}</g>` + P(`M-20 340V318Q300 298 620 322T1180 320T1620 312V340Z`, C.ground)
    + [[420, 318, 1], [472, 322, .9], [530, 316, 1.1], [600, 324, .95], [668, 318, 1.05], [742, 325, .9], [900, 322, 1], [968, 318, 1.1], [1040, 324, .9], [1190, 320, 1], [250, 316, .9]].map(([x, y, s], i) => flamingo(x, y, s, i, e)).join('') + birds(77, 11, 96, C, e ? '#FFB3BF' : '#F0708C', 1.25),
  chandrapur: (C, e) => ridge(13, 222, 34, C.far, 200) + ridge(19, 246, 26, C.mid, 140)
    + [[560, 1], [690, 1], [1010, 1.05]].map(([x, s]) => P(`M${x - 52 * s} 296Q${x - 28 * s} 226 ${x - 34 * s} ${f(296 - 122 * s)}H${x + 34 * s}Q${x + 28 * s} 226 ${x + 52 * s} 296Z`, C.wall) + `<ellipse cx="${x}" cy="${f(296 - 122 * s)}" rx="${34 * s}" ry="5" fill="${C.wall2}"/>` + puffs(x, 168, C, 1.7, 5, e ? .6 : .85)).join('')
    + [[800, 218], [860, 218], [920, 206]].map(([x, h]) => P(`M${x - 11} 296L${x - 7} ${296 - h}h14L${x + 11} 296Z`, C.wall2) + [0, 1, 2].map(k => `<rect x="${x - 8}" y="${296 - h + 4 + k * 22}" width="16" height="11" fill="${e ? '#C9503F' : '#D9482B'}"/>`).join('') + `<circle ${mv('sc-twk', 1.6, x % 3)} cx="${x}" cy="${292 - h}" r="3.4" fill="#FF5A3C"/>` + puffs(x, 290 - h, C, .8, 5, .55)).join('')
    + `<rect x="765" y="226" width="210" height="72" fill="${C.wall}"/><rect x="782" y="204" width="80" height="24" fill="${C.wall2}"/>` + windows(778, 238, 12, 3, 16, 17, C, e, 9) + P('M330 300l80 -52l76 52Z', '#3A3440') + P('M240 300l64 -36l70 36Z', '#2D2834') + line('M410 250L770 212', C.metal, 5) + line('M410 250L770 212', C.pulse, 2, mv('sc-flow', 2, 0) + ' stroke-dasharray="7 14"') + run([[1130, 300, 150], [1360, 298, 156], [1640, 300, 150]], C) + ridge(29, 304, 10, C.near, 170) + trees(33, 16, 330, C),
  sakri: (C, e) => mesa(180, 240, 160, 300, C.far, C.shine) + mesa(640, 250, 170, 300, C.far) + mesa(1180, 330, 146, 300, C.far, C.shine) + ridge(37, 246, 16, C.mid, 200) + run([[-60, 262, 108], [260, 262, 110], [600, 260, 112], [960, 260, 112], [1300, 262, 110], [1660, 262, 108]], C, 1.1) + `<rect y="256" width="${W}" height="90" fill="${C.soil}"/>`
    + [[262, 15, 58], [282, 21, 80], [309, 29, 110]].map(([y, h, w], j) => Array.from({ length: Math.ceil(W / (w + 10)) + 1 }, (_, i) => { const x = i * (w + 10) - 30 - j * 16, k = h * .55; return line(`M${f(x + w * .5)} ${y + h - 2}v${f(h * .3)}`, C.metal, 3) + P(`M${f(x + k)} ${y}h${w}l${f(-k)} ${h}h${-w}Z`, C.panel) + line([1, 2, 3].map(q => `M${f(x + k + w * q / 4)} ${y}l${f(-k)} ${h}`).join('') + `M${f(x + k / 2)} ${f(y + h / 2)}h${w}`, e ? '#A77C9B' : '#8FB8DE', .9) + `<path ${mv('sc-glint', 7, 7 - (i * .32 + j * .5) % 7)} d="M${f(x + k)} ${y}h${w}l${f(-k)} ${h}h${-w}Z" fill="${e ? '#FFCF8A' : '#FFFFFF'}"/>`; }).join('')).join(''),
  bhandardara: (C, e) => P('M-20 300L160 210L300 150L372 112L410 96L440 112L520 170L640 214L820 300Z', C.far) + mesa(980, 220, 104, 300, C.far, C.shine) + P('M1180 300L1290 180L1330 112L1356 96L1376 124L1430 190L1620 250V300Z', C.far) + ridge(47, 226, 36, C.mid, 150) + water(232, C, 21, 20, 0, 1010)
    + P('M960 340L985 176Q1100 150 1240 168T1620 150V340Z', C.near) + Array.from({ length: 7 }, (_, i) => `<path ${mv('sc-fall', 1 + i * .09, i * .23)} d="M${1062 + i * 7} 164V${302 + i % 3 * 5}" stroke="${e ? '#FFE9D6' : '#FFFFFF'}" stroke-width="6" stroke-dasharray="26 7" stroke-linecap="round"/>`).join('') + [0, 1, 2, 3].map(i => `<g transform="translate(${1050 + i * 22} 306)"><circle ${mv('sc-mist', 4, i)} r="24" fill="${e ? '#FFE3D2' : '#FFFFFF'}"/></g>`).join('')
    + `<rect x="1170" y="266" width="130" height="44" fill="${C.wall}"/>` + P('M1160 268l75 -22l75 22Z', C.wall2) + windows(1184, 280, 6, 1, 19, 20, C, e, 2) + run([[1240, 262, 84], [1420, 196, 108], [1660, 180, 120]], C, 1.2) + `<g ${mv('sc-boat', 80, 25)}><path d="M0 262h74q-9 13 -18 13H18Q7 275 0 262Z" fill="${C.metal}"/><path d="M36 260V214L66 254Z" fill="${e ? '#FFD9B0' : '#FFFFFF'}"/></g>` + P('M-20 340V312Q260 292 520 316T1000 318L1620 310V340Z', C.ground) + trees(51, 14, 318, C, 0, 980),
  dabhol: (C, e) => mesa(1330, 330, 150, 262, C.far) + water(228, C, 33, 30) + (e ? glitter(620, 230, C) : '') + `<g ${mv('sc-boat', 90, 20)}><path d="M0 252h112q-12 17 -26 17H22Q8 269 0 252Z" fill="${C.metal}"/><path d="M50 250V186Q92 210 98 246Z" fill="${e ? '#FFD9B0' : '#FFFFFF'}"/><path d="M46 250V200Q20 226 12 248Z" fill="${e ? '#E99A7E' : '#F2C49B'}"/></g>`
    + P('M760 340Q820 262 960 250T1300 240L1620 226V340Z', C.near) + [[1010, 252, 26], [1076, 250, 26]].map(([x, y, r]) => `<circle cx="${x}" cy="${y - r}" r="${r}" fill="${C.wall}"/>` + line(`M${x - r} ${y - r}h${2 * r}M${x - 18} ${y - 12}V${y + 4}M${x + 18} ${y - 12}V${y + 4}`, C.wall2, 2.5)).join('')
    + `<rect x="1130" y="196" width="180" height="56" fill="${C.wall}"/><rect x="1130" y="188" width="180" height="10" fill="${C.wall2}"/>` + windows(1142, 208, 10, 2, 16, 18, C, e, 7) + [1160, 1220, 1280].map(x => `<rect x="${x - 7}" y="126" width="14" height="64" fill="${C.wall2}"/><rect x="${x - 7}" y="132" width="14" height="8" fill="${e ? '#C9503F' : '#D9482B'}"/>` + puffs(x, 122, C, .7, 4, .5)).join('') + run([[1365, 244, 118], [1520, 236, 122], [1700, 232, 122]], C, 1.2)
    + P('M-20 340V300Q160 282 330 312T760 340Z', C.ground) + palm(70, 306, 1.25, C) + palm(150, 304, 1, C) + palm(245, 314, 1.35, C) + palm(845, 304, .9, C) + palm(905, 296, 1.05, C) + birds(61, 5, 110, C),
};
const SUN = { khandala: [622, 138], koyna: [640, 130], chalkewadi: [790, 160], bhigwan: [790, 178], chandrapur: [430, 176], sakri: [860, 158], bhandardara: [720, 160], dabhol: [620, 184] };

let uid = 0;
/** One landscape as SVG text. */
export function scene(key, eve) {
  const C = eve ? EVE : DAY, [a, b, c] = SKY[key][eve ? 1 : 0], id = 's' + ++uid, [x, y] = SUN[key], seed = 100 + KEYS.indexOf(key) * 37;
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false"><defs><linearGradient id="k${id}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${a}"/><stop offset=".45" stop-color="${b}"/><stop offset=".76" stop-color="${c}"/></linearGradient><radialGradient id="g${id}"><stop stop-color="${eve ? '#FFD58A' : '#FFF6C9'}" stop-opacity=".75"/><stop offset="1" stop-color="${eve ? '#FF9A5C' : '#FFF6C9'}" stop-opacity="0"/></radialGradient></defs><rect width="${W}" height="${H}" fill="url(#k${id})"/>${eve ? stars(seed) : ''}${sun(x, eve ? y : y - 62, eve ? 30 : 24, eve, id)}${clouds(seed, 4, C, eve)}${key === 'bhigwan' || key === 'dabhol' ? '' : birds(seed + 5, 6, 88, C)}${DRAW[key](C, eve)}</svg>`;
}
