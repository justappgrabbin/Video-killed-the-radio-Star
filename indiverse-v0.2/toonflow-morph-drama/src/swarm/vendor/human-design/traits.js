// traits.js — every unit lives by its Human Design traits, in all five dimensions. Traits are derived from the address by
// rule and they are what the unit DOES (feeds, notices, waits, moves, rests, gives); none of them is only a label.
//
// WHICH TRAIT COMES FROM WHERE
//   whole design of a dimension (its chart, both sides):  type · authority · open/defined centres · roles · social · sleep
//   colour, read by the place it sits (user's colour report, §2, from Ra's Colors / PHS / Rave Psychology books):
//       Personality Sun/Earth = mind      Design Sun/Earth = diet
//       Personality Nodes     = view      Design Nodes     = environment
//   tone = sense; tone 1-3 is left/active (Human), 4-6 is right/passive (Rave) (same report, §4-5)
//   A unit reads its OWN colour for the one trait its place gives, and its dimension's chart supplies the others.
// ACROSS THE FIVE DIMENSIONS
//   Movement, Evolution, Being and Design each have a chart, so each has its own design. Space has no chart: it is the four
//   together on one body, so a channel can be completed by gates from two different charts. A unit lives by its home
//   dimension, is bridged by Space, and leans toward whichever dimension is leading the swarm.
//
// The trait NAMES are the user's list (Dec 20). How a trait becomes a movement or a feeding rule is MY CLOSEST
// UNDERSTANDING, taken from the user's Variables doc where it says something. Each is one small function in the tables
// below, so a correction touches only that one.
import { CENTER, PARTNERS, CENTERS, hdType } from "./address.js";
import { Coupling, COUPLING } from "./coupling.js";
import { roleOf, channelBehaviour, transferred, loadRules } from "./resonance_rules.js";

export const TRAITS = { ON: true, GAIN: 0.02, STEP: 0.006, COST: 0.0012, DAY: 240, MOON: 28 * 12, WAVE: 90 };
export const TYPE_NAMES = ["Drifter", "Supporter", "Initiator", "Worker", "Super-Worker"];
export const ROLES = { 1: "Investigator", 2: "Natural", 3: "Discoverer", 4: "Opportunist", 5: "Saviour", 6: "Perfectionist" };
export const DIETS = { 1: "one ingredient at a time", 2: "very selective", 3: "stimulating", 4: "inner state", 5: "sound", 6: "sunlight" };
export const DIET_SIDES = { 1: ["consecutive", "alternating"], 2: ["open", "closed"], 3: ["hot", "cold"], 4: ["calm", "nervous"], 5: ["high", "low"], 6: ["direct", "indirect"] };
export const ENVIRONMENTS = { 1: "Caves", 2: "Markets", 3: "Kitchens", 4: "Mountains", 5: "Valleys", 6: "Shores" };
export const ENVIRONMENT_SIDES = { 1: ["selective", "blending"], 2: ["internal", "external"], 3: ["humid", "dry"], 4: ["active", "passive"], 5: ["narrow", "wide"], 6: ["natural", "artificial"] };
export const SENSES = { 1: "Smell", 2: "Taste", 3: "Outer Vision", 4: "Inner Vision", 5: "Auric Feeling", 6: "Psychic Touch" };
export const VIEWS = { 1: "Survival", 2: "Possibility", 3: "Power", 4: "Want", 5: "Probability", 6: "Personal" };
export const MINDS = { 1: "Insecurity", 2: "Hope", 3: "Desire", 4: "Need", 5: "Guilt", 6: "Innocence" };
const MOTORS = new Set(["Root", "SolarPlexus", "Sacral", "Heart"]);      // bhantugh_rules centreKinds.motor
const side = tone => (tone <= 3 ? "left" : "right");
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

// ───────────────────────── the design of one dimension ─────────────────────────
const channelsIn = gates => { const g = new Set(gates), out = [];
  for (const a of g) for (const b of PARTNERS[a] ?? []) if (a < b && g.has(b)) out.push([a, b]); return out; };
/** which circuit a channel belongs to. The four channels among 10, 20, 34 and 57 hold each other up; three of them have no
 *  circuit in the source table and are read as Self-survival, like 20-10 which does. */
const circuitOf = (a, b) => channelBehaviour(a, b)?.circuit ?? ([10, 20, 34, 57].includes(a) && [10, 20, 34, 57].includes(b) ? "Self-survival" : null);

