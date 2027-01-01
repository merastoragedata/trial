// Nameplates: recreated plates (from the site photographs), photo viewer and per-unit uploads.
// ICT plates are identical for all single-phase units except the serial number.
import { DB, isTF, unitName } from './data.js?v=20270101.1717';
import { esc, $, $$ } from './ui.js?v=20270101.1717';
import { IC } from './icons.js?v=20270101.1717';
import { metaOf, filesOf, sendFile, removeFile, driveThumb, driveView } from './eqmeta.js?v=20270101.1717';
export { metaOf };

let NP = null;
export async function loadNameplates() {
  if (!NP) NP = await fetch(`data/nameplates.json?v=${Date.now() >> 16}`).then(r => r.json()).catch(() => ({}));
  if (!CBN) CBN = await fetch(`data/cb_nameplates.json?v=${Date.now() >> 16}`).then(r => r.json()).catch(() => ({ bays: {} }));
  if (!CTN) CTN = await fetch(`data/ct_nameplates.json?v=${Date.now() >> 16}`).then(r => r.json()).catch(() => ({ bays: {}, types: {} }));
  if (!ISO) ISO = await fetch(`data/iso_nameplates.json?v=${Date.now() >> 16}`).then(r => r.json()).catch(() => ({ bays: {} }));
  if (!MT) MT = await fetch(`data/maint.json?v=${Date.now() >> 16}`).then(r => r.json()).catch(() => ({ bays: {} }));
  if (!BF) BF = await fetch(`data/bushing_factory.json?v=${Date.now() >> 16}`).then(r => r.json()).catch(() => ({ items: {} }));
  return NP;
}
let CBN = null, BF = null, CTN = null, ISO = null, MT = null;
/** CT nameplate data of a bay, or null. */
export const ctInfo = (u) => CTN?.bays?.[u] || null;
export const ctSerial = (u, ph) => CTN?.bays?.[u]?.serials?.[ph] || '';
export const ctBays = () => Object.keys(CTN?.bays || {});
/** Factory routine-test data of an ICT bushing: sub is 'R|HV', '-|LV-3.1', … */
export const bushingFactory = (u, sub) => BF?.items?.[`${u}|${sub}`] || null;
export const factoryUrl = (f) => `https://drive.google.com/file/d/${f.id}/view`;
/** Serial chip + factory-report button for a bushing; flags a sheet serial that differs from the report. */
export function bushingSrChip(u, sub, sheetMk) {
  const f = bushingFactory(u, sub);
  const sheetSr = (sheetMk || '').split('-').pop().trim();
  if (!f) return sheetMk ? `<span class="el-sr">Bushing ${esc(sheetMk.replace(/\n/g, ' ').replace(/^MAKE\s*:\s*/i, 'make ').replace(/SNO\.\s*-\s*/i, '· Sr no. '))}</span>` : '';
  const wrong = sheetSr && sheetSr !== f.sr;
  return `<span class="el-sr">CGL bushing · Sr no. ${esc(f.sr)}</span>${wrong ? `<span class="fr-flag" title="The diagnostic sheet lists ${esc(sheetSr)} (an ICT 1 serial); the factory report gives ${esc(f.sr)}">sheet shows ${esc(sheetSr)}</span>` : ''}<a class="btn sm fr-btn" href="${factoryUrl(f)}" target="_blank" rel="noopener" data-fr title="Factory routine test report (CG Power, ${esc(f.date)}) · C1 ${f.C} pF · tan δ ${f.tand} %">${IC.doc} Factory test report</a>`;
}
/** Circuit-breaker nameplate data of a bay (type, serial, year, operation), or null. */
export const cbInfo = (u) => CBN?.bays?.[u] || null;
/** Plate made from the equipment details (for equipment whose real plate is not recreated yet). */
export function genericPlate(D, what = '') {
  const L = { make: 'MAKE', type: 'TYPE', serial: 'SERIAL No.', year: 'YEAR OF MFG.', operation: 'OPERATION', kv: 'RATED VOLTAGE' };
  return `<div class="np-plate cbp gp"><div class="plate-screws"></div><div class="cbp-t">${esc((D.vals.make || 'NAMEPLATE').toUpperCase())}</div><div class="np-sub c">${esc(D.label.toUpperCase())}${what ? ' · ' + esc(what.toUpperCase()) : ''}</div>
    <div class="cbp-rows">${D.fields.map(([f]) => `<div class="cbp-r"><span class="cbp-k">${L[f] || f.toUpperCase()}</span><span class="cbp-u"></span><span class="cbp-v">${esc(D.vals[f] || '—')}</span></div>`).join('')}</div>
    <div class="cbp-f">made from the details on the portal · upload the plate photo to check it</div></div>`;
}
/** Exact recreation of the GE SF6 breaker plate (layout, wording and order as on the site plates). */
const GE_LOGO = `<svg class="cbp-logo" viewBox="0 0 100 100" aria-label="GE"><circle cx="50" cy="50" r="47" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="50" cy="50" r="40" fill="none" stroke="currentColor" stroke-width="1.2"/>
  <text x="50" y="64" text-anchor="middle" font-family="'Brush Script MT','Segoe Script',cursive" font-size="40" font-style="italic" fill="currentColor">GE</text></svg>`;
