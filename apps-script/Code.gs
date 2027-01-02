/**
 * 400 kV R.S. Karjat – Diagnostic test portal: data service.
 * Bound to the "Diagnostic Test Data Karjat" spreadsheet. Deploy as a Web App
 * (Execute as: Me, Who has access: Anyone). The portal on GitHub Pages talks only to this service.
 *
 * What it does
 *  - read:  sends the result tabs (values only) to the portal; a light per-tab stamp lets the portal
 *           fetch only the tabs that changed, so a result typed in the sheet shows on the portal within seconds.
 *  - add:   writes a new test result into the right block of the right tab, exactly as a person would:
 *           session, date, readings, remark, and the sheet's own formulas for the calculated columns
 *           (corrected tan δ, Δ tan δ, Δ C, CRM millivolts, DGA TDCG). The block's Next Due Date formula
 *           is re-written to cover the block, so the due date follows the latest test.
 *  - update: autosave from the portal re-writes the row it saved before (entry.at = {tab, row}), never a new row.
 *  - meta:  equipment details typed on the portal (make, type, serial no., year …) in the tab Portal_Equipment.
 *  - upload: nameplate photos / PDFs saved in the Drive folder "Karjat diagnostic portal · nameplates",
 *           listed in the tab Portal_Files, viewable by anyone with the link.
 *  - sign-in with the DMS user ID and password (Supabase project msetcl-prod), the same accounts as the
 *           energy-audit portal. DMS admin -> Admin, user -> Operator, viewer -> Viewer (view only).
 *
 * Script properties (Project Settings > Script properties):
 *   TOKEN_SECRET  any long random text (signs session tokens)
 *   SHEET_ID      the sheet's ID, needed only when this script is not opened from the sheet
 *   ADMIN_NAME / ADMIN_PIN  optional fallback admin when DMS sign-in is unreachable
 *
 * After pasting this file: run `setup` once from the editor (it authorises and installs the triggers),
 * then Deploy > New deployment > Web app. See apps-script/DEPLOY.md.
 */
var SERVICE_VERSION = '2026-12-26a';
var META_TAB = 'Portal_Equipment', FILE_TAB = 'Portal_Files';
var TOKEN_HOURS = 12, REMEMBER_DAYS = 30;
var SUPA_URL = 'https://vjakvbaxkspozyplpnan.supabase.co';
var SUPA_KEY = 'sb_publishable_qVSvP7DYEKpgP_YcfKvszQ_42Q_r5jE';   // publishable key (public by design)
var EPM_ROLE = { admin: 'Admin', user: 'Operator', viewer: 'Viewer' };
var LOG_TAB = 'Portal_Log';

var BLOCK = {   // bay-block result tabs: 1-based columns
  ct:        { tabs: { 400: '400 kV CT Tan D Results', 220: '220 kV CT Tan D Results' }, hdr: 3,
               f: { C: 14, tand: 15, U: 16, I: 17, phi: 18, P: 19, F: 20, temp: 21 }, mode: 13, iv: { 400: '364*2', 220: '364*1' } },
  cb_crm:    { tabs: { 400: '400 kV CB-CRM Results', 220: '220 kV CB-CRM Results' }, hdr: 2,
               f: { R: 13, I: 14 }, rem: 16, iv: { 400: '365*2', 220: '365*2' } },
  cb_timing: { tabs: { 400: '400 kV CB-Timing Results', 220: '220 kV CB-Timing Results' }, hdr: 2,
               f: { open1: 13, co1: 14, close: 15, open2: 16, co2: 17 }, rem: 18, iv: { 400: '364*2', 220: '364*2' } },
  la:        { tabs: { 400: '400 kV LA LCM Results', 220: '220 kV LA LCM Results' }, hdr: 3,
               f: { Ith: 14, Icorr: 15, Itotal: 16, IRt: 17, IRm: 18, IRb: 19, IRtot: 20 }, rem: 21, season: 13, iv: { 400: '364/2', 220: '364/2' } }
};
var DB_TAB = { bushing: 'DB BUSHING TAND', winding: 'DB WINDING TAND' };
var DGA_COLS = ['H2', 'CH4', 'CO', 'CO2', 'C2H4', 'C2H6', 'C2H2', 'O2', 'N2', 'TDCG', 'TGC', 'BDV', 'H2O', 'acidity', 'DDF', 'resistivity'];
var KCOL = "'Correction Factor'";

