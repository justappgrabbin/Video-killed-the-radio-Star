import { wingsToward, colorBand, captureColor, relationOf } from "./boolean_picture.js"
let pass=0, fail=0; const ok=(c,m)=>{console.log((c?"PASS ":"FAIL ")+m); c?pass++:fail++}
// lines: 0 -> 63 by one line at a time, always reaching it, bottom-first when no match is made
let h=0, path=[h]; while(h!==63){ h=wingsToward(h,63); path.push(h) }
ok(path.length===7 && path[1]===1, "000000 -> 111111 in six changes, starting at the bottom line: "+path.join(","))
ok(wingsToward(0b000001,0b001111)===0b000011||wingsToward(0b000001,0b001111)===0b001001, "prefers the change that makes a 3-apart match")
// random walks always arrive
let okAll=true; for(let t=0;t<500;t++){ let a=t*7%64,b=t*13%64,n=0; while(a!==b&&n<7){a=wingsToward(a,b);n++} if(a!==b) okAll=false } ok(okAll,"every start reaches every target within 6 changes")
// colour
ok(colorBand(0xF00)!==colorBand(0x0FF) && Math.abs(colorBand(0xF00)-colorBand(0x0FF))===3, "red and cyan sit 3 apart (opposites on the wheel)")
const p={band:colorBand(0xF00), color:0x888, wantColor:0x0FF}; ok(captureColor(p)==="harmony" && p.color===0x0FF && p.band===colorBand(0x0FF), "3 apart: the particle's Color moves 3, then captures")
const q={band:colorBand(0xF00), color:0x888, wantColor:0xF00}; ok(captureColor(q)==="resonance" && q.color===0xF00, "same Color: captured whole")
const r={band:colorBand(0xF00), color:0x888, wantColor:0x0F0}; ok(captureColor(r)==="dissonance" && r.color!==0x0F0, "otherwise: does not hold, only creeps")
console.log(`\n${pass} passed, ${fail} failed`); if(fail) process.exitCode=1
