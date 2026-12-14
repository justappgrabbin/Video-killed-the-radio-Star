// test_world_place.mjs — the upload slot: files in -> identified -> place or item -> space taken -> logged, rebuildable.
import { World, placeOrItem, bornAt, SPACE_KINDS } from "./world_place.mjs";
import { matchDepth } from "./vendor_v64/address.js";
let pass = 0, fail = 0; const ok = (c, m) => { console.log((c ? "  PASS " : "  FAIL ") + m); c ? pass++ : fail++; };
const files = [
  { path: "index.html", text: '<html><body><h1>Hi</h1><script type="module" src="app.js"></script></body></html>' },
  { path: "app.js", text: 'import { greet } from "./lib.js";\nconst state = { n: 0 };\nfunction onClick(){ state.n++; }\ndocument.querySelector("h1").onclick = onClick;\nconsole.log(greet("x"));' },
  { path: "lib.js", text: 'export function greet(n){ return "hello " + n; }' },
  { path: "style.css", text: "h1 { color: teal }" },
  { path: "notes.md", text: "# notes\nthe garden opens at dawn" }];
const W = new World(), when = new Date("2026-12-14T19:00:00Z");
const got = await W.take(files, when);
const kinds = Object.fromEntries(got.map(t => [t.path, t.kind]));
ok(kinds["index.html"] === "place", "an entry page becomes a place");
ok(kinds["app.js"] === "place", "a file that runs and holds state becomes a place");
ok(kinds["style.css"] === "item" && kinds["notes.md"] === "item", "styles and text become items");
ok(kinds["lib.js"] === "item", "a file that only runs, holding nothing, is an item (a tool you carry), not a place");
const b = bornAt(when);
ok(got.every(t => t.address.gate === b.address.gate && t.space === b.space), `address comes from the arrival moment: gate ${b.address.gate}.${b.address.line}, space ${b.space}, expresses through ${b.expresses}`);
ok(SPACE_KINDS.length === 12 && SPACE_KINDS.includes(b.space), "the space it takes is one of the 12 kinds (6 environments x 2 sides)");
ok(b.address.house === ["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"].indexOf(b.address.zodiac) + 1, `house counted from Aries: ${b.address.zodiac} = H${b.address.house}`);
const later = bornAt(new Date("2027-03-02T07:30:00Z"));
ok(later.address.gate !== b.address.gate || later.space !== b.space, "a different moment gives a different address (nothing hashed from the name)");
ok(W.state("place:index.html") === "potential", "a new place starts potential");
const r = W.enter("place:index.html");
ok(r.reachable && W.state("place:index.html") === "expressed", "entering it the first time expresses it");
ok(W.record.verifyAppendOnly().valid !== false && W.record.getAllRecords().length === files.length + 1, "every arrival and visit is in the append-only record");
const occ = W.occupancy(); ok(occ.find(o => o.space === b.space).occupants.length === files.length, "the vector log shows which kind of space is occupied, and by what");
ok(await W.rebuild("item:style.css") === files[3].text && await W.rebuild("place:app.js") === files[1].text, "every file can be rebuilt exactly from memory");
W.enter("place:app.js", { from: "place:index.html" }); W.enter("place:index.html", { from: "place:app.js" });
ok(W.wayBack("place:app.js", "place:index.html"), "a way back is found from the walks recorded");
const pulls = W.drawnTo("item:notes.md");
ok(pulls.every(p => p.pull === matchDepth(W.things.get("item:notes.md").address, W.things.get(p.place).address)), "items are drawn to places by the swarm's own match law");
// FINISH: a dropped app that calls a function nothing defines gets it built by the units, and it arrives in the world
const app = [{ path: "post.js", text: "import { slugify } from './slug.js';\nexport function url(t) { return '/posts/' + slugify(t); }\n" },
  { path: "test.js", text: `import { slugify } from './slug.js';\nassert(JSON.stringify(slugify("Hello World")) === "\\"hello-world\\"");\nassert(JSON.stringify(slugify("Swarm Grows Up")) === "\\"swarm-grows-up\\"");\nassert(JSON.stringify(slugify("Big Red Dog")) === "\\"big-red-dog\\"");\n` }];
const F = await W.finish(app, { when });
ok(F.needs.includes("slugify") && F.built.some(b => b.name === "slugify"), `the missing function was built by the units: ${JSON.stringify(F.built)}`);
const sid = [...W.things.keys()].find(k => k.endsWith(":slug.js")), st = W.things.get(sid);
ok(st?.kind === "place", `the built function arrived in the world as ${st?.kind} (decided by the same rule: it runs and holds its own constants)`);
const code = await W.rebuild(sid); const mod = await import("data:text/javascript," + encodeURIComponent(code));
ok(mod.slugify("Big Red Dog") === "big-red-dog", "and it runs");
// THE PERSON
import("./vendor_v64/charts.js").then(()=>{});
const { fourCharts } = await import("./vendor_v64/charts.js");
W.setPerson(fourCharts({ date: "1990-05-12", time: "14:30", zone: "America/Los_Angeles" }));
const ranked = W.towardPerson();
ok(ranked.every(r => r.closeness === Math.max(0, ...W.person[W.things.get(r.id).address.dimension].map(p => matchDepth(W.things.get(r.id).address, p)))), `things are read against the person's own chart (top: ${ranked[0].id} ${ranked[0].closeness})`);
console.log(`\n${pass} passed, ${fail} failed`); if (fail) process.exit(1);
