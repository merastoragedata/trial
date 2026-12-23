// Downloads page: pick tests, bays / equipment and a period, then save the results as
// an Excel workbook (one sheet per test) or a PDF (one table per test). Values are the
// same records, columns and decimals as the detailed results tables on the test pages.
import { DB, TESTS, unitName, bayLabel, bayTitle, isTF, fmt, fmtDate, sortUnits, done } from './data.js?v=20261223.1622';
import { pendingData, keyText, PEND_INTRO } from './pages.js?v=20261223.1622';
import { NOUN, remOn } from './results.js?v=20261223.1622';
import { oltcHeld, oltcRemark } from './rules.js?v=20261223.1622';
import { model, COLS, fullName, curFY, fyRange, prevFY, nextFY, progress } from './results.js?v=20261223.1622';
import { esc, $, $$ } from './ui.js?v=20261223.1622';
import { blankXlsx } from './xtests.js?v=20261223.1622';
import { elemDue, lastRowDate } from './rules.js?v=20261223.1622';

const TK = () => Object.keys(TESTS);
const SEL = { tests: null, units: null, period: 'all', from: '', to: '', latest: false, withFY: false };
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
const TFA = { ICT1: 'ICT 1', ICT2: 'ICT 2', SPARE_ICT: 'Spare ICT', BUS_REACTOR: 'Bus Reactor' };
export function abbr(u) {
  if (isTF(u)) return TFA[u] || u;
  let n = (bayLabel(u) || '').replace(/\((proposed)\)/i, '').replace(/\b(400|220|33)(\/220)? kV\b/g, '').replace(/\bKarjat\s*-\s*/i, '').replace(/\b\d+ MVAr?\b/g, '')
    .replace(/Tie Bay (\d+)\s*\(.*?\)/i, 'Tie $1').replace(/Transfer Bus Coupler/i, 'TBC').replace(/Bus Coupler/i, 'BC').replace(/\bCkt\s*/g, '').replace(/\s*\(.*?\)/g, '').replace(/\s+/g, ' ').trim();
  return n ? `${u} · ${n}` : `Bay ${u}`;
}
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
const head = (t) => ['Equipment', 'Element', 'Session', 'Date of test', ...COLS[t].map(c => plain(c.label)), ...(remOn(t) ? ['Remarks'] : [])];

// ------------------------------------------------------------------ Excel
async function toExcel(data) {
  await loadScript('vendor/xlsx.mini.min.js');
  const X = window.XLSX, wb = X.utils.book_new(), site = DB.site.substation;
  const idx = [[`${site.name} · ${site.org} — diagnostic test results`], [`Period: ${PLAB()}${SEL.latest ? ' · latest test of each element only' : ''}`], [`Generated ${fmtDate(iso(new Date()))} from the EHV Diagnostic Portal`], [],
    ['Test', 'Sheet', 'Equipment', 'Rows']];
  data.forEach(d => idx.push([TESTS[d.t].name, TESTS[d.t].short, d.units.length, d.n]));
  const wi = X.utils.aoa_to_sheet(idx); wi['!cols'] = [{ wch: 34 }, { wch: 18 }, { wch: 12 }, { wch: 10 }];
  X.utils.book_append_sheet(wb, wi, 'Index');
  for (const d of data) {
    const cols = COLS[d.t], aoa = [head(d.t)];
    for (const U of d.units) for (const { e, rows } of U.es) for (const r of rows)
      aoa.push([unitName(U.u), fullName(d.t, U.u, e.sub, true), r.ses || '', new Date(r.date + 'T00:00:00'), ...cols.map(c => { const v = cellV(r, c); return v == null || v === '' ? '' : v; }), ...(remOn(d.t) ? [r.rem || ''] : [])]);
    const ws = X.utils.aoa_to_sheet(aoa, { cellDates: true });
    const rg = X.utils.decode_range(ws['!ref']);
    for (let R = 1; R <= rg.e.r; R++) {
      const dc = ws[X.utils.encode_cell({ r: R, c: 3 })]; if (dc) dc.z = 'dd-mmm-yyyy';
      cols.forEach((c, i) => { const cell = ws[X.utils.encode_cell({ r: R, c: 4 + i })]; if (cell && cell.t === 'n') cell.z = c.dp ? '0.' + '0'.repeat(c.dp) : '0'; });
    }
    ws['!cols'] = [{ wch: 44 }, { wch: 26 }, { wch: 10 }, { wch: 13 }, ...cols.map(c => ({ wch: Math.max(9, Math.min(18, plain(c.label).length + 2)) })), { wch: 50 }];
    ws['!autofilter'] = { ref: ws['!ref'] };
    X.utils.book_append_sheet(wb, ws, TESTS[d.t].short.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31));
  }
  X.writeFile(wb, `Karjat_Diagnostic_Results_${iso(new Date())}.xlsx`);
}

