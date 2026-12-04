import fs from "fs";
import { FormLearner } from "./forms_from_book.mjs";
const L = new FormLearner();
const r = L.readBook(fs.readFileSync("walz_ludic_architecture.txt", "utf8"));
console.log(`the swarm read the book: ${r.lines} lines, ${r.patterns} sentence patterns (AUTOLING)\n`);
for (const f of ["door", "wall", "ball", "maze", "bridge", "toy", "path", "tower", "key", "character", "chest"]) {
  const p = L.profile(f);
  if (!p.seen) { console.log(`${f}: not in the book — cannot know it yet, needs to be shown`); continue; }
  console.log(`${f}: function = ${p.function ?? "(none found)"}; links = ${p.links.map(l => `${l.link} ${l.strength} (${l.because.join(", ")})`).join(" | ") || "(none)"}`);
}
const door = L.profile("door");
console.log(`\nvalence of a door: explorer who wants orientation = ${L.valence(door, { orientation: 1 })}, one who wants no orientation = ${L.valence(door, { orientation: -1 })}, indifferent = ${L.valence(door, {})}`);
console.log(`a door in the world that does not open (only CONTAINS): missing ${L.check(door, ["CONTAINS"]).join(", ") || "nothing"}`);
import { narrate, paraphrase } from "./forms_from_book.mjs";
console.log("\nAutoNovel, telling what the swarm learned:\n" + narrate(["door", "wall", "key", "maze", "tower", "character", "toy"].map(f => L.profile(f))));

const ps = ["door", "wall", "key", "maze", "tower", "character", "toy"].map(f => L.profile(f));
const out = await paraphrase(ps);
console.log("\nParaphraser (the user's outline paraphraser), what the swarm learned from the book:\n" + out.text + `\n(coverage ${out.coverage.rendered}/${out.coverage.total} clauses)`);
const doorLed = await paraphrase(ps, { mode: "entity-led", entity: "a door" });
console.log("\nSame knowledge, led by the door:\n" + doorLed.text);
