// primitives.mjs — the swarm's capability primitives, set aside on their own (Dec 5 2026).
// The 20 names are the user's candidate inventory (KLEIN_PRIMITIVES_NEXT.md). Wherever the user's own code already
// does the job, the primitive CALLS that code (imported, unchanged). Seven were missing as standalone units and are
// written here: Regex, Async, Iterator, Generator, Mapper, Unifier, Dispatcher.
// Every primitive takes ONE input (a tuple when it needs several) so any two can be chained.
// Higher-order primitives (Mapper, Reducer, Combinator, Dispatcher) name OTHER primitives, so composition stays
// inside this set — no outside functions are passed in.
// Nothing else in the repo was changed.
import * as acorn from "acorn";
import * as walk from "acorn-walk";
import { tokens } from "./vendor_synthia/reading.js";
import { ATO, bv } from "./vendor_synthia/klein-computer/klein_ato.js";
import { DISEMINERFixed } from "./vendor_klein/diseminer-engine.fixed.js";
import { figureGate } from "./hextemporal.mjs";
import { Address } from "./hexcodec.mjs";
import { cmp } from "./hexternary.mjs";
import { runHost } from "./vendor_synthia/lifecycle.js";

export const P = new Map();
const def = (name, source, run, probes, opts = {}) => P.set(name, { name, source, run, probes, ...opts });
export const call = (name, x) => { const p = P.get(name); if (!p) throw new Error("no primitive " + name); return p.run(x); };

// ---- reading
def("Tokenizer", "reading.js tokens (user's)", s => tokens(s),
  [["a = 12;", ["a", "=", "12", ";"]], ["Gate 34 line 2", ["gate", "34", "line", "2"]]]);
def("Lexer", "new: tokens + kind of each", s => tokens(s).map(t => [t, /^\d+$/.test(t) ? "num" : /^[a-z_]+$/.test(t) ? "word" : "sym"]),
  [["a = 12;", [["a", "word"], ["=", "sym"], ["12", "num"], [";", "sym"]]]]);
def("Parser", "acorn (as ast_reader.mjs uses it)", src => acorn.parse(src, { ecmaVersion: "latest", sourceType: "module" }),
  [["let x = 1;", v => v.type === "Program" && v.body[0].type === "VariableDeclaration"]]);
def("AST", "acorn-walk: node kinds in visiting order", ast => { const out = []; walk.full(ast, n => out.push(n.type)); return out; },
  [[acorn.parse("x = 1", { ecmaVersion: "latest" }), ["Identifier", "Literal", "AssignmentExpression", "ExpressionStatement", "Program"]]]);
def("Regex", "new", ([pattern, text]) => [...String(text).matchAll(new RegExp(pattern, "g"))].map(m => m[0]),
  [[["\\d+", "gate 34 line 2"], ["34", "2"]], [["[A-Z]\\w+", "Sun Earth moon"], ["Sun", "Earth"]]]);

// ---- Klein
def("ATO", "klein_ato.js ATO xnor (user's, Klein 1983)", ([a, b]) => new ATO("xnor").star(bv(a), bv(b)).toString(),
  [[["1100", "1010"], "1001"], [["111", "111"], "111"]]);
def("Resolver", "DISEMINERFixed closure + allLinksTrue (user's, Klein 1968)", ({ links, ask }) => {
  const d = new DISEMINERFixed(), words = [...new Set(links.flat())];
  d.processText(words.join(" "), { dependencyLinks: links.map(([from, to]) => ({ from, to, isTransitive: true, frequency: 1 })) });
  d.computeClosure(); return d.allLinksTrue(ask);
}, [[{ links: [["a", "b"], ["b", "c"]], ask: [["a", "c"]] }, { possible: true, missing: [] }],
    [{ links: [["a", "b"]], ask: [["b", "a"]] }, { possible: false, missing: [["b", "a"]] }]]);
def("Automaton", "hextemporal.mjs TemporalGate (user's): order is state", events => { const g = figureGate(); let o = null; for (const e of events) o = g.fire(e); return o; },
  [[["a"], "RFP"], [["a", "b"], "GFP"], [["b", "a"], null]]);

