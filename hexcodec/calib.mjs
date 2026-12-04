import fs from "fs";
import { paint, PlaceMemory, P, OPT } from "./swarm_art.mjs";
const d=JSON.parse(fs.readFileSync("dragon_frames.json"));const W=64,H=48;
const target=f=>Array.from({length:H},(_,y)=>Array.from({length:W},(_,x)=>{const sx=Math.floor(x*d.W/W),sy=Math.floor(y*d.H/H);return [0,1,2].map(k=>d.raw[f][k][sy][sx]);}));
const A=target(14),B=target(40); const out={W,H,B};
for (const [name, sizes, rel] of [["one size (before)", false, false], ["five sizes, BHANTUGH layers", true, false], ["five sizes + moving survival bar", true, true]]) {
  OPT.sizes = sizes; P.relativeThreshold = rel;
  const mem = new PlaceMemory(); paint(A, W, H, { memory: mem });
  const b0 = paint(B, W, H), b1 = paint(B, W, H, { memory: mem, recallStart: true });
  const last = c => c.curve.length ? c.curve[c.curve.length - 1] : { psnr: 0, agents: 0 };
  console.log(`${name.padEnd(34)} no memory ${last(b0).psnr.toFixed(1)} dB | with memory ${last(b1).psnr.toFixed(1)} dB`);
  out[name] = b1.canvas;
}
fs.writeFileSync("swarm_art_sizes.json", JSON.stringify(out));
