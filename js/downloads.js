// Downloads page: pick tests, bays / equipment and a period, then save the results as
// an Excel workbook (one sheet per test) or a PDF (one table per test). Values are the
// same records, columns and decimals as the detailed results tables on the test pages.
import { DB, TESTS, unitName, bayLabel, bayTitle, isTF, fmt, fmtDate, sortUnits, done } from './data.js?v=20261226.1716';
import { pendingData, keyText, PEND_INTRO, EYE } from './pages.js?v=20261226.1716';
import { NOUN, remOn } from './results.js?v=20261226.1716';
import { oltcHeld, oltcRemark } from './rules.js?v=20261226.1716';
import { model, COLS, fullName, curFY, fyRange, prevFY, nextFY, progress } from './results.js?v=20261226.1716';
import { esc, $, $$, modal } from './ui.js?v=20261226.1716';
import { blankXlsx } from './xtests.js?v=20261226.1716';
import { XL, saveBook, addSheet, zebra, pdfDoc, heading, table, band, footer, say, BW, orientPicker, wireOrient, pdfPreview } from './xport.js?v=20261226.1716';
import { elemDue, lastRowDate } from './rules.js?v=20261226.1716';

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
export { abbr } from './data.js?v=20261226.1716';
import { abbr } from './data.js?v=20261226.1716';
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
const DLI = '<svg viewBox="0 0 24 24" aria-hidden="true" class="ic-eye"><path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19h14"/></svg>';
// save, or show the very same file in the preview
const finish = (pdf, name, pv) => pv ? pdfPreview(pdf, pv, name, modal) : pdf.save(name);
async function toExcel(data) {
  const X = await XL(), wb = X.utils.book_new(), site = DB.site.substation;
  const I = [{ r: 'title', v: [`${site.name} · ${site.org} — diagnostic test results`] }, { r: 'sub', v: [`Period: ${PLAB()}${SEL.latest ? ' · latest test of each element only' : ''} · generated ${fmtDate(iso(new Date()))} from the EHV Diagnostic Portal`] }, { r: 'blank', v: [] },
    { r: 'head', v: ['Test', 'Sheet', 'Bays / equipment', 'Rows'] }];
  data.forEach(d => I.push({ r: 'body', v: [TESTS[d.t].name, TESTS[d.t].short, d.units.length, d.n], a: ['l', 'l', 'c', 'c'] }));
  addSheet(X, wb, 'Index', zebra(I), { min: [34, 16, 14, 10] });
  for (const d of data) {
    const cols = COLS[d.t], H = head(d.t), R = [{ r: 'title', v: [TESTS[d.t].name] }, { r: 'sub', v: [`${site.name} · ${PLAB()}${SEL.latest ? ' · latest test of each element' : ''} · ${d.n} rows`] }, { r: 'blank', v: [] }, { r: 'head', v: H.slice(1) }];
    const z = ['', '', 'dd-mmm-yyyy', ...cols.map(c => c.txt ? '' : c.dp ? '0.' + '0'.repeat(c.dp) : '0'), ''];
    for (const U of d.units) { R.push({ r: 'group', v: [unitName(U.u)] });
      for (const { e, rows } of U.es) for (const r of rows)
        R.push({ r: 'body', v: [fullName(d.t, U.u, e.sub, true), r.ses || '', new Date(r.date + 'T00:00:00'), ...cols.map(c => { const v = cellV(r, c); return v == null || v === '' ? '' : v; }), ...(remOn(d.t) ? [r.rem || ''] : [])], z, a: ['l', 'c', 'c', ...cols.map(() => 'c'), 'l'] }); }
    addSheet(X, wb, TESTS[d.t].short, zebra(R), { min: [30, 10, 13, ...cols.map(() => 9), 30], max: [50, 12, 14, ...cols.map(() => 16), 60], filter: false });
  }
  saveBook(X, wb, `Karjat_Diagnostic_Results_${iso(new Date())}.xlsx`);
}