// ---- address
def("Encoder", "hexcodec.mjs Address.pack (user's)", f => new Address(f.dimension, f.planet, f.house, f.second, f.position).pack(),
  [[{ dimension: 0, planet: 0, house: 1, second: 0, position: 0 }, 0], [{ dimension: 0, planet: 0, house: 1, second: 0, position: 5 }, 5]]);
def("Decoder", "hexcodec.mjs Address.unpack (user's)", n => { const a = Address.unpack(n); return { dimension: a.dimension, planet: a.planet, house: a.house, second: a.second, position: a.position }; },
  [[5, { dimension: 0, planet: 0, house: 1, second: 0, position: 5 }]]);
def("Comparator", "hexternary.mjs cmp (user's, Design's ternary)", ([a, b]) => cmp(a, b), [[[3, 1], 1], [[1, 1], 0], [[0, 2], -1]]);

// ---- traversal and production
def("Iterator", "new: walk any collection in order", c => c instanceof Map ? [...c.entries()] : Array.isArray(c) || typeof c === "string" ? [...c].map((v, i) => [i, v]) : Object.entries(c),
  [[["x", "y"], [[0, "x"], [1, "y"]]], [{ a: 1 }, [["a", 1]]]]);
def("Generator", "new: successive states (function*)", ([start, n, step]) => { function* g() { let v = start; for (let i = 0; i < n; i++) { yield v; v += step; } } return [...g()]; },
  [[[1, 4, 3], [1, 4, 7, 10]]]);
def("Mapper", "new: apply a named primitive to each element", ([list, name]) => list.map(x => call(name, x)),
  [[[[[3, 1], [1, 1]], "Comparator"], [1, 0]]]);
def("Reducer", "new: fold a list with a named two-input primitive", ([list, name]) => list.reduce((acc, x) => call(name, [acc, x])),
  [[[["1100", "1010", "1111"], "ATO"], "1001"]]);
def("Combinator", "new: B after A (as compose.mjs does it)", ([a, b, x]) => call(b, call(a, x)),
  [[["Tokenizer", "Iterator", "a b"], [[0, "a"], [1, "b"]]]]);
def("Unifier", "new: first-order unification, variables start with ?", ([s, t]) => unify(s, t, {}),
  [[[["love", "?x", "mary"], ["love", "john", "?y"]], { "?x": "john", "?y": "mary" }], [[["a", "?x"], ["b", "c"]], null],
   [[["f", "?x", "?x"], ["f", "a", "b"]], null]]);
def("Dispatcher", "new: first route whose guard matches runs", ([x, routes]) => { for (const [guard, want, act] of routes) if (JSON.stringify(call(guard, x)) === JSON.stringify(want)) return call(act, x); return null; },
  [[[[3, 1], [["Comparator", -1, "ATO"], ["Comparator", 1, "Iterator"]]], [[0, 3], [1, 1]]]]);
def("Evaluator", "lifecycle.js runHost (user's): does a set of files run", host => runHost(host).ok,
  [[[{ path: "./m.js", text: "export function f(a){ return a; }\nassert(f(1) === 1);" }], true],
   [[{ path: "./m.js", text: "assert(1 === 2);" }], false]]);
def("Async", "new: suspend, resume later with the value", x => Promise.resolve(x), [[7, 7]], { async: true });

function unify(s, t, b) {
  if (b === null) return null;
  const isVar = v => typeof v === "string" && v.startsWith("?"), walkVar = v => (isVar(v) && v in b ? walkVar(b[v]) : v);
  s = walkVar(s); t = walkVar(t);
  if (s === t) return b;
  if (isVar(s)) return occurs(s, t, b) ? null : { ...b, [s]: t };
  if (isVar(t)) return occurs(t, s, b) ? null : { ...b, [t]: s };
  if (Array.isArray(s) && Array.isArray(t) && s.length === t.length) { for (let i = 0; i < s.length && b; i++) b = unify(s[i], t[i], b); return b; }
  return null;
}
function occurs(v, t, b) { if (t === v) return true; if (typeof t === "string" && t in b) return occurs(v, b[t], b); return Array.isArray(t) && t.some(x => occurs(v, x, b)); }

