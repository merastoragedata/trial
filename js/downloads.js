// Downloads page: pick tests, bays / equipment and a period, then save the results as
// an Excel workbook (one sheet per test) or a PDF (one table per test). Values are the
// same records, columns and decimals as the detailed results tables on the test pages.
import { DB, TESTS, unitName, bayLabel, bayTitle, isTF, fmt, fmtDate, sortUnits, done, bay2 } from './data.js?v=20261230.0759';
import { pendingData, keyText, PEND_INTRO, EYE } from './pages.js?v=20261230.0759';
import { NOUN, remOn, cellSev, LIMS } from './results.js?v=20261230.0759';
import { oltcHeld, oltcRemark } from './rules.js?v=20261230.0759';
import { model, COLS, fullName, curFY, fyRange, prevFY, nextFY, progress } from './results.js?v=20261230.0759';
import { esc, $, $$, modal, thirds, tickTxt } from './ui.js?v=20261230.0759';
import { blankXlsx } from './xtests.js?v=20261230.0759';
import { XL, saveBook, addSheet, zebra, pdfDoc, heading, table, band, part, phBand, phCell, fontFor, XFILL, footer, say, BW, orientPicker, wireOrient, pdfPreview } from './xport.js?v=20261230.0759';
import { elemDue, lastRowDate } from './rules.js?v=20261230.0759';

const TK = () => Object.keys(TESTS);
const SEL = { tests: null, units: null, period: 'all', from: '', to: '', latest: false, withFY: false, prog: true, det: true };
const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const plain = (s) => String(s).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const loadScript = (src) => ((window.__ls ||= {})[src] ||= new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => { delete window.__ls[src]; s.remove(); rej(new Error('Could not load ' + src)); }; document.head.appendChild(s); }));

// equipment that has at least one element in any test, grouped for the picker
function allUnits() {
  const set = new Set();
  for (const t of TK()) for (const U of model(t).units) set.add(U.u);
  return [...set].sort(sortUnits);
}
// short bay / equipment name for the picker: "404 · Girawali 1", "ICT 1" (full name on hover and in the files)
export { abbr } from './data.js?v=20261230.0759';
import { abbr } from './data.js?v=20261230.0759';
const GROUP = (u) => isTF(u) ? 'tf' : String(u).startsWith('4') ? '400' : String(u).startsWith('2') ? '220' : 'oth';
const GLABEL = { tf: 'Transformers & reactor', '400': '400 kV bays', '220': '220 kV bays', oth: 'Other equipment' };

function period() {
  if (SEL.period === 'fy') { const [a, b] = fyRange(curFY()); return [iso(a), iso(b)]; }
  if (SEL.period === 'fy2') { const [a] = fyRange(prevFY(curFY())), [, b] = fyRange(curFY()); return [iso(a), iso(b)]; }
  if (SEL.period === 'range') return [SEL.from || '0000-01-01', SEL.to || '9999-12-31'];
  return ['0000-01-01', '9999-12-31'];
}
const PLAB = () => ({ all: 'Complete history', fy: `FY ${curFY()}`, fy2: `FY ${prevFY(curFY())} and FY ${curFY()}`, range: `${SEL.from ? fmtDate(SEL.from) : 'start'} to ${SEL.to ? fmtDate(SEL.to) : 'today'}` })[SEL.period];

// the rows to export: per test → per equipment → per element → rows (sheet order)
function collect(rng, latest = SEL.latest) {
  const [from, to] = rng || period(), out = [];
  for (const t of TK().filter(t => SEL.tests.has(t))) {
    const units = [];
    for (const U of model(t).units) {
      if (!SEL.units.has(U.u)) continue;
      const es = [];
      for (const e of U.es) {
        let rows = e.rows.filter(r => !r.excluded && r.date >= from && r.date <= to);
        if (latest) { const L = rows.filter(done).at(-1); rows = L ? rows.filter(r => r.date === L.date && done(r)) : []; }
        if (rows.length) es.push({ e, rows });
      }
      if (es.length) units.push({ u: U.u, es });
    }
    if (units.length) out.push({ t, units, n: units.reduce((a, x) => a + x.es.reduce((b, y) => b + y.rows.length, 0), 0) });
  }
  return out;
}
const cellV = (r, c) => c.k === 'mode' ? (r.mode || 'UST') : c.k === 'season' ? (r.season || '') : c.k === 'pos' ? (r.pos || '') : r.v[c.k];
// Only the columns that hold a value somewhere in this report: blank instrument columns are left out.
const usedCols = (d) => COLS[d.t].filter(c => d.units.some(U => U.es.some(e => e.rows.some(r => { const v = cellV(r, c); return v != null && v !== ''; }))));
const head = (t, cols = COLS[t]) => ['Date of test', ...cols.map(c => plain(c.label)), ...(remOn(t) ? ['Remarks'] : [])];
// one equipment's rows, the way an engineer reads them: part by part (HV, IV, LV bushings …), then R / Y / B
const PHO = { R: 0, Y: 1, B: 2, N: 3 };
function parts(t, U) {
  const m = new Map();
  for (const { e, rows } of U.es) {
    const a = e.sub.split('|')[0], ph = /^[RYBN]$/.test(a) ? a : '', nm = fullName(t, U.u, e.sub, true).replace(/^[RYB]ph,\s*/, '');
    if (!m.has(nm)) m.set(nm, []);
    for (const r of rows) m.get(nm).push({ ph, r });
  }
  return [...m].map(([nm, L]) => [nm, L.sort((x, y) => (PHO[x.ph] ?? 4) - (PHO[y.ph] ?? 4) || x.r.date.localeCompare(y.r.date))]);
}
// a part's rows split by phase: [[ph, rows]], phases in R, Y, B, N order ('' when the element has no phase)
const byPhase = (L) => { const m = new Map(); for (const x of L) { if (!m.has(x.ph)) m.set(x.ph, []); m.get(x.ph).push(x.r); } return [...m]; };
const PHN = { R: 'R phase', Y: 'Y phase', B: 'B phase', N: 'Neutral' };
const short = (u) => isTF(u) ? abbr(u) : `Bay ${abbr(u)}`;
const phTitle = (u, nm, ph) => `${short(u)} · ${nm} · ${PHN[ph]}`;
// a row with no reading at all (an empty template line) is left out of the report
const hasVal = (r, cols) => cols.some(c => !c.txt && r.v[c.k] != null && r.v[c.k] !== '');
const unitHead = (u, P) => isTF(u) || P.length > 1 ? unitName(u) : `${unitName(u)} — ${P[0][0]}`;
const SUBT = () => `${DB.site.substation.name} · ${PLAB()}${SEL.latest ? ' · latest test of each element' : ''}`;

