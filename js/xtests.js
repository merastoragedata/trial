// Additional (recommended) tests from the 'Pending Tests' tab: CVT/PT tan δ, CB DCRM, battery
// capacity, earth resistance, OLTC continuity, DFR, excitation current, IR/PI. Each test has an
// industry-format record (common header, test-specific fields, results table, verdict) and a
// mandatory signed report file; files go to the test's own folder in the store (xstore.js).
// Which tests are shown at a substation is decided by the substation master or the admin.
import { DB, unitName, fmtDate, fmt } from './data.js?v=20261223.1348';
import { esc, $, $$ } from './ui.js?v=20261223.1348';
import { IC } from './icons.js?v=20261223.1348';
import { isAdmin, isMaster, roleName } from './edit.js?v=20261223.1348';
import { listRecords, saveRecord, getFile, deleteRecord, countAll, folderOf } from './xstore.js?v=20261223.1348';

let X = null;
export async function loadX() { if (!X) X = await fetch(`data/xtests.json?v=${Date.now() >> 16}`).then(r => r.json()).catch(() => null); return X; }
const SS = () => DB.site.substation.id || 'karjat';

// ---- show / hide per substation, remembered in this browser
const KV = 'ehv-xvis-v1';
const visAll = () => { try { return JSON.parse(localStorage.getItem(KV)) || {}; } catch { return {}; } };
export const xVisible = (id) => visAll()[SS()]?.[id] !== false;
function setVis(id, on) { const a = visAll(); a[SS()] = { ...(a[SS()] || {}), [id]: on }; try { localStorage.setItem(KV, JSON.stringify(a)); } catch { } }
export const xTests = () => (X?.tests || []);
export const xShown = () => xTests().filter(t => xVisible(t.id));

// ---- equipment of a test
function eqList(t) {
  if (t.scope === 'cb') { const s = new Set((DB.site.population.cb_crm || []).map(x => String(x[0]))); return [...s].sort((a, b) => (b[0] - a[0]) || a.localeCompare(b)); }
  return t.items;
}
export function eqName(key) {
  const [u, ph] = String(key).split('|');
  const base = X.eqNames[u] || (DB.site.units[u] || DB.site.bays[u] ? unitName(u) : u);
  if (!ph || ph === '-') return base;
  return `${base} · ${ph}-phase${DB.site.units[u] ? ' unit' : /^BUS/.test(u) ? '' : ' CVT'}`;
}
const canEdit = () => isMaster();
const calcV = (f, o) => { try { const v = Function(...Object.keys(o), `return (${f});`)(...Object.values(o).map(x => x === '' || x == null ? NaN : +x)); return Number.isFinite(v) ? v : null; } catch { return null; } };
const showV = (c, v) => v == null || v === '' ? '' : c.type === 'num' || c.type === 'calc' ? fmt(+v, c.dp) : esc(v);
const unitTxt = (c) => c.unit ? ` (${esc(c.unit)})` : '';
const vCls = { 'Satisfactory': 'c-ok', 'Monitor': 'c-watch', 'Planned action': 'c-alert', 'Priority action': 'c-critical' };
const rowsOf = (t) => t.table.free ? [] : t.table.rows;

// ---- index page
export async function xIndexPage(mount, headFn) {
  await loadX(); if (!X) { mount.innerHTML = '<div class="empty">Could not load the test formats.</div>'; return; }
  const cnt = await countAll(), M = canEdit(), list = M ? xTests() : xShown();
  mount.innerHTML = headFn('Additional tests', 'Additional tests', `Recommended tests from the sheet’s Pending Tests list, each with a standard record format and a mandatory signed report. ${M ? `As ${esc(roleName())} you choose which tests this substation shows.` : ''}`) + `
  <div class="xt-grid">${list.map(t => `<article class="card xt-card ${xVisible(t.id) ? '' : 'xt-off'}">
    <div class="xt-top"><h3><a href="#/xtest/${t.id}">${esc(t.name)}</a></h3>${M ? `<label class="xt-sw" title="Show this test to all users at this substation"><input type="checkbox" data-vis="${t.id}" ${xVisible(t.id) ? 'checked' : ''}><span></span><b>${xVisible(t.id) ? 'Shown' : 'Hidden'}</b></label>` : ''}</div>
    <p class="xt-eq">${esc(t.eq)}</p>
    <dl class="xt-dl"><dt>Frequency</dt><dd>${esc(t.freq)}</dd><dt>Standards</dt><dd>${t.std.map(esc).join(' · ')}</dd><dt>Records</dt><dd><b>${cnt[t.id] || 0}</b> stored</dd></dl>
    <a class="btn pri" href="#/xtest/${t.id}">Open ${esc(t.short)}</a></article>`).join('') || '<div class="empty">No additional tests are shown at this substation.</div>'}</div>`;
  $$('[data-vis]', mount).forEach(i => i.onchange = () => { setVis(i.dataset.vis, i.checked); i.closest('.xt-card').classList.toggle('xt-off', !i.checked); i.nextElementSibling.nextElementSibling.textContent = i.checked ? 'Shown' : 'Hidden'; window.dispatchEvent(new Event('xvis')); });
}

