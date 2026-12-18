// Downloads page: pick tests, bays / equipment and a period, then save the results as
// an Excel workbook (one sheet per test) or a PDF (one table per test). Values are the
// same records, columns and decimals as the detailed results tables on the test pages.
import { DB, TESTS, unitName, bayLabel, isTF, fmt, fmtDate, sortUnits, done } from './data.js?v=20261218.1422';
import { model, COLS, fullName, curFY, fyRange, prevFY } from './results.js?v=20261218.1422';
import { esc, $, $$ } from './ui.js?v=20261218.1422';

const TK = () => Object.keys(TESTS);
const SEL = { tests: null, units: null, period: 'all', from: '', to: '', latest: false };
const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const plain = (s) => String(s).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const loadScript = (src) => new Promise((res, rej) => { if (document.querySelector(`script[src="${src}"]`)) return res(); const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Could not load ' + src)); document.head.appendChild(s); });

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
function collect() {
  const [from, to] = period(), out = [];
  for (const t of TK().filter(t => SEL.tests.has(t))) {
    const units = [];
    for (const U of model(t).units) {
      if (!SEL.units.has(U.u)) continue;
      const es = [];
      for (const e of U.es) {
        let rows = e.rows.filter(r => !r.excluded && r.date >= from && r.date <= to);
        if (SEL.latest) { const L = rows.filter(done).at(-1); rows = L ? rows.filter(r => r.date === L.date && done(r)) : []; }
        if (rows.length) es.push({ e, rows });
      }
      if (es.length) units.push({ u: U.u, es });
    }
    if (units.length) out.push({ t, units, n: units.reduce((a, x) => a + x.es.reduce((b, y) => b + y.rows.length, 0), 0) });
  }
  return out;
}
const cellV = (r, c) => c.k === 'mode' ? (r.mode || 'UST') : c.k === 'season' ? (r.season || '') : c.k === 'pos' ? (r.pos || '') : r.v[c.k];
const head = (t) => ['Equipment', 'Element', 'Session', 'Date of test', ...COLS[t].map(c => plain(c.label)), 'Remarks'];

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
      aoa.push([unitName(U.u), fullName(d.t, U.u, e.sub, true), r.ses || '', new Date(r.date + 'T00:00:00'), ...cols.map(c => { const v = cellV(r, c); return v == null || v === '' ? '' : v; }), r.rem || '']);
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
async function toPdf(data) {
  await loadScript('vendor/jspdf.umd.min.js'); await loadScript('vendor/jspdf.plugin.autotable.min.js');
  if (!FONT) FONT = await Promise.all(['DejaVuSansCondensed', 'DejaVuSansCondensed-Bold'].map(f => fetch(`vendor/fonts/${f}.ttf`).then(r => r.arrayBuffer()).then(b64)));
  const pdf = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' }), site = DB.site.substation;
  pdf.addFileToVFS('dj.ttf', FONT[0]); pdf.addFont('dj.ttf', 'dj', 'normal'); pdf.addFileToVFS('djb.ttf', FONT[1]); pdf.addFont('djb.ttf', 'dj', 'bold'); pdf.setFont('dj', 'normal');
  const brand = [11, 83, 148];
  data.forEach((d, i) => {
    if (i) pdf.addPage();
    pdf.setFont('dj', 'bold'); pdf.setFontSize(15); pdf.setTextColor(...brand); pdf.text(`${TESTS[d.t].name}`, 10, 13);
    pdf.setFont('dj', 'normal'); pdf.setFontSize(9.5); pdf.setTextColor(70); pdf.text(`${site.name} · ${site.org} · ${PLAB()}${SEL.latest ? ' · latest test of each element' : ''} · ${d.n} rows`, 10, 19);
    const cols = COLS[d.t], H = head(d.t).slice(1), n = H.length, body = [];
    for (const U of d.units) {
      body.push([{ content: unitName(U.u), colSpan: n, styles: { fillColor: [230, 239, 249], textColor: brand, fontStyle: 'bold', fontSize: 8.5, halign: 'left' } }]);
      for (const { e, rows } of U.es) for (const r of rows) body.push([fullName(d.t, U.u, e.sub, true), r.ses || '', fmtDate(r.date), ...cols.map(c => { const v = cellV(r, c); return c.txt ? (v || '') : v == null ? '' : fmt(v, c.dp); }), r.rem || '']);
    }
    const colStyles = { 0: { cellWidth: 30, halign: 'left' }, 1: { cellWidth: 13 }, 2: { cellWidth: 19 } }; colStyles[n - 1] = { cellWidth: Math.max(32, 277 - 60 - cols.length * 13), halign: 'left' };
    pdf.autoTable({ head: [H], body, startY: 23, margin: { left: 10, right: 10, top: 14, bottom: 12 }, theme: 'grid',
      styles: { font: 'dj', fontSize: cols.length > 12 ? 6.6 : 7.6, cellPadding: 1.1, halign: 'center', valign: 'middle', lineColor: [190, 200, 212], lineWidth: 0.15, textColor: [25, 32, 44], overflow: 'linebreak' },
      headStyles: { font: 'dj', fontStyle: 'bold', fillColor: brand, textColor: 255, halign: 'center', valign: 'middle' },
      alternateRowStyles: { fillColor: [248, 250, 253] }, columnStyles: colStyles,
      didDrawPage: () => { pdf.setFont('dj', 'normal'); pdf.setFontSize(8); pdf.setTextColor(120); pdf.text(`${TESTS[d.t].short} · ${site.name}`, 10, 205); pdf.text(`Page ${pdf.getNumberOfPages()}`, 287, 205, { align: 'right' }); } });
  });
  pdf.save(`Karjat_Diagnostic_Results_${iso(new Date())}.pdf`);
}

// ------------------------------------------------------------------ page
export function downloadsPage(mount, headFn) {
  const units = allUnits();
  if (!SEL.tests) SEL.tests = new Set(TK());
  if (!SEL.units) SEL.units = new Set(units);
  const groups = ['tf', '400', '220', 'oth'].map(g => [g, units.filter(u => GROUP(u) === g)]).filter(([, us]) => us.length);
  const chk = (attr, val, on, label, sub = '', tip = '') => `<label class="dl-chk ${on ? 'on' : ''}" ${tip ? `title="${esc(tip)}"` : ''}><input type="checkbox" ${attr}="${esc(val)}" ${on ? 'checked' : ''}><span class="box" aria-hidden="true"></span><span class="lb"><b>${label}</b>${sub ? `<small>${sub}</small>` : ''}</span></label>`;
  mount.innerHTML = headFn('Downloads', 'Download test results', 'Choose the tests, the bays or equipment and the period. Results are saved exactly as shown in the detailed tables, as an Excel workbook (one sheet per test) or a PDF (one table per test).') + `
  <div class="dl">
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
  </div>`;
  const sum = () => {
    const d = collect(), n = d.reduce((a, x) => a + x.n, 0);
    $('#dlSum', mount).innerHTML = `<div><span>Tests</span><b>${SEL.tests.size} / ${TK().length}</b></div><div><span>Bays &amp; equipment</span><b>${SEL.units.size} / ${units.length}</b></div><div><span>Period</span><b>${esc(PLAB())}</b></div><div><span>Rows to download</span><b class="num">${n.toLocaleString('en-IN')}</b></div>`;
    $$('[data-go]', mount).forEach(b => b.disabled = !n);
    return d;
  };
  const sync = () => { $$('.dl-chk', mount).forEach(l => l.classList.toggle('on', l.querySelector('input').checked)); groups.forEach(([g, us]) => { const b = $(`[data-grp="${g}"]`, mount); if (b) b.textContent = us.every(u => SEL.units.has(u)) ? 'Clear group' : 'Select group'; }); sum(); };
  mount.addEventListener('change', (ev) => {
    const i = ev.target;
    if (i.dataset.t) i.checked ? SEL.tests.add(i.dataset.t) : SEL.tests.delete(i.dataset.t);
    else if (i.dataset.u) i.checked ? SEL.units.add(i.dataset.u) : SEL.units.delete(i.dataset.u);
    else if ('latest' in i.dataset) SEL.latest = i.checked;
    else if ('from' in i.dataset) SEL.from = i.value;
    else if ('to' in i.dataset) SEL.to = i.value;
    sync();
  });
  mount.addEventListener('click', async (ev) => {
    const b = ev.target.closest('button'); if (!b) return;
    const setAll = (kind, on, list) => { (list || (kind === 't' ? TK() : units)).forEach(v => { const s = kind === 't' ? SEL.tests : SEL.units; on ? s.add(v) : s.delete(v); const el = $(`input[data-${kind}="${CSS.escape(v)}"]`, mount); if (el) el.checked = on; }); sync(); };
    if (b.dataset.all) setAll(b.dataset.all, true);
    else if (b.dataset.none) setAll(b.dataset.none, false);
    else if (b.dataset.grp) { const us = groups.find(([g]) => g === b.dataset.grp)[1]; setAll('u', !us.every(u => SEL.units.has(u)), us); }
    else if (b.dataset.p) { SEL.period = b.dataset.p; $$('[data-p]', mount).forEach(x => x.classList.toggle('on', x === b)); $('.dl-range', mount).classList.toggle('hide', SEL.period !== 'range'); sum(); }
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
