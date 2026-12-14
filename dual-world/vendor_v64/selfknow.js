// selfknow.js — the swarm finds out what it can do, by itself. No hand wiring.
// discover(modules) looks at EVERY module of the swarm: every exported function and class, with the module's own header
// note. Plain functions are PROBED: called on sample values of each kind the swarm knows (text, number, numbers, words).
// A function becomes a usable ability only when, for every sample of its input kind, it returns the same kind each time,
// the same answer twice (no randomness hidden inside), and never throws. Nothing is guessed from names.
// Functions that touch the page, storage, network or timers are listed (so the swarm KNOWS they exist) but not probed.
// The result is an inventory: what exists, what each thing is for (its own words), and which ones the builder can use.
import { TYPES } from "./toolbox.js";

export const SAMPLES = { text: ["Hello World", "a-b c", ""], number: [3, -2, 0.5, 0], numbers: [[3, 1, 2], [5], []], words: [["b", "a"], ["x"], []] };
const RISKY = /fetch\(|localStorage|indexedDB|document\.|window\.|navigator\.|setTimeout|setInterval|XMLHttpRequest|Worker\(|import\(|while\s*\(\s*true|process\.|require\(|execFile|spawn|readFile|writeFile|^async\b/;
const same = (a, b) => { try { return JSON.stringify(a) === JSON.stringify(b); } catch { return false; } };
const kindOf = v => Object.keys(TYPES).find(k => TYPES[k](v));

function probe(fn) {
  const n = fn.length; if (n < 1 || n > 2) return [];
  const kinds = Object.keys(SAMPLES), combos = n === 1 ? kinds.map(k => [k]) : kinds.flatMap(a => kinds.map(b => [a, b])), found = [];
  for (const ins of combos) {
    let out = null, ok = true, varied = false;
    const sets = n === 1 ? SAMPLES[ins[0]].map(x => [x]) : SAMPLES[ins[0]].flatMap(x => SAMPLES[ins[1]].map(y => [x, y]));
    for (const args of sets) {
      let r1, r2; try { r1 = fn(...structuredClone(args)); r2 = fn(...structuredClone(args)); } catch { ok = false; break; }
      [r1, r2].forEach(r => r instanceof Promise && r.catch(() => {}));
      if (r1 instanceof Promise || r2 instanceof Promise || !same(r1, r2)) { ok = false; break; }
      const k = kindOf(r1); if (!k || (out && k !== out)) { ok = false; break; } out = k;
      if (!same(r1, args[0])) varied = true;
    }
    if (ok && out && varied) found.push({ inputs: ins, output: out });
  }
  return found.length > 3 ? [] : found;   // a function that "accepts everything" is not telling the swarm anything
}

/** modules: [{file, header, ns}] → inventory */
export function discover(modules) {
  const items = [];
  for (const { file, header, ns, text = "" } of modules) { const sealed = /from\s*["']node:|child_process/.test(text);
   for (const [name, v] of Object.entries(ns)) {
    if (typeof v !== "function") { items.push({ file, name, kind: Array.isArray(v) ? "list" : typeof v, about: header }); continue; }
    const src = Function.prototype.toString.call(v), isClass = /^class\b/.test(src);
    const entry = { file, name, kind: isClass ? "class" : "function", arity: v.length, about: header };
    if (!isClass && !sealed && !RISKY.test(src)) entry.signatures = probe(v); else if (!isClass) entry.untested = "touches page/storage/network/timers";
    items.push(entry);
  } }
  return { at: new Date().toISOString(), files: modules.length, items, usable: items.filter(i => i.signatures?.length).length };
}

/** turn the inventory into abilities the builder (finish/morphogenesis) can compose. getFn(file,name) supplies the code. */
export function abilitiesFrom(inv, getFn) {
  const out = [];
  for (const it of inv.items) for (const [k, s] of (it.signatures ?? []).entries()) {
    const fn = getFn(it.file, it.name); if (!fn) continue;
    const keys = s.inputs.length === 1 ? ["value"] : ["a", "b"];
    out.push({ id: `${it.file.replace(/\.m?js$/, "")}.${it.name}${k ? "_" + k : ""}`, inputs: Object.fromEntries(keys.map((key, i) => [key, s.inputs[i]])), output: s.output,
      about: `${it.name.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase()} · ${(it.about ?? "").slice(0, 80)}`, source: "self", run: standalone(fn, keys) });
  }
  return out;
}
// the grown app must run after the swarm leaves, so the ability carries its OWN source (not a closure over this module).
// If the function needs other parts of its module, the standalone copy fails its tests and is simply not used.
function standalone(fn, keys) {
  let src = Function.prototype.toString.call(fn); if (/^(async\s+)?function\b/.test(src) === false && !/=>/.test(src.split("{")[0])) src = "function " + src;
  try { return new Function(`return ({ ${keys.join(", ")} }) => (${src})(${keys.join(", ")})`)(); } catch { return () => { throw new Error("not standalone"); }; }
}
export const headerOf = text => (text.match(/^\/\/\s*(.+)$/m)?.[1] ?? "").trim();