function authorityOf(type, defined, adj) {
  if (type === "Drifter") return "moon cycle";
  if (defined.has("SolarPlexus")) return "emotional";
  if (defined.has("Sacral")) return "life-force";
  if (defined.has("Spleen")) return "instinct";
  if (defined.has("Heart")) return type === "Initiator" ? "ego" : "ego-driven identity";
  if (adj.get("G")?.has("Throat")) return "identity that speaks";
  return "sound board";
}
/** 26 addresses (13 Personality then 13 Design, BODIES order) → the design. */
export function designOf(addresses, from = null) {
  const chans = channelsIn(addresses.map(a => a.gate)), defined = new Set(), adj = new Map();
  for (const [a, b] of chans) { const x = CENTER[a], y = CENTER[b]; defined.add(x).add(y);
    (adj.get(x) ?? adj.set(x, new Set()).get(x)).add(y); (adj.get(y) ?? adj.set(y, new Set()).get(y)).add(x); }
  const type = TYPE_NAMES[hdType(addresses.map(a => a.gate))], v = from ?? addresses, pSun = v[0], dSun = v[13], pNode = v[3], dNode = v[16];
  const social = {}; for (const [a, b] of chans) { const c = circuitOf(a, b); if (c) social[c] = (social[c] ?? 0) + 1; }
  return { type, authority: authorityOf(type, defined, adj), defined, open: CENTERS.filter(c => !defined.has(c)), channels: chans,
    channelGates: new Map(chans.flatMap(([a, b]) => [[a, b], [b, a]])), role: `${pSun.line}/${dSun.line}`, roleWords: roleOf(pSun.line, dSun.line),
    social: Object.entries(social).sort((x, y) => y[1] - x[1])[0]?.[0] ?? null,
    mind: { n: pSun.color, side: side(pSun.tone) }, diet: { n: dSun.color, side: side(dSun.tone) },
    environment: { n: dNode.color, side: side(dNode.tone) }, view: { n: pNode.color, side: side(pNode.tone) }, sense: dSun.tone,
    bedtime: !defined.has("Sacral") };                              // no life-force of its own: rests on time, not when used up
}
/** all five: one design per chart, and Space from the four together */
export function designsOf(charts) {
  const out = {}; for (const [dim, c] of Object.entries(charts)) out[dim] = designOf(c.addresses ?? c);
  const all = Object.values(charts).flatMap(c => c.addresses ?? c), lead = charts.Evolution ?? Object.values(charts)[0];
  out.Space = designOf(all, lead.addresses ?? lead);                // Space shows in the Personality Crystal with Evolution (charts.js)
  return out;
}

// ───────────────────────── giving a unit its traits ─────────────────────────
const NODES = new Set(["NorthNode", "SouthNode"]);
export function traitsOf(address, designs, { latent = false } = {}) {
  const home = designs[address.field] ? address.field : designs[address.dimension] ? address.dimension : Object.keys(designs)[0];
  const D = designs[home], center = CENTER[address.gate], node = NODES.has(address.planetary);
  const t = { home, type: D.type, authority: D.authority, center, role: D.role, line: address.line ?? +D.role[0], bedtime: D.bedtime,
    state: D.defined.has(center) ? "defined" : designs.Space?.defined.has(center) ? "bridged" : "open", openCenters: D.open,
    mind: { ...D.mind }, diet: { ...D.diet }, environment: { ...D.environment }, view: { ...D.view }, sense: D.sense, own: null };
  // its own colour and tone, read by where it sits
  if (!latent && address.color && address.side) {
    t.own = address.side === "Design" ? (node ? "environment" : "diet") : (node ? "view" : "mind");
    t[t.own] = { n: address.color, side: side(address.tone) }; t.sense = address.tone; }
  const partner = D.channelGates.get(address.gate);                  // its channel, when its own chart completes it
  t.channel = partner ? [address.gate, partner] : null;
  t.social = (partner && circuitOf(address.gate, partner)) || D.social || [...(PARTNERS[address.gate] ?? [])].map(p => circuitOf(address.gate, p)).find(Boolean) || null;
  t.mindKind = D.mind.side === "left" ? "Human" : "Rave"; t.brainKind = D.diet.side === "left" ? "Human" : "Rave";
  return t;
}
/** every unit of a swarm gets its traits; units added later get theirs when added (living.js add) */
export async function giveTraits(S, charts) {
  await loadRules(); S.designs = designsOf(charts); for (const u of S.units) giveUnit(S, u); S.eco = new Coupling(S); return S.designs; }
