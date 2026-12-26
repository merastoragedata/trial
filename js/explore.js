// Explore results: the latest result of every element, browsable by bay / equipment, equipment type,
// test, status, phase, make, test session or date of test — one flat, filterable list.
import { DB, TESTS, fmt, fmtDate, isTF, unitName, kvOf } from './data.js?v=20261226.1021';
import { statusOf, SEV, SEV_LABEL, elemDue, lastRowDate } from './rules.js?v=20261226.1021';
import { model, RANKP, fullName, elHref, dueTxt } from './results.js?v=20261226.1021';
import { cbInfo, ctInfo } from './nameplate.js?v=20261226.1021';
import { esc, pill, phase } from './ui.js?v=20261226.1021';
import { XL, saveBook, addSheet, zebra, pdfDoc, heading, table, band, footer, iso, plain, orientPicker, wireOrient, PAGE } from './xport.js?v=20261226.1021';
import { abbr } from './downloads.js?v=20261226.1021';

export const BY = [['bay', 'Bay / equipment'], ['eq', 'Equipment type'], ['test', 'Test'], ['phase', 'Phase'], ['make', 'Make'], ['ses', 'Test session (FY)'], ['date', 'Date of test']];
const EQ = { bushing: 'Transformer bushings', winding: 'Transformer windings', dga: 'Transformer oil (DGA)', ct: 'Current transformers', cb_crm: 'Circuit breakers', cb_timing: 'Circuit breakers', sf6: 'Circuit breakers', la: 'Lightning arresters' };

function rows() {
  const out = [];
  for (const t of Object.keys(TESTS)) {
    let M; try { M = model(t); } catch { continue; }
    const k = RANKP[t]?.[0];
    for (const e of M.elements) {
      const L = e.L, u = e.u;
      const mk = e.rows.find(r => r.mk)?.mk || '', make = t === 'bushing' ? ((mk.match(/MAKE\s*:?\s*(.+?)\s+S\.?\s*NO/i) || [])[1] || mk) : t === 'ct' ? (ctInfo(u)?.make || '') : t.startsWith('cb') ? (cbInfo(u)?.make || '') : isTF(u) ? (DB.site.units[u]?.make || '') : '';
      const due = elemDue(t, u, lastRowDate(e.rows), e.sub);
      out.push({ t, e, u, L, st: L ? statusOf(L) : 'none', make: make.replace(/\s+(Ltd\.?|Limited|India).*$/i, '').trim() || 'Make not recorded',
        ph: /^[RYB]$/.test(e.ph) ? e.ph : '—', eq: EQ[t] || TESTS[t].eq || '—', ses: L?.ses || '—', date: L?.date || '', due,
        bay: isTF(u) ? unitName(u) : `Bay ${u}`, key: L && k ? `${fmt(k.get(L), k.dp)} ${k.unit}` : '—', kname: k?.label || '', name: fullName(t, u, e.sub) });
    }
  }
  return out;
}

// short but unambiguous element names: under a bay group only the element's own part
// ("Rph, HV Bushing"); elsewhere a short bay prefix ("ICT 1 · Rph, HV Bushing"). Full name on hover.
const own = (r) => { const U = unitName(r.u); return r.name.startsWith(U) ? (r.name.slice(U.length).replace(/^[,\s·]+/, '') || r.name) : r.name; };
const shortEl = (r, by) => by === 'bay' ? own(r) : `${abbr(r.u).replace(' · ', ' ')} · ${own(r)}`;
const dueWords = (d) => !d ? '—' : fmtDate(d) + (d < DB.today ? ' (overdue)' : '');
const IC = {
  open: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9l8 8 8-8M4 4h16"/></svg>',
  shut: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 15l8-8 8 8M4 20h16"/></svg>',
  dl: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5M4 21h16"/></svg>',
  search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
};