// ---- checks (tools that do the work, not claims)
const same = (got, want) => typeof want === "function" ? !!want(got) : JSON.stringify(got) === JSON.stringify(want);

/** Contract: every primitive gives its stated output on its probes. */
export async function check() {
  const out = [];
  for (const p of P.values()) {
    let ok = p.probes.length > 0, err = null;          // no probes = not checked (never counts as passing)
    for (const [i, w] of p.probes) { try { const g = await p.run(i); if (!same(g, w)) ok = false; } catch (e) { ok = false; err = e.message; } }
    out.push({ name: p.name, ok, err, source: p.source });
  }
  return out;
}

/** Reducibility: can any other primitive, or any chain of two, give the same outputs on this one's probes?
 *  Only chains of ONE and TWO are searched, and only on these probes — "not reproduced" is evidence, not proof. */
export function reducibility() {
  const sig = fn => xs => { try { return JSON.stringify(xs.map(fn)); } catch { return null; } };
  const sync = [...P.values()].filter(p => !p.async && p.probes.length);
  return sync.map(p => {
    const xs = p.probes.map(([i]) => i), target = sig(p.run)(xs), by = [];
    for (const a of sync) if (a !== p) {
      if (sig(a.run)(xs) === target) by.push(a.name);
      for (const b of sync) if (b !== p && sig(x => b.run(a.run(x)))(xs) === target) by.push(`${a.name}>${b.name}`);
    }
    return { name: p.name, reproducedBy: by };
  });
}

// ======================================================================================================
// Added Dec 5 2026 (nothing above changed). Klein's dependency parser + Linker, Rewriter, Sampler,
// a real S/K/I combinator and a concurrent Async. The originals above stay as they were.
// ======================================================================================================