export function giveUnit(S, u) { if (!S.designs || !u.address.gate) return null;
  u.traits = traitsOf(u.address, S.designs, { latent: u.latent || !u.address.side });
  u.life = { met: new Map(), heading: [0, 0], still: 0, touched: 0, invited: null, plate: null, seen: [], asleep: false, acts: 0, gave: 0, took: 0, won: 0, last: u.health };
  return u.traits; }

// ───────────────────────── the traits as things a unit does ─────────────────────────
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const harmonic = (a, b) => !!PARTNERS[a.address.gate]?.has(b.address.gate);
const likeness = (S, u, o) => u.bonds.find(e => S.units[e.a === u.id ? e.b : e.a] === o)?.strength ?? 0;
const speed = o => Math.hypot(o.life?.heading[0] ?? 0, o.life?.heading[1] ?? 0);
export const daylight = S => 0.5 + 0.5 * Math.sin(2 * Math.PI * S.t / TRAITS.DAY);

/** SENSE — what reaches the unit at all. Returns the units it notices, with where it believes they are. */
export const SENSE = {
  1: (S, u, N) => N.filter(n => n.d < 0.14),                                                    // smell: whatever is close, from any side
  2: (S, u, N) => N.filter(n => n.d < 0.2 && likeness(S, u, n.o) > 0),                           // taste: only what it can bond with
  3: (S, u, N) => { const [hx, hy] = u.life.heading, h = Math.hypot(hx, hy); return N.filter(n => !h || ((n.x - u.x) * hx + (n.y - u.y) * hy) / (n.d * h) > -0.2); },   // outer vision: far, but only ahead
  4: (S, u, N) => { const near = N.filter(n => n.d < 0.12), ids = new Set(near.map(n => n.o.id));   // inner vision: little now, but it remembers where things were
    for (const n of near) { u.life.seen = u.life.seen.filter(m => m.o !== n.o); u.life.seen.push({ o: n.o, x: n.x, y: n.y }); } if (u.life.seen.length > 24) u.life.seen.splice(0, u.life.seen.length - 24);
    return [...near, ...u.life.seen.filter(m => !ids.has(m.o.id) && !m.o.broken).map(m => ({ ...m, d: Math.max(1e-6, Math.hypot(m.x - u.x, m.y - u.y)), remembered: true }))]; },
  5: (S, u, N) => { const near = N.filter(n => n.d < 0.22); if (near.length < 2) return near;     // auric feeling: the group as one presence
    const x = near.reduce((s, n) => s + n.x, 0) / near.length, y = near.reduce((s, n) => s + n.y, 0) / near.length; return near.map(n => ({ ...n, x, y })); },
  6: (S, u, N) => N.filter(n => n.d < 0.065),                                                   // psychic touch: only contact
};
/** VIEW — how much each noticed unit matters. */
export const VIEW = {
  1: (S, u, n) => n.o.health,                                                                    // survival: who has something to live on
  2: (S, u, n) => 1 / (1 + (u.life.met.get(n.o.id) ?? 0)),                                       // possibility: who it has not met
  3: (S, u, n) => n.o.mass / 3,                                                                  // power: who weighs most
  4: (S, u, n) => (n.o.traits?.state === "defined" && u.traits.openCenters.includes(n.o.traits.center) ? 1 : 0.2),   // want: who has what it lacks
  5: (S, u, n) => Math.min(1, (u.life.met.get(n.o.id) ?? 0) / 20) + 0.05,                         // probability: what has happened before
  6: (S, u, n) => likeness(S, u, n.o) + 0.05,                                                    // personal: who is like it
};
/** MIND — why it moves: which way each noticed unit draws it (+ toward, − away). */
export const MIND = {
  1: (S, u, n) => ((u.life.met.get(n.o.id) ?? 0) > 8 ? 1 : -0.6),                                 // insecurity: toward the known, away from the unknown
  2: (S, u, n) => (n.o.life && speed(n.o) > 0.001 ? 0.35 : 0),                                   // hope: waits, and leans to what is already coming
  3: (S, u, n) => (n.o.health > u.health ? 1.2 : 0.2),                                            // desire: toward more
  4: (S, u, n) => (harmonic(u, n.o) ? 2 : 0),                                                    // need: only toward what completes its channel
  5: (S, u, n) => 1.4 * (1 - n.o.health),                                                        // guilt: toward whoever is struggling
  6: () => 0,                                                                                     // innocence: no reason of its own; it only watches
};
/** ROLE — how its line goes about it. Returns a push of its own, in units of one step. */
export const ROLE = {
  1: (S, u, sees) => { const n = sees[0]; if (!n) return [0, 0]; const k = (u.life.met.get(n.o.id) ?? 0) < 30 ? 0.5 : -0.2; return [(n.x - u.x) / n.d * k, (n.y - u.y) / n.d * k]; },   // investigates one thing until it knows it
  2: (S, u, sees) => (u.life.touched > S.t - 6 ? [0, 0] : u.life.heading.map(h => -h / TRAITS.STEP * 0.5)),   // left alone unless called
  3: (S, u) => { const a = S.rand() * 2 * Math.PI; return [Math.cos(a) * 0.9, Math.sin(a) * 0.9]; },              // bumps into things
  4: (S, u) => { const b = u.bonds.map(e => S.units[e.a === u.id ? e.b : e.a]).filter(o => !o.broken); if (!b.length) return [0, 0];   // through its network
    const x = b.reduce((s, o) => s + o.x, 0) / b.length - u.x, y = b.reduce((s, o) => s + o.y, 0) / b.length - u.y, d = Math.hypot(x, y) || 1; return [x / d * 0.6, y / d * 0.6]; },
  5: (S, u, sees) => { const n = sees.filter(n => !n.remembered).sort((a, b) => a.o.health - b.o.health)[0]; if (!n || n.o.health > 0.5) return [0, 0]; return [(n.x - u.x) / n.d, (n.y - u.y) / n.d]; },   // goes to who needs saving
  6: (S, u, sees) => { const age = S.t - u.origin.born; if (age < 120) return ROLE[3](S, u); if (age < 360) { const c = to(u, mean(sees)); return [-c[0] * 0.8, -c[1] * 0.8]; } return ROLE[4](S, u); },   // tries, then draws back to look from the roof, then comes down and lives it
};
/** ENVIRONMENT — where it is well (0..1) at a place, and which way is better. Up on the screen is up. */
export const ENVIRONMENT = {
  1: (S, u, N, sd) => { const near = N.filter(n => n.d < 0.14), c = mean(near), few = sd === "left" ? 1 / (1 + Math.max(0, near.length - 5) * 0.25) : 1;   // caves: held on every side by those around it; selective keeps the company small, blending does not mind
    if (!c) return { ok: 0, dir: to(u, mean(N)) }; const off = Math.hypot(c.x - u.x, c.y - u.y) / 0.14; return { ok: clamp(1 - off) * clamp(near.length / 3) * few, dir: few < 0.5 ? to(u, c).map(v => -v) : to(u, c) }; },
  2: (S, u, N, sd) => { const b = u.bonds.length, c = mean(N.filter(n => sd === "left" ? n.o.traits?.home === u.traits.home : n.o.traits?.home !== u.traits.home)); return { ok: clamp(b / 5), dir: to(u, c) }; },   // markets: where exchange is; internal = its own kind, external = others
  3: (S, u, N, sd) => { const hot = N.filter(n => speed(n.o) > 0.001), dims = new Set(N.filter(n => n.d < 0.2).map(n => n.o.traits?.home)).size; return { ok: clamp(sd === "left" ? hot.length / 6 : dims / 4), dir: to(u, mean(hot)) }; },   // kitchens: where things are being changed; dry = where different things mix
  4: (S, u, N, sd) => ({ ok: clamp(1 - u.y) * (sd === "left" ? 1 : 1 / (1 + N.filter(n => n.d < 0.08).length * 0.3)), dir: [0, -1] }),                     // mountains: high up; passive wants it quiet too
  5: (S, u, N, sd) => { const c = mean(N.filter(n => n.d < (sd === "left" ? 0.15 : 0.35))); return { ok: clamp(u.y) * 0.6 + 0.4 * clamp(N.length / 8), dir: [to(u, c)[0] * 0.5, 1] }; },   // valleys: low, within hearing of others
  6: (S, u, N, sd) => { const c = mean(N); if (!c) return { ok: 0.3, dir: [0, 0] }; const off = Math.hypot(c.x - u.x, c.y - u.y), t = to(u, c);                 // shores: at the edge of a crowd (natural) or of the space itself (artificial)
    if (sd === "right") { const e = Math.min(u.x, 1 - u.x, u.y, 1 - u.y); return { ok: clamp(1 - e * 4), dir: [u.x < 0.5 ? -0.6 : 0.6, 0] }; }
    return { ok: clamp(off / 0.12), dir: off < 0.08 ? [-t[0] * 0.6, -t[1] * 0.6] : off > 0.2 ? t : [0, 0] }; },
};
function mean(L) { return L.length ? { x: L.reduce((s, n) => s + n.x, 0) / L.length, y: L.reduce((s, n) => s + n.y, 0) / L.length } : null; }
function to(u, c) { if (!c) return [0, 0]; const x = c.x - u.x, y = c.y - u.y, d = Math.hypot(x, y) || 1; return [x / d, y / d]; }

