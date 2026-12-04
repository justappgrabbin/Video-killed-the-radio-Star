// clarify.mjs — build, then ITERATE to make it clearer, with DISEMINER judging what makes sense.
// DISEMINER is the user's own engine (Klein, Lieman, Lindstrom 1968), copied unchanged into vendor_klein/.
//   TEACH   : the picture is read into words for its parts (colour classes) and the dependency links between
//             neighbouring parts (what sits to the right of / below what). DISEMINER learns those links and
//             computes its closure M (Warshall), as in the paper.
//             The recollection is kept at every layer: Unicode (8), transliteration (4), NATO (2) — broad to fine.
//   BUILD   : start from the broadest recollection, paint it, read the result back into words and links,
//             and ask DISEMINER for each link: is this plausible (is it in M)? Where it is not, the next pass takes
//             that area from the next finer layer of memory. Repeat until DISEMINER finds nothing implausible
//             or the finest layer is used.
import { DISEMINERFixed } from "./vendor_klein/diseminer-engine.fixed.js";
import { paint, PlaceMemory } from "./swarm_art.mjs";

export const LEVELS = [8, 4, 2, 1];   // Evolution keeps memory on every level: Unicode, transliteration, NATO, binary

/** colour -> word (rule, not a table of pictures) */
export function word(c) {
  const [r, g, b] = c, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, sat = mx - mn;
  if (l < 45) return "dark"; if (sat < 30) return l > 170 ? "pale" : "grey";
  if (r >= g && r >= b) return g > r * 0.75 ? "yellow" : g > r * 0.45 ? "orange" : "red";
  if (b >= r && b >= g) return r > b * 0.7 ? "purple" : "blue";
  return "green";
}
function cells(pic, W, H, size) {
  const out = []; for (let cy = 0; cy < H / size; cy++) { const row = [];
    for (let cx = 0; cx < W / size; cx++) { const s = [0, 0, 0]; let n = 0;
      for (let y = cy * size; y < (cy + 1) * size; y++) for (let x = cx * size; x < (cx + 1) * size; x++) { for (let k = 0; k < 3; k++) s[k] += pic[y][x][k]; n++; }
      row.push(s.map(v => v / n)); } out.push(row); }
  return out;
}
/** the picture as dependency links between parts: X -> Y@right, X -> Y@below */
export function linksOf(pic, W, H, size = 2) {
  const g = cells(pic, W, H, size).map(r => r.map(word)), links = new Map();
  for (let y = 0; y < g.length; y++) for (let x = 0; x < g[0].length; x++) {
    if (x + 1 < g[0].length) { const k = g[y][x] + "|" + g[y][x + 1] + "@right"; links.set(k, (links.get(k) ?? 0) + 1); }
    if (y + 1 < g.length) { const k = g[y][x] + "|" + g[y + 1][x] + "@below"; links.set(k, (links.get(k) ?? 0) + 1); }
  }
  return { grid: g, links };
}