// ------------------------------------------------------------------ PDF
let FONT = null;
const b64 = (buf) => { let s = ''; const a = new Uint8Array(buf); for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); };
async function newPdf() {
  await loadScript('vendor/jspdf.umd.min.js'); await loadScript('vendor/jspdf.plugin.autotable.min.js');
  if (!FONT) FONT = await Promise.all(['DejaVuSansCondensed', 'DejaVuSansCondensed-Bold'].map(f => fetch(`vendor/fonts/${f}.ttf`).then(r => r.arrayBuffer()).then(b64)));
  const pdf = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' });
  if (typeof pdf.autoTable !== 'function') { const AT = window.jspdf_autotable || window; if (AT && AT.applyPlugin) AT.applyPlugin(window.jspdf.jsPDF); const fn = AT && (AT.autoTable || AT.default); if (typeof pdf.autoTable !== 'function' && typeof fn === 'function') pdf.autoTable = (o) => fn(pdf, o); }
  if (typeof pdf.autoTable !== 'function') throw new Error('the PDF table module did not load; please reload the page and try again');
  pdf.addFileToVFS('dj.ttf', FONT[0]); pdf.addFont('dj.ttf', 'dj', 'normal'); pdf.addFileToVFS('djb.ttf', FONT[1]); pdf.addFont('djb.ttf', 'dj', 'bold'); pdf.setFont('dj', 'normal');
  return pdf;
}
const BRAND = [11, 83, 148];
function resultsTable(pdf, d, title, sub, foot) {
  const site = DB.site.substation;
  pdf.setFont('dj', 'bold'); pdf.setFontSize(15); pdf.setTextColor(...BRAND); pdf.text(title, 10, 13);
  pdf.setFont('dj', 'normal'); pdf.setFontSize(9.5); pdf.setTextColor(70); pdf.text(sub, 10, 19);
  const cols = COLS[d.t], H = head(d.t).slice(1), n = H.length, body = [];
  for (const U of d.units) {
    body.push([{ content: unitName(U.u), colSpan: n, styles: { fillColor: [230, 239, 249], textColor: BRAND, fontStyle: 'bold', fontSize: 8.5, halign: 'left' } }]);
    for (const { e, rows } of U.es) for (const r of rows) body.push([fullName(d.t, U.u, e.sub, true), r.ses || '', fmtDate(r.date), ...cols.map(c => { const v = cellV(r, c); return c.txt ? (v || '') : v == null ? '' : fmt(v, c.dp); }), ...(remOn(d.t) ? [r.rem || ''] : [])]);
  }
  const colStyles = { 0: { cellWidth: 30, halign: 'left' }, 1: { cellWidth: 13 }, 2: { cellWidth: 19 } }; if (remOn(d.t)) colStyles[n - 1] = { cellWidth: Math.max(32, 277 - 60 - cols.length * 13), halign: 'left' };
  pdf.autoTable({ head: [H], body, startY: 23, margin: { left: 10, right: 10, top: 14, bottom: 12 }, theme: 'grid',
    styles: { font: 'dj', fontSize: cols.length > 12 ? 6.6 : 7.6, cellPadding: 1.1, halign: 'center', valign: 'middle', lineColor: [190, 200, 212], lineWidth: 0.15, textColor: [25, 32, 44], overflow: 'linebreak' },
    headStyles: { font: 'dj', fontStyle: 'bold', fillColor: BRAND, textColor: 255, halign: 'center', valign: 'middle' },
    alternateRowStyles: { fillColor: [248, 250, 253] }, columnStyles: colStyles, didDrawPage: foot });
}
const footer = (pdf, txt) => () => { pdf.setFont('dj', 'normal'); pdf.setFontSize(8); pdf.setTextColor(120); pdf.text(`${txt} · ${DB.site.substation.name}`, 10, 205); pdf.text(`Page ${pdf.getNumberOfPages()}`, 287, 205, { align: 'right' }); };
async function toPdf(data) {
  const pdf = await newPdf(), site = DB.site.substation;
  data.forEach((d, i) => {
    if (i) pdf.addPage();
    resultsTable(pdf, d, TESTS[d.t].name, `${site.name} · ${site.org} · ${PLAB()}${SEL.latest ? ' · latest test of each element' : ''} · ${d.n} rows`, footer(pdf, TESTS[d.t].short));
  });
  pdf.save(`Karjat_Diagnostic_Results_${iso(new Date())}.pdf`);
}