// ------------------------------------------------------------------ Excel
const DLI = '<svg viewBox="0 0 24 24" aria-hidden="true" class="ic-eye"><path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19h14"/></svg>';
// save, or show the very same file in the preview
const finish = (pdf, name, pv) => pv ? pdfPreview(pdf, pv, name, modal) : pdf.save(name);
async function toExcel(data) {
  const X = await XL(), wb = X.utils.book_new(), site = DB.site.substation;
  const I = [{ r: 'title', v: [`${site.name} · ${site.org} — diagnostic test results`] }, { r: 'sub', v: [`${PLAB()}${SEL.latest ? ' · latest test of each element only' : ''} · ${fmtDate(iso(new Date()))}`] }, { r: 'blank', v: [] },
    { r: 'head', v: ['Test', 'Sheet', 'Bays / equipment'] }];
  data.forEach(d => I.push({ r: 'body', v: [TESTS[d.t].name, TESTS[d.t].short, d.units.map(U => isTF(U.u) ? unitName(U.u) : abbr(U.u)).join(', ')], a: ['l', 'l', 'l'] }));
  addSheet(X, wb, 'Contents', zebra(I), { min: [30, 14, 40], max: [40, 16, 90] });
  for (const d of data) {
    const cols = usedCols(d), H = head(d.t, cols), n = H.length, R = [{ r: 'title', v: [TESTS[d.t].name] }, { r: 'sub', v: [SUBT()] }, { r: 'blank', v: [] }, { r: 'head', v: H }];
    const z = ['dd-mmm-yyyy', ...cols.map(c => c.txt ? '' : c.dp ? '0.' + '0'.repeat(c.dp) : '0'), ''];
    for (const U of d.units) { const P = parts(d.t, U); R.push({ r: 'group', v: [unitHead(U.u, P)] });
      for (const [nm, L] of P) for (const [ph, rows] of byPhase(L)) {
        if (ph) R.push({ r: 'part', v: [phTitle(U.u, nm, ph, P)], ph }); else if (P.length > 1 || isTF(U.u)) R.push({ r: 'part', v: [nm] });
        for (const r of rows.filter(r => hasVal(r, cols))) { const sv = cols.map(c => c.txt ? '' : cellSev(d.t, c.k, cellV(r, c), r));
          R.push({ r: 'body', v: [new Date(r.date + 'T00:00:00'), ...cols.map(c => { const v = cellV(r, c); return v == null || v === '' ? '' : v; }), ...(remOn(d.t) ? [r.rem || ''] : [])], z,
            a: ['c', ...cols.map(c => c.txt ? 'l' : 'c'), 'l'], b: [false, ...sv.map(Boolean)], f: ['', ...sv.map(v => XFILL[v] || '')] }); } } }
    addSheet(X, wb, TESTS[d.t].short, zebra(R), { cols: n, min: [13, ...cols.map(() => 8), 30], max: [14, ...cols.map(() => 15), 60], filter: false });
  }
  saveBook(X, wb, `Karjat_Diagnostic_Results_${iso(new Date())}.xlsx`);
}

// ------------------------------------------------------------------ PDF
const newPdf = () => pdfDoc();
async function resultsTable(pdf, d, title, sub, foot) {
  const y = heading(pdf, title, sub);
  const cols = usedCols(d), H = head(d.t, cols), n = H.length, body = [], bands = new Set();
  for (const U of d.units) {
    const P = parts(d.t, U); bands.add(body.length); body.push(band(unitHead(U.u, P), n));
    for (const [nm, L] of P) for (const [ph, rows] of byPhase(L)) {
      if (ph) { bands.add(body.length); body.push(phBand(phTitle(U.u, nm, ph, P), ph, n)); } else if (P.length > 1 || isTF(U.u)) { bands.add(body.length); body.push(part(nm, n)); }
      for (const r of rows.filter(r => hasVal(r, cols))) body.push([r.ses ? `${fmtDate(r.date)}\n${r.ses}` : fmtDate(r.date), ...cols.map(c => { const v = cellV(r, c), tx = c.txt ? (v || '') : v == null ? '' : fmt(v, c.dp), sv = c.txt ? '' : cellSev(d.t, c.k, v, r);
        return sv && BW.flag[sv] ? { content: tx, styles: { fillColor: BW.flag[sv], fontStyle: 'bold', textColor: BW.bad } } : tx; }), ...(remOn(d.t) ? [{ content: r.rem || '', styles: { halign: 'left', fontSize: 7.4 } }] : [])]);
    }
  }
  // columns sized by their content; fewer columns get a larger type so the page is used, not left empty
  const k = cols.length, fs = k <= 5 ? 10.6 : k <= 8 ? 9.8 : k <= 11 ? 9.2 : k <= 14 ? 8.6 : 7.8;
  const colStyles = { 0: { cellWidth: 23 } }; if (remOn(d.t)) colStyles[n - 1] = { cellWidth: Math.max(34, 277 - 23 - k * 15), halign: 'left' };
  const opt = { head: [H], startY: y, styles: { fontSize: fs, cellPadding: { top: 1.3, bottom: 1.3, left: 1.4, right: 1.4 } }, columnStyles: colStyles };
  opt.rowPageBreak = 'avoid';
  table(pdf, { ...opt, body: await keepWithNext(pdf, opt, body, bands, n), didDrawPage: foot });
}
// A heading row (equipment, part or phase) never stands alone at the foot of a page: the table is laid
// out on a scratch copy, and a blank spacer pushes any stranded heading (with its rows) to the next page.
async function keepWithNext(pdf, opt, body, bands, n) {
  // rows never split across pages (rowPageBreak 'avoid'), so their heights from one scratch layout give the exact pagination
  const land = pdf.PW > pdf.PH, scratch = await pdfDoc(land ? 'landscape' : 'portrait'), bottom = pdf.PH - 12, top = 14;
  const h = [], hd = { h: 0 };
  table(scratch, { ...opt, body, didDrawCell: (c) => { if (c.column.index !== 0) return; if (c.section === 'head') hd.h = c.row.height; else if (c.section === 'body' && h[c.row.index] == null) h[c.row.index] = c.row.height; } });
  const out = []; let y = opt.startY + hd.h;
  for (let i = 0; i < body.length; i++) {
    if (bands.has(i) && (i === 0 || !bands.has(i - 1))) {            // start of a run of headings: keep it with two rows below
      let j = i; while (bands.has(j + 1)) j++;
      let need = 0, k = i, rows = 0; for (; k < body.length && (k <= j || rows < 2) && !(k > j && bands.has(k)); k++) { need += h[k] || 0; if (k > j) rows++; }
      if (y + need > bottom && y > top + hd.h + 1) { const gap = bottom - y - 0.4; if (gap > 0.5) out.push([{ content: '', colSpan: n, styles: { minCellHeight: gap, fillColor: [255, 255, 255], lineColor: [255, 255, 255], lineWidth: 0, cellPadding: 0 } }]); y = top + hd.h; }
    }
    if (y + (h[i] || 0) > bottom) y = top + hd.h;
    out.push(body[i]); y += h[i] || 0;
  }
  return out;
}
// ---------------------------------------------------------------- trend graphs: one key parameter per test
const KEYG = { bushing: ['tand20', 'Corrected tan δ at 20 °C', '%', 3], winding: ['tand20', 'Corrected tan δ at 20 °C', '%', 3], ct: ['tand20', 'Corrected tan δ at 20 °C', '%', 3],
  cb_crm: ['R', 'Contact resistance', 'µΩ', 1], cb_timing: ['open1', 'Trip time, coil 1', 'ms', 1], sf6: ['ppm', 'Moisture in SF6', 'ppm', 0], la: ['Icorr', 'Resistive leakage current (Icorr)', 'µA', 0], dga: ['TDCG', 'Total dissolved combustible gas', 'ppm', 0] };
