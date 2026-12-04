// centers.mjs — the nine centers, 36 channels, circuits, codon families,
// composite relations and tone senses, taken from the user's
// "Human Design Resonance Periodic Table" spec (sections 5–11, 21).
// Rules only. A center is defined when a channel through it is complete.
// Open centers are where an agent or a cluster takes in from others: that is
// the swarm's own agenda (what to look for next) without a request.

export const CENTERS = {
  Head:        [61, 63, 64],
  Ajna:        [4, 11, 17, 24, 43, 47],
  Throat:      [8, 12, 16, 20, 23, 31, 33, 35, 45, 56, 62],
  G:           [1, 2, 7, 10, 13, 15, 25, 46],
  Ego:         [21, 26, 40, 51],
  Sacral:      [3, 5, 9, 14, 27, 29, 34, 42, 59],
  SolarPlexus: [6, 22, 30, 36, 37, 49, 55],
  Spleen:      [18, 28, 32, 44, 48, 50, 57],
  Root:        [19, 38, 39, 41, 52, 53, 54, 58, 60],
};

// [a, b, name, circuit]
export const CHANNELS = [
  [10,20,"Awakening","Integration"],[20,34,"Charisma","Integration"],
  [34,57,"Power","Integration"],[10,57,"Perfected Form","Integration"],
  [61,24,"Awareness","Knowing"],[43,23,"Structuring","Knowing"],[28,38,"Struggle","Knowing"],
  [20,57,"Brainwave","Knowing"],[39,55,"Emoting","Knowing"],[12,22,"Openness","Knowing"],
  [3,60,"Mutation","Knowing"],[2,14,"The Beat","Knowing"],[1,8,"Inspiration","Knowing"],
  [10,34,"Exploration","Centering"],[25,51,"Initiation","Centering"],
  [63,4,"Logic","Understanding"],[17,62,"Acceptance","Understanding"],[18,58,"Judgment","Understanding"],
  [16,48,"Wavelength","Understanding"],[9,52,"Concentration","Understanding"],
  [5,15,"Rhythm","Understanding"],[7,31,"The Alpha","Understanding"],
  [41,30,"Recognition","Sensing"],[35,36,"Transitoriness","Sensing"],[64,47,"Abstraction","Sensing"],
  [11,56,"Curiosity","Sensing"],[42,53,"Maturation","Sensing"],[29,46,"Discovery","Sensing"],
  [13,33,"The Prodigal","Sensing"],
  [32,54,"Transformation","Ego"],[26,44,"Surrender","Ego"],[19,49,"Synthesis","Ego"],
  [37,40,"Community","Ego"],[21,45,"Money","Ego"],
  [6,59,"Mating","Defense"],[27,50,"Preservation","Defense"],
];

export const CIRCUIT_GROUP = {
  Knowing: "Individual", Centering: "Individual",
  Understanding: "Collective", Sensing: "Collective",
  Ego: "Tribal", Defense: "Tribal", Integration: "Integration",
};
// sensory quality of each group (spec 7.1)
export const GROUP_SENSE = { Individual: "acoustic", Collective: "visual", Tribal: "tactile", Integration: "immediate" };

export const CODON = {
  Ala:[57,48,18,46], Arg:[10,38,25,17,21,51], Asn:[43,34], Asp:[28,32], Cys:[45,16],
  Gln:[13,30], Glu:[44,50], Gly:[6,47,64,40], His:[49,55], Ile:[61,60,19],
  Leu:[42,3,27,24,20,23], Lys:[1,14], Met:[41], Phe:[8,2], Pro:[37,63,22,36],
  Ser:[58,54,53,39,52,15], Thr:[9,5,26,11], Trp:[35], Tyr:[31,62], Val:[59,29,4,7],
  Stop:[12,33,56],
};

// Tone → sense, awareness field, orientation (spec 11); awareness fields (8.2)
export const TONE = {
  1: { sense: "smell",        field: "Spleen",      side: "left"  },
  2: { sense: "taste",        field: "Spleen",      side: "left"  },
  3: { sense: "outer vision", field: "Ajna",        side: "left"  },
  4: { sense: "inner vision", field: "Ajna",        side: "right" },
  5: { sense: "feeling",      field: "SolarPlexus", side: "right" },
  6: { sense: "touch",        field: "SolarPlexus", side: "right" },
};
export const AWARENESS = { Spleen: "the moment", Ajna: "across time", SolarPlexus: "through a wave" };

