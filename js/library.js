// Nameplate library: every nameplate in one place — ICTs, reactor, bushings, circuit breakers, and upload slots for the rest.
import { DB, unitName, bayTitle } from './data.js?v=20261219.0809';
import { esc, $, $$ } from './ui.js?v=20261219.0809';
import { nameplateSection, cbNameplateSection, cbInfo, plateBlock, wireNameplates, openViewer, factoryUrl } from './nameplate.js?v=20261219.0809';

let BU = null;
export async function loadBushings() {
  if (!BU) BU = await fetch(`data/bushings.json?v=${Date.now() >> 16}`).then(r => r.json()).catch(() => ({ items: [] }));
  return BU;
}
const UN = { ICT1: 'ICT 1', ICT2: 'ICT 2', SPARE_ICT: 'Spare ICT', BUS_REACTOR: 'Bus Reactor' };
const v = (x) => x == null || x === '' || x === '—' ? '—' : esc(String(x));
const n = (x, d) => x == null ? '—' : Number(x).toFixed(d);

function bushingTable(items) {
  return `<div class="el-tbl"><table class="t seq lib-t"><thead><tr><th>Equipment</th><th>Phase</th><th>Position</th><th>Serial no.</th><th>Make · type</th><th>Rated kV</th><th>Rated A</th><th>BIL / PF withstand</th><th>Factory C1 pF</th><th>Factory tan δ %</th><th>Factory C2 pF</th><th>C2 tan δ %</th><th>Source</th></tr></thead><tbody>
  ${items.map(b => { const f = b.factory || {};
    const src = f.id ? `<a href="${factoryUrl(f)}" target="_blank" rel="noopener">📄 Factory report ${esc(f.date || '')}</a>` : b.photo ? `<button class="btn sm" data-view="${esc(b.photo)}" data-title="${esc(`${UN[b.u]} ${b.pos} bushing · Sr ${b.sr}`)}">🖼 Nameplate photo</button>` : `<span class="dim">${esc(b.note || '—')}</span>`;
    return `<tr><td class="l">${esc(UN[b.u])}</td><td>${b.ph === '-' ? '—' : esc(b.ph)}</td><td class="l">${esc(b.pos)}</td><td class="l"><b>${esc(b.sr)}</b></td><td class="l">${esc(String(b.make || '').replace(' & Industrial Solutions', ''))}<br><small>${v(b.type)}</small></td><td>${v(b.kv)}</td><td>${v(b.amp)}</td><td class="l">${v(b.li)}<br><small>${v(b.pf)}</small></td><td>${n(f.C, 2)}</td><td>${n(f.tand, 3)}</td><td>${n(f.C2, 1)}</td><td>${n(f.tand2, 3)}</td><td class="l">${src}</td></tr>`; }).join('')}</tbody></table></div>`;
}

const PENDING = [
  ['ct400', '400 kV current transformers', 'all 400 kV bays'], ['ct220', '220 kV current transformers', 'all 220 kV bays'],
  ['cvt', 'Capacitor voltage transformers (CVT)', '400 kV and 220 kV lines and buses'], ['la', 'Lightning arresters', '400 kV and 220 kV'],
  ['iso', 'Isolators and earth switches', '400 kV and 220 kV'], ['wt', 'Wave traps', 'line bays'],
  ['batt', 'Battery banks and chargers', '220 V / 48 V DC'], ['aux', 'Station auxiliary transformer and DG set', 'LT supply']];

export function libraryPage(mount, headFn) {
  const B = BU?.items || [];
  const groups = [['ICT1', 'ICT 1 (3 × 167 MVA single-phase units)'], ['ICT2', 'ICT 2 (3 × 167 MVA single-phase units)'], ['SPARE_ICT', 'Spare ICT (167 MVA single-phase)'], ['BUS_REACTOR', 'Bus Reactor (125 MVAr)']];
  const nb = (u) => B.filter(b => b.u === u);
  const bays = Object.keys(DB.site.bays || {}).filter(cbInfo).sort((a, b) => (b[0] === '4') - (a[0] === '4') || a.localeCompare(b));
  const withPhoto = B.filter(b => b.photo).map(b => ({ src: b.photo, title: `${UN[b.u]} ${b.pos} bushing · Sr ${b.sr}` }));
  mount.innerHTML = headFn('Equipment', 'Nameplate library', 'Every nameplate on record for the substation in one place: transformers, reactor, bushings and circuit breakers. Each block can be opened to see the recreated plate and the site photographs, and a photo can be uploaded to any block, including equipment whose plate is not on record yet.', '<a class="btn" href="docs/Karjat_Bushing_Details.xlsx" download>⬇ Bushing details (Excel)</a><button class="btn" onclick="window.print()">Print / PDF</button>')
  + `<section class="card pad lib-kpi"><div class="pc-kpi">
      <div><b>4</b><span>transformer / reactor plates</span><small>ICT 1, ICT 2, spare ICT and bus reactor</small></div>
      <div><b>${B.length}</b><span>bushings</span><small>${B.filter(b => b.factory).length} with factory C1 / tan δ</small></div>
      <div><b>${bays.length}</b><span>circuit-breaker plates</span><small>400 kV and 220 kV bays</small></div>
      <div><b>${PENDING.length}</b><span>groups awaiting plates</span><small>CT, CVT, LA, isolator and others</small></div></div></section>
  <section class="card pad lib-sec"><h2>Transformers and reactor</h2>
    ${groups.map(([u]) => nameplateSection(u, null)).join('')}</section>
  <section class="card pad lib-sec"><h2>Bushings</h2>
    <p class="pc-lead">${B.length} condenser bushings. ICT bushing data is from the CG Power factory routine-test reports (ICT 2 R-phase serials are from the pre-commissioning notebook, as their reports are missing). Bus reactor bushings are from their nameplate photographs; only the ABB neutral bushing plate gives C1 and tan δ.</p>
    ${groups.map(([u, t]) => `<details class="sec inner lib-g" ${u === 'BUS_REACTOR' ? 'open' : ''}><summary><span class="sec-t">${esc(t)} · ${nb(u).length} bushings</span><span class="caret">▾</span></summary><div class="sec-b">${bushingTable(nb(u))}</div></details>`).join('')}
    ${plateBlock('lib|bushing-photos', 'Bushing nameplate photographs', `${withPhoto.length} on record · upload more`, '<p class="pc-lead">Photographs of bushing nameplates. Click a photograph to zoom, rotate or download it. ICT bushing plates can be added here as they are photographed.</p>', withPhoto)}</section>
  <section class="card pad lib-sec"><h2>Circuit breakers</h2>
    ${bays.map(u => cbNameplateSection(u)).join('')}</section>
  <section class="card pad lib-sec"><h2>Other equipment · plates to be added</h2>
    <p class="pc-lead">No nameplate data is on record for these yet. Photograph the plates and upload them into the matching block; they will be transcribed into recreated plates later.</p>
    ${PENDING.map(([k, t, s]) => plateBlock(`lib|${k}`, t, s)).join('')}</section>`;
  wireNameplates(mount);
  mount.addEventListener('click', (e) => { const b = e.target.closest('.lib-t [data-view]'); if (b) openViewer(b.dataset.view, b.dataset.title); });
}
