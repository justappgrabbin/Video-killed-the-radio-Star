// resolve.mjs — mechanism-based functional resolution.
// Placement comes from what a component actually DOES (measured by running it and
// by reading its code), resolved only through correspondences the source states.
// Kept alongside the older keyword sourceOf() in centers.mjs (not deleted).
//
// Four things are kept apart for every component:
//   origin       — where its code comes from (file, vendored source)
//   dependencies — what it imports
//   participation— which Centers/Channels it resolves into, and by which rule
//   expression   — what it produces (observed output)
// Status is kept apart too: potential (the whole matrix, always present) ≠
// participates (a rule resolved it) ≠ verified (the probe reproduced it).
import fs from "fs";
import * as acorn from "acorn";
import * as walk from "acorn-walk";
import { CENTERS, CHANNELS, CENTER_OF, AWARENESS } from "./centers.mjs";

// ---------- static reading: origin, dependencies, external writes ----------
export function readSource(path) {
  const src = fs.readFileSync(path, "utf8");
  const ast = acorn.parse(src, { ecmaVersion: "latest", sourceType: "module" });
  const deps = [], writes = new Set();
  walk.simple(ast, {
    ImportDeclaration(n) { deps.push(n.source.value); },
    CallExpression(n) {
      const c = n.callee; const name = c.type === "MemberExpression" ? c.property.name : c.name;
      if (/^(writeFileSync|writeFile|appendFileSync)$/.test(name)) writes.add(name);
    },
  });
  const origin = deps.some(d => d.includes("vendor_klein")) ? "uses Klein source (vendored, unchanged)"
    : deps.some(d => d.includes("vendor_synthia")) ? "uses user's Synthia source (vendored, unchanged)" : "this engine";
  return { path, origin, deps, writesExternal: [...writes] };
}

// ---------- the rules: only correspondences the spec states ----------
// Each returns null when its mechanic was not observed. Each cites its section.
const RULES = [
  { id: "awareness.moment", cite: "spec 8.2: Splenic awareness — the immediate moment",
    when: m => m.stateless === true && m.orderDependent === false,
    gives: { center: "Spleen", as: "awareness stream", time: AWARENESS.Spleen } },
  { id: "awareness.acrossTime", cite: "spec 8.2: Mental awareness — across time",
    when: m => m.stateless === false || m.orderDependent === true,
    gives: { center: "Ajna", as: "awareness stream", time: AWARENESS.Ajna } },
  { id: "awareness.wave", cite: "spec 8.2: Emotional awareness — through a wave",
    when: m => m.oscillates === true,
    gives: { center: "SolarPlexus", as: "awareness stream", time: AWARENESS.SolarPlexus } },
  { id: "format.focused", cite: "spec 8.1: Focused format, channel 9–52, concentration",
    when: m => m.iteratesUntilNoGain === true, gives: { channel: [9, 52] } },
  { id: "format.pulse", cite: "spec 8.1: Pulse format, channel 3–60, intermittent activation",
    when: m => m.intermittent === true, gives: { channel: [3, 60] } },
  { id: "format.cyclical", cite: "spec 8.1: Cyclical format, channel 42–53, development and completion",
    when: m => m.stagedToCompletion === true, gives: { channel: [42, 53] } },
  { id: "color2.taste", cite: "spec 12.2: Color 2 Taste — Open / Closed determination",
    when: m => m.refusesSome !== undefined, gives: m => ({ color: 2, determination: m.refusesSome ? "Closed" : "Open" }) },
];

// Named so the report can say plainly what nothing resolved.
export const UNRESOLVED = [
  "Tone (cognition): the spec names senses (smell…touch) but gives no executable test that tells which sense a program uses",
  "Color 1 Appetite (consecutive/alternating) and Color 3 Thirst (hot/cold): no measurable program correspondence stated",
  "Colors 4–6: spec says detailed chain material is still needed",
  "Line (role): actor analogy only; no executable test stated",
  "Throat, G, Ego, Head as participation: field properties are descriptive words only; no mechanism stated",
  "Circuit groups beyond the three formats; codon-family communication (spec: needs the Wa, 16)",
];

export function resolve(mech) {
  const parts = [];
  for (const r of RULES) if (r.when(mech)) {
    const g = typeof r.gives === "function" ? r.gives(mech) : { ...r.gives };
    if (g.channel) { const ch = CHANNELS.find(([a, b]) => (a === g.channel[0] && b === g.channel[1]) || (a === g.channel[1] && b === g.channel[0]));
      g.channelName = ch[2]; g.circuit = ch[3]; g.centers = [CENTER_OF[ch[0]], CENTER_OF[ch[1]]]; }
    parts.push({ rule: r.id, cite: r.cite, ...g });
  }
  return parts;
}

// Description generated from what was measured and resolved — never the input.
export function describe(name, src, mech, parts) {
  const did = [];
  if (mech.stateless === true) did.push("gives the same result for the same input");
  if (mech.stateless === false) did.push("changes its answer after earlier inputs (carries state)");
  if (mech.orderDependent) did.push("depends on the order inputs arrive");
  if (mech.iteratesUntilNoGain) did.push("repeats until nothing improves");
  if (mech.stagedToCompletion) did.push("runs stages through to completion");
  if (mech.refusesSome === true) did.push("refuses inputs it does not know");
  if (mech.refusesSome === false) did.push("accepts any input");
  if (src.writesExternal.length) did.push("writes outside itself");
  const where = parts.map(p => p.center ? `${p.center} (${p.as}, ${p.time})` : p.channelName ? `channel ${p.channelName} ${p.centers.join("–")}` : `Color ${p.color} ${p.determination}`);
  return `${name}: ${did.join("; ") || "no mechanic observed"}. Resolves to: ${where.join("; ") || "unresolved"}.`;
}

// The full matrix, independent of activation: every Center and Gate stays present.
export function matrix(results) {
  const out = {};
  for (const [c, gates] of Object.entries(CENTERS)) out[c] = { potential: gates.slice(), participants: [] };
  for (const r of results) for (const p of r.parts) {
    const cs = p.center ? [p.center] : p.centers ?? [];
    for (const c of cs) out[c].participants.push({ component: r.name, rule: p.rule, verified: r.verified });
  }
  return out;
}