// ---- derived lookups (built, not hand-written) ----
export const CENTER_OF = {};
for (const [c, gs] of Object.entries(CENTERS)) for (const g of gs) CENTER_OF[g] = c;
export const FAMILY_OF = {};
for (const [f, gs] of Object.entries(CODON)) for (const g of gs) FAMILY_OF[g] = f;
export const PARTNERS = {};               // gate -> [{gate, channel}]
for (const ch of CHANNELS) {
  const [a, b] = ch;
  (PARTNERS[a] ??= []).push({ gate: b, channel: ch });
  (PARTNERS[b] ??= []).push({ gate: a, channel: ch });
}

// ---- body: definition from a set of gates ----
export function body(gates) {
  const has = new Set(gates);
  const channels = CHANNELS.filter(([a, b]) => has.has(a) && has.has(b));
  const defined = new Set();
  for (const [a, b] of channels) { defined.add(CENTER_OF[a]); defined.add(CENTER_OF[b]); }
  const hanging = [...has].filter(g => !(PARTNERS[g] || []).some(p => has.has(p.gate)));
  const open = Object.keys(CENTERS).filter(c => !defined.has(c));
  return { gates: has, channels, defined, open, hanging };
}

// ---- senses: one per activation tone; strength by how often the tone appears;
// a sense whose awareness center is defined is steady, otherwise it is borrowed.
export function senses(activations, b) {
  const out = {};
  for (const { tone } of activations) {
    const t = TONE[tone]; if (!t) continue;
    const s = (out[t.sense] ??= { sense: t.sense, field: t.field, side: t.side, strength: 0 });
    s.strength++;
  }
  for (const s of Object.values(out)) {
    s.steady = b.defined.has(s.field);
    s.time = AWARENESS[s.field];
  }
  return Object.values(out).sort((x, y) => y.strength - x.strength);
}

// ---- composite relation for each channel between two bodies (spec 21) ----
export function composite(A, B) {
  const rel = [];
  for (const ch of CHANNELS) {
    const [a, b] = ch;
    const fa = A.gates.has(a) && A.gates.has(b), fb = B.gates.has(a) && B.gates.has(b);
    const pa = A.gates.has(a) || A.gates.has(b), pb = B.gates.has(a) || B.gates.has(b);
    let kind = null;
    if (fa && fb) kind = "companionship";
    else if (fa || fb) kind = (fa ? pb : pa) ? "compromise" : "dominance";
    else if ((A.gates.has(a) && B.gates.has(b)) || (A.gates.has(b) && B.gates.has(a))) kind = "electromagnetic";
    else if (pa && pb) kind = "companionship"; // same single gate shared
    if (kind) rel.push({ channel: ch, kind });
  }
  return rel;
}

// ---- self-organizing: what an agent goes looking for ----
// Pull toward another = channels the pair would newly complete (electromagnetic),
// weighted by how many of A's open centers that would define.
export function pull(A, B) {
  let score = 0; const would = [];
  for (const r of composite(A, B)) if (r.kind === "electromagnetic") {
    const [a, b] = r.channel;
    const gain = [CENTER_OF[a], CENTER_OF[b]].filter(c => !A.defined.has(c)).length;
    score += 1 + gain; would.push(r.channel[2]);
  }
  return { score, would };
}

// ---- swarm organs: a cluster's body is the union of its members' gates ----
export function clusterBody(members) {
  const gs = new Set(); for (const m of members) for (const g of m.body.gates) gs.add(g);
  return body([...gs]);
}