/** DIET — what counts as food right now, 0..1. T = the units touching or bonded, each {o, w} with w how well they bond. */
export const DIET = {
  1: (S, u, T, sd) => { const L = u.life; if (!T.length) return 0;                                 // one ingredient at a time
    const have = id => T.find(t => t.o.id === id); if (!L.plate || !L.plate.ids.some(have) || S.t > L.plate.until) L.plate = { ids: T.slice(0, sd === "left" ? 1 : 2).map(t => t.o.id), until: S.t + 20 };
    const id = L.plate.ids[sd === "left" ? 0 : Math.floor(S.t / 5) % L.plate.ids.length], t = have(id); const crowd = 1 / (1 + 0.1 * (T.length - 1)); return t ? t.o.health * crowd : 0; },
  2: (S, u, T, sd) => { const good = T.filter(t => t.w >= 0.3 && (sd === "left" || (u.life.met.get(t.o.id) ?? 0) > 10)); return good.length ? Math.max(...good.map(t => t.o.health)) : 0; },   // very selective: closed only takes what it already knows
  3: (S, u, T, sd) => { const h = T.filter(t => (sd === "left" ? t.o.health > 0.6 : t.o.health <= 0.6)); return clamp(h.length / 2); },            // stimulating: hot = the lively ones, cold = the cool ones
  4: (S, u, T, sd) => { if (!T.length) return 0; const m = T.reduce((s, t) => s + speed(t.o), 0) / T.length / TRAITS.STEP; return clamp(sd === "left" ? 1 - m * 1.5 : m * 1.5); },   // inner state: calm around it, or stirred up
  5: (S, u, T, sd) => { const me = u.sound?.f0 ?? 0, h = T.filter(t => (sd === "left" ? (t.o.sound?.f0 ?? 0) >= me : (t.o.sound?.f0 ?? 0) <= me)); return clamp(h.length / 2); },   // sound: voices above its own, or below
  6: (S, u, T, sd) => { const l = daylight(S); return clamp((sd === "left" ? l : 1 - l) * 1.4 - 0.2); },                                        // sunlight: when it eats, not what
};

