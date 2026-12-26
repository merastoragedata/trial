// SAP PM equipment master (from the SAP "Dynamic List Display" export) — Equipment ID and key
// master data shown in a collapsed section on every phase-equipment page.
import { esc } from './ui.js?v=20261226.1013';
import { cbInfo, ctSerial } from './nameplate.js?v=20261226.1013';
import { DB } from './data.js?v=20261226.1013';

let SAP = null;
export async function loadSap() {
  if (!SAP) SAP = await fetch(`data/sap_equipment.json?v=${Date.now() >> 16}`).then(r => r.json()).catch(() => ({ items: [] }));
  return SAP;
}
export const sapItems = () => SAP?.items || [];

const TYPE = { XMER_CT: 'Current transformer', LA_ZNO: 'Lightning arrester (ZnO)', BREAKER: 'Circuit breaker', XMER_ICT1P: 'ICT single-phase unit', REACTR_BUS: 'Bus reactor',
  XMER_CVT: 'Capacitive voltage transformer', XMER_PT: 'Potential transformer', WAVETRAP: 'Wave trap', COUP_CAP: 'Coupling capacitor', ISOLATOR: 'Isolator / earth switch',
  PROT_RELY: 'Protection relay', PANELS: 'Panel', PLCC_PNL: 'PLCC / FOTE panel', MEAS_INST: 'Energy meter', FIRE_SYST: 'Fire protection', BUSBAR: 'Bus bar', XMER_STN: 'Station transformer' };
const TF_TESTS = ['bushing', 'winding', 'dga'];
const v = (x) => x && x !== 'NA' && x !== 'NOT AVAILABLE (NA)' ? esc(x) : '<span class="dim">—</span>';
const dt = (s) => s && s !== '31.12.9999' ? s.replace(/\./g, '-') : (s ? 'open' : '');

// SAP record(s) for the element(s) of a test page: t = test key, u = bay / unit, ph = R/Y/B or '-' / null
export function sapFor(t, u, ph) {
  const I = sapItems(); if (!I.length) return [];
  const p = ph && /^[RYB]$/.test(ph) ? ph : '';
  if (TF_TESTS.includes(t) || /^(ICT1|ICT2|SPARE_ICT|BUS_REACTOR)$/.test(u)) return I.filter(x => x.unit === u && (!p || !x.ph || x.ph === p));
  if (t === 'cb_crm' || t === 'cb_timing' || t === 'sf6') return I.filter(x => x.type === 'BREAKER' && x.bay === u);
  const type = t === 'ct' ? 'XMER_CT' : t === 'la' ? 'LA_ZNO' : null; if (!type) return [];
  return I.filter(x => x.type === type && x.bay === u && !/^33/.test(x.kv) && !/NEUTRAL/.test(x.desc) && (p ? x.ph === p : ph === '-' ? !x.ph : true));
}

// nameplate / portal serial to compare against SAP
function portalSerial(t, u, x) {
  if (x.type === 'BREAKER') return cbInfo(u)?.serial || '';
  if (x.type === 'XMER_CT' && x.ph) return ctSerial(u, x.ph);
  if (x.type === 'XMER_ICT1P' && x.ph) return (DB.site.units[u]?.serials?.[x.ph] || '').replace(/\s+/g, '');
  return '';
}
const norm = (s) => String(s || '').replace(/[\s/-]+0*/g, '').toUpperCase();

