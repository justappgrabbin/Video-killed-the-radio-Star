// bantu.mjs — the Bantu layer: every primitive call is a WORD built on a verb template, and the MEDIUM is a
// noun class whose agreement runs through the call (Dec 5 2026).
// Source for the shape: Katushemererwe 2013, "Computational Morphology and Bantu Language Learning: an
// implementation for Runyakitara" (user's Drive): slots counted from the root (slot 0); prefixes to the left
// (negative, subject, tense/aspect, object), suffixes to the right (extensions, verb end); regular parts as
// patterns, irregular surface forms (allomorphs) by REPLACEMENT RULES, composed together.
// Here:
//   ROOT (slot 0)      = a primitive name, e.g. "Tokenizer", "Reducer", "Retrograde", "Encoder"
//   NOUN CLASS         = the medium: text, music, image, video — read from the shape of the input (measured, not told)
//   AGREEMENT          = the class picks the allomorph of the root and of every extension
//   ALLOMORPH RULE     = class prefix + "." + root if that primitive exists (M.Tokenizer for music), else the
//                        general root (one rule, no per-word table) — the same way a causative has several spellings
//   SLOTS              = neg · who (the speaker's ontological address) · tam (time: now / prev / change) · om (what it
//                        acts on) · root · ext (extensions: REV reverses, COARSE goes a level coarser) · fv (end: out/check/store)
//   LABEL              = the speaker's own 13-field address; WHAT IT SAYS = the user's sentence engine over that address
// Image and video allomorphs come from the user's hexcodec (block transform = 64 hexagram patterns, tiers) and
// Klein's ATO (video change = *AB between frames; *A*AB = B gives the frame back).
import { P, call } from "./primitives.mjs";
import { blockTransform, encodeBlock, decodeBlock } from "./hexcodec.mjs";
import { formatAddress } from "./vendor_r65/address.js";       // the user's 13-field ontological address (r65, unchanged)
import { sentence } from "./vendor_r65/lexicon.js";            // the user's sentence engine + Rule O (r65, unchanged)

export const CLASSES = { text: "", music: "M", image: "I", video: "V" };

