// learner.mjs — the swarm works out WHAT a thing is, gives it the address that says so, and becomes it in the role
// that works. We hand it tools, rules and suggestions; it decides, and it learns, so it does not try wildly each time.
// (user, Dec 14 2026: "analyze, understand, address — the address should tell you what it is";
//  "give the tools to the swarm, give them the rules, tell them what we suggest, and allow them to figure it out")
//
// TOOLS (existing, unchanged): file-swarm (what each part of a file does), Morph-MIR (memory of the file),
// v64 placememory (places met before and what the swarm became there), v64 needs (rules with confidence, never
// retrying the same tool on the same need), charts (the sky at a moment), King Wen masks.
//
// SUGGESTIONS (ours — the swarm weighs them, it is not bound by them):
//   address "three-powers"  [my closest understanding] a hexagram is three bigrams (lines 1-2 inside, 3-4 between,
//       5-6 outside — the classical three powers; the v0.5.3 patch also splits a gate into three digrams). Each part of
//       the thing is read as a dimension by what it does (file-swarm), each dimension is a bigram (Black Book via the
//       Tanit doc: Movement 11, Evolution 10, Being 00, Design 01; Space holds no bigram and steps aside to the next).
//       Gate = those six lines. Base = the dimension of the whole (Color book p.40: Movement 1 … Space 5).
//       Line, color, tone, degree…: the arrival moment (what it IS from its parts, WHEN it came from the sky).
//   address "moment"        the whole address from the arrival moment (kept from r1, beside the new one).
//   roles  place · tool · item — in that order of suggestion; what each needs to WORK is the rule (below).
//
// RULES (how the swarm knows whether a choice worked — measured, not named):
//   ADDRESS  an address works when it tells things apart: things sharing its gate resemble this one more than things
//            on other gates do (fingerprints, placememory.similarity). The first of its kind has no evidence yet: no score.
//   PLACE    works when it can be entered and run: file-swarm becomes it into a page with no broken imports.
//   TOOL     works when it offers functions something can call (it exports functions).
//   ITEM     works when it is used or held by something (something links to it), or it is plain material (data, style, text).
//   MEMORY   before trying, recall places like this one ON THE SAME GATE (the address says what it is); a role that
//            worked there is tried first.
import { ingest, become } from "./vendor_v64/codex3/synthia-dual-swarm/core/file-swarm.js";
import { kingWenFromMask } from "./vendor_v64/kingwen.js";
import { Needs } from "./vendor_v64/needs.js";
import { fingerprint, similarity, newMemory, remember, recall } from "./vendor_v64/placememory.js";
import { bornAt } from "./world_place.mjs";
import { addressOf } from "./vendor_v64/address.js";

export const BIGRAM = { Movement: [1, 1], Evolution: [1, 0], Being: [0, 0], Design: [0, 1] };
export const BASE_OF = { Movement: 1, Evolution: 2, Being: 3, Design: 4, Space: 5 };
const DIMS = ["Movement", "Evolution", "Being", "Design"];
const MATERIAL = /\.(css|json|md|txt|csv|svg|png|jpe?g|gif|webp)$/i;

const dominant = (units, skipSpace = true) => {
  const c = {}; for (const u of units) if (!(skipSpace && u.dimension === "Space")) c[u.dimension] = (c[u.dimension] ?? 0) + 1;
  return Object.entries(c).sort((a, b) => b[1] - a[1] || DIMS.indexOf(a[0]) - DIMS.indexOf(b[0]))[0]?.[0] ?? null;
};

/** the three readings of a file: inside (what it holds/does within), between (what its links touch), outside (what it offers) */
export function threeReadings(path, s) {
  const mine = s.units.filter(u => u.file === path), ids = new Set(mine.map(u => u.id));
  const linked = s.edges.filter(e => ids.has(e.from) || ids.has(e.to)).flatMap(e => [e.from, e.to]).filter(id => ids.has(id));
  const between = s.units.filter(u => linked.includes(u.id));
  const outside = mine.filter(u => u.exported || u.kind === "export" || /^export\s/.test(u.body ?? "") || u.kind === "element" || u.kind === "heading");
  const inside = mine.filter(u => !outside.includes(u));
  const whole = dominant(mine, false);
  const fill = d => d ?? dominant(mine) ?? "Being";
  return { inside: fill(dominant(inside)), between: fill(dominant(between)), outside: dominant(outside) ?? "Being", whole: whole ?? "Being" };   // nothing offered outward: the outer pair reads as Being (it only is) [my closest understanding]
}

