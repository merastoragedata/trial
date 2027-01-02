// Planning & reporting pages: pending tests by horizon, and results by date.
import { DB, TESTS, fmt, fmtDate, toDate, kvOf, isTF, unitName, bayTitle, done, recs, ELEM, sortUnits, bay2 } from './data.js?v=20270102.0438';
import { elemDue, lastRowDate, statusOf, oltcHeld, oltcRemark, setOltcRemark } from './rules.js?v=20270102.0438';
import { model, countEls, countN, PNOUN, fullName, dueTxt, fyRange, curFY, cellSev, NOUN, elHref, COLS } from './results.js?v=20270102.0438';
import { esc, $, $$, pill, phase } from './ui.js?v=20270102.0438';
import { upcomingFile } from './downloads.js?v=20270102.0438';
import { orientPicker, wireOrient } from './xport.js?v=20270102.0438';
import { extraInRange } from './extra.js?v=20270102.0438';
import { isAdmin } from './edit.js?v=20270102.0438';
import { IC } from './icons.js?v=20270102.0438';

const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const addDays = (d, n) => new Date(d.getTime() + n * 864e5);
export const EYE = '<svg viewBox="0 0 24 24" aria-hidden="true" class="ic-eye"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const days = (d) => Math.round((d - DB.today) / 864e5);
const TKEYS = () => Object.keys(TESTS);
const testChips = (sel, base) => `<div class="seg wrap">${[['all', 'All tests'], ...TKEYS().map(t => [t, TESTS[t].short || TESTS[t].name])].map(([k, l]) => `<a class="${sel === k ? 'on' : ''}" href="${base(k)}">${esc(l)}</a>`).join('')}</div>`;
const qs = (o) => '?' + Object.entries(o).filter(([, v]) => v != null && v !== '').map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');

// the value(s) that matter most for each test — shown as the last result in the planning lists
const KEYV = { ct: [['tand20', 'tan δ', '%', 3], ['C', 'C', 'pF', 1]], bushing: [['tand20', 'tan δ', '%', 3], ['C', 'C', 'pF', 1]], winding: [['tand20', 'tan δ', '%', 3], ['C', 'C', 'pF', 1]],
  cb_crm: [['R', 'R', 'µΩ', 1]], cb_timing: [['open1', 'Trip TC1', 'ms', 1], ['open2', 'Trip TC2', 'ms', 1], ['close', 'Close', 'ms', 1]], sf6: [['dp', 'Dew pt', '°C', 1], ['ppm', 'Moisture', 'ppm', 0]], la: [['Icorr', 'Icorr', 'µA', 0]], dga: [['TDCG', 'TDCG', 'ppm', 0], ['C2H2', 'C₂H₂', 'ppm', 1]] };
/** Last result as a neat grid: one row per record (phase badge first), one column per key value, label + unit in a header row. */
export function keyGrid(t, recs, { phase = true } = {}) {
  const rs = recs.filter(Boolean); if (!rs.length) return '<span class="dim">—</span>';
  const keys = KEYV[t].filter(([k]) => rs.some(r => r.v[k] != null)); if (!keys.length) return '<span class="dim">no reading</span>';
  const ph = phase && rs.some(r => r.ph && r.ph !== '-');
  const cols = `${ph ? '34px ' : ''}repeat(${keys.length}, minmax(64px, 1fr))`;
  const head = (ph ? '<span class="kvh"></span>' : '') + keys.map(([, lab, un]) => `<span class="kvh">${lab}<small>${un}</small></span>`).join('');
  const body = rs.map(r => (ph ? `<span class="kvp ph-${r.ph}">${r.ph && r.ph !== '-' ? r.ph : ''}</span>` : '') + keys.map(([k, , , dp]) => { const v = r.v[k], sv = v == null ? '' : cellSev(t, k, v, r); return `<span class="kvv ${sv && sv !== 'ok' ? 'c-' + sv : ''}">${v == null ? '—' : fmt(v, dp)}</span>`; }).join('')).join('');
  return `<div class="kvg" style="grid-template-columns:${cols}">${head}${body}</div>`;
}
export function keyVals(t, L) {
  if (!L) return '<span class="dim">—</span>';
  return keyGrid(t, [L], { phase: false });
}

