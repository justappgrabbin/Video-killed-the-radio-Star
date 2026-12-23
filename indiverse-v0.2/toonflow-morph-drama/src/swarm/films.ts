// Finished shows, kept in this browser.
export interface Film { id: string; title: string; label: string; blob: Blob; at: number }
const open = () => new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open('morph-drama-shows', 1); r.onupgradeneeded = () => r.result.createObjectStore('films', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const run = async <T,>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>) => { const db = await open(); try { return await new Promise<T>((ok, no) => { const t = db.transaction('films', mode), r = f(t.objectStore('films')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); }); } finally { db.close(); } };
export const films = async (): Promise<Film[]> => { try { return (await run('readonly', (s) => s.getAll() as IDBRequest<Film[]>)).sort((a, b) => a.at - b.at); } catch { return []; } };
export const keepFilm = (f: Film) => run('readwrite', (s) => s.put(f));
export const dropFilm = (id: string) => run('readwrite', (s) => s.delete(id));
