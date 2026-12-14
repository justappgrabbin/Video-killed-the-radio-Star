// world_place.mjs — the upload slot, world-or-place, and the vector log (Dec 14 2026).
// Everything that comes in is taken in by pieces that already exist, brought in unchanged:
//   file-swarm.js   (codex3)  breaks files into units and finds their links; each unit's dimension is what it DOES
//   morph-mir.mjs   (Morph-MIR v3, transpiled) remembers every file in indexed chunks, so it can be rebuilt exactly
//   charts.js       (v64)     the moment a thing arrives is its birth: its address comes from the sky at that moment
//   mvp-engine.mjs  (Pure Synthia MVP) places live in a world graph: potential -> expressed -> stabilized,
//                             reached by address alignment, every visit in an append-only record
//   address.js      (v64)     matchDepth: the swarm's own match law, for how strongly things draw on each other
//
// Rules added here (each marked with where it comes from):
//   PLACE OR ITEM   read from what the thing does, never its name. A file whose units RUN (Movement) and HOLD or
//                   CHANGE state (Being / Evolution) is a place you go into (Burgess containment: it holds what runs in it).
//                   An entry page is a place. Everything else — data, styles, pictures, text — is an item in the world.
//                   [my closest understanding, from codex3's dimension rules + Burgess III containment]
//   ADDRESS         the thing's address is the Personality Sun of its arrival moment (Being chart, tropical).
//                   House = its sign counted from Aries (Space's 12 houses, Aries = H1, user Dec 13).
//   SPACE IT TAKES  Environment = the color of the Design North Node at that moment (Caves, Markets, Kitchens,
//                   Mountains, Valleys, Shores — hd_constants.json / human-design-llm glossary). Its two sides by tone:
//                   tones 1-3 one side, 4-6 the other. [which word sits on which side: my closest understanding]
//   WHAT IT EXPRESSES  the tone's department (Smell, Taste, Outer Vision, Inner Vision, Feeling, Touch — Color book p.40)
//   VECTOR LOG      the kinds of space (6 environments x 2 sides = 12) and who occupies them, append-only.
//   RETURN PATHS    every path walked is recorded; a path back is found from the record (ReciprocalPathResolver's rule:
//                   B->A exists when a walk from B ends at A).
//   DRAW            items are drawn to places by matchDepth (0..5); nothing set by hand.
import { ingest, become } from "./vendor_v64/codex3/synthia-dual-swarm/core/file-swarm.js";
import { fourCharts } from "./vendor_v64/charts.js";
import { matchDepth } from "./vendor_v64/address.js";
import { MorphMemoryEngine } from "./vendor_mir/morph-mir.mjs";
import { DimensionalAddress, WorldNode, WorldGraph, TraversalEngine, RecordingEngine } from "./vendor_mvp/mvp-engine.mjs";
import { TONES_FULL } from "./vendor_address/black-book-lexicon.js";
import { LivingSwarm } from "./vendor_v64/living.js";
import { OrganismSwarm } from "./vendor_v64/organism_swarm.js";
import * as KL from "./vendor_v64/klein_local.js";
import { finishApp, needsOf } from "./vendor_v64/finish.js";

export const ENVIRONMENTS = [null,
  { name: "Caves", sides: ["Selective", "Blending"] },  { name: "Markets", sides: ["Internal", "External"] },
  { name: "Kitchens", sides: ["Wet", "Dry"] },          { name: "Mountains", sides: ["Active", "Passive"] },
  { name: "Valleys", sides: ["Narrow", "Wide"] },       { name: "Shores", sides: ["Natural", "Artificial"] }];
export const SPACE_KINDS = ENVIRONMENTS.slice(1).flatMap(e => e.sides.map(s => `${e.name}, ${s}`));   // the 12

const SIGNS = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"];
const RUNS = new Set(["Movement"]), STATE = new Set(["Being", "Evolution"]);

/** what a file is, from what its units do */
export function placeOrItem(path, units, entries) {
  if (entries.includes(path)) return "place";
  const dims = new Set(units.filter(u => u.file === path).map(u => u.dimension));
  return [...dims].some(d => RUNS.has(d)) && [...dims].some(d => STATE.has(d)) ? "place" : "item";
}