// ---- noun class from the input's own shape
const isNote = t => /^([A-G](#|b)?-?\d|r|\|)$/.test(t);
export function nounClass(x) {
  if (typeof x === "string") return x.trim().split(/\s+/).every(isNote) ? "music" : "text";
  if (Array.isArray(x) && x.length === 8 && x.every(r => Array.isArray(r) && r.length === 8 && r.every(v => typeof v === "number"))) return "image";
  if (Array.isArray(x) && x.length > 1 && x.every(f => typeof f === "string" && /^[01]+$/.test(f) && f.length === x[0].length)) return "video";
  if (Array.isArray(x) && x.every(t => typeof t === "string")) return x.every(isNote) ? "music" : "text";
  return "text";
}
// ---- the allomorph rule
export function allomorph(root, cls) {
  const pre = CLASSES[cls], special = pre ? `${pre}.${root}` : null;
  if (special && P.has(special)) return special;
  if (P.has(root)) return root;
  throw new Error(`no form of ${root} in class ${cls}`);
}

// ---- replacement rules: the image and video allomorphs (registered as primitives so the swarm can hold them too)
const reg = (name, source, run, probes) => P.set(name, { name, source, run, probes });
const block = (f) => Array.from({ length: 8 }, (_, y) => Array.from({ length: 8 }, (_, x) => f(x, y)));
const ramp = block((x) => x * 32), bars = block((x, y) => (y < 4 ? 255 : 0));
reg("Retrograde", "general reversive: the sequence backwards", s => (typeof s === "string" ? s.trim().split(/\s+/) : s).slice().reverse(), [["a b c", ["c", "b", "a"]], [[1, 2], [2, 1]]]);
reg("Coarse", "general coarse: each token's kind (via Lexer)", s => call("Lexer", s).map(([, k]) => k), [["a 1", ["word", "num"]], ["x y", ["word", "word"]]]);
reg("M.Coarse", "music coarse: the pitch-class set (via M.Reducer)", s => call("M.Reducer", typeof s === "string" ? s.trim().split(/\s+/).filter(t => /^[A-G]/.test(t)) : s), [["C4 E4 G4", "100010010000"], ["C4 C5", "100000000000"]]);
reg("I.Encoder", "image: 8x8 block -> hexagram-pattern state (hexcodec encodeBlock, tone tier)", b => encodeBlock(b, "tone"), [[ramp, encodeBlock(ramp, "tone")], [bars, encodeBlock(bars, "tone")]]);
reg("I.Decoder", "image: state -> 8x8 block (hexcodec decodeBlock)", s => decodeBlock(s, "tone"), [[encodeBlock(bars, "tone"), decodeBlock(encodeBlock(bars, "tone"), "tone")]]);
reg("I.Reducer", "image: the block's strongest hexagram pattern (block transform)", b => { const c = blockTransform(b); let h = 1; for (let i = 2; i < 64; i++) if (Math.abs(c[i]) > Math.abs(c[h])) h = i; return h; }, [[ramp, 4], [bars, 32]]);
reg("I.Retrograde", "image reversive: mirror the block left-right", b => b.map(r => r.slice().reverse()), [[[[1, 2, 3, 4, 5, 6, 7, 8], ...Array(7).fill([0, 0, 0, 0, 0, 0, 0, 0])], [[8, 7, 6, 5, 4, 3, 2, 1], ...Array(7).fill([0, 0, 0, 0, 0, 0, 0, 0])]]]);
reg("I.Coarse", "image coarse: same block at the line tier (coarsest)", b => encodeBlock(b, "line"), [[ramp, encodeBlock(ramp, "line")], [bars, encodeBlock(bars, "line")]]);
reg("V.Change", "video: the change between two frames = Klein's *AB (ATO)", ([a, b]) => call("ATO", [a, b]), [[["1100", "1010"], "1001"], [["1111", "1111"], "1111"]]);
reg("V.Apply", "video: frame + change -> next frame, *A*AB = B (ATO)", ([a, ab]) => call("ATO", [a, ab]), [[["1100", "1001"], "1010"], [["0000", "1111"], "0000"]]);
reg("V.Retrograde", "video reversive: the frames backwards", fr => fr.slice().reverse(), [[["01", "10"], ["10", "01"]], [["1", "0", "1"], ["1", "0", "1"]]]);

// ---- the word
const EXT_ROOT = { REV: "Retrograde", COARSE: "Coarse" };          // extension name -> the root it calls
export const memory = new Map();
// shape agreement: hand each form its input in the shape its own test inputs have (measured, not declared).
// A string becomes the class's tokens when the form takes lists; a list becomes a spaced string when it takes text.
function fit(form, v, cls) {
  const takes = (P.get(form)?.probes ?? []).map(([i]) => (Array.isArray(i) ? "array" : typeof i));
  if (typeof v === "string" && takes.length && takes.every(t => t === "array")) return call(allomorph("Tokenizer", cls), v);
  if (Array.isArray(v) && v.every(t => typeof t === "string") && takes.length && takes.every(t => t === "string")) return v.join(" ");
  return v;
}
/** build and run one word. w = { root, om (the input), tam?, ext?: [], fv?, neg?, sm? } */
export function speak(w) {
  const cls = nounClass(w.om);                                     // the class comes from what is spoken about
  let input = w.om;
  if (cls === "video" && w.tam) {                                  // TAM is literal time for video
    if (w.tam === "change") input = call("V.Change", w.om.slice(-2));
    else if (w.tam === "prev") input = w.om.at(-2);
    else if (w.tam === "now") input = w.om.at(-1);
  }
  const forms = [allomorph(w.root, cls), ...(w.ext ?? []).map(e => allomorph(EXT_ROOT[e], cls))];   // agreement
  let value = input; for (const f of forms) value = call(f, fit(f, value, cls));
  if (w.neg) value = { not: value };
  // WHO speaks is named by its own ontological address (unique to that person, place or thing), and what it says
  // comes only from the user's vocabulary through their sentence engine (Rule O). If Rule O halts, it says nothing
  // and the reason is given — no words are made up.
  const address = w.who ? formatAddress(w.who) : null;
  let says = null, halted = null;
  if (w.who) { const sn = sentence(w.who); if (sn.halted) halted = sn.reason; else says = { words: sn.text, expression: sn.expression, keynote: sn.keynote, hexagram: sn.hexagram }; }
  const key = (address ?? "") + "|" + forms.join(">");
  if (w.fv === "store") memory.set(key, value);
  const out = { address, says, halted, cls, forms, value, key };
  if (w.fv === "check") out.sameClass = nounClass(value) === cls;
  return out;
}
