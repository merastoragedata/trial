// Other test results recorded outside the seven circular diagnostic tests: the ICT-2 Y-phase
// post-maintenance tests (ratio, magnetising current, short-circuit, winding resistance, IR / PI)
// and the investigation readings of the neutral-bushing case (thermography, contact resistance,
// core insulation, tertiary closed-delta voltage). Each gets a card on the Tests page and a page
// with its full readings.
import { fmtDate } from './data.js?v=20261223.1622';
import { esc } from './ui.js?v=20261223.1622';
import { IC } from './icons.js?v=20261223.1622';

let EX = null, CS = null;
export async function loadOther() {
  const j = (f) => fetch(`data/${f}?v=${Date.now() >> 16}`).then(r => r.json()).catch(() => null);
  if (!EX) [EX, CS] = await Promise.all([j('extra_tests.json'), j('case_ict2y.json')]);
}
const num = (s) => { const m = String(s).replace(/[−–]/g, '-').match(/[-+]?\d+(\.\d+)?/); return m ? +m[0] : null; };
const isNum = (s) => /^[\s+\-−–]?\d[\d.,]*(\s*(%|V|mV|kV|A|mA|µA|Ω|mΩ|µΩ|GΩ|MΩ|°C|pF|nA))?$/.test(String(s).trim());
const VC = { ok: ['Healthy', 'c-ok'], watch: ['Monitor', 'c-watch'], info: ['Recorded', ''] };

function tbl(head, rows, noteCol) {
  return `<div class="el-tbl"><table class="t seq"><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => {
    const v = c == null ? '' : String(c);
    if (i === 0) return `<td><b>${esc(v)}</b></td>`;
    if (i === noteCol || !isNum(v)) return `<td class="ex-note">${esc(v)}</td>`;
    return `<td class="r">${esc(v)}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
}
const exT = (re) => (EX?.['ICT2|Y']?.tables || []).filter(t => re.test(t.title));
const exBlock = (ts) => ts.map(t => `<div class="ex-t"><h3>${esc(t.title)}</h3>${t.note ? `<p class="ot-note">${esc(t.note)}</p>` : ''}${tbl(t.head, t.rows, t.head.indexOf('Note'))}</div>`).join('');
const rowsOf = (ts) => ts.reduce((a, t) => a + t.rows.length, 0);
const EQ = 'ICT-2 · Y-phase unit (167 MVA, 400/220/33 kV)';
const POST = 'Post-maintenance tests after neutral bushing rod replacement and oil filtration';
const CASE = 'Neutral bushing investigation';

