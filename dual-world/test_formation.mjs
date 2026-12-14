import { DualSwarm } from "./formation.mjs";
let pass=0,fail=0; const ok=(c,m)=>{c?pass++:(fail++,console.log("FAIL",m));};
const d=new DualSwarm(); console.log("bridged",d.bridged.length,"skipped",d.skipped.length); console.log(d.bridged.map(b=>`${b.id}:${b.in}->${b.out}`).join("  "));
const cases=[["give me the words","the girl wore a new hat"],["make music","C4 E4 G4"],["a number from this melody","C4 E4 G4"],["make a video",["1100","1010","0110"]],["picture",[[0,32,64,96,128,160,192,224],[0,32,64,96,128,160,192,224],[0,32,64,96,128,160,192,224],[0,32,64,96,128,160,192,224],[0,32,64,96,128,160,192,224],[0,32,64,96,128,160,192,224],[0,32,64,96,128,160,192,224],[0,32,64,96,128,160,192,224]]],["bits please",[[1,0,1],[1,1,0]]],["make me an interface","x"],["dance"]];
for(const [q,m] of cases){const r=m===undefined?d.request(q):d.request(q,m);console.log(`\n"${q}" -> ${r.goalType} ${r.status} steps=${r.steps}`, r.formation?`${r.formation.label} = ${JSON.stringify(r.formation.value).slice(0,70)}`:r.missing.slice(0,3).join(" | "));}
const f=d.requests.find(r=>r.formation?.id); ok(!!f,"some formation formed");
if(f){const tr=d.trace(f.formation,Object.fromEntries(f.inputs.filter(t=>t.id in f.formation.inputs).map(t=>[t.id,t.value]))); ok(tr.every(s=>s.ok),"trace reruns"); ok(JSON.stringify(tr.at(-1)?.value)===JSON.stringify(f.formation.value),"trace = result");}
ok(d.formations().length>0,"formations retained"); ok(d.rt.registry.has("cluster."+d.formations()[0].id.split(".").at(-1)),"formation became a primitive");
ok(d.requests.at(-1).status==="formed from what it learned","unknown word is learned, not stopped on");
console.log(`\n${pass} passed, ${fail} failed`);
