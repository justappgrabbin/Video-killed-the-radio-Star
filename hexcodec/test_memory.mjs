import * as L from "./hexmotion_lines.mjs";
import { saveMemory, loadMemory, speed } from "./engine_wire.mjs";
const W=64,H=64,N=12;const disc=(x0,y0)=>Array.from({length:N},(_,t)=>{const cx=x0+t*4,cy=y0;return Array.from({length:H},(_,y)=>Array.from({length:W},(_,x)=>Math.min(255,x*2+y+((x-cx)**2+(y-cy)**2<100?180:0))));});
const m=new L.LineMemory();L.watchVideo(m,disc(12,32));saveMemory(m,"evolution_memory.json");
const m2=loadMemory(L.LineMemory,"evolution_memory.json");const v=disc(20,32);
const a=JSON.stringify(L.rollout(m,v[0],N-1).frames),b=JSON.stringify(L.rollout(m2,v[0],N-1).frames);
console.log("memory saved and reloaded, same predictions:",a===b?"PASS":"FAIL",`(${m2.entries.length} situations)`);
console.log("speed at z=2, base 3:",speed({energy:100,matter:1,base:3,z:2}).toFixed(2),"| heavy body:",speed({energy:2,matter:4,base:3,z:2}).toFixed(2),"| light body:",speed({energy:2,matter:1,base:3,z:2}).toFixed(2));