// ---- test page
export async function xTestPage(id, mount, headFn) {
  await loadX(); const t = xTests().find(x => x.id === id);
  if (!t) { mount.innerHTML = '<div class="empty">Unknown test.</div>'; return; }
  if (!xVisible(id) && !canEdit()) { mount.innerHTML = headFn('Additional tests', t.name, '') + '<div class="empty">This test is not shown at this substation. <a href="#/xtests">All additional tests</a></div>'; return; }
  const recs = (await listRecords(id)).sort((a, b) => b.date.localeCompare(a.date)), eqs = eqList(t), M = canEdit();
  const last = (e) => recs.find(r => r.eq === e);
  const fmtField = (f) => `<li><b>${esc(f.label)}</b>${unitTxt(f)}${f.req ? ' <span class="xt-req">required</span>' : ''}${f.type === 'select' ? `<small>${f.opts.map(esc).join(' / ')}</small>` : f.type === 'calc' ? `<small>calculated: ${esc(f.f)}</small>` : ''}</li>`;
  mount.innerHTML = headFn('Additional tests', esc(t.name), `${esc(t.eq)} · ${esc(t.freq)}`, `<a class="btn" href="#/xtests">All additional tests</a><button class="btn" data-blank>Download blank format (Excel)</button>`) + `
  ${!xVisible(id) ? `<div class="card xt-hidden">Hidden from users at this substation — only the ${esc(roleName())} sees it. Switch it on from <a href="#/xtests">Additional tests</a>.</div>` : ''}
  <section class="card mt"><div class="card-h"><h3>Equipment and latest test</h3><span class="sub">${eqs.length} items</span></div><div class="card-b"><div class="tbl-wrap"><table class="t seq xt-eqt"><thead><tr><th>Equipment</th><th class="r">Records</th><th class="r">Latest test</th><th>Result</th><th class="r">Files</th></tr></thead><tbody>
    ${eqs.map(e => { const L = last(e), n = recs.filter(r => r.eq === e).length; return `<tr><td>${esc(eqName(e))}</td><td class="r">${n || '—'}</td><td class="r">${L ? fmtDate(L.date) : '<span class="dim">not tested</span>'}</td><td class="${L ? vCls[L.tail?.verdict] || '' : ''}">${L ? esc(L.tail?.verdict || '') : ''}</td><td class="r">${L ? L.files.length : ''}</td></tr>`; }).join('')}
  </tbody></table></div></div></section>
  ${M ? `<div class="mt"><button class="btn pri lg" data-add>+ Add test record</button></div><div id="xtForm"></div>` : ''}
  <details class="sec mt"><summary><span class="sec-t">${IC.clip} Record format · ${t.std.map(esc).join(' · ')}</span><span class="caret">▾</span></summary><div class="sec-b xt-fmt">
    <div class="xt-cols"><div><h4>Common to every test</h4><ul>${X.common.map(fmtField).join('')}</ul></div><div><h4>${esc(t.short)} details</h4><ul>${t.head.map(fmtField).join('')}</ul></div></div>
    <h4>Results table</h4><div class="tbl-wrap"><table class="t seq"><thead><tr><th>${esc(t.table.rowLabel)}</th>${t.table.cols.filter(c => c.k !== t.table.cols[0]?.k || !t.table.free).map(c => `<th class="r">${esc(c.label)}${unitTxt(c)}</th>`).join('')}</tr></thead><tbody>${(t.table.free ? ['(one row per pit / point)'] : t.table.rows).map(r => `<tr><td>${esc(r)}</td>${t.table.cols.filter(c => c.k !== t.table.cols[0]?.k || !t.table.free).map(() => '<td></td>').join('')}</tr>`).join('')}</tbody></table></div>
    <div class="xt-cols"><div><h4>Files</h4><ul>${t.files.map(f => `<li><b>${esc(f.label)}</b> ${f.req ? '<span class="xt-req">mandatory</span>' : '<span class="dim">optional</span>'}</li>`).join('')}</ul><p class="xt-path">Stored in <code>${esc(X.folder.replace('{ss}', SS()).replace('{test}', t.id))}</code></p></div>
    <div><h4>Guide values</h4><ul>${t.guide.map(g => `<li>${esc(g)}</li>`).join('')}</ul><p class="xt-small">${esc(X.note)}</p></div></div>
    <h4>Closing</h4><ul>${X.tail.map(fmtField).join('')}</ul></div></details>
  <details class="sec mt" ${recs.length ? 'open' : ''}><summary><span class="sec-t">${IC.folder} Test records</span><span class="dim">${recs.length} stored</span><span class="caret">▾</span></summary><div class="sec-b">${recs.length ? recs.map(r => recCard(t, r, M)).join('') : '<div class="empty">No records yet.</div>'}</div></details>`;
  $('[data-blank]', mount).onclick = () => blankXlsx([t]);
  const add = $('[data-add]', mount); if (add) add.onclick = () => { $('#xtForm', mount).innerHTML = form(t, eqs); add.hidden = true; wireForm(t, mount, eqs); };
  $$('[data-file]', mount).forEach(b => b.onclick = async () => { const bl = await getFile(b.dataset.file); if (!bl) return alert('File not found in the store.'); const a = document.createElement('a'); a.href = URL.createObjectURL(bl); a.download = b.dataset.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); });
  $$('[data-del]', mount).forEach(b => b.onclick = async () => { if (!isAdmin()) return; const r = recs.find(x => x.id === b.dataset.del); if (r && confirm(`Delete the ${fmtDate(r.date)} record of ${eqName(r.eq)} and its files?`)) { await deleteRecord(r); xTestPage(id, mount, headFn); } });
}

