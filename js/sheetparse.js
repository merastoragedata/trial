// Reads the Google Sheet "Diagnostic Test Data Karjat" (tab -> 2-D values, as the data service sends
// them) into portal records. It is the same reading as tools/extract_workbook.py, so a record read
// live from the sheet has the same shape and the same `src` ("tab!row") as the one in data/karjat.json.
// Works in the browser and in node (no DOM use).

export const BLOCK_TABS = {
  ct: { hdr: 3, f: { C: 13, tand: 14, U: 15, I: 16, phi: 17, P: 18, F: 19, temp: 20, corr: 21 } },
  cb_crm: { hdr: 2, f: { R: 12, I: 13, mV: 14 }, rem: 15 },
  cb_timing: { hdr: 2, f: { open1: 12, co1: 13, close: 14, open2: 15, co2: 16 }, rem: 17 },
  la: { hdr: 3, f: { Ith: 13, Icorr: 14, Itotal: 15, IRt: 16, IRm: 17, IRb: 18, IRtot: 19 }, rem: 20, season: 12 },
};
export const TAB_OF = {     // test -> result tab names (400 kV first)
  ct: ['400 kV CT Tan D Results', '220 kV CT Tan D Results'],
  cb_crm: ['400 kV CB-CRM Results', '220 kV CB-CRM Results'],
  cb_timing: ['400 kV CB-Timing Results', '220 kV CB-Timing Results'],
  la: ['400 kV LA LCM Results', '220 kV LA LCM Results'],
  bushing: ['DB BUSHING TAND'], winding: ['DB WINDING TAND'],
};
export const DGA_COLS = ['H2', 'CH4', 'CO', 'CO2', 'C2H4', 'C2H6', 'C2H2', 'O2', 'N2', 'TDCG', 'TGC', 'BDV', 'H2O', 'acidity', 'DDF', 'resistivity'];
const SPARE_BAYS = new Set(['400', '200']);

const num = (x) => { if (x === null || x === undefined || x === '' || typeof x === 'boolean') return null; const n = typeof x === 'number' ? x : Number(String(x).trim()); return Number.isFinite(n) ? n : null; };
const txt = (x) => (x === null || x === undefined || x === '') ? '' : String(x).replace(/\s+/g, ' ').trim();
const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
export function iso(x) {
  if (x === null || x === undefined || x === '') return null;
  if (typeof x === 'number') {                       // a sheet date serial (days since 1899-12-30)
    if (x < 20000 || x > 80000) return null;
    const d = new Date(Date.UTC(1899, 11, 30) + Math.round(x) * 864e5); return d.toISOString().slice(0, 10);
  }
  const s = String(x).trim(); let m;
  if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) return `${m[1]}-${m[2]}-${m[3]}`;
  if ((m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})/))) return `${m[3]}-${String(+m[2]).padStart(2, '0')}-${String(+m[1]).padStart(2, '0')}`;
  if ((m = s.match(/^(\d{1,2})[ -]([A-Za-z]{3})[a-z]*[ -](\d{4})/)) && MON[m[2].toLowerCase()]) return `${m[3]}-${String(MON[m[2].toLowerCase()]).padStart(2, '0')}-${String(+m[1]).padStart(2, '0')}`;
  return null;
}
export function sessionOf(d) { if (!d) return ''; const y = +d.slice(0, 4), m = +d.slice(5, 7), s = m >= 4 ? y : y - 1; return `${s}-${String(s + 1).slice(2)}`; }
function unitOf(s) {
  s = s.toUpperCase();
  for (const [p, u] of [[/SPARE/, 'SPARE_ICT'], [/REACTOR/, 'BUS_REACTOR'], [/ICT\s*-?\s*1/, 'ICT1'], [/ICT\s*-?\s*2/, 'ICT2']]) if (p.test(s)) return u;
  return s;
}
const phaseOf = (s) => { const m = s.toUpperCase().match(/\b([RYB])\s*-?\s*PH/); return m ? m[1] : ''; };
const cell = (r, c) => (r && c < r.length ? r[c] : '');

/** Text typed in a number cell ("Rain! couldn't be tested", "NO VALUE") becomes the remark. */
function textInNumbers(vals, issues, src) {
  for (const [k, x] of Object.entries(vals)) if (typeof x === 'string' && x.trim() && num(x) === null) { issues.push({ src, field: k, text: txt(x) }); return txt(x); }
  return '';
}