// ------------------------------------------------------------------ pending tests
/** Last result as plain text, for downloads: "tan δ 0.312 % · C 512.3 pF". */
export function keyText(t, L) {
  if (!L) return '—';
  const keys = KEYV[t].filter(([k]) => L.v[k] != null); if (!keys.length) return 'no reading';
  return keys.map(([k, lab, un, dp]) => `${lab.replace('₂', '2')} ${fmt(L.v[k], dp)} ${un}`).join(' · ');
}
/** Everything the Upcoming tests page lists, for the page and for its downloads. */
export function pendingData(tests, horizon) {
  const today = DB.today, all = [];
  for (const t of tests) for (const e of model(t).elements) {
    const due = elemDue(t, e.u, lastRowDate(e.rows), e.sub); if (!oltcHeld(t, e.sub) && (!due || due > horizon)) continue;
    all.push({ t, e, due });
  }
  const isOd = (x) => x.due && x.due < today;
  const sections = tests.map(t => { const L = all.filter(x => x.t === t).sort((a, b) => (a.due || 9e15) - (b.due || 9e15));
    const byU = new Map(); for (const x of L) { if (!byU.has(x.e.u)) byU.set(x.e.u, []); byU.get(x.e.u).push(x); }
    return { t, L, byU, od: countN(t, L.filter(isOd).map(x => x.e)), n: countN(t, L.map(x => x.e)) }; });
  const C = (xs) => tests.reduce((a, t) => a + countN(t, xs.filter(x => x.t === t).map(x => x.e)), 0);   // winding counted per phase unit
  return { all, sections, isOd, C, od: C(all.filter(isOd)), falling: C(all.filter(x => x.due && x.due >= today)), held: C(all.filter(x => !x.due)) };
}
/** A dated row after the last completed test (e.g. "Rain! Couldn't be tested") still sets the due date, as in the sheet: say so. */
const attempt = (e) => { const a = e.rows.filter(r => !r.excluded && r.date && (!e.L || r.date > e.L.date)).sort((x, y) => y.date.localeCompare(x.date))[0];
  return a ? `<small class="pd-att">attempted ${fmtDate(a.date)}${a.rem ? ' · ' + esc(a.rem) : ''}</small>` : ''; };
