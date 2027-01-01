// Equipment details typed on the portal (make, type, serial no., year …) and nameplate files.
// Every change is kept on this device at once and sent to the data service when signed in; the
// service keeps them in the sheet tabs Portal_Equipment / Portal_Files, so every device sees them.
// Keys: CB|<bay> · CT|<bay>|<ph> · LA|<bay>|<ph> · TF|<unit>|<ph> · BU|<unit>|<sub>
import { LIVE, onLive, canEnter, svc } from './live.js?v=20270101.0601';

const K = 'ehv-eqmeta-v1';
const load = () => { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch { return {}; } };
const save = (o) => { try { localStorage.setItem(K, JSON.stringify(o)); } catch { } };
const subs = new Set();
export const onMeta = (fn) => { subs.add(fn); return () => subs.delete(fn); };
const emit = () => subs.forEach(f => { try { f(); } catch (e) { console.error(e); } });

function remote() {
  const g = LIVE.grids?.Portal_Equipment || [], out = {};
  g.slice(1).forEach(r => { if (!r[0] || !r[1]) return; ((out[r[0]] ||= {})[r[1]] = { v: String(r[2] ?? ''), by: r[3] || '', at: r[4] || '' }); });
  return out;
}
/** {field: value} typed on the portal for this key (this device's unsent changes win). */
export function metaOf(key) {
  const R = remote()[key] || {}, L = load()[key] || {}, o = {};
  for (const f in R) o[f] = R[f].v;
  for (const f in L) if (!L[f].sync || !(f in R)) o[f] = L[f].v;
  return Object.keys(o).length ? o : null;
}
/** Sync state of one field: 'device' (waiting), 'sheet' (saved for everyone) or ''. */
export function metaState(key, field) {
  const L = load()[key]?.[field]; if (L && !L.sync) return 'device';
  return remote()[key]?.[field] ? 'sheet' : L ? 'sheet' : '';
}
export function setMeta(key, field, value) {
  const o = load(); (o[key] ||= {})[field] = { v: String(value ?? '').trim(), at: new Date().toISOString(), sync: false }; save(o); emit();
  flush();
}
let busy = false;
export async function flush() {
  if (busy || !canEnter() || !LIVE.url) return; busy = true;
  try {
    const o = load();
    for (const key in o) for (const f in o[key]) {
      const x = o[key][f]; if (x.sync) continue;
      try { const r = await svc('meta', { key, field: f, value: x.v }); if (r.ok) { const n = load(); if (n[key]?.[f]?.at === x.at) { n[key][f].sync = true; save(n); } } }
      catch { return; }
    }
  } finally { busy = false; emit(); }
}
export const pendingMeta = () => Object.values(load()).reduce((a, o) => a + Object.values(o).filter(x => !x.sync).length, 0);

/** Files uploaded through the service for this key: [{name, id, mime, by, time, lid}]. */
export function filesOf(key) {
  return (LIVE.grids?.Portal_Files || []).slice(1).filter(r => r[0] === key && r[2]).map(r => ({ name: r[1], id: r[2], mime: r[3], by: r[4], time: r[5], lid: String(r[6] || '') }));
}
export const driveThumb = (id) => `https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w800`;
export const driveView = (id) => `https://drive.google.com/file/d/${encodeURIComponent(id)}/view`;
/** Send a file (data URL) to the shared folder; resolves to the Drive id or null when it has to wait. */
export async function sendFile(key, name, dataUrl, lid) {
  if (!canEnter() || !LIVE.url) return null;
  const m = /^data:([^;]+);base64,(.*)$/.exec(dataUrl || ''); if (!m) return null;
  try { const r = await svc('upload', { key, name, mime: m[1], data: m[2], lid }); return r.ok ? r.id : null; } catch { return null; }
}
export async function removeFile(id) { try { return await svc('unfile', { id }); } catch (e) { return { ok: false, error: e.message }; } }

onLive((w) => { if (w === 'auth' || w === 'data') { flush(); emit(); } });
