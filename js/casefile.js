// Case history page — one equipment problem followed from first symptom to the latest result.
// Raw correspondence and attachments stay in the owner's Google Drive folder (this site is public);
// the page keeps the engineering record: events, test values and the DGA series before / after filtration.
import { recs, fmt, fmtDate, done } from './data.js?v=20261226.0810';
import { esc, chem, lineChart, $$ } from './ui.js?v=20261226.0810';
import { cellSev, elHref } from './results.js?v=20261226.0810';
import { resetOf } from './resets.js?v=20261226.0810';
import { IC } from './icons.js?v=20261226.0810';
import { workOf, caseFileBtn } from './works.js?v=20261226.0810';
import { postTestLinks } from './othertests.js?v=20261226.0810';

let CASE = null;
const load = async () => CASE || (CASE = await (await fetch('data/case_ict2y.json')).json());
const G = ['H2', 'CH4', 'CO', 'CO2', 'C2H4', 'C2H6', 'C2H2', 'TDCG', 'BDV', 'H2O'];
const CAT = { Background: 'bg', DGA: 'dga', Thermography: 'th', Correspondence: 'co', 'Outage / Operation': 'op', Testing: 'te', 'Site Work': 'sw', Decision: 'de' };

function dgaTable(rows, RS) {
  const head = `<thead><tr><th style="min-width:110px">Date of test</th><th style="min-width:80px">Sample</th>${G.map(g => `<th class="r">${g === 'BDV' ? 'BDV kV' : g === 'H2O' ? 'Water ppm' : chem(g)}</th>`).join('')}<th class="remh" style="min-width:220px">Remarks</th></tr></thead>`;
  const sorted = rows.slice().sort((a, b) => b.date.localeCompare(a.date) || b.pos.localeCompare(a.pos));   // newest first, Top before Bottom
  let body = '', prev = null;
  for (const r of sorted) {
    if (RS && prev && (prev.date >= RS.date) !== (r.date >= RS.date)) body += `<tr class="reset-row"><td colspan="${G.length + 3}"><span class="reset-mark">⟲ ${RS.when} · ${esc(RS.what)} — DGA history reset</span><span class="reset-sub">above: post-filtration series · below: pre-filtration history</span></td></tr>`;
    body += `<tr><td class="dt">${fmtDate(r.date)}</td><td>${r.pos}</td>${G.map(g => { const v = r.v[g], sv = v == null ? '' : cellSev('dga', g, v, r); return `<td class="r ${sv ? 'c-' + sv : ''}">${fmt(v, 0)}</td>`; }).join('')}<td class="rem">${esc(r.rem || '')}</td></tr>`;
    prev = r;
  }
  return `<div class="tbl-wrap"><table class="t seq">${head}<tbody>${body}</tbody></table></div>`;
}
const simple = (cols, rows) => `<div class="tbl-wrap"><table class="t seq"><thead><tr>${cols.map(([l, , num, w]) => `<th class="${num ? 'r' : ''}" ${w ? `style="min-width:${w}px"` : ''}>${l}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${cols.map(([, k, num]) => `<td class="${num ? 'r' : ''}">${esc(String(r[k] ?? ''))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const fold = (title, sub, inner, open = false) => `<details class="card mt cs-fold" ${open ? 'open' : ''}><summary class="card-h"><h3>${title}</h3><span class="sub">${sub}</span></summary><div class="card-b">${inner}</div></details>`;

export async function casePage(mount, heroHead, setCrumbs) {
  const C = await load();
  setCrumbs([['Major works', '#/works'], ['ICT-2 Y-phase neutral bushing']]);
  const W = workOf(C.id), PT = await postTestLinks();
  const RS = resetOf('dga', C.unit, C.ph);
  const rows = recs('dga', { unit: C.unit }).filter(r => r.ph === C.ph && r.pos !== 'OLTC' && done(r) && !r.excluded);
  const post = rows.filter(r => RS && r.date >= RS.date), pre = rows.filter(r => !RS || r.date < RS.date);
  const peak = pre.filter(r => r.pos === 'Top').sort((a, b) => b.date.localeCompare(a.date))[0];
  const lastT = post.filter(r => r.pos === 'Top').sort((a, b) => b.date.localeCompare(a.date))[0];
  const firstT = post.filter(r => r.pos === 'Top').sort((a, b) => a.date.localeCompare(b.date))[0];
  const ev = C.events.map(e => `<tr class="${e.date.endsWith('2026') && /Oct|Dec/.test(e.date) && e.sr > 8 ? 'cs-new' : ''}"><td class="r">${e.sr}</td><td>${esc(e.date)}</td><td>${esc(e.time)}</td><td><span class="cs-cat ${CAT[e.cat] || ''}">${esc(e.cat)}</span></td><td>${esc(e.text)}</td></tr>`).join('');
  mount.innerHTML = heroHead('Case history', esc(C.title), esc(C.unitText),
    `${W ? caseFileBtn(W, 'btn pri') : ''}<a class="btn" href="${C.folder}" target="_blank" rel="noopener">Documents folder (Google Drive)</a><a class="btn" href="${elHref('dga', C.unit, C.ph)}">ICT-2 Y-phase DGA results</a><a class="btn" href="#/pu/${C.unit}/${C.ph}">Y-phase unit page</a>`) + `
  <section class="card mt cs-sum"><div class="card-h"><h2>Where the case stands</h2><span class="sub">latest result ${lastT ? fmtDate(lastT.date) : '—'}</span></div><div class="card-b"><div class="cs-kpis">
    <div class="cs-k"><b>${peak ? fmt(peak.v.C2H4, 0) : '—'} ppm</b><span>C₂H₄ top sample at the peak, ${peak ? fmtDate(peak.date) : ''} (limit 50)</span></div>
    <div class="cs-k"><b>127 °C</b><span>hottest thermography reading on the neutral bushing stud (19 Sep 2026)</span></div>
    <div class="cs-k"><b>${RS ? RS.when : '—'}</b><span>${RS ? esc(RS.what) + '; DGA history reset' : ''}</span></div>
    <div class="cs-k"><b>${lastT ? `${fmt(firstT.v.C2H4, 0)} → ${fmt(lastT.v.C2H4, 0)} ppm` : '—'}</b><span>C₂H₄ top sample since filtration (${firstT ? fmtDate(firstT.date) : ''} → ${lastT ? fmtDate(lastT.date) : ''})</span></div>
  </div>
  <p class="rs-note">After oil filtration the gases started again from about zero. On 18 Dec 2026 all gases were still below the IEEE C57.104 limits and the lab rates the result normal, but C₂H₄, CH₄ and C₂H₆ have risen in 58 days in the same thermal-fault pattern as before. The source of heating may still be active, so re-sample within 1–2 months. The pre-filtration history is kept below because it matters if the fault comes back.</p>
  <ul class="cs-open"><li>The post-filtration baseline sample is dated 21 Oct 2026, a day before the stated rod replacement (22 Oct). Confirm the sample date.</li><li>The PE-Lab report on file for the 29 Sep 2026 sample (PEL26090891) is for the B-phase unit (Sr 90462A-04). The Y-phase report is not on file.</li><li>Trafo Care's inspection report on the old connecting rod has not been received yet.</li></ul></div></section>

  ${PT ? `<section class="card mt"><div class="card-h"><h2>Tests after the repair</h2><span class="sub">21–22 Oct 2026 · after rod replacement and oil filtration · open a test for all readings</span></div><div class="card-b"><div class="cs-tls">${PT}</div></div></section>` : ''}
  <section class="card mt"><div class="card-h"><h2>Main tank DGA · ICT-2 Y-phase</h2><span class="sub">top and bottom samples · values in ppm · red is above the IEEE C57.104 limit</span></div><div class="card-b">
    ${dgaTable(rows, RS)}
    <div class="g-fold"><button class="gf-btn" type="button" data-gf>${IC.trend} Show graph</button><div class="gf-body"><div class="mc-chips mt" data-cschips>${['C2H4', 'CH4', 'C2H6', 'CO', 'H2', 'TDCG'].map((g, i) => `<button class="${i ? '' : 'on'}" data-g="${g}">${chem(g)}</button>`).join('')}</div><div class="chart-box" style="height:300px"><canvas data-cscv></canvas></div><div class="mc-note">The lines break at the oil filtration. The darker lines are the post-filtration series.</div></div></div>
  </div></section>

  <section class="card mt"><div class="card-h"><h2>Sequence of events</h2><span class="sub">${C.events.length} entries · outages, tests, DGA and site work · correspondence is kept in the Drive folder</span></div><div class="card-b"><div class="tbl-wrap"><table class="t seq cs-ev"><thead><tr><th class="r" style="min-width:46px">Sr.</th><th style="min-width:104px">Date</th><th style="min-width:80px">Time</th><th style="min-width:120px">Category</th><th style="min-width:420px">Event / action</th></tr></thead><tbody>${ev}</tbody></table></div></div></section>

  ${fold('Thermography · neutral bushing', 'FLIR E96 · temperature follows load current', simple([['Date', 'date', 0, 104], ['Time', 'time', 0, 90], ['Max °C', 'max', 1], ['ICT load', 'load', 1], ['Remarks', 'note', 0, 320]], C.thermo))}
  ${fold('Contact resistance · lead, thimble, rod and stud', C.crmMeta, simple([['Group', 'grp', 0, 170], ['Ref', 'ref', 0, 50], ['Test span', 'span', 0, 320], ['Resistance µΩ', 'uohm', 1]], C.crm))}
  ${fold('Insulation resistance · core, frame and tank', C.irMeta, simple([['Measured between', 'pair', 0, 200], ['Time', 'time', 0, 70], ['IR at 1 min GΩ', 'gohm', 1], ['Voltage shown V', 'v', 1], ['Leakage shown nA', 'na', 1]], C.ir))}
  ${fold('Site work by M/s Trafo Care', C.siteMeta, simple([['Sr.', 'sr', 1], ['Work done', 'work', 0, 380], ['Qty.', 'qty', 1]], C.site))}
  ${fold('Closed-delta voltages · ICT-1 and ICT-2 tertiary', C.deltaMeta, simple([['Measured between', 'pair', 0, 200], ['ICT-1 (V)', 'ict1', 1], ['ICT-2 (V)', 'ict2', 1]], C.delta))}`;

  const box = mount.querySelector('[data-cscv]');
  const draw = (g) => {
    const old = window.Chart?.getChart?.(box); if (old) old.destroy();
    const seg = (pos, f) => rows.filter(r => r.pos === pos && r.v[g] != null && f(r)).sort((a, b) => a.date.localeCompare(b.date)).map(r => ({ x: r.date, y: r.v[g] }));
    const S = [{ label: 'Top · after filtration', color: '#2f6fd0', points: seg('Top', r => RS && r.date >= RS.date) }, { label: 'Bottom · after filtration', color: '#a16207', points: seg('Bottom', r => RS && r.date >= RS.date) },
      { label: 'Top · before', color: '#9db8e2', points: seg('Top', r => !RS || r.date < RS.date) }, { label: 'Bottom · before', color: '#d7bf8e', points: seg('Bottom', r => !RS || r.date < RS.date) }].filter(s => s.points.length);
    const LIMG = { C2H4: 50, CH4: 120, C2H6: 65, CO: 350, H2: 100, TDCG: 720 };
    lineChart(box, { series: S, unit: 'ppm', yLabel: 'ppm', zero: true, limits: LIMG[g] ? [{ y: LIMG[g], label: `Limit ${LIMG[g]} ppm` }] : [] });
  };
  let drawn = false; const first = () => { if (!drawn) { drawn = true; setTimeout(() => draw('C2H4'), 30); } };
  if (!document.documentElement.classList.contains('no-graphs')) first();
  mount.querySelector('[data-gf]')?.addEventListener('click', first);
  $$('[data-cschips] button', mount).forEach(b => b.onclick = () => { $$('button', b.parentElement).forEach(x => x.classList.toggle('on', x === b)); draw(b.dataset.g); });
}
