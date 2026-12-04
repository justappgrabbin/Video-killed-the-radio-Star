import fs from "fs";
import { Recognizer } from "./gossip_recognize.mjs";
const W = 64, H = 48, d = JSON.parse(fs.readFileSync("dragon_frames.json"));
const frame = f => Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => [0, 1, 2].map(k => d.raw[f][k][Math.floor(y * d.H / H)][Math.floor(x * d.W / W)])));
const sunset = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => Math.hypot(x - 44, y - 14) < 8 ? [255, 190, 60] : y >= 32 ? (((x >> 3) + (y >> 3)) & 1 ? [70, 60, 50] : [40, 90, 40]) : [30 + y * 2, 20 + y, 140 - y]));
const R = new Recognizer(); R.learn(frame(14), W, H, "dragon"); R.learn(sunset, W, H, "sunset");
const pct = o => Object.entries(o).map(([w, v]) => `${w} ${(v * 100).toFixed(0)}%`).join(", ");
for (const [name, pic] of [["a dragon frame it was NOT shown (camera moved)", frame(40)], ["the sunset scene", sunset]]) {
  const r = R.recognize(pic, W, H);
  console.log(`${name}\n  each part alone: ${pct(r.before)}\n  after gossip:    ${pct(r.after)}`);
}
