// ICT phase units (R / Y / B single-phase 167 MVA units): big cards on the ICT page and a dedicated
// phase-unit page bringing bushing, winding and DGA results of one unit together.
import { DB, TESTS, fmt, fmtDate, unitName, isTF, testsForUnit, abbr } from './data.js?v=20270102.0426';
import { elemDue, lastRowDate, statusOf, oltcHeld } from './rules.js?v=20270102.0426';
import { model, fullName, elemHealth, elHref, dueTxt, cellSev, findingsSection, heldTxt, resetCard, RANKP } from './results.js?v=20270102.0426';
import { precommSection } from './precomm.js?v=20270102.0426';
import { extraSection } from './extra.js?v=20270102.0426';
import { bushingSrChip, nameplateSection, wireNameplates } from './nameplate.js?v=20270102.0426';
import { shareButtons, wireShare } from './report.js?v=20270102.0426';
import { art } from './art.js?v=20270102.0426';
import { esc, $, pill } from './ui.js?v=20270102.0426';
import { sapSection } from './sap.js?v=20270102.0426';
import { IC } from './icons.js?v=20270102.0426';

const TESTS3 = [['bushing', 'Bushings', 'tand20', 'Corr. tan δ', '%', 3], ['winding', 'Winding insulation', 'tand20', 'Corr. tan δ', '%', 3], ['dga', 'Main tank & OLTC (DGA)', 'TDCG', 'TDCG', 'ppm', 0]];
const PHC = { R: '#c4161c', Y: '#b78a00', B: '#1a5fc2' };
const sevOf = (r) => { const s = r ? statusOf(r) : 'none'; return s === 'none' && r ? 'ok' : s; };
const worse = (a, b) => ({ critical: 4, alert: 3, watch: 2, ok: 1, none: 0 })[a] >= ({ critical: 4, alert: 3, watch: 2, ok: 1, none: 0 })[b] ? a : b;

/** Summary of one phase unit for one test. */
function sum(t, u, ph, key) {
  const es = model(t).elements.filter(e => e.u === u && e.ph === ph);
  const L = es.filter(e => e.L);
  const vals = L.map(e => ({ e, v: e.L.v[key] })).filter(x => x.v != null).sort((a, b) => b.v - a.v);
  const hs = L.map(e => elemHealth(t, e.L)).filter(x => x != null);
  const dues = es.map(e => ({ e, d: elemDue(t, u, lastRowDate(e.rows), e.sub) })).filter(x => x.d).sort((a, b) => a.d - b.d);
  const sev = L.reduce((s, e) => worse(sevOf(e.L), s), 'none');
  return { es, L, top: vals[0], health: hs.length ? Math.min(...hs) : null, due: dues[0], last: L.map(e => e.L.date).sort().pop(), sev };
}
// SF6: every measured variable of the latest reading, not only moisture
const SF6V = [['dp', 'Dew point', '°C', 1], ['rh', 'RH', '%', 2], ['ppm', 'Moisture', 'ppm', 0], ['temp', 'Gas', '°C', 1]];
const sf6Line = (L) => SF6V.filter(([k]) => L.v[k] != null).map(([k, l, un, dp]) => `${l} ${fmt(L.v[k], dp)} ${un}`).join(', ');
// DGA: the gases that rose the most since the previous sample, by percentage (ignoring tiny ppm changes)
const GAS = ['H2', 'CH4', 'C2H4', 'C2H6', 'C2H2', 'CO', 'CO2'], SUBS = { H2: 'H₂', CH4: 'CH₄', C2H4: 'C₂H₄', C2H6: 'C₂H₆', C2H2: 'C₂H₂', CO: 'CO', CO2: 'CO₂' };
export function gasRise(e, n = 2) {
  const L = e?.L; if (!L) return [];
  const prev = (e.rows || []).filter(r => r !== L && r.date < L.date && r.v && GAS.some(g => r.v[g] != null)).sort((a, b) => b.date.localeCompare(a.date))[0]; if (!prev) return [];
  return GAS.map(g => { const a = prev.v[g], b = L.v[g]; if (a == null || b == null || b - a < (g === 'C2H2' ? 0.5 : g === 'CO2' ? 50 : 5)) return null; return { g, pct: a > 0 ? (b - a) / a * 100 : null, a, b }; })
    .filter(Boolean).sort((x, y) => (y.pct ?? 1e9) - (x.pct ?? 1e9)).slice(0, n);
}
export const gasRiseTxt = (e) => { const r = gasRise(e); return r.length ? 'Rising most: ' + r.map(x => `${SUBS[x.g]} ${x.pct == null ? `new, ${fmt(x.b, 1)} ppm` : `+${fmt(x.pct, 0)} %`}`).join(', ') : 'No gas rose notably since the previous sample'; };
const hb = (s) => s == null ? 'none' : s >= 85 ? 'b1' : s >= 70 ? 'b2' : s >= 50 ? 'b3' : s >= 30 ? 'b4' : 'b5';