function cbRows(B) {
  const T = B.type, hv = B.kv >= 400, mgo = /MGO/.test(T), sp = Object.fromEntries((CBN.types[T] || []).map(([k, v]) => [k, v]));
  const n = (k, d) => String(sp[k] ?? d).replace(/\s*(kV rms|kV peak|kV|kAp|kA rms|kA|A|Hz|s|MPa \(abs\)|kg)$/, '');
  const ind = 1;
  const R = [['BREAKER SERIAL NUMBER', '', B.serial, 0, 'sr'], ['RATED VOLTAGE', 'kV', n('Rated Voltage')], ['NORMAL CURRENT', 'A', n('Normal Current')], ['FREQUENCY', 'Hz', n('Frequency')]];
  if (hv) R.push(['POWER FREQUENCY WITHSTAND VOLTAGE', null], ['ACROSS OPEN CONTACTS', 'kV rms', n('Power Frequency Withstand Voltage - Across Open Contacts'), 2], ['TO EARTH', 'kV rms', n('Power Frequency Withstand Voltage - To Earth'), 2],
    ['LIGHTNING IMPULSE WITHSTAND VOLTAGE', 'kV peak', n('Lightning Impulse Withstand Voltage')], ['SWITCHING SURGE WITHSTAND VOLTAGE', 'kV peak', n('Switching Surge Withstand Voltage')]);
  else R.push(['POWER FREQUENCY WITHSTAND VOLTAGE', 'kV rms', n('Power Frequency Withstand Voltage')], ['LIGHTNING IMPULSE WITHSTAND VOLTAGE', 'kV peak', n('Lightning Impulse Withstand Voltage')]);
  R.push(['FIRST - POLE - TO - CLEAR FACTOR', '', n('First Pole to Clear Factor')], ['SHORT - TIME WITHSTAND CURRENT', 'kA', n('Short Time Withstand Current')], ['DURATION OF SHORT CIRCUIT', 's', n('Duration of Short Circuit')],
    ['SHORT - CIRCUIT BREAKING CURRENT', null], ['SYMMETRICAL', 'kA', n('Short Circuit Breaking Current - Symmetrical'), ind], ['ASYMMETRICAL', 'kA', n('Short Circuit Breaking Current - Asymmetrical'), ind],
    ['SHORT - CIRCUIT MAKING CURRENT', 'kAp', n('Short Circuit Making Current')], ['OUT - OF - PHASE BREAKING CURRENT', hv ? 'kA rms' : 'kA', n('Out-of-Phase Breaking Current')], ['LINE CHARGING BREAKING CURRENT', 'A', n('Line Charging Breaking Current')]);
  if (mgo) R.push(['SINGLE CAPACITOR BANK BREAKING CURRENT', 'A', n('Single Capacitor Bank Breaking Current')]);
  R.push(['OPERATING SEQUENCE', '', 'O - 0.3s - CO - 3min - CO', 0, 'seq'], [hv ? 'SF<sub>6</sub> GAS PRESSURE AT 20˚C, 1013 hPa' : 'SF<sub>6</sub> GAS PRESSURE AT 20˚C', 'MPa (abs)', hv ? '0.7' : '0.70'],
    ['TOTAL MASS OF SF<sub>6</sub> GAS', 'kg', n('Total Mass of SF6 Gas')], [hv ? 'MASS OF THE CIRCUIT BREAKER' : 'TOTAL MASS OF THE CIRCUIT BREAKER', 'kg', n(hv ? 'Mass of Circuit Breaker' : 'Total Mass of Circuit Breaker')],
    ['REFERENCE STANDARD', '', 'IEC 62271-100', 0, 'w'], ['YEAR OF MANUFACTURE', '', String(B.year)], ['CLASSIFICATION', '', hv ? 'C2 - M2' : 'C2-M2']);
  return R;
}
export function cbPlate(B) {
  const hv = B.kv >= 400, mgo = /MGO/.test(B.type);
  const rows = cbRows(B).map(([k, u, v, ind, cls]) => `<div class="cbp-r${ind ? ' in' + ind : ''}${cls ? ' ' + cls : ''}"><span class="cbp-k">${k.replace(/&(?!\w+;)/g, '&amp;')}</span><span class="cbp-u">${u == null ? '' : esc(u)}</span>${u == null ? '' : `<span class="cbp-v">${esc(v ?? '')}</span>`}</div>`).join('');
  return `<div class="np-plate cbp"><div class="plate-screws"></div>${GE_LOGO}
    <div class="cbp-t">SF<sub>6</sub> CIRCUIT BREAKER TYPE&nbsp; <b>${esc(B.type.replace(/ WITH /, ' WITH '))}</b></div>
    <div class="cbp-rows">${rows}</div>
    <div class="cbp-c"><span>CUSTOMER</span><b>${hv ? 'MAHARASHTRA STATE ELECTRICITY TRANSMISSION CO. LTD.,' : 'MAHARASHTRA STATE ELECTRICITY TRANSMISSION COMPANY LTD.'}</b></div>
    <div class="cbp-c"><span>${mgo ? 'LOA No.' : hv ? 'P.O.No.' : 'P.O No.'}</span><b>MSETCL/CO/C&amp;M/PRE-T/SSPRE-TENDER/05458 DATED 24.07.2019</b></div>
    <div class="cbp-f">GE T&amp;D INDIA LIMITED, PADAPPAI, CHENNAI</div></div>`;
}
// ------------------------------------------------------------------ 220 kV isolators (Tritech HDB)
const PHO = { R: 0, Y: 1, B: 2 };
/** Isolators of a bay (SAP serials), in A, B, C, L, then single-phase R/Y/B order. */
export const isoList = (u) => [...(ISO?.bays?.[u] || (u === 'SPARE_ICT' ? ISO?.bays?.['200'] : null) || [])]
  .sort((a, b) => ({ '89A': 0, '89B': 1, '89C': 2, '89L': 3 }[a.code] ?? 9) - ({ '89A': 0, '89B': 1, '89C': 2, '89L': 3 }[b.code] ?? 9) || (PHO[a.code.slice(-1)] ?? 0) - (PHO[b.code.slice(-1)] ?? 0) || a.code.localeCompare(b.code));