const ZONE = { ok: [226, 243, 228], watch: [255, 240, 196], alert: [251, 214, 204], critical: [243, 182, 170] };
const MARK = { R: 'circle', Y: 'square', B: 'triangle' };
const SER2 = [[30, 90, 184], [176, 96, 0], [90, 90, 90], [120, 50, 150]];
function limitsOf(t, k, u, nm) { const L = LIMS(t, k, u, /OLTC/.test(nm) ? 'OLTC' : '') || []; return L.length ? L : t === 'sf6' ? [{ y: 1700, sev: 'alert' }] : []; }
function trendGroups(d) {
  const [k] = KEYG[d.t] || [], out = []; if (!k) return out;
  for (const U of d.units) for (const [nm, L] of parts(d.t, U)) {
    const m = new Map();
    for (const { ph, r } of L) { const v = r.v[k]; if (v == null || !Number.isFinite(+v)) continue; const key = d.t === 'dga' && r.pos ? r.pos : ph || nm; if (!m.has(key)) m.set(key, { ph, pts: [] }); m.get(key).pts.push([r.date, +v]); }
    if (m.size) out.push({ u: U.u, title: `${short(U.u)} · ${nm}`, nm, series: [...m].map(([name, x]) => ({ name: /^[RYBN]$/.test(name) ? PHN[name] : name, ...x })) });
  }
  return out;
}
function marker(pdf, kind, x, y, r) {
  if (kind === 'square') pdf.rect(x - r, y - r, 2 * r, 2 * r, 'FD');
  else if (kind === 'triangle') pdf.triangle(x, y - r * 1.2, x - r * 1.1, y + r * 0.8, x + r * 1.1, y + r * 0.8, 'FD');
  else if (kind === 'diamond') pdf.lines([[r, r], [-r, r], [-r, -r]], x, y - r, [1, 1], 'FD', true);
  else pdf.circle(x, y, r, 'FD');
}
function drawTrend(pdf, X, Y, W, H, g, t) {
  const [k, , unit, dp] = KEYG[t], lims = limitsOf(t, k, g.u, g.nm);
  g.series.forEach((s, i) => { s.c = BW.line[s.ph] || SER2[i % SER2.length]; });
  pdf.setDrawColor(...BW.rule); pdf.setLineWidth(0.2); pdf.setLineDashPattern([], 0); pdf.roundedRect(X, Y, W, H, 1.6, 1.6, 'S');
  const ttl = `${g.title} (${unit})`; pdf.setFont(fontFor(ttl), 'bold'); pdf.setFontSize(10); const ttw = pdf.getTextWidth(ttl);
  pdf.setFont('os', 'normal'); pdf.setFontSize(8.2); const lgw = g.series.reduce((a, s) => a + pdf.getTextWidth(s.name) + 7, 0);
  const two = ttw + lgw + 10 > W, ly = two ? Y + 10 : Y + 5.4;
  say(pdf, ttl, X + 3, Y + 5.4, { size: 10, bold: true });
  let lx = X + W - 3;
  [...g.series].reverse().forEach((s) => { const c = s.c; pdf.setFont(fontFor(s.name), 'normal'); pdf.setFontSize(8.2); const tw = pdf.getTextWidth(s.name);
    say(pdf, s.name, lx, ly, { size: 8.2, align: 'right', color: [40, 40, 40] }); pdf.setDrawColor(...c); pdf.setFillColor(...c); marker(pdf, MARK[s.ph] || 'diamond', lx - tw - 2.4, ly - 1, 0.9); lx -= tw + 7; });
  const vals = g.series.flatMap(s => s.pts.map(p => p[1])), mx = Math.max(...vals.map(Math.abs)), near = lims.filter(l => Math.abs(l.y) <= Math.max(mx * 2.5, 1e-9));
  const T3 = thirds(vals, near.map(l => l.y), false, true); if (!T3) return;
  const pL = X + 15, pR = X + W - 16, pT = Y + (two ? 14 : 9.5), pB = Y + H - 9, lo = T3.lo, hi = T3.hi;
  const yv = (v) => pB - (Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo) * (pB - pT);
  // limits as colour only: green within, amber watch, red beyond (below a lower limit too)
  const up = lims.filter(l => !l.lo).sort((a, b) => a.y - b.y), dn = lims.filter(l => l.lo);
  if (lims.length) {
    const zs = [{ a: dn.length ? Math.max(...dn.map(l => l.y)) : lo, b: up.length ? up[0].y : hi, c: ZONE.ok }];
    up.forEach((l, i) => zs.push({ a: l.y, b: up[i + 1]?.y ?? hi, c: ZONE[l.sev] || ZONE.alert }));
    dn.forEach(l => zs.push({ a: lo, b: l.y, c: ZONE[l.sev] || ZONE.alert }));
    for (const z of zs) { const a = Math.max(lo, z.a), b = Math.min(hi, z.b); if (b <= a) continue; pdf.setFillColor(...z.c); pdf.rect(pL, yv(b), pR - pL, yv(a) - yv(b), 'F'); }
  }
  // y grid in thirds of the normal value, labels kept at least 4 mm apart
  let ticks = T3.ticks.slice(); while (ticks.length > 3 && (pB - pT) / (ticks.length - 1) < 4.2) ticks = ticks.filter((v, i, a) => i % 2 === 0 || i === a.length - 1);
  pdf.setLineWidth(0.15);
  for (const v of ticks) { const yy = yv(v); pdf.setDrawColor(150, 160, 172); pdf.setLineDashPattern([0.6, 0.8], 0); pdf.line(pL, yy, pR, yy); say(pdf, tickTxt(v), pL - 1.6, yy + 1.1, { size: 7.4, align: 'right', color: BW.soft }); }
  pdf.setLineDashPattern([], 0); pdf.setDrawColor(90, 98, 110); pdf.setLineWidth(0.25); pdf.line(pL, pT, pL, pB); pdf.line(pL, pB, pR, pB);
  // x: test dates, labels thinned to fit
  const ds = [...new Set(g.series.flatMap(s => s.pts.map(p => p[0])))].sort(), t0 = +new Date(ds[0]), t1 = +new Date(ds.at(-1));
  const xv = (dt) => t1 === t0 ? (pL + pR) / 2 : pL + 4 + (+new Date(dt) - t0) / (t1 - t0) * (pR - pL - 8);
  const lab = (dt) => new Date(dt).toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });
  let lastX = -1e9; const xs = ds.map(xv);
  ds.forEach((dt, i) => { const x = xs[i]; if (x - lastX < 12 && i !== ds.length - 1) return; if (i === ds.length - 1 && x - lastX < 12 && lastX > 0) return; lastX = x; pdf.setDrawColor(90, 98, 110); pdf.line(x, pB, x, pB + 1); say(pdf, lab(dt), x, pB + 4.2, { size: 7.4, align: 'center', color: BW.soft }); });
  // series: line + shape markers (shapes tell phases apart in black and white)
  const ends = [];
  g.series.forEach((s) => { const c = s.c, P = s.pts.slice().sort((a, b) => a[0].localeCompare(b[0]));
    pdf.setDrawColor(...c); pdf.setLineWidth(0.55); for (let j = 1; j < P.length; j++) pdf.line(xv(P[j - 1][0]), yv(P[j - 1][1]), xv(P[j][0]), yv(P[j][1]));
    pdf.setLineWidth(0.25); pdf.setFillColor(...c); P.forEach(p => marker(pdf, MARK[s.ph] || 'diamond', xv(p[0]), yv(p[1]), 0.95));
    const L = P.at(-1); ends.push({ x: xv(L[0]), y: yv(L[1]), txt: fmt(L[1], dp), c }); });
  // latest value of each line at the right edge, pushed apart so no two overlap
  ends.sort((a, b) => a.y - b.y); for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 3.4) ends[i].y = ends[i - 1].y + 3.4;
  const over = ends.length ? ends.at(-1).y - pB : 0; if (over > 0) ends.forEach(e => e.y -= over);
  ends.forEach(e => say(pdf, e.txt, pR + 1.8, e.y + 1.1, { size: 7.8, bold: true, color: e.c }));
}
function trendPages(pdf, d, foot) {
  const G = trendGroups(d); if (!G.length) return;
  const [, label] = KEYG[d.t], land = pdf.PW > pdf.PH, C = land ? 2 : 1, RW = land ? 2 : 3, per = C * RW;
  for (let i = 0; i < G.length; i += per) {
    pdf.addPage();
    let y = heading(pdf, `${TESTS[d.t].name} · trend: ${label}`, `${DB.site.substation.name} · one graph per bay / equipment part, one line per phase · y axis in thirds of the normal value`);
    // colour key of the shaded zones
    let kx = 14; for (const [c, txt] of [[ZONE.ok, 'within limit'], [ZONE.watch, 'watch'], [ZONE.alert, 'beyond limit']]) { pdf.setFillColor(...c); pdf.setDrawColor(...BW.rule); pdf.rect(kx, y - 2.6, 6, 3.2, 'FD'); say(pdf, txt, kx + 7.5, y, { size: 8.4, color: BW.soft }); pdf.setFont('os', 'normal'); pdf.setFontSize(8.4); kx += 12 + pdf.getTextWidth(txt); }
    y += 4;
    const chunk = G.slice(i, i + per), rows = Math.ceil(chunk.length / C), cols = chunk.length === 1 ? 1 : C, gap = 5;
    const h = (pdf.PH - y - 12 - (rows - 1) * gap) / rows, w = (pdf.PW - 20 - (cols - 1) * gap) / cols;   // fewer graphs on a page get the height
    chunk.forEach((g, j) => drawTrend(pdf, 10 + (j % cols) * (w + gap), y + Math.floor(j / cols) * (h + gap), w, h, g, d.t));
    foot();
  }
}
const ftr = (pdf, txt) => footer(pdf, `${txt} · ${DB.site.substation.name}`);
async function toPdf(data, pv) {
  const pdf = await newPdf(), site = DB.site.substation;
  for (const [i, d] of data.entries()) {
    if (i) pdf.addPage();
    await resultsTable(pdf, d, TESTS[d.t].name, SUBT(), ftr(pdf, TESTS[d.t].short));
    trendPages(pdf, d, ftr(pdf, `${TESTS[d.t].short} · trend`));
  }
  finish(pdf, `Karjat_Diagnostic_Results_${iso(new Date())}.pdf`, pv);
}

