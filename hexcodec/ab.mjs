import * as L from "./hexmotion_lines.mjs";
import { psnr } from "./hexcodec.mjs";
const W = 64, H = 64, N = 12;
const disc = (x0, y0) => Array.from({ length: N }, (_, t) => { const cx = x0 + t * 4, cy = y0;
  return Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => Math.min(255, x * 2 + y + ((x - cx) ** 2 + (y - cy) ** 2 < 100 ? 180 : 0)))); });
const score = (pred, real) => pred.reduce((s, p, i) => s + psnr(real[i], p), 0) / pred.length;
// how many of the true moves (4,0) can each block even express with its own hexagram?
let can = 0, tot = 0; const f = disc(12, 32)[0];
for (let by = 0; by < 8; by++) for (let bx = 0; bx < 8; bx++) { const { hex } = L.blockHexagram(f, bx, by); tot++;
  for (let m = 0; m < 64; m++) { const [dx, dy] = L.moveFromLines(hex, m); if (dx === 4 && dy === 0) { can++; break; } } }
console.log(`blocks whose own lines can express the real move (+4,0): ${can}/${tot}`);
for (const t of [0, 200, 600]) {
  L.TEXTURE_MIN_SET?.(t);
}