export const isoBays = () => Object.keys(ISO?.bays || {});
const isoName = (c) => c === '89L' ? '89L (old 89D)' : c;
/** Exact recreation of the Tritech isolator plate; values not on record stay blank. */
export function isoPlate(x) {
  const P = ISO.plate, three = x.phases === '3', E = x.earth && three;
  const v = (k) => three ? P[k] : '';
  const full = [['CUSTOMER', three ? P.customer : ''], ['PROJECT', three ? P.project : ''], ['CLIENT', three ? P.client : ''], ['PO.NO.', three ? P.po : '']];
  const pairs = [[['YEAR OF MFG.', x.year || ''], ['SL.NO.', x.serial]], [['TYPE', v('type')], ['FREQUENCY (Hz)', P.freq]], [['VOLTAGE (KV)', P.kv], ['STC KA/SEC', v('stc')]],
    [['CURRENT (A)', v('current')], ['I.W.VOLTAGE', v('iwv')]], [['SUPPLY VOL(DC)', v('supply_dc')], ['P.F.W.V.(DRY)', v('pfwv')]], [['MOTOR VOLT (AC)', v('motor_ac')], ['DRIVE MAIN', v('drive_main')]],
    [['NO. OF PHASE', x.phases], ['DRIVE EARTH', E ? 'MANUAL' : three ? '-' : '']], [['AUX.FOR MAINS', v('aux_main')], ['AUX.FOR EARTH', E ? '4NO+4NC' : three ? '-' : '']]];
  const cell = ([k, val]) => `<span class="ik">${k}</span><span class="ib${val ? '' : ' nil'}">${esc(val)}</span>`;
  return `<div class="np-plate isop"><div class="plate-screws"></div><i class="isc" aria-hidden="true"></i><div class="isop-in">
    ${full.map(r => `<div class="ir">${cell(r)}</div>`).join('')}
    <div class="ip">${pairs.map(([a, b]) => `<div class="ir h">${cell(a)}</div><div class="ir h">${cell(b)}</div>`).join('')}</div>
    <div class="ir">${cell(['MANUFACTURER', P.maker])}</div></div></div>`;
}
/** Collapsed isolator nameplate section for a bay: list, recreated plates, photographs and uploads. */
export function isoNameplateSection(u, { open = false } = {}) {
  const L = isoList(u); if (!L.length) return '';
  const ph = L.filter(x => x.photo), eb = L.filter(x => x.earth).length, one = L.filter(x => x.phases === '1').length;
  const rows = L.map(x => `<tr><td><b>${esc(isoName(x.code))}</b></td><td>${esc(x.role)}</td><td>${esc(x.serial)}${x.plateSerial && x.plateSerial.replace(/-0+/, '-') !== x.serial ? `<span class="fr-flag" title="SAP gives ${esc(x.serial)}; the plate on site reads ${esc(x.plateSerial)}">plate reads ${esc(x.plateSerial)}</span>` : ''}</td><td>${x.phases === '1' ? 'Single' : 'Three'}</td><td>${x.earth ? 'Yes' : '—'}</td></tr>`).join('');
  return `<details class="sec inner np-sec iso-np" data-np-key="ISO|${esc(u)}" ${open ? 'open' : ''}><summary><span class="sec-t">${IC.tag} Isolator nameplates · ${L.length} isolators</span><span class="dim">Tritech 220 kV · SAP serials${eb ? ` · ${eb} with earth switch` : ''}${one ? ` · ${one} single-phase` : ''}</span><span class="caret">▾</span></summary>
    <div class="sec-b"><table class="tbl iso-t"><thead><tr><th>Isolator</th><th>Duty</th><th>Serial no. (SAP)</th><th>Poles</th><th>Earth switch</th></tr></thead><tbody>${rows}</tbody></table>
    <div class="iso-grid">${L.map(x => `<figure class="iso-card"><figcaption><b>${esc(isoName(x.code))}</b><span>${esc(x.role)}</span>${x.paint ? `<em>painted ${esc(x.paint)}</em>` : ''}</figcaption>${isoPlate(x)}</figure>`).join('')}</div>
    <p class="note">${esc(ISO.note)} Serial numbers shown as in SAP; where a photographed plate differs it is flagged. 89L is the new name of the line isolator (89D in the old nomenclature).</p>
    <div class="np-right iso-ph">${ph.length ? `<div class="np-ph-h">Photographs</div><div class="np-thumbs">${ph.map(x => `<button class="np-th" data-view="${esc(x.photo)}" data-title="Bay ${esc(u)} · ${esc(isoName(x.code))} isolator plate"><img src="${esc(x.photo)}" alt="Bay ${esc(u)} ${esc(x.code)} isolator plate" loading="lazy"><span>${esc(isoName(x.code))} · ${esc(x.plateSerial || x.serial)}</span></button>`).join('')}</div>` : ''}
      ${UPLOAD_UI('bay')}</div></div></details>`;
}
/** Outage maintenance log of a bay: checklist and isolator operation checks, as transcribed from the field sheets. */
export function maintSection(u) {
  const L = MT?.bays?.[u]; if (!L?.length) return '';
  const fd = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  return L.slice().reverse().map((m, i) => `<details class="sec inner mt-log" ${i ? '' : ''}><summary><span class="sec-t">${IC.tag} Outage maintenance · ${fd(m.date)}</span><span class="dim">${esc(m.outage || '')} · ${m.checks.length} checks done${m.iso ? ` · ${m.iso.length} isolator operation checks` : ''}</span><span class="caret">▾</span></summary>
    <div class="sec-b"><table class="tbl mt-t"><thead><tr><th>Check</th><th>Done</th></tr></thead><tbody>${m.checks.map(c => `<tr><td>${esc(c)}</td><td class="c">✓</td></tr>`).join('')}</tbody></table>
    <p class="note">${esc(m.checksNote || '')}</p>
    ${m.iso ? `<h3 class="mt-h">Isolators and earth switches · operation checks</h3><table class="tbl mt-t"><thead><tr><th>Isolator / earth switch</th><th>Serial no.</th>${m.isoCols.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${m.iso.map(x => `<tr><td><b>${esc(x.code)}</b> ${esc(x.name)}</td><td>${esc(x.sr)}</td>${m.isoCols.map(() => '<td class="c">✓</td>').join('')}</tr>`).join('')}</tbody></table><p class="note">${esc(m.isoNote || '')}</p>` : ''}
    ${m.open ? `<p class="note">${esc(m.open)}</p>` : ''}</div></details>`).join('');
}
/** Collapsed CB nameplate section (bay page, element page, add-results): recreated plate, the site photograph and uploads. */
export function cbNameplateSection(u, { open = false } = {}) {
  const B0 = cbInfo(u); if (!B0) return '';
  const B = { ...B0, ...(metaOf(`CB|${u}`) || {}) }, S = CBN.summary?.[B.type];
  const facts = [['Bay', `Bay ${u}`], ['Make', B.make], ['Type', B.type], ['Serial no.', B.serial], ['Year of manufacture', B.year], ['Rated voltage', `${B.kv} kV`], ['Operation', B.operation], ['Commissioned', '11 Jan 2022'], ['Same type in service', S ? `${S.qty} · bays ${S.bays}` : '—']];
  const photo = { src: `assets/nameplates/cb_${u}.jpg`, title: `Bay ${u} · CB nameplate (site photograph)` };
  return `<details class="sec inner np-sec cb-np" data-np-key="CB|${esc(u)}" ${open ? 'open' : ''}><summary><span class="sec-t">${IC.tag} CB nameplate · ${esc(B.type)} · Sr ${esc(B.serial)}</span><span class="dim">${esc(B.operation)} · ${B.kv} kV · GE ${B.year} · recreated plate · site photograph · upload</span><span class="caret">▾</span></summary>
    <div class="sec-b"><div class="cb-facts">${facts.map(([k, v]) => `<div><span>${esc(k)}</span><b>${esc(String(v ?? '—'))}</b></div>`).join('')}</div>
    <div class="np-b"><div class="np-left">${cbPlate(B)}<p class="note">Recreated from the site photograph of this breaker's plate; values as on the plate. One plate per breaker: the three poles share the serial number.${/gang/i.test(B.operation) ? ' Gang-operated: one mechanism drives all three poles.' : ''}</p></div>
      <div class="np-right"><div class="np-ph-h">Photograph</div>
        <div class="np-thumbs"><button class="np-th" data-view="${photo.src}" data-title="${esc(photo.title)}"><img src="${photo.src}" alt="${esc(photo.title)}" loading="lazy"><span>${esc(photo.title)}</span></button></div>
        ${UPLOAD_UI('bay')}</div></div></div></details>`;
}
/** Collapsed CT nameplate section (bay page, element page, library): recreated plate, site photographs and uploads. */
export function ctNameplateSection(u, ph = null, { open = false } = {}) {
  const B0 = ctInfo(u); if (!B0) return '';
  const B = { ...B0, serials: Object.fromEntries(['R', 'Y', 'B'].map(p => [p, metaOf(`CT|${u}|${p}`)?.serial || B0.serials?.[p]])), year: metaOf(`CT|${u}|${ph || 'R'}`)?.year || B0.year };
  const P = CTN.types[B.type]; if (!P) return '';
  const serial = ph ? B.serials[ph] : null;
  const list = ph ? '' : ['R', 'Y', 'B'].map(p => `<span><b>${p}-phase CT</b> - ${esc(B.serials[p] || '—')}</span>`).join('');
  const plate = `<div class="np-plate"><div class="plate-screws"></div><div class="plate-maker ct-mk">${esc(P.maker)}</div><div class="plate-title">${esc(P.title)}</div>
    ${list ? `<div class="np-serials">${list}</div>` : ''}
    <div class="np-cols">${kv(P.left, serial)}${kv(P.right, serial || 'see R / Y / B above')}</div>
    <div class="np-sub c">CONNECTION DIAGRAM</div>${ctDiagram()}
    <div class="np-sub">SECONDARY CONNECTION</div>${grid(P.conn)}
    ${grid(P.cores)}
    <div class="np-note">${esc(P.caution)} · YEAR OF MFG: <b>${B.year}</b></div>
    <div class="np-foot2"><div><b>Customer:</b> ${esc(P.customer)}</div><div><b>Project:</b> ${esc(P.project)}</div></div>
    <div class="plate-foot"><span>DRG NO : ${esc(P.left.find(r => /drawing/i.test(r[0]))?.[1] || '')}</span><b>Supplier: ${esc(P.maker_full)}</b></div></div>`;
  const facts = [['Bay', `Bay ${u}`], ['Make', 'Mehru'], ['Rated voltage', `${B.kv} kV (245 kV highest)`], ['CT ratio', '400-800 / 1A, 5 cores'], ...(ph ? [[`Serial no. · ${ph}-phase`, serial]] : ['R', 'Y', 'B'].map(p => [`Serial no. · ${p}-phase`, B.serials[p]])), ['Year of manufacture', B.year], ['Commissioned', '11 Jan 2022']];
  const key = `CT|${u}|${ph || '*'}`;
  return `<details class="sec inner np-sec ct-np" data-np-key="${esc(key)}" ${open ? 'open' : ''}><summary><span class="sec-t">${IC.tag} CT nameplate · Mehru 245 kV${ph ? ` · ${ph}-phase · Sr ${esc(serial)}` : ' · R / Y / B'}</span><span class="dim">recreated plate · site photographs · upload your own</span><span class="caret">▾</span></summary>
    <div class="sec-b"><div class="cb-facts">${facts.map(([k, v]) => `<div><span>${esc(k)}</span><b>${esc(String(v))}</b></div>`).join('')}</div>
    <div class="np-b"><div class="np-left">${plate}<p class="note">All three phases carry the same plate and differ only in serial number. ${esc(B.serialNote || '')}</p></div>
      <div class="np-right"><div class="np-ph-h">Photographs</div>
        <div class="np-thumbs">${(B.photos || []).map(p => `<button class="np-th" data-view="${esc(p.src)}" data-title="${esc(p.title)}"><img src="${esc(p.src)}" alt="${esc(p.title)}" loading="lazy"><span>${esc(p.title)}</span></button>`).join('')}</div>
        ${UPLOAD_UI(ph ? 'CT' : 'bay')}</div></div></div></details>`;
}
function ctDiagram() {   // primary bar P1-P2, five cores with S1/S2/S3 taps, tan δ test terminal C and earth E
  const cores = [0, 1, 2, 3, 4].map(i => { const x = 40 + i * 118;
    return `<rect x="${x}" y="58" width="56" height="14" fill="#5b636b"/><path d="M${x - 8} 82V65h8M${x + 28} 72v28M${x + 64} 82V65h-8"/>
      <text x="${x - 8}" y="98" text-anchor="middle">${i + 1}S1</text><text x="${x + 28}" y="114" text-anchor="middle">${i + 1}S2</text><text x="${x + 64}" y="98" text-anchor="middle">${i + 1}S3</text>`; }).join('');
  return `<svg class="np-vec ct-dia" viewBox="0 0 760 126" aria-label="CT connection diagram"><g fill="none" stroke="#1d232b" stroke-width="1.8">
    <path d="M30 10v14h20M650 24h20V8"/><rect x="50" y="18" width="600" height="12" fill="#5b636b"/><path d="M20 40h680M20 46h680"/>${cores}
    <rect x="640" y="56" width="50" height="14" fill="#5b636b"/><path d="M640 63h-12v22M690 63h12v22M694 85h16M697 89h10M700 93h4"/><circle cx="628" cy="88" r="3.5" fill="#1d232b"/></g>
    <g font-family="Inter,Arial" font-size="12" font-weight="700" fill="#1d232b" stroke="none"><text x="20" y="9">P1</text><text x="672" y="9">P2</text><text x="300" y="14" font-size="11">PRIMARY</text>
    <text x="622" y="106">C</text><text x="696" y="106">E</text><text x="756" y="122" font-size="10.5" text-anchor="end">Tan δ terminal &amp; link</text></g>
    <g font-family="Inter,Arial" font-size="12" font-weight="700" fill="#1d232b">${''}</g></svg>`.replace(/<text/g, '<text stroke="none" fill="#1d232b" font-family="Inter,Arial" font-size="12" font-weight="700"');
}
export const npReady = () => !!NP;
/** Right-hand upload block of every nameplate section. */
export const UPLOAD_UI = (what = 'equipment') => `<div class="np-ph-h">Uploaded for this ${what}</div><div class="np-thumbs" data-up-list></div>
  <label class="btn np-up">${IC.upload} Upload photo or PDF<input type="file" accept="image/*,application/pdf" multiple hidden data-up></label>
  <p class="note np-upn">Saved on this device at once; when you are signed in it also goes to the shared Drive folder, so every device shows it.</p>`;
const serialOf = (u, ph) => metaOf(`TF|${u}|${ph}`)?.serial || DB.site.units[u]?.serials?.[ph] || null;
const kindOf = (u) => u === 'BUS_REACTOR' ? 'reactor' : /^(ICT1|ICT2|SPARE_ICT)$/.test(u) ? 'ict' : null;

// ------------------------------------------------------------------ recreated plates
const kv = (rows, serial) => `<table class="np-kv">${rows.map(([k, v]) => { const val = v === '@SERIAL' ? (serial || '—') : v; const ver = /verify|illegible|cut on photo|hidden/.test(val);
  return `<tr><th>${esc(k)}</th><td class="${ver ? 'np-ver' : ''}${v === '@SERIAL' ? ' np-serial' : ''}">${esc(val)}</td></tr>`; }).join('')}</table>`;
const grid = (t) => `<table class="np-t"><thead><tr>${t.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${t.rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
function ictPlates(serial, serialsList) {
  const P = NP.ict, R = P.rating, half = Math.ceil(R.rows.length / 2);
  const rating = `<div class="np-plate"><div class="plate-screws"></div><div class="plate-maker">${esc(P.maker)}</div><div class="plate-title">${esc(R.title)}</div>
    ${serialsList ? `<div class="np-serials">${serialsList}</div>` : ''}
    <div class="np-cols">${kv(R.rows.slice(0, half), serial)}${kv(R.rows.slice(half), serial)}</div>
    <div class="np-sub">VECTOR GROUP (after 3-ϕ bank formation): <b>YNa0d11</b> · TOP VIEW: 1.1 · 2.1 · 3.1 · 3.2 · N · OLTC</div>
    ${vectorSvg()}
    <div class="np-sub">TABLE OF VOLTAGES</div>${grid(R.taps)}<div class="np-note">${esc(R.taps.note)}</div>
    ${R.cts.map(c => `<div class="np-sub">${esc(c.title)}</div>${grid(c)}`).join('')}
    <div class="np-sub">WTI CT TERMINALS</div>${kv(R.wti)}
    <div class="plate-foot"><span>DRG NO : ${esc(R.drg)}</span><b>${esc(P.maker_full)}</b></div></div>`;
  const O = P.overload;
  const over = `<div class="np-plate"><div class="plate-screws"></div><div class="plate-title">${esc(O.title)}</div><div class="np-sub c">${esc(O.sub)}</div>${grid(O)}</div>`;
  const V = P.valves;
  const valves = `<div class="np-plate"><div class="plate-screws"></div><div class="plate-maker">${esc(P.maker)}</div><div class="plate-title">${esc(V.title)}</div>
    <div class="np-sub">NOTES</div><ol class="np-notes">${V.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ol>
    ${grid({ head: ['S.No', 'Description', 'Qty'], rows: V.items })}<div class="plate-foot"><span>DRG NO : ${esc(V.drg)}</span><b>${esc(P.maker_full)}</b></div></div>`;
  return { rating, over, valves };
}
function reactorPlate() {
  const P = NP.reactor, half = Math.ceil(P.rows.length / 2);
  return `<div class="np-plate"><div class="plate-screws"></div><div class="plate-maker">${esc(P.maker)}</div><div class="plate-title">${esc(P.title)}</div>
    <div class="np-cols">${kv(P.rows.slice(0, half))}${kv(P.rows.slice(half))}</div>
    <div class="np-sub">${esc(P.cts.title)}</div>${grid(P.cts)}
    <div class="np-sub">NOTES</div><ol class="np-notes">${P.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ol>
    <div class="plate-foot"><b>${esc(P.maker_full)}</b></div></div>`;
}
function vectorSvg() {   // YNa0d11: auto star (HV/IV) with tertiary delta leading by 30° (11 o'clock)
  return `<svg class="np-vec" viewBox="0 0 300 130" aria-label="Vector group YNa0d11"><g fill="none" stroke="#1d232b" stroke-width="1.6">
    <path d="M70 70L70 20M70 70L27 95M70 70L113 95"/><circle cx="70" cy="70" r="2.5" fill="#1d232b"/><path d="M70 70v22M62 94h16M65 98h10M68 102h4"/>
    <path d="M190 18L240 104L140 104Z" transform="rotate(-30 190 75)"/></g>
    <g font-family="Inter,Arial" font-size="11" font-weight="700" fill="#1d232b"><text x="74" y="18">1U / 2U</text><text x="4" y="106">1W/2W</text><text x="104" y="106">1V/2V</text><text x="150" y="16">3U</text><text x="252" y="80">3V</text><text x="138" y="122">3W</text><text x="200" y="128" font-size="12">YNa0d11</text></g></svg>`;
}

// ------------------------------------------------------------------ uploads (IndexedDB, per unit)
const IDB = () => new Promise((res, rej) => { const r = indexedDB.open('ehv-nameplates', 1); r.onupgradeneeded = () => r.result.createObjectStore('img', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
async function store(mode, fn) { const db = await IDB(); return new Promise((res, rej) => { const tx = db.transaction('img', mode), st = tx.objectStore('img'); const q = fn(st); tx.oncomplete = () => res(q?.result); tx.onerror = () => rej(tx.error); }); }
const listUploads = async (key) => (await store('readonly', st => st.getAll()) || []).filter(x => x.key === key);
const addUpload = (key, file) => new Promise((res) => { const fr = new FileReader(); fr.onload = async () => { await store('readwrite', st => st.put({ id: `${key}|${Date.now()}`, key, name: file.name, data: fr.result, at: new Date().toISOString() })); res(); }; fr.readAsDataURL(file); });
const delUpload = (id) => store('readwrite', st => st.delete(id));

// ------------------------------------------------------------------ rich viewer (zoom · pan · rotate · fit)
export function openViewer(src, title) {
  const bg = document.createElement('div'); bg.className = 'np-viewer';
  bg.innerHTML = `<div class="npv-bar"><b>${esc(title || '')}</b><span class="sp"></span><button data-z="-">−</button><span class="npv-pct">100%</span><button data-z="+">+</button><button data-z="fit">Fit</button><button data-z="rot">⟳ Rotate</button><a class="npv-dl" href="${src}" download>Download</a><button data-z="x" aria-label="Close">✕</button></div>
    <div class="npv-stage"><img alt="${esc(title || '')}" src="${src}" draggable="false"></div>`;
  document.body.appendChild(bg);
  const img = bg.querySelector('img'), stage = bg.querySelector('.npv-stage'), pct = bg.querySelector('.npv-pct');
  let s = 1, x = 0, y = 0, rot = 0;
  const apply = () => { img.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px) scale(${s}) rotate(${rot}deg)`; pct.textContent = Math.round(s * 100) + '%'; };
  const fit = () => { const r = stage.getBoundingClientRect(), w = img.naturalWidth || 1, h = img.naturalHeight || 1, sw = rot % 180 ? h : w, sh = rot % 180 ? w : h; s = Math.min(r.width / sw, r.height / sh) * 0.96; x = 0; y = 0; apply(); };
  img.onload = fit; if (img.complete) fit();
  const zoom = (f, cx, cy) => { const r = stage.getBoundingClientRect(); cx = cx ?? r.left + r.width / 2; cy = cy ?? r.top + r.height / 2; const ox = cx - r.left - r.width / 2 - x, oy = cy - r.top - r.height / 2 - y; const ns = Math.min(12, Math.max(0.1, s * f)); x -= ox * (ns / s - 1); y -= oy * (ns / s - 1); s = ns; apply(); };
  stage.addEventListener('wheel', (e) => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX, e.clientY); }, { passive: false });
  let drag = null, pinch = null; const pts = new Map();
  stage.addEventListener('pointerdown', (e) => { stage.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); drag = { x: e.clientX - x, y: e.clientY - y }; if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), s }; } });
  stage.addEventListener('pointermove', (e) => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2 && pinch) { const [a, b] = [...pts.values()]; s = Math.min(12, Math.max(0.1, pinch.s * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d)); apply(); } else if (drag) { x = e.clientX - drag.x; y = e.clientY - drag.y; apply(); } });
  const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (!pts.size) drag = null; };
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
  stage.addEventListener('dblclick', (e) => zoom(2, e.clientX, e.clientY));
  bg.querySelector('.npv-bar').onclick = (e) => { const z = e.target.closest('[data-z]')?.dataset.z; if (!z) return;
    if (z === '+') zoom(1.3); if (z === '-') zoom(1 / 1.3); if (z === 'fit') fit(); if (z === 'rot') { rot = (rot + 90) % 360; fit(); } if (z === 'x') bg.remove(); };
  document.addEventListener('keydown', function k(e) { if (e.key === 'Escape') { bg.remove(); document.removeEventListener('keydown', k); } });
}