function record(t, u, x) {
  const ps = portalSerial(t, u, x), diff = ps && norm(ps) !== norm(x.sr);
  const F = [['Equipment ID', `<b class="sap-id">${esc(x.id)}</b>`], ['Description', v(x.desc)], ['Object type', `${v(x.type)} <span class="dim">${esc(TYPE[x.type] || '')}</span>`],
    ['Voltage rating', v(x.kv)], ['Start-up date', v(dt(x.start))], ['Manufacturer', v(x.make)],
    ['Manufacturer serial no.', diff ? `<b>${esc(ps)}</b> <span class="dim">as per nameplate</span> <span class="tag chg">SAP shows ${esc(x.sr)} · to be corrected in SAP</span>` : v(x.sr)], ['Model no.', v(x.model)],
    ['Construction year / month', x.cy ? `${esc(x.cy)}${x.cm ? ' / ' + esc(x.cm) : ''}` : v('')], ['Functional location', v(x.fl)], ['Functional location description', v(x.fld)],
    ['Location', v(x.loc)], ['Plant · planning plant', `${v(x.plant)}`], ['Planner group', v(x.pg)], ['Main work centre', v(x.wc)], ['Cost centre', v(x.cc)],
    ['System / user status', `${v(x.sys)} · ${v(x.usr)}`], ['Valid', `${esc(dt(x.from))} to ${esc(dt(x.to))}`]];
  return `<div class="sap-rec"><h4>${x.ph ? `<span class="dot-ph ph-${x.ph}"></span>` : ''}${esc(x.desc)}</h4><dl class="sap-kv">${F.map(([k, h]) => `<dt>${k}</dt><dd>${h}</dd>`).join('')}</dl></div>`;
}

// other SAP equipment of the same bay (same phase first) — for the inner fold
function bayList(bay, ph, skip) {
  const L = sapItems().filter(x => x.bay === bay && !skip.has(x.id)).sort((a, b) => ((ph && a.ph === ph) ? 0 : 1) - ((ph && b.ph === ph) ? 0 : 1) || a.id - b.id);
  if (!L.length) return '';
  return `<details class="sec inner sap-bay"><summary><span class="sec-t">Other SAP equipment in this bay</span><span class="dim">${L.length} items${ph ? ` · ${ph}-phase first` : ''} · CVT, isolators, relays, panels, meters</span><span class="caret">▾</span></summary>
    <div class="sec-b"><div class="tbl-wrap"><table class="t sap-t"><thead><tr><th>Equipment ID</th><th class="l">Description</th><th class="l">Object type</th><th class="l">Manufacturer</th><th class="l">Serial no.</th><th class="l">Model</th><th>Start-up</th></tr></thead>
    <tbody>${L.map(x => `<tr><td><b>${esc(x.id)}</b></td><td class="l">${esc(x.desc)}</td><td class="l">${esc(TYPE[x.type] || x.type)}</td><td class="l">${v(x.make)}</td><td class="l">${x.type === 'BREAKER' && cbInfo(x.bay)?.serial ? esc(cbInfo(x.bay).serial) : v(x.sr)}</td><td class="l">${v(x.model)}</td><td>${esc(dt(x.start))}</td></tr>`).join('')}</tbody></table></div></div></details>`;
}

// collapsed section: one full record per element on the page, then other equipment in the bay
export function sapSection(t, u, ph) {
  const R = sapFor(t, u, ph); if (!R.length) return '';
  const bay = R[0].bay || (DB.site.units[u]?.bay ?? '');
  const ids = R.length === 1 ? `Equipment ID ${R[0].id}` : `Equipment IDs ${R.map(x => x.id).join(' · ')}`;
  return `<details class="sec mt sap-sec"><summary><span class="sec-t">SAP equipment details · ${esc(ids)}</span><span class="dim">manufacturer, serial, model, functional location, work centre</span><span class="caret">▾</span></summary>
    <div class="sec-b"><div class="sap-recs">${R.map(x => record(t, u, x)).join('')}</div>${bay ? bayList(bay, ph && /^[RYB]$/.test(ph) ? ph : '', new Set(R.map(x => x.id))) : ''}
    <p class="note mt">Source: ${esc(SAP?.source || 'SAP PM equipment list')}.</p></div></details>`;
}
// small chip with the Equipment ID (used on section headings)
export function sapChip(t, u, ph) { const R = sapFor(t, u, ph); return R.length === 1 ? `<span class="tag sap-chip" title="SAP equipment ID">SAP ${esc(R[0].id)}</span>` : ''; }
