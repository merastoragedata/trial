// Explore results: the latest result of every element, grouped the way you choose.
// Inside a group: one table per test, the bay named once, then its R / Y / B rows, then the next bay.
import { DB, TESTS, fmt, fmtDate, isTF, unitName, sortUnits } from './data.js?v=20261226.1843';
import { statusOf, elemDue, lastRowDate } from './rules.js?v=20261226.1843';
import { model, fullName, elHref, dueTxt, COLS, miniCell, fullCell, plainVal, dt2, cellSev } from './results.js?v=20261226.1843';
import { cbInfo, ctInfo } from './nameplate.js?v=20261226.1843';
import { esc, phase, modal } from './ui.js?v=20261226.1843';
import { XL, saveBook, addSheet, zebra, pdfDoc, heading, table, band, footer, iso, say, BW, phCell, XFILL, orientPicker, wireOrient, pdfPreview } from './xport.js?v=20261226.1843';
import { abbr } from './downloads.js?v=20261226.1843';
import { bay2 } from './data.js?v=20261226.1843';

export const BY = [['bay', 'Bay / equipment'], ['eq', 'Equipment type'], ['test', 'Test'], ['ses', 'Test session (FY)']];
const EQ = { bushing: 'Transformer bushings', winding: 'Transformer windings', dga: 'Transformer oil (DGA)', ct: 'Current transformers', cb_crm: 'Circuit breakers', cb_timing: 'Circuit breakers', sf6: 'Circuit breakers', la: 'Lightning arresters' };
// main results on phones (limited view); the expanded view and every export carry all columns
const LIMITED = { bushing: ['mode', 'C', 'tand20'], ct: ['mode', 'C', 'tand20'], winding: ['C', 'tand20'], cb_crm: ['R'], sf6: ['dp', 'ppm'], la: ['season', 'Icorr', 'Itotal'], dga: ['pos', 'TDCG', 'H2', 'C2H2', 'BDV'], cb_timing: ['open1', 'open2', 'close'] };
const LIM_H = { C: 'C pF<i class="s2">Δ vs last</i>', tand20: 'tan δ₂₀ %<i class="s2">rise</i>', R: 'CRM µΩ<i class="s2">Δ vs last</i>', Icorr: 'Icorr µA<i class="s2">Δ vs last</i>' };
const TORD = Object.keys(TESTS), PHO = { R: 0, Y: 1, B: 2 };
const strip = (h) => String(h).replace(/<small>/g, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

function rows() {
  const out = [];
  for (const t of TORD) {
    let M; try { M = model(t); } catch { continue; }
    for (const e of M.elements) {
      const L = e.L, u = e.u;
      const mk = e.rows.find(r => r.mk)?.mk || '', make = t === 'bushing' ? ((mk.match(/MAKE\s*:?\s*(.+?)\s+S\.?\s*NO/i) || [])[1] || mk) : t === 'ct' ? (ctInfo(u)?.make || '') : t.startsWith('cb') ? (cbInfo(u)?.make || '') : isTF(u) ? (DB.site.units[u]?.make || '') : '';
      const prev = L ? e.done.slice(0, e.done.indexOf(L)).reverse().find(x => (x.pos || '') === (L.pos || '')) : null;
      out.push({ t, e, u, L, prev, st: L ? statusOf(L) : 'none', make: make.replace(/\s+(Ltd\.?|Limited|India).*$/i, '').trim() || 'Make not recorded',
        ph: /^[RYB]$/.test(e.ph) ? e.ph : '—', eq: EQ[t] || TESTS[t].eq || '—', ses: L?.ses || '—', date: L?.date || '', due: elemDue(t, u, lastRowDate(e.rows), e.sub),
        bay: unitName(u), name: fullName(t, u, e.sub), own: fullName(t, u, e.sub, true).replace(/^[RYB]ph,\s*/, '') || TESTS[t].short });
    }
  }
  return out;
}
const dueWords = (d) => !d ? '—' : fmtDate(d) + (d < DB.today ? ' (overdue)' : '');
const IC = {
  open: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9l8 8 8-8M4 4h16"/></svg>',
  shut: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 15l8-8 8 8M4 20h16"/></svg>',
  dl: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5M4 21h16"/></svg>',
  eye: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
};
// rows of one test inside a group: bay order, then element, then R / Y / B
const order = (rs) => rs.slice().sort((a, b) => sortUnits(a.u, b.u) || a.own.localeCompare(b.own, 'en', { numeric: true }) || (PHO[a.ph] ?? 9) - (PHO[b.ph] ?? 9));
const byTest = (rs) => TORD.map(t => [t, order(rs.filter(r => r.t === t))]).filter(([, xs]) => xs.length);

function testTable(t, rs, by) {
  const cols = COLS[t], lim = new Set(LIMITED[t] || cols.map(c => c.k)), n = cols.length + 3;
  const cls = (c) => `${lim.has(c.k) ? 'xl' : 'xf'} ${c.txt ? '' : 'r'}`;
  const head = `<tr><th class="xe">Element</th><th class="xd">Date<i class="s2">session</i></th>${cols.map(c => `<th class="${cls(c)}"><span class="xf-h">${c.h || c.label}</span>${lim.has(c.k) && LIM_H[c.k] ? `<span class="xl-h">${LIM_H[c.k]}</span>` : ''}</th>`).join('')}<th class="xn">Next due</th></tr>`;
  let body = '', lastU = null;
  for (const r of rs) {
    if (by !== 'bay' && r.u !== lastU) { body += `<tr class="xp-bay"><td colspan="${n}"><span class="nm-l">${bay2(r.u, true)}</span><span class="nm-s">${bay2(r.u)}</span></td></tr>`; lastU = r.u; }
    const cells = cols.map(c => { if (!r.L) return `<td class="${cls(c)} dim">—</td>`;
      const full = fullCell(t, r.L, c, r.prev).replace(/^<td class="/, `<td class="xf `), mini = miniCell(t, r.L, c, r.prev);
      return lim.has(c.k) ? full.replace(/^<td class="xf /, '<td class="xf-only xf ') + mini.replace(/^<td class="/, '<td class="xl-only xl ') : full; }).join('');
    body += `<tr class="${r.L ? '' : 'nd'}" data-ph="${r.ph === '—' ? '' : r.ph}"><td class="xe"><a href="${elHref(r.t, r.u, r.e.sub)}" title="${esc(r.name)}">${r.ph !== '—' ? phase(r.ph) + ' ' : ''}${esc(r.own)}</a></td><td class="xd">${r.date ? `${dt2(r.date)}<i class="s2">${esc(r.ses)}</i>` : '<span class="dim">never tested</span>'}</td>${cells}<td class="xn">${dueTxt(r.due)}</td></tr>`;
  }
  return `<div class="xp-tst"><h4 class="xp-th">${esc(TESTS[t].name)}<span class="dim">${rs.length} ${rs.length === 1 ? 'element' : 'elements'}</span></h4><div class="xp-sc"><table class="t xp-t2">${'<thead>' + head + '</thead>'}<tbody>${body}</tbody></table></div></div>`;
}

export function explorePage(mount, q) {
  const by = BY.some(b => b[0] === q.get('by')) ? q.get('by') : 'bay';
  const byLabel = BY.find(b => b[0] === by)[1];
  const f = { test: q.get('test') || '', ph: q.get('ph') || '', bay: q.get('bay') || '', text: q.get('q') || '' };
  const all = rows();
  const opts = (vals, cur, lab) => `<option value="">${lab}</option>` + [...new Set(vals)].filter(Boolean).map(v => `<option ${v === cur ? 'selected' : ''} value="${esc(v)}">${esc(v)}</option>`).join('');
  const list = all.filter(r => (!f.test || TESTS[r.t].name === f.test) && (!f.ph || r.ph === f.ph) && (!f.bay || r.bay === f.bay)
    && (!f.text || (r.name + ' ' + r.make).toLowerCase().includes(f.text.toLowerCase())));
  const keyOf = { bay: r => r.bay, eq: r => r.eq, test: r => TESTS[r.t].name, phase: r => r.ph === '—' ? 'Not phase-wise' : `${r.ph}-phase`, make: r => r.make, ses: r => r.ses, date: r => r.date || 'never' }[by];
  const groups = [...list.reduce((m, r) => { const k = keyOf(r); (m.get(k) || m.set(k, []).get(k)).push(r); return m; }, new Map())];
  if (by === 'date') groups.sort((a, b) => (b[0] === 'never' ? '' : b[0]).localeCompare(a[0] === 'never' ? '' : a[0]));
  else if (by === 'ses') groups.sort((a, b) => b[0].localeCompare(a[0]));
  else if (by === 'bay') groups.sort((a, b) => sortUnits(a[1][0].u, b[1][0].u));
  else if (by === 'test') groups.sort((a, b) => TORD.indexOf(a[1][0].t) - TORD.indexOf(b[1][0].t));
  else groups.sort((a, b) => a[0].localeCompare(b[0], 'en', { numeric: true }));
  const gName = (k, rs) => by === 'date' ? (k === 'never' ? 'Never tested' : fmtDate(k)) : by === 'bay' ? `<span class="nm-l">${bay2(rs[0].u, true)}</span><span class="nm-s">${bay2(rs[0].u)}</span>` : esc(k);
  const gText = (k) => by === 'date' ? (k === 'never' ? 'Never tested' : fmtDate(k)) : k;
  const filt = [f.test && `test: ${f.test}`, f.ph && `${f.ph}-phase`, f.bay && f.bay, f.text && `search “${f.text}”`].filter(Boolean);
  const latest = (rs) => rs.reduce((m, r) => r.date > m ? r.date : m, '');

  const clr = (k) => { const p = new URLSearchParams({ by }); for (const [kk, v] of Object.entries({ test: f.test, ph: f.ph, bay: f.bay, q: f.text })) if (v && kk !== k) p.set(kk, v); return '#/explore?' + p; };
  const chips = [f.test && ['test', f.test], f.ph && ['ph', f.ph + '-phase'], f.bay && ['bay', f.bay], f.text && ['q', `“${f.text}”`]].filter(Boolean);
  mount.innerHTML = `<header class="xp-hd2"><div><div class="eyebrow">Test results</div><h1>Explore results</h1><p class="xp-lede">The latest result of every element, grouped the way you choose. Open a group to see its tables.</p></div>
      <div class="xp-stat"><b>${list.length}</b><span>elements</span><b>${groups.length}</b><span>groups</span></div></header>
    <form class="xp-tb card" data-xf role="search">
      <label class="xp-q">${IC.search}<input name="q" type="search" placeholder="Search an element or bay" value="${esc(f.text)}" aria-label="Search element or bay"><button type="submit" class="btn sm">Search</button></label>
      <div class="xp-fl">
        <label><span>Group by</span><select name="by">${BY.map(([k, l]) => `<option value="${k}" ${k === by ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
        <label><span>Test</span><select name="test">${opts(Object.values(TESTS).map(x => x.name), f.test, 'All tests')}</select></label>
        <label class="xp-flb"><span>Bay / equipment</span><select name="bay">${opts(all.slice().sort((a, b) => sortUnits(a.u, b.u)).map(r => r.bay), f.bay, 'All bays and equipment')}</select></label>
      </div>
      ${chips.length ? `<div class="xp-chips"><span class="dim">Filtered by</span>${chips.map(([k, v]) => `<a class="xp-chip" href="${clr(k)}" aria-label="Remove filter ${esc(v)}">${esc(v)}<b aria-hidden="true">×</b></a>`).join('')}<a class="xp-clr" href="#/explore?by=${by}">Clear all</a></div>` : ''}
    </form>
    <div class="xp-bar2">
      <div class="xp-seg" role="group" aria-label="Columns"><button type="button" data-xa="lim" aria-pressed="true">Main results</button><button type="button" data-xa="full" aria-pressed="false">All columns</button></div>
      <div class="xp-oc"><button type="button" class="btn sm ghost" data-xa="open">${IC.open}Expand all</button><button type="button" class="btn sm ghost" data-xa="shut">${IC.shut}Collapse all</button></div>
      <div class="xp-out"><button type="button" class="btn sm" data-xa="pv" ${list.length ? '' : 'disabled'}>${IC.eye}Preview PDF</button><button type="button" class="btn sm pri" data-xa="dl" ${list.length ? '' : 'disabled'}>${IC.dl}Download</button></div>
    </div>
    <div class="xp-list">${groups.map(([k, rs], gi) => { const tn = new Set(rs.map(r => r.t)).size, ld = latest(rs);
      return `<details class="xp-g" data-gi="${gi}"><summary><span class="xp-gn">${gName(k, rs)}</span><span class="xp-gm"><span>${rs.length} element${rs.length === 1 ? '' : 's'}</span><span>${tn} test${tn === 1 ? '' : 's'}</span>${ld && by !== 'date' ? `<span>latest ${fmtDate(ld)}</span>` : ''}</span><span class="caret" aria-hidden="true">▾</span></summary><div class="xp-b"></div></details>`; }).join('') || '<div class="empty">No element matches these filters. <a href="#/explore?by=' + by + '">Clear filters</a></div>'}</div>
    <dialog class="xp-dlg" aria-labelledby="xpDlgT"><form method="dialog">
      <h2 id="xpDlgT">Download explore results</h2>
      <p class="xp-dn"></p>
      ${orientPicker()}
      <p class="dim">Desktop layout on every device: one table per test with all its columns, the bay named once and then its R / Y / B rows. Measured values only — no remarks, recommendations or automatic comments. Black-and-white safe; overdue dates say “(overdue)” in words.</p>
      <div class="xp-dlg-b"><button class="btn pri" value="xlsx">Download Excel</button><button class="btn pri" value="pdf">Download PDF</button><button class="btn ghost" value="">Cancel</button></div>
      <p class="xp-msg" role="status" aria-live="polite"></p></form></dialog>`;

  const form = mount.querySelector('[data-xf]');
  const go = () => { const p = new URLSearchParams(); for (const [k, v] of new FormData(form)) if (v) p.set(k, v); location.hash = '#/explore?' + p; };
  form.onsubmit = (ev) => { ev.preventDefault(); go(); };
  form.querySelectorAll('select').forEach(s => s.onchange = go);
  // tables are built when a group is opened
  const fill = (d) => { const b = d.querySelector('.xp-b'); if (!b.children.length) b.innerHTML = byTest(groups[+d.dataset.gi][1]).map(([t, rs]) => testTable(t, rs, by)).join(''); };
  mount.querySelectorAll('.xp-g').forEach(d => d.addEventListener('toggle', () => { if (d.open) fill(d); }));
  const opened = () => [...mount.querySelectorAll('.xp-g[open]')].map(d => groups[+d.dataset.gi]);
  const dlg = mount.querySelector('.xp-dlg'), msg = dlg.querySelector('.xp-msg'); wireOrient(dlg);
  const info = () => { const gs = opened(); return { by: byLabel, byKey: by, filt, groups: gs, gText, n: gs.reduce((a, [, rs]) => a + rs.length, 0) }; };
  mount.querySelector('.xp-bar2').onclick = (ev) => {
    const b = ev.target.closest('[data-xa]'); if (!b) return;
    const a = b.dataset.xa;
    if (a === 'lim' || a === 'full') { mount.classList.toggle('xp-full', a === 'full'); mount.querySelectorAll('.xp-seg button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); return; }
    if (a === 'dl' || a === 'pv') {
      const o = info();
      if (!o.groups.length) { modal('Nothing expanded', '<p>Downloads and the preview hold <b>only the groups you have expanded</b>. Open one or more groups (or use “Expand all”), then try again.</p>'); return; }
      if (a === 'pv') { preview(o); return; }
      dlg.querySelector('.xp-dn').innerHTML = `The file will hold <b>only the ${o.groups.length} expanded group${o.groups.length === 1 ? '' : 's'}</b> (${o.n} elements), grouped by ${esc(byLabel.toLowerCase())}${filt.length ? ` and filtered by ${esc(filt.join(', '))}` : ''}. Collapsed groups are left out.`;
      msg.textContent = ''; dlg.showModal(); return;
    }
    mount.querySelectorAll('.xp-g').forEach(d => { d.open = a === 'open'; if (d.open) fill(d); });
  };
  dlg.addEventListener('close', async () => {
    const kind = dlg.returnValue; if (!kind) return;
    try { kind === 'pdf' ? await explorePdf(info()) : await exploreXlsx(info()); }
    catch (e) { msg.textContent = 'Could not create the file: ' + e.message; dlg.showModal(); }
  });
}

// ------------------------------------------------------------------ export data: expanded groups only, desktop layout, values only
const HEADS = (t) => ['Phase', 'Element', 'Date of test', ...COLS[t].map(c => strip(c.label)), 'Next due'];
const lineOf = (t, r) => [r.ph, r.own, r.date ? `${fmtDate(r.date)}\n${r.ses}` : 'never tested', ...COLS[t].map(c => r.L ? plainVal(r.L, c) : '—'), dueWords(r.due)];
// blocks: per test, the expanded groups (and bays) in order
function blocks(o) {
  return TORD.map(t => ({ t, parts: o.groups.map(([k, rs]) => { const xs = order(rs.filter(r => r.t === t)); if (!xs.length) return null;
    const bays = []; for (const r of xs) { if (!bays.length || bays.at(-1).u !== r.u) bays.push({ u: r.u, name: r.bay, rs: [] }); bays.at(-1).rs.push(r); }
    return { g: o.gText(k), bays }; }).filter(Boolean) })).filter(b => b.parts.length);
}
const subOf = (o) => { const s = DB.site.substation; return `${s.name} · ${s.org}${o.filt.length ? ' · ' + o.filt.join(', ') : ''} · as on ${fmtDate(iso(new Date()))}`; };
async function preview(o) { const pdf = await buildPdf(o); pdfPreview(pdf, 'Preview · Explore results', `Karjat_Explore_Results_${iso(new Date())}.pdf`, modal); }
async function exploreXlsx(o) {
  const X = await XL(), wb = X.utils.book_new();
  for (const b of blocks(o)) {
    const H = HEADS(b.t), R = [{ r: 'title', v: [`Latest test results — ${TESTS[b.t].name}`] }, { r: 'sub', v: [subOf(o)] }, { r: 'blank', v: [] }, { r: 'head', v: H }];
    for (const p of b.parts) { if (o.byKey !== 'bay') R.push({ r: 'group', v: [p.g] }); for (const y of p.bays) { R.push({ r: 'group', v: [y.name] }); y.rs.forEach(r => R.push({ r: 'body', v: lineOf(b.t, r), a: H.map((_, i) => i === 1 ? 'l' : 'c'), b: H.map((_, i) => i === 0 || (i === H.length - 1 && r.due && r.due < DB.today)), f: [XFILL[r.ph] || ''] })); } }
    addSheet(X, wb, TESTS[b.t].short.slice(0, 31), zebra(R), { min: [7, 20, 14, ...COLS[b.t].map(() => 9), 14], max: [8, 34, 18, ...COLS[b.t].map(() => 16), 22] });
  }
  saveBook(X, wb, `Karjat_Explore_Results_${iso(new Date())}.xlsx`);
}
async function explorePdf(o) { (await buildPdf(o)).save(`Karjat_Explore_Results_${iso(new Date())}.pdf`); }
async function buildPdf(o) {
  const pdf = await pdfDoc(); let y = heading(pdf, 'Latest test results', subOf(o));
  for (const b of blocks(o)) {
    const H = HEADS(b.t), nC = COLS[b.t].length, wEl = 34, wDt = 22, wDue = 26, wc = Math.max(10, (277 - wEl - wDt - wDue) / nC);
    if (y > pdf.internal.pageSize.getHeight() - 40) { pdf.addPage(); y = 16; }
    say(pdf, TESTS[b.t].name, 10, y + 4, { size: 12, bold: true, color: BW.navy }); y += 7;
    const body = [];
    for (const p of b.parts) { if (o.byKey !== 'bay') body.push(band(p.g, H.length)); for (const yy of p.bays) { body.push(band(yy.name, H.length)); yy.rs.forEach(r => { const L = lineOf(b.t, r); L[0] = phCell(r.ph === '—' ? '' : r.ph); COLS[b.t].forEach((c, i) => { const sv = r.L && !c.txt ? cellSev(b.t, c.k, r.L.v?.[c.k], r.L) : ''; if (sv && BW.flag[sv]) L[i + 3] = { content: L[i + 3], styles: { fillColor: BW.flag[sv], fontStyle: 'bold', textColor: BW.bad } }; }); body.push(L); }); } }
    table(pdf, { head: [H], body, startY: y, styles: { fontSize: nC > 10 ? 7.2 : 8.4 }, columnStyles: { 0: { cellWidth: 11 }, 1: { cellWidth: wEl - 11 + 12, halign: 'left' }, 2: { cellWidth: wDt }, ...Object.fromEntries(COLS[b.t].map((_, i) => [i + 3, { cellWidth: wc - 12 / nC }])), [H.length - 1]: { cellWidth: wDue } },
      didParseCell: (d) => { if (d.section === 'body' && d.column.index === H.length - 1 && /overdue/.test(d.cell.raw)) d.cell.styles.fontStyle = 'bold'; },
      didDrawPage: footer(pdf, 'Latest test results · ' + DB.site.substation.name) });
    y = pdf.lastAutoTable.finalY + 8;
  }
  return pdf;
}