function recCard(t, r, M) {
  const cols = t.table.cols, rows = r.rows || [];
  const headF = [...X.common.filter(f => !['date', 'eq'].includes(f.k)), ...t.head];
  return `<details class="xt-rec"><summary><b>${fmtDate(r.date)}</b> · ${esc(eqName(r.eq))} <span class="pill-s ${vCls[r.tail?.verdict] || ''}">${esc(r.tail?.verdict || '')}</span><span class="dim">${r.files.length} file${r.files.length === 1 ? '' : 's'}</span></summary>
    <dl class="xt-hd">${headF.filter(f => r.head[f.k] !== '' && r.head[f.k] != null).map(f => `<div><dt>${esc(f.label)}</dt><dd>${showV(f, r.head[f.k])}${f.unit && r.head[f.k] !== '' ? ' ' + esc(f.unit) : ''}</dd></div>`).join('')}</dl>
    <div class="tbl-wrap"><table class="t seq"><thead><tr>${t.table.free ? '' : `<th>${esc(t.table.rowLabel)}</th>`}${cols.map(c => `<th class="r">${esc(c.label)}${unitTxt(c)}</th>`).join('')}</tr></thead><tbody>
      ${rows.map(x => `<tr>${t.table.free ? '' : `<td>${esc(x._r)}</td>`}${cols.map(c => `<td class="${c.type === 'text' || c.type === 'select' ? '' : 'r'}">${showV(c, x[c.k])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    ${r.tail?.rem ? `<p class="xt-rem"><b>Remarks:</b> ${esc(r.tail.rem)}</p>` : ''}
    <div class="xt-files">${r.files.map(f => `<button class="btn sm" data-file="${esc(f.path)}" data-name="${esc(f.name)}">⬇ ${esc(f.name)}</button>`).join('')}<code class="xt-path">${esc(r.folder)}</code>${isAdmin() ? `<button class="btn sm ghost" data-del="${r.id}">Delete</button>` : ''}</div></details>`;
}

// ---- entry form
const inp = (f, pre = '') => {
  const a = `name="${pre}${f.k}" ${f.req ? 'required' : ''}`;
  if (f.type === 'select') return `<select ${a}><option value=""></option>${f.opts.map(o => `<option>${esc(o)}</option>`).join('')}</select>`;
  if (f.type === 'date') return `<input type="date" ${a}>`;
  if (f.type === 'num') return `<input type="number" step="any" ${a}>`;
  if (f.type === 'calc') return `<output data-calc="${esc(f.f)}" data-dp="${f.dp}" data-k="${f.k}">—</output>`;
  if (f.type === 'area') return `<textarea rows="3" ${a}></textarea>`;
  return `<input type="text" ${a} ${f.placeholder ? `placeholder="${esc(f.placeholder)}"` : ''}>`;
};
const fld = (f, html) => `<label class="xt-f ${f.type === 'area' ? 'wide' : ''}"><span>${esc(f.label)}${unitTxt(f)}${f.req ? ' <i>*</i>' : ''}</span>${html}</label>`;
function form(t, eqs) {
  const cols = t.table.cols, rows = rowsOf(t);
  const trow = (r, i) => `<tr data-row="${i}" data-r="${esc(r)}">${t.table.free ? '' : `<td>${esc(r)}</td>`}${cols.map(c => `<td>${inp(c, `r${i}.`)}</td>`).join('')}</tr>`;
  return `<form class="card xt-form mt" novalidate><div class="card-h"><h3>New record · ${esc(t.name)}</h3></div><div class="card-b">
    <h4>Test details</h4><div class="xt-fg">${X.common.map(f => fld(f, f.type === 'eq' ? `<select name="eq" required><option value=""></option>${eqs.map(e => `<option value="${esc(e)}">${esc(eqName(e))}</option>`).join('')}</select>` : inp(f))).join('')}</div>
    <h4>${esc(t.short)}</h4><div class="xt-fg">${t.head.map(f => fld(f, inp(f))).join('')}</div>
    <h4>Results</h4><div class="tbl-wrap"><table class="t xt-in"><thead><tr>${t.table.free ? '' : `<th>${esc(t.table.rowLabel)}</th>`}${cols.map(c => `<th>${esc(c.label)}${unitTxt(c)}</th>`).join('')}</tr></thead><tbody>${rows.map(trow).join('')}</tbody></table></div>
    ${t.table.free ? '<button type="button" class="btn sm mt" data-addrow>+ Add row</button>' : ''}
    <h4>Files <small class="dim">— the signed report is mandatory</small></h4><div class="xt-fg">${t.files.map(f => `<label class="xt-f wide"><span>${esc(f.label)}${f.req ? ' <i>*</i>' : ''}</span><input type="file" name="file_${f.k}" accept="${esc(f.accept)}" ${f.k === 'photo' ? 'multiple' : ''} ${f.req ? 'required' : ''}></label>`).join('')}</div>
    <h4>Result</h4><div class="xt-fg">${X.tail.map(f => fld(f, inp(f))).join('')}</div>
    <div class="xt-msg" role="alert"></div>
    <div class="xt-act"><button class="btn pri lg" type="submit">Save record</button><button class="btn lg ghost" type="button" data-cancel>Cancel</button></div></div></form>`;
}
function wireForm(t, mount, eqs) {
  const F = $('.xt-form', mount), cols = t.table.cols;
  const recalc = () => {
    $$('output[data-calc]', F).forEach(o => {
      const tr = o.closest('tr'), scope = {};
      if (tr) cols.forEach(c => { const i = tr.querySelector(`[name$=".${c.k}"]`); if (i) scope[c.k] = i.value; });
      else t.head.forEach(c => { const i = F.elements[c.k]; if (i) scope[c.k] = i.value; });
      const v = calcV(o.dataset.calc, scope); o.textContent = v == null ? '—' : fmt(v, +o.dataset.dp); o.dataset.v = v ?? '';
    });
  };
  F.addEventListener('input', recalc);
  const ar = $('[data-addrow]', F); let n = 0;
  if (ar) { const add = () => { const tb = $('tbody', F); tb.insertAdjacentHTML('beforeend', `<tr data-row="${n}" data-r="">${cols.map(c => `<td>${inp(c, `r${n}.`)}</td>`).join('')}</tr>`); n++; }; ar.onclick = add; add(); add(); add(); }
  $('[data-cancel]', F).onclick = () => { F.remove(); const a = $('[data-add]', mount); if (a) a.hidden = false; };
  F.onsubmit = async (ev) => {
    ev.preventDefault(); const msg = $('.xt-msg', F); msg.textContent = '';
    const need = [...F.querySelectorAll('[required]')].filter(i => i.type === 'file' ? !i.files.length : !String(i.value).trim());
    F.querySelectorAll('.bad').forEach(x => x.classList.remove('bad')); need.forEach(i => i.closest('label, td')?.classList.add('bad'));
    if (need.length) { msg.textContent = `Fill the ${need.length} required field${need.length === 1 ? '' : 's'} marked in red${need.some(i => i.type === 'file') ? ' — the signed report file is mandatory' : ''}.`; need[0].focus(); return; }
    const val = (k) => F.elements[k]?.value ?? '';
    const head = {}; [...X.common, ...t.head].forEach(f => { if (f.type === 'calc') head[f.k] = $(`output[data-k="${f.k}"]`, F)?.dataset.v ?? ''; else if (!['date', 'eq'].includes(f.k)) head[f.k] = val(f.k); });
    const rows = $$('tbody tr', F).map(tr => { const o = { _r: tr.dataset.r }; cols.forEach(c => { o[c.k] = c.type === 'calc' ? (tr.querySelector(`output[data-k="${c.k}"]`)?.dataset.v ?? '') : (tr.querySelector(`[name$=".${c.k}"]`)?.value ?? ''); }); return o; })
      .filter(o => cols.some(c => c.type !== 'calc' && o[c.k] !== ''));
    if (!rows.length) { msg.textContent = 'Enter at least one row of results.'; return; }
    const tail = {}; X.tail.forEach(f => tail[f.k] = val(f.k));
    const date = val('date'), eq = val('eq'), id = Math.random().toString(36).slice(2, 8);
    const files = t.files.flatMap(f => [...(F.elements['file_' + f.k]?.files || [])].map(file => ({ k: f.k, file })));
    const rec = { id: `${date}_${id}`, test: t.id, ss: SS(), eq, date, head, rows, tail, folder: folderOf(SS(), t.id, eq, date, id), savedAt: new Date().toISOString(), savedBy: roleName() };
    try { await saveRecord(rec, files); location.hash = `#/xtest/${t.id}`; window.dispatchEvent(new HashChangeEvent('hashchange')); }
    catch (e) { msg.textContent = 'Could not save: ' + e.message; }
  };
}

// ---- blank formats (Excel): one sheet per test
const loadScript = (src) => ((window.__ls ||= {})[src] ||= new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => { delete window.__ls[src]; s.remove(); rej(new Error('Could not load ' + src)); }; document.head.appendChild(s); }));
export async function blankXlsx(tests) {
  await loadX(); tests = tests || xShown();
  await loadScript('vendor/xlsx.mini.min.js'); const XL = window.XLSX, wb = XL.utils.book_new(), site = DB.site.substation;
  for (const t of tests) {
    const A = [[`${site.org} · ${site.name}`], [`${t.name} — test record`], [`Standards: ${t.std.join(', ')}`, '', '', `Frequency: ${t.freq}`], [], ['TEST DETAILS']];
    const pair = (fs) => { for (let i = 0; i < fs.length; i += 2) { const a = fs[i], b = fs[i + 1]; A.push([a.label + (a.unit ? ` (${a.unit})` : '') + (a.req ? ' *' : ''), a.type === 'eq' ? `(one of: ${eqList(t).map(eqName).slice(0, 4).join('; ')}…)` : a.type === 'select' ? `(${a.opts.join(' / ')})` : '', '', b ? b.label + (b.unit ? ` (${b.unit})` : '') + (b.req ? ' *' : '') : '', b && b.type === 'select' ? `(${b.opts.join(' / ')})` : '']); } };
    pair(X.common); A.push([], [t.short.toUpperCase() + ' DETAILS']); pair(t.head.map(f => f.type === 'calc' ? { ...f, label: f.label + ' = ' + f.f } : f));
    A.push([], ['RESULTS']); const cols = t.table.cols;
    A.push([...(t.table.free ? [] : [t.table.rowLabel]), ...cols.map(c => c.label + (c.unit ? ` (${c.unit})` : '') + (c.type === 'calc' ? ` = ${c.f}` : ''))]);
    (t.table.free ? Array(10).fill('') : t.table.rows).forEach(r => A.push(t.table.free ? [] : [r]));
    A.push([], ['FILES TO ATTACH']); t.files.forEach(f => A.push([f.label, f.req ? 'MANDATORY' : 'optional']));
    A.push([`Store in: ${X.folder.replace('{ss}', SS()).replace('{test}', t.id)}`]);
    A.push([], ['GUIDE VALUES']); t.guide.forEach(g => A.push([g])); A.push([X.note]);
    A.push([], ['Result * (Satisfactory / Monitor / Planned action / Priority action)'], ['Remarks / observations'], [], ['Tested by (name & signature)', '', '', 'Witnessed by (name & signature)']);
    const ws = XL.utils.aoa_to_sheet(A); ws['!cols'] = [{ wch: 34 }, ...Array(9).fill({ wch: 18 })];
    XL.utils.book_append_sheet(wb, ws, t.short.replace(/[\\/?*[\]:]/g, '').slice(0, 31));
  }
  XL.writeFile(wb, `Karjat_Additional_Test_Formats${tests.length === 1 ? '_' + tests[0].id : ''}.xlsx`);
}
