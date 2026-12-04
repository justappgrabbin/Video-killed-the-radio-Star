import * as V from "./hexmotion.mjs";
import * as L from "./hexmotion_lines.mjs";
import { psnr } from "./hexcodec.mjs";
const W = 64, H = 64, N = 12;
const disc = (x0, y0) => Array.from({ length: N }, (_, t) => { const cx = x0 + t * 4, cy = y0;
  return Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => Math.min(255, x * 2 + y + ((x - cx) ** 2 + (y - cy) ** 2 < 100 ? 180 : 0)))); });
const score = (pred, real) => pred.reduce((s, p, i) => s + psnr(real[i], p), 0) / pred.length;
const cases = [["A. same row, new start", [[12, 32]], [20, 32]], ["B. new row never seen", [[12, 32]], [12, 16]],
  ["C. two rows trained, third tested", [[12, 32], [12, 16]], [12, 48]], ["D. row not on the block grid", [[12, 32], [12, 16]], [12, 41]]];
for (const [name, train, test] of cases) {
  const v = disc(...test), frozen = score(Array(N - 1).fill(v[0]), v.slice(1));
  const mv = new V.MotionMemory(); train.forEach(s => V.watchVideo(mv, disc(...s)));
  const ml = new L.LineMemory(); let skipped = 0; train.forEach(s => skipped += L.watchVideo(ml, disc(...s)));
  let rv = V.rollout(mv, v[0], N - 1), rl = L.rollout(ml, v[0], N - 1);
  const c1 = L.selfCorrect(ml, v); const rl2 = L.rollout(ml, v[0], N - 1);
  console.log(`${name}\n  frozen ${frozen.toFixed(1)} | vector moves ${score(rv.frames, v.slice(1)).toFixed(1)} | changing lines + Space ${score(rl.frames, v.slice(1)).toFixed(1)} dB` +
    ` -> after self-correction ${score(rl2.frames, v.slice(1)).toFixed(1)} dB (${c1} corrections)\n  Space blocks: skipped in learning ${skipped}, derived in playback ${rl.space}/${64 * (N - 1)}, memory ${ml.entries.length} vs ${mv.entries.length}`);
}
