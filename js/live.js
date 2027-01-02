// Live link to the Google Sheet through the data service (apps-script/Code.gs), as the energy-audit portal.
//  - the service link is read from Supabase (kea_config, key diag_service_url), never kept in the repo
//  - on load the result tabs are fetched; every 15 s (and when the page comes back into view) the portal
//    asks for the per-tab stamps and fetches only the tabs that changed, so a result typed in the sheet
//    appears here within seconds, and a result added here is in the sheet at once
//  - sign-in with the DMS user ID and password (same accounts as the energy-audit portal)
//  - results saved while the service cannot be reached wait in an outbox in this browser and are sent later
import { DB, refresh } from './data.js?v=20270102.0438';
import { parseSheet, parseK } from './sheetparse.js?v=20270102.0438';

const SUPA = { url: 'https://vjakvbaxkspozyplpnan.supabase.co', key: 'sb_publishable_qVSvP7DYEKpgP_YcfKvszQ_42Q_r5jE' };
const K_URL = 'diag-svc-url', K_TOK = 'diag-token', K_USER = 'diag-user', K_OUT = 'diag-outbox', K_GRID = 'diag-grids-v1';
const POLL_MS = 15000;
const store = (s) => ({ get(k, d = null) { try { const v = s.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { v == null ? s.removeItem(k) : s.setItem(k, JSON.stringify(v)); } catch { } } });
const LS = store(window.localStorage), SS = store(window.sessionStorage);

export const LIVE = { url: null, state: 'off', at: null, err: '', grids: {}, stamps: {}, user: LS.get(K_USER) || SS.get(K_USER), token: LS.get(K_TOK) || SS.get(K_TOK), version: '' };
const subs = new Set();
export const onLive = (fn) => { subs.add(fn); return () => subs.delete(fn); };
const emit = (what) => subs.forEach(f => { try { f(what); } catch (e) { console.error(e); } });

async function serviceUrl() {
  const own = LS.get(K_URL + '-own'); if (own) return own;                  // admin override in this browser
  try {
    const r = await fetch(`${SUPA.url}/rest/v1/kea_config?key=eq.diag_service_url&select=value`, { headers: { apikey: SUPA.key }, cache: 'no-store' });
    if (r.ok) { const j = await r.json(); if (j[0]?.value) { LS.set(K_URL, j[0].value); return j[0].value; } }
  } catch { }
  return LS.get(K_URL);                                                       // last link that worked on this device
}
export function setOwnServiceUrl(u) { LS.set(K_URL + '-own', u && /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u.trim()) ? u.trim() : null); }

async function call(action, body = {}) {
  if (!LIVE.url) throw new Error('The data service is not connected.');
  const res = await fetch(LIVE.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action, token: LIVE.token, ...body }) });
  if (!res.ok) throw new Error('Data service error ' + res.status);
  const j = await res.json();
  if (j.auth) { signOut(true); }
  return j;
}

// ------------------------------------------------------------------ merge the sheet into the portal records
const keyOf = (r) => [r.t, r.unit, r.pos || '', r.ph, r.acting || '', r.date].join('|');
const tabOf = (src) => String(src).split('!')[0];
function apply() {
  if (!Object.keys(LIVE.grids).length) return false;
  const P = parseSheet(LIVE.grids);
  if (!P.records.length) return false;
  const base = DB.site._base ||= DB.site.records, tabs = new Set(P.tabs), bySrc = new Map(base.map(r => [r.src, r]));
  const live = new Map();
  for (const r of P.records) { const k = keyOf(r); if (!live.has(k)) live.set(k, r); }   // results tabs before the old 'w' copy
  for (const r of live.values()) { const b = bySrc.get(r.src); if (b) { if (b.excluded) r.excluded = b.excluded; if (b.note) r.note = b.note; } }
  const kept = base.filter(r => !tabs.has(tabOf(r.src)) && !((r.tv || 10) === 10 && live.has(keyOf(r))));
  const all = [...kept, ...live.values()].sort((a, b) => a.t.localeCompare(b.t) || String(a.unit).localeCompare(String(b.unit)) || (a.pos || '').localeCompare(b.pos || '') || a.ph.localeCompare(b.ph) || a.date.localeCompare(b.date));
  DB.site.records = all;
  const pop = DB.site._pop ||= JSON.parse(JSON.stringify(DB.site.population || {}));
  DB.site.population = Object.fromEntries([...new Set([...Object.keys(pop), ...Object.keys(P.population)])].map(t => {
    const s = new Map([...(pop[t] || []), ...(P.population[t] || [])].map(x => [x.join('|'), x])); return [t, [...s.values()]]; }));
  const K = parseK(LIVE.grids['Correction Factor']); if (K.length > 20) DB.site.tempCorrection = K;
  refresh();
  return true;
}