// ---- Klein's phrase-structure + dependency parser, ported from "Automatic Paraphrasing in Essay Format"
// (Klein 1965, Mechanical Translation 8:3/4, pp. 68-71). Table 3 of the paper, exactly as printed:
//   1. Art0 + *N2 = N3    2. Adj0 + *N2 = N2    3. *N1 + Mod1 = N1
//   4. *V1 + N3 = V2      5. *Prep0 + N3 = Mod1  6. *N3 + V2 = S1
// Method, as the paper describes it:
//  - word classes (with subscript 0) are supplied with the input, as in the original;
//  - adjacent units are examined in pairs, left to right; a pair joins under a rule when the codes match and the
//    rule's subscripts are >= the units' subscripts; passes repeat until a pass adds nothing;
//  - a unit may belong to only one higher unit. When a new joining would make a unit a member of two, the unit of
//    minimal rank is kept: same code -> lower subscript wins (the other and every unit built on it are discarded);
//    S is higher than any other code; otherwise the existing grouping stands;
//  - a pair once rejected is not considered again;
//  - dependency: the starred member is the head; the head word of the other member depends on it. The sentence
//    head depends on itself. Output is the paper's list form: each word -> number of the word it depends on.
export const KLEIN_TABLE3 = [
  { l: ["Art", 0], r: ["N", 2], out: ["N", 3], head: "r" },
  { l: ["Adj", 0], r: ["N", 2], out: ["N", 2], head: "r" },
  { l: ["N", 1], r: ["Mod", 1], out: ["N", 1], head: "l" },
  { l: ["V", 1], r: ["N", 3], out: ["V", 2], head: "l" },
  { l: ["Prep", 0], r: ["N", 3], out: ["Mod", 1], head: "l" },
  { l: ["N", 3], r: ["V", 2], out: ["S", 1], head: "l" },
];
export function kleinParse(words, rules = KLEIN_TABLE3) {
  // words: [[word, class], ...]  e.g. [["The","Art"],["girl","N"],...]
  let id = 0; const U = new Map();
  const mk = (code, sub, from, to, kids, head) => { const u = { id: id++, code, sub, from, to, kids, head, parent: null, alive: true }; U.set(u.id, u); return u; };
  words.forEach(([w, c], i) => mk(c, 0, i, i, [], i));
  const rejected = new Set(), rankLower = (a, b) => a.code === b.code ? a.sub < b.sub : (b.code === "S" && a.code !== "S");
  const discardUp = u => { while (u) { u.alive = false; for (const k of u.kids) if (U.get(k).parent === u.id) U.get(k).parent = null; u = u.parent != null ? U.get(u.parent) : null; } };
  for (let pass = 0, changed = true; changed && pass < 100; pass++) {
    changed = false;
    for (let i = 0; i < words.length - 1; i++) {
      const lefts = [...U.values()].filter(u => u.alive && u.to === i), rights = [...U.values()].filter(u => u.alive && u.from === i + 1);
      for (const a of lefts) for (const b of rights) {
        if (!a.alive || !b.alive) continue;
        const key = `${a.id}+${b.id}`; if (rejected.has(key)) continue;
        const rule = rules.find(r => r.l[0] === a.code && r.r[0] === b.code && r.l[1] >= a.sub && r.r[1] >= b.sub);
        if (!rule) { rejected.add(key); continue; }
        const cand = { code: rule.out[0], sub: rule.out[1] };
        const clash = [a, b].map(x => x.parent != null ? U.get(x.parent) : null).filter(Boolean);
        if (clash.some(p => !rankLower(cand, p))) { rejected.add(key); continue; }
        clash.forEach(discardUp);
        const nu = mk(cand.code, cand.sub, a.from, b.to, [a.id, b.id], rule.head === "l" ? a.head : b.head);
        nu.dep = rule.head === "l" ? [b.head, a.head] : [a.head, b.head];
        a.parent = b.parent = nu.id; changed = true;
      }
    }
  }
  const alive = [...U.values()].filter(u => u.alive), top = alive.filter(u => u.parent == null).sort((x, y) => (y.to - y.from) - (x.to - x.from));
  const dep = words.map((_, i) => i); for (const u of alive) if (u.dep) dep[u.dep[0]] = u.dep[1];
  const show = u => u.kids.length ? `${u.code}${u.sub}(${u.kids.map(k => show(U.get(k))).join(" ")})` : `${u.code}${u.sub}:${words[u.from][0]}`;
  return { complete: top.length === 1 && top[0].code === "S", tree: top.map(show), dependsOn: dep };
}
def("DependencyParser", "Klein 1965 paraphraser parser (Table 3), ported from the paper", words => kleinParse(words).dependsOn,
  [[[["The","Art"],["girl","N"],["wore","V"],["a","Art"],["new","Adj"],["hat","N"]], [1, 1, 1, 5, 5, 2]],
   [[["The","Art"],["fierce","Adj"],["tigers","N"],["in","Prep"],["India","N"],["eat","V"],["meat","N"]], [2, 2, 2, 2, 3, 2, 5]]]);

// ---- Linker: one thing points to another (a link set you can add to and remove from)
def("Linker", "new: add or remove a link; returns the link set", ([links, op, from, to]) => {
  const s = new Set((links ?? []).map(l => l.join("→"))), k = `${from}→${to}`;
  op === "unlink" ? s.delete(k) : s.add(k); return [...s].sort().map(x => x.split("→"));
}, [[[[], "link", "A", "B"], [["A", "B"]]], [[[["A", "B"]], "unlink", "A", "B"], []]]);

// ---- Rewriter: replace what matches a pattern (variables ?x) with a template, using the Unifier above
const subst = (t, b) => Array.isArray(t) ? t.map(x => subst(x, b)) : (typeof t === "string" && t in b ? subst(b[t], b) : t);
def("Rewriter", "new: pattern -> template, matched with the Unifier", ([term, pattern, template]) => { const b = unify(pattern, term, {}); return b ? subst(template, b) : term; },
  [[[["swap", "a", "b"], ["swap", "?x", "?y"], ["swap", "?y", "?x"]], ["swap", "b", "a"]], [[["keep", "a"], ["swap", "?x", "?y"], ["x"]], ["keep", "a"]]]);

// ---- Sampler: weighted choice, seeded so a run can be repeated exactly (Monte Carlo, as in Historical Change)
const seeded = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
def("Sampler", "new: weighted choice with a seed", ([items, weights, seed]) => { const r = seeded(seed)() * weights.reduce((a, b) => a + b, 0); let acc = 0; for (let i = 0; i < items.length; i++) { acc += weights[i]; if (r < acc) return items[i]; } return items.at(-1); },
  [[[["a", "b"], [0, 1], 7], "b"], [[["a", "b"], [1, 0], 7], "a"]]);

