// dimensions.mjs — each dimension arranges the same 13-field address in its own shape (Dec 5 2026).
// Source: the four pages you sent (Crystals and Monopole p.5, Macro/Micro table p.115, "One. Being..." list,
// Dimension/Nature/Basic Component table). The pages are STRUCTURE: they say what a dimension does.
// The VOCABULARY that moves through it is the address: dimension, planet, zodiac, gate, line, color, tone,
// base, degree, minute, second, arc second, house.
//
// Rules (nothing is a lookup table of results; every shape is computed):
//   LAYERS   a dimension's layer count = the number of distinct terms in its chain ("X is Y is Z ...").
//            Being's chain has "Matter is" (Matter -> Matter): a hold, no new term, so Being comes out at 5.
//   SHAPE    Movement  stacked   — one column, each layer feeds the next (the crystals stacked on one line).
//            Evolution sideways  — every layer is a pair side by side, read across (macro beside micro).
//            Being     sequence  — five layers in one numbered line; the hold layer repeats the one before it.
//            Design    ternary   — layers of three (-, 0, +); its walk is the Tzolk'in.
//            Space     UNRESOLVED — no page given for its shape yet; it keeps the plain order (marked, not invented).
//   ORDER    two levels: the dimension sets the shape, then the gate's place in that dimension's walk rotates
//            the field order inside it. Walk = the gate wheel; Design's walk = the Tzolk'in (13 x 20).
import { WHEEL } from "./vendor_r65/address.js";

// the order you gave, Dec 5: dimension planet zodiac gate line color tone base degree minute second arc house
export const FIELDS = ["dimension", "planetary", "zodiac", "gate", "line", "color", "tone", "base",
  "degree", "minute", "second", "arc", "house"];

// chains as written on the pages (structure, copied as is)
export const CHAINS = {
  Movement: "Movement is Energy. Energy is Creation. Creation is Seeing. Seeing is Landscape. Landscape is Environment.",
  Evolution: "Evolution is Gravity. Gravity is Memory. Memory is Taste. Taste is Love. Love is Light.",
  Being: "Being is Matter. Matter is. Matter is Touch. Touch is Sex. Sex is Survival.",
  Design: "Design is Structure. Structure is Progress. Progress is Smelt. Smelling is Life. Life is Art.",
  Space: "Space is Form. Form is Illusion. Illusion is Hearing. Hearing is Music. Music is Freedom.",
};
const SHAPE = { Movement: "stacked", Evolution: "sideways", Being: "sequence", Design: "ternary", Space: "unresolved" };

/** Walk a chain: each "is" step either brings a new term or holds (X is. / X is X). */
export function walkChain(text) {
  const steps = [], terms = [];
  const norm = w => w.toLowerCase().replace(/ing$/, "").replace(/t$/, ""); // Smelt / Smelling = one term
  for (const s of text.split(".").map(x => x.trim()).filter(Boolean)) {
    const [from, to] = s.split(/\s+is\s*/).map(x => (x ?? "").trim());
    if (!terms.length) terms.push(from);
    const isNew = to && !terms.some(t => norm(t) === norm(to));
    steps.push({ from, to: to || from, hold: !isNew });
    if (isNew) terms.push(to);
  }
  return { steps, terms, layers: terms.length };
}

/** Where a gate sits in a dimension's own walk. */
export function placeInWalk(dim, gate, t = 0) {
  const k = WHEEL.indexOf(gate);
  if (dim === "Design") return { tone: (k + t) % 13 + 1, sign: (k + t) % 20 + 1, k: (k + t) % 260 }; // Tzolk'in
  return { k };
}

const rotate = (a, n) => a.map((_, i) => a[(i + n) % a.length]);

/** Arrange one address in its dimension's shape. Returns layers of field names (with values). */
export function arrange(address, dim = address.dimension, t = 0) {
  const chain = walkChain(CHAINS[dim]), place = placeInWalk(dim, address.gate, t);
  const order = rotate(FIELDS, place.k % FIELDS.length);             // level 2: the gate reorders inside
  const cell = f => ({ field: f, value: address[f] ?? null });
  const shape = SHAPE[dim], n = chain.layers;
  let layers;
  if (shape === "stacked") {                                         // one column, n layers, fields fill top to bottom
    layers = Array.from({ length: n }, (_, i) => order.filter((_, j) => j % n === i).map(cell));
  } else if (shape === "sideways") {                                 // n layers, each a pair: left | right
    layers = Array.from({ length: n }, (_, i) => {
      const row = order.filter((_, j) => j % n === i);
      return { left: row.filter((_, j) => j % 2 === 0).map(cell), right: row.filter((_, j) => j % 2 === 1).map(cell) };
    });
  } else if (shape === "sequence") {                                 // Being: one line, the hold repeats the layer before
    const flat = Array.from({ length: n }, (_, i) => order.filter((_, j) => j % n === i).map(cell));
    layers = []; let li = 0;
    for (const s of chain.steps) layers.push(s.hold ? { hold: true, of: li } : flat[li++] ?? []);
    if (li < n) layers.push(flat[li]);
  } else if (shape === "ternary") {                                  // groups of three: -, 0, +
    layers = [];
    for (let i = 0; i < order.length; i += 3) {
      const [m, z, p] = order.slice(i, i + 3).map(cell);
      layers.push({ "-": m ?? null, "0": z ?? null, "+": p ?? null });
    }
  } else layers = [order.map(cell)];                                 // Space: unresolved, plain order
  return { dimension: dim, shape, layers: n, chainTerms: chain.terms, place, arranged: layers, order };
}

/** Same address read through every dimension, so they can be compared. */
export const throughAll = (address, t = 0) => Object.fromEntries(Object.keys(CHAINS).map(d => [d, arrange(address, d, t)]));
export const UNRESOLVED = ["Space: its shape (no page for it yet)", "Being: which 5 of the 13 fields — here they fill by order"];