/* ------------------------------------------------------------------ setup */
/** Run once from the editor: authorises, installs the triggers, and prints what it found. */
function setup() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (['onSheetEdit', 'onSheetChange', 'fingerprint'].indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t); });
  var s = ss_();
  ScriptApp.newTrigger('onSheetEdit').forSpreadsheet(s).onEdit().create();
  ScriptApp.newTrigger('onSheetChange').forSpreadsheet(s).onChange().create();
  ScriptApp.newTrigger('fingerprint').timeBased().everyMinutes(5).create();
  if (!prop_('TOKEN_SECRET')) PropertiesService.getScriptProperties().setProperty('TOKEN_SECRET', Utilities.getUuid() + Utilities.getUuid());
  fingerprint();
  Logger.log('Spreadsheet: ' + s.getName() + ' · result tabs: ' + resultTabs_().length + ' · triggers installed. Now Deploy > New deployment > Web app.');
}

/* ------------------------------------------------------------------ web entry points */
function doGet(e) {
  var p = (e && e.parameter) || {};
  try {
    if (p.action === 'stamp') return json_({ ok: true, version: SERVICE_VERSION, stamps: stamps_() });
    if (p.action === 'grids') return json_(grids_(p.since ? JSON.parse(p.since) : {}));
    return json_({ ok: true, service: 'karjat-diagnostics', version: SERVICE_VERSION, time: new Date().toISOString() });
  } catch (err) { return json_({ ok: false, error: String(err && err.message || err) }); }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var req = JSON.parse(e.postData.contents || '{}'), a = req.action;
    if (a === 'login') return json_(login_(req.name, req.pin, req.remember === true));
    if (a === 'dms') return json_(dmsLogin_(req.session));
    if (a === 'grids') return json_(grids_(req.since || {}));
    if (a === 'stamp') return json_({ ok: true, version: SERVICE_VERSION, stamps: stamps_() });
    var user = verify_(req.token);
    if (!user) return json_({ ok: false, error: 'Session expired. Please sign in again.', auth: true });
    if (a === 'whoami') return json_({ ok: true, user: user });
    if (user.role === 'Viewer') return json_({ ok: false, error: 'View-only user: results cannot be added.' });
    if (a === 'add') {
      lock.waitLock(30000);
      var list = req.entries || (req.entry ? [req.entry] : []), saved = [], failed = [];
      list.forEach(function (en, i) { try { saved.push(add_(user, en)); } catch (x) { failed.push({ i: i, error: String(x && x.message || x) }); } });
      SpreadsheetApp.flush();
      var res = { ok: failed.length === 0, saved: saved, failed: failed, error: failed.length ? failed.map(function (f) { return f.error; }).join(' · ') : '' };
      res.grids = grids_(req.since || {}).tabs;
      res.stamps = stamps_();
      return json_(res);
    }
    if (a === 'meta') { lock.waitLock(30000); var mr = meta_(user, req); SpreadsheetApp.flush(); mr.grids = grids_(req.since || {}).tabs; mr.stamps = stamps_(); return json_(mr); }
    if (a === 'upload') { lock.waitLock(30000); var ur = upload_(user, req); SpreadsheetApp.flush(); ur.grids = grids_(req.since || {}).tabs; ur.stamps = stamps_(); return json_(ur); }
    if (a === 'unfile') { lock.waitLock(30000); var dr = unfile_(user, req); SpreadsheetApp.flush(); dr.grids = grids_(req.since || {}).tabs; dr.stamps = stamps_(); return json_(dr); }
    if (a === 'log') return json_(readLog_(300));
    return json_({ ok: false, error: 'Unknown action' });
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) });
  } finally { try { lock.releaseLock(); } catch (x) {} }
}

/* ------------------------------------------------------------------ helpers */
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
var SS_;
function ss_() {
  if (SS_) return SS_;
  var id = prop_('SHEET_ID'); SS_ = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  if (!SS_) throw new Error('Spreadsheet not found. Open this script from the sheet (Extensions > Apps Script) or set SHEET_ID.');
  return SS_;
}
function prop_(k) { return PropertiesService.getScriptProperties().getProperty(k); }
function tz_() { return ss_().getSpreadsheetTimeZone(); }
function iso_(d) { return Utilities.formatDate(d, tz_(), 'yyyy-MM-dd'); }
function parseIso_(s) { var p = String(s).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
function sessionOf_(d) { var y = +d.slice(0, 4), m = +d.slice(5, 7), s = m >= 4 ? y : y - 1; return s + '-' + String(s + 1).slice(2); }
function hash_(s) { return Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, s, Utilities.Charset.UTF_8).map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('').slice(0, 16); }
function colA1_(c) { var s = ''; while (c > 0) { var m = (c - 1) % 26; s = String.fromCharCode(65 + m) + s; c = Math.floor((c - 1) / 26); } return s; }
function n_(x) { return x === '' || x === null || x === undefined || isNaN(+x) ? null : +x; }

