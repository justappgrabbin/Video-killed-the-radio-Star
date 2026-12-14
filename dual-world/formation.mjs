// formation.mjs — the dual swarm forming itself around a request (Dec 6 2026).
// GENOTYPE (function): your codex3 synthia-dual-swarm PrimitiveSwarm, ported unchanged (vendor_codex3/core).
//   It searches typed dataflow compositions of real primitives toward a goal type, with no task recipes;
//   a result that verifies becomes a cluster, and the cluster becomes a primitive at the next scale (retained).
// Into it go: codex3's own atomic primitives (xor, equivalence, not, hamming, split, join, ... arrange)
//   + every hexcodec primitive (Klein language, music, image, video through the Bantu classes), each given
//   typed ports MEASURED from its own test inputs and outputs (not declared by hand).
// PHENOTYPE (form): built in dual.html from the formation's own graph — one control per external input,
//   one button per step (runs that step for real), one display per output, shaped by the output's type.
//   Editing an input re-runs the graph (form -> function). Rating a formation feeds codex3's feedback,
//   which changes how later compositions rank (form -> genotype).
// UNDERSTANDING THE REQUEST: the material you hand in is observed as typed tokens; the wanted kind comes from
//   the request's words matched against the type names (and the Bantu class names). If nothing can produce it,
//   the swarm says exactly which input types are missing for each primitive that could have produced it.
// UNRESOLVED (not found in your files, so not faked): PSO and GA code, Novelty RAG. When a request is blocked,
//   the gap report is where Novelty RAG would plug in.
import { Substrate } from "./vendor_codex3/core/substrate.js";
import { installPrimitives } from "./vendor_codex3/core/primitives.js";
import { PrimitiveSwarm } from "./vendor_codex3/core/primitive-swarm.js";
import { P } from "./primitives.mjs";
import "./bantu.mjs";                                            // registers the image / video / music allomorphs into P
import { nounClass } from "./bantu.mjs";
import { Novelty } from "./novelty.mjs";
import LEX from "./vendor_r65/lexicon.json" with { type: "json" };
const LEXWORDS = new Set(JSON.stringify(LEX).toLowerCase().match(/[a-z]+/g));   // every word in your lexicon counts as known
const STOP = new Set("the and for from with this that make give want into out please some can you me a an of to".split(" "));