// One round of self-organization: each agent bonds toward its strongest pull;
// bonds strengthen when used (Hebbian), decay otherwise. Returns clusters.
export class Organizer {
  constructor(agents) {
    this.agents = agents;              // [{id, body}]
    this.w = new Map();                // "i|j" -> weight
  }
  key(i, j) { return i < j ? `${i}|${j}` : `${j}|${i}`; }
  step({ rate = 0.3, decay = 0.05, bondAt = 0.5 } = {}) {
    const used = new Set();
    for (const A of this.agents) {
      let best = null;
      for (const B of this.agents) if (B !== A) {
        const p = pull(A.body, B.body);
        if (p.score > 0 && (!best || p.score > best.p.score)) best = { B, p };
      }
      if (best) {
        const k = this.key(A.id, best.B.id); used.add(k);
        this.w.set(k, (this.w.get(k) || 0) + rate * (1 - (this.w.get(k) || 0)));
      }
    }
    for (const [k, v] of this.w) if (!used.has(k)) this.w.set(k, Math.max(0, v - decay));
    return this.clusters(bondAt);
  }
  clusters(bondAt = 0.5) {
    const parent = new Map(this.agents.map(a => [a.id, a.id]));
    const find = x => parent.get(x) === x ? x : (parent.set(x, find(parent.get(x))), parent.get(x));
    for (const [k, v] of this.w) if (v >= bondAt) { const [i, j] = k.split("|"); parent.set(find(i), find(j)); }
    const groups = new Map();
    for (const a of this.agents) { const r = find(a.id); (groups.get(r) || groups.set(r, []).get(r)).push(a); }
    return [...groups.values()].map(members => ({ members: members.map(m => m.id), body: clusterBody(members) }));
  }
}

// ---- qualities: how each center expresses (spec section 6 "Field properties"
// plus the Consciousness Resonance word of each of its gates). Words are the spec's.
export const QUALITIES = {
  G:           ["identity","orientation","reception","creative potential","relational direction"],
  Sacral:      ["generation","organization","reproduction","sustained activity","structural differentiation"],
  SolarPlexus: ["emotional variation","sensitivity","relational experience","transformation"],
  Spleen:      ["immediate recognition","environmental sensitivity","correction","continuity"],
  Ego:         ["value","exchange","commitment","control","initiation"],
  Throat:      ["transmission","articulation","manifestation","external realization"],
  Ajna:        ["interpretation","conceptual organization","pattern recognition","understanding"],
  Head:        ["inquiry","inspiration","unresolved conditions","mental pressure"],
  Root:        ["potential","pressure","constraint","initiation","release"],
};
export const GATE_WORD = {1:"creative expression",2:"receptivity",7:"leadership",10:"behavior",13:"fellowship",15:"extremes",25:"innocence",46:"embodiment",
 3:"ordering mutation",5:"fixed rhythms",9:"focus",14:"power skills",27:"nourishment",29:"perseverance",34:"great power",42:"growth",59:"dispersion",
 6:"friction",22:"grace",30:"desire",36:"crisis",37:"friendship",49:"principles",55:"spirit",
 18:"correction",28:"struggle",32:"continuity",44:"recognition",48:"depth",50:"values",57:"intuition",
 21:"control",26:"persuasion",40:"aloneness",51:"shock",
 8:"contribution",12:"caution",16:"skills",20:"contemplation",23:"assimilation",31:"influence",33:"retreat",35:"progress",45:"gathering",56:"stimulation",62:"detail",
 4:"formulation",11:"ideas",17:"opinions",24:"rationalization",43:"insight",47:"realization",
 61:"mystery",63:"doubt",64:"confusion",
 19:"sensitivity",38:"opposition",39:"provocation",41:"contraction",52:"stillness",53:"beginnings",54:"ambition",58:"vitality",60:"limitation"};

const stem = w => w.toLowerCase().replace(/[^a-z]/g, "").slice(0, 6);
const words = s => s.split(/[\s,.;:/()-]+/).filter(w => w.length > 3).map(stem);
export const CENTER_WORDS = {};
for (const [c, qs] of Object.entries(QUALITIES))
  CENTER_WORDS[c] = new Set([...qs.flatMap(words), ...CENTERS[c].flatMap(g => words(GATE_WORD[g]))]);

// Where a recipe/tool comes from: the center whose quality words its purpose shares most.
// Ties are kept (a tool can come from more than one place).
export function sourceOf(purpose) {
  const w = new Set(words(purpose)); let best = 0, out = [];
  for (const [c, cw] of Object.entries(CENTER_WORDS)) {
    const hits = [...w].filter(x => cw.has(x)); 
    if (hits.length > best) { best = hits.length; out = [{ center: c, hits }]; }
    else if (hits.length && hits.length === best) out.push({ center: c, hits });
  }
  return out;
}