/** Each entry: id, title, what, date, group, n (readings), big / bigK (headline value), v (verdict), body(). */
function list() {
  if (!EX && !CS) return [];
  const L = [];
  const ratio = exT(/^Voltage ratio/);
  if (ratio.length) {
    const devs = ratio.flatMap(t => { const i = t.head.indexOf('% deviation'); return t.rows.map(r => Math.abs(num(r[i]))).filter(x => x != null && Number.isFinite(x)); });
    const mx = Math.max(...devs);
    L.push({ id: 'ratio', title: 'Voltage ratio', what: 'turns ratio at every tap, HV–IV, HV–LV and IV–LV, against the nameplate voltages', date: '2026-10-21', group: POST, n: rowsOf(ratio),
      big: `±${mx.toFixed(3)} %`, bigK: 'largest deviation from the nameplate ratio (IEC 60076-1 tolerance ±0.5 %)', v: mx <= 0.5 ? 'ok' : 'watch', body: () => exBlock(ratio) });
  }
  const oc = exT(/^Open-circuit/);
  if (oc.length) L.push({ id: 'oc', title: 'Magnetising (open-circuit) current', what: 'current drawn with the other windings open, at taps 1, 9 and 17', date: '2026-10-21', group: POST, n: rowsOf(oc),
    big: `${rowsOf(oc)}`, bigK: 'readings recorded · for comparison with the factory and sister-unit values', v: 'info', body: () => exBlock(oc) });
  const sc = exT(/^Short-circuit/);
  if (sc.length) L.push({ id: 'sc', title: 'Short-circuit test', what: 'current with the secondary shorted, at taps 1, 9 and 17', date: '2026-10-21', group: POST, n: rowsOf(sc),
    big: `${rowsOf(sc)}`, bigK: 'readings recorded · connections to be confirmed before comparison', v: 'info', body: () => exBlock(sc) });
  const wr = exT(/^Winding resistance/);
  if (wr.length) L.push({ id: 'wr', title: 'Winding resistance', what: 'DC resistance of the HV, IV and LV windings (DV Power, 20 A)', date: '2026-10-22', group: POST, n: rowsOf(wr),
    big: `${rowsOf(wr)}`, bigK: 'taps recorded · winding temperature not recorded, so no correction to 75 °C', v: 'info', body: () => exBlock(wr) });
  const ir = exT(/^Insulation resistance/);
  if (ir.length) {
    const t = ir[0], pi = t.rows.map(r => num(r[t.head.length - 1])).filter(x => x != null), mn = Math.min(...pi);
    L.push({ id: 'irpi', title: 'Insulation resistance & polarisation index', what: 'IR at 15 s, 60 s and 600 s at 5 kV between winding groups and earth', date: '2026-10-22', group: POST, n: rowsOf(ir),
      big: mn.toFixed(2), bigK: 'lowest polarisation index (R600 ÷ R60) · IEEE 43 guide: 2 or more is good', v: mn >= 2 ? 'ok' : 'watch', body: () => exBlock(ir) });
  }
  if (CS) {
    const C = CS, caseLink = `<p class="ot-link"><a class="btn sm" href="${'#/case/' + C.id}">${IC.arrow} Full case history</a></p>`;
    if (C.thermo?.length) { const mx = Math.max(...C.thermo.flatMap(r => String(r.max).split('/').map(num)).filter(x => x != null));
      L.push({ id: 'thermo', title: 'Thermography · neutral bushing', what: 'infrared temperature of the HV neutral bushing stud and connections', date: '2026-09-19', group: CASE, n: C.thermo.length,
        big: `${mx} °C`, bigK: 'hottest reading on the neutral bushing stud, before the rod was replaced', v: 'info',
        body: () => tbl(['Date', 'Time', 'Max °C', 'ICT load (MW)', 'Note'], C.thermo.map(r => [r.date, r.time, r.max, r.load, r.note]), 4) + caseLink }); }
    if (C.crm?.length) { const mx = Math.max(...C.crm.map(r => +r.uohm).filter(Number.isFinite));
      L.push({ id: 'crm', title: 'Contact resistance · lead to stud', what: 'micro-ohm readings across the lead, thimble, rod and stud of the neutral bushing', date: '2026-10-05', group: CASE, n: C.crm.length,
        big: `${mx} µΩ`, bigK: 'highest span reading · ' + (C.crmMeta || ''), v: 'info',
        body: () => `<p class="ot-note">${esc(C.crmMeta || '')}</p>` + tbl(['Group', 'Ref', 'Test span', 'Resistance (µΩ)'], C.crm.map(r => [r.grp, r.ref, r.span, r.uohm]), 2) + caseLink }); }
    if (C.ir?.length) { const mn = Math.min(...C.ir.map(r => +r.gohm).filter(Number.isFinite));
      L.push({ id: 'coreir', title: 'Core and frame insulation resistance', what: 'core–frame, frame–tank and core–tank insulation with the earthing link removed', date: '2026-10-06', group: CASE, n: C.ir.length,
        big: `${mn} GΩ`, bigK: 'lowest reading · ' + (C.irMeta || ''), v: 'info',
        body: () => `<p class="ot-note">${esc(C.irMeta || '')}</p>` + tbl(['Measured between', 'Time', 'IR (GΩ)', 'Test voltage (V)', 'Current (nA)'], C.ir.map(r => [r.pair, r.time, r.gohm, r.v, r.na])) + caseLink }); }
    if (C.delta?.length) L.push({ id: 'delta', title: 'Tertiary closed-delta voltage', what: '33 kV PT secondary voltages of the ICT tertiary, ICT-1 compared with ICT-2', date: null, group: CASE, n: C.delta.length,
      big: `${C.delta.length}`, bigK: 'points compared, ICT-1 against ICT-2 · ' + (C.deltaMeta || ''), v: 'info',
      body: () => `<p class="ot-note">${esc(C.deltaMeta || '')}</p>` + tbl(['Measured between', 'ICT-1 (V)', 'ICT-2 (V)'], C.delta.map(r => [r.pair, r.ict1, r.ict2])) + caseLink });
  }
  return L;
}