// ------------------------------------------------------------------ sync loop
let timer = null, busy = false;
async function pull(force) {
  if (busy || !LIVE.url) return; busy = true;
  try {
    if (!force && Object.keys(LIVE.stamps).length) {
      const s = await call('stamp'); if (!s.ok) throw new Error(s.error || 'stamp failed');
      const same = Object.keys(s.stamps).every(k => LIVE.stamps[k] === s.stamps[k]);
      if (same) { LIVE.state = 'live'; LIVE.at = new Date(); LIVE.err = ''; emit('tick'); return; }
    }
    const g = await call('grids', { since: LIVE.stamps });
    if (!g.ok) throw new Error(g.error || 'read failed');
    LIVE.version = g.version || '';
    // a tab counts as changed only when its content really differs (avoids needless re-renders)
    const changed = Object.keys(g.tabs || {}).filter(k => JSON.stringify(g.tabs[k]) !== JSON.stringify(LIVE.grids[k]));
    Object.assign(LIVE.grids, g.tabs || {}); LIVE.stamps = g.stamps || LIVE.stamps;
    LS.set(K_GRID, { grids: LIVE.grids, stamps: LIVE.stamps });
    LIVE.state = 'live'; LIVE.at = new Date(); LIVE.err = '';
    if (changed.length && apply()) emit('data');
    else emit('tick');
    flushOutbox();
  } catch (e) {
    LIVE.state = 'offline'; LIVE.err = e.message; emit('tick');
  } finally { busy = false; }
}
export async function startLive() {
  const c = LS.get(K_GRID);
  if (c?.grids) { LIVE.grids = c.grids; LIVE.stamps = c.stamps || {}; try { if (apply()) emit('data'); } catch (e) { console.error(e); } }   // last copy at once, then refresh
  LIVE.url = await serviceUrl();
  if (!LIVE.url) { LIVE.state = 'off'; emit('tick'); return; }
  LIVE.state = 'connecting'; emit('tick');
  await fromDms();
  await pull(!Object.keys(LIVE.grids).length);
  clearInterval(timer); timer = setInterval(() => { if (!document.hidden) pull(false); }, POLL_MS);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) pull(false); });
  window.addEventListener('online', () => pull(false));
}
export const syncNow = () => pull(true);

// ------------------------------------------------------------------ sign-in
/** Signed in at DMS: no second sign-in here; signed out there: signed out here too. */
async function fromDms() {
  const t = LS.get('dms.session'), had = LS.get('diag-dms'); if (t === had && (LIVE.user || !t)) return;
  if (had && !t) { LS.set('diag-dms', null); return signOut(); }
  try {   // not through call(): an older data service answers this as "sign in again"
    const r = await (await fetch(LIVE.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'dms', session: t }) })).json();
    if (!r.ok || !r.token) return;
    signOut(); LIVE.token = r.token; LIVE.user = r.user; LS.set(K_TOK, r.token); LS.set(K_USER, r.user); LS.set('diag-dms', t); emit('auth');
  } catch { }
}
export async function signIn(name, pin, remember) {
  LIVE.url ||= await serviceUrl();
  const r = await call('login', { name, pin, remember });
  if (!r.ok) throw new Error(r.error || 'Sign-in failed');
  LIVE.token = r.token; LIVE.user = r.user;
  (remember ? LS : SS).set(K_TOK, r.token); (remember ? LS : SS).set(K_USER, r.user);
  emit('auth'); return r.user;
}
export function signOut(expired) {
  LIVE.token = null; LIVE.user = null; [LS, SS].forEach(s => { s.set(K_TOK, null); s.set(K_USER, null); });
  emit(expired ? 'expired' : 'auth');
}
/** Signed in here with an Admin account. The browser PIN does not count: anyone can set one. */
export const isAdminUser = () => LIVE.user?.role === 'Admin';
export const canEnter = () => !!LIVE.user && LIVE.user.role !== 'Viewer';

/** Any signed-in service action (meta, upload, unfile); merges the returned tabs. */
export async function svc(action, body = {}) {
  const r = await call(action, { ...body, since: LIVE.stamps });
  if (r.grids && Object.keys(r.grids).length) { Object.assign(LIVE.grids, r.grids); LIVE.stamps = r.stamps || LIVE.stamps; LS.set(K_GRID, { grids: LIVE.grids, stamps: LIVE.stamps }); apply(); emit('data'); }
  return r;
}
// ------------------------------------------------------------------ saving results
export const outbox = () => LS.get(K_OUT, []);
/** entries: [{test, unit, ph, pos, acting, mode, season, date, v:{}, rem}] → sheet. */
export async function saveResults(entries) {
  try {
    const r = await call('add', { entries, since: LIVE.stamps });
    if (r.grids && Object.keys(r.grids).length) { Object.assign(LIVE.grids, r.grids); LIVE.stamps = r.stamps || LIVE.stamps; LS.set(K_GRID, { grids: LIVE.grids, stamps: LIVE.stamps }); apply(); emit('data'); }
    return r;
  } catch (e) {
    if (/Failed to fetch|NetworkError|Load failed|not connected/i.test(e.message)) {
      const ids = new Set(entries.map(x => x.did).filter(Boolean));
      LS.set(K_OUT, [...outbox().filter(x => !x.did || !ids.has(x.did)), ...entries.map(x => ({ ...x, queued: new Date().toISOString() }))]); emit('tick');
      return { ok: false, queued: true, error: 'The sheet could not be reached. The results are kept in this browser and will be sent automatically when the connection is back.' };
    }
    throw e;
  }
}
let flushing = false;
async function flushOutbox() {
  const q = outbox(); if (!q.length || flushing || !canEnter()) return; flushing = true;
  try {
    const r = await call('add', { entries: q.map(({ queued, ...x }) => x), since: LIVE.stamps });
    if (r.saved) { const bad = new Set((r.failed || []).map(f => f.i)); LS.set(K_OUT, q.filter((_, i) => bad.has(i))); }
    if (r.grids && Object.keys(r.grids).length) { Object.assign(LIVE.grids, r.grids); LIVE.stamps = r.stamps || LIVE.stamps; apply(); emit('data'); }
  } catch { } finally { flushing = false; }
}
