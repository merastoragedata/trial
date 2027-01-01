// Equipment details of a tested element (make, type, serial no., year …): the portal's registers give the
// defaults (nameplates, SAP, factory reports); anything typed on the portal overrides them everywhere.
import { DB, isTF } from './data.js?v=20270101.1745';
import { esc, $$ } from './ui.js?v=20270101.1745';
import { cbInfo, ctInfo, ctSerial, bushingFactory } from './nameplate.js?v=20270101.1745';
import { sapFor } from './sap.js?v=20270101.1745';
import { metaOf, setMeta, metaState, onMeta } from './eqmeta.js?v=20270101.1745';

const LAB = { make: 'Make', type: 'Type', serial: 'Sr no.', year: 'Year', kv: 'Rated kV', operation: 'Operation', rating: 'Rating' };
/** {key, label, fields:[[field, default]]} for test t, unit / bay u, element sub (ph|pos). */
export function detailsSpec(t, u, sub = '') {
  const [a, b] = String(sub).split('|'), ph = /^[RYB]$/.test(a) ? a : '-';
  const sap = (sapFor(t, u, ph) || [])[0] || {};
  if (['cb_crm', 'cb_timing', 'sf6'].includes(t)) { const B = cbInfo(u) || {};
    return { key: `CB|${u}`, label: 'Circuit breaker (all three poles)', fields: [['make', B.make || sap.make], ['type', B.type || sap.model], ['serial', B.serial || sap.sr], ['year', B.year || sap.cy], ['operation', B.operation]] }; }
  if (t === 'ct') { const B = ctInfo(u) || {};
    return { key: `CT|${u}|${ph}`, label: `CT · ${ph}-phase`, fields: [['make', B.make ? 'Mehru' : sap.make], ['type', B.type || sap.model], ['serial', ctSerial(u, ph) || sap.sr], ['year', B.year || sap.cy]] }; }
  if (t === 'la') return { key: `LA|${u}|${ph}`, label: `LA · ${ph}-phase`, fields: [['make', sap.make], ['type', sap.model], ['serial', sap.sr], ['year', sap.cy]] };
  if (t === 'bushing') { const F = bushingFactory(u, sub) || {};
    return { key: `BU|${u}|${sub}`, label: `Bushing ${b || ''}${ph !== '-' ? ' · ' + ph + '-phase' : ''}`, fields: [['make', F.sr ? 'CGL' : ''], ['type', F.type || ''], ['serial', F.sr || ''], ['year', F.year || '']] }; }
  const U = DB.site.units[u] || {};
  return { key: `TF|${u}|${ph}`, label: isTF(u) && ph !== '-' ? `${ph}-phase unit` : 'Unit', fields: [['make', sap.make], ['type', U.rating || sap.model], ['serial', U.serials?.[ph] || sap.sr], ['year', sap.cy]] };
}
/** Current values: typed on the portal, else the register's. */
export function detailsOf(t, u, sub) {
  const S = detailsSpec(t, u, sub), M = metaOf(S.key) || {};
  return { ...S, vals: Object.fromEntries(S.fields.map(([f, d]) => [f, M[f] ?? (d == null ? '' : String(d))])), typed: M };
}
/** Editable chips: tap a value to change it; empty ones offer "+ add". */
export function detailChips(t, u, sub, { compact = false } = {}) {
  const D = detailsOf(t, u, sub);
  return `<div class="dc ${compact ? 'dc-c' : ''}" data-dc="${esc(D.key)}">${D.fields.map(([f]) => { const v = D.vals[f], st = metaState(D.key, f);
    return `<button type="button" class="dc-i ${v ? '' : 'dc-empty'} ${st ? 'dc-' + st : ''}" data-dcf="${f}" title="${v ? 'Tap to change' : 'Tap to add'}${st === 'device' ? ' · saved on this device, will be shared when signed in' : st === 'sheet' ? ' · typed on the portal, shared' : ''}"><span>${LAB[f] || f}</span><b>${v ? esc(v) : '+ add'}</b></button>`; }).join('')}</div>`;
}
export function wireDetailChips(root, rerender) {
  $$('[data-dc] [data-dcf]', root).forEach(btn => btn.onclick = (ev) => {
    ev.preventDefault(); ev.stopPropagation();
    const key = btn.closest('[data-dc]').dataset.dc, f = btn.dataset.dcf, b = btn.querySelector('b'), cur = b.textContent === '+ add' ? '' : b.textContent;
    btn.classList.add('dc-edit'); b.innerHTML = `<input class="dc-in" value="${esc(cur)}" aria-label="${esc(LAB[f] || f)}">`; const inp = b.querySelector('input'); inp.focus(); inp.select();
    let done = false; const fin = (keep) => { if (done) return; done = true; const v = inp.value.trim(); if (keep && v !== cur) setMeta(key, f, v); rerender ? rerender() : (b.textContent = (keep ? v : cur) || '+ add', btn.classList.remove('dc-edit')); };
    inp.onkeydown = (e) => { if (e.key === 'Enter') fin(true); if (e.key === 'Escape') fin(false); };
    inp.onblur = () => fin(true); inp.onclick = (e) => e.stopPropagation();
  });
}
export { onMeta };

/** Bay page: every element's details in one editable card, phase-coloured. */
export function bayDetailsCard(u) {
  const rows = [];
  if (cbInfo(u)) rows.push(['CB', '-', detailChips('cb_crm', u, 'R|')]);
  if (ctInfo(u)) ['R', 'Y', 'B'].forEach(p => rows.push(['CT', p, detailChips('ct', u, `${p}|`)]));
  ['R', 'Y', 'B'].forEach(p => { if ((sapFor('la', u, p) || []).length) rows.push(['LA', p, detailChips('la', u, `${p}|`)]); });
  if (!rows.length) return '';
  return `<details class="sec inner bd-card"><summary><span class="sec-t">Equipment details · make, type, serial no., year</span><span class="dim">tap any value to change it · saved at once and shared with every device</span><span class="caret">▾</span></summary>
    <div class="sec-b"><div class="bd-g">${rows.map(([k, p, h]) => `<div class="bd-r ph-${p}"><span class="bd-k">${k}${p !== '-' ? ` <i class="ph ${p}">${p}</i>` : ''}</span>${h}</div>`).join('')}</div></div></details>`;
}