/** Parse every result tab in `grids` ({tab: rows}). Returns {records, population, issues, tabs}. */
export function parseSheet(grids) {
  const out = [], issues = [], POP = {}, tabs = new Set();
  const pop = (t, u, ph) => (POP[t] ||= new Set()).add(`${u}|${ph}`);

  for (const t of ['bushing', 'winding']) {
    const name = TAB_OF[t][0], rows = grids[name]; if (!rows) continue; tabs.add(name);
    rows.forEach((r, i0) => {
      const i = i0 + 1; if (i < 4) return;
      const dcol = t === 'bushing' ? 4 : 5, d = iso(cell(r, dcol)); if (!cell(r, 0) || !d) return;
      const src = `${name}!${i}`, rem = textInNumbers({ C: cell(r, 6), tand: cell(r, 7) }, issues, src);
      const v = { C: num(cell(r, 6)), tand: num(cell(r, 7)), U: num(cell(r, 8)), I: num(cell(r, 9)), phi: num(cell(r, 10)), P: num(cell(r, 11)), F: num(cell(r, 12)), temp: num(cell(r, 13)) };
      const c20 = num(cell(r, 14)); v.tand20 = c20 ? Math.round(c20 * 100 * 1e4) / 1e4 : null;
      if (t === 'bushing') {
        const nm = txt(cell(r, 0)).toUpperCase(), unit = unitOf(nm);
        let pos = nm.includes('-') && unit !== 'BUS_REACTOR' ? nm.split('-').slice(1).join('-').trim() : '';
        if (unit === 'SPARE_ICT') pos = nm.replace('SPARE ICT', '').replace(/^[-\s]+|[-\s]+$/g, '');
        out.push({ t, unit, pos, ph: txt(cell(r, 2)) || '-', date: d, ses: txt(cell(r, 3)) || sessionOf(d), v, mk: txt(cell(r, 1)), rem, src });
      } else {
        const nm = txt(cell(r, 0)), m3 = txt(cell(r, 3));
        const mode = m3.split('-')[0].replace(/\s+/g, '');
        const acting = (m3.includes('-') ? m3.split('-').slice(1).join('-').trim() : m3).replace(/\s+/g, '').replace(/[[\]]/g, '');
        out.push({ t, unit: unitOf(nm), pos: txt(cell(r, 2)) || 'HV-E', ph: phaseOf(nm) || '-', mode, acting, date: d, ses: txt(cell(r, 4)) || sessionOf(d), v, rem, src });
      }
    });
  }

  for (const t of ['ct', 'cb_crm', 'cb_timing', 'la']) for (const name of TAB_OF[t]) {
    const rows = grids[name]; if (!rows) continue; tabs.add(name);
    const cfg = BLOCK_TABS[t]; let bay = null, ph = null, last = null;
    rows.forEach((r, i0) => {
      const i = i0 + 1; if (i <= cfg.hdr) return;
      if (num(cell(r, 0)) !== null) bay = Math.trunc(num(cell(r, 0)));
      if (['R', 'Y', 'B'].includes(txt(cell(r, 5)))) { ph = txt(cell(r, 5)); last = null; if (bay !== null) pop(t, String(bay), ph); }
      const d = iso(cell(r, 7));
      let rem = cfg.rem !== undefined ? txt(cell(r, cfg.rem)) : '';
      if (['hello', 'test'].includes(rem.toLowerCase())) rem = '';
      if (!d) { if (rem && last) last.rem = (last.rem ? last.rem + '; ' : '') + rem; return; }
      const raw = {}; for (const [k, c] of Object.entries(cfg.f)) raw[k] = cell(r, c);
      const v = {}; for (const k in raw) v[k] = num(raw[k]);
      const src = `${name}!${i}`, bad = textInNumbers(raw, issues, src);
      if (Object.values(v).every(x => x === null) && !bad && cfg.season === undefined) rem = rem || 'No reading recorded in the sheet';
      const rec = { t, unit: String(bay), pos: '', ph: ph || '-', date: d, ses: txt(cell(r, 6)) || sessionOf(d), v, rem: [bad, rem].filter(Boolean).join('; '), src };
      if (cfg.season !== undefined) rec.season = txt(cell(r, cfg.season));
      out.push(rec); last = rec;
    });
  }

  if (grids.w) {                                     // old 220 kV LA readings kept in the hidden tab 'w'
    tabs.add('w'); let bay = null, ph = null;
    grids.w.forEach((r, i0) => {
      const i = i0 + 1; if (i < 3) return;
      const m = txt(cell(r, 0)).match(/BAY\s*-\s*(\d+)/); if (m) bay = m[1];
      if (['R', 'Y', 'B'].includes(txt(cell(r, 1)))) { ph = txt(cell(r, 1)); if (bay) pop('la', bay, ph); }
      const d = iso(cell(r, 2)); if (!d || !bay) return;
      const raw = { Ith: cell(r, 4), Icorr: cell(r, 5), Itotal: cell(r, 6) }, v = {}; for (const k in raw) v[k] = num(raw[k]);
      const src = `w!${i}`, bad = textInNumbers(raw, issues, src);
      if (Object.values(v).every(x => x === null) && !bad && !cell(r, 7) && !cell(r, 3)) return;
      out.push({ t: 'la', unit: bay, pos: '', ph: ph || '-', date: d, ses: sessionOf(d), season: txt(cell(r, 3)), v, rem: [bad, txt(cell(r, 7))].filter(Boolean).join('; '), src });
    });
  }

  for (const name of Object.keys(grids)) {
    const nm = name.trim(); if (!nm.startsWith('DGA ') || nm === 'DGA-ICT1') continue;
    tabs.add(name);
    const s = nm.slice(4).replace(/\s+/g, ' ').toUpperCase(), unit = unitOf(s);
    const loc = s.includes('OLTC') ? 'OLTC' : s.includes('BOTTOM') ? 'Bottom' : 'Top', ph = phaseOf(s) || '-';
    grids[name].forEach((r, i0) => {
      const i = i0 + 1; if (i < 9) return;
      const d = iso(cell(r, 2)); if (!d) return;
      const v = {}; DGA_COLS.forEach((k, j) => { v[k] = num(cell(r, 4 + j)); });
      if (DGA_COLS.slice(0, 7).every(k => v[k] === null)) return;
      out.push({ t: 'dga', unit, pos: loc, ph, date: d, ses: txt(cell(r, 1)) || sessionOf(d), v, rem: txt(cell(r, 20)), src: `${name}!${i}` });
    });
  }

  // the same clean-up as the extractor
  const kept = [];
  for (const r of out) {
    const v = r.v, why = r.date < '2000-01-01' ? 'date before 2000' : (v.tand != null && v.tand < 0) ? 'negative tan delta' : (v.temp != null && !(v.temp >= 0 && v.temp <= 80)) ? `temperature ${v.temp} C` : null;
    if (why) issues.push({ src: r.src, field: 'row', text: `Rejected (${why}) - looks like a spreadsheet drag-fill artefact`, rejected: true }); else kept.push(r);
  }
  for (const r of kept) {
    if (SPARE_BAYS.has(r.unit) && ['ct', 'cb_crm', 'cb_timing', 'la'].includes(r.t)) r.ph = '-';
    if (r.t === 'dga') {
      const g = ['H2', 'CH4', 'C2H2', 'C2H4', 'C2H6', 'CO'], v = r.v;
      if (g.every(x => v[x] != null)) { const s = Math.round(g.reduce((a, x) => a + v[x], 0) * 10) / 10; v.TDCG_sheet = v.TDCG; v.TDCG = s; }
    }
    if (r.ses && r.ses !== sessionOf(r.date)) r.ses = sessionOf(r.date);
    if (r.t === 'ct' && r.v.corr != null) { r.v.tand20 = Math.round(r.v.corr * 100 * 1e4) / 1e4; }
    delete r.v.corr;
    for (const k of Object.keys(r.v)) if (r.v[k] === null || r.v[k] === undefined) delete r.v[k];
  }
  const population = {};
  for (const [t, set] of Object.entries(POP)) population[t] = [...set].map(k => k.split('|')).map(([u, ph]) => [u, SPARE_BAYS.has(u) ? '-' : ph]);
  return { records: kept, population, issues, tabs: [...tabs] };
}

/** Correction factors from the 'Correction Factor' tab: [[temp, K], ...]. */
export function parseK(rows) { return (rows || []).slice(1).map(r => [num(r[0]), num(r[1])]).filter(([a, b]) => a !== null && b !== null); }
