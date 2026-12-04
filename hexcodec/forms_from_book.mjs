// forms_from_book.mjs — the swarm reads a book and learns what forms are FOR, then loads a form profile when it
// becomes something. Rules only.
//   READ   : the user's AUTOLING reader (reading.js) reads the whole book across the swarm (frame words vs slots), and
//            DISEMINER (the user's, unchanged) learns which words go together sentence by sentence — Klein's
//            distributional method: meaning from what a word keeps company with.
//   LINKS  : Burgess's four types, recognised from the book's own action words through his definitions:
//            FOLLOWS "influenced by / leads to", CONTAINS, EXPRESSES "represents", NEAR "approx like".
//   FUNCTION: Walz's eight formal functions of ludic architecture (Gamespace 1.8.3); a form gets the one the book
//            links it to most.
//   VALENCE: Lewin's stimulative nature, B = f(P, E): + / 0 / - toward each agent, from the agent's own wants.
import { DISEMINERFixed } from "./vendor_klein/diseminer-engine.fixed.js";
import { readFile } from "./vendor_synthia/reading.js";
import { makeSwarm } from "./autoling_wiring.mjs";
import { cmp } from "./hexternary.mjs";

export const FUNCTIONS = {                       // Walz's eight, each with the book's own words for it
  "constraints and boundaries": ["constraint", "boundary", "boundaries", "wall", "limit", "border", "edge"],
  "concealment and protection": ["concealment", "protection", "hide", "hidden", "cover", "shelter"],
  "opposition": ["opposition", "opponent", "enemy", "obstacle", "challenge", "conflict"],
  "orientation": ["orientation", "orient", "path", "way", "landmark", "map", "navigate", "maze"],
  "objective": ["objective", "goal", "target", "aim", "win"],
  "symbol": ["symbol", "symbolic", "sign", "meaning", "represent"],
  "reward": ["reward", "prize", "treasure", "bonus", "score"],
  "player creation": ["creation", "create", "build", "construct", "make"],
};
const LINK_WORDS = {                             // from Burgess's own glosses of his four types
  FOLLOWS: ["lead", "leads", "open", "opens", "enter", "move", "moves", "pass", "go", "climb", "reach", "push", "pull", "kick", "roll", "throw", "cause", "trigger"],
  CONTAINS: ["contain", "contains", "hold", "holds", "store", "inside", "enclose", "keep", "room", "space"],
  EXPRESSES: ["represent", "represents", "show", "signal", "express", "symbol", "sign", "say", "speak", "tell", "answer"],
  NEAR: ["like", "similar", "near", "resemble", "close", "adjacent"],
};
const sentences = t => t.split(/(?<=[.!?])\s+/).map(s => s.toLowerCase()).filter(s => s.length > 20);
const words = s => s.match(/[a-z]{3,}/g) ?? [];

export class FormLearner {
  constructor() { this.S = makeSwarm(96); this.dis = new DISEMINERFixed(); this.co = new Map(); }
  readBook(text) {
    const r = readFile(this.S, { text });                                         // AUTOLING across the swarm
    for (const s of sentences(text)) { const ws = [...new Set(words(s))];
      for (const a of ws) { const m = this.co.get(a) ?? this.co.set(a, new Map()).get(a); for (const b of ws) if (a !== b) m.set(b, (m.get(b) ?? 0) + 1); } }
    return { lines: r.lines, patterns: r.patterns, understood: +(r.understood * 100).toFixed(0) };
  }
  /** what the book says a form is for */
  profile(form) {
    // DISEMINER learns this form's companion links to the words that matter for forms (kept small so its closure stays fast)
    const vocab = new Set([...Object.values(FUNCTIONS).flat(), ...Object.values(LINK_WORDS).flat()]);
    this.dis = new DISEMINERFixed();
    this.dis.processText("", { dependencyLinks: [...(this.co.get(form) ?? new Map())].filter(([b]) => vocab.has(b)).map(([b, n]) => ({ from: form, to: b, isTransitive: false, frequency: n })) });
    const m = this.co.get(form) ?? new Map(), score = ws => ws.reduce((s, w) => s + (this.dis.inLinked(form, w) ? (m.get(w) ?? 0) : 0), 0);
    const fn = Object.entries(FUNCTIONS).map(([f, ws]) => [f, score(ws)]).sort((a, b) => b[1] - a[1]);
    const links = Object.entries(LINK_WORDS).map(([k, ws]) => [k, score(ws), ws.filter(w => this.dis.inLinked(form, w)).slice(0, 4)]).filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1]);
    return { form, seen: [...m.values()].length > 0, function: fn[0][1] > 0 ? fn[0][0] : null, links: links.map(([k, s, ev]) => ({ link: k, strength: s, because: ev })) };
  }
  /** Lewin: valence of a form for an agent = + / 0 / - from what the agent wants of that function */
  valence(profile, agentWants) { return cmp(agentWants[profile.function] ?? 0, 0); }
  /** a form instance keeps its links or not: missing ones are what to fill (same check as a dead button) */
  check(profile, instanceLinks) { return profile.links.filter(l => l.strength >= 2 && !instanceLinks.includes(l.link)).map(l => l.link); }
}