export function explorePage(mount, q, heroHead) {
  const by = BY.some(b => b[0] === q.get('by')) ? q.get('by') : 'bay';
  const byLabel = BY.find(b => b[0] === by)[1];
  const f = { test: q.get('test') || '', ph: q.get('ph') || '', bay: q.get('bay') || '', text: q.get('q') || '' };
  const all = rows();
  const opts = (vals, cur, lab) => `<option value="">${lab}</option>` + [...new Set(vals)].filter(Boolean).map(v => `<option ${v === cur ? 'selected' : ''} value="${esc(v)}">${esc(v)}</option>`).join('');
  const list = all.filter(r => (!f.test || TESTS[r.t].name === f.test) && (!f.ph || r.ph === f.ph) && (!f.bay || r.bay === f.bay)
    && (!f.text || (r.name + ' ' + r.make).toLowerCase().includes(f.text.toLowerCase())));
  const keyOf = { bay: r => r.bay, eq: r => r.eq, test: r => TESTS[r.t].name, phase: r => r.ph === '—' ? 'Not phase-wise' : `${r.ph}-phase`, make: r => r.make, ses: r => r.ses, date: r => r.date ? fmtDate(r.date) : 'Never tested' }[by];
  const order = { date: (a, b) => (b[1][0].date || '').localeCompare(a[1][0].date || ''), ses: (a, b) => b[0].localeCompare(a[0]) }[by];
  const groups = [...list.reduce((m, r) => { const k = keyOf(r); (m.get(k) || m.set(k, []).get(k)).push(r); return m; }, new Map())];
  if (order) groups.sort(order);
  else if (by === 'bay') groups.sort((a, b) => { const kv = (r) => isTF(r.u) ? 1000 : kvOf(r.u); return (kv(b[1][0]) - kv(a[1][0])) || a[0].localeCompare(b[0], 'en', { numeric: true }); });
  else groups.sort((a, b) => a[0].localeCompare(b[0], 'en', { numeric: true }));
  const filt = [f.test && `test: ${f.test}`, f.ph && `${f.ph}-phase`, f.bay && f.bay, f.text && `search “${f.text}”`].filter(Boolean);
  const latest = (rs) => rs.reduce((m, r) => r.date > m ? r.date : m, '');

  const tbl = (rs) => `<table class="xp-t"><colgroup><col class="c-el"><col class="c-te"><col class="c-dt"><col class="c-se"><col class="c-kr"><col class="c-mk"><col class="c-du"></colgroup>
    <thead><tr><th>Element</th><th>Test</th><th>Date of test</th><th>Session</th><th>Key result</th><th>Make</th><th>Next due</th></tr></thead><tbody>${rs.map(r => `<tr>
    <td class="l"><a href="${elHref(r.t, r.u, r.e.sub)}" title="${esc(r.name)}">${r.ph !== '—' ? phase(r.ph) + ' ' : ''}${esc(shortEl(r, by))}</a></td><td class="l" title="${esc(TESTS[r.t].name)}">${esc(TESTS[r.t].short)}</td><td>${r.date ? fmtDate(r.date) : '—'}</td><td>${esc(r.ses)}</td>
    <td><b>${esc(r.key)}</b>${r.kname ? `<small>${esc(r.kname)}</small>` : ''}</td><td class="l">${esc(r.make)}</td><td>${dueTxt(r.due)}</td></tr>`).join('')}</tbody></table>`;
  const chips = BY.map(([k, l]) => `<a class="seg-b ${k === by ? 'on' : ''}" href="#/explore?${new URLSearchParams({ ...Object.fromEntries(q), by: k })}">${esc(l)}</a>`).join('');

  mount.innerHTML = `${heroHead('Test results', 'Explore results', 'The latest result of every element, grouped the way you choose. Open a group to see its elements; open an element for its full history.')}
    <section class="card xp-bar">
      <div class="seg xp-by" role="tablist" aria-label="Group by"><span class="xp-lab">Group by</span>${chips}</div>
      <form class="xp-f" data-xf>
        <label class="xp-s">${IC.search}<input name="q" type="search" placeholder="Search element or make" value="${esc(f.text)}" aria-label="Search element or make"></label>
        <select name="test" aria-label="Test">${opts(Object.values(TESTS).map(x => x.name), f.test, 'All tests')}</select>
        <select name="ph" aria-label="Phase">${opts(['R', 'Y', 'B'], f.ph, 'All phases')}</select>
        <select name="bay" aria-label="Bay or equipment">${opts(all.map(r => r.bay).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })), f.bay, 'All bays / equipment')}</select>
        <button class="btn sm">Apply</button>${filt.length ? `<a class="btn sm ghost" href="#/explore?by=${by}">Clear filters</a>` : ''}</form>
    </section>
    <div class="xp-act">
      <p class="xp-count"><b>${list.length}</b> elements in <b>${groups.length}</b> groups${filt.length ? ` · filtered by ${esc(filt.join(', '))}` : ''}</p>
      <div class="xp-btns"><button class="btn sm" data-xa="open">${IC.open}Expand all</button><button class="btn sm" data-xa="shut">${IC.shut}Collapse all</button>
        <button class="btn sm pri" data-xa="dl" ${list.length ? '' : 'disabled'}>${IC.dl}Download</button></div>
    </div>
    <div class="xp-list">${groups.map(([k, rs]) => { const tn = new Set(rs.map(r => r.t)).size, ld = latest(rs);
      return `<details class="xp-g"><summary><span class="xp-gn">${esc(k)}</span><span class="xp-gm"><span>${rs.length} element${rs.length === 1 ? '' : 's'}</span><span>${tn} test${tn === 1 ? '' : 's'}</span>${ld && by !== 'date' ? `<span>latest ${fmtDate(ld)}</span>` : ''}</span><span class="caret" aria-hidden="true">▾</span></summary><div class="xp-b">${tbl(rs)}</div></details>`; }).join('') || '<div class="empty">No element matches these filters. <a href="#/explore?by=' + by + '">Clear filters</a></div>'}</div>
    <dialog class="xp-dlg" aria-labelledby="xpDlgT"><form method="dialog">
      <h2 id="xpDlgT">Download explore results</h2>
      <p>The file will hold <b>every group expanded</b>, whatever is open or closed on screen:</p>
      <ul><li><b>${groups.length}</b> groups, grouped by ${esc(byLabel.toLowerCase())}</li><li><b>${list.length}</b> elements, one row each, with test, date, session, key result, make and next due date</li>
      <li>${filt.length ? `Only what the current filters show (${esc(filt.join(', '))})` : 'No filters, so every element is included'}</li></ul>
      ${orientPicker()}
      <p class="dim">Every column fits the page width in either orientation; the header row repeats on each page. Printed in black and white the file stays clear: grey bands, black text, and overdue dates marked “(overdue)” in words.</p>
      <div class="xp-dlg-b"><button class="btn pri" value="xlsx">Download Excel</button><button class="btn pri" value="pdf">Download PDF</button><button class="btn ghost" value="">Cancel</button></div>
      <p class="xp-msg" role="status" aria-live="polite"></p></form></dialog>`;

  const form = mount.querySelector('[data-xf]');
  form.onsubmit = (ev) => { ev.preventDefault(); const p = new URLSearchParams({ by }); for (const [k, v] of new FormData(form)) if (v) p.set(k, v); location.hash = '#/explore?' + p; };
  form.querySelectorAll('select').forEach(s => s.onchange = () => form.requestSubmit());
  const dlg = mount.querySelector('.xp-dlg'), msg = dlg.querySelector('.xp-msg'); wireOrient(dlg);
  mount.querySelector('.xp-btns').onclick = (ev) => {
    const b = ev.target.closest('[data-xa]'); if (!b) return;
    if (b.dataset.xa === 'dl') { msg.textContent = ''; dlg.showModal(); return; }
    mount.querySelectorAll('.xp-g').forEach(d => d.open = b.dataset.xa === 'open');
  };
  dlg.addEventListener('close', async () => {
    const kind = dlg.returnValue; if (!kind) return;
    const info = { by: byLabel, byKey: by, filt, groups, n: list.length };
    try { kind === 'pdf' ? await explorePdf(info) : await exploreXlsx(info); }
    catch (e) { msg.textContent = 'Could not create the file: ' + e.message; dlg.showModal(); }
  });
}

