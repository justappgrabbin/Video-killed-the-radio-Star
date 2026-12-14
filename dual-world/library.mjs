// library.mjs — the swarm reaches the library by itself (RAG: Wikimedia, arXiv, GitHub), through 6-1 doors only.
// Brought over from r65 ato_layers.js (Dec 13-14 2026): the door rules, LIBRARY, defaultFetch, the reach-when-hungry
// loop and message passing are copied as they were. Only the wiring to this swarm changed (marked):
//   - units here live on a 400x400 field, so r65's touch radius 0.35 becomes 0.35 * 400                  [scale only]
//   - r65 counted hunger from chains that made nothing new; this swarm's failed meets are its met-and-failed
//     (lastMeet < 0, addressed_swarm.mjs), so a unit gets hungry after 5 failed meets in a row   [closest understanding]
//   - words come in through say() (everything said is heard; nothing is a command)
// Rules (user, Dec 13): lookups travel only through a 6 followed by a 1 in the reading direction; a 1-6 becomes a 6-1
// when the frame turns; frames: Being 0°, then +45° per step in singularity order Being, Movement, Space, Design,
// Evolution [closest understanding]; 0° reads down line→color→tone→base, 180° reads up, 90° the same field of a
// touching unit, 45°/135° the diagonals. Which library it reaches for is learned (what brought something back).

// ---- doors (r65, unchanged)
const STACK = ["line", "color", "tone", "base"];
const is61 = (x, y) => x === 6 && y === 1;
export function innerDoors(address, angle) {
  const s = STACK.map(k => address[k]); if (angle === 180) s.reverse();
  if (angle !== 0 && angle !== 180) return [];
  const out = []; for (let i = 0; i + 1 < s.length; i++) if (is61(s[i], s[i + 1])) out.push(i); return out;
}
export function doorBetween(a, b, angle) {
  const A = STACK.map(k => a[k]), B = STACK.map(k => b[k]);
  if (angle === 90) return A.some((x, i) => is61(x, B[i]));
  if (angle === 45) return A.some((x, i) => i + 1 < B.length && is61(x, B[i + 1]));
  if (angle === 135) return A.some((x, i) => i > 0 && is61(x, B[i - 1]));
  return innerDoors(a, angle).length > 0;
}
export const DIM_OF_BASE = { 1: "Movement", 2: "Evolution", 3: "Being", 4: "Design", 5: "Space" };
export const FRAME_ORDER = ["Being", "Movement", "Space", "Design", "Evolution"];   // closest understanding
export const angleOf = dim => 45 * FRAME_ORDER.indexOf(dim);

// ---- library (r65, unchanged)
export const LIBRARY = {
  wikimedia: q => `https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&origin=*&srlimit=3&srsearch=${encodeURIComponent(q)}`,
  arxiv: q => `https://export.arxiv.org/api/query?max_results=3&search_query=all:${encodeURIComponent(q)}`,
  github: q => `https://api.github.com/search/repositories?per_page=3&q=${encodeURIComponent(q)}`,
};
export async function defaultFetch(source, q) {
  const r = await fetch(LIBRARY[source](q)); const text = await r.text();
  if (!r.ok) throw Error(source + " " + r.status);
  if (source === "wikimedia") return JSON.parse(text).query.search.map(s => s.title);
  if (source === "github") return JSON.parse(text).items.map(i => i.full_name + ": " + (i.description ?? ""));
  return [...text.matchAll(/<title>([\s\S]*?)<\/title>/g)].slice(1).map(m => m[1].replace(/\s+/g, " ").trim());
}

export function attachLibrary(S, { radius = 0.35 * 400, fetcher = defaultFetch } = {}) {
  const log = [], messages = [], heard = [], asked = new Set(), worth = { wikimedia: 1, arxiv: 1, github: 1 };
  const frameOf = u => angleOf(DIM_OF_BASE[u.address.base] ?? "Space");
  const ready = u => { u.library ??= []; u.heardIds ??= new Set(); };
  const near = (a, b) => a !== b && Math.hypot(a.x - b.x, a.y - b.y) <= radius;
  let reaching = false, seed = 7;
  const pickSource = () => { seed = (seed * 1664525 + 1013904223) >>> 0; let r = seed / 2 ** 32 * Object.values(worth).reduce((a, b) => a + b, 0);
    for (const [k, w] of Object.entries(worth)) { if ((r -= w) < 0) return k; } return "wikimedia"; };
  function hear(text) { for (const w of String(text).toLowerCase().match(/[a-z][a-z'-]{3,}/g) ?? []) if (!heard.includes(w)) heard.push(w); }
  const hasDoor = u => innerDoors(u.address, frameOf(u)).length || S.units.some(v => near(u, v) && doorBetween(u.address, v.address, frameOf(u)));
  function reachIfHungry() {
    if (reaching) return;
    const todo = heard.filter(w => !asked.has(w)); if (!todo.length) return;
    const u = S.units.find(u => (u.hunger ?? 0) >= 5 && hasDoor(u)); if (!u) return;
    ready(u);
    const q = todo[todo.length - 1], source = pickSource(); asked.add(q); reaching = true;
    fetcher(source, q).then(found => {
      worth[source] += found.length ? 1 : 0;
      const msg = { id: messages.length, q, source, found, origin: u.id, t: S.t, self: true };
      messages.push(msg); u.library.push(msg); u.heardIds.add(msg.id); u.hunger = 0;
      for (const f of found) hear(f);
      log.push({ t: S.t, kind: "reached", source, q, at: u.id, n: found.length });
    }).catch(e => { worth[source] = Math.max(0.2, worth[source] - 0.5); log.push({ t: S.t, kind: "library-failed", source, q, why: e.message }); })
      .finally(() => { reaching = false; });
  }
  function passMessages() {
    let moved = 0;
    for (const a of S.units) { ready(a); for (const m of a.library) for (const b of S.units) {
      ready(b); if (b === a || b.heardIds.has(m.id) || !near(a, b)) continue;
      if (!doorBetween(a.address, b.address, frameOf(a))) continue;
      b.library.push(m); b.heardIds.add(m.id); moved++;
    } }
    return moved;
  }
  // wiring to this swarm: hunger from failed meets; everything said is heard
  const step0 = S.step.bind(S);
  S.step = (...args) => {
    const r = step0(...args);
    for (const u of S.units) if (u.lastMeet !== undefined && u._meetSeen !== S.t) { u._meetSeen = S.t;
      u.hunger = u.lastMeet < 0 ? (u.hunger ?? 0) + 1 : 0; u.lastMeet = undefined; }
    reachIfHungry(); if (messages.length) passMessages();
    return r;
  };
  const say0 = S.say?.bind(S);
  if (say0) S.say = (words, mode) => { hear(typeof words === "string" ? words : JSON.stringify(words)); return say0(words, mode); };
  S.library = { hear, heard, worth, messages, log, passMessages, reachIfHungry, hasDoor };
  return S.library;
}