// Complete test report: for each selected test — the FY progress page, then the detailed
// test results (period of step 3), then, only when ticked, the test results in this FY.
function progressPage(pdf, t) {
  const fy = curFY(), pr = progress(t, model(t), fy), site = DB.site.substation, rows = pr.rows.filter(r => SEL.units.has(r.u));
  const y = heading(pdf, `${TESTS[t].name} · progress in FY ${fy}`, `${site.name} · ${site.org} · whole-test target ${pr.T.target} of ${pr.T.pop} (${pr.T.override ? 'declared by admin' : 'one more than half the population'}) · tested ${pr.T.prog}${pr.T.pct != null ? ` · ${pr.T.pct} %` : ''}`);
  const tot = (k) => rows.reduce((a, r) => a + (r[k] || 0), 0), T = tot('target'), P = tot('prog');
  const body = rows.map(r => [unitName(r.u), r.pop, r.target, r.prog, r.pct == null ? '—' : `${r.pct} %`, r.last ? fmtDate(r.last) : 'never tested', r.next ? fmtDate(r.next) : '—']);
  body.push([{ content: 'Total (selected bays & equipment)', styles: { fontStyle: 'bold', halign: 'left', fillColor: BW.group } }, ...[tot('pop'), T, P, T ? `${Math.min(100, Math.round(P / T * 100))} %` : '—', '', ''].map(v => ({ content: v, styles: { fontStyle: 'bold', fillColor: BW.group } }))]);
  const rh = Math.max(7, Math.min(15, (pdf.PH - y - 18) / (body.length + 1.4))), pfs = Math.max(9.4, Math.min(13, rh * 1.05));
  table(pdf, { head: [['Bay / equipment', 'Population', 'Target this FY', 'Tested this FY', 'Progress', 'Last tested', 'Next due']], body, startY: y, styles: { fontSize: pfs, minCellHeight: rh }, headStyles: { fontSize: Math.min(12, pfs), minCellHeight: Math.min(12, rh) },
    columnStyles: { 0: { cellWidth: 105, halign: 'left' } }, didDrawPage: ftr(pdf, `${TESTS[t].short} · progress`) });
}
async function toFullPdf(pv) {
  const pdf = await newPdf(), site = DB.site.substation, fy = curFY(), [a, b] = fyRange(fy);
  const det = SEL.det ? collect(period(), SEL.latest) : [], inFY = SEL.withFY ? collect([iso(a), iso(b)], false) : [];
  const ts = TK().filter(t => SEL.tests.has(t)); let first = true;
  for (const t of ts) {
    const add = () => { if (!first) pdf.addPage(); first = false; };
    if (SEL.prog) { add(); progressPage(pdf, t); }
    const d = det.find(x => x.t === t);
    if (d) { add(); await resultsTable(pdf, d, `${TESTS[t].name} · detailed test results`, SUBT(), ftr(pdf, `${TESTS[t].short} · detailed results`)); trendPages(pdf, d, ftr(pdf, `${TESTS[t].short} · trend`)); }
    const f = inFY.find(x => x.t === t);
    if (SEL.withFY) { add(); if (f) await resultsTable(pdf, f, `${TESTS[t].name} · test results in FY ${fy}`, `${site.name} · ${fmtDate(iso(a))} to ${fmtDate(iso(b))}`, ftr(pdf, `${TESTS[t].short} · FY ${fy}`));
      else { const y = heading(pdf, `${TESTS[t].name} · test results in FY ${fy}`, site.name); say(pdf, 'No tests of the selected bays and equipment in this FY yet.', 10, y + 6, { size: 11 }); ftr(pdf, `${TESTS[t].short} · FY ${fy}`)(); } }
  }
  finish(pdf, `Karjat_Complete_Test_Report_${iso(new Date())}.pdf`, pv);
  return ts.length;
}

