// gossip_recognize.mjs — the swarm works out together WHAT it is looking at, each part knowing only its own
// neighbourhood. Method of Badalov (UMD 2026): local features from the one-hop neighbourhood, then fixed-round
// gossip averaging between neighbours; afterwards every part can name the whole. Here the local "feature" is
// rule-based (no trained network): which of its neighbour links each taught thing has, read through DISEMINER-style
// link sets. Nobody ever holds the whole picture.
import { linksOf } from "./clarify.mjs";
export class Recognizer {
  constructor() { this.known = new Map(); }               // word -> set of its links (its part-word relations)
  learn(picture, W, H, word) { this.known.set(word, new Set(linksOf(picture, W, H).links.keys())); }
  recognize(picture, W, H, rounds = 12) {
    const { grid } = linksOf(picture, W, H), words = [...this.known.keys()], gh = grid.length, gw = grid[0].length;
    // local belief: how many of my own neighbour links each known thing has
    let belief = grid.map((row, y) => row.map((_, x) => {
      const mine = []; if (x + 1 < gw) mine.push(grid[y][x] + "|" + grid[y][x + 1] + "@right"); if (y + 1 < gh) mine.push(grid[y][x] + "|" + grid[y + 1][x] + "@below");
      const v = words.map(w => mine.filter(l => this.known.get(w).has(l)).length + 1e-3), s = v.reduce((a, b) => a + b, 0);
      return v.map(e => e / s); }));
    const vote = b => { const c = new Array(words.length).fill(0); b.flat().forEach(v => c[v.indexOf(Math.max(...v))]++); return c; };
    const before = vote(belief);
    for (let r = 0; r < rounds; r++)                     // gossip: average with my neighbours only
      belief = belief.map((row, y) => row.map((v, x) => { const nb = [[y, x], [y - 1, x], [y + 1, x], [y, x - 1], [y, x + 1]].filter(([j, i]) => j >= 0 && i >= 0 && j < gh && i < gw);
        return v.map((_, k) => nb.reduce((s, [j, i]) => s + belief[j][i][k], 0) / nb.length); }));
    const after = vote(belief), total = gh * gw;
    return { words, before: Object.fromEntries(words.map((w, i) => [w, before[i] / total])), after: Object.fromEntries(words.map((w, i) => [w, after[i] / total])) };
  }
}