/** AUTHORITY — whether this is its moment. n = {touched, invited, T} */
export const AUTHORITY = {
  "emotional": (S, u) => Math.abs(Math.sin(2 * Math.PI * (S.t + u.phase) / TRAITS.WAVE)) < 0.4,           // waits until the wave has settled
  "life-force": (S, u) => u.health > 0.3,                                                             // yes or no from the energy it really has
  "instinct": (S, u) => u.life.fresh > S.t - 3,                                                       // once, at the first moment of a contact; not repeated
  "ego": (S, u) => u.health > 0.55,                                                                   // when it has the will
  "ego-driven identity": (S, u) => u.health > 0.45 && !!u.life.invited,                                // will, once it is wanted
  "identity that speaks": (S, u) => { const L = u.life; if (S.t % 8 < 1) { L.heard = u.health >= L.last; L.last = u.health; } return L.heard !== false; },   // hears how its own last move went
  "sound board": (S, u, T) => { const v = T.filter(t => t.o.life); if (v.length < 3) return false; const yes = v.filter(t => t.o.health >= 0.5).length / v.length; return yes >= 2 / 3 || yes <= 1 / 3; },   // when several others say the same
  "moon cycle": (S, u) => ((S.t + u.phase) % TRAITS.MOON) / TRAITS.MOON < 0.25,                           // once around, then it knows
};
/** CENTRE — each of the nine has its own way: defined, it does its theme steadily and others feel it; open, it takes that theme
 *  in from whoever is near and makes more of it. Returns any of gain, cost (× what moving costs), speed (×), dx, dy, sees. */