// ------------------------------------------------------------------ downloads (all groups expanded)
const HEAD = ['Element', 'Test', 'Date of test', 'Session', 'Key result', 'Result measured', 'Make', 'Next due'];
let BYK = 'bay';
const line = (r) => [shortEl(r, BYK), TESTS[r.t].short, r.date ? fmtDate(r.date) : 'never tested', r.ses, r.key, r.kname, r.make, dueWords(r.due)];
const subOf = (o) => { const s = DB.site.substation; return `${o.byKey === 'bay' ? 'Element names are given under their bay / equipment band. ' : 'Element names start with a short bay / equipment name (ICT 1, 404 Girawali 1 …). '}${s.name} · ${s.org} · grouped by ${o.by.toLowerCase()} · ${o.n} elements in ${o.groups.length} groups · ${o.filt.length ? 'filtered by ' + o.filt.join(', ') : 'no filters'} · generated ${fmtDate(iso(new Date()))}`; };
async function exploreXlsx(o) {
  BYK = o.byKey;
  const X = await XL(), wb = X.utils.book_new(), R = [];
  R.push({ r: 'title', v: ['Explore results — latest result of every element'] }, { r: 'sub', v: [subOf(o)] }, { r: 'blank', v: [] }, { r: 'head', v: HEAD });
  for (const [k, rs] of o.groups) {
    R.push({ r: 'group', v: [`${k}  ·  ${rs.length} element${rs.length === 1 ? '' : 's'}`] });
    for (const r of rs) R.push({ r: 'body', v: line(r), b: [false, false, false, false, true, false, false, r.due && r.due < DB.today], a: ['l', 'l', 'c', 'c', 'c', 'l', 'l', 'c'] });
  }
  addSheet(X, wb, 'Explore results', zebra(R), { min: [24, 13, 13, 10, 14, 16, 14, 14], max: [48, 18, 16, 12, 24, 30, 28, 24] });
  saveBook(X, wb, `Karjat_Explore_Results_${iso(new Date())}.xlsx`);
}
async function explorePdf(o) {
  BYK = o.byKey;
  const pdf = await pdfDoc(), y = heading(pdf, 'Explore results — latest result of every element', subOf(o));
  const body = [];
  for (const [k, rs] of o.groups) { body.push(band(`${k}  ·  ${rs.length} element${rs.length === 1 ? '' : 's'}`, HEAD.length)); rs.forEach(r => body.push(line(r))); }
  table(pdf, { head: [HEAD], body, startY: y, columnStyles: { 0: { cellWidth: 60, halign: 'left' }, 1: { cellWidth: 26, halign: 'left' }, 2: { cellWidth: 22 }, 3: { cellWidth: 16 }, 4: { cellWidth: 25, fontStyle: 'bold' }, 5: { cellWidth: 50, halign: 'left' }, 6: { cellWidth: 44, halign: 'left' }, 7: { cellWidth: 34 } },
    didParseCell: (d) => { if (d.section === 'body' && d.column.index === 7 && /overdue/.test(d.cell.raw)) d.cell.styles.fontStyle = 'bold'; },
    didDrawPage: footer(pdf, 'Explore results · ' + DB.site.substation.name) });
  pdf.save(`Karjat_Explore_Results_${iso(new Date())}.pdf`);
}
