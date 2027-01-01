// Nameplate library: every nameplate in one place — ICTs, reactor, bushings, circuit breakers, and upload slots for the rest.
import { DB, unitName, bayTitle } from './data.js?v=20270101.1638';
import { esc, $, $$ } from './ui.js?v=20270101.1638';
import { IC } from './icons.js?v=20270101.1638';
import { nameplateSection, cbNameplateSection, ctNameplateSection, isoNameplateSection, isoBays, ctBays, cbInfo, plateBlock, wireNameplates, openViewer, factoryUrl, npStore } from './nameplate.js?v=20270101.1638';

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
    const src = f.id ? `<a href="${factoryUrl(f)}" target="_blank" rel="noopener">${IC.doc} Factory report ${esc(f.date || '')}</a>` : b.photo ? `<button class="btn sm" data-view="${esc(b.photo)}" data-title="${esc(`${UN[b.u]} ${b.pos} bushing · Sr ${b.sr}`)}">${IC.image} Nameplate photo</button>` : `<span class="dim">${esc(b.note || '—')}</span>`;
    return `<tr><td class="l">${esc(UN[b.u])}</td><td>${b.ph === '-' ? '—' : esc(b.ph)}</td><td class="l">${esc(b.pos)}</td><td class="l"><b>${esc(b.sr)}</b></td><td class="l">${esc(String(b.make || '').replace(' & Industrial Solutions', ''))}<br><small>${v(b.type)}</small></td><td>${v(b.kv)}</td><td>${v(b.amp)}</td><td class="l">${v(b.li)}<br><small>${v(b.pf)}</small></td><td>${n(f.C, 2)}</td><td>${n(f.tand, 3)}</td><td>${n(f.C2, 1)}</td><td>${n(f.tand2, 3)}</td><td class="l">${src}</td></tr>`; }).join('')}</tbody></table></div>`;
}

const PENDING_UNUSED = [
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
  mount.innerHTML = headFn('Equipment', 'Nameplate library', 'Every nameplate on record for the substation in one place: transformers, reactor, bushings and circuit breakers. Each block can be opened to see the recreated plate and the site photographs, and a photo can be uploaded to any block, including equipment whose plate is not on record yet.', '<a class="btn" href="docs/Karjat_Bushing_Details.xlsx" download>Bushing details (Excel)</a><button class="btn" onclick="window.print()">Print / PDF</button>')
  + `<section class="card pad lib-kpi"><div class="pc-kpi">
      <div><b>4</b><span>transformer / reactor plates</span><small>ICT 1, ICT 2, spare ICT and bus reactor</small></div>
      <div><b>${B.length}</b><span>bushings</span><small>${B.filter(b => b.factory).length} with factory C1 / tan δ</small></div>
      <div><b>${bays.length}</b><span>circuit-breaker plates</span><small>400 kV and 220 kV bays</small></div>
      <div><b data-reg-total>—</b><span>photo slots</span><small>every bay, phase and accessory</small></div></div></section>
  <section class="card pad lib-sec"><h2>Transformers and reactor</h2>
    ${groups.map(([u]) => nameplateSection(u, null)).join('')}</section>
  <section class="card pad lib-sec"><h2>Bushings</h2>
    <p class="pc-lead">${B.length} condenser bushings. ICT bushing data is from the CG Power factory routine-test reports (ICT 2 R-phase serials are from the pre-commissioning notebook, as their reports are missing). Bus reactor bushings are from their nameplate photographs; only the ABB neutral bushing plate gives C1 and tan δ.</p>
    ${groups.map(([u, t]) => `<details class="sec inner lib-g" ${u === 'BUS_REACTOR' ? 'open' : ''}><summary><span class="sec-t">${esc(t)} · ${nb(u).length} bushings</span><span class="caret">▾</span></summary><div class="sec-b">${bushingTable(nb(u))}</div></details>`).join('')}
    ${plateBlock('lib|bushing-photos', 'Bushing nameplate photographs', `${withPhoto.length} on record · upload more`, '<p class="pc-lead">Photographs of bushing nameplates. Click a photograph to zoom, rotate or download it. ICT bushing plates can be added here as they are photographed.</p>', withPhoto)}</section>
  <section class="card pad lib-sec"><h2>Circuit breakers</h2>
    ${bays.map(u => cbNameplateSection(u)).join('')}</section>
  <section class="card pad lib-sec"><h2>Current transformers</h2>
    <p class="pc-lead">CT nameplates photographed so far. All three phases of a bay carry the same plate and differ only in serial number. Other bays can be added from the photo register below.</p>
    ${ctBays().map(u => ctNameplateSection(u)).join('')}</section>
  <section class="card pad lib-sec"><h2>Isolators · 220 kV</h2>
    <p class="pc-lead">Tritech HDB isolators, bay by bay. Serial numbers from SAP; ratings from the bay 209 plates photographed on site.</p>
    ${isoBays().map(b => `<h3 class="iso-bh">${b === '200' ? 'Spare ICT' : `Bay ${b}`}</h3>${isoNameplateSection(b === '200' ? 'SPARE_ICT' : b)}`).join('')}</section>
  <section class="card pad lib-sec" id="np-reg"><h2>Nameplate photo register · every equipment</h2>
    <p class="pc-lead">One slot for each piece of equipment, phase by phase. Click a slot to add nameplate photographs and note the serial number and key ratings. A green slot already has a photo. Photos stay in this browser until the database is connected; use <b>Export backup</b> regularly and send the file, or import it on another computer.</p>
    <div class="reg-bar"><div class="reg-kpi" data-reg-kpi>Counting…</div><span class="sp"></span>
      <select data-reg-f aria-label="Show"><option value="all">All equipment</option><option value="todo">Slots without a photo</option><option value="done">Slots with a photo</option></select>
      <button class="btn" data-reg-exp>${IC.download} Export backup</button><label class="btn">${IC.upload} Import backup<input type="file" accept=".json,application/json" hidden data-reg-imp></label></div>
    ${regHTML()}</section>`;
  wireNameplates(mount); wireRegister(mount);
  mount.addEventListener('click', (e) => { const b = e.target.closest('.lib-t [data-view]'); if (b) openViewer(b.dataset.view, b.dataset.title); });
}

// ------------------------------------------------------------------ nameplate photo register (all equipment)
const LINE400 = ['404', '407', '410', '413'], LINE220 = ['205', '206', '209', '210', '211', '212'];
const RYB = ['R', 'Y', 'B'];
function registerGroups() {
  const P = DB.site.population || {}, has = (t, b) => (P[t] || []).some(([x]) => x === b);
  const bays = DB.site.bays || {};
  const tf = [];
  for (const [u, nm] of [['ICT1', 'ICT 1'], ['ICT2', 'ICT 2']]) for (const ph of RYB) tf.push({ id: `${u}_${ph}`, title: `${nm} · ${ph}-phase unit`, rows: [
    ['main', 'Rating & diagram plate', ['Plate']], ['oltc', 'OLTC & drive mechanism', ['OLTC', 'Drive']], ['bush', 'Bushings', ['HV', 'IV', 'LV-3.1', 'LV-3.2', 'Neutral']], ['acc', 'Accessories', ['Buchholz', 'PRV', 'OTI', 'WTI', 'MOG', 'Cooler / MB']], ['ct', 'Bushing CTs plate', ['Plate']]] });
  tf.push({ id: 'SPARE_ICT', title: 'Spare ICT · 167 MVA single-phase', rows: [['main', 'Rating & diagram plate', ['Plate']], ['oltc', 'OLTC & drive mechanism', ['OLTC', 'Drive']], ['bush', 'Bushings', ['HV', 'IV', 'LV-3.1', 'LV-3.2', 'Neutral']], ['acc', 'Accessories', ['Buchholz', 'PRV', 'OTI', 'WTI', 'MOG', 'Cooler / MB']]] });
  tf.push({ id: 'BUS_REACTOR', title: 'Bus Reactor · 125 MVAr', rows: [['main', 'Rating plate', ['Plate']], ['bush', 'Bushings', ['R', 'Y', 'B', 'Neutral']], ['ngr', 'Neutral equipment (NGR / neutral CT / LA)', ['NGR', 'Neutral CT', 'Neutral LA']], ['acc', 'Accessories', ['Buchholz', 'PRV', 'OTI', 'WTI', 'MOG', 'Cooler / MB']]] });
  const bayGroup = (kv) => Object.keys(bays).filter(b => b[0] === String(kv)[0] && b.length === 3 && !/future/i.test(bays[b])).sort().map(b => {
    const rows = [];
    if (has('cb_crm', b) || has('cb_timing', b) || has('sf6', b)) rows.push(['cb', 'Circuit breaker', /pole/i.test(cbInfo(b)?.operation || '') ? [...RYB.map(p => `Pole ${p}`), 'Mechanism'] : ['Breaker', 'Mechanism']]);
    if (has('ct', b)) rows.push(['ct', 'Current transformers', RYB]);
    if (LINE400.includes(b) || LINE220.includes(b)) rows.push(['cvt', 'Line CVTs', RYB]);
    if (has('la', b)) rows.push(['la', 'Lightning arresters', RYB]);
    if (has('la', b)) rows.push(['lcm', 'Surge counters / LCM', RYB]);
    if (LINE400.includes(b)) rows.push(['wt', 'Wave traps', ['R', 'B']]);
    rows.push(['iso', 'Isolators & earth switches', ['Bus-1 isolator', 'Bus-2 isolator', 'Line / equipment isolator', 'Earth switch']]);
    return { id: `BAY${b}`, title: `Bay ${b} - ${tc(bays[b])}`, rows };
  });
  const station = [
    { id: 'BUS400', title: '400 kV buses', rows: [['cvt1', 'Bus-I CVTs', RYB], ['cvt2', 'Bus-II CVTs', RYB]] },
    { id: 'BUS220', title: '220 kV buses', rows: [['pt1', 'Bus-I PTs / CVTs', RYB], ['pt2', 'Bus-II PTs / CVTs', RYB]] },
    { id: 'DC', title: 'DC system', rows: [['b220', '220 V battery banks', ['Set 1', 'Set 2']], ['c220', '220 V chargers', ['Charger 1', 'Charger 2']], ['b48', '48 V battery banks', ['Set 1', 'Set 2']], ['c48', '48 V chargers', ['Charger 1', 'Charger 2']]] },
    { id: 'AUX', title: 'Auxiliary supply', rows: [['lt', 'Station / LT transformers', ['LT-1', 'LT-2']], ['dg', 'DG set', ['Engine', 'Alternator']], ['acdb', 'ACDB / DCDB', ['ACDB', 'DCDB']]] },
    { id: 'OTH', title: 'Other equipment', rows: [['ff', 'Fire-fighting pumps & motors', ['Main', 'Jockey', 'Diesel']], ['scada', 'SCADA / RTU / communication', ['Panel']], ['misc', 'Anything else', ['1', '2', '3', '4']]] }];
  return [['Transformers & reactor', tf], ['400 kV bays', bayGroup(400)], ['220 kV bays', bayGroup(220)], ['Station services', station]];
}
const KEEP = /^(ICT|MVA|MVAR|HV|IV|LV|TBC|CB|CT|PT|DG)$/;
const tc = (t) => t.replace(/\s+/g, ' ').replace(/[A-Za-z]+/g, w => KEEP.test(w.toUpperCase()) ? (w.toUpperCase() === 'MVAR' ? 'MVAr' : w.toUpperCase()) : /^kv$/i.test(w) ? 'kV' : w[0].toUpperCase() + w.slice(1).toLowerCase()).replace(/\( /g, '(').replace(/ \)/g, ')');
const slotKey = (id, r, sub) => `np|${id}|${r}|${sub}`;
const NOTE_KEY = 'ehv-np-notes-v1';
const notes = () => { try { return JSON.parse(localStorage.getItem(NOTE_KEY)) || {}; } catch { return {}; } };
const setNote = (k, t) => { try { const n = notes(); if (t) n[k] = t; else delete n[k]; localStorage.setItem(NOTE_KEY, JSON.stringify(n)); } catch { } };
function regHTML() {
  return registerGroups().map(([g, items]) => `<h3 class="mt reg-g">${esc(g)}</h3>` + items.map(it => `<details class="sec inner reg-it" data-reg-id="${esc(it.id)}"><summary><span class="sec-t">${esc(it.title)}</span><span class="dim" data-reg-c></span><span class="caret">▾</span></summary><div class="sec-b">
    <table class="t reg-t"><tbody>${it.rows.map(([r, lab, subs]) => `<tr><th class="l">${esc(lab)}</th><td class="l"><div class="reg-slots">${subs.map(sub => `<button class="reg-s" data-slot="${esc(slotKey(it.id, r, sub))}" data-title="${esc(`${it.title} · ${lab} · ${sub}`)}"><b>${esc(sub)}</b><small>add photo</small></button>`).join('')}</div></td></tr>`).join('')}</tbody></table></div></details>`).join('')).join('');
}
async function paintRegister(root) {
  const all = await npStore.all().catch(() => []), N = notes();
  const cnt = {}; all.forEach(x => { if (x.key?.startsWith('np|')) cnt[x.key] = (cnt[x.key] || 0) + 1; });
  const f = $('[data-reg-f]', root)?.value || 'all';
  let slots = 0, done = 0;
  $$('.reg-s', root).forEach(b => { const c = cnt[b.dataset.slot] || 0, n = N[b.dataset.slot]; slots++; if (c) done++;
    b.classList.toggle('has', !!c); b.querySelector('small').textContent = c ? `${c} photo${c > 1 ? 's' : ''}${n ? ' · noted' : ''}` : n ? 'noted · no photo' : 'add photo';
    b.hidden = f === 'todo' ? !!c : f === 'done' ? !c : false; });
  $$('.reg-it', root).forEach(d => { const bs = $$('.reg-s', d), h = bs.filter(b => b.classList.contains('has')).length; d.querySelector('[data-reg-c]').textContent = `${h} of ${bs.length} slots with a photo`; d.hidden = bs.every(b => b.hidden); });
  const photos = Object.values(cnt).reduce((a, b) => a + b, 0);
  const tot = document.querySelector('[data-reg-total]'); if (tot) tot.textContent = slots;
  $('[data-reg-kpi]', root).innerHTML = `<b>${done}</b> of <b>${slots}</b> slots have a photo · <b>${photos}</b> photos uploaded`;
}
function slotDialog(root, key, title) {
  const bg = document.createElement('div'); bg.className = 'reg-modal';
  bg.innerHTML = `<div class="reg-card" role="dialog" aria-label="${esc(title)}"><div class="reg-h"><b>${esc(title)}</b><button class="btn sm" data-x aria-label="Close">✕ Close</button></div>
    <div class="np-thumbs" data-list></div>
    <div class="reg-row"><label class="btn np-up">${IC.upload} Upload photo<input type="file" accept="image/*" multiple hidden data-up></label><label class="btn np-up">${IC.camera} Take photo<input type="file" accept="image/*" capture="environment" hidden data-up></label></div>
    <label class="reg-nl">Nameplate details (serial no., make, type, ratings)<textarea rows="4" data-note placeholder="e.g. Make BHEL · Sr 12345 · 420 kV · 2000 A · 2020"></textarea></label>
    <p class="note">Saved in this browser. Use Export backup to keep a copy.</p></div>`;
  document.body.appendChild(bg);
  const list = bg.querySelector('[data-list]'), ta = bg.querySelector('[data-note]'); ta.value = notes()[key] || '';
  const draw = async () => { const L = await npStore.list(key).catch(() => []);
    list.innerHTML = L.length ? L.map(x => `<div class="np-th up"><button data-view="${x.data}" data-title="${esc(x.name)}"><img src="${x.data}" alt="${esc(x.name)}"><span>${esc(x.name)}</span></button><button class="np-del" data-del="${esc(x.id)}" title="Remove">✕</button></div>`).join('') : '<span class="dim">No photo yet.</span>'; };
  draw();
  const close = () => { setNote(key, ta.value.trim()); bg.remove(); paintRegister(root); };
  bg.addEventListener('click', async (e) => {
    if (e.target === bg || e.target.closest('[data-x]')) return close();
    const v = e.target.closest('[data-view]'); if (v) return openViewer(v.dataset.view, v.dataset.title);
    const d = e.target.closest('[data-del]'); if (d && confirm('Remove this photo?')) { await npStore.del(d.dataset.del); draw(); }
  });
  ta.addEventListener('change', () => setNote(key, ta.value.trim()));
  $$('[data-up]', bg).forEach(inp => inp.onchange = async () => { for (const f of inp.files) await npStore.add(key, f); inp.value = ''; draw(); });
  document.addEventListener('keydown', function k(e) { if (e.key === 'Escape') { document.removeEventListener('keydown', k); if (document.body.contains(bg)) close(); } });
}
function wireRegister(root) {
  const reg = $('#np-reg', root); if (!reg) return;
  paintRegister(reg);
  reg.addEventListener('click', (e) => { const s = e.target.closest('.reg-s'); if (s) slotDialog(reg, s.dataset.slot, s.dataset.title); });
  $('[data-reg-f]', reg).onchange = () => paintRegister(reg);
  $('[data-reg-exp]', reg).onclick = async () => {
    const all = await npStore.all().catch(() => []);
    const blob = new Blob([JSON.stringify({ kind: 'ehv-nameplates', site: 'karjat', at: new Date().toISOString(), notes: notes(), photos: all })], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `Karjat_nameplate_photos_${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  $('[data-reg-imp]', reg).onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { const J = JSON.parse(await f.text()); if (J.kind !== 'ehv-nameplates') throw new Error('not a nameplate backup');
      for (const p of J.photos || []) await npStore.put(p);
      const n = notes(); Object.entries(J.notes || {}).forEach(([k, v]) => { if (!n[k]) n[k] = v; }); try { localStorage.setItem(NOTE_KEY, JSON.stringify(n)); } catch { }
      alert(`Imported ${(J.photos || []).length} photos.`); paintRegister(reg);
    } catch (err) { alert('Could not import: ' + err.message); }
    e.target.value = '';
  };
}
