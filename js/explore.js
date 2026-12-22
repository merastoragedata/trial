// Explore results: the latest result of every element, browsable by bay / equipment, equipment type,
// test, status, phase, make, test session or date of test — one flat, filterable list.
import { DB, TESTS, fmt, fmtDate, isTF, unitName, kvOf } from './data.js?v=20261222.0957';
import { statusOf, SEV, SEV_LABEL, elemDue, lastRowDate } from './rules.js?v=20261222.0957';
import { model, RANKP, fullName, elHref, dueTxt } from './results.js?v=20261222.0957';
import { cbInfo, ctInfo } from './nameplate.js?v=20261222.0957';
import { esc, pill, phase } from './ui.js?v=20261222.0957';

export const BY = [['bay', 'Bay / equipment'], ['eq', 'Equipment type'], ['test', 'Test'], ['status', 'Status'], ['phase', 'Phase'], ['make', 'Make'], ['ses', 'Test session (FY)'], ['date', 'Date of test']];
const EQ = { bushing: 'Transformer bushings', winding: 'Transformer windings', dga: 'Transformer oil (DGA)', ct: 'Current transformers', cb_crm: 'Circuit breakers', cb_timing: 'Circuit breakers', la: 'Lightning arresters' };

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

export function explorePage(mount, q, heroHead) {
  const by = BY.some(b => b[0] === q.get('by')) ? q.get('by') : 'bay';
  const f = { test: q.get('test') || '', st: q.get('st') || '', ph: q.get('ph') || '', bay: q.get('bay') || '', text: q.get('q') || '' };
  const all = rows();
  const opts = (vals, cur, lab) => `<option value="">${lab}</option>` + [...new Set(vals)].filter(Boolean).map(v => `<option ${v === cur ? 'selected' : ''} value="${esc(v)}">${esc(v)}</option>`).join('');
  const list = all.filter(r => (!f.test || TESTS[r.t].name === f.test) && (!f.st || SEV_LABEL[r.st] === f.st) && (!f.ph || r.ph === f.ph) && (!f.bay || r.bay === f.bay)
    && (!f.text || (r.name + ' ' + r.make).toLowerCase().includes(f.text.toLowerCase())));
  const keyOf = { bay: r => r.bay, eq: r => r.eq, test: r => TESTS[r.t].name, status: r => SEV_LABEL[r.st], phase: r => r.ph === '—' ? 'Not phase-wise' : `${r.ph}-phase`, make: r => r.make, ses: r => r.ses, date: r => r.date ? fmtDate(r.date) : 'Never tested' }[by];
  const order = { status: (a, b) => (SEV[b[1][0].st] ?? -1) - (SEV[a[1][0].st] ?? -1), date: (a, b) => (b[1][0].date || '').localeCompare(a[1][0].date || ''), ses: (a, b) => b[0].localeCompare(a[0]) }[by];
  const groups = [...list.reduce((m, r) => { const k = keyOf(r); (m.get(k) || m.set(k, []).get(k)).push(r); return m; }, new Map())];
  if (order) groups.sort(order);
  else if (by === 'bay') groups.sort((a, b) => { const kv = (r) => isTF(r.u) ? 1000 : kvOf(r.u); return (kv(b[1][0]) - kv(a[1][0])) || a[0].localeCompare(b[0], 'en', { numeric: true }); });
  else groups.sort((a, b) => a[0].localeCompare(b[0], 'en', { numeric: true }));
  const tbl = (rs) => `<table class="t seq xpl"><thead><tr><th style="min-width:300px">Element</th><th style="min-width:170px">Test</th><th>Date of test</th><th>Session</th><th style="min-width:190px">Key result</th><th>Make</th><th>Status</th><th>Next due</th></tr></thead><tbody>${rs.map(r => `<tr>
    <td class="l">${r.ph !== '—' ? phase(r.ph) + ' ' : ''}<a href="${elHref(r.t, r.u, r.e.sub)}">${esc(r.name)}</a></td><td class="l">${esc(TESTS[r.t].name)}</td><td>${r.date ? fmtDate(r.date) : '—'}</td><td>${esc(r.ses)}</td>
    <td><b class="num">${esc(r.key)}</b><div class="dim sm">${esc(r.kname)}</div></td><td class="l">${esc(r.make)}</td><td>${pill(r.st, r.L ? undefined : 'Never tested')}</td><td>${dueTxt(r.due)}</td></tr>`).join('')}</tbody></table>`;
  const chips = BY.map(([k, l]) => `<a class="seg-b ${k === by ? 'on' : ''}" href="#/explore?${new URLSearchParams({ ...Object.fromEntries(q), by: k })}">${esc(l)}</a>`).join('');
  mount.innerHTML = `${heroHead('Test results', 'Explore results', 'The latest result of every element, grouped the way you choose. Filter to narrow the list; open any element for its full history.')}
    <div class="card pad xpl-bar"><div class="seg xpl-by"><span class="dim">Group by</span>${chips}</div>
      <form class="xpl-f" data-xf><select name="test">${opts(Object.values(TESTS).map(x => x.name), f.test, 'All tests')}</select><select name="st">${opts(['Priority action', 'Planned action', 'Monitor', 'Healthy', 'No data'], f.st, 'All statuses')}</select>
      <select name="ph">${opts(['R', 'Y', 'B'], f.ph, 'All phases')}</select><select name="bay">${opts(all.map(r => r.bay).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })), f.bay, 'All bays / equipment')}</select>
      <input name="q" placeholder="Search element or make" value="${esc(f.text)}"><button class="btn sm">Apply</button><a class="btn sm ghost" href="#/explore?by=${by}">Clear</a></form>
      <div class="dim sm">${list.length} elements · ${groups.length} groups</div></div>
    ${groups.map(([k, rs]) => { const bad = rs.filter(r => (SEV[r.st] ?? 0) >= SEV.watch).length;
      return `<details class="sec xpl-g" ${groups.length <= 6 || bad ? 'open' : ''}><summary><span class="sec-t">${esc(k)} <span class="xpl-n">· ${rs.length} element${rs.length === 1 ? '' : 's'}${bad ? ` · ${bad} need attention` : ''}</span></span><span class="caret">▾</span></summary><div class="sec-b"><div class="tbl-wrap">${tbl(rs)}</div></div></details>`; }).join('') || '<div class="empty">No element matches these filters.</div>'}`;
  const form = mount.querySelector('[data-xf]');
  form.onsubmit = (ev) => { ev.preventDefault(); const p = new URLSearchParams({ by }); for (const [k, v] of new FormData(form)) if (v) p.set(k, v); location.hash = '#/explore?' + p; };
  form.querySelectorAll('select').forEach(s => s.onchange = () => form.requestSubmit());
}