/** Three big cards (R / Y / B) for an ICT page. */
export function puCards(u) {
  if (!/^(ICT1|ICT2)$/.test(u)) return '';
  const cards = ['R', 'Y', 'B'].map(ph => {
    const sr = DB.site.units[u]?.serials?.[ph] || '—';
    const S = TESTS3.map(([t, lab, key, kl, un, dp]) => ({ t, lab, kl, un, dp, ...sum(t, u, ph, key) }));
    const hs = S.map(s => s.health).filter(x => x != null), h = hs.length ? Math.min(...hs) : null;
    const sev = S.reduce((a, s) => worse(s.sev, a), 'none');
    return `<a class="pu-card" href="#/pu/${u}/${ph}" style="--phc:${PHC[ph]}">
      <div class="puc-h"><span class="puc-ph">${ph}</span><div><div class="puc-t">${ph}-phase unit</div><div class="puc-s">Sr ${esc(sr)} · 167 MVA single-phase</div></div><span class="hchip hx ${hb(h)} puc-hi" title="Lowest element health of this unit">${h ?? '—'}</span></div>
      <div class="puc-rows">${S.map(s => `<div class="puc-r"><span class="puc-k">${s.lab}</span><b class="sv-${s.sev}">${s.top ? `${fmt(s.top.v, s.dp)} <i>${s.un}</i>` : '—'}</b><small>${s.top ? `highest ${s.kl} · ${esc(fullName(s.t, u, s.top.e.sub, true).replace(/^[RYB]ph, /, ''))}` : 'no result'}${s.t === 'dga' && s.top ? `<span class="puc-gr">${esc(gasRiseTxt(s.top.e))}</span>` : ''}</small><span class="puc-d">${s.due ? dueTxt(s.due.d) : '—'}</span></div>`).join('')}</div>
      <div class="puc-f">${pill(sev === 'none' ? 'ok' : sev, sev === 'ok' || sev === 'none' ? 'All normal' : undefined)}<span class="puc-go">Open ${ph}-phase unit ${IC.arrow}</span></div></a>`;
  }).join('');
  return `<section class="pu-sec"><div class="sec-h"><h2>Phase units</h2><span class="note">each single-phase unit is a separate transformer with its own bushings, windings, tank and OLTC — open one to see all its results</span></div><div class="pu-cards">${cards}</div></section>`;
}

