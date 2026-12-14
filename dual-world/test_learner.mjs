// test_learner.mjs — what a thing is comes from its own address; its role is the one that works; met-before is not re-guessed.
import { Learner, threeReadings, ADDRESSERS } from "./learner.mjs";
import { ingest } from "./vendor_v64/codex3/synthia-dual-swarm/core/file-swarm.js";
let pass = 0, fail = 0; const ok = (c, m) => { console.log((c ? "  PASS " : "  FAIL ") + m); c ? pass++ : fail++; };
const app = n => [
  { path: `${n}/index.html`, text: `<html><body><h1>${n}</h1><button id="go">go</button><script type="module" src="trainer.js"></script></body></html>` },
  { path: `${n}/trainer.js`, text: `import { score } from "./lib.js";\nconst state = { reps: 0 };\nfunction onGo(){ state.reps++; document.querySelector("h1").textContent = score(state.reps); }\ndocument.getElementById("go").onclick = onGo;\n` },
  { path: `${n}/lib.js`, text: `export function score(n){ return "reps: " + n; }\nexport function reset(){ return 0; }\n` },
  { path: `${n}/style.css`, text: "h1{color:teal}" }];
const L = new Learner(), when = new Date("2026-12-14T19:00:00Z");
const A = L.take(app("trainer"), when).things, by = p => A.find(t => t.path.endsWith(p));
ok(by("index.html").role === "place", "a finished app's entry becomes a place you can go into and run");
ok(by("index.html").result.page?.includes("<button"), "  and it is the real thing: its page is built from its own files");
ok(by("lib.js").role === "tool", `a library becomes a tool you can use (offers ${by("lib.js").result.offers})`);
ok(by("style.css").role === "item", "a stylesheet is an item (material)");
ok(by("trainer.js").role !== "place" && by("trainer.js").role, `the script that runs inside the page is not its own place (it is: ${by("trainer.js").role})`);
const s = ingest(app("x")), r = threeReadings("x/lib.js", s), a = ADDRESSERS["three-powers"]("x/lib.js", s, when);
ok(a.gate >= 1 && a.gate <= 64 && a.base >= 1 && a.base <= 5, `the address is built from what it does: inside ${r.inside}, between ${r.between}, outside ${r.outside} -> gate ${a.gate}, base ${a.base} (${r.whole})`);
const B = ADDRESSERS["three-powers"]("x/style.css", s, when);
ok(B.gate !== a.gate || B.base !== a.base, "a different kind of thing gets a different address (same moment)");
// a second trainer: met before, so the role comes from memory with no wild trying
const T2 = L.take(app("trainer2"), new Date("2027-01-03T09:00:00Z")).things;
const tries1 = A.reduce((n, t) => n + t.tries, 0), tries2 = T2.reduce((n, t) => n + t.tries, 0);
ok(T2.every((t, i) => t.role === A[i].role), "the second trainer lands in the same roles");
ok(tries2 <= tries1, `it took no more tries the second time (${tries1} -> ${tries2})`);
ok(T2.filter(t => t.fromMemory).length >= 2, `${T2.filter(t => t.fromMemory).length} of 4 roles came straight from memory`);
// the address is judged by whether it tells things apart, and the judgement is learned
const rule = L.needs.rule("address", "three-powers");
ok(rule.success + rule.fail > 0, `the swarm scored its own address choice (three-powers: ${rule.success} worked, ${rule.fail} did not, confidence ${rule.confidence.toFixed(2)})`);
const saved = JSON.parse(JSON.stringify(L.export())), L2 = new Learner(saved);
ok(L2.memory.entries.length === L.memory.entries.length && L2.needs.rule("address", "three-powers").confidence === rule.confidence, "what it learned keeps across a reload");
console.log(`\n${pass} passed, ${fail} failed`); if (fail) process.exit(1);
