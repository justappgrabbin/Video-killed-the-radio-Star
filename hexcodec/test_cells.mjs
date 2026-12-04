import fs from "fs";
import { paint, PlaceMemory, OPT, psnrOf } from "./swarm_art.mjs";
import { iterate } from "./cell_iterate.mjs";
const d=JSON.parse(fs.readFileSync("dragon_frames.json"));const W=64,H=48;
const target=f=>Array.from({length:H},(_,y)=>Array.from({length:W},(_,x)=>{const sx=Math.floor(x*d.W/W),sy=Math.floor(y*d.H/H);return [0,1,2].map(k=>d.raw[f][k][sy][sx]);}));
const B=target(40);
for (const sizes of [false, true]) {
  OPT.sizes = sizes; const r = paint(B, W, H); let c = r.canvas, line = `${sizes ? "five sizes" : "one size  "}: painted ${psnrOf(c, B, W, H).toFixed(1)} dB`;
  for (let i = 1; i <= 6; i++) { const it = iterate(c, W, H, 0.5, sizes ? r.layerMap : null); c = it.canvas; if (i === 1 || i === 3 || i === 6) line += ` -> after ${i} iteration${i > 1 ? "s" : ""} ${psnrOf(c, B, W, H).toFixed(1)} dB (${it.changed} changed)`; }
  console.log(line);
}