export class Clarifier {
  constructor(W, H) { this.W = W; this.H = H; this.memory = new PlaceMemory(); this.recall = new Map(); this.dis = new DISEMINERFixed(); this.memGrid = new Map(); }
  teach(picture, words) {
    const { W, H } = this;
    paint(picture, W, H, { memory: this.memory, words });
    const { links } = linksOf(picture, W, H);
    this.dis.processText(words.join(" "), { dependencyLinks: [...links].map(([k, f]) => { const [from, to] = k.split("|"); return { from, to, isTransitive: false, frequency: 1 }; }) });
    // each level remembers ONLY ITS PART IN THE WHOLE: the broadest level keeps the layout; every finer level keeps
    // just what it adds to the level above (its difference), and only where that difference is real. Flat Space
    // adds nothing at the fine levels, so the fine levels remember nothing there.
    const full = Object.fromEntries(LEVELS.map(s => [s, cells(picture, W, H, s)])), parts = {};
    let stored = full[LEVELS[0]].flat().length, wouldBe = LEVELS.reduce((n, s) => n + full[s].flat().length, 0);
    for (let i = 1; i < LEVELS.length; i++) {
      const s = LEVELS[i], up = LEVELS[i - 1], part = new Map();
      for (let y = 0; y < H / s; y++) for (let x = 0; x < W / s; x++) {
        const above = full[up][Math.floor(y * s / up)][Math.floor(x * s / up)], d = full[s][y][x].map((v, k) => v - above[k]);
        if (Math.abs(d[0]) + Math.abs(d[1]) + Math.abs(d[2]) > 6) { part.set(y * 1000 + x, d); stored++; }
      }
      parts[s] = part;
    }
    for (const w of words) { this.recall.set(w, { base: full[LEVELS[0]], parts }); this.memGrid.set(w, linksOf(picture, W, H).grid); }
    this.storage = { stored, wouldBe };
  }
  plausible(a, b) { return this.dis.inLinked(a, b); }
  build(words, { log = () => {} } = {}) {
    const { W, H } = this, unknown = words.filter(w => !this.recall.has(w));
    if (unknown.length) return { ok: false, say: `I have not been shown ${unknown.join(", ")} yet.` };
    const rec = this.recall.get(words[words.length - 1]);
    const levelAt = Array.from({ length: H / 2 }, () => new Array(W / 2).fill(0));   // which memory layer each area uses
    const passes = [];
    for (let pass = 0; pass < LEVELS.length + 2; pass++) {
      const guide = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => {   // the whole = each level's part added together
        const deepest = levelAt[y >> 1][x >> 1]; let c = rec.base[Math.floor(y / LEVELS[0])][Math.floor(x / LEVELS[0])].slice();
        for (let i = 1; i <= deepest; i++) { const s = LEVELS[i], d = rec.parts[s].get(Math.floor(y / s) * 1000 + Math.floor(x / s)); if (d) c = c.map((v, k) => v + d[k]); }
        return c; }));
      const pic = paint(guide, W, H, { memory: this.memory, recallStart: true, words }).canvas;
      const { grid } = linksOf(pic, W, H), memGrid = this.memGrid.get(words[words.length - 1]);
      let bad = 0;
      for (let y = 0; y < grid.length; y++) for (let x = 0; x < grid[0].length; x++) {
        // two questions to DISEMINER, as in the paper: is what I built plausible (in M)? and are all the links this
        // thing should have here present (allLinksTrue on the links remembered at this place)?
        const built = [], want = [];
        if (x + 1 < grid[0].length) { built.push([grid[y][x], grid[y][x + 1] + "@right"]); want.push([memGrid[y][x], memGrid[y][x + 1] + "@right"]); }
        if (y + 1 < grid.length) { built.push([grid[y][x], grid[y + 1][x] + "@below"]); want.push([memGrid[y][x], memGrid[y + 1][x] + "@below"]); }
        const plausibleHere = built.every(([a, b]) => this.plausible(a, b));
        const missing = this.dis.allLinksTrue(want).possible && want.some(([a, b], i) => a !== built[i][0] || b !== built[i][1]);
        const ok = plausibleHere && !missing;
        if (!ok) { bad++; for (const [yy, xx] of [[y, x], [y, x + 1], [y + 1, x]]) if (levelAt[yy]?.[xx] !== undefined && levelAt[yy][xx] < LEVELS.length - 1) levelAt[yy][xx]++; }
      }
      passes.push({ pic, implausible: bad, layers: LEVELS.map((_, i) => levelAt.flat().filter(v => v === i).length) });
      log(`  pass ${pass + 1}: DISEMINER finds ${bad} implausible links; areas on layers 8/4/2/1: ${passes.at(-1).layers.join("/")}`);
      if (!bad) break;
    }
    return { ok: true, passes };
  }
}