// ---- AutoNovel: what the swarm learned is told by the user's Klein computer (MESSY + the 1973 AutoNovel writer,
// vendor_synthia/klein-computer, unchanged), not by templates. Facts go into MESSY; AutoNovel writes them.
import { KleinComputer } from "./vendor_synthia/klein-computer/computer.browser.mjs";
const BOOT = "$LIMITS START=0W0D0H, END=99W0D0H;\n$NODES;\nSWARM 1 = 'SWARM';\n$RELATIONS;\nHOLD 3 0 = 'HOLD';\n$END;";
const FN_WORD = { "constraints and boundaries": "boundary", "concealment and protection": "protection", "opposition": "opposition", "orientation": "orientation",
                  "objective": "objective", "symbol": "symbol", "reward": "reward", "player creation": "creation" };
export function narrate(profiles, seed = 1973) {
  const kc = new KleinComputer({ seed }).boot(BOOT), ids = new Map();
  const atom = (word, type = "N", grammar = 1) => { const key = (type + word).toUpperCase().replace(/[^A-Z]/g, "").slice(0, 8);   // MESSY keeps 8 characters
    if (!ids.has(key)) ids.set(key, kc.intake(key, { type, grammar, words: [word] })); return ids.get(key); };
  const SERVE = atom("serve", "R", 3);
  // Burgess's own glosses give the verb when the book's evidence word is not itself a verb; each link type has its object
  const GLOSS = { FOLLOWS: "lead", CONTAINS: "hold", EXPRESSES: "show", NEAR: "resemble" }, OBJ = { FOLLOWS: "way", CONTAINS: "thing", EXPRESSES: "meaning", NEAR: "place" };
  const VERBS = new Set(["open", "move", "lead", "enter", "pass", "climb", "push", "pull", "roll", "cause", "hold", "contain", "store", "keep", "show", "represent", "signal", "express", "resemble"]);
  for (const p of profiles) { if (!p.seen) continue; const F = atom(p.form);
    if (p.function) kc.tell(F, SERVE, atom(FN_WORD[p.function]));
    for (const l of p.links.filter(l => l.strength >= 2)) { const ev = l.because.map(w => w.replace(/s$/, "")).find(w => VERBS.has(w)) ?? GLOSS[l.link];
      kc.tell(F, atom(ev, "R", 3), atom(OBJ[l.link])); } }
  return kc.write().map(p => p.text).join(" ");
}

// ---- the PARAPHRASER is the right tool for telling what was learned from a source (user, Dec 4): their own
// OutlineParaphraserAutomaton (Generative-address-system src/klein-source-tools.mjs, from klein_outline_paraphraser.pdf,
// copied unchanged with its dependencies into vendor_klein/gas). It realizes source triples, keeps every clause whole
// and reports coverage. AutoNovel (narrate above) stays for telling what HAPPENS over time.
import { OutlineParaphraserAutomaton } from "./vendor_klein/gas/src/klein-source-tools.mjs";
const PRESENT = { FOLLOWS: "leads to", CONTAINS: "holds", EXPRESSES: "shows", NEAR: "resembles" };
const OBJECT = { FOLLOWS: "a way", CONTAINS: "things", EXPRESSES: "a meaning", NEAR: "other places" };
export function triplesOf(profiles) {
  const out = []; let time = 0;
  for (const p of profiles) { if (!p.seen) continue;
    if (p.function) out.push({ subject: "a " + p.form, relation: "serves", object: FN_WORD[p.function], time: time++ });
    for (const l of p.links.filter(l => l.strength >= 2)) { const ev = l.because.map(w => w.replace(/s$/, "")).find(w => ["open", "move", "hold", "contain", "show", "lead", "enter", "climb", "push", "pull", "roll", "keep", "store", "represent"].includes(w));
      out.push({ subject: "a " + p.form, relation: ev ? ev + "s" : PRESENT[l.link], object: OBJECT[l.link], time: time++ }); } }
  return out;
}
export async function paraphrase(profiles, { mode = "chronological", entity } = {}) {
  const r = await new OutlineParaphraserAutomaton().run({ triples: triplesOf(profiles), mode, entity });
  return r.output;
}
