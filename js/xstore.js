// Storage for the additional-test records and their files. Every test has its own folder:
//   xtests/<substation>/<test>/<equipment>/<date>_<record>/<file>
// For now records and files live in this browser (IndexedDB). The rest of the portal only uses
// the five functions exported here, so moving to a server database / file store later means
// re-implementing them — nothing else changes.
const DBN = 'ehv-xtests', VER = 1;
let dbp = null;
function open() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DBN, VER);
    r.onupgradeneeded = () => {
      const d = r.result;
      if (!d.objectStoreNames.contains('records')) d.createObjectStore('records', { keyPath: 'id' }).createIndex('test', 'test');
      if (!d.objectStoreNames.contains('files')) d.createObjectStore('files', { keyPath: 'path' });
    };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  return dbp;
}
const tx = async (stores, mode, fn) => { const d = await open(); return new Promise((res, rej) => { const t = d.transaction(stores, mode); let out; Promise.resolve(fn(t)).then(v => out = v); t.oncomplete = () => res(out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }); };
const req = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

export const safe = (s) => String(s).replace(/[|/\\:*?"<>\s]+/g, '_');
export const folderOf = (ss, test, eq, date, id) => `xtests/${safe(ss)}/${safe(test)}/${safe(eq)}/${date}_${id}/`;

export async function listRecords(test) {
  try { return await tx(['records'], 'readonly', t => req(t.objectStore('records').index('test').getAll(test))); } catch { return []; }
}
export async function countAll() {
  try { const all = await tx(['records'], 'readonly', t => req(t.objectStore('records').getAll())); const c = {}; all.forEach(r => c[r.test] = (c[r.test] || 0) + 1); return c; } catch { return {}; }
}
// rec.files: [{ k, file: File }] → stored as blobs under the record's folder
export async function saveRecord(rec, files) {
  const metas = files.map(({ k, file }) => ({ k, name: file.name, type: file.type, size: file.size, path: rec.folder + safe(k) + '__' + safe(file.name) }));
  const blobs = await Promise.all(files.map(f => f.file.arrayBuffer()));
  rec.files = metas;
  return tx(['records', 'files'], 'readwrite', t => {
    t.objectStore('records').put(rec);
    metas.forEach((m, i) => t.objectStore('files').put({ path: m.path, type: m.type, data: blobs[i] }));
  });
}
export async function getFile(path) {
  const f = await tx(['files'], 'readonly', t => req(t.objectStore('files').get(path)));
  return f ? new Blob([f.data], { type: f.type || 'application/octet-stream' }) : null;
}
export async function deleteRecord(rec) {
  return tx(['records', 'files'], 'readwrite', t => { t.objectStore('records').delete(rec.id); (rec.files || []).forEach(m => t.objectStore('files').delete(m.path)); });
}