// ---- S/K/I over named primitives (the Combinator above stays as plain composition)
def("S", "new: S f g x = f(x, g(x))", ([f, g, x]) => call(f, [x, call(g, x)]), [[["Comparator", "Iterator", 1], null]], { probesOk: true });
P.get("S").probes = [[["Unifier", "Iterator", "x"], null]];   // Unifier("x", [[0,"x"]]) -> null: arrays vs string do not unify
def("K", "new: K a b = a", ([a]) => a, [[[3, 9], 3]]);
def("I", "new: I x = x", x => x, [[5, 5]]);

// ---- AsyncAll: run independent named primitives together and wait for all (concurrent in one thread; true
// multi-core parallelism would need workers, not done here)
def("AsyncAll", "new: start several primitive calls together, collect all results", jobs => Promise.all(jobs.map(([n, x]) => Promise.resolve().then(() => call(n, x)))),
  [[[["K", [1, 2]], ["I", 7]], [1, 7]]], { async: true });

// ======================================================================================================
// MUSIC versions (Dec 5 2026). Same primitives, read in the sound medium. Where a general primitive already does
// the job, the music version CALLS it (same tool, different place). Pitch math is 12-tone equal temperament by
// rule (no lookup tables of notes). Note names: letter + optional #/b + octave, e.g. C4, Bb3; rest = "r"; bar = "|".
// Shadow / mirror / rotation follow the user's own transitions.js: pitchInversion / retrograde / transpose +6.
// ======================================================================================================
const LETTER = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const noteToMidi = n => { const m = /^([A-G])(#|b)?(-?\d)$/.exec(n); if (!m) throw new Error("not a note: " + n); return (+m[3] + 1) * 12 + LETTER[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0); };
const midiToNote = k => NAMES[((k % 12) + 12) % 12] + (Math.floor(k / 12) - 1);
const pcBits = pcs => Array.from({ length: 12 }, (_, i) => (pcs.includes(i) ? 1 : 0)).join("");
const bitsPcs = s => [...s].flatMap((b, i) => (b === "1" ? [i] : []));

def("M.Tokenizer", "music: split a line of notes, rests and bars", s => String(s).trim().split(/\s+/),
  [["C4 E4 | r G4", ["C4", "E4", "|", "r", "G4"]]]);
def("M.Lexer", "music: each token plus its kind (note, rest, bar)", s => call("M.Tokenizer", s).map(t => [t, t === "|" ? "bar" : t === "r" ? "rest" : "note"]),
  [["C4 r |", [["C4", "note"], ["r", "rest"], ["|", "bar"]]]]);
def("M.Encoder", "music: note name -> MIDI number (12-TET rule)", noteToMidi, [["C4", 60], ["A4", 69], ["Bb3", 58]]);
def("M.Decoder", "music: MIDI number -> note name", midiToNote, [[60, "C4"], [69, "A4"]]);
def("M.Frequency", "music: MIDI -> Hz, f = 440 * 2^((k-69)/12)", k => +(440 * 2 ** ((k - 69) / 12)).toFixed(2), [[69, 440], [60, 261.63]]);
def("M.Comparator", "music: higher/same/lower pitch, via the ternary Comparator", ([a, b]) => call("Comparator", [noteToMidi(a), noteToMidi(b)]),
  [[["E4", "C4"], 1], [["C4", "C4"], 0], [["C4", "G4"], -1]]);
def("M.Interval", "music: semitones from a to b", ([a, b]) => noteToMidi(b) - noteToMidi(a), [[["C4", "G4"], 7], [["C4", "Eb4"], 3]]);
def("M.Transpose", "music: move a note by k semitones (rotation = +6)", ([n, k]) => midiToNote(noteToMidi(n) + k), [[["C4", 7], "G4"], [["C4", 6], "F#4"]]);
def("M.Invert", "music: shadow = pitch inversion about the first note", notes => { const a = noteToMidi(notes[0]); return notes.map(n => midiToNote(2 * a - noteToMidi(n))); },
  [[["C4", "E4", "G4"], ["C4", "G#3", "F3"]]]);
def("M.Retrograde", "music: mirror = the line backwards", notes => [...notes].reverse(), [[["C4", "D4", "E4"], ["E4", "D4", "C4"]]]);
def("M.Reducer", "music: notes -> their pitch-class set (as 12 bits)", notes => pcBits([...new Set(notes.map(n => ((noteToMidi(n) % 12) + 12) % 12))]),
  [[["C4", "E4", "G4", "C5"], "100010010000"]]);
// Klein's ATO on chords. Each chord is read from its own root (its own perspective), so the relation *AB carries
// across keys: C major : C minor :: G major : G minor. Uses the ATO primitive (klein_ato.js) on 12-bit sets.
const relBits = ([root, notes]) => pcBits(notes.map(n => (((noteToMidi(n) - noteToMidi(root)) % 12) + 12) % 12));
def("M.ATO", "music: Klein's ATO on chords, each read from its own root", ([A, B, C]) => {
  const d = call("ATO", [relBits(C), call("ATO", [relBits(A), relBits(B)])]);
  return bitsPcs(d).map(i => midiToNote(noteToMidi(C[0]) + i));
}, [[[["C4", ["C4", "E4", "G4"]], ["C4", ["C4", "Eb4", "G4"]], ["G4", ["G4", "B4", "D5"]]], ["G4", "A#4", "D5"]]]);
def("M.Generator", "music: successive notes by a repeating step pattern (scales, arpeggios)", ([start, steps, n]) => {
  const out = [noteToMidi(start)]; for (let i = 1; i < n; i++) out.push(out.at(-1) + steps[(i - 1) % steps.length]); return out.map(midiToNote);
}, [[["C4", [2, 2, 1, 2, 2, 2, 1], 8], ["C4", "D4", "E4", "F4", "G4", "A4", "B4", "C5"]]]);
def("M.Iterator", "music: walk the notes of a line, via Iterator", s => call("Iterator", call("M.Tokenizer", s)), [["C4 E4", [[0, "C4"], [1, "E4"]]]]);
// Motif matching that ignores key: a motif is its interval sequence, matched with the Unifier (?x = any interval).
const intervals = notes => notes.slice(1).map((n, i) => noteToMidi(n) - noteToMidi(notes[i]));
def("M.Unifier", "music: does a line fit a motif (intervals, ?x = any)", ([line, motif]) => call("Unifier", [intervals(line), motif]),
  [[[["C4", "E4", "G4"], [4, "?x"]], { "?x": 3 }], [[["C4", "D4"], [4]], null]]);
def("M.Rewriter", "music: replace an interval pattern with a template, via Rewriter", ([line, pattern, template]) => {
  const out = call("Rewriter", [intervals(line), pattern, template]); const start = noteToMidi(line[0]);
  return [start, ...out].reduce((acc, iv, i) => (i ? [...acc, acc.at(-1) + iv] : [iv]), []).map(midiToNote);
}, [[[["C4", "E4", "G4"], ["?a", "?b"], ["?b", "?a"]], ["C4", "D#4", "G4"]]]);
// Voice leading as Klein-style links: each note of chord A links to the nearest note of chord B.
def("M.Linker", "music: voice-leading links, each note to the nearest note of the next chord", ([A, B]) =>
  A.map(a => [a, B.reduce((best, b) => Math.abs(noteToMidi(b) - noteToMidi(a)) < Math.abs(noteToMidi(best) - noteToMidi(a)) ? b : best)]),
  [[[["C4", "E4", "G4"], ["B3", "D4", "G4"]], [["C4", "B3"], ["E4", "D4"], ["G4", "G4"]]]]);
def("M.Sampler", "music: weighted next note with a seed, via Sampler", ([notes, weights, seed]) => call("Sampler", [notes, weights, seed]),
  [[[["C4", "G4"], [0, 1], 3], "G4"]]);
// Not built: a music dependency parser. Klein's Table 3 is an English grammar; a musical rule table has to come
// from your sources before one can be ported. Listed so it is not forgotten:
export const UNRESOLVED_MUSIC = ["M.DependencyParser: needs a musical grammar (which note/chord heads which)"];