// ------------------------------------------------------------------ the collapsed section
/** Nameplate section for a transformer phase unit (u, ph), a whole ICT group (ph = null) or the reactor. */
export function nameplateSection(u, ph, { open = false } = {}) {
  const k = kindOf(u); if (!k || !NP) return '';
  const key = `${u}|${ph || '*'}`;
  let title, body, photos;
  if (k === 'reactor') { title = `Nameplate · ${unitName(u)} · Sr ${NP.reactor.rows.find(r => r[0] === 'Serial no.')?.[1] || ''}`; body = reactorPlate(); photos = NP.reactor.photos; }
  else {
    const serial = ph ? serialOf(u, ph) : null;
    const list = !ph && DB.site.units[u]?.serials ? ['R', 'Y', 'B'].map(p => `<span><b>${esc(u === 'ICT1' ? 'ICT1' : u === 'ICT2' ? 'ICT2' : u)} - ${p}ph</b> - ${esc(serialOf(u, p) || '—')}</span>`).join('') : '';
    const P = ictPlates(serial || (u === 'SPARE_ICT' ? 'not recorded in the sheet' : null), list);
    title = ph ? `Nameplate · ${unitName(u)}, ${ph}ph · Sr ${serial || '—'}` : `Nameplates · ${unitName(u)}${list ? ' · R / Y / B units' : ''}`;
    body = `<div class="np-tabs" role="tablist"><button class="on" data-np="rating">Rating & diagram plate</button><button data-np="over">Overloading plate</button><button data-np="valves">Valve schedule plate</button></div>
      <div data-npp="rating">${P.rating}</div><div data-npp="over" hidden>${P.over}</div><div data-npp="valves" hidden>${P.valves}</div>`;
    photos = NP.ict.photos;
  }
  return `<details class="sec inner np-sec" data-np-key="${esc(key)}" ${open ? 'open' : ''}><summary><span class="sec-t">${IC.tag} ${esc(title)}</span><span class="dim">recreated plate · site photographs · upload your own</span><span class="caret">▾</span></summary>
    <div class="sec-b np-b">
      <div class="np-left">${body}</div>
      <div class="np-right"><div class="np-ph-h">Photographs</div>
        <div class="np-thumbs">${photos.map(p => `<button class="np-th" data-view="${esc(p.src)}" data-title="${esc(p.title)}"><img src="${esc(p.src)}" alt="${esc(p.title)}" loading="lazy"><span>${esc(p.title)}</span></button>`).join('')}</div>
        ${UPLOAD_UI(ph ? 'unit' : 'equipment')}</div></div></details>`;
}
// ---- floating photo tool: the recreated plate stays in front; the site photographs of the open section float at the side of the window
let FLOAT = null, FSEC = null, FOBS = null;
function floatPanel() {
  if (FLOAT && document.body.contains(FLOAT)) return FLOAT;
  FLOAT = document.createElement('aside'); FLOAT.className = 'np-float'; FLOAT.hidden = true; FLOAT.setAttribute('aria-label', 'Original nameplate photographs');
  FLOAT.innerHTML = `<div class="npf-h"><button class="npf-tog" aria-expanded="true"><span class="npf-t">Original photo</span><span class="npf-n"></span></button><button class="npf-x" aria-label="Close">×</button></div><div class="npf-b"></div>`;
  document.body.appendChild(FLOAT);
  FLOAT.querySelector('.npf-x').onclick = () => { FLOAT.hidden = true; if (FSEC) FSEC.dataset.npfOff = '1'; npfSync(); };
  FLOAT.querySelector('.npf-tog').onclick = (e) => { const c = FLOAT.classList.toggle('min'); e.currentTarget.setAttribute('aria-expanded', String(!c)); npfSync(); };
  FLOAT.addEventListener('click', (e) => { const v = e.target.closest('[data-view]'); if (v) openViewer(v.dataset.view, v.dataset.title); });
  FOBS = new IntersectionObserver((en) => { for (const x of en) if (x.target === FSEC) { FLOAT.hidden = !x.isIntersecting || !!FSEC.dataset.npfOff; npfSync(); } }, { rootMargin: '-80px 0px -25% 0px' });
  window.addEventListener('hashchange', () => { FLOAT.hidden = true; FSEC = null; FOBS.disconnect(); npfSync(); });
  return FLOAT;
}
const npfSync = () => document.documentElement.classList.toggle('npf-on', !!FLOAT && !FLOAT.hidden && !FLOAT.classList.contains('min'));
function floatFor(sec) {
  const ph = [...sec.querySelectorAll('.np-thumbs:not([data-up-list]) .np-th[data-view]')]; if (!ph.length) return;
  const F = floatPanel(); FOBS.disconnect(); FSEC = sec; delete sec.dataset.npfOff;
  F.querySelector('.npf-n').textContent = ph.length > 1 ? `${ph.length}` : '';
  F.querySelector('.npf-b').innerHTML = ph.map(b => `<button class="npf-i" data-view="${esc(b.dataset.view)}" data-title="${esc(b.dataset.title || '')}"><img src="${esc(b.querySelector('img')?.getAttribute('src') || b.dataset.view)}" alt="${esc(b.dataset.title || '')}" loading="lazy"><span>${esc(b.querySelector('span')?.textContent || b.dataset.title || '')}</span></button>`).join('');
  F.classList.toggle('min', innerWidth <= 760); F.querySelector('.npf-tog').setAttribute('aria-expanded', String(innerWidth > 760));
  F.hidden = false; FOBS.observe(sec); npfSync();
}
export function wireNameplates(root) {
  $$('.np-sec[data-np-key]', root).forEach(sec => {
    const key = sec.dataset.npKey;
    if (sec.querySelector('.np-thumbs:not([data-up-list]) .np-th[data-view]')) { sec.classList.add('np-floated'); sec.addEventListener('toggle', () => { if (sec.open) floatFor(sec); else if (FSEC === sec && FLOAT) { FLOAT.hidden = true; FOBS.disconnect(); FSEC = null; npfSync(); } }); if (sec.open) floatFor(sec); }
    $$('[data-np]', sec).forEach(b => b.onclick = () => { $$('[data-np]', sec).forEach(x => x.classList.toggle('on', x === b)); $$('[data-npp]', sec).forEach(p => p.hidden = p.dataset.npp !== b.dataset.np); });
    const draw = async () => { const box = sec.querySelector('[data-up-list]'); if (!box) return;
      let L = await listUploads(key).catch(() => []); const R = filesOf(key), have = new Set(R.map(f => f.id)), lids = new Set(R.map(f => f.lid));
      for (const x of L) if (!x.drive && !lids.has(x.id)) { const id = await sendFile(key, x.name, x.data, x.id); if (id) { x.drive = id; await store('readwrite', st => st.put(x)); } }
      L = L.filter(x => !(x.drive && have.has(x.drive)) && !lids.has(x.id));
      const pdf = (m, n) => /pdf/i.test(m || '') || /\.pdf$/i.test(n || '');
      const tile = (src, view, name, sub, del, isPdf) => `<div class="np-th up"><button data-view="${esc(view)}" data-title="${esc(name)}" ${isPdf ? 'data-pdf="1"' : ''}>${isPdf ? `<span class="np-pdf">PDF</span>` : `<img src="${esc(src)}" alt="${esc(name)}" loading="lazy">`}<span>${esc(name)}<i class="s2">${esc(sub)}</i></span></button>${del}</div>`;
      const loc = L.map(x => tile(x.data, x.data, x.name, x.drive ? 'shared' : 'on this device · will be shared when signed in', `<button class="np-del" data-del="${esc(x.id)}" title="Remove">×</button>`, pdf(x.data.slice(5, 40), x.name)));
      const rem = R.map(f => tile(driveThumb(f.id), driveView(f.id), f.name, `shared · ${f.by || ''}`, `<button class="np-del" data-rdel="${esc(f.id)}" title="Remove">×</button>`, pdf(f.mime, f.name)));
      box.innerHTML = [...rem, ...loc].join('') || '<span class="dim">None yet.</span>'; };
    sec.addEventListener('toggle', () => { if (sec.open) draw(); });
    if (sec.open) draw();
    sec.addEventListener('click', async (e) => {
      const v = e.target.closest('[data-view]'); if (v) { if (v.dataset.pdf || /drive\.google\.com\/file/.test(v.dataset.view)) { const w = window.open(); if (w) { if (/^data:/.test(v.dataset.view)) w.document.write(`<iframe src="${v.dataset.view}" style="border:0;width:100%;height:100vh"></iframe>`); else w.location = v.dataset.view; } } else openViewer(v.dataset.view, v.dataset.title); return; }
      const rd = e.target.closest('[data-rdel]'); if (rd && confirm('Remove this file for everyone?')) { const r = await removeFile(rd.dataset.rdel); if (!r.ok) alert(r.error || 'Could not remove'); draw(); return; }
      const d = e.target.closest('[data-del]'); if (d && confirm('Remove this uploaded file?')) { await delUpload(d.dataset.del); draw(); }
    });
    const inp = sec.querySelector('[data-up]'); if (inp) inp.onchange = async () => { for (const f of inp.files) await addUpload(key, f); inp.value = ''; draw(); };
  });
}

