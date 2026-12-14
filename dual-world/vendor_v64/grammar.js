// grammar.js — the Unified Syntax Field (Celestial's core grammar). Punctuation is not decoration: every mark is an
// OPERATOR with a word equivalent and an ontological action. A sentence becomes a sequence of actions on an expression,
// and the expression's trail (every step, in order) is the event you can watch.
// Source: the user's "Unified Syntax Field (Full Integration)" and the Synthia computer spec (Transitioner/Collapse/
// Pulse/Flicker). Words in the table are the user's; nothing here assigns dimensions or meanings beyond that table.
export const OPERATORS = [
  { mark: "•", name: "Singularity", words: ["a", "one", "this potential"], act: "seed", about: "pre-collapse seed; infinite potential" },
  { mark: ".", name: "Transitioner", words: ["then", "so", "thus"], act: "descend", about: "step inward; descent into next chamber" },
  { mark: "°", name: "Collapse", words: ["at", "in", "to"], act: "anchor", about: "anchors potential into a coordinate; fixes a phase or state" },
  { mark: ":", name: "Portal", words: ["as", "into", "through"], act: "portal", about: "opens a threshold between chambers or modes" },
  { mark: ";", name: "Fork", words: ["or", "while", "meanwhile"], act: "fork", about: "divides into divergent, parallel streams" },
  { mark: ",", name: "Breath", words: ["and", "with"], act: "gather", about: "pause; gathers fragments before continuing" },
  { mark: "–", name: "Current", words: ["is", "are", "be"], act: "sustain", about: "span of continuity; steady-state being" },
  { mark: "′", name: "Pulse", words: ["by", "per"], act: "tick", about: "rhythmic tick; tempo and cadence" },
  { mark: "″", name: "Flicker", words: ["just", "yet"], act: "flicker", about: "micro-shift; instant transition" },
  { mark: "“”", name: "Container", words: ["the name of", "known as"], act: "seal", about: "seal of identity; holds a defined essence" },
  { mark: "()", name: "Cocoon", words: ["within", "becoming", "under"], act: "incubate", about: "incubation; protects metamorphosis" },
  { mark: "[]", name: "Index Gate", words: ["from", "where", "that which"], act: "lookup", about: "lookup key; recalls memory or source" },
  { mark: "{}", name: "Domain", words: ["of", "about", "regarding"], act: "scope", about: "field scope; local laws or logic boundary" },
  { mark: "/", name: "Blade", words: ["or else", "versus", "divide"], act: "cut", about: "cut, separation, decisive differentiation" },
  { mark: "\\", name: "Escape", words: ["except", "beyond", "aside from"], act: "escape", about: "sideways exit from a pattern" },
  { mark: "*", name: "Starburst", words: ["and also", "plus", "each"], act: "multiply", about: "expansion, multiplication" },
  { mark: "…", name: "Continuation", words: ["and then", "still", "to be continued"], act: "continue", about: "unfinished wave; temporal openness" },
  { mark: "=", name: "Mirror", words: ["the", "this", "that same"], act: "mirror", about: "reflective unification; two into one" },
  { mark: "→", name: "Vector", words: ["becomes", "leads to", "creates"], act: "vector", about: "direction of transformation; flow of creation" },
];
/** verb-field triad: the verbs of being arise from Mirror (recognition), Current (continuity), Vector (transformation) */
export const TRIAD = { recognition: "=", continuity: "–", transformation: "→" };

const OPEN = { "“": "“”", "(": "()", "[": "[]", "{": "{}" }, CLOSE = { "”": "“”", ")": "()", "]": "[]", "}": "{}" };
const byMark = Object.fromEntries(OPERATORS.map(o => [o.mark, o]));
const PHRASES = OPERATORS.flatMap(o => o.words.map(w => [w, o])).sort((a, b) => b[0].length - a[0].length);
const ALIASES = { "—": "–", "->": "→", "...": "…" };