// ------------------------------------------------------------------ page
export function downloadsPage(mount, headFn) {
  const units = allUnits();
  if (!SEL.tests) SEL.tests = new Set(TK());
  if (!SEL.units) SEL.units = new Set(units);
  const groups = ['tf', '400', '220', 'oth'].map(g => [g, units.filter(u => GROUP(u) === g)]).filter(([, us]) => us.length);
  const chk = (attr, val, on, label, sub = '', tip = '') => `<label class="dl-chk ${on ? 'on' : ''}" ${tip ? `title="${esc(tip)}"` : ''}><input type="checkbox" ${attr}="${esc(val)}" ${on ? 'checked' : ''}><span class="box" aria-hidden="true"></span><span class="lb"><b>${label}</b>${sub ? `<small>${sub}</small>` : ''}</span></label>`;
  const tab = SEL.tab || 'res';
  mount.innerHTML = `<header class="pg2-hd"><div><div class="eyebrow">Downloads</div><h1>Downloads</h1><p class="pg2-lede">Test results for any tests, bays and period, the upcoming outage list, and blank record formats. Every PDF can be previewed exactly as it will download.</p></div></header>
  <div class="xp-bar2 dl2-bar"><div class="xp-seg dl2-tabs" role="tablist">${[['res', 'Test results'], ['out', 'Outages'], ['reg', 'Registers & formats']].map(([k, l]) => `<button role="tab" data-dtab="${k}" aria-pressed="${tab === k}" aria-selected="${tab === k}">${l}</button>`).join('')}</div></div>
  <div class="dl dl2">
    <div class="dl2-p" data-panel="out" ${tab === 'out' ? '' : 'hidden'}>${outageBlock()}</div>
    <div class="dl2-p dl2-grid" data-panel="res" ${tab === 'res' ? '' : 'hidden'}><div class="dl2-build">
    <section class="card dl-step"><div class="dl-n">1</div><div class="dl-b">
      <div class="dl-h"><h2>Tests</h2><div class="dl-q"><button class="btn sm" data-all="t">Select all</button><button class="btn sm ghost" data-none="t">Clear</button></div></div>
      <div class="dl-grid t">${TK().map(t => chk('data-t', t, SEL.tests.has(t), esc(TESTS[t].name), esc(TESTS[t].eq))).join('')}</div></div></section>
    <section class="card dl-step"><div class="dl-n">2</div><div class="dl-b">
      <div class="dl-h"><h2>Bays &amp; equipment</h2><div class="dl-q"><button class="btn sm" data-all="u">Select all</button><button class="btn sm ghost" data-none="u">Clear</button></div></div>
      ${groups.map(([g, us]) => `<div class="dl-g"><div class="dl-gh"><b>${GLABEL[g]}</b><span class="dim">${us.length}</span><button class="btn xs ghost" data-grp="${g}">${us.every(u => SEL.units.has(u)) ? 'Clear group' : 'Select group'}</button></div>
        <div class="dl-grid u">${us.map(u => chk('data-u', u, SEL.units.has(u), esc(abbr(u)), '', unitName(u))).join('')}</div></div>`).join('')}</div></section>
    <section class="card dl-step"><div class="dl-n">3</div><div class="dl-b">
      <div class="dl-h"><h2>Period</h2></div>
      <div class="seg dl-seg">${[['all', 'Complete history'], ['fy', `This FY (${curFY()})`], ['fy2', 'Last 2 FYs'], ['range', 'Between dates']].map(([k, l]) => `<button class="${SEL.period === k ? 'on' : ''}" data-p="${k}">${l}</button>`).join('')}</div>
      <div class="dl-range ${SEL.period === 'range' ? '' : 'hide'}"><label>From <input type="date" data-from value="${SEL.from}"></label><label>To <input type="date" data-to value="${SEL.to}"></label></div>
      <label class="dl-chk dl-latest ${SEL.latest ? 'on' : ''}"><input type="checkbox" data-latest ${SEL.latest ? 'checked' : ''}><span class="box" aria-hidden="true"></span><span class="lb"><b>Latest test of each element only</b><small>otherwise every test in the period</small></span></label></div></section>
    </div><aside class="dl2-side">
    <section class="card dl-go"><h2 class="dl2-sh">Your selection</h2><div class="dl-sum" id="dlSum"></div>${orientPicker()}
      <div class="dl2-btns"><button class="btn" data-go="pv">${EYE}Preview PDF</button><button class="btn" data-go="xlsx">${DLI}Excel</button><button class="btn pri" data-go="pdf">${DLI}PDF</button></div>
      <div class="dl-msg" id="dlMsg" role="status" aria-live="polite"></div></section>
    <section class="card dl-go dl-full"><div class="dl-fh"><h2>Complete test report <span class="fi-tag">PDF</span></h2>
      <p class="dl-fsub">One PDF for the tests and bays chosen on the left. Pick what goes in, in this order, for each test:</p>
      <div class="dl-parts">${[['prog', `Progress in FY ${curFY()}`, 'target, tested and progress per bay / equipment'], ['det', 'Detailed test results', 'for the period chosen in step 3'], ['withFY', `Test results in FY ${curFY()}`, 'every test done this FY']].map(([k, l, h], i) => `<label class="dl-chk ${SEL[k] ? 'on' : ''}"><input type="checkbox" data-part="${k}" ${SEL[k] ? 'checked' : ''}><span class="box" aria-hidden="true"></span><span class="lb"><b>${i + 1}. ${l}</b><small>${h}</small></span></label>`).join('')}</div></div>
      <div class="dl2-btns"><button class="btn" data-full="pv">${EYE}Preview</button><button class="btn" data-full="pdf">${DLI}Download complete report</button></div>
      <div class="dl-msg" id="dlMsg2" role="status" aria-live="polite"></div></section>
    </aside></div>
    <div class="dl2-p" data-panel="reg" ${tab === 'reg' ? '' : 'hidden'}>
    <section class="card dl-go dl-full"><div class="dl-fh"><h2>Equipment registers and record formats</h2>
      <ul class="dl-reg dl2-reg"><li><a class="btn" href="docs/Karjat_Bushing_Details.xlsx" download>${DLI}Bushing details</a><small>every ICT and reactor bushing: position, serial number (corrected from the factory reports), make, type and ratings</small></li>
      <li><button class="btn" data-blankx>${DLI}Blank formats for additional tests</button><small>one sheet per test shown at this substation: CVT / PT tan δ, CB DCRM, battery capacity, earth resistance, OLTC continuity, DFR, excitation current, IR / PI</small></li></ul></div></section>
  </div></div>`;
  const sum = () => {
    const d = collect(), n = d.reduce((a, x) => a + x.n, 0);
    $('#dlSum', mount).innerHTML = `<div><span>Tests</span><b>${SEL.tests.size} / ${TK().length}</b></div><div><span>Bays &amp; equipment</span><b>${SEL.units.size} / ${units.length}</b></div><div><span>Period</span><b>${esc(PLAB())}</b></div><div><span>Rows to download</span><b class="num">${n.toLocaleString('en-IN')}</b></div>`;
    $$('[data-go]', mount).forEach(b => b.disabled = !n); const fb = $('[data-full]', mount); if (fb) fb.disabled = !SEL.tests.size || !SEL.units.size; $$('[data-full]', mount).forEach(x => x.disabled = !SEL.tests.size || !SEL.units.size || !(SEL.prog || SEL.det || SEL.withFY));
    return d;
  };
  const sync = () => { $$('.dl-chk', mount).forEach(l => l.classList.toggle('on', l.querySelector('input').checked)); groups.forEach(([g, us]) => { const b = $(`[data-grp="${g}"]`, mount); if (b) b.textContent = us.every(u => SEL.units.has(u)) ? 'Clear group' : 'Select group'; }); sum(); };
  wireOutages(mount);
  mount.addEventListener('change', (ev) => {
    const i = ev.target; if (i.closest('#outages')) return;
    if (i.dataset.t) i.checked ? SEL.tests.add(i.dataset.t) : SEL.tests.delete(i.dataset.t);
    else if (i.dataset.u) i.checked ? SEL.units.add(i.dataset.u) : SEL.units.delete(i.dataset.u);
    else if ('latest' in i.dataset) SEL.latest = i.checked;
    else if (i.dataset.part) SEL[i.dataset.part] = i.checked;
    else if ('from' in i.dataset) SEL.from = i.value;
    else if ('to' in i.dataset) SEL.to = i.value;
    sync();
  });
  wireOrient(mount);
  mount.addEventListener('click', async (ev) => {
    const b = ev.target.closest('button'); if (!b || b.closest('#outages')) return;
    if (b.dataset.dtab) { SEL.tab = b.dataset.dtab; $$('[data-dtab]', mount).forEach(x => { x.setAttribute('aria-pressed', x === b); x.setAttribute('aria-selected', x === b); }); $$('[data-panel]', mount).forEach(p => p.hidden = p.dataset.panel !== SEL.tab); return; }
    const setAll = (kind, on, list) => { (list || (kind === 't' ? TK() : units)).forEach(v => { const s = kind === 't' ? SEL.tests : SEL.units; on ? s.add(v) : s.delete(v); const el = $(`input[data-${kind}="${CSS.escape(v)}"]`, mount); if (el) el.checked = on; }); sync(); };
    if (b.dataset.all) setAll(b.dataset.all, true);
    else if (b.dataset.none) setAll(b.dataset.none, false);
    else if (b.dataset.grp) { const us = groups.find(([g]) => g === b.dataset.grp)[1]; setAll('u', !us.every(u => SEL.units.has(u)), us); }
    else if (b.dataset.p) { SEL.period = b.dataset.p; $$('[data-p]', mount).forEach(x => x.classList.toggle('on', x === b)); $('.dl-range', mount).classList.toggle('hide', SEL.period !== 'range'); sum(); }
    else if ('blankx' in b.dataset) { try { await blankXlsx(); } catch (e) { alert('Could not create the file: ' + e.message); } }
    else if ('full' in b.dataset) {
      const msg = $('#dlMsg2', mount); b.disabled = true; b.classList.add('busy'); msg.textContent = 'Preparing the complete report…';
      const pv = b.dataset.full === 'pv';
      try { const n = await toFullPdf(pv ? 'Preview · Complete test report' : undefined); msg.textContent = pv ? '' : `Saved — complete report for ${n} test${n === 1 ? '' : 's'}.`; }
      catch (e) { msg.textContent = 'Could not create the file: ' + e.message; }
      b.classList.remove('busy'); b.disabled = false; sum();
    }
    else if (b.dataset.go) {
      const d = sum(); if (!d.length) return;
      const msg = $('#dlMsg', mount); $$('[data-go]', mount).forEach(x => x.disabled = true); b.classList.add('busy');
      const g = b.dataset.go; msg.textContent = `Preparing the ${g === 'xlsx' ? 'Excel workbook' : 'PDF'}…`;
      try { await (g === 'pv' ? toPdf(d, 'Preview · Test results') : g === 'pdf' ? toPdf(d) : toExcel(d)); msg.textContent = g === 'pv' ? '' : `Saved — ${d.reduce((a, x) => a + x.n, 0).toLocaleString('en-IN')} rows from ${d.length} test${d.length === 1 ? '' : 's'}.`; }
      catch (e) { msg.textContent = 'Could not create the file: ' + e.message; }
      b.classList.remove('busy'); sum();
    }
  });
  sum();
}