// ------------------------------------------------------------------ equipment details card (removable fields)
const HIDE_KEY = 'ehv-np-hide-v1';
const hidden = () => { try { return JSON.parse(localStorage.getItem(HIDE_KEY)) || {}; } catch { return {}; } };
const setHidden = (h) => { try { localStorage.setItem(HIDE_KEY, JSON.stringify(h)); } catch { } };
export function detailsCard(u) {
  const k = kindOf(u); if (!k || !NP) return '';
  const rows = k === 'reactor' ? NP.reactor.rows : NP.ict.rating.rows, H = hidden()[k] || [];
  const serials = k === 'ict' && DB.site.units[u]?.serials ? ['R', 'Y', 'B'].map(p => [`Sr No · ${p}-phase unit`, serialOf(u, p)]) : [];
  const all = [...serials, ...rows.filter(r => r[1] !== '@SERIAL')].map(([a, b]) => [a, b]);
  const shown = all.filter(([a]) => !H.includes(a));
  return `<details class="sec inner eqd" data-eqd="${k}"><summary><span class="sec-t">${IC.clip} Equipment details · as per nameplate</span><span class="dim">${shown.length} of ${all.length} fields shown · ✕ removes a field (kept in this browser)</span>${H.length ? `<button class="btn sm" data-eqd-reset>Restore all ${H.length} removed</button>` : ''}<span class="caret">▾</span></summary>
    <div class="eqd-g">${shown.map(([a, b]) => `<div class="eqd-i"><span>${esc(a)}</span><b class="${/verify|illegible|cut on photo|hidden/.test(b) ? 'np-ver' : ''}">${esc(b)}</b><button class="eqd-x" data-eqd-x="${esc(a)}" title="Remove this field">✕</button></div>`).join('')}</div></details>`;
}
let EQD_OPEN = false;
export function wireDetails(root, rerender) {
  $$('[data-eqd]', root).forEach(card => {
    card.open = EQD_OPEN; card.addEventListener('toggle', () => { EQD_OPEN = card.open; });
    const k = card.dataset.eqd;
    $$('[data-eqd-x]', card).forEach(b => b.onclick = () => { const h = hidden(); h[k] = [...new Set([...(h[k] || []), b.dataset.eqdX])]; setHidden(h); rerender(); });
    const r = card.querySelector('[data-eqd-reset]'); if (r) r.onclick = (ev) => { ev.preventDefault(); ev.stopPropagation(); const h = hidden(); delete h[k]; setHidden(h); rerender(); };
  });
}
export { kindOf as nameplateKind };