// Complete test report: for each selected test — the FY progress page, then the detailed
// test results (period of step 3), then, only when ticked, the test results in this FY.
function progressPage(pdf, t) {
  const fy = curFY(), pr = progress(t, model(t), fy), site = DB.site.substation, rows = pr.rows.filter(r => SEL.units.has(r.u));
  pdf.setFont('dj', 'bold'); pdf.setFontSize(15); pdf.setTextColor(...BRAND); pdf.text(`${TESTS[t].name} · progress in FY ${fy}`, 10, 13);
  pdf.setFont('dj', 'normal'); pdf.setFontSize(9.5); pdf.setTextColor(70);
  pdf.text(`${site.name} · ${site.org} · whole-test target ${pr.T.target} of ${pr.T.pop} (${pr.T.override ? 'declared by admin' : 'one more than half the population'}) · tested ${pr.T.prog}${pr.T.pct != null ? ` · ${pr.T.pct} %` : ''}`, 10, 19);
  const tot = (k) => rows.reduce((a, r) => a + (r[k] || 0), 0), T = tot('target'), P = tot('prog');
  const body = rows.map(r => [unitName(r.u), r.pop, r.target, r.prog, r.pct == null ? '—' : `${r.pct} %`, r.last ? fmtDate(r.last) : 'never tested', r.next ? fmtDate(r.next) : '—']);
  body.push([{ content: 'Total (selected bays & equipment)', styles: { fontStyle: 'bold', halign: 'left' } }, ...[tot('pop'), T, P, T ? `${Math.min(100, Math.round(P / T * 100))} %` : '—', '', ''].map(v => ({ content: v, styles: { fontStyle: 'bold' } }))]);
  pdf.autoTable({ head: [['Bay / equipment', 'Population', 'Target this FY', 'Tested this FY', 'Progress', 'Last tested', 'Next due']], body, startY: 23,
    margin: { left: 10, right: 10, top: 14, bottom: 12 }, theme: 'grid',
    styles: { font: 'dj', fontSize: 8.4, cellPadding: 1.3, halign: 'center', valign: 'middle', lineColor: [190, 200, 212], lineWidth: 0.15, textColor: [25, 32, 44] },
    headStyles: { font: 'dj', fontStyle: 'bold', fillColor: BRAND, textColor: 255 }, alternateRowStyles: { fillColor: [248, 250, 253] },
    columnStyles: { 0: { cellWidth: 105, halign: 'left' } }, didDrawPage: footer(pdf, `${TESTS[t].short} · progress`) });
}
async function toFullPdf() {
  const pdf = await newPdf(), site = DB.site.substation, fy = curFY(), [a, b] = fyRange(fy);
  const det = collect(period(), SEL.latest), inFY = SEL.withFY ? collect([iso(a), iso(b)], false) : [];
  const ts = TK().filter(t => SEL.tests.has(t)); let first = true, pages = 0;
  for (const t of ts) {
    if (!first) pdf.addPage(); first = false;
    progressPage(pdf, t); pages++;
    const d = det.find(x => x.t === t);
    if (d) { pdf.addPage(); resultsTable(pdf, d, `${TESTS[t].name} · detailed test results`, `${site.name} · ${PLAB()}${SEL.latest ? ' · latest test of each element' : ''} · ${d.n} rows`, footer(pdf, `${TESTS[t].short} · detailed results`)); }
    const f = inFY.find(x => x.t === t);
    if (SEL.withFY) { pdf.addPage(); if (f) resultsTable(pdf, f, `${TESTS[t].name} · test results in FY ${fy}`, `${site.name} · ${fmtDate(iso(a))} to ${fmtDate(iso(b))} · ${f.n} rows`, footer(pdf, `${TESTS[t].short} · FY ${fy}`));
      else { pdf.setFont('dj', 'bold'); pdf.setFontSize(15); pdf.setTextColor(...BRAND); pdf.text(`${TESTS[t].name} · test results in FY ${fy}`, 10, 13); pdf.setFont('dj', 'normal'); pdf.setFontSize(11); pdf.setTextColor(70); pdf.text('No tests of the selected bays and equipment in this FY yet.', 10, 24); footer(pdf, `${TESTS[t].short} · FY ${fy}`)(); } }
  }
  pdf.save(`Karjat_Complete_Test_Report_${iso(new Date())}.pdf`);
  return ts.length;
}