// ------------------------------------------------------------------ PDF
const newPdf = () => pdfDoc();
function resultsTable(pdf, d, title, sub, foot) {
  const y = heading(pdf, title, sub);
  const cols = COLS[d.t], H = head(d.t).slice(1), n = H.length, body = [];
  for (const U of d.units) {
    body.push(band(unitName(U.u), n));
    for (const { e, rows } of U.es) for (const r of rows) body.push([fullName(d.t, U.u, e.sub, true), r.ses || '', fmtDate(r.date), ...cols.map(c => { const v = cellV(r, c); return c.txt ? (v || '') : v == null ? '' : fmt(v, c.dp); }), ...(remOn(d.t) ? [r.rem || ''] : [])]);
  }
  const colStyles = { 0: { cellWidth: 34, halign: 'left' }, 1: { cellWidth: 14 }, 2: { cellWidth: 20 } }; if (remOn(d.t)) colStyles[n - 1] = { cellWidth: Math.max(32, 277 - 68 - cols.length * 13), halign: 'left' };
  table(pdf, { head: [H], body, startY: y, styles: { fontSize: cols.length > 12 ? 7.4 : 8.4 }, columnStyles: colStyles, didDrawPage: foot });
}
const ftr = (pdf, txt) => footer(pdf, `${txt} · ${DB.site.substation.name}`);
async function toPdf(data, pv) {
  const pdf = await newPdf(), site = DB.site.substation;
  data.forEach((d, i) => {
    if (i) pdf.addPage();
    resultsTable(pdf, d, TESTS[d.t].name, `${site.name} · ${site.org} · ${PLAB()}${SEL.latest ? ' · latest test of each element' : ''} · ${d.n} rows`, ftr(pdf, TESTS[d.t].short));
  });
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
  table(pdf, { head: [['Bay / equipment', 'Population', 'Target this FY', 'Tested this FY', 'Progress', 'Last tested', 'Next due']], body, startY: y, styles: { fontSize: 9.4 },
    columnStyles: { 0: { cellWidth: 105, halign: 'left' } }, didDrawPage: ftr(pdf, `${TESTS[t].short} · progress`) });
}
async function toFullPdf(pv) {
  const pdf = await newPdf(), site = DB.site.substation, fy = curFY(), [a, b] = fyRange(fy);
  const det = collect(period(), SEL.latest), inFY = SEL.withFY ? collect([iso(a), iso(b)], false) : [];
  const ts = TK().filter(t => SEL.tests.has(t)); let first = true;
  for (const t of ts) {
    if (!first) pdf.addPage(); first = false;
    progressPage(pdf, t);
    const d = det.find(x => x.t === t);
    if (d) { pdf.addPage(); resultsTable(pdf, d, `${TESTS[t].name} · detailed test results`, `${site.name} · ${PLAB()}${SEL.latest ? ' · latest test of each element' : ''} · ${d.n} rows`, ftr(pdf, `${TESTS[t].short} · detailed results`)); }
    const f = inFY.find(x => x.t === t);
    if (SEL.withFY) { pdf.addPage(); if (f) resultsTable(pdf, f, `${TESTS[t].name} · test results in FY ${fy}`, `${site.name} · ${fmtDate(iso(a))} to ${fmtDate(iso(b))} · ${f.n} rows`, ftr(pdf, `${TESTS[t].short} · FY ${fy}`));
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
      <p class="dl-fsub">All test results in one PDF, using the tests and bays chosen above. For each test, in this order:</p>
      <ol class="dl-order"><li><b>Progress page</b> · FY ${curFY()} target, tested and progress per bay / equipment</li><li><b>Detailed test results</b> · period chosen in step 3</li><li class="${SEL.withFY ? '' : 'off'}" id="dlFyLi"><b>Test results in this FY</b> · included only when ticked below</li></ol>
      <label class="dl-chk ${SEL.withFY ? 'on' : ''}"><input type="checkbox" data-withfy ${SEL.withFY ? 'checked' : ''}><span class="box" aria-hidden="true"></span><span class="lb"><b>Include test results in this FY (${curFY()})</b><small>adds a third part for each test</small></span></label></div>
      <div class="dl2-btns"><button class="btn" data-full="pv">${EYE}Preview</button><button class="btn" data-full="pdf">${DLI}Download complete report</button></div>
      <div class="dl-msg" id="dlMsg2" role="status" aria-live="polite"></div></section>
    </aside></div>
    <div class="dl2-p" data-panel="reg" ${tab === 'reg' ? '' : 'hidden'}>
    <section class="card dl-go dl-full"><div class="dl-fh"><h2>Equipment registers and record formats</h2>
      <ul class="dl-reg"><li><a class="btn" href="docs/Karjat_Bushing_Details.xlsx" download>⬇ Bushing details (no test results)</a><small>every ICT and reactor bushing: position, serial number (corrected from the factory reports), make, type and ratings</small></li>
      <li><button class="btn" data-blankx>⬇ Blank formats · additional tests (Excel)</button><small>one sheet per test shown at this substation: CVT / PT tan δ, CB DCRM, battery capacity, earth resistance, OLTC continuity, DFR, excitation current, IR / PI</small></li></ul></div></section>
  </div></div>`;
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
  return { P, site, title: 'Pending tests', eyebrow: 'Planning', sub: `${site.name} · ${site.org} · due ${o.hLabel} · generated ${fmtDate(iso(new Date()))}`, sum,
    secs: P.sections.filter(s => s.L.length).map(s => ({ ...s, head: `${TESTS[s.t].name}`, meta: `${s.L.length} ${NOUN[s.t][s.L.length === 1 ? 0 : 1]} in ${s.byU.size} ${s.byU.size === 1 ? 'bay / unit' : 'bays / units'} · ${s.od} overdue`,
      cols: ['Bay / unit', cap(NOUN[s.t][0]), 'Last tested', 'Last result', 'Next due', 'Days'] })) };
}
export async function upcomingFile(kind, o) { return kind === 'pdf' || kind === 'pv' ? upcomingPdf(kind === 'pv' ? { ...o, preview: 'Preview · ' + (o.title || 'Upcoming tests') } : o) : upcomingXlsx(o); }
async function upcomingPdf(o) {
  const M = upcomingModel(o), pdf = await newPdf();
  let y = heading(pdf, `${M.title}`, `${PEND_INTRO} ${M.sub}`);
  say(pdf, M.sum, 10, y + 2, { size: 11, bold: true }); y += 4;
  table(pdf, { startY: y + 1, head: [o.tests.map(t => TESTS[t].name)],
    body: [o.tests.map(t => { const s = M.P.sections.find(z => z.t === t); return `${s.L.length} pending · ${s.od ? s.od + ' overdue' : 'none overdue'}`; })],
    styles: { fontSize: 9.4 }, didParseCell: (d) => { if (d.section === 'body' && /\d+ overdue/.test(d.cell.raw)) d.cell.styles.fontStyle = 'bold'; } });
  y = pdf.lastAutoTable.finalY + 7;
  for (const s of M.secs) {
    if (y > pdf.PH - 32) { pdf.addPage(); y = 16; }
    say(pdf, s.head, 10, y, { size: 12.5, bold: true }); pdf.setFontSize(12.5); const hw = pdf.getTextWidth(s.head);
    say(pdf, s.meta, 10 + hw + 4, y, { size: 9.8, color: BW.soft });
    y += 2;
    if (s.t === 'dga' && s.L.some(x => oltcHeld('dga', x.e.sub))) { pdf.setFont('dj', 'normal'); pdf.setFontSize(9); pdf.setTextColor(...BW.soft); const r = pdf.splitTextToSize('Note — OLTC DGA: ' + oltcRemark(), pdf.PW - 20); pdf.text(r, 10, y + 4); y += r.length * 3.9 + 2; }
    const body = [];
    for (const [u, xs] of s.byU) xs.forEach((x, i) => {
      const row = [];
      if (i === 0) row.push({ content: `${unitName(u)}\n${unitSub(u)}`, rowSpan: xs.length, styles: { halign: 'left', valign: 'top', fontStyle: 'bold' } });
      row.push({ content: fullName(s.t, u, x.e.sub, true), styles: { halign: 'left' } }, x.e.L ? fmtDate(x.e.L.date) : 'never tested', keyText(s.t, x.e.L), pDue(x), pDays(x));
      body.push(row);
    });
    table(pdf, { startY: y + 1, head: [s.cols], body, alternateRowStyles: { fillColor: [255, 255, 255] },
      columnStyles: { 0: { cellWidth: 62 }, 1: { cellWidth: 70 }, 2: { cellWidth: 26 }, 3: { cellWidth: 62 }, 4: { cellWidth: 26 }, 5: { cellWidth: 31 } },
      didParseCell: (d) => { if (d.section === 'body' && /overdue/.test(d.cell.raw)) d.cell.styles.fontStyle = 'bold'; },
      didDrawPage: ftr(pdf, 'Pending tests') });
    y = pdf.lastAutoTable.finalY + 8;
  }
  if (!M.secs.length) say(pdf, 'Nothing pending up to this date.', 10, y + 4, { size: 11 });
  finish(pdf, `Karjat_Pending_Tests_${iso(new Date())}.pdf`, o.preview);
}
async function upcomingXlsx(o) {
  const X = await XL(), M = upcomingModel(o), R = [];
  R.push({ r: 'title', v: [M.title] }, { r: 'note', v: [PEND_INTRO] }, { r: 'sub', v: [M.sub] }, { r: 'section', v: [M.sum] }, { r: 'blank', v: [] },
    { r: 'head', v: ['Test', 'Pending', 'Overdue'] });
  o.tests.forEach(t => { const s = M.P.sections.find(z => z.t === t); R.push({ r: 'body', v: [TESTS[t].name, s.L.length, s.od], b: [false, false, s.od > 0], a: ['l', 'c', 'c'] }); });
  for (const s of M.secs) {
    R.push({ r: 'blank', v: [] }, { r: 'section', v: [`${s.head} — ${s.meta}`] });
    if (s.t === 'dga' && s.L.some(x => oltcHeld('dga', x.e.sub))) R.push({ r: 'note', v: ['OLTC DGA: ' + oltcRemark()] });
    R.push({ r: 'head', v: s.cols });
    for (const [u, xs] of s.byU) xs.forEach((x, i) => R.push({ r: 'body', v: [`${unitName(u)} — ${unitSub(u)}`, fullName(s.t, u, x.e.sub, true), x.e.L ? fmtDate(x.e.L.date) : 'never tested', keyText(s.t, x.e.L), pDue(x), pDays(x)],
      b: [i === 0, false, false, false, /overdue/.test(pDays(x)), /overdue/.test(pDays(x))], a: ['l', 'l', 'c', 'l', 'c', 'c'] }));
  }
  const wb = X.utils.book_new(); addSheet(X, wb, 'Pending tests', zebra(R), { min: [34, 34, 13, 30, 13, 16], max: [46, 46, 14, 42, 16, 22] });
  saveBook(X, wb, `Karjat_Pending_Tests_${iso(new Date())}.xlsx`);
}
/** Outage-list block: horizon, in-service toggle, preview and the two download buttons. */
export function outageBlock(opts = {}) {
  if (opts.h) OUT.h = opts.h; if (opts.to) OUT.to = opts.to;
  return `<section class="card ob" id="outages"><div class="ob-h"><div><h2>Upcoming outages</h2><p class="dim">Bays and equipment that need a shutdown for a diagnostic test, earliest first. One line per bay, with every test due in it, so a single outage can cover them all.</p></div></div>
    <div class="ob-ctl"><div class="seg" role="group" aria-label="Due within">${[['30', 'Next 30 days'], ['60', 'Next 60 days'], ['90', 'Next 90 days'], ['fy', 'This FY'], ['nfy', `Till end of FY ${nextFY()}`], ['date', 'Up to a date']].map(([k, l]) => `<button class="${OUT.h === k ? 'on' : ''}" data-oh="${k}">${l}</button>`).join('')}</div>
      <label class="ob-date ${OUT.h === 'date' ? '' : 'hide'}">Up to <input type="date" data-oto value="${OUT.to}"></label>
      <label class="dl-chk ob-on ${OUT.online ? 'on' : ''}"><input type="checkbox" data-oon ${OUT.online ? 'checked' : ''}><span class="box" aria-hidden="true"></span><span class="lb"><b>Include in-service tests</b><small>LA leakage current and DGA oil samples</small></span></label></div>
    <div class="ob-prev" id="obPrev"></div>
    <div class="xp-bar2 ob-bar">${orientPicker()}<div class="dl2-btns"><button class="btn" data-og="pv">${EYE}Preview PDF</button><button class="btn" data-og="xlsx">${DLI}Excel</button><button class="btn pri" data-og="pdf">${DLI}PDF</button></div><span class="ob-msg" id="obMsg" role="status" aria-live="polite"></span></div></section>`;
}
export function wireOutages(root) {
  const box = $('#outages', root); if (!box) return; wireOrient(box);
  const prev = () => { const L = outageList(), od = L.filter(o => o.due < DB.today).length;
    $('#obPrev', box).innerHTML = L.length ? `<p class="ob-sum"><b>${L.length}</b> bays / units due ${esc(HLAB())}${od ? `, <b class="due due-red">${od} already overdue</b>` : ''}.</p>
      <ol class="ob-list">${L.slice(0, 8).map(o => `<li class="${o.due < DB.today ? 'od' : ''}"><span class="ob-n">${esc(abbr(o.u))}</span><span class="ob-t">${esc(testsTxt(o.xs))}</span><span class="ob-d">${fmtDate(dISO(o.due))}</span></li>`).join('')}</ol>${L.length > 8 ? `<p class="dim">and ${L.length - 8} more in the file.</p>` : ''}`
      : '<p class="ob-sum">No outage is needed in this period.</p>';
    $$('[data-og]', box).forEach(b => b.disabled = !L.length); return L; };
  box.addEventListener('click', async (ev) => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.oh) { OUT.h = b.dataset.oh; $$('[data-oh]', box).forEach(x => x.classList.toggle('on', x === b)); $('.ob-date', box).classList.toggle('hide', OUT.h !== 'date'); prev(); }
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
