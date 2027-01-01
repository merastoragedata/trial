// Animated top scenes (Theme menu → "Top scene"). Original flat illustrations drawn as SVG;
// soft colours so the page stays readable. SMIL animation is paused when the device asks for
// reduced motion or the tab is hidden.
import { PLACES, scene as placeSVG } from './places.js?v=20270101.1419';
const W = 1600, H = 300, G = 250;   // canvas and ground line
const R = (a, b) => a + Math.random() * (b - a);

// ---------- shared pieces
const defs = (id, top, bot) => `<defs><linearGradient id="sk${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bot}"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#sk${id})"/>`;
const cloud = (x, y, s, dur, delay, op = .9) => `<g opacity="${op}"><g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="0" cy="0" rx="46" ry="16" fill="#fff"/><ellipse cx="-22" cy="-8" rx="24" ry="16" fill="#fff"/><ellipse cx="16" cy="-12" rx="28" ry="20" fill="#fff"/></g><animateTransform attributeName="transform" type="translate" from="-${x + 220} 0" to="${W - x + 220} 0" dur="${dur}s" begin="-${delay}s" repeatCount="indefinite"/></g>`;
const clouds = (n = 4, op) => Array.from({ length: n }, (_, i) => cloud(R(100, 1500), R(40, 120), R(.8, 1.5), R(70, 120), R(0, 100), op)).join('');
const birds = (n = 4, y = 90) => Array.from({ length: n }, (_, i) => { const x = R(0, 300), yy = y + R(-25, 25), d = R(28, 45); return `<g><path d="M0 0 q6 -6 12 0 q6 -6 12 0" fill="none" stroke="#3d4a58" stroke-width="2" stroke-linecap="round"><animate attributeName="d" values="M0 0 q6 -6 12 0 q6 -6 12 0;M0 -2 q6 4 12 2 q6 4 12 -2;M0 0 q6 -6 12 0 q6 -6 12 0" dur="${R(.7, 1.1).toFixed(2)}s" repeatCount="indefinite"/></path><animateTransform attributeName="transform" type="translate" from="${x - 200} ${yy}" to="${W + 100} ${yy - 30}" dur="${d}s" begin="-${R(0, d)}s" repeatCount="indefinite"/></g>`; }).join('');
const hills = (d, fill) => `<path d="${d}" fill="${fill}"/>`;
// lattice transmission tower; returns { svg, tips: [[x,y]...] }
function tower(x, base, h, s = 1, col = '#6f7f90') {
  const w = 20 * s, t = 5 * s, top = base - h, arm = 34 * s;
  const L = [];
  L.push(`M${x - w} ${base}L${x - t} ${top}M${x + w} ${base}L${x + t} ${top}`);
  const n = 6; for (let i = 0; i < n; i++) { const y1 = base - h * i / n, y2 = base - h * (i + 1) / n, w1 = w - (w - t) * i / n, w2 = w - (w - t) * (i + 1) / n; L.push(`M${x - w1} ${y1}L${x + w2} ${y2}M${x + w1} ${y1}L${x - w2} ${y2}`); }
  const a1 = top + h * .08, a2 = top + h * .3;
  L.push(`M${x - arm} ${a1}L${x + arm} ${a1}M${x - arm * .8} ${a2}L${x + arm * .8} ${a2}M${x - arm} ${a1}L${x} ${a1 - 10 * s}L${x + arm} ${a1}`);
  return { svg: `<path d="${L.join('')}" stroke="${col}" stroke-width="${1.6 * s}" fill="none" stroke-linejoin="round"/>`, tips: [[x - arm, a1 + 6 * s], [x + arm, a1 + 6 * s], [x - arm * .8, a2 + 6 * s], [x + arm * .8, a2 + 6 * s]] };
}
// conductors between towers with a moving "power flow" dash
function lines(towers, col = '#5d6b7a', flow = true) {
  let s = '';
  for (let i = 0; i < towers.length - 1; i++) {
    const a = towers[i].tips, b = towers[i + 1].tips;
    for (let k = 0; k < a.length; k++) {
      const [x1, y1] = a[k], [x2, y2] = b[k], sag = Math.abs(x2 - x1) * .06;
      const d = `M${x1} ${y1}Q${(x1 + x2) / 2} ${(y1 + y2) / 2 + sag} ${x2} ${y2}`;
      s += `<path d="${d}" stroke="${col}" stroke-width="1.2" fill="none" opacity=".8"/>`;
      if (flow && k < 2) s += `<path d="${d}" stroke="#ffd34d" stroke-width="2.2" fill="none" stroke-dasharray="6 46" stroke-linecap="round" opacity=".9"><animate attributeName="stroke-dashoffset" from="52" to="0" dur="${R(1.2, 1.8).toFixed(2)}s" repeatCount="indefinite"/></path>`;
    }
  }
  return s;
}
const towerRow = (xs, base, hs, s, col) => xs.map((x, i) => tower(x, base, hs[i] || hs[0], s[i] || s[0] || 1, col));
// switchyard gantry with busbars and equipment
function yard(x0, x1, base, col = '#6f7f90') {
  let s = '';
  const bays = Math.round((x1 - x0) / 120);
  for (let i = 0; i <= bays; i++) {
    const x = x0 + (x1 - x0) * i / bays;
    s += `<path d="M${x - 8} ${base}L${x - 3} ${base - 120}M${x + 8} ${base}L${x + 3} ${base - 120}M${x - 8} ${base}L${x + 3} ${base - 60}M${x + 8} ${base}L${x - 3} ${base - 60}M${x - 5} ${base - 60}L${x + 5} ${base - 120}M${x + 5} ${base - 60}L${x - 5} ${base - 120}" stroke="${col}" stroke-width="1.5" fill="none"/>`;
  }
  s += `<path d="M${x0} ${base - 118}H${x1}M${x0} ${base - 104}H${x1}" stroke="${col}" stroke-width="2"/>`;
  s += `<path d="M${x0} ${base - 70}H${x1}" stroke="#8a97a6" stroke-width="3"/>`;
  for (let i = 0; i < bays; i++) {
    const x = x0 + (x1 - x0) * (i + .5) / bays;
    s += `<rect x="${x - 6}" y="${base - 46}" width="12" height="34" rx="3" fill="#9aa7b5"/><path d="M${x} ${base - 46}V${base - 70}" stroke="#8a97a6" stroke-width="2"/>`;   // breaker
    s += `<circle cx="${x + 30}" cy="${base - 52}" r="7" fill="#b7c2cd"/><path d="M${x + 30} ${base - 45}V${base}" stroke="#8a97a6" stroke-width="3"/>`;   // CT
    s += `<path d="M${x - 30} ${base - 40}l14 -18" stroke="#8a97a6" stroke-width="3"/><path d="M${x - 34} ${base - 40}V${base}" stroke="#8a97a6" stroke-width="2"/>`;   // isolator
    s += `<path d="M${x} ${base - 118}V${base - 70}" stroke="#ffd34d" stroke-width="2" stroke-dasharray="4 14" opacity=".9"><animate attributeName="stroke-dashoffset" from="18" to="0" dur="1.1s" repeatCount="indefinite"/></path>`;
  }
  return s;
}
function transformer(x, base, s = 1) {
  let r = `<rect x="${x - 50 * s}" y="${base - 60 * s}" width="${100 * s}" height="${60 * s}" rx="4" fill="#8796a6"/>`;
  for (let i = 0; i < 6; i++) r += `<rect x="${x - 48 * s + i * 17 * s}" y="${base - 56 * s}" width="${10 * s}" height="${52 * s}" fill="#7a8999"/>`;
  for (let i = 0; i < 3; i++) r += `<path d="M${x - 28 * s + i * 28 * s} ${base - 60 * s}v${-38 * s}" stroke="#c9b48a" stroke-width="${7 * s}" stroke-dasharray="${3 * s} ${2 * s}"/>`;
  r += `<rect x="${x - 40 * s}" y="${base - 76 * s}" width="${80 * s}" height="${12 * s}" rx="6" fill="#95a3b2"/>`;
  return r;
}