const isNote = t => typeof t === "string" && /^([A-G](#|b)?-?\d|r|\|)$/.test(t);
const list = x => Array.isArray(x) && x.length <= 128;
// extra types for your media, checked most specific first (codex3's own types stay as they are)
export const MEDIA_TYPES = {
  image: x => nounClass(x) === "image",
  frames: x => nounClass(x) === "video",
  notes: x => list(x) && x.length > 0 && x.every(isNote),
  note: x => isNote(x),
  score: x => typeof x === "string" && x.includes(" ") && x.trim().split(/\s+/).every(isNote),
  numbers: x => list(x) && x.length > 0 && x.every(v => typeof v === "number" && Number.isFinite(v)),
  tuple: x => list(x) && x.length > 0,
  record: x => !!x && typeof x === "object" && !Array.isArray(x),
};
const ORDER = ["image", "frames", "notes", "bits", "words", "numbers", "note", "score", "number", "text", "records", "tuple", "record"];
// the request's words -> the kind wanted (type names + Bantu class names; marked as the one small vocabulary here)
const ASK = { video: "frames", movie: "frames", music: "notes", song: "notes", melody: "notes", chord: "notes",
  image: "image", picture: "image", photo: "image", text: "text", sentence: "text", words: "words", word: "words",
  number: "number", count: "number", interface: "artifact", app: "artifact", page: "artifact", screen: "artifact",
  bits: "bits", note: "note" };

export class DualSwarm {
  constructor() {
    this.core = new Substrate();
    this.rt = installPrimitives(new PrimitiveSwarm(this.core, { maxTokens: 128, maxAttempts: 600, maxDepth: 6 }));
    for (const [n, v] of Object.entries(MEDIA_TYPES)) this.rt.registerType(n, v);
    this.bridged = []; this.skipped = [];
    for (const p of P.values()) this._bridge(p);
    this.requests = []; this.learned = new Map(); this.nov = new Novelty(w => this.isKnown(w));   // words the lookup has taught it
  }
  /** The lookup's answer for a new word goes here; after this the word is known. */
  learn(word, meaning) { this.learned.set(String(word).toLowerCase(), meaning); }
  typeOf(v) { return ORDER.find(t => this.rt.types.has(t) && (() => { try { return this.rt.types.get(t)(v); } catch { return false; } })()); }
  _bridge(p) {
    if (p.async || !p.probes.length) return this.skipped.push(p.name + ": no test inputs");
    const ins = p.probes.map(([i]) => this.typeOf(i)), outs = p.probes.map(([i, o]) => { try { return this.typeOf(o ?? p.run(i)); } catch { return null; } });
    if (!ins[0] || ins.some(t => t !== ins[0])) return this.skipped.push(p.name + ": its inputs are not one type");
    if (!outs[0] || outs.some(t => t !== outs[0])) return this.skipped.push(p.name + ": its outputs are not one type");
    const id = p.name.replace(/>/g, "-then-");
    try {
      this.rt.register({ id, inputs: { x: ins[0] }, output: outs[0], cost: 1, run: ({ x }) => p.run(x) });
      this.bridged.push({ id, in: ins[0], out: outs[0] });
    } catch (e) { this.skipped.push(p.name + ": " + e.message); }
  }
  /** What kind does the request ask for? */
  wanted(request) {
    const w = String(request).toLowerCase().match(/[a-z]+/g) ?? [];
    for (const x of w) { if (this.rt.types.has(x)) return x; if (ASK[x]) return ASK[x]; if (x.endsWith("s") && ASK[x.slice(0, -1)]) return ASK[x.slice(0, -1)]; }
    return null;
  }
  /** Words in a request the swarm has no knowledge of: not a type, not a kind word, not a primitive, not in your
   *  lexicon. These are where Novelty RAG fires (e.g. "purple", "unicorn"). Small connecting words are skipped. */
  isKnown(x) {
    const known = this._known ??= new Set([...this.rt.types.keys(), ...Object.keys(ASK), ...[...this.rt.registry.keys()].map(k => k.toLowerCase()), ...LEXWORDS, ...STOP]);
    return known.has(x) || known.has(x.replace(/s$/, "")) || this.learned.has(x) || this.nov.learned.has(x);
  }
  novel(request) {
    const w = String(request).toLowerCase().match(/[a-z]+/g) ?? [];
    return [...new Set(w.filter(x => x.length > 2 && !this.isKnown(x)))];
  }
  /** Hand it a request and material. It observes, seeks, composes, and either forms or reports the gap. */
  request(request, ...material) {        // each extra argument is one piece of material, taken whole
    const goalType = this.wanted(request);
    const items = material;
    const inputs = items.map((v, i) => ({ id: "in" + i, type: this.typeOf(v), value: v })).filter(t => t.type);
    if (!inputs.some(t => t.value === " ")) inputs.push({ id: "space", type: "text", value: " " }); // the gap between words, as context
    const rec = { request, goalType, inputs, novel: this.novel(request), status: null, steps: 0, formation: null, missing: [] };
    rec.reading = this.nov.read(request, rec.novel);      // place every word; learn the new ones (morphology, spacetime, ATO)
    if (!goalType && rec.reading.focus) {               // no kind named: it makes the thing as it now knows it
      const value = this.nov.describe(rec.reading.focus);
      rec.status = "formed from what it learned"; rec.formation = { id: null, graph: { steps: [], output: null, outputType: "record" }, inputs: {}, value, type: "record", label: "knowing " + rec.reading.focus };
      this.requests.push(rec); return rec; }
    if (!goalType) { rec.status = "not understood"; rec.missing = ["no kind named in the request (" + Object.keys(ASK).join(", ") + ")"]; this.requests.push(rec); return rec; }
    this.rt.observe(inputs, { objective: request }).seek({ type: goalType });
    let n = 0; while (this.rt.step() && n++ < 2000);
    rec.steps = this.rt.state.executions; rec.status = this.rt.state.status;
    const r = this.rt.state.result;
    if (r) {
      if (r.cluster) { const s = this.core.require(r.cluster).state; rec.formation = { id: r.cluster, graph: s.graph, inputs: s.inputs, value: r.value, type: r.type,
        label: this.core.require(r.cluster).label }; }
      else rec.formation = { id: null, graph: { steps: [], output: r.ref, outputType: r.type }, inputs: {}, value: r.value, type: r.type, label: "already had it" };
    } else rec.missing = this.gap(goalType, inputs);
    this.requests.push(rec); return rec;
  }
  /** Which producers of the goal exist, and which input types each still lacks. */
  gap(goalType, inputs) {
    const have = new Set([...inputs.map(t => t.type), ...this.rt.state.tokens.map(t => t.type)]);
    const out = [];
    for (const s of this.rt.registry.values()) if (s.output === goalType) {
      const need = Object.values(s.inputs).filter(t => !have.has(t));
      out.push(need.length ? `${s.id} needs ${[...new Set(need)].join(" + ")}` : `${s.id} has its inputs but was not reached`);
    }
    return out.length ? out : ["nothing can produce " + goalType + " yet"];
  }
  /** Run a formation's graph step by step on (possibly edited) inputs. Returns every intermediate value. */
  trace(formation, input) {
    const vals = new Map(Object.entries(input).map(([k, v]) => ["$" + k, v])), out = [];
    for (const step of formation.graph.steps) {
      const prim = this.rt.registry.get(step.primitive), args = {};
      for (const [port, ref] of Object.entries(step.inputs)) args[port] = vals.get(ref);
      try { const v = prim.run(structuredClone(args)); vals.set(step.id, v); out.push({ step, value: v, ok: true }); }
      catch (e) { out.push({ step, error: String(e.message ?? e), ok: false }); break; }
    }
    return out;
  }
  rate(formation, reward) { if (formation?.id) this.rt.feedback(formation.id, reward); }
  formations() { return this.rt.state.clusters.map(id => ({ id, label: this.core.require(id).label, ...this.core.require(id).state })); }
}