export const PEND_INTRO = 'Every CT, bushing, winding insulation, oil sampling point, CB pole and LA whose next due date falls on or before the chosen date — counted from its own latest completed test (never tested: commissioning + circular interval). Overdue items are always included.';
/** Every element whose next due date (from its own latest test, else commissioning) falls on or before the horizon. */
export function pendingPage(mount, q, head) {
  const today = DB.today, fyEnd = fyRange(curFY())[1];
  const h = q.get('h') || '30', tSel = q.get('t') || 'all';
  const horizon = h === 'fy' ? fyEnd : h === 'date' ? (q.get('to') ? toDate(q.get('to')) : addDays(today, 30)) : addDays(today, +h);
  const base = (o) => '#/pending' + qs({ h, to: q.get('to'), t: tSel, ...o });
  const tests = tSel === 'all' ? TKEYS() : [tSel];
  const PD = pendingData(tests, horizon), all = PD.all, isOd = PD.isOd, od = PD.od;
  const hLabel = h === 'fy' ? `this FY (to ${fmtDate(fyEnd)})` : h === 'date' ? `up to ${fmtDate(horizon)}` : `next ${h} days`;
  const due = PD.C(all.filter(x => x.due && x.due >= today)), held = PD.C(all.filter(x => !x.due));
  const tile = (t) => { const n0 = all.filter(x => x.t === t), n = { length: countN(t, n0.map(x => x.e)) }, o = countN(t, n0.filter(isOd).map(x => x.e));
    return `<a class="pd-tile ${n.length ? '' : 'zero'} ${tSel === t ? 'on' : ''}" href="${base({ t: tSel === t ? 'all' : t })}" title="${tSel === t ? 'Show every test' : 'Show only ' + esc(TESTS[t].name)}"><span class="pd-ti">${IC[t]}</span><span class="pd-tn"><b>${n.length}</b><small>${esc(TESTS[t].short || TESTS[t].name)}</small></span>${o ? `<i class="pd-od">${o} overdue</i>` : `<i class="pd-ok">${n.length ? 'none overdue' : 'nothing due'}</i>`}<span class="pd-bar"><span style="width:${n.length ? Math.round(o / n.length * 100) : 0}%"></span></span></a>`; };
  const chip = (x) => oltcHeld(x.t, x.e.sub) ? '<span class="pd-chip held">Not scheduled</span>' : x.due < today ? `<span class="pd-chip od">${-days(x.due)} d overdue</span>` : `<span class="pd-chip soon">in ${days(x.due)} d</span>`;
  const sect = (t, i) => { const L = all.filter(x => x.t === t).sort((a, b) => (a.due || 9e15) - (b.due || 9e15)); if (!L.length) return '';
    const byU = new Map(); for (const x of L) { if (!byU.has(x.e.u)) byU.set(x.e.u, []); byU.get(x.e.u).push(x); }
    const odN = countN(t, L.filter(isOd).map(x => x.e)), LN = countN(t, L.map(x => x.e));
    return `<details class="sec pd-sec" id="pend-${t}" ${i === 0 || tSel !== 'all' ? 'open' : ''}><summary><span class="sec-t">${IC[t]} ${esc(TESTS[t].name)}</span><span class="pd-sum"><span>${LN} ${PNOUN[t][LN === 1 ? 0 : 1]}</span><span>${byU.size} ${(() => { const k = [...byU.keys()], tf = k.every(isTF), by = k.every(u => !isTF(u)), one = byU.size === 1; return tf ? (one ? 'unit' : 'units') : by ? (one ? 'bay' : 'bays') : (one ? 'bay / unit' : 'bays / units'); })()}</span>${odN ? `<b class="pd-chip od">${odN} overdue</b>` : ''}</span><span class="caret">▾</span></summary>
      <div class="sec-b">${t === 'dga' ? oltcBar() : ''}<div class="pd-head" aria-hidden="true"><span>${esc(NOUN[t][0][0].toUpperCase() + NOUN[t][0].slice(1))}</span><span>Last tested</span><span>Last result</span><span>Next due</span><span></span></div>
      ${[...byU].map(([u, xs]) => { const o = xs.filter(isOd).length;
        return `<section class="pd-bay ${o ? 'has-od' : ''}"><header class="pd-bh"><a href="#/eq/${esc(u)}?t=${t}">${bay2(u)}</a><span class="dim">${esc(isTF(u) ? DB.site.units[u].rating : bayTitle(u))}</span><span class="pd-bn">${xs.length} due${o ? ` · <b>${o} overdue</b>` : ''}</span></header>
        ${[...xs].sort((a, b) => (a.due || 9e15) - (b.due || 9e15) || fullName(t, u, a.e.sub, true).replace(/^[RYB]ph,\s*/, '').localeCompare(fullName(t, u, b.e.sub, true).replace(/^[RYB]ph,\s*/, '')) || 'RYB'.indexOf(a.e.ph) - 'RYB'.indexOf(b.e.ph)).map(x => { const ph = /^[RYB]$/.test(x.e.ph) ? x.e.ph : '';
          return `<a class="pd-r ${isOd(x) ? 'od' : ''}" href="${elHref(t, u, x.e.sub)}"><span class="pd-el">${ph ? phase(ph) : ''}<b>${esc(fullName(t, u, x.e.sub, true).replace(/^[RYB]ph,\s*/, '') || NOUN[t][0])}</b></span><span class="pd-lt"><i>Last tested</i>${x.e.L ? fmtDate(x.e.L.date) : '<span class="dim">never tested</span>'}${attempt(x.e)}</span><span class="pd-kv"><i>Last result</i>${x.e.L ? esc(keyText(t, x.e.L)) : '<span class="dim">—</span>'}</span><span class="pd-du"><i>Next due</i>${oltcHeld(t, x.e.sub) ? '<span class="dim">no date</span>' : dueTxt(x.due)}</span>${chip(x)}</a>`; }).join('')}</section>`; }).join('')}
      </div></details>`; };
  mount.innerHTML = `<header class="pg2-hd"><div><div class="eyebrow">Planning</div><h1>Upcoming tests</h1><p class="pg2-lede">Every element whose next test falls due ${esc(hLabel)}, counted from its own latest completed test. Overdue items are always included.</p></div>
      <div class="pg2-stat"><div><b>${all.length}</b><span>pending</span></div><div class="od"><b>${od}</b><span>overdue</span></div><div><b>${due}</b><span>falling due</span></div>${held ? `<div><b>${held}</b><span>no date</span></div>` : ''}</div></header>
    <section class="card pg2-tb">
      <div class="pg2-row"><span class="pg2-k">Due within</span><div class="xp-seg pd-seg" role="group">${[['30', '30 days'], ['60', '60 days'], ['90', '90 days'], ['fy', 'This FY']].map(([k, l]) => `<a class="pd-sg" href="${base({ h: k })}" aria-pressed="${h === k}">${l}</a>`).join('')}</div>
        <label class="pg2-date ${h === 'date' ? 'on' : ''}"><span>or up to</span><input type="date" id="pendTo" value="${h === 'date' ? iso(horizon) : ''}"></label></div>
      <div class="pd-tiles">${TKEYS().map(tile).join('')}</div>
    </section>
    <div class="xp-bar2 pg2-bar"><span class="pg2-note">${tSel === 'all' ? 'All tests' : esc(TESTS[tSel].name)} · up to <b>${fmtDate(horizon)}</b>${tSel !== 'all' ? ` · <a href="${base({ t: 'all' })}">show all tests</a>` : ''}</span>
      <div class="xp-out">${orientPicker()}<button class="btn sm" data-pdl="pv">${EYE}Preview PDF</button><button class="btn sm" data-pdl="xlsx">${IC.download} Excel</button><button class="btn sm pri" data-pdl="pdf">${IC.download} PDF</button></div></div>
    <div class="lim-wrap pd-lim"><button class="btn sm lim-tg" type="button" data-less="Hide last results">Show last results</button>${tests.map(sect).join('') || '<div class="card empty">Nothing pending up to this date.</div>'}</div>`;
  wireOltc(mount, () => pendingPage(mount, q, head));
  wireOrient(mount);
  mount.querySelectorAll('[data-pdl]').forEach(b => b.onclick = async () => { const lab = b.innerHTML; b.disabled = true; b.textContent = 'Preparing…';
    try { await upcomingFile(b.dataset.pdl, { tests, horizon, hLabel, title: 'Upcoming tests' }); }
    catch (e) { alert('Could not create the file: ' + e.message); }
    b.disabled = false; b.innerHTML = lab; });
  const inp = $('#pendTo', mount); if (inp) inp.onchange = () => { if (inp.value) location.hash = '#/pending' + qs({ h: 'date', to: inp.value, t: tSel }); };
}

