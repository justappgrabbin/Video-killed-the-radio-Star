import { MotionMemory, watchVideo, rollout, selfCorrect } from "./hexmotion.mjs";
import { psnr } from "./hexcodec.mjs";
const W = 64, H = 64, N = 12;
const disc = (x0, y0) => Array.from({ length: N }, (_, t) => { const cx = x0 + t * 4, cy = y0;
  return Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => Math.min(255, x * 2 + y + ((x - cx) ** 2 + (y - cy) ** 2 < 100 ? 180 : 0)))); });
const score = (pred, real) => pred.reduce((s, p, i) => s + psnr(real[i], p), 0) / pred.length;
function run(name, train, test) {
  const mem = new MotionMemory(); train.forEach(s => watchVideo(mem, disc(...s)));
  const v = disc(...test), frozen = score(Array(N - 1).fill(v[0]), v.slice(1));
  let r = rollout(mem, v[0], N - 1);
  console.log(`${name}\n  frozen ${frozen.toFixed(1)} dB | learned ${score(r.frames, v.slice(1)).toFixed(1)} dB | recognised ${r.known}/${64 * (N - 1)} | memory ${mem.entries.length}`);
  for (let k = 1; k <= 2; k++) { const added = selfCorrect(mem, v); r = rollout(mem, v[0], N - 1);
    console.log(`  self-correction ${k}: ${score(r.frames, v.slice(1)).toFixed(1)} dB (${added} corrections)`); }
  return r.frames;
}
run("A. same row, new start", [[12, 32]], [20, 32]);
run("B. new row never seen", [[12, 32]], [12, 16]);
run("C. two rows trained, third tested", [[12, 32], [12, 16]], [12, 48]);
run("D. not block-aligned row", [[12, 32], [12, 16]], [12, 41]);