const nearAvg = (T, f) => T.length ? T.reduce((s, x) => s + f(x.o), 0) / T.length : 0;
const setGoing = (S, L) => { if (S.t % 10 < 1) for (const x of L) if (x.o.life) x.o.life.touched = S.t; };
export const CENTRE = {
  Head: { defined: (S, u, T) => (setGoing(S, T.slice(0, 2)), {}), open: (S, u, T) => { if (T.some(x => x.o.life && speed(x.o) > 0.001) && S.t % 5 < 1) u.life.touched = S.t; return { sees: 2 }; } },          // inspiration: puts the question / takes up everyone's questions
  Ajna: { defined: (S, u) => ({ sticks: true }), open: () => ({ sees: 3 }) },                                                                                        // thinking: keeps to one way of looking / looks at it every way
  Throat: { defined: () => ({ speed: 1.3 }), open: (S, u, T) => { const x = T[0]; if (!x) return {}; const [a, b] = to(u, x.o); return { dx: a * 0.4, dy: b * 0.4 }; } },                                // manifestation: carries it out / goes where it might be noticed
  G: { defined: (S, u, T, all) => { for (const n of all) if (n.d < 0.2 && n.d > 0.05 && n.o.life && !n.o.target) { n.o.x += (u.x - n.o.x) * 0.003; n.o.y += (u.y - n.o.y) * 0.003; } return {}; }, open: () => ({ place: 2 }) },   // identity: the Monopole attracts / being in the right place matters twice as much
  Heart: { defined: () => ({ cost: 0.5 }), open: () => ({ cost: 1.6, speed: 1.15 }) },                                                                               // willpower: keeps going cheaply / overspends to prove itself
  Sacral: { defined: () => ({ gain: 0.0008 }), open: (S, u, T) => ({ gain: 0.0012 * T.filter(x => x.o.traits?.center === "Sacral" && x.o.traits.state === "defined").length, tireless: true }) },                 // life-force: makes its own / borrows it, and does not know when it has had enough
  Spleen: { defined: (S, u) => ({ gain: 0.0016 * (1 - u.health) }), open: (S, u, T) => { const k = T.filter(x => (u.life.met.get(x.o.id) ?? 0) > 15).map(x => x.o), c = mean(k), [a, b] = to(u, c); return { dx: a * 0.5, dy: b * 0.5 }; } },   // instinct: looks after itself / holds on to what it knows
  SolarPlexus: { defined: (S, u) => ({ gain: 0.001 * Math.sin(2 * Math.PI * (S.t + u.phase) / TRAITS.WAVE) }), open: (S, u, T) => ({ gain: T.length ? (nearAvg(T, o => o.health) - u.health) * 0.008 : 0 }) },          // emotion: rides its own wave / feels others' feelings, louder
  Root: { defined: (S, u, T) => (setGoing(S, T), { speed: 1.1 }), open: (S, u, T) => ({ speed: 1 + Math.min(0.8, nearAvg(T, speed) / TRAITS.STEP) }) },                        // pressure: gets others going / hurries when they hurry
};
/** TYPE — what has to happen before it may act. */
export const TYPE = {
  "Worker": (S, u) => u.life.touched > S.t - 6,                                                       // responds
  "Super-Worker": (S, u) => u.life.touched > S.t - 14,                                                // responds, and keeps going (at double pace below)
  "Initiator": (S, u) => ((S.t + u.phase) % 120) < 40,                                                // starts by itself, in bursts, then rests
  "Supporter": (S, u) => !!u.life.invited,                                                            // waits to be recognised
  "Drifter": () => true,                                                                              // open: goes with whatever is around it
};

