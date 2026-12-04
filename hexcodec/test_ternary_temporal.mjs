import * as T from "./hexternary.mjs";
import { figureGate } from "./hextemporal.mjs";
const s = x => x < 0 ? "-" : x > 0 ? "+" : "0", V = [-1, 0, 1];
// half adder against the shared table: sum = ternary XOR, carry only on (+,+) and (-,-)
const sumRows = V.map(a => V.map(b => s(T.halfAdd(a, b).sum)).join(" ")), carryRows = V.map(a => V.map(b => s(T.halfAdd(a, b).carry)).join(" "));
console.log("half adder sum  (rows a=-,0,+ ; cols b=-,0,+):", sumRows.join(" | "));
console.log("half adder carry:", carryRows.join(" | "));
console.log("comparison:", V.map(a => V.map(b => s(T.cmp(a, b))).join(" ")).join(" | "), "  multiplication:", V.map(a => V.map(b => s(T.mul(a, b))).join(" ")).join(" | "));
let ok = true;
for (let a = -400; a <= 400; a++) for (let b = -50; b <= 50; b += 7) if (T.fromTrits(T.addTrits(T.toTrits(a, 7), T.toTrits(b, 7))) !== a + b) ok = false;
console.log("ternary addition with carry matches ordinary addition:", ok ? "PASS" : "FAIL");
const run = ev => { const g = figureGate(); let o = null; for (const e of ev) o = g.fire(e); return `${(ev.join(" then ") || "none").padEnd(10)} -> ${g.state.padEnd(4)} output ${o ?? "none"}`; };
for (const ev of [[], ["a"], ["b"], ["a", "b"], ["b", "a"]]) console.log("temporal gate:", run(ev));
