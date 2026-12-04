import { body, Organizer } from "./centers.mjs";
import { fill } from "./fill.mjs";
import { runHost } from "./vendor_synthia/lifecycle.js";
let s = 7; const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
const agents = Array.from({ length: 12 }, (_, i) => ({ id: "a" + i,
  body: body(Array.from({ length: 8 }, () => 1 + Math.floor(rnd() * 64))) }));
const org = new Organizer(agents); for (let t = 0; t < 6; t++) org.step();
// a host with a hole: main.js imports xor and implies, nothing defines them
const host = [{ path: "main.js", text: `import { xor, implies } from './logic.js';
assert(xor(0,0) === 0); assert(xor(0,1) === 1); assert(xor(1,0) === 1); assert(xor(1,1) === 0);
assert(implies(0,0) === 1); assert(implies(0,1) === 1); assert(implies(1,0) === 0); assert(implies(1,1) === 1);` }];
console.log("before:", runHost(host).error);
const r = fill(host, org);
console.log("needs", r.needs, "filled by", r.filledBy, "ok", r.ok);
for (const l of r.log) console.log(" cluster", l.cluster.join("+"), "open", l.open.join(","), l.steps.map(x => x.step).join(">"));
const clone = r.host.find(f => f.path === "logic.js"); console.log(clone.path + ":\n" + clone.text);
console.log("host alone after:", runHost(r.host).ok, "library", Object.keys(r.library.entries).length);