/** One unit, one step. Returns what it gained and how it moved; living.js applies it. */
export function live(S, u, cyc, dt = 1) {
  const t = u.traits, L = u.life, K = TRAITS;
  const all = S.near(u.x, u.y, 0.35).filter(o => o !== u && !o.broken).map(o => ({ o, x: o.x, y: o.y, d: Math.max(1e-6, dist(u, o)) })).filter(n => n.d < 0.35).sort((a, b) => a.d - b.d);
  const T = u.bonds.map(e => ({ o: S.units[e.a === u.id ? e.b : e.a], w: e.strength })).filter(x => !x.o.broken).sort((a, b) => b.w - a.w);
  // contact: remembered; a first contact is a touch, and so is someone near starting something
  for (const { o } of T) { const k = L.met.get(o.id) ?? 0; if (!k) L.fresh = L.touched = S.t; L.met.set(o.id, k + 1); }
  // recognised: someone with energy of its own holds this unit as its closest bond
  L.invited = T.find(x => x.o.traits && x.o.traits.type !== "Supporter" && x.o.traits.type !== "Drifter" && x.o.life.best === u.id)?.o ?? null; L.best = T[0]?.o.id ?? null;

  // CENTRE — defined gives steadily; open takes in from others and makes more of it; bridged (another chart closes it) is between
  const giving = T.filter(x => x.o.traits?.center === t.center && x.o.traits.state === "defined").length;
  const food = DIET[t.diet.n](S, u, T, t.diet.side), place = ENVIRONMENT[t.environment.n](S, u, all, t.environment.side);
  const eco = COUPLING.ON ? S.eco : null; let gain = eco ? 0 : K.GAIN * 0.35 * food * (0.6 + 0.4 * cyc);   // with coupling on, diet is how well it takes in real food (below)
  if (t.state === "defined") gain += MOTORS.has(t.center) ? 0.0022 : 0.0016; else if (t.state === "bridged") gain += 0.0008 + 0.0006 * giving; else gain += 0.0016 * giving * 2;
  const own = CENTRE[t.center]?.[t.state === "open" ? "open" : "defined"](S, u, T, all) ?? {}, part = t.state === "bridged" ? 0.5 : 1;   // a bridged centre has it by half
  gain += (own.gain ?? 0) * part + 0.0012 * place.ok * (own.place ?? 1); L.food = food; L.place = place.ok;
  if (t.type === "Worker" || t.type === "Super-Worker") gain += 0.0006;                                 // life-force of its own
  if (t.type === "Supporter" && L.invited) { gain += 0.0012; L.invited.health = Math.min(1, L.invited.health + 0.0006 * dt); }   // guiding makes the other's energy go further

  // SLEEP — without life-force it goes at the regular time; with it, only when used up
  L.asleep = t.bedtime ? daylight(S) < 0.15 : L.asleep ? u.health < 0.5 : u.health < 0.15;
  if (own.tireless && T.length && u.health > 0.15) L.asleep = false;
  if (L.asleep) { L.heading = [0, 0]; return { gain: gain + 0.002, dx: 0, dy: 0 }; }

  // what it notices, and what matters in it
  let sees = (SENSE[t.sense] ?? SENSE[1])(S, u, all).map(n => ({ ...n, v: VIEW[t.view.n](S, u, n) })).sort((a, b) => b.v - a.v);
  if (own.sticks && L.look != null) { const i = sees.findIndex(n => n.o.id === L.look); if (i > 0) sees.unshift(...sees.splice(i, 1)); } if (S.t % 40 < 1 || L.look == null) L.look = sees[0]?.o.id ?? null;
  if (t.view.side === "left") sees = sees.slice(0, 3 + (own.sees ?? 0));                                                 // focused; peripheral keeps them all
  L.sees = sees.length;

  const ready = TYPE[t.type](S, u) && AUTHORITY[t.authority](S, u, T);
  let dx = 0, dy = 0;
  if (eco) { const e = eco.turn(u, { ready, food }); gain += e.gain; const h = eco.hunger(u, all); dx += h[0]; dy += h[1]; if (ready) { dx += e.lean[0] * 0.3; dy += e.lean[1] * 0.3; } }   // the coupling's own turn: eat, make, leave, take from its other half
  const close = all.filter(n => n.d < 0.06); if (close.length > 4) { const c = to(u, mean(close)), k = Math.min(3, (close.length - 4) * 0.4); dx -= c[0] * k; dy -= c[1] * k; }   // its aura needs room
  if (t.type === "Drifter") { const m = T.filter(x => x.o.life); if (m.length) {                              // goes as the others go, and feels as they feel
      dx = m.reduce((s, x) => s + x.o.life.heading[0], 0) / m.length / K.STEP; dy = m.reduce((s, x) => s + x.o.life.heading[1], 0) / m.length / K.STEP;
      gain += (m.reduce((s, x) => s + x.o.health, 0) / m.length - u.health) * 0.01; } }
  if (ready) {
    const mindN = u.health < 0.25 ? transferred(t.mind.n) : t.mind.n;                                  // worn down, it moves for a reason that isn't its own (transference)
    const pull = (n, mind) => { let x = 0, y = 0, w = 0; for (const s of sees) { const k = s.v * mind(S, u, s); x += (s.x - u.x) / s.d * k; y += (s.y - u.y) / s.d * k; w += s.v; } return w ? [x / w * n, y / w * n] : [0, 0]; };
    const m = pull(t.mind.side === "left" ? 1 : 0.5, MIND[mindN]); dx += m[0]; dy += m[1];               // passive minds are drawn half as hard
    const lead = S.designs?.[S.leader]; if (lead && S.leader !== t.home) { const l = pull(0.3, MIND[lead.mind.n]); dx += l[0]; dy += l[1]; }   // the leading dimension leans on every unit
    const [p, d] = t.role.split("/").map(Number);                                                      // its own line, then the two lines of its role
    for (const [ln, k] of [[t.line, 1], [p, 0.6], [d, 0.35]]) { const r = ROLE[ln](S, u, sees); dx += r[0] * k; dy += r[1] * k; }
    const home = (1 - place.ok) * 0.8 * (own.place ?? 1) * (t.environment.side === "left" ? 1 : 0.6); dx += place.dir[0] * home; dy += place.dir[1] * home;
    if (t.type === "Initiator") for (const x of T) if (x.o.life) x.o.life.touched = S.t;                    // tells those near it before it goes: that is what a Worker can respond to
    L.acts++;
  }
  // SOCIAL — how it passes on what it has
  for (const x of T.slice(0, 4)) { const o = x.o; if (!o.life) continue;
    if (t.social === "Collective" && u.health > 0.5) { u.health -= 0.0004; o.health = Math.min(1, o.health + 0.0004); L.gave++; o.life.took++; }        // shares, one way
    else if (t.social === "Communal" && o.traits.social === "Communal" && u.id < o.id) { const g = 0.0006; u.health = Math.min(1, u.health + g); o.health = Math.min(1, o.health + g); L.gave++; o.life.gave++; L.took++; o.life.took++; }   // a deal: both or nobody
    else if (t.social === "Individualistic" && ready) { o.health = Math.min(1, o.health + 0.0003); L.gave++; o.life.took++; } }                                // rubs off by being itself; costs it nothing
    // Self-survival: keeps what it has
  dx += (own.dx ?? 0) * part; dy += (own.dy ?? 0) * part;
  // BETWEEN TWO — attraction (their gates make a channel) pulls; commitment (lines the same or in harmony) keeps them near
  for (const x of T) { const o = x.o, d = dist(u, o); if (d < 0.05) continue; const [hx, hy] = [(o.x - u.x) / d, (o.y - u.y) / d];
    if (harmonic(u, o)) { dx += hx * 0.35; dy += hy * 0.35; } if (t.line && o.traits && (t.line === o.traits.line || Math.abs(t.line - o.traits.line) === 3)) { dx += hx * 0.08; dy += hy * 0.08; } }
  const h = Math.hypot(dx, dy), cap = (t.type === "Super-Worker" ? 2 : 1) * (own.speed ?? 1), k = h > cap ? cap / h : 1, step = K.STEP * k * dt;
  dx *= step; dy *= step; L.heading = [L.heading[0] * 0.6 + dx * 0.4, L.heading[1] * 0.6 + dy * 0.4];
  return { gain: gain - K.COST * Math.min(2, h * k) * (own.cost ?? 1), dx, dy };
}

/** the traits in the user's own trait names (shown only when a unit is tapped) */
export function describe(u) { const t = u.traits; if (!t) return ""; const s = (T, n, sd) => T[n][sd === "left" ? 0 : 1];
  return `${t.home}: ${t.type} · decides by ${t.authority} · ${t.role} role, here the ${ROLES[t.line]} · ${t.social ?? "no"} design · ${t.center} centre ${t.state}`
    + `\neats: ${DIETS[t.diet.n]} (${s(DIET_SIDES, t.diet.n, t.diet.side)}) · well in ${s(ENVIRONMENT_SIDES, t.environment.n, t.environment.side)} ${ENVIRONMENTS[t.environment.n]} · senses by ${SENSES[t.sense]}`
    + `\nview: ${VIEWS[t.view.n]} (${t.view.side === "left" ? "focused" : "peripheral"}) · mind: ${MINDS[t.mind.n]} (${t.mindKind} mind, ${t.brainKind} brain)${t.own ? ` · its own place gives it its ${t.own}` : ""}`; }