/** Every tab the portal reads. */
function resultTabs_() {
  var names = ['DB BUSHING TAND', 'DB WINDING TAND', 'w', 'Correction Factor', META_TAB, FILE_TAB];
  Object.keys(BLOCK).forEach(function (t) { names.push(BLOCK[t].tabs[400], BLOCK[t].tabs[220]); });
  ss_().getSheets().forEach(function (sh) { var n = sh.getName(), m = n.trim(); if (m.indexOf('DGA ') === 0 && m !== 'DGA-ICT1') names.push(n); });
  return names.filter(function (n) { return !!ss_().getSheetByName(n); });
}

/* ------------------------------------------------------------------ reading */
function values_(sh) {
  var lr = sh.getLastRow(), lc = Math.min(sh.getLastColumn(), 26);
  if (lr < 1 || lc < 1) return [];
  var v = sh.getRange(1, 1, lr, lc).getValues(), z = tz_();
  for (var i = 0; i < v.length; i++) {
    for (var j = 0; j < v[i].length; j++) if (v[i][j] instanceof Date) v[i][j] = Utilities.formatDate(v[i][j], z, 'yyyy-MM-dd');
    while (v[i].length && v[i][v[i].length - 1] === '') v[i].pop();
  }
  while (v.length && !v[v.length - 1].length) v.pop();
  return v;
}
function stamps_() { var s = prop_('STAMPS'); return s ? JSON.parse(s) : {}; }
function setStamps_(o) { PropertiesService.getScriptProperties().setProperty('STAMPS', JSON.stringify(o)); }
function bump_(name, vals) {
  var st = stamps_(); st[name] = hash_(JSON.stringify(vals || values_(ss_().getSheetByName(name)))); setStamps_(st);
  CacheService.getScriptCache().remove('g:' + name);
}
/** Tabs whose stamp differs from the portal's copy (`since` = {tab: stamp}). */
function grids_(since) {
  var st = stamps_(), out = {}, c = CacheService.getScriptCache(), changed = false;
  resultTabs_().forEach(function (name) {
    if (st[name] && since[name] === st[name]) return;
    var cached = st[name] ? c.get('g:' + name + ':' + st[name]) : null, vals;
    if (cached) vals = JSON.parse(cached);
    else {
      vals = values_(ss_().getSheetByName(name));
      var h = hash_(JSON.stringify(vals));
      if (st[name] !== h) { st[name] = h; changed = true; }
      try { var js = JSON.stringify(vals); if (js.length < 95000) c.put('g:' + name + ':' + h, js, 21600); } catch (x) {}
    }
    if (since[name] !== st[name]) out[name] = vals;
  });
  if (changed) setStamps_(st);
  return { ok: true, version: SERVICE_VERSION, stamps: st, tabs: out };
}
/** Time trigger (every 5 min): catches changes no edit trigger reports (API writes, imports, pasted tabs). */
function fingerprint() {
  var st = stamps_(), changed = false;
  resultTabs_().forEach(function (name) { var h = hash_(JSON.stringify(values_(ss_().getSheetByName(name)))); if (st[name] !== h) { st[name] = h; changed = true; } });
  if (changed) setStamps_(st);
}
/** Installable edit trigger: a value typed in the sheet updates that tab's stamp at once. */
function onSheetEdit(e) {
  try { var n = e.range.getSheet().getName(); if (resultTabs_().indexOf(n) >= 0) bump_(n); } catch (err) { console.error(err); }
}
function onSheetChange(e) { try { if (e && /INSERT|REMOVE|OTHER|EDIT/.test(e.changeType)) fingerprint(); } catch (err) { console.error(err); } }