const verdict = (v) => `<span class="ot-v ${VC[v][1]}">${VC[v][0]}</span>`;
/** Cards for the Tests page. */
export function otherCards(artFn) {
  const L = list(); if (!L.length) return '';
  const groups = [...new Set(L.map(x => x.group))];
  return `<h2 class="ot-h">Other test results</h2><p class="ot-sub">Tests recorded outside the seven circular tests. Open a card for the full readings.</p>`
    + groups.map(g => `<h3 class="ot-g">${esc(g)} · ${esc(EQ)}</h3><div class="tcards ot-cards">${L.filter(x => x.group === g).map(x => `<a class="tcard ot-card" href="#/other/${x.id}"><div class="tc-art">${artFn('transformer', { alt: x.title })}</div>
      <div class="tc-b"><div class="tc-eq">${esc(EQ)}${x.date ? ' · ' + fmtDate(x.date) : ''}</div><h2>${esc(x.title)}</h2><p class="tc-what">${esc(x.what)}</p>
        <div class="tc-row ot-row"><div class="ot-big"><b>${esc(x.big)}</b><small>${esc(x.bigK)}</small></div>${verdict(x.v)}</div>
        <div class="tc-f"><span><b>${x.n}</b> readings</span><span>${x.date ? 'tested <b>' + fmtDate(x.date) + '</b>' : 'date not on the document'}</span><span class="go">Open ${IC.arrow}</span></div></div></a>`).join('')}</div>`).join('')
    + `<div class="ot-more"><a class="btn" href="#/xtests">${IC.arrow} Additional tests recorded at site (CVT, DCRM, battery, earth resistance, DFR …)</a></div>`;
}
/** Full page for one of these tests. */
export async function otherPage(id, mount, heroHead, setCrumbs) {
  await loadOther();
  const x = list().find(z => z.id === id);
  setCrumbs([['Major works', '#/works'], ['ICT-2 Y-phase neutral bushing', '#/case/ict2-y-nb'], [x ? x.title : 'Test']]);
  if (!x) { mount.innerHTML = heroHead('Tests', 'Test not found', 'This test result is not available.'); return; }
  mount.innerHTML = heroHead(x.group, x.title, `${esc(EQ)}${x.date ? ' · tested ' + fmtDate(x.date) : ''}. ${esc(x.what[0].toUpperCase() + x.what.slice(1))}.`)
    + `<section class="card ot-page"><div class="ot-sum"><div class="ot-big"><b>${esc(x.big)}</b><small>${esc(x.bigK)}</small></div>${verdict(x.v)}<a class="btn sm" href="#/pu/ICT2/Y">${IC.arrow} ICT-2 Y-phase unit page</a></div>
      ${x.body()}</section>`;
}

/** Links to the post-maintenance test pages, for the case report. */
export async function postTestLinks() {
  await loadOther();
  return list().filter(x => x.group === POST).map(x => `<a class="cs-tl" href="#/other/${x.id}"><b>${esc(x.title)}</b><span>${x.date ? fmtDate(x.date) + ' · ' : ''}${x.n} readings · ${esc(x.big)}</span><em class="ot-v ${VC[x.v][1]}">${VC[x.v][0]}</em></a>`).join('');
}
