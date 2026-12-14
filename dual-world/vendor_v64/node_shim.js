// node_shim.js — lets selfhost.js (written for Node) run in the page: its files live in the browser's storage.
// readFileSync/writeFileSync/existsSync/mkdirSync keep text under "synthia-fs:" keys; execSync has no shell here, so it
// throws (selfhost already treats that as "no regression gate, no git commit" and carries on).
const K = p => "synthia-fs:" + String(p).replace(/^\.\//, "");
const store = globalThis.localStorage ?? (() => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), key: i => [...m.keys()][i], get length() { return m.size; } }; })();
export const existsSync = p => { if (store.getItem(K(p)) != null) return true; const pre = K(p) + "/"; for (let i = 0; i < store.length; i++) if (store.key(i)?.startsWith(pre)) return true; return false; };
export const readFileSync = p => { const v = store.getItem(K(p)); if (v == null) throw Object.assign(new Error("ENOENT " + p), { code: "ENOENT" }); return v; };
export const writeFileSync = (p, t) => store.setItem(K(p), String(t));
export const mkdirSync = () => {};
export const readdirSync = d => { const pre = K(d) + "/", out = new Set(); for (let i = 0; i < store.length; i++) { const k = store.key(i); if (k?.startsWith(pre)) out.add(k.slice(pre.length).split("/")[0]); } return [...out]; };
export const join = (...a) => a.join("/").replace(/\/+/g, "/");
export const execSync = () => { throw new Error("no shell in the page"); };
export default { existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync, join, execSync };