/** symbols → tokens. Paired marks wrap their content; anything that is not an operator is a word (matter). */
export function tokenize(text) {
  const out = []; let i = 0, word = "";
  const flush = () => { if (word.trim()) out.push({ kind: "word", text: word.trim() }); word = ""; };
  while (i < text.length) {
    const two = text.slice(i, i + 3) === "..." ? "..." : text.slice(i, i + 2) === "->" ? "->" : null;
    const ch = two ? ALIASES[two] : (ALIASES[text[i]] && text[i] !== '"' ? ALIASES[text[i]] : text[i]); i += two ? two.length : 1;
    if (OPEN[ch]) { flush(); out.push({ kind: "open", op: byMark[OPEN[ch]] }); continue; }
    if (CLOSE[ch]) { flush(); out.push({ kind: "close", op: byMark[CLOSE[ch]] }); continue; }
    if (byMark[ch] && !(ch === "." && /\d/.test(text[i] ?? ""))) { flush(); out.push({ kind: "op", op: byMark[ch] }); continue; }
    word += ch;
  }
  flush(); return out;
}

/** words → symbols: the same field read from the other side ("a potential becomes the idea that is real" → • → = idea – real) */
export function fromWords(text) {
  let s = " " + text.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ") + " ";
  for (const [w, o] of PHRASES) if (o.mark.length === 1) s = s.replaceAll(` ${w} `, ` ${o.mark} `);
  return s.trim().replace(/\s+/g, " ");
}

/** run a sentence: each operator acts on an expression; returns the expression and its trail (the watchable event). */
// unit (optional): the reader's own address. Each Transitioner step carries that reader's color/tone/base (the old
// Sentence Engine: S_{k+1} = T_{C,T,B,c}(S_k)), so the same sentence unfolds differently for different units.
export function run(text, { at = null, unit = null } = {}) {
  const x = { potential: false, chamber: 0, anchor: null, threads: [[]], gathered: [], identity: null, scope: [], cocoon: 0, lookups: [], tempo: 0, flickers: 0, open: false, cuts: 0, escapes: 0, mult: 1, trail: [] };
  const T = () => x.threads.at(-1), say = (op, what) => x.trail.push({ op: op.name, mark: op.mark, what, chamber: x.chamber });
  const stack = [];
  for (const t of tokenize(text)) {
    if (t.kind === "word") { const ctx = stack.at(-1); if (ctx?.act === "seal") x.identity = t.text; else if (ctx?.act === "lookup") x.lookups.push(t.text); else if (ctx?.act === "scope") x.scope.push(t.text); T().push(t.text); x.trail.push({ op: "matter", what: t.text, chamber: x.chamber }); continue; }
    if (t.kind === "open") { stack.push(t.op); if (t.op.act === "incubate") x.cocoon++; say(t.op, "opens"); continue; }
    if (t.kind === "close") { stack.pop(); if (t.op.act === "incubate") x.cocoon--; say(t.op, "closes"); continue; }
    const o = t.op;
    switch (o.act) {
      case "seed": x.potential = true; say(o, "potential seeded"); break;
      case "descend": x.chamber++; say(o, "into chamber " + x.chamber); if (unit) Object.assign(x.trail.at(-1), { color: unit.color, tone: unit.tone, base: unit.base, condition: T().at(-1) ?? null }); break;
      case "anchor": x.anchor = at ?? { chamber: x.chamber, after: T().at(-1) ?? null }; x.potential = false; say(o, "anchored"); break;
      case "portal": x.open = true; say(o, "threshold open"); break;
      case "fork": x.threads.push([]); say(o, "stream " + x.threads.length); break;
      case "gather": x.gathered.push(...T()); say(o, "gathered " + T().length); break;
      case "sustain": say(o, "continues"); break;
      case "tick": x.tempo++; say(o, "tick " + x.tempo); break;
      case "flicker": x.flickers++; say(o, "flicker"); break;
      case "cut": x.cuts++; x.threads.push([]); say(o, "cut"); break;
      case "escape": x.escapes++; say(o, "sideways exit"); break;
      case "multiply": x.mult *= 2; say(o, "x" + x.mult); break;
      case "continue": x.open = true; say(o, "left open"); break;
      case "mirror": say(o, "recognised as one"); break;
      case "vector": say(o, "becomes"); break;
    }
  }
  return x;
}
