import { orientCoeffs, orientBlock, NAMES } from "./hexorient.mjs";
import { blockTransform } from "./hexcodec.mjs";
import * as L from "./hexmotion_lines.mjs";
import { kleinCorrect } from "./hexklein_correct.mjs";
import { psnr } from "./hexcodec.mjs";
// orientation check: coefficient version must equal transforming the turned pixels, for random blocks
let ok = true;
for (let n = 0; n < 200; n++) { const b = Array.from({ length: 8 }, () => Array.from({ length: 8 }, () => Math.floor(Math.random() * 256)));
  const c = blockTransform(b); for (let o = 0; o < 8; o++) if (JSON.stringify(orientCoeffs(c, o)) !== JSON.stringify(blockTransform(orientBlock(b, o)))) { ok = false; console.log("mismatch", NAMES[o]); } }
console.log("8 orientations on hexagram coefficients match turning the pixels (200 random blocks):", ok ? "PASS" : "FAIL");

const W = 64, H = 64, N = 12;
const disc = (x0, y0) => Array.from({ length: N }, (_, t) => { const cx = x0 + t * 4, cy = y0;
  return Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => Math.min(255, x * 2 + y + ((x - cx) ** 2 + (y - cy) ** 2 < 100 ? 180 : 0)))); });
const score = (fr, v) => fr.reduce((s, p, i) => s + psnr(v[i + 1], p), 0) / fr.length;
for (const [name, train, test] of [["A. same row, new start", [[12, 32]], [20, 32]], ["B. new row never seen", [[12, 32]], [12, 16]],
  ["C. two rows trained, third tested", [[12, 32], [12, 16]], [12, 48]], ["D. row not on the block grid", [[12, 32], [12, 16]], [12, 41]]]) {
  const v = disc(...test);
  const a = new L.LineMemory(); train.forEach(s => L.watchVideo(a, disc(...s)));
  const b = new L.LineMemory(); train.forEach(s => L.watchVideo(b, disc(...s)));
  const before = score(L.rollout(a, v[0], N - 1).frames, v);
  L.selfCorrect(a, v); const old = score(L.rollout(a, v[0], N - 1).frames, v);
  console.log(`${name}\n  before ${before.toFixed(1)} | old self-correction ${old.toFixed(1)} dB`);
  const r = kleinCorrect(b, v, { log: s => console.log(s) });
  console.log(`  Klein self-correction ${r.best.toFixed(1)} dB (kept ${r.kept}, refused ${r.refused}, recycles ${r.recycles})`);
}
