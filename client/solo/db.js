// better-sqlite3 поверх SQLite в браузере. База целиком хранится в IndexedDB этого браузера
import init from 'sql.js/dist/sql-wasm-browser.js';
const open = () => new Promise((ok, no) => { const r = indexedDB.open('bleff', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const kv = (mode, f) => open().then((d) => new Promise((ok, no) => { const t = d.transaction('kv', mode), r = f(t.objectStore('kv')); t.oncomplete = () => { d.close(); ok(r.result); }; t.onerror = t.onabort = () => { d.close(); no(t.error); }; }));
let SQL, saved, raw, stmts = new Map(), timer = 0, writing = false, again = false, live = true;
export async function load() {
  [SQL, saved] = await Promise.all([init({ locateFile: () => new URL('sql.wasm', self.location.href).href }), kv('readonly', (s) => s.get('db')).catch(() => null)]);
}
// Игра открыта в другой вкладке: эта больше ничего не записывает
export const retire = () => { live = false; };
async function store() {
  timer = 0; if (!live) return; if (writing) { again = true; return; } writing = true;
  const bytes = raw.export(); stmts = new Map(); // выгрузка закрывает подготовленные запросы
  try { await kv('readwrite', (s) => s.put(bytes, 'db')); } catch (e) { console.warn('прогресс не сохранён', e?.message); }
  writing = false; if (again) { again = false; touch(); }
}
const touch = () => { if (!timer) timer = setTimeout(store, 250); };
export default class Database {
  constructor() { try { raw = new SQL.Database(saved || undefined); raw.exec('SELECT count(*) FROM sqlite_master'); } catch { raw = new SQL.Database(); } }
  pragma(s, o) { if (/journal_mode/.test(s)) return; const r = raw.exec('PRAGMA ' + s); return o?.simple ? r[0]?.values[0][0] : r; }
  exec(s) { raw.exec(s); touch(); }
  transaction(f) { return (...a) => { raw.exec('BEGIN'); try { const r = f(...a); raw.exec('COMMIT'); touch(); return r; } catch (e) { raw.exec('ROLLBACK'); throw e; } }; }
  prepare(sql) {
    const st = () => { let s = stmts.get(sql); if (!s) stmts.set(sql, s = raw.prepare(sql)); return s; };
    const rows = (p, one) => { const s = st(), out = []; s.bind(p.map((x) => (x === undefined ? null : x))); while (s.step()) { out.push(s.getAsObject()); if (one) break; } s.reset(); return out; };
    return { get: (...p) => rows(p, true)[0], all: (...p) => rows(p), run: (...p) => { rows(p); touch(); return { changes: raw.getRowsModified(), lastInsertRowid: raw.exec('SELECT last_insert_rowid()')[0].values[0][0] }; } };
  }
}
