import { lifecycle16 } from "./fill.mjs";
import { runHost } from "./vendor_synthia/lifecycle.js";
const lib = { entries: {} };
const T = (n, f) => `import { ${n} } from './l.js';\n` + [[0,0],[0,1],[1,0],[1,1]].map(([a,b]) => `assert(${n}(${a},${b})===${f(a,b)});`).join("\n");
const r1 = lifecycle16([{ path: "m.js", text: T("majorityish", (a,b)=> (a&&!b)?1:0) }], lib);
const r2 = lifecycle16([{ path: "m.js", text: T("differ", (a,b)=> (a&&!b)?1:0) }], lib);
const r3 = lifecycle16([{ path: "m.js", text: T("other", (a,b)=> (a&&!b)?0:1) }], lib);
for (const r of [r1, r2, r3]) console.log(r.report.steps.map(s => s.step + (s.how ? `(${s.as}: ${s.how})` : "")).join(">"), "| runs alone:", r.ok);