// ------------------------------------------------------------------ upcoming outages
// Tests that need the equipment switched off. LA leakage current and oil sampling (DGA)
// are done with the equipment in service, so they are left out unless asked for.
const OUTAGE_T = ['ct', 'bushing', 'winding', 'cb_crm', 'cb_timing'];
const ONLINE_T = ['la', 'dga'];
const OUT = { h: '90', to: '', online: false };
const dISO = (d) => d ? iso(d) : '';
function horizon() {
  const today = DB.today;
  if (OUT.h === 'fy') return fyRange(curFY())[1];
  if (OUT.h === 'nfy') return fyRange(nextFY())[1];
  if (OUT.h === 'date') return OUT.to ? new Date(OUT.to + 'T23:59:00') : new Date(today.getTime() + 90 * 864e5);
  return new Date(today.getTime() + (+OUT.h) * 864e5);
}
const HLAB = () => ({ '30': 'next 30 days', '60': 'next 60 days', '90': 'next 90 days', fy: `this FY (to ${fmtDate(dISO(fyRange(curFY())[1]))})`, nfy: `up to the end of FY ${nextFY()}`, date: `up to ${fmtDate(dISO(horizon()))}` })[OUT.h];
const days = (d) => Math.round((d - DB.today) / 864e5);
/** One entry per bay / unit: every element due on or before the horizon (overdue always included). */
export function outageList() {
  const hz = horizon(), tests = OUT.online ? [...OUTAGE_T, ...ONLINE_T] : OUTAGE_T, byU = new Map();
  for (const t of tests) for (const e of model(t).elements) {
    const due = elemDue(t, e.u, lastRowDate(e.rows), e.sub); if (!due || due > hz) continue;
    if (!byU.has(e.u)) byU.set(e.u, []); byU.get(e.u).push({ t, e, due, last: e.L?.date || null });
  }
  return [...byU].map(([u, xs]) => ({ u, xs: xs.sort((a, b) => a.due - b.due), due: xs.reduce((m, x) => x.due < m ? x.due : m, xs[0].due) }))
    .sort((a, b) => a.due - b.due || sortUnits(a.u, b.u));
}
const testsTxt = (xs) => { const c = new Map(); xs.forEach(x => c.set(x.t, (c.get(x.t) || 0) + 1)); return [...c].map(([t, n]) => `${TESTS[t].short} (${n})`).join(', '); };
const stTxt = (d) => d < DB.today ? `${-days(d)} days overdue` : `in ${days(d)} days`;
// ------------------------------------------------------------------ upcoming tests (same layout as the Upcoming tests page)
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const unitSub = (u) => isTF(u) ? (DB.site.units[u]?.rating || '') : bayTitle(u);
const pDays = (x) => x.due ? (x.due < DB.today ? `${-days(x.due)} d overdue` : `in ${days(x.due)} d`) : 'no date — see remark above';
const pDue = (x) => x.due ? fmtDate(dISO(x.due)) : 'Not scheduled';
function upcomingModel(o) {
  const P = pendingData(o.tests, o.horizon), site = DB.site.substation;
  const sum = `${P.all.length} pending up to ${fmtDate(dISO(o.horizon))} · ${P.od} overdue · ${P.falling} falling due${P.held ? ` · ${P.held} OLTC not scheduled` : ''}`;
  return { P, site, title: o.title || 'Upcoming tests', eyebrow: 'Planning', sub: `${site.name} · ${site.org} · due ${o.hLabel} · as on ${fmtDate(iso(new Date()))}`, sum,
    secs: P.sections.filter(s => s.L.length).map(s => ({ ...s, head: `${TESTS[s.t].name}`, meta: `${s.L.length} ${NOUN[s.t][s.L.length === 1 ? 0 : 1]} in ${s.byU.size} ${s.byU.size === 1 ? 'bay / unit' : 'bays / units'} · ${s.od} overdue`,
      cols: ['Phase', cap(NOUN[s.t][0]), 'Last tested', 'Last result', 'Next due', 'Status'] })) };
}
export async function upcomingFile(kind, o) { return kind === 'pdf' || kind === 'pv' ? upcomingPdf(kind === 'pv' ? { ...o, preview: 'Preview · ' + (o.title || 'Upcoming tests') } : o) : upcomingXlsx(o); }
async function upcomingPdf(o) {
  const M = upcomingModel(o), pdf = await newPdf();
  let y = heading(pdf, `${M.title}`, M.sub);
  say(pdf, M.sum, 10, y + 2, { size: 11, bold: true }); y += 4;
  table(pdf, { startY: y + 1, head: [o.tests.map(t => TESTS[t].name)],
    body: [o.tests.map(t => { const s = M.P.sections.find(z => z.t === t); return `${s.L.length} pending · ${s.od ? s.od + ' overdue' : 'none overdue'}`; })],
    styles: { fontSize: 9.4 }, didParseCell: (d) => { if (d.section === 'body' && /\d+ overdue/.test(d.cell.raw)) d.cell.styles.fontStyle = 'bold'; } });
  y = pdf.lastAutoTable.finalY + 7;
  for (const s of M.secs) {
    if (y > pdf.PH - 32) { pdf.addPage(); y = 16; }
    say(pdf, s.head, 10, y, { size: 12.5, bold: true, color: BW.navy }); pdf.setFontSize(12.5); const hw = pdf.getTextWidth(s.head);
    say(pdf, s.meta, 10 + hw + 4, y, { size: 9.8, color: BW.soft });
    y += 2;
    if (s.t === 'dga' && s.L.some(x => oltcHeld('dga', x.e.sub))) { pdf.setFont('dj', 'normal'); pdf.setFontSize(9); pdf.setTextColor(...BW.soft); const r = pdf.splitTextToSize('Note — OLTC DGA: ' + oltcRemark(), pdf.PW - 20); pdf.text(r, 10, y + 4); y += r.length * 3.9 + 2; }
    const body = [];
    for (const [u, xs] of s.byU) {
      body.push(band(`${unitName(u)}${unitSub(u) ? ' · ' + unitSub(u) : ''}`, 6));
      [...xs].sort((a, b) => (a.due || 9e15) - (b.due || 9e15) || (PHO[a.e.ph] ?? 4) - (PHO[b.e.ph] ?? 4)).forEach(x => { const od = x.due && x.due < DB.today;
        body.push([phCell(/^[RYBN]$/.test(x.e.ph) ? x.e.ph : ''), { content: fullName(s.t, u, x.e.sub, true).replace(/^[RYB]ph,\s*/, ''), styles: { halign: 'left' } }, x.e.L ? fmtDate(x.e.L.date) : 'never tested', { content: keyText(s.t, x.e.L), styles: { halign: 'left' } }, pDue(x),
          od ? { content: pDays(x), styles: { fillColor: BW.flag.alert, fontStyle: 'bold', textColor: BW.bad } } : pDays(x)]); });
    }
    table(pdf, { startY: y + 1, head: [s.cols], body,
      columnStyles: { 0: { cellWidth: 13 }, 1: { cellWidth: 70 }, 2: { cellWidth: 28 }, 3: { cellWidth: 92 }, 4: { cellWidth: 34 }, 5: { cellWidth: 40 } },
      didDrawPage: ftr(pdf, M.title) });
    y = pdf.lastAutoTable.finalY + 8;
  }
  if (!M.secs.length) say(pdf, 'Nothing pending up to this date.', 10, y + 4, { size: 11 });
  finish(pdf, `Karjat_${(o.title || 'Upcoming tests').replace(/\s+/g, '_')}_${iso(new Date())}.pdf`, o.preview);
}
async function upcomingXlsx(o) {
  const X = await XL(), M = upcomingModel(o), R = [];
  R.push({ r: 'title', v: [M.title] }, { r: 'sub', v: [M.sub] }, { r: 'section', v: [M.sum] }, { r: 'blank', v: [] },
    { r: 'head', v: ['Test', 'Pending', 'Overdue'] });
  o.tests.forEach(t => { const s = M.P.sections.find(z => z.t === t); R.push({ r: 'body', v: [TESTS[t].name, s.L.length, s.od], b: [false, false, s.od > 0], a: ['l', 'c', 'c'] }); });
  for (const s of M.secs) {
    R.push({ r: 'blank', v: [] }, { r: 'section', v: [`${s.head} — ${s.meta}`] });
    if (s.t === 'dga' && s.L.some(x => oltcHeld('dga', x.e.sub))) R.push({ r: 'note', v: ['OLTC DGA: ' + oltcRemark()] });
    R.push({ r: 'head', v: s.cols });
    for (const [u, xs] of s.byU) { R.push({ r: 'group', v: [`${unitName(u)}${unitSub(u) ? ' · ' + unitSub(u) : ''}`] });
      [...xs].sort((a, b) => (a.due || 9e15) - (b.due || 9e15) || (PHO[a.e.ph] ?? 4) - (PHO[b.e.ph] ?? 4)).forEach(x => { const ph = /^[RYBN]$/.test(x.e.ph) ? x.e.ph : '', od = /overdue/.test(pDays(x));
        R.push({ r: 'body', v: [ph || '—', fullName(s.t, u, x.e.sub, true).replace(/^[RYB]ph,\s*/, ''), x.e.L ? fmtDate(x.e.L.date) : 'never tested', keyText(s.t, x.e.L), pDue(x), pDays(x)],
          b: [true, false, false, false, od, od], a: ['c', 'l', 'c', 'l', 'c', 'c'], f: [XFILL[ph] || '', '', '', '', '', od ? XFILL.alert : ''] }); }); }
  }
  const wb = X.utils.book_new(); addSheet(X, wb, 'Upcoming tests', zebra(R), { min: [8, 26, 13, 34, 13, 16], max: [8, 40, 14, 46, 16, 22] });
  saveBook(X, wb, `Karjat_${(o.title || 'Upcoming tests').replace(/\s+/g, '_')}_${iso(new Date())}.xlsx`);
}
/** Outage-list block: horizon, in-service toggle, preview and the two download buttons. */
export function outageBlock(opts = {}) {
  if (opts.h) OUT.h = opts.h; if (opts.to) OUT.to = opts.to;
  return `<section class="card ob ob2" id="outages"><header class="ob2-h"><h2>Upcoming outages</h2><p>Bays and equipment that need a shutdown for a diagnostic test, earliest first. One line per bay with every test due in it, so a single outage can cover them all.</p></header>
    <div class="ob2-ctl"><span class="pg2-k">Due within</span><div class="xp-seg ob2-seg" role="group" aria-label="Due within">${[['30', '30 days'], ['60', '60 days'], ['90', '90 days'], ['fy', 'This FY'], ['nfy', `To end of FY ${nextFY()}`], ['date', 'Up to a date']].map(([k, l]) => `<button type="button" data-oh="${k}" aria-pressed="${OUT.h === k}">${l}</button>`).join('')}</div>
      <label class="pg2-date ob-date ${OUT.h === 'date' ? 'on' : 'hide'}"><span>Up to</span><input type="date" data-oto value="${OUT.to}"></label>
      <label class="dl-chk ob-on ${OUT.online ? 'on' : ''}"><input type="checkbox" data-oon ${OUT.online ? 'checked' : ''}><span class="box" aria-hidden="true"></span><span class="lb"><b>Include in-service tests</b><small>LA leakage current and DGA oil samples</small></span></label></div>
    <div class="ob-prev" id="obPrev"></div>
    <div class="xp-bar2 ob-bar">${orientPicker()}<div class="dl2-btns"><button class="btn" data-og="pv">${EYE}Preview PDF</button><button class="btn" data-og="xlsx">${DLI}Excel</button><button class="btn pri" data-og="pdf">${DLI}PDF</button></div><span class="ob-msg" id="obMsg" role="status" aria-live="polite"></span></div></section>`;
}
export function wireOutages(root) {
  const box = $('#outages', root); if (!box) return; wireOrient(box);
  const prev = () => { const L = outageList(), od = L.filter(o => o.due < DB.today).length;
    const chips = (xs) => { const c = new Map(); xs.forEach(x => c.set(x.t, (c.get(x.t) || 0) + 1)); return [...c].map(([t, n]) => `<span class="ob2-c">${esc(TESTS[t].short)} <b>${n}</b></span>`).join(''); };
    $('#obPrev', box).innerHTML = L.length ? `<div class="ob2-sum"><div><b>${L.length}</b><span>bays / units due ${esc(HLAB())}</span></div>${od ? `<div class="od"><b>${od}</b><span>already overdue</span></div>` : ''}</div>
      <div class="ob2-t" role="table"><div class="ob2-r ob2-hd" role="row"><span>#</span><span>Bay / equipment</span><span>Tests due (elements)</span><span>Earliest due</span></div>
      ${L.map((o, i) => `<div class="ob2-r ${o.due < DB.today ? 'od' : ''}" role="row"><span class="ob2-i">${i + 1}</span><span class="ob2-n">${bay2(o.u)}</span><span class="ob2-cs">${chips(o.xs)}</span><span class="ob2-d"><b>${fmtDate(dISO(o.due))}</b><small>${esc(stTxt(o.due))}</small></span></div>`).join('')}</div>`
      : '<p class="ob-sum">No outage is needed in this period.</p>';
    $$('[data-og]', box).forEach(b => b.disabled = !L.length); return L; };
  box.addEventListener('click', async (ev) => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.oh) { OUT.h = b.dataset.oh; $$('[data-oh]', box).forEach(x => x.setAttribute('aria-pressed', x === b)); $('.ob-date', box).classList.toggle('hide', OUT.h !== 'date'); $('.ob-date', box).classList.toggle('on', OUT.h === 'date'); prev(); }
    else if (b.dataset.og) { const L = prev(); if (!L.length) return; const m = $('#obMsg', box); b.classList.add('busy'); m.textContent = 'Preparing…';
      try { const tests = TK().filter(k => OUTAGE_T.includes(k) || (OUT.online && ONLINE_T.includes(k))); await upcomingFile(b.dataset.og, { tests, horizon: horizon(), hLabel: HLAB(), title: 'Upcoming outages' }); m.textContent = b.dataset.og === 'pv' ? '' : 'Saved — in the Upcoming tests page layout.'; } catch (e) { m.textContent = 'Could not create the file: ' + e.message; }
      b.classList.remove('busy'); }
  });
  box.addEventListener('change', (ev) => { const i = ev.target;
    if ('oon' in i.dataset) { OUT.online = i.checked; i.closest('.dl-chk').classList.toggle('on', i.checked); }
    if ('oto' in i.dataset) OUT.to = i.value;
    prev(); ev.stopPropagation(); });
  prev();
}