export const ADDRESSERS = {
  "three-powers": (path, s, when) => {
    const r = threeReadings(path, s), lines = [...BIGRAM[r.inside], ...BIGRAM[r.between], ...BIGRAM[r.outside]];
    const gate = kingWenFromMask(lines.reduce((m, b, i) => m | (b << i), 0));
    const t = bornAt(when).address;
    return { ...t, gate, base: BASE_OF[r.whole], dimension: r.whole, readings: r, by: "three-powers" };
  },
  "moment": (path, s, when) => ({ ...bornAt(when).address, by: "moment" }),
};

export const ROLES = ["place", "tool", "item"];
export function works(role, path, s) {
  const f = s.files.find(x => x.path === path), mine = s.units.filter(u => u.file === path);
  if (role === "place") {
    if (MATERIAL.test(path)) return { ok: false, reason: "plain material does not run" };
    const runs = mine.some(u => u.dimension === "Movement") || /\.html?$/i.test(path);
    if (!runs) return { ok: false, reason: "nothing in it runs" };
    if (!/\.html?$/i.test(path) && !s.entries.includes(path)) return { ok: false, reason: "not an entry: it runs inside something else" };
    let page; try { page = become(s, path, (t) => "blob:" + t.length); } catch (e) { return { ok: false, reason: e.message }; }
    const broken = s.brokenImports.filter(u => u.file === path);
    return broken.length ? { ok: false, reason: "broken imports: " + broken.map(u => u.name).join(", ") } : { ok: true, page };
  }
  if (role === "tool") {
    const fns = [...(f.text ?? "").matchAll(/export\s+(?:async\s+)?function\s+([\w$]+)/g)].map(m => m[1]);
    return fns.length ? { ok: true, offers: fns } : { ok: false, reason: "offers no functions" };
  }
  if (role === "item") {
    const ids = new Set(mine.map(u => u.id)), usedBy = s.edges.filter(e => ids.has(e.to) && !ids.has(e.from)).length;
    return usedBy || MATERIAL.test(path) ? { ok: true, usedBy } : { ok: false, reason: "nothing uses it and it is not material" };
  }
  return { ok: false, reason: "unknown role" };
}

export class Learner {
  constructor(saved = null) {
    this.needs = new Needs(saved?.needs);
    this.memory = saved?.memory ?? newMemory();
    this.known = saved?.known ?? [];          // { path, gate, fp } — things addressed before, to judge addresses by
    this.trace = [];
  }
  /** take a batch of files: for each, address it (by the address-er the swarm trusts most) and find the role that works */
  take(files, when = new Date()) {
    const s = ingest(files), out = [];
    for (const f of s.files) {
      const place = { files: [f], about: "" }, fp = fingerprint(place);
      // ADDRESS — choose the address-er by learned confidence; judge it by whether it tells things apart
      const an = this.needs.raise("address", f.path + "@" + this.trace.length) ?? { kind: "address", attempts: [] };
      const which = [...Object.keys(ADDRESSERS)].sort((a, b) => this.needs.rule("address", b).confidence - this.needs.rule("address", a).confidence)[0];
      const address = ADDRESSERS[which](f.path, s, when);
      const same = this.known.filter(k => k.gate === address.gate), other = this.known.filter(k => k.gate !== address.gate);
      if (same.length && other.length) {
        const avg = xs => xs.reduce((a, k) => a + similarity(fp, k.fp), 0) / xs.length;
        this.needs.record(an, which, avg(same) > avg(other), { reason: "same gate does not resemble it more than other gates" });
      }
      this.known.push({ path: f.path, gate: address.gate, fp });
      // ROLE — memory first (what worked for places like this), then learned confidence; stop at the first that works
      const remembered = recall(this.memory, place, 5).filter(e => e.delta > 0 && e.acts.includes("gate:" + address.gate)).map(e => e.role);   // the address says what it is: only things on the same gate count
      const need = this.needs.raise("role:" + address.gate, f.path + "@" + this.trace.length) ?? { kind: "role:" + address.gate, attempts: [] };
      const learned = ROLES.slice().sort((a, b) => this.needs.rule(need.kind, b).confidence - this.needs.rule(need.kind, a).confidence);
      const order = [...new Set([...remembered, ...learned])];
      let role = null, result = null, tries = 0;
      for (const r of order) {
        tries++; result = works(r, f.path, s);
        this.needs.record(need, r, result.ok, result);
        if (result.ok) { role = r; break; }
      }
      remember(this.memory, place, { role: role ?? "unplaced", acts: [address.by, "gate:" + address.gate], before: { health: 0 }, after: { health: role ? 1 : 0 } });
      const t = { path: f.path, address, role, tries, fromMemory: !!remembered.length && remembered[0] === role, result };
      this.trace.push(t); out.push(t);
    }
    return { s, things: out };
  }
  export() { return { needs: this.needs.export(), memory: this.memory, known: this.known }; }
}
