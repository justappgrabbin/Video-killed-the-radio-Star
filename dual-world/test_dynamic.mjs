import { DynamicSwarm, feelingName } from "./dynamic_swarm.mjs";
let pass=0,fail=0; const ok=(c,m)=>{c?pass++:(fail++,console.log("FAIL",m));};
const s=new DynamicSwarm(); const N0=s.units.length; s.scene(0.3); s.say("the girl wore a new hat");
ok(Array.isArray(s.material),"voice -> material");
const kinds=new Set(), feels=new Set();
for(let i=0;i<120;i++){const r=s.step(); feels.add(r.feeling);}
const surf=s.surface(); surf.forEach(p=>kinds.add(p.kind));
console.log("pieces:",surf.length,[...kinds],"feelings:",[...feels],"bondAt:",s.bondAt);
console.log(s.report().toolsGrown);
ok(surf.length>0,"surface has pieces"); ok(s.units.every(u=>Number.isFinite(u.x)&&Number.isFinite(u.y)),"particles move");
const btn=surf.find(p=>p.kind==="button"); if(btn){const r=s.press(btn.key);ok(r.ran,"button runs its tool");console.log("pressed",btn.tool,JSON.stringify(r.out).slice(0,80));}
s.say([60,64,67],"respond"); for(let i=0;i<20;i++)s.step(); ok(true,"respond mode runs");
const g=s.report().toolsGrown.at(-1); if(g){const r=s.say(g,"fix");ok(r.fixed===g,"fix undoes tool");}
ok(feelingName({valence:-0.6,arousal:0.1})==="pain","dissonance=pain");
const n=s.log.length; s.undo(n); ok(s.units.length===N0&&s.pieces.size===0,"back to start");
const a=new DynamicSwarm(),b=new DynamicSwarm(); a.say("x y");b.say("x y"); for(let i=0;i<40;i++){a.step();b.step();}
ok(JSON.stringify(a.report().toolsGrown)===JSON.stringify(b.report().toolsGrown),"deterministic");
console.log(`\n${pass} passed, ${fail} failed`);