// ---------- scenes
const S = {};
S.substation = () => {
  const t = towerRow([120, 1480], G - 10, [150], [1.1]);
  return defs('a', '#cfe4f3', '#f2f7fb') + clouds(4) + hills(`M0 ${G - 40}Q300 ${G - 90} 650 ${G - 50}T1300 ${G - 60}T1600 ${G - 50}V${H}H0Z`, '#c4d9c0') +
    `<rect y="${G}" width="${W}" height="${H - G}" fill="#b6cfb1"/><rect x="260" y="${G - 6}" width="1080" height="14" fill="#cfd6cc"/>` +
    yard(300, 780, G) + transformer(890, G, 1.2) + yard(1000, 1300, G) + t.map(x => x.svg).join('') +
    lines([t[0], { tips: [[300, G - 112], [300, G - 112], [300, G - 104], [300, G - 104]] }]) + lines([{ tips: [[1300, G - 112], [1300, G - 112], [1300, G - 104], [1300, G - 104]] }, t[1]]) + birds(3);
};
S.river = () => {
  const t = towerRow([180, 560, 1040, 1420], G - 10, [140, 170, 170, 140], [1, 1.15, 1.15, 1]);
  const riv = `M-20 ${G + 40}C300 ${G + 10} 500 ${G + 60} 800 ${G + 30}S1300 ${G + 5} 1620 ${G + 35}`;
  return defs('b', '#ffe8cc', '#eaf4fb') + `<circle cx="1260" cy="120" r="46" fill="#ffd08a" opacity=".9"/>` + clouds(3) +
    hills(`M0 ${G - 30}Q400 ${G - 110} 800 ${G - 40}T1600 ${G - 70}V${H}H0Z`, '#bcd5b5') + `<rect y="${G}" width="${W}" height="${H - G}" fill="#a9c9a3"/>` +
    `<path d="${riv}" stroke="#7fb3d6" stroke-width="46" fill="none"/><path d="${riv}" stroke="#a9d1ea" stroke-width="30" fill="none"/>` +
    [0, 1, 2].map(i => `<path d="${riv}" stroke="#fff" stroke-width="2" fill="none" stroke-dasharray="18 60" opacity=".8" transform="translate(0 ${i * 6 - 6})"><animate attributeName="stroke-dashoffset" from="78" to="0" dur="${2.2 + i * .5}s" repeatCount="indefinite"/></path>`).join('') +
    `<g><path d="M0 0h34l-6 8h-22z" fill="#8a6a4a"/><path d="M16 0v-22l12 18z" fill="#f4efe6"/><animateTransform attributeName="transform" type="translate" values="300 ${G + 18};1200 ${G + 6};300 ${G + 18}" dur="70s" repeatCount="indefinite"/></g>` +
    t.map(x => x.svg).join('') + lines(t) + birds(4, 80);
};
S.wind = () => {
  const turb = (x, y, h, sc, dur) => `<path d="M${x - 3 * sc} ${y}L${x - 1.5 * sc} ${y - h}h${3 * sc}L${x + 3 * sc} ${y}Z" fill="#e6ebf0" stroke="#8d9bab"/><rect x="${x - 6 * sc}" y="${y - h - 5 * sc}" width="${14 * sc}" height="${8 * sc}" rx="3" fill="#e9edf1"/><g transform="translate(${x} ${y - h})"><g>${[0, 120, 240].map(a => `<path d="M0 0C${4 * sc} ${-14 * sc} ${3 * sc} ${-40 * sc} 0 ${-58 * sc}C${-3 * sc} ${-40 * sc} ${-3 * sc} ${-14 * sc} 0 0Z" fill="#eef2f6" stroke="#8d9bab" transform="rotate(${a})"/>`).join('')}<circle r="${4 * sc}" fill="#dfe5eb"/><animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="${dur}s" repeatCount="indefinite"/></g></g>`;
  const hill1 = `M0 ${G - 20}C250 ${G - 110} 520 ${G - 120} 760 ${G - 50}S1150 ${G - 130} 1600 ${G - 30}V${H}H0Z`;
  return defs('c', '#bfe0f5', '#eef7fc') + clouds(5) + hills(`M0 ${G - 50}C300 ${G - 90} 700 ${G - 70} 1000 ${G - 100}S1400 ${G - 70} 1600 ${G - 85}V${H}H0Z`, '#cfe0cf') +
    turb(1080, G - 96, 56, .55, 7) + turb(1250, G - 86, 52, .5, 6.2) + turb(1420, G - 80, 50, .5, 7.6) +
    hills(hill1, '#a8c9a0') + turb(380, G - 100, 72, .78, 5.4) + turb(560, G - 100, 76, .82, 6) + turb(860, G - 70, 70, .76, 5.8) + turb(200, G - 76, 64, .72, 6.6) +
    `<rect y="${G + 10}" width="${W}" height="${H - G}" fill="#97bd8f"/>` + birds(3, 70);
};
S.thermal = () => {
  const ct = (x, base, w, h) => `<path d="M${x - w} ${base}C${x - w * .55} ${base - h * .45} ${x - w * .5} ${base - h * .7} ${x - w * .62} ${base - h}H${x + w * .62}C${x + w * .5} ${base - h * .7} ${x + w * .55} ${base - h * .45} ${x + w} ${base}Z" fill="#d9d6cf" stroke="#bdb8ad"/><path d="M${x - w * .62} ${base - h}H${x + w * .62}" stroke="#a9a397" stroke-width="3"/>`;
  const steam = (x, y, n = 6) => Array.from({ length: n }, (_, i) => `<circle cx="${x}" cy="${y}" r="14" fill="#fff" opacity="0"><animate attributeName="cy" from="${y}" to="${y - 150}" dur="7s" begin="${-i * 7 / n}s" repeatCount="indefinite"/><animate attributeName="r" from="14" to="52" dur="7s" begin="${-i * 7 / n}s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;.85;.6;0" dur="7s" begin="${-i * 7 / n}s" repeatCount="indefinite"/><animate attributeName="cx" from="${x}" to="${x + 60}" dur="7s" begin="${-i * 7 / n}s" repeatCount="indefinite"/></circle>`).join('');
  const t = towerRow([180, 1420], G + 6, [150], [1.1]);
  return defs('d', '#d8e3ec', '#f4f7fa') + clouds(3, .7) + hills(`M0 ${G - 40}Q500 ${G - 80} 1000 ${G - 50}T1600 ${G - 60}V${H}H0Z`, '#c9d7c4') +
    ct(640, G - 20, 70, 150) + ct(800, G - 20, 78, 168) + steam(640, G - 170) + steam(800, G - 188) +
    `<rect x="950" y="${G - 175}" width="16" height="155" fill="#c7c2b8"/>` + [0, 1, 2].map(i => `<rect x="950" y="${G - 175 + i * 46}" width="16" height="10" fill="#9aa5b1"/>`).join('') +
    `<rect x="890" y="${G - 70}" width="160" height="50" fill="#b7bfc8"/><rect x="460" y="${G - 46}" width="120" height="26" fill="#a9b2bb"/><path d="M580 ${G - 40}L890 ${G - 64}" stroke="#8d97a2" stroke-width="5"/>` +
    `<rect y="${G - 20}" width="${W}" height="${H - G + 20}" fill="#b8ccb2"/>` + t.map(x => x.svg).join('') + lines([t[0], { tips: [[890, G - 60], [890, G - 60], [890, G - 50], [890, G - 50]] }]) + lines([{ tips: [[1050, G - 60], [1050, G - 60], [1050, G - 50], [1050, G - 50]] }, t[1]]);
};
S.patriotic = () => {
  // waving tricolour on a mast, Ashoka Chakra in navy
  const fx = 720, fy = G - 178, fw = 190, fh = 120, bh = fh / 3;
  const edge = (y, ph) => { let d = `M${fx} ${y}`; for (let i = 1; i <= 6; i++) { const x = fx + fw * i / 6; d += `L${x.toFixed(1)} ${(y + Math.sin(i / 6 * Math.PI * 2 + ph) * 10 * (i / 6)).toFixed(1)}`; } return d; };
  const band = (k, ph) => { const top = edge(fy + k * bh, ph), bot = edge(fy + (k + 1) * bh, ph).replace(/^M/, '').split('L').reverse().join('L'); return `${top}L${bot}Z`; };
  const anim = (k) => `<animate attributeName="d" values="${[0, 2.1, 4.2, 6.28].map(p => band(k, p)).join(';')}" dur="2.6s" repeatCount="indefinite"/>`;
  const cx = fx + fw / 2, cy = fy + fh / 2 + 3, r = 18;
  const spokes = Array.from({ length: 24 }, (_, i) => { const a = i * 15 * Math.PI / 180; return `M0 0L${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`; }).join('');
  const ribbon = (y, c, dur) => `<path d="M-50 ${y}C300 ${y - 30} 600 ${y + 30} 900 ${y}S1400 ${y - 30} 1700 ${y}" stroke="${c}" stroke-width="10" fill="none" opacity=".35"><animate attributeName="d" values="M-50 ${y}C300 ${y - 30} 600 ${y + 30} 900 ${y}S1400 ${y - 30} 1700 ${y};M-50 ${y}C300 ${y + 30} 600 ${y - 30} 900 ${y}S1400 ${y + 30} 1700 ${y};M-50 ${y}C300 ${y - 30} 600 ${y + 30} 900 ${y}S1400 ${y - 30} 1700 ${y}" dur="${dur}s" repeatCount="indefinite"/></path>`;
  const t = towerRow([170, 400, 1200, 1440], G, [130, 150, 150, 130], [1, 1.1, 1.1, 1]);
  return defs('e', '#ffe6cc', '#f4fbf2') + ribbon(60, '#FF9933', 9) + ribbon(110, '#ffffff', 11) + ribbon(160, '#138808', 10) +
    hills(`M0 ${G - 30}Q400 ${G - 100} 800 ${G - 70}T1600 ${G - 40}V${H}H0Z`, '#a9cf9a') + `<rect y="${G}" width="${W}" height="${H - G}" fill="#8fbf7f"/>` +
    `<rect x="${fx - 6}" y="${fy - 14}" width="6" height="${G - fy + 14}" fill="#8a8f96"/><circle cx="${fx - 3}" cy="${fy - 16}" r="6" fill="#c9a227"/>` +
    `<path d="${band(0, 0)}" fill="#FF9933">${anim(0)}</path><path d="${band(1, 0)}" fill="#FFFFFF" stroke="#e6e6e6" stroke-width=".5">${anim(1)}</path><path d="${band(2, 0)}" fill="#138808">${anim(2)}</path>` +
    `<g transform="translate(${cx} ${cy})"><circle r="${r}" fill="none" stroke="#000080" stroke-width="3"/><path d="${spokes}" stroke="#000080" stroke-width="1.3"/><circle r="5" fill="#000080"/><animateTransform attributeName="transform" type="rotate" from="0 0 0" to="360 0 0" dur="24s" additive="sum" repeatCount="indefinite"/></g>` +
    t.map(x => x.svg).join('') + lines([t[0], t[1]]) + lines([t[2], t[3]]) + birds(5, 60);
};
S.hydro = () => {
  const fall = Array.from({ length: 9 }, (_, i) => { const x = 700 + i * 22; return `<path d="M${x} ${G - 140}C${x + 4} ${G - 90} ${x + 10} ${G - 50} ${x + 16} ${G - 10}" stroke="#e8f4fb" stroke-width="5" fill="none" stroke-dasharray="14 18" opacity=".9"><animate attributeName="stroke-dashoffset" from="32" to="0" dur="${R(.5, .8).toFixed(2)}s" repeatCount="indefinite"/></path>`; }).join('');
  const t = towerRow([1260, 1480], G + 4, [140, 150], [1, 1.1]);
  return defs('f', '#cfe6f4', '#eef7fb') + clouds(4) +
    `<path d="M0 ${G - 60}L180 ${G - 220}L360 ${G - 150}L560 ${G - 250}L660 ${G - 150}V${H}H0Z" fill="#8fa98c"/><path d="M1600 ${G - 60}L1400 ${G - 230}L1220 ${G - 160}L1040 ${G - 260}L940 ${G - 150}V${H}H1600Z" fill="#8fa98c"/>` +
    `<rect x="600" y="${G - 175}" width="400" height="40" fill="#7fb4d8"/><path d="M640 ${G - 150}L960 ${G - 150}L1000 ${G}H600Z" fill="#c8ccd0" stroke="#aab0b6"/>` +
    [0, 1, 2, 3, 4].map(i => `<rect x="${662 + i * 56}" y="${G - 152}" width="44" height="10" fill="#9fa6ad"/>`).join('') + fall +
    `<rect y="${G - 8}" width="${W}" height="${H - G + 8}" fill="#a7c8a0"/><path d="M560 ${G + 14}C760 ${G + 4} 900 ${G + 26} 1100 ${G + 14}S1400 ${G + 4} 1620 ${G + 18}" stroke="#86bde0" stroke-width="22" fill="none"/>` +
    `<path d="M560 ${G + 14}C760 ${G + 4} 900 ${G + 26} 1100 ${G + 14}S1400 ${G + 4} 1620 ${G + 18}" stroke="#fff" stroke-width="2" stroke-dasharray="16 50" fill="none"><animate attributeName="stroke-dashoffset" from="66" to="0" dur="1.6s" repeatCount="indefinite"/></path>` +
    `<rect x="1040" y="${G - 46}" width="120" height="40" fill="#b9c1c9"/><rect x="1056" y="${G - 36}" width="18" height="14" fill="#8ea0b2"/><rect x="1090" y="${G - 36}" width="18" height="14" fill="#8ea0b2"/><rect x="1124" y="${G - 36}" width="18" height="14" fill="#8ea0b2"/>` +
    t.map(x => x.svg).join('') + lines([{ tips: [[1160, G - 40], [1160, G - 40], [1160, G - 30], [1160, G - 30]] }, t[0], t[1]]);
};
S.solar = () => {
  let panels = '', clip = '';
  for (let r = 0; r < 4; r++) for (let c = 0; c < 9; c++) {
    const y = G - 30 + r * 22, x = 260 + c * 120 - r * 24, w = 104 + r * 6;
    const p = `M${x} ${y}h${w}l-14 16h${-w}z`;
    panels += `<path d="${p}" fill="#2f4f7a" stroke="#9fb3c9" stroke-width="1.2"/><path d="M${x + w / 2} ${y}l-7 16" stroke="#6f88a6" stroke-width="1"/>`;
    clip += p;
  }
  return defs('g', '#fff1d6', '#f0f7fb') +
    `<g><circle r="40" fill="#ffd27a"/><circle r="58" fill="#ffd27a" opacity=".25"/><animateMotion path="M200 220Q800 -40 1400 220" dur="60s" repeatCount="indefinite"/></g>` + clouds(3) +
    hills(`M0 ${G - 50}Q500 ${G - 110} 1000 ${G - 60}T1600 ${G - 70}V${H}H0Z`, '#cfdcb9') + `<rect y="${G - 40}" width="${W}" height="${H - G + 40}" fill="#c2d4a8"/>` +
    `<defs><clipPath id="pv"><path d="${clip}"/></clipPath><linearGradient id="gl" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>` + panels +
    `<g clip-path="url(#pv)"><rect x="-200" y="${G - 40}" width="160" height="120" fill="url(#gl)" transform="skewX(-20)"><animate attributeName="x" from="-200" to="1700" dur="6s" repeatCount="indefinite"/></rect></g>` +
    `<rect x="1360" y="${G - 40}" width="60" height="34" fill="#b7c2cc"/><rect x="1440" y="${G - 52}" width="90" height="46" fill="#a8b4bf"/>` + yard(1300, 1560, G + 40).replace(/stroke-width="1.5"/g, 'stroke-width="1.2"');
};
S.drone = () => {
  const rotor = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="16" ry="3" fill="#2b3440" opacity=".55"><animate attributeName="rx" values="16;4;16" dur=".12s" repeatCount="indefinite"/></ellipse>`;
  const drone = `<g><path d="M-26 -4L26 -4" stroke="#2b3440" stroke-width="3"/><rect x="-12" y="-10" width="24" height="12" rx="4" fill="#3b4655"/>${rotor(-26, -8)}${rotor(26, -8)}<circle cx="0" cy="5" r="4" fill="#1c2430"/><circle cx="10" cy="-4" r="2" fill="#2bd46b"><animate attributeName="opacity" values="1;0;1" dur="1s" repeatCount="indefinite"/></circle>` +
    `<path d="M0 8L-46 120H46Z" fill="#7cd3ff" opacity=".18"><animate attributeName="opacity" values=".08;.28;.08" dur="2s" repeatCount="indefinite"/></path><path d="M-40 112H40" stroke="#38b6ff" stroke-width="2" opacity=".7"><animateTransform attributeName="transform" type="translate" values="0 0;0 -90;0 0" dur="2.4s" repeatCount="indefinite"/></path>` +
    `<animateMotion path="M260 120C500 70 620 150 860 100S1180 80 1340 130S900 170 600 140S300 150 260 120" dur="34s" repeatCount="indefinite"/></g>`;
  return defs('h', '#d4e8f5', '#f3f8fb') + clouds(4) + hills(`M0 ${G - 40}Q400 ${G - 90} 800 ${G - 50}T1600 ${G - 60}V${H}H0Z`, '#c4d9c0') +
    `<rect y="${G}" width="${W}" height="${H - G}" fill="#b6cfb1"/>` + yard(240, 760, G) + transformer(860, G, 1.1) + yard(960, 1380, G) + drone;
};
S.nature = () => {
  const mist = (y, dur, op) => `<g opacity="${op}"><ellipse cx="400" cy="${y}" rx="420" ry="18" fill="#fff"/><ellipse cx="1200" cy="${y + 10}" rx="380" ry="16" fill="#fff"/><animateTransform attributeName="transform" type="translate" values="-120 0;120 0;-120 0" dur="${dur}s" repeatCount="indefinite"/></g>`;
  const tree = (x, y, s, c) => `<path d="M${x} ${y - 46 * s}L${x - 14 * s} ${y - 10 * s}H${x + 14 * s}Z M${x} ${y - 34 * s}L${x - 18 * s} ${y}H${x + 18 * s}Z" fill="${c}"/><rect x="${x - 2 * s}" y="${y}" width="${4 * s}" height="${8 * s}" fill="#6b5a45"/>`;
  const fall = Array.from({ length: 5 }, (_, i) => `<path d="M${1020 + i * 6} ${G - 170}V${G - 20}" stroke="#eaf6fc" stroke-width="4" stroke-dasharray="12 14"><animate attributeName="stroke-dashoffset" from="26" to="0" dur="${R(.45, .7).toFixed(2)}s" repeatCount="indefinite"/></path>`).join('');
  let trees = ''; for (let i = 0; i < 26; i++) trees += tree(R(0, 1600), G + R(-6, 26), R(.7, 1.3), ['#4f7f5a', '#5d8f63', '#3f6e4c'][i % 3]);
  return defs('i', '#cfe7ee', '#f1f8f6') + clouds(3, .8) +
    `<path d="M0 ${G - 100}L220 ${G - 230}L420 ${G - 150}L640 ${G - 260}L860 ${G - 170}L1060 ${G - 240}L1300 ${G - 150}L1600 ${G - 220}V${H}H0Z" fill="#9fbcae"/>` + mist(G - 160, 40, .5) +
    `<path d="M0 ${G - 60}L300 ${G - 150}L560 ${G - 90}L820 ${G - 170}L1000 ${G - 180}L1040 ${G - 170}L1200 ${G - 110}L1600 ${G - 140}V${H}H0Z" fill="#7fa48e"/>` + fall +
    `<ellipse cx="1036" cy="${G - 18}" rx="40" ry="8" fill="#eaf6fc" opacity=".8"><animate attributeName="rx" values="34;44;34" dur="1.4s" repeatCount="indefinite"/></ellipse>` + mist(G - 70, 32, .55) +
    `<rect y="${G - 10}" width="${W}" height="${H - G + 10}" fill="#8fb592"/>` + trees + birds(5, 70);
};
export const SCENES = { substation: 'EHV substation', river: 'River crossing', wind: 'Wind farm on the hills', thermal: 'Thermal power plant', patriotic: 'Tricolour', hydro: 'Hydro dam', solar: 'Solar park', drone: 'Drone inspecting a substation', nature: 'Western Ghats nature' };
const PL = Object.keys(PLACES), OLD = Object.keys(SCENES);
const NEAR = { substation: 'khandala', drone: 'khandala', river: 'bhigwan', wind: 'chalkewadi', thermal: 'chandrapur', hydro: 'koyna', solar: 'sakri', nature: 'bhandardara', patriotic: 'dabhol' };   // the evening view of a daytime scene
const evening = () => document.documentElement.dataset.theme === 'dark';
const svg = (k) => PLACES[k] ? placeSVG(k, evening()) : evening() ? placeSVG(NEAR[k], true) : `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${SCENES[k]}">${S[k]()}</svg>`;

let band, layers, cur = -1, timer, mode;
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches && document.documentElement.dataset.thMotion !== 'on' || document.documentElement.dataset.thMotion === 'none';
function playState() { band?.classList.toggle('still', still()); band?.classList.toggle('paused', document.hidden); band?.querySelectorAll('svg').forEach(s => { try { (still() || document.hidden) ? s.pauseAnimations() : s.unpauseAnimations(); } catch (e) { /* old browser */ } }); }
// the page takes its colours from the scene playing: sky at the top fading into the page, ground colour as a quiet accent,
// text ink chosen for contrast on that ground
const rgb = (c) => { const x = document.createElement('canvas').getContext('2d'); x.fillStyle = '#000'; x.fillStyle = c; const h = x.fillStyle; if (h[0] === '#') return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const m = h.match(/[\d.]+/g) || [0, 0, 0]; return m.slice(0, 3).map(Number); };
const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
function tint(top, bot, layer) {
  const R = document.documentElement, fills = [...layer.querySelectorAll('rect[fill], path[fill]')].map(e => e.getAttribute('fill')).filter(f => f && f[0] === '#');
  const ground = fills.at(-1) || bot;
  R.style.setProperty('--sc-top', top); R.style.setProperty('--sc-bot', bot); R.style.setProperty('--sc-ground', ground);
  R.style.setProperty('--sc-ink', lum(rgb(bot)) > .35 ? '#14213D' : '#F4F7FB');
  R.style.setProperty('--sc-gink', lum(rgb(ground)) > .35 ? '#14213D' : '#F4F7FB');
}
function show(k) {
  const next = layers[(cur + 1) % 2]; cur = (cur + 1) % 2;
  next.innerHTML = svg(k); next.dataset.scene = k;
  { const p = PLACES[PLACES[k] ? k : evening() ? NEAR[k] : '']; band.querySelector('.scene-n').innerHTML = p ? `<b>${p[0]}</b><i> · ${p[1]}</i>` : `<b>${SCENES[k]}</b>`; }
  { const st = [...next.querySelectorAll('linearGradient')[0]?.querySelectorAll('stop') || []].map(x => x.getAttribute('stop-color')); if (st.length) { band.style.setProperty('--sky', `linear-gradient(${st[0]}, ${st.at(-1)})`); tint(st[0], st.at(-1), next); } }
  requestAnimationFrame(() => { layers.forEach(l => l.classList.toggle('on', l === next)); });
  playState();
}
function apply() {
  const m = document.documentElement.dataset.thScene || 'cycle';
  const now = m + evening(); if (now === mode) return; mode = now; clearInterval(timer);
  document.documentElement.classList.toggle('has-scene', m !== 'none');
  if (m === 'none') { band.hidden = true; return; }
  band.hidden = false;
  if (m === 'cycle') {
    const ORDER = evening() ? PL : [...PL, ...OLD]; let i = Math.floor(Math.random() * PL.length); show(ORDER[i]);
    if (!still()) timer = setInterval(() => { if (!document.hidden) { i = (i + 1) % ORDER.length; show(ORDER[i]); } }, 20000);
  } else show(SCENES[m] || PLACES[m] ? m : 'khandala');
}
export function initScenes() {
  const main = document.querySelector('main.main'); if (!main || band) return;
  band = document.createElement('div'); band.className = 'scene-band'; band.setAttribute('aria-hidden', 'true');
  band.innerHTML = '<div class="scene-l"></div><div class="scene-l"></div><span class="scene-n"></span>';
  const view = main.querySelector(':scope > .view, :scope > #view'); main.insertBefore(band, view || main.firstChild);  /* full-width banner above the page, at the landscape's own proportions */ layers = [...band.querySelectorAll('.scene-l')];   // a strip above the page's content
  apply();
  new MutationObserver(() => { apply(); playState(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-th-scene', 'data-th-motion', 'data-theme'] });
  document.addEventListener('visibilitychange', playState);
}