/** Dedicated page of one phase unit: every test of that unit. */
/* ---- bays: one card per phase (CT, breaker pole, arrester of that phase) and a page per phase ---- */
const BAY_T = ['ct', 'cb_crm', 'cb_timing', 'sf6', 'la'];
const bayTests = (u) => BAY_T.filter(t => testsForUnit(u).includes(t) && model(t).elements.some(e => e.u === u && /^[RYB]$/.test(e.ph)));
function keyOf(t, e) { const k = RANKP[t]?.[0]; const v = e.L && k ? k.get(e.L) : null; return { k, v, s: e.L && k ? cellSev(t, k.k, v, e.L) : '' }; }
export function bayPhaseCards(u) {
  // option 1 · phase matrix: tests down the side, R / Y / B across, latest values large and lined up for comparison
  if (isTF(u)) return '';
  const ts = bayTests(u); if (!ts.length) return '';
  const PH = ['R', 'Y', 'B'].filter(ph => ts.some(t => sum(t, u, ph, RANKP[t]?.[0]?.k).es.length));
  const rows = ts.map(t => {
    const k = RANKP[t]?.[0]; let last = null, due = null;
    const cells = PH.map(ph => {
      const x = sum(t, u, ph, k?.k), e = x.es.find(e => e.L); if (!e) return '<td class="bm-v"><span class="dim">—</span></td>';
      const K = keyOf(t, e), prev = (e.done || []).filter(r => r !== e.L && r.date < e.L.date).sort((a, b) => a.date.localeCompare(b.date)).at(-1), pv = prev && k ? k.get(prev) : null;
      if (!last || e.L.date > last) last = e.L.date; const d = x.due?.d; if (d && (!due || d < due)) due = d;
      const sub = t === 'sf6' && e.L.v.dp != null ? `dew point ${fmt(e.L.v.dp, 1)} °C` : t === 'cb_timing' && e.L.v.close != null ? `close ${fmt(e.L.v.close, 1)}` : pv != null ? `was ${fmt(pv, k.dp)}` : '';
      return `<td class="bm-v ${K.s ? 'c-' + K.s : ''}"><b>${K.v != null ? fmt(K.v, k.dp) : '—'}</b><i>${esc(k?.unit || '')}</i>${sub ? `<span class="bm-s">${esc(sub)}</span>` : ''}</td>`;
    }).join('');
    return `<tr><th scope="row"><a href="#/eq/${u}?t=${t}">${esc(TESTS[t].name)}</a><small>${esc(k?.label || '')}</small><span class="bm-dm">${last ? fmtDate(last) : 'never tested'}${due ? ` · ${dueTxt(due)}` : ''}</span></th>${cells}<td class="bm-d">${last ? fmtDate(last) : '<span class="dim">never tested</span>'}${due ? `<span>${dueTxt(due)}</span>` : ''}</td></tr>`;
  }).join('');
  return `<section class="card bm"><div class="card-h"><h2>Test results by phase</h2><span class="sub">latest completed test of each phase · open a phase or a test for its full history</span></div>
    <div class="bm-wrap"><table class="bm-t no-lim"><thead><tr><th>Test</th>${PH.map(ph => `<th><a class="bm-ph ph-${ph}" href="#/pu/${u}/${ph}" style="--phc:${PHC[ph]}" aria-label="Open ${ph} phase">${ph}</a></th>`).join('')}<th class="bm-dh">Last tested<small>next due</small></th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
}
function bayPhasePage(u, ph, mount, setCrumbs) {
  setCrumbs([['Bays', '#/bays'], [unitName(u), `#/eq/${u}`], [`${ph} phase`]]);
  const blocks = bayTests(u).map(t => {
    const es = model(t).elements.filter(e => e.u === u && e.ph === ph); if (!es.length) return '';
    const ks = t === 'sf6' ? SF6V.map(([k, l, un, dp]) => ({ k, label: l === 'Gas' ? 'Gas temperature' : l === 'RH' ? 'Relative humidity' : l, unit: un, dp, get: r => r.v[k] })) : (RANKP[t] || []).slice(0, 3);
    const rows = es.map(e => { const L = e.L, d = elemDue(t, u, lastRowDate(e.rows), e.sub);
      return `<tr data-ph="${ph}"><td class="l"><a href="${elHref(t, u, e.sub)}"><b>${esc(fullName(t, u, e.sub, true).replace(/^[RYB]ph, /, ''))}</b></a></td><td class="r">${L ? fmtDate(L.date) : '—'}</td>
        ${ks.map(k => { const v = L ? k.get(L) : null; const sv = L ? cellSev(t, k.k, v, L) : ''; return `<td class="r ${sv ? 'c-' + sv : ''}">${fmt(v, k.dp)}</td>`; }).join('')}<td>${L ? pill(sevOf(L)) : '—'}</td><td class="r">${dueTxt(d)}</td></tr>`; }).join('');
    return `<section class="card pu-blk"><div class="card-h"><span class="tc-ic">${IC[t] || ''}</span><h2>${esc(TESTS[t].name)}</h2><div class="sp"></div><a class="btn sm" href="${elHref(t, u, null)}">All phases ${IC.arrow}</a></div>
      <div class="tbl-wrap"><table class="t prog pu-t"><thead><tr><th>Element</th><th class="r">Latest test</th>${ks.map(k => `<th class="r">${esc(k.label)}${k.unit ? ` (${esc(k.unit)})` : ''}</th>`).join('')}<th>Status</th><th class="r">Next due</th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
  }).join('');
  mount.innerHTML = `<section class="asset pu-hero" style="--phc:${PHC[ph]}"><div><div class="eyebrow">${esc(abbr(u))}</div>
      <div class="row-flex"><span class="puc-ph big">${ph}</span><h1>${esc(unitName(u))}: ${ph} phase</h1></div>
      <div class="row-flex mt">${['R', 'Y', 'B'].map(p => `<a class="btn ${p === ph ? 'pri' : ''}" href="#/pu/${u}/${p}">${p} phase</a>`).join('')}<a class="btn" href="#/eq/${u}">${IC.arrow} Whole bay</a></div></div></section>
    <div class="pu-blocks">${blocks || '<div class="card empty">No tests recorded on this phase.</div>'}</div>
    ${findingsSection(bayTests(u), u, ph)}`;
}

export function puPage(u, ph, mount, { setCrumbs, rerender }) {
  if (!isTF(u) && /^[RYB]$/.test(ph || '')) return bayPhasePage(u, ph, mount, setCrumbs);
  if (!/^[RYB]$/.test(ph || '')) {    // single-tank equipment (bus reactor, spare): its other tests, no phase split
    setCrumbs([['Equipment', '#/equipment'], [unitName(u), `#/eq/${u}`], ['Other tests']]);
    mount.innerHTML = `<section class="asset pu-hero"><div><div class="eyebrow">Other tests</div><h1>${esc(unitName(u))}</h1><div class="row-flex mt"><a class="btn" href="#/eq/${u}">${IC.arrow} ${esc(unitName(u))}</a></div></div></section>${extraSection(u, ph)}${precommSection(u, ph)}`;
    return;
  }
  const sr = DB.site.units[u]?.serials?.[ph] || '—';
  setCrumbs([['Equipment', '#/equipment'], [unitName(u), `#/eq/${u}`], [`${ph}-phase unit`]]);
  const blocks = TESTS3.map(([t, lab, key, kl, un, dp]) => {
    const S = sum(t, u, ph, key);
    const rows = S.es.map(e => { const L = e.L, d = elemDue(t, u, lastRowDate(e.rows), e.sub);
      const cols = t === 'dga' ? [['TDCG', 0], ['H2', 1], ['C2H2', 1], ['CO', 0], ['BDV', 0], ['H2O', 1]] : [['C', 1], ['tand20', 3], ['dTand', 3], ['dC', 2]];
      return `<tr><td class="l"><a href="${elHref(t, u, e.sub)}"><b>${esc(fullName(t, u, e.sub, true).replace(/^[RYB]ph, /, ''))}</b></a>${t === 'bushing' ? `<div class="pu-sr">${bushingSrChip(u, e.sub, e.rows.find(r => r.mk)?.mk)}</div>` : ''}</td><td>${L ? fmtDate(L.date) : '<span class="dim">never</span>'}</td>
        ${cols.map(([k, dpp]) => { const v = L?.v[k]; const s = L ? cellSev(t, k, v, L) : ''; return `<td class="r ${s ? 'c-' + s : ''}">${fmt(v, dpp)}</td>`; }).join('')}
        ${t === 'dga' ? `<td class="gr-c">${L ? esc(gasRiseTxt(e).replace('Rising most: ', '').replace('No gas rose notably since the previous sample', 'none notable')) : '—'}</td>` : ''}<td>${L ? pill(sevOf(L)) : '—'}</td><td class="r">${oltcHeld(t, e.sub) ? heldTxt() : dueTxt(d)}</td></tr>`; }).join('');
    const head = t === 'dga' ? ['TDCG ppm', 'H₂', 'C₂H₂', 'CO', 'BDV kV', 'Water ppm'] : ['C (pF)', 'Corr. tan δ %', 'Tan δ rise', 'C change %'];
    return `<section class="card pu-blk"><div class="card-h"><span class="tc-ic">${IC[t]}</span><h2>${lab}</h2><span class="sub">latest test of each ${t === 'dga' ? 'compartment' : 'element'} · last ${S.last ? fmtDate(S.last) : '—'}</span><div class="sp"></div><a class="btn pri" href="${elHref(t, u, ph)}">Full results & graphs ${IC.arrow}</a></div>
      <div class="tbl-wrap"><table class="t prog pu-t"><thead><tr><th>${t === 'dga' ? 'Compartment' : t === 'winding' ? 'Insulation (mode)' : 'Bushing'}</th><th>Latest test</th>${head.map(h => `<th class="r">${h}</th>`).join('')}${t === 'dga' ? '<th>Rising most since previous sample</th>' : ''}<th>Status</th><th class="r">Next due</th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
  }).join('');
  mount.innerHTML = `<section class="asset has-art pu-hero" style="--phc:${PHC[ph]}"><div><div class="eyebrow">Power transformer · single-phase auto-transformer unit</div>
      <div class="row-flex"><span class="puc-ph big">${ph}</span><h1>${esc(unitName(u))} — ${ph}-phase unit</h1></div>
      <div class="pu-facts"><div><span>Serial no.</span><b>${esc(sr)}</b></div><div><span>Rating</span><b>167 MVA · 400/√3 / 220/√3 / 33 kV</b></div><div><span>Make</span><b>${esc(DB.site.units[u]?.make || '—')}</b></div><div><span>Commissioned</span><b>${DB.site.units[u]?.commissioned ? fmtDate(DB.site.units[u].commissioned) : '—'}</b></div></div>
      <div class="row-flex mt">${['R', 'Y', 'B'].map(p => `<a class="btn ${p === ph ? 'pri' : ''}" href="#/pu/${u}/${p}">${p}-phase unit</a>`).join('')}<a class="btn" href="#/eq/${u}">${IC.arrow} ${esc(unitName(u))}</a></div>
      <div class="row-flex mt">${shareButtons(u, ph)}</div></div>
      <div class="asset-art">${art('transformer', { photo: `${u}-${ph}`, alt: `${unitName(u)} ${ph}-phase unit` })}</div></section>
    <div class="np-wrap">${nameplateSection(u, ph)}</div>
    ${sapSection('bushing', u, ph)}
    <div class="pu-blocks">${blocks}</div>
    ${resetCard(u, ph)}
    ${extraSection(u, ph)}
    ${precommSection(u, ph)}
    ${findingsSection(['bushing', 'winding', 'dga'], u, ph)}`;
  wireNameplates(mount); wireShare(mount);
}