/* ------------------------------------------------------------------ writing */
function kvOf_(unit) { return String(unit).charAt(0) === '2' ? 220 : 400; }
function log_(user, action, where, detail) {
  var sh = ss_().getSheetByName(LOG_TAB);
  if (!sh) { sh = ss_().insertSheet(LOG_TAB); sh.appendRow(['Time', 'User', 'Action', 'Where', 'Details']); sh.setFrozenRows(1); sh.hideSheet(); }
  sh.appendRow([new Date(), user.name + ' (' + user.role + ')', action, where, detail]);
}
function readLog_(n) {
  var sh = ss_().getSheetByName(LOG_TAB); if (!sh || sh.getLastRow() < 2) return { ok: true, rows: [] };
  var lr = sh.getLastRow(), k = Math.min(n, lr - 1), v = sh.getRange(lr - k + 1, 1, k, 5).getValues().reverse();
  return { ok: true, rows: v.map(function (r) { return { time: r[0] instanceof Date ? r[0].toISOString() : r[0], user: r[1], action: r[2], where: r[3], details: r[4] }; }) };
}
function checkEntry_(e) {
  if (!e.test) throw new Error('Choose the test.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date || '')) throw new Error('Enter the date of test.');
  var d = parseIso_(e.date); if (d > new Date(Date.now() + 864e5)) throw new Error('The date of test is in the future.');
  if (d.getFullYear() < 2015) throw new Error('The date of test is before 2015.');
  var v = e.v || {}, any = false; for (var k in v) if (n_(v[k]) !== null) any = true;
  if (!any && !e.rem) throw new Error('Enter at least one reading, or a remark.');
}
function add_(user, e) {
  checkEntry_(e);
  var r;
  if (e.at && e.at.tab && e.at.row) { r = update_(e); bump_(r.tab); log_(user, 'update ' + e.test, r.tab + '!' + r.row, JSON.stringify({ unit: e.unit, ph: e.ph, pos: e.pos || '', date: e.date, v: e.v, rem: e.rem || '' })); return { ok: true, tab: r.tab, row: r.row, src: r.tab + '!' + r.row, due: r.due || '', updated: true }; }
  if (BLOCK[e.test]) r = addBlock_(e);
  else if (DB_TAB[e.test]) r = addDb_(e);
  else if (e.test === 'dga') r = addDga_(e);
  else throw new Error('Unknown test ' + e.test);
  bump_(r.tab);
  log_(user, 'add ' + e.test, r.tab + '!' + r.row, JSON.stringify({ unit: e.unit, ph: e.ph, pos: e.pos || '', date: e.date, v: e.v, rem: e.rem || '' }));
  return { ok: true, tab: r.tab, row: r.row, src: r.tab + '!' + r.row, due: r.due || '' };
}

/** CT / CB CRM / CB timing / LA: find the bay's phase block and its next free row. */
function addBlock_(e) {
  var cfg = BLOCK[e.test], kv = kvOf_(e.unit), name = cfg.tabs[kv], sh = ss_().getSheetByName(name);
  if (!sh) throw new Error('Tab "' + name + '" not found.');
  var lr = sh.getLastRow(), v = sh.getRange(1, 1, lr, Math.max(sh.getLastColumn(), 22)).getValues();
  var spare = (e.unit === '400' || e.unit === '200'), start = -1, bay = null;
  for (var i = cfg.hdr; i < lr; i++) {
    if (n_(v[i][0]) !== null) bay = String(Math.trunc(+v[i][0]));
    var ph = String(v[i][5]).trim();
    if (['R', 'Y', 'B'].indexOf(ph) >= 0 && bay === String(e.unit) && (spare || ph === e.ph)) { start = i; break; }
  }
  if (start < 0) throw new Error('Bay ' + e.unit + (spare ? '' : ' ' + e.ph + '-phase') + ' not found in "' + name + '".');
  var end = start + 1;
  while (end < lr && n_(v[end][0]) === null && ['R', 'Y', 'B'].indexOf(String(v[end][5]).trim()) < 0) end++;
  // block rows: start .. end-1 (0-based). Last row holding a reading or date decides where the next goes.
  var lastUsed = -1, fcols = Object.keys(cfg.f).map(function (k) { return cfg.f[k] - 1; });
  for (var j = start; j < end; j++) {
    var has = fcols.some(function (c) { return v[j][c] !== '' && v[j][c] !== null; });
    if (has || (e.test !== 'la' && v[j][7] !== '')) lastUsed = j;
  }
  var row0 = lastUsed + 1 > start ? lastUsed + 1 : start;
  if (row0 >= end) {                                   // block full: add a row at its end, carrying the formulas down
    sh.insertRowsAfter(end, 1);
    var w = sh.getLastColumn();
    sh.getRange(end, 1, 1, w).copyTo(sh.getRange(end + 1, 1, 1, w), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
    sh.getRange(end, 22, 1, Math.max(1, w - 21)).copyTo(sh.getRange(end + 1, 22, 1, Math.max(1, w - 21)), SpreadsheetApp.CopyPasteType.PASTE_FORMULA, false);
    row0 = end; end = end + 1;
  }
  var R = row0 + 1, S = start + 1, E = end;              // 1-based rows
  sh.getRange(R, 7).setValue(sessionOf_(e.date));
  sh.getRange(R, 8).setValue(parseIso_(e.date));
  for (var k in cfg.f) { var x = e.v ? e.v[k] : null; sh.getRange(R, cfg.f[k]).setValue(n_(x) === null ? '' : +x); }
  if (cfg.mode) sh.getRange(R, cfg.mode).setValue(e.mode || 'UST');
  if (cfg.season) sh.getRange(R, cfg.season).setValue(e.season || seasonOf_(e.date));
  if (cfg.rem && e.rem) sh.getRange(R, cfg.rem).setValue(e.rem);
  if (e.test === 'ct') {
    sh.getRange(R, 22).setFormula('=iferror((O' + R + '/(index(' + KCOL + '!B:B,match(U' + R + ',' + KCOL + '!A:A,0),0)))/100,"")');
    if (R > S) {
      sh.getRange(R, 24).setFormula('=if(V' + R + ',V' + R + '-V' + (R - 1) + ',"")');
      sh.getRange(R, 25).setFormula('=if(N' + R + ',((N' + R + '-N' + (R - 1) + ')/N' + (R - 1) + '),"")');
    }
  }
  if (e.test === 'cb_crm') sh.getRange(R, 15).setFormula('=IF(AND(M' + R + '<>"",N' + R + '<>""),M' + R + '*N' + R + '/1000,"")');
  // Next Due Date on the block's first row covers the whole block (keeps the sheet's interval)
  var old = sh.getRange(S, 9).getFormula(), m = old.match(/\+\s*\(([^)]*)\)\s*,?/), iv = m ? m[1] : cfg.iv[kv];
  sh.getRange(S, 9).setFormula('=IF(H' + S + ',MAX(H' + S + ':H' + E + ')+(' + iv + '),"")');
  SpreadsheetApp.flush();
  var due = sh.getRange(S, 9).getValue();
  return { tab: name, row: R, due: due instanceof Date ? iso_(due) : '' };
}
function seasonOf_(d) { var m = +d.slice(5, 7); return (m >= 3 && m <= 6) ? 'Pre Monsoon' : 'Post Monsoon'; }

/** Bushing / winding: append to the flat DB tab, copying the element's own descriptive cells. */
function addDb_(e) {
  var name = DB_TAB[e.test], sh = ss_().getSheetByName(name), lr = sh.getLastRow();
  var v = sh.getRange(1, 1, lr, 15).getValues(), dcol = e.test === 'bushing' ? 4 : 5, tmpl = -1;
  for (var i = lr - 1; i >= 3; i--) { if (matchDb_(e, v[i])) { tmpl = i; break; } }
  if (tmpl < 0) throw new Error('No earlier ' + e.test + ' row for this element in "' + name + '"; add the first one in the sheet.');
  var R = lr + 1;
  sh.getRange(lr, 1, 1, sh.getLastColumn()).copyTo(sh.getRange(R, 1, 1, sh.getLastColumn()), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
  var t = v[tmpl], row;
  if (e.test === 'bushing') row = [t[0], null, t[2], sessionOf_(e.date), parseIso_(e.date), e.mode || t[5] || 'UST'];
  else row = [t[0], null, t[2], t[3], sessionOf_(e.date), parseIso_(e.date)];
  sh.getRange(R, 1).setValue(row[0]);
  sh.getRange(tmpl + 1, 2).copyTo(sh.getRange(R, 2));          // equipment details formula / text, as the element's row has it
  sh.getRange(R, 3, 1, 4).setValues([row.slice(2, 6)]);
  var f = ['C', 'tand', 'U', 'I', 'phi', 'P', 'F', 'temp'];
  sh.getRange(R, 7, 1, 8).setValues([f.map(function (k) { var x = e.v ? e.v[k] : null; return n_(x) === null ? '' : +x; })]);
  sh.getRange(R, 15).setFormula('=iferror((H' + R + '/(index(' + KCOL + '!B:B,match(N' + R + ',' + KCOL + '!A:A,0),0)))/100,"")');
  var p = tmpl + 1;   // previous test of the same element
  sh.getRange(R, 16).setFormula('=IF(AND(O' + R + '<>"",O' + p + '<>""),O' + R + '-O' + p + ',"")');
  sh.getRange(R, 17).setFormula('=IF(AND(G' + R + '<>"",G' + p + '<>""),(G' + R + '-G' + p + ')/G' + p + ',"")');
  return { tab: name, row: R };
}
function unitOf_(s) {
  s = String(s).toUpperCase();
  if (/SPARE/.test(s)) return 'SPARE_ICT'; if (/REACTOR/.test(s)) return 'BUS_REACTOR';
  if (/ICT\s*-?\s*1/.test(s)) return 'ICT1'; if (/ICT\s*-?\s*2/.test(s)) return 'ICT2'; return s;
}
function matchDb_(e, r) {
  if (!r[0]) return false;
  var nm = String(r[0]).replace(/\s+/g, ' ').trim().toUpperCase(), unit = unitOf_(nm);
  if (unit !== e.unit) return false;
  if (e.test === 'bushing') {
    var pos = nm.indexOf('-') >= 0 && unit !== 'BUS_REACTOR' ? nm.split('-').slice(1).join('-').trim() : '';
    if (unit === 'SPARE_ICT') pos = nm.replace('SPARE ICT', '').replace(/^[-\s]+|[-\s]+$/g, '');
    return pos === String(e.pos || '').toUpperCase() && String(r[2]).trim() === (e.ph || '-');
  }
  var m = String(nm).match(/\b([RYB])\s*-?\s*PH/), ph = m ? m[1] : '-';
  var m3 = String(r[3]).replace(/\s+/g, ' ').trim(), acting = (m3.indexOf('-') >= 0 ? m3.split('-').slice(1).join('-').trim() : m3).replace(/\s+/g, '').replace(/[\[\]]/g, '');
  return ph === e.ph && acting === e.acting;
}

/** DGA: the tank's own tab; post-filtration tab when one exists. */
function addDga_(e) {
  var want = { unit: e.unit, ph: e.ph || '-', loc: e.pos === 'OLTC' ? 'OLTC' : e.pos === 'Bottom' ? 'Bottom' : 'Top' }, cands = [];
  ss_().getSheets().forEach(function (sh) {
    var n = sh.getName(), m = n.trim(); if (m.indexOf('DGA ') !== 0 || m === 'DGA-ICT1') return;
    var s = m.slice(4).replace(/\s+/g, ' ').toUpperCase(), ph = (s.match(/\b([RYB])\s*-?\s*PH/) || [])[1] || '-';
    var loc = s.indexOf('OLTC') >= 0 ? 'OLTC' : s.indexOf('BOTTOM') >= 0 ? 'Bottom' : 'Top';
    if (unitOf_(s) === want.unit && ph === want.ph && loc === want.loc) cands.push(sh);
  });
  if (!cands.length) throw new Error('No DGA tab for ' + e.unit + ' ' + (e.ph || '') + ' ' + want.loc + '.');
  var sh = cands.filter(function (x) { return /post-filtration/i.test(x.getName()); })[0] || cands[0], name = sh.getName();
  var lr = sh.getLastRow(), v = sh.getRange(1, 1, Math.max(lr, 9), 21).getValues();
  var first = -1, last = -1;
  for (var i = 8; i < v.length; i++) if (v[i][2] !== '' && v[i][2] !== null) { if (first < 0) first = i; last = i; }
  if (first < 0) { first = 8; for (var j = 8; j < v.length; j++) if (String(v[j][1]).toUpperCase().indexOf('NAME') >= 0 || String(v[j][0]).toUpperCase().indexOf('NAME') >= 0) first = j + 1; }
  var R = (last < 0 ? first : last + 1) + 1;
  if (R > 2) sh.getRange(R - 1, 1, 1, 21).copyTo(sh.getRange(R, 1, 1, 21), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
  sh.getRange(R, 2, 1, 2).setValues([[sessionOf_(e.date), parseIso_(e.date)]]);
  var vals = DGA_COLS.map(function (k) { var x = e.v ? e.v[k] : null; return n_(x) === null ? '' : +x; });
  sh.getRange(R, 5, 1, vals.length).setValues([vals]);
  if (n_(e.v && e.v.TDCG) === null) sh.getRange(R, 14).setFormula('=IF(COUNT(E' + R + ',F' + R + ',G' + R + ',I' + R + ',J' + R + ',K' + R + ')=6,E' + R + '+F' + R + '+G' + R + '+I' + R + '+J' + R + '+K' + R + ',"")');
  if (e.rem) sh.getRange(R, 21).setValue(e.rem);
  var S = first + 1, old = sh.getRange(S, 4).getFormula(), m = old.match(/\+\s*\(([^)]*)\)/), iv = m ? m[1] : '364/2';
  var E = Math.max(R + 5, +((old.match(/:C(\d+)/) || [])[1] || 0));
  sh.getRange(S, 4).setFormula('=MAX(C' + S + ':C' + E + ')+(' + iv + ')');
  SpreadsheetApp.flush();
  var due = sh.getRange(S, 4).getValue();
  return { tab: name, row: R, due: due instanceof Date ? iso_(due) : '' };
}

/* ------------------------------------------------------------------ autosave: re-write a row this service wrote */
function update_(e) {
  var name = String(e.at.tab), R = +e.at.row, sh = ss_().getSheetByName(name);
  if (!sh || resultTabs_().indexOf(name) < 0 || name === META_TAB || name === FILE_TAB) throw new Error('Row to update not found.');
  if (!(R > 1 && R <= sh.getLastRow())) throw new Error('Row to update not found.');
  var f, k, x;
  if (BLOCK[e.test]) {
    var cfg = BLOCK[e.test];
    if (sh.getName() !== cfg.tabs[kvOf_(e.unit)] || sh.getRange(R, 8).getValue() === '') throw new Error('The saved row has moved; save again as new.');
    sh.getRange(R, 7).setValue(sessionOf_(e.date)); sh.getRange(R, 8).setValue(parseIso_(e.date));
    for (k in cfg.f) { x = e.v ? e.v[k] : null; sh.getRange(R, cfg.f[k]).setValue(n_(x) === null ? '' : +x); }
    if (cfg.mode) sh.getRange(R, cfg.mode).setValue(e.mode || 'UST');
    if (cfg.season) sh.getRange(R, cfg.season).setValue(e.season || seasonOf_(e.date));
    if (cfg.rem) sh.getRange(R, cfg.rem).setValue(e.rem || '');
  } else if (DB_TAB[e.test]) {
    if (sh.getName() !== DB_TAB[e.test]) throw new Error('The saved row has moved; save again as new.');
    var dc = e.test === 'bushing' ? 4 : 5;
    sh.getRange(R, dc, 1, 2).setValues([[sessionOf_(e.date), parseIso_(e.date)]]);
    if (e.test === 'bushing') sh.getRange(R, 6).setValue(e.mode || 'UST');
    f = ['C', 'tand', 'U', 'I', 'phi', 'P', 'F', 'temp'];
    sh.getRange(R, 7, 1, 8).setValues([f.map(function (q) { var y = e.v ? e.v[q] : null; return n_(y) === null ? '' : +y; })]);
  } else if (e.test === 'dga') {
    if (String(sh.getName()).trim().indexOf('DGA ') !== 0 || sh.getRange(R, 3).getValue() === '') throw new Error('The saved row has moved; save again as new.');
    sh.getRange(R, 2, 1, 2).setValues([[sessionOf_(e.date), parseIso_(e.date)]]);
    var vals = DGA_COLS.map(function (q) { var y = e.v ? e.v[q] : null; return n_(y) === null ? '' : +y; });
    sh.getRange(R, 5, 1, vals.length).setValues([vals]);
    if (n_(e.v && e.v.TDCG) === null) sh.getRange(R, 14).setFormula('=IF(COUNT(E' + R + ',F' + R + ',G' + R + ',I' + R + ',J' + R + ',K' + R + ')=6,E' + R + '+F' + R + '+G' + R + '+I' + R + '+J' + R + '+K' + R + ',"")');
    sh.getRange(R, 21).setValue(e.rem || '');
  } else throw new Error('Unknown test ' + e.test);
  return { tab: name, row: R };
}

/* ------------------------------------------------------------------ equipment details and nameplate files */
function tab_(name, head) {
  var sh = ss_().getSheetByName(name);
  if (!sh) { sh = ss_().insertSheet(name); sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold'); sh.setFrozenRows(1); }
  return sh;
}
/** {key:'CB|205', field:'serial', value:'…'}: one row per key + field, the latest value wins. */
function meta_(user, req) {
  var key = String(req.key || '').slice(0, 80), field = String(req.field || '').slice(0, 40), value = String(req.value == null ? '' : req.value).slice(0, 300);
  if (!/^[A-Z]{2}\|/.test(key) || !/^[a-z][a-zA-Z0-9_]*$/.test(field)) return { ok: false, error: 'Invalid equipment detail.' };
  var sh = tab_(META_TAB, ['Key', 'Field', 'Value', 'By', 'Time']), lr = sh.getLastRow(), at = -1;
  if (lr > 1) { var v = sh.getRange(2, 1, lr - 1, 2).getValues(); for (var i = 0; i < v.length; i++) if (v[i][0] === key && v[i][1] === field) { at = i + 2; break; } }
  var row = [key, field, value, user.name, new Date()];
  if (at > 0) sh.getRange(at, 1, 1, 5).setValues([row]); else sh.appendRow(row);
  bump_(META_TAB); log_(user, 'meta', key, field + ' = ' + value);
  return { ok: true };
}
function folder_() {
  var id = prop_('UPLOAD_FOLDER');
  if (id) { try { return DriveApp.getFolderById(id); } catch (x) { } }
  var f = DriveApp.createFolder('Karjat diagnostic portal · nameplates');
  PropertiesService.getScriptProperties().setProperty('UPLOAD_FOLDER', f.getId()); return f;
}
/** {key, name, mime, data (base64)}: image or PDF up to 15 MB. */
function upload_(user, req) {
  var mime = String(req.mime || ''), key = String(req.key || '').slice(0, 80);
  if (!/^image\/|^application\/pdf$/.test(mime)) return { ok: false, error: 'Only photos and PDF files can be uploaded.' };
  var bytes = Utilities.base64Decode(String(req.data || '')); if (bytes.length > 15 * 1024 * 1024) return { ok: false, error: 'The file is larger than 15 MB.' };
  var name = String(req.name || 'nameplate').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 120);
  var file = folder_().createFile(Utilities.newBlob(bytes, mime, key.replace(/\|/g, '_') + ' · ' + name));
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  var sh = tab_(FILE_TAB, ['Key', 'Name', 'File ID', 'Type', 'By', 'Time', 'Local ID']);
  sh.appendRow([key, name, file.getId(), mime, user.name, new Date(), String(req.lid || '')]);
  bump_(FILE_TAB); log_(user, 'upload', key, name);
  return { ok: true, id: file.getId() };
}
function unfile_(user, req) {
  var sh = ss_().getSheetByName(FILE_TAB); if (!sh) return { ok: false, error: 'File not found.' };
  var v = sh.getDataRange().getValues();
  for (var i = v.length - 1; i >= 1; i--) if (v[i][2] === req.id) {
    if (user.role !== 'Admin' && v[i][4] !== user.name) return { ok: false, error: 'Only the person who uploaded it or an admin can remove it.' };
    try { DriveApp.getFileById(req.id).setTrashed(true); } catch (x) { }
    sh.deleteRow(i + 1); bump_(FILE_TAB); log_(user, 'remove file', v[i][0], v[i][1]); return { ok: true };
  }
  return { ok: false, error: 'File not found.' };
}

/* ------------------------------------------------------------------ sign-in (DMS accounts, as the energy-audit portal) */
function sign_(p) { return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(p, prop_('TOKEN_SECRET') || 'change-me')); }
function token_(u, remember) {
  var p = Utilities.base64EncodeWebSafe(JSON.stringify({ n: u.name, r: u.role, s: u.sess || '', d: u.dms ? 1 : 0, x: Date.now() + (remember ? REMEMBER_DAYS * 24 : TOKEN_HOURS) * 3600e3 }));
  return p + '.' + sign_(p);
}
function verify_(t) {
  if (!t || t.indexOf('.') < 0) return null;
  var parts = t.split('.'); if (sign_(parts[0]) !== parts[1]) return null;
  var o = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[0])).getDataAsString());
  if (o.x < Date.now()) return null;
  if (o.s && o.d) return dmsUser_(o.s);
  if (o.s) {
    var c = CacheService.getScriptCache(), key = 'ks' + o.s.slice(0, 48), v = c.get(key);
    if (!v) { var r = rpc_('kea_session_check', { p_session: o.s }); if (r.down) return { name: o.n, role: o.r }; v = JSON.stringify(r); c.put(key, v, 120); }
    var live = JSON.parse(v); if (!live.ok) return null;
    return { name: live.name || o.n, role: EPM_ROLE[String(live.role).toLowerCase()] || 'Viewer' };
  }
  return { name: o.n, role: o.r };
}
function epmHash_(p) { var h = 0; for (var i = 0; i < p.length; i++) { h = ((h << 5) - h) + p.charCodeAt(i); h |= 0; } return 'h' + Math.abs(h).toString(36); }
function rpc_(fn, args) {
  try {
    var r = UrlFetchApp.fetch(SUPA_URL + '/rest/v1/rpc/' + fn, { method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { apikey: SUPA_KEY }, payload: JSON.stringify(args) });
    if (r.getResponseCode() !== 200) return { ok: false, error: 'DMS sign-in service unavailable (' + r.getResponseCode() + ').', down: true };
    return JSON.parse(r.getContentText());
  } catch (e) { return { ok: false, error: 'DMS sign-in service unavailable.', down: true }; }
}
/** The person behind a DMS session, if DMS lets them use this portal; asked again every 2 minutes. */
function dmsUser_(session) {
  var c = CacheService.getScriptCache(), key = 'dm' + String(session).slice(0, 48), v = c.get(key);
  if (!v) { var r = rpc_('dms_check', { p_session: String(session), p_portal: 'trial' }); if (r.down) return null; v = JSON.stringify(r); c.put(key, v, 120); }
  var d = JSON.parse(v); if (!d.ok) return null;
  return { name: d.name, role: d.admin ? 'Admin' : (d.ss || {}).KARJAT === 'editor' ? 'Operator' : 'Viewer', sess: String(session), dms: true };
}
function dmsLogin_(session) {
  var u = session && dmsUser_(session); if (!u) return { ok: false, error: 'DMS does not allow this person here.' };
  log_(u, 'sign-in', 'DMS', ''); return { ok: true, token: token_(u, true), user: { name: u.name, role: u.role } };
}
function login_(name, pin, remember) {
  if (!name || !pin) return { ok: false, error: 'Enter user ID and password.' };
  name = String(name).trim();
  var e = rpc_('kea_epm_login', { p_id: name, p_hash: epmHash_(String(pin)), p_days: remember ? REMEMBER_DAYS : 1 });
  if (e.ok) {
    var u = { name: e.name, role: EPM_ROLE[String(e.role).toLowerCase()] || 'Viewer', sess: e.session };
    log_(u, 'sign-in', 'EPM', '');
    return { ok: true, token: token_(u, remember), user: { name: u.name, role: u.role } };
  }
  if (prop_('ADMIN_NAME') && name === prop_('ADMIN_NAME') && String(pin) === prop_('ADMIN_PIN')) {
    var a = { name: name, role: 'Admin' }; log_(a, 'sign-in', 'fallback admin', '');
    return { ok: true, token: token_(a, remember), user: a };
  }
  return { ok: false, error: e.error || 'Wrong user ID or password.' };
}