/** Generic collapsed nameplate block for the library: any body, fixed photos, per-key uploads (same wiring as nameplateSection). */
export function plateBlock(key, title, sub, body, photos = [], { open = false } = {}) {
  return `<details class="sec inner np-sec" data-np-key="${esc(key)}" ${open ? 'open' : ''}><summary><span class="sec-t">${IC.tag} ${esc(title)}</span><span class="dim">${esc(sub || '')}</span><span class="caret">▾</span></summary>
    <div class="sec-b np-b">
      <div class="np-left">${body || '<div class="empty">No nameplate on record yet. Upload a photograph of the plate on the right.</div>'}</div>
      <div class="np-right"><div class="np-ph-h">Photographs</div>
        <div class="np-thumbs">${photos.length ? photos.map(p => `<button class="np-th" data-view="${esc(p.src)}" data-title="${esc(p.title)}"><img src="${esc(p.src)}" alt="${esc(p.title)}" loading="lazy"><span>${esc(p.title)}</span></button>`).join('') : '<span class="dim">none on record</span>'}</div>
        ${UPLOAD_UI()}</div></div></details>`;
}
export const npStore = { all: () => store('readonly', st => st.getAll()).then(r => r || []), list: listUploads, add: addUpload, del: delUpload, put: (rec) => store('readwrite', st => st.put(rec)) };
