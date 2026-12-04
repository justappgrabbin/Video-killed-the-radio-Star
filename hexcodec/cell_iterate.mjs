// cell_iterate.mjs — the cells iterate their own states from their neighbours (a cellular automaton, rules only).
// Each cell compares itself with its 4 neighbours per channel using the ternary comparison (+ / 0 / -).
//   - if the neighbours agree with each other (Space: flat, no texture) and the cell sticks out from all of them
//     in the same direction, it is noise: it moves toward them
//   - if the neighbours disagree among themselves, the cell is on an edge: it keeps its state
// Nothing here knows what the picture should be.
import { cmp } from "./hexternary.mjs";
const TOL = 12;                                       // within this, two colours read as 0 (equal)
const t3 = (a, b) => Math.abs(a - b) <= TOL ? 0 : cmp(a, b);
export function iterate(canvas, W, H, rate = 0.5, layerMap = null, minLayer = 3) {
  // with layerMap: only cells painted by the broad layers (transliteration, Unicode = Space) iterate; cells painted by
  // binary / ASCII / NATO particles are intended detail and keep their state
  const out = canvas.map(r => r.map(c => c.slice()));
  let changed = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (layerMap && layerMap[y][x] < minLayer) continue;
    const nb = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].filter(([i, j]) => i >= 0 && j >= 0 && i < W && j < H).map(([i, j]) => canvas[j][i]);
    for (let k = 0; k < 3; k++) {
      const me = canvas[y][x][k], vals = nb.map(c => c[k]);
      const agree = Math.max(...vals) - Math.min(...vals) <= 2 * TOL;                 // neighbours read as one (Space)
      const signs = vals.map(v => t3(me, v));
      if (agree && (signs.every(s => s > 0) || signs.every(s => s < 0))) {           // sticks out the same way from all
        const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
        out[y][x][k] = me + (mean - me) * rate; changed++;
      }
    }
  }
  return { canvas: out, changed };
}