// ------------------------------------------------------------------ results by date
const KEYC = { ct: ['C', 'tand', 'temp', 'tand20', 'dTand', 'dC'], bushing: ['C', 'tand', 'temp', 'tand20', 'dTand', 'dC'], winding: ['C', 'tand', 'temp', 'tand20', 'dTand', 'dC'],
  cb_crm: ['R', 'I'], cb_timing: ['open1', 'co1', 'close', 'open2', 'co2'], sf6: ['dp', 'rh', 'temp', 'ppm'], la: ['Ith', 'Icorr', 'Itotal', 'IRtot'], dga: ['H2', 'CH4', 'C2H4', 'C2H6', 'C2H2', 'CO', 'CO2', 'TDCG', 'BDV', 'H2O'] };
export function resultsPage(mount, q, head) {
  const m = q.get('m') || 'fy', tSel = q.get('t') || 'all';
  const [fs, fe] = fyRange(curFY());
  let from, to;
  if (m === 'day') { from = to = q.get('d') || iso(DB.today); }
  else if (m === 'range') { from = q.get('from') || iso(fs); to = q.get('to') || iso(DB.today); }
  else { from = iso(fs); to = iso(fe); }
  const base = (o) => '#/results' + qs({ m, d: q.get('d'), from: q.get('from'), to: q.get('to'), t: tSel, ...o });
  const tests = tSel === 'all' ? TKEYS() : [tSel];
  const pick = (t) => recs(t).filter(r => done(r) && r.date >= from && r.date <= to).sort((a, b) => sortUnits(a.unit, b.unit) || a.date.localeCompare(b.date) || (a.ph || '').localeCompare(b.ph || ''));
  const sets = tests.map(t => [t, pick(t)]);
  const total = sets.reduce((a, [, r]) => a + r.length, 0);
  const sevOf = (t, r) => { const s = statusOf(r); return s === 'none' ? 'ok' : s; };
  const sect = ([t, rs]) => { if (!rs.length) return '';
    const cols = KEYC[t].map(k => COLS[t].find(c => c.k === k)).filter(Boolean);
    const issues = rs.filter(r => ['alert', 'critical'].includes(sevOf(t, r))).length;
    return `<details class="sec" open><summary><span class="sec-t">${IC[t]} ${esc(TESTS[t].name)}</span><span class="dim">${rs.length} result${rs.length === 1 ? '' : 's'} · ${new Set(rs.map(r => r.unit)).size} bays / units${issues ? ` · ${issues} beyond the circular` : ''}</span><span class="caret">▾</span></summary>
      <div class="sec-b"><div class="el-tbl"><table class="t seq"><thead><tr><th style="min-width:110px">Date of test</th><th style="min-width:240px">Bay / unit</th><th style="min-width:180px">${esc(NOUN[t][0][0].toUpperCase() + NOUN[t][0].slice(1))}</th>${cols.map(c => `<th class="r ${c.h ? 'calc' : ''}" style="min-width:78px">${c.h || c.label}</th>`).join('')}<th style="min-width:110px">Status</th><th style="min-width:180px">Remarks</th></tr></thead><tbody>
      ${rs.map(r => { const sub = ELEM[t](r).split('|').slice(1).join('|'), s = sevOf(t, r);
        return `<tr><td class="dt">${fmtDate(r.date)}</td><td><a href="#/eq/${esc(r.unit)}?t=${t}"><b>${esc(unitName(r.unit))}</b></a> <span class="dim">${esc(isTF(r.unit) ? '' : bayTitle(r.unit))}</span></td><td><a href="${elHref(t, r.unit, sub)}">${esc(fullName(t, r.unit, sub, true))}${t === 'dga' && r.pos !== 'OLTC' ? ` <span class="dim">(${esc((r.pos || '').toLowerCase())})</span>` : ''}</a></td>
          ${cols.map(c => { const v = r.v[c.k], sv = cellSev(t, c.k, v, r); return `<td class="r ${sv ? 'c-' + sv : ''} ${['dTand', 'dC'].includes(c.k) ? 'chgc' : ''}">${fmt(v, c.dp)}</td>`; }).join('')}
          <td>${pill(s, s === 'ok' ? 'Normal' : undefined)}</td><td class="rem">${esc(r.rem || '')}</td></tr>`; }).join('')}
      </tbody></table></div></div></details>`; };
  mount.innerHTML = head('Reporting', 'Test results by date', 'Every completed test in the chosen period — this financial year, between two dates, or on one day — test-wise, with the key readings coloured against the circular and industry limits.', `<button class="btn" onclick="window.print()">${IC.print}Print / PDF</button>`)
    + `<section class="card filt"><div class="filt-r"><span class="filt-k">Period</span><div class="seg">${[['fy', `This FY ${curFY()}`], ['range', 'Between dates'], ['day', 'On one date']].map(([k, l]) => `<a class="${m === k ? 'on' : ''}" href="${base({ m: k })}">${l}</a>`).join('')}</div>
        ${m === 'range' ? `<label class="filt-d on">From <input type="date" id="rFrom" value="${from}"></label><label class="filt-d on">To <input type="date" id="rTo" value="${to}"></label>` : ''}
        ${m === 'day' ? `<label class="filt-d on">Date <input type="date" id="rDay" value="${from}"></label>` : ''}</div>
      <div class="filt-r"><span class="filt-k">Test</span>${testChips(tSel, (k) => base({ t: k }))}</div>
      <div class="filt-sum"><b>${total}</b> completed test result${total === 1 ? '' : 's'} ${from === to ? `on <b>${fmtDate(from)}</b>` : `from <b>${fmtDate(from)}</b> to <b>${fmtDate(to)}</b>`}${m === 'day' ? ` · dates with tests nearby: ${nearDates(from).map(d => `<a href="${base({ m: 'day', d })}">${fmtDate(d)}</a>`).join(' · ') || '—'}` : ''}</div></section>
    ${tSel === 'all' || ['bushing', 'winding'].includes(tSel) ? extraInRange(from, to) : ''}
    ${sets.map(sect).join('') || '<div class="empty">No completed test in this period.</div>'}`;
  const go = (o) => { location.hash = base(o); };
  const f = $('#rFrom', mount), tt = $('#rTo', mount), d = $('#rDay', mount);
  if (f) f.onchange = () => go({ from: f.value }); if (tt) tt.onchange = () => go({ to: tt.value }); if (d) d.onchange = () => go({ d: d.value });
}
// the test dates closest to a chosen day (helps when nothing was tested on it)
function nearDates(day) {
  const ds = [...new Set(DB.records.filter(done).map(r => r.date))].sort((a, b) => Math.abs(toDate(a) - toDate(day)) - Math.abs(toDate(b) - toDate(day)));
  return ds.slice(0, 5).sort();
}

/** OLTC sampling remark bar; the admin can change the wording. */
export function oltcBar() {
  return `<div class="oltc-bar"><b>OLTC DGA</b><span>${esc(oltcRemark())}</span>${isAdmin() ? '<button class="btn sm" data-oltc-edit>Edit remark</button>' : ''}</div>`;
}
export function wireOltc(root, rerender) {
  root.querySelectorAll('[data-oltc-edit]').forEach(b => b.onclick = () => { const v = prompt('Remark shown for OLTC DGA (no scheduled date):', oltcRemark()); if (v === null) return; setOltcRemark(v.trim()); rerender(); });
}