// ------------------------------------------------------------------ page
export function downloadsPage(mount, headFn) {
  const units = allUnits();
  if (!SEL.tests) SEL.tests = new Set(TK());
  if (!SEL.units) SEL.units = new Set(units);
  const groups = ['tf', '400', '220', 'oth'].map(g => [g, units.filter(u => GROUP(u) === g)]).filter(([, us]) => us.length);
  const chk = (attr, val, on, label, sub = '', tip = '') => `<label class="dl-chk ${on ? 'on' : ''}" ${tip ? `title="${esc(tip)}"` : ''}><input type="checkbox" ${attr}="${esc(val)}" ${on ? 'checked' : ''}><span class="box" aria-hidden="true"></span><span class="lb"><b>${label}</b>${sub ? `<small>${sub}</small>` : ''}</span></label>`;
  mount.innerHTML = headFn('Downloads', 'Downloads', 'The list of upcoming outages for planning shutdowns, and test results for any tests, bays and period. Both come as an Excel workbook or a PDF.') + `
  <div class="dl">
    ${outageBlock()}
    <h2 class="dl-title">Test results</h2>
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
    <section class="card dl-go"><div class="dl-sum" id="dlSum"></div>
      <div class="dl-btns"><button class="btn pri lg" data-go="xlsx"><span class="fi">XLSX</span>Download Excel</button><button class="btn pri lg alt" data-go="pdf"><span class="fi">PDF</span>Download PDF</button></div>
      <div class="dl-msg" id="dlMsg" role="status" aria-live="polite"></div></section>
    <section class="card dl-go dl-full"><div class="dl-fh"><h2>Complete test report <span class="fi-tag">PDF</span></h2>
      <p class="dl-fsub">All test results in one PDF, using the tests and bays chosen above. For each test, in this order:</p>
      <ol class="dl-order"><li><b>Progress page</b> · FY ${curFY()} target, tested and progress per bay / equipment</li><li><b>Detailed test results</b> · period chosen in step 3</li><li class="${SEL.withFY ? '' : 'off'}" id="dlFyLi"><b>Test results in this FY</b> · included only when ticked below</li></ol>
      <label class="dl-chk ${SEL.withFY ? 'on' : ''}"><input type="checkbox" data-withfy ${SEL.withFY ? 'checked' : ''}><span class="box" aria-hidden="true"></span><span class="lb"><b>Include test results in this FY (${curFY()})</b><small>adds a third part for each test</small></span></label></div>
      <div class="dl-btns"><button class="btn pri lg alt" data-full><span class="fi">PDF</span>Download complete report</button></div>
      <div class="dl-msg" id="dlMsg2" role="status" aria-live="polite"></div></section>
    <h2 class="dl-title">Registers &amp; blank formats</h2>
    <section class="card dl-go dl-full"><div class="dl-fh"><h2>Equipment registers and record formats</h2>
      <ul class="dl-reg"><li><a class="btn" href="docs/Karjat_Bushing_Details.xlsx" download>⬇ Bushing details (no test results)</a><small>every ICT and reactor bushing: position, serial number (corrected from the factory reports), make, type and ratings</small></li>
      <li><button class="btn" data-blankx>⬇ Blank formats · additional tests (Excel)</button><small>one sheet per test shown at this substation: CVT / PT tan δ, CB DCRM, battery capacity, earth resistance, OLTC continuity, DFR, excitation current, IR / PI</small></li></ul></div></section>
  </div>`;
  const sum = () => {
    const d = collect(), n = d.reduce((a, x) => a + x.n, 0);
    $('#dlSum', mount).innerHTML = `<div><span>Tests</span><b>${SEL.tests.size} / ${TK().length}</b></div><div><span>Bays &amp; equipment</span><b>${SEL.units.size} / ${units.length}</b></div><div><span>Period</span><b>${esc(PLAB())}</b></div><div><span>Rows to download</span><b class="num">${n.toLocaleString('en-IN')}</b></div>`;
    $$('[data-go]', mount).forEach(b => b.disabled = !n); const fb = $('[data-full]', mount); if (fb) fb.disabled = !SEL.tests.size || !SEL.units.size;
    return d;
  };
  const sync = () => { $$('.dl-chk', mount).forEach(l => l.classList.toggle('on', l.querySelector('input').checked)); groups.forEach(([g, us]) => { const b = $(`[data-grp="${g}"]`, mount); if (b) b.textContent = us.every(u => SEL.units.has(u)) ? 'Clear group' : 'Select group'; }); sum(); };
  wireOutages(mount);
  mount.addEventListener('change', (ev) => {
    const i = ev.target; if (i.closest('#outages')) return;
    if (i.dataset.t) i.checked ? SEL.tests.add(i.dataset.t) : SEL.tests.delete(i.dataset.t);
    else if (i.dataset.u) i.checked ? SEL.units.add(i.dataset.u) : SEL.units.delete(i.dataset.u);
    else if ('latest' in i.dataset) SEL.latest = i.checked;
    else if ('withfy' in i.dataset) { SEL.withFY = i.checked; $('#dlFyLi', mount).classList.toggle('off', !i.checked); }
    else if ('from' in i.dataset) SEL.from = i.value;
    else if ('to' in i.dataset) SEL.to = i.value;
    sync();
  });
  mount.addEventListener('click', async (ev) => {
    const b = ev.target.closest('button'); if (!b || b.closest('#outages')) return;
    const setAll = (kind, on, list) => { (list || (kind === 't' ? TK() : units)).forEach(v => { const s = kind === 't' ? SEL.tests : SEL.units; on ? s.add(v) : s.delete(v); const el = $(`input[data-${kind}="${CSS.escape(v)}"]`, mount); if (el) el.checked = on; }); sync(); };
    if (b.dataset.all) setAll(b.dataset.all, true);
    else if (b.dataset.none) setAll(b.dataset.none, false);
    else if (b.dataset.grp) { const us = groups.find(([g]) => g === b.dataset.grp)[1]; setAll('u', !us.every(u => SEL.units.has(u)), us); }
    else if (b.dataset.p) { SEL.period = b.dataset.p; $$('[data-p]', mount).forEach(x => x.classList.toggle('on', x === b)); $('.dl-range', mount).classList.toggle('hide', SEL.period !== 'range'); sum(); }
    else if ('blankx' in b.dataset) { try { await blankXlsx(); } catch (e) { alert('Could not create the file: ' + e.message); } }
    else if ('full' in b.dataset) {
      const msg = $('#dlMsg2', mount); b.disabled = true; b.classList.add('busy'); msg.textContent = 'Preparing the complete report…';
      try { const n = await toFullPdf(); msg.textContent = `Saved — complete report for ${n} test${n === 1 ? '' : 's'}.`; }
      catch (e) { msg.textContent = 'Could not create the file: ' + e.message; }
      b.classList.remove('busy'); sum();
    }
    else if (b.dataset.go) {
      const d = sum(); if (!d.length) return;
      const msg = $('#dlMsg', mount); $$('[data-go]', mount).forEach(x => x.disabled = true); b.classList.add('busy');
      msg.textContent = `Preparing the ${b.dataset.go === 'pdf' ? 'PDF' : 'Excel workbook'}…`;
      try { await (b.dataset.go === 'pdf' ? toPdf(d) : toExcel(d)); msg.textContent = `Saved — ${d.reduce((a, x) => a + x.n, 0).toLocaleString('en-IN')} rows from ${d.length} test${d.length === 1 ? '' : 's'}.`; }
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
  return { P, site, title: 'Pending tests', eyebrow: 'Planning', sub: `${site.name} · ${site.org} · due ${o.hLabel} · generated ${fmtDate(iso(new Date()))}`, sum,
    secs: P.sections.filter(s => s.L.length).map(s => ({ ...s, head: `${TESTS[s.t].name}`, meta: `${s.L.length} ${NOUN[s.t][s.L.length === 1 ? 0 : 1]} in ${s.byU.size} ${s.byU.size === 1 ? 'bay / unit' : 'bays / units'} · ${s.od} overdue`,
      cols: ['Bay / unit', cap(NOUN[s.t][0]), 'Last tested', 'Last result', 'Next due', 'Days'] })) };
}
export async function upcomingFile(kind, o) { return kind === 'pdf' ? upcomingPdf(o) : upcomingXlsx(o); }
async function upcomingPdf(o) {
  const M = upcomingModel(o), pdf = await newPdf(), PW = 297;
  let y = 12;
  pdf.setFont('dj', 'normal'); pdf.setFontSize(9); pdf.setTextColor(...BRAND); pdf.text(M.eyebrow, 10, y); y += 7;
  pdf.setFont('dj', 'bold'); pdf.setFontSize(17); pdf.setTextColor(20, 32, 50); pdf.text(M.title, 10, y); y += 5;
  pdf.setFont('dj', 'normal'); pdf.setFontSize(9.5); pdf.setTextColor(70); const intro = pdf.splitTextToSize(PEND_INTRO, PW - 20); pdf.text(intro, 10, y + 1); y += intro.length * 4.2 + 2;
  pdf.text(M.sub, 10, y); y += 6;
  pdf.setFont('dj', 'bold'); pdf.setFontSize(10.5); pdf.setTextColor(25, 32, 44); pdf.text(M.sum, 10, y); y += 3;
  // test cards row as a compact table
  pdf.autoTable({ startY: y + 1, theme: 'grid', margin: { left: 10, right: 10, top: 14, bottom: 12 }, head: [o.tests.map(t => TESTS[t].name)],
    body: [o.tests.map(t => { const s = M.P.sections.find(z => z.t === t); return `${s.L.length}  ·  ${s.od ? s.od + ' overdue' : 'none overdue'}`; })],
    styles: { font: 'dj', fontSize: 8.8, halign: 'center', valign: 'middle', cellPadding: 1.6, lineColor: [190, 200, 212], lineWidth: 0.15, textColor: [25, 32, 44] },
    headStyles: { font: 'dj', fontStyle: 'bold', fillColor: [230, 239, 249], textColor: BRAND },
    didParseCell: (d) => { if (d.section === 'body' && /\d+ overdue/.test(d.cell.raw)) d.cell.styles.textColor = [163, 20, 26]; } });
  y = pdf.lastAutoTable.finalY + 6;
  for (const s of M.secs) {
    if (y > 180) { pdf.addPage(); y = 16; }
    pdf.setFont('dj', 'bold'); pdf.setFontSize(12); pdf.setTextColor(...BRAND); pdf.text(s.head, 10, y); const hw = pdf.getTextWidth(s.head);
    pdf.setFont('dj', 'normal'); pdf.setFontSize(9.5); pdf.setTextColor(90); pdf.text(s.meta, 10 + hw + 4, y);
    y += 2;
    if (s.t === 'dga' && s.L.some(x => oltcHeld('dga', x.e.sub))) { pdf.setFontSize(8.8); pdf.setTextColor(120, 80, 0); const r = pdf.splitTextToSize('OLTC DGA: ' + oltcRemark(), PW - 20); pdf.text(r, 10, y + 4); y += r.length * 3.8 + 2; }
    const body = [];
    for (const [u, xs] of s.byU) xs.forEach((x, i) => {
      const row = [];
      if (i === 0) row.push({ content: `${unitName(u)}\n${unitSub(u)}`, rowSpan: xs.length, styles: { halign: 'left', valign: 'top', fontStyle: 'bold' } });
      row.push({ content: fullName(s.t, u, x.e.sub, true), styles: { halign: 'left' } }, x.e.L ? fmtDate(x.e.L.date) : 'never tested', keyText(s.t, x.e.L), pDue(x), pDays(x));
      body.push(row);
    });
    pdf.autoTable({ startY: y + 1, theme: 'grid', margin: { left: 10, right: 10, top: 14, bottom: 12 }, head: [s.cols], body,
      styles: { font: 'dj', fontSize: 8.6, cellPadding: 1.4, valign: 'middle', halign: 'center', lineColor: [190, 200, 212], lineWidth: 0.15, textColor: [25, 32, 44] },
      headStyles: { font: 'dj', fontStyle: 'bold', fillColor: BRAND, textColor: 255 },
      columnStyles: { 0: { cellWidth: 62 }, 1: { cellWidth: 70 }, 2: { cellWidth: 26 }, 3: { cellWidth: 62 }, 4: { cellWidth: 26 }, 5: { cellWidth: 31 } },
      didParseCell: (d) => { if (d.section === 'body' && /overdue/.test(d.cell.raw)) { d.cell.styles.textColor = [163, 20, 26]; d.cell.styles.fontStyle = 'bold'; } },
      didDrawPage: footer(pdf, 'Pending tests') });
    y = pdf.lastAutoTable.finalY + 8;
  }
  if (!M.secs.length) { pdf.setFontSize(11); pdf.setTextColor(70); pdf.text('Nothing pending up to this date.', 10, y + 4); }
  pdf.save(`Karjat_Pending_Tests_${iso(new Date())}.pdf`);
}
async function upcomingXlsx(o) {
  await loadScript('vendor/xlsx.mini.min.js');
  const X = window.XLSX, M = upcomingModel(o), A = [], merges = [];
  A.push([M.eyebrow], [M.title], [PEND_INTRO], [M.sub], [], [M.sum], [], ['Test', 'Pending', 'Overdue']);
  o.tests.forEach(t => { const s = M.P.sections.find(z => z.t === t); A.push([TESTS[t].name, s.L.length, s.od]); });
  for (const s of M.secs) {
    A.push([]); A.push([`${s.head} — ${s.meta}`]);
    if (s.t === 'dga' && s.L.some(x => oltcHeld('dga', x.e.sub))) A.push(['OLTC DGA: ' + oltcRemark()]);
    A.push(s.cols);
    for (const [u, xs] of s.byU) { const r0 = A.length;
      xs.forEach((x, i) => A.push([i === 0 ? `${unitName(u)} — ${unitSub(u)}` : '', fullName(s.t, u, x.e.sub, true), x.e.L ? fmtDate(x.e.L.date) : 'never tested', keyText(s.t, x.e.L), pDue(x), pDays(x)]));
      if (xs.length > 1) merges.push({ s: { r: r0, c: 0 }, e: { r: r0 + xs.length - 1, c: 0 } }); }
  }
  const ws = X.utils.aoa_to_sheet(A); ws['!merges'] = merges;
  ws['!cols'] = [{ wch: 46 }, { wch: 40 }, { wch: 14 }, { wch: 40 }, { wch: 14 }, { wch: 22 }];
  const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, 'Pending tests');
  X.writeFile(wb, `Karjat_Pending_Tests_${iso(new Date())}.xlsx`);
}
/** Outage-list block: horizon, in-service toggle, preview and the two download buttons. */
export function outageBlock(opts = {}) {
  if (opts.h) OUT.h = opts.h; if (opts.to) OUT.to = opts.to;
  return `<section class="card ob" id="outages"><div class="ob-h"><div><h2>Upcoming outages</h2><p class="dim">Bays and equipment that need a shutdown for a diagnostic test, earliest first. One line per bay, with every test due in it, so a single outage can cover them all.</p></div></div>
    <div class="ob-ctl"><div class="seg" role="group" aria-label="Due within">${[['30', 'Next 30 days'], ['60', 'Next 60 days'], ['90', 'Next 90 days'], ['fy', 'This FY'], ['nfy', `Till end of FY ${nextFY()}`], ['date', 'Up to a date']].map(([k, l]) => `<button class="${OUT.h === k ? 'on' : ''}" data-oh="${k}">${l}</button>`).join('')}</div>
      <label class="ob-date ${OUT.h === 'date' ? '' : 'hide'}">Up to <input type="date" data-oto value="${OUT.to}"></label>
      <label class="dl-chk ob-on ${OUT.online ? 'on' : ''}"><input type="checkbox" data-oon ${OUT.online ? 'checked' : ''}><span class="box" aria-hidden="true"></span><span class="lb"><b>Include in-service tests</b><small>LA leakage current and DGA oil samples</small></span></label></div>
    <div class="ob-prev" id="obPrev"></div>
    <div class="dl-btns ob-btns"><button class="btn pri lg" data-og="xlsx"><span class="fi">XLSX</span>Download outage list</button><button class="btn pri lg alt" data-og="pdf"><span class="fi">PDF</span>Download outage list</button><span class="ob-msg" id="obMsg" role="status" aria-live="polite"></span></div></section>`;
}
export function wireOutages(root) {
  const box = $('#outages', root); if (!box) return;
  const prev = () => { const L = outageList(), od = L.filter(o => o.due < DB.today).length;
    $('#obPrev', box).innerHTML = L.length ? `<p class="ob-sum"><b>${L.length}</b> bays / units due ${esc(HLAB())}${od ? `, <b class="due due-red">${od} already overdue</b>` : ''}.</p>
      <ol class="ob-list">${L.slice(0, 8).map(o => `<li class="${o.due < DB.today ? 'od' : ''}"><span class="ob-n">${esc(abbr(o.u))}</span><span class="ob-t">${esc(testsTxt(o.xs))}</span><span class="ob-d">${fmtDate(dISO(o.due))}</span></li>`).join('')}</ol>${L.length > 8 ? `<p class="dim">and ${L.length - 8} more in the file.</p>` : ''}`
      : '<p class="ob-sum">No outage is needed in this period.</p>';
    $$('[data-og]', box).forEach(b => b.disabled = !L.length); return L; };
  box.addEventListener('click', async (ev) => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.oh) { OUT.h = b.dataset.oh; $$('[data-oh]', box).forEach(x => x.classList.toggle('on', x === b)); $('.ob-date', box).classList.toggle('hide', OUT.h !== 'date'); prev(); }
    else if (b.dataset.og) { const L = prev(); if (!L.length) return; const m = $('#obMsg', box); b.classList.add('busy'); m.textContent = 'Preparing…';
      try { const tests = TK().filter(k => OUTAGE_T.includes(k) || (OUT.online && ONLINE_T.includes(k))); await upcomingFile(b.dataset.og, { tests, horizon: horizon(), hLabel: HLAB() }); m.textContent = 'Saved — in the Upcoming tests page layout.'; } catch (e) { m.textContent = 'Could not create the file: ' + e.message; }
      b.classList.remove('busy'); }
  });
  box.addEventListener('change', (ev) => { const i = ev.target;
    if ('oon' in i.dataset) { OUT.online = i.checked; i.closest('.dl-chk').classList.toggle('on', i.checked); }
    if ('oto' in i.dataset) OUT.to = i.value;
    prev(); ev.stopPropagation(); });
  prev();
}