/** the moment -> the thing's address, the space it takes and what that space expresses */
export function bornAt(when = new Date()) {
  const iso = when.toISOString(), C = fourCharts({ date: iso.slice(0, 10), time: iso.slice(11, 16), zone: "UTC" }).charts.Being;
  const sun = C.addresses[0], node = C.addresses[13 + 3];              // Personality Sun; Design North Node
  const env = ENVIRONMENTS[node.color], side = env.sides[node.tone <= 3 ? 0 : 1], sense = TONES_FULL[node.tone];
  const house = SIGNS.indexOf(sun.zodiac) + 1;
  return { address: { ...sun, house }, space: `${env.name}, ${side}`, environment: env.name, side, tone: node.tone,
           expresses: sense.department, theme: sense.theme };
}

export class World {
  constructor({ owner = "creator", origin = { signup_time: "now", signup_location: "here" } } = {}) {
    this.graph = new WorldGraph("world");
    this.walker = new TraversalEngine(this.graph);
    this.record = new RecordingEngine();
    this.memory = new MorphMemoryEngine();
    this.things = new Map();         // id -> { id, path, kind, address, space, expresses, ... }
    this.log = [];                   // the vector log: append-only occupancy of the 12 kinds of space
    this.walks = [];                 // every path walked: { from, to, t }
    this.owner = owner; this.origin = origin; this.learner = null;
  }
  /** the slot: files in -> each one identified, remembered, and set in the world as a place or an item */
  async take(files, when = new Date()) {
    // the swarm decides (learner.mjs): address from what it is, role from what works, memory before trying.
    // placeOrItem() above is kept as it was (r1) but no longer decides.
    const s = ingest(files), out = [], L = this.learner ? this.learner.take(files, when).things : null;
    for (const f of s.files) {
      const learned = L?.find(t => t.path === f.path);
      const kind = learned ? (learned.role ?? "item") : placeOrItem(f.path, s.units, s.entries), born = bornAt(when);
      if (learned) born.address = { ...born.address, gate: learned.address.gate, base: learned.address.base, dimension: learned.address.dimension };
      const id = `${kind}:${f.path}`;
      const art = { id, originalName: f.path, originalContent: f.text ?? "", metadata: { fileType: f.path.split(".").pop(), size: (f.text ?? "").length, uploadedAt: when.toISOString(), status: "uploaded" } };
      try { const a = await this.memory.analyzeArtifact(art); art.understanding = a.understanding ?? a; await this.memory.rememberArtifact(art); } catch { /* binary or unreadable: still placed */ }
      const a = born.address;
      const addr = DimensionalAddress.create({ gate: a.gate, line: a.line, color: a.color, tone: a.tone, base: a.base,
        degree: a.degree, minute: a.minute, second: a.second, axis: a.side, zodiac: a.zodiac, house: a.house,
        scope: "universal", origin_context: this.origin });
      if (kind === "place") this.graph.addNode(new WorldNode({ node_id: id, address: addr, primary_gate: a.gate }));
      const thing = { id, path: f.path, kind, address: a, mvp: addr, space: born.space, environment: born.environment,
        side: born.side, tone: born.tone, expresses: born.expresses, theme: born.theme, artifact: art,
        units: s.units.filter(u => u.file === f.path).length, learned: learned ?? null, files: s.files };
      this.things.set(id, thing);
      this.log.push({ t: when.toISOString(), space: born.space, occupant: id, kind, expresses: born.expresses });
      this.record.append({ node_id: id, address: addr, entity_id: this.owner, record_type: "provenance", metadata: { arrived: true, kind, space: born.space } });
      out.push(thing);
    }
    return out;
  }
  /** a place that is an app opens as itself: its own files made runnable (file-swarm become). makeURL(text, mime) -> url */
  open(id, makeURL) {
    const t = this.things.get(id); if (!t || t.kind !== "place") return null;
    const s = ingest(t.files ?? [{ path: t.path, text: t.artifact.originalContent }]);
    return become(s, t.path, makeURL);
  }
  /** rebuild a file exactly as it came in (Morph-MIR's chunk index) */
  async rebuild(id) {
    const t = this.things.get(id); if (!t) return null;
    const r = await this.memory.regenerateArtifact(t.artifact, "", "exact");
    return r?.regeneration?.generatedCode ?? null;
  }
  /** walk into a place (the MVP's own rules decide; a first visit expresses it) */
  enter(id, { from = null, roles = ["creator"], entity = this.owner } = {}) {
    const t = this.things.get(id); if (!t || t.kind !== "place") return { reachable: false };
    const fromAddr = from ? this.things.get(from)?.mvp : t.mvp;
    const r = this.walker.attempt({ from_address: fromAddr, to_node_id: id, entity_id: entity, entity_roles: roles });
    if (r.reachable) {
      this.graph.expressNode(id, entity, "world_place");
      this.record.append({ node_id: id, address: t.mvp, entity_id: entity, record_type: from ? "traversal" : "visit", metadata: { from } });
      if (from) this.walks.push({ from, to: id, t: Date.now() });
    }
    return r;
  }
  /** a path back: B->A exists when a recorded walk from B ended at A (ReciprocalPathResolver's rule) */
  wayBack(from, to) { return this.walks.find(w => w.from === to && w.to === from) ?? null; }
  /** which places an item is drawn to, by the swarm's match law */
  drawnTo(itemId) {
    const it = this.things.get(itemId); if (!it) return [];
    return [...this.things.values()].filter(t => t.kind === "place").map(p => ({ place: p.id, pull: matchDepth(it.address, p.address) }))
      .filter(x => x.pull > 0).sort((a, b) => b.pull - a.pull);
  }
  /** the 12 kinds of space: who occupies each, and what each expresses through */
  occupancy() {
    return SPACE_KINDS.map(k => ({ space: k, occupants: this.log.filter(e => e.space === k).map(e => e.occupant) }));
  }
  /** FINISH (v64 finish.js, unchanged): functions the dropped files call but nothing defines are built by the units
   *  from the files' own asserts; each finished function arrives as a new item (a tool), so the world holds it too.
   *  hands = the addresses of the swarm's own units (the same body), so the units that build are the swarm's units. */
  async finish(files, { hands = null, when = new Date() } = {}) {
    const needs = needsOf(files); if (!needs.length) return { needs: [], built: [] };
    const S = new LivingSwarm({ seed: 9 }), D = ["Movement", "Evolution", "Being", "Design"];
    const body = hands?.length ? hands : Array.from({ length: 64 }, (_, i) => ({ gate: 1 + i, line: 1 + i % 6, color: 1 + i % 6, tone: 1 + i % 6, base: 1 + i % 5, dimension: D[i % 4] }));
    body.forEach((a, i) => S.add({ gate: a.gate, line: a.line, color: a.color, tone: a.tone, base: a.base, dimension: a.dimension === "Space" ? D[i % 4] : a.dimension },
      "person", 0.25 + (i % 8) * 0.07, 0.25 + Math.floor(i / 8) * 0.07));
    const O = new OrganismSwarm(S); KL.grow(S); S.link(0.11);
    const built = finishApp(O, files).filter(r => r.ok);
    const arrived = built.length ? await this.take(built.map(r => ({ path: r.path, text: r.code })), when) : [];
    return { needs: needs.map(n => n.name), built: built.map(r => ({ name: r.name, path: r.path, cases: r.cases, by: r.by })), arrived };
  }
  /** THE PERSON: every thing is read against the person's own chart in its own dimension (matchDepth). This is not a
   *  judgment of the person — it is how close the world has come to serving that person's design. */
  setPerson(charts) {
    if (!charts) { this.person = null; return; }
    const by = {}; for (const [d, c] of Object.entries(charts.charts)) by[d] = c.addresses;
    by.Space = charts.charts.Evolution.addresses.slice(0, 13); this.person = by;
  }
  closeness(id) {
    const t = this.things.get(id); if (!t || !this.person) return 0;
    return Math.max(0, ...(this.person[t.address.dimension] ?? []).map(p => matchDepth(t.address, p)));
  }
  towardPerson() { return [...this.things.keys()].map(id => ({ id, closeness: this.closeness(id) })).sort((a, b) => b.closeness - a.closeness); }
  state(id) { return this.graph.getNode(id)?.expression_state ?? null; }
}
