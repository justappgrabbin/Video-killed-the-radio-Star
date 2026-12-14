import { readFileSync } from "fs"; import { abilitiesFrom } from "./selfknow.js"; import { finishApp } from "./finish.js";
import { LivingSwarm } from "./living.js"; import { OrganismSwarm } from "./organism_swarm.js"; import * as KL from "./klein_local.js";
function organism(seed = 9) { const S = new LivingSwarm({ seed }), D = ["Movement", "Evolution", "Being", "Design"];
  for (let i = 0; i < 64; i++) S.add({ gate: 1 + i, line: 1 + i % 6, color: 1 + i % 6, tone: 1 + i % 6, base: 1 + i % 5, dimension: D[i % 4] }, "person", 0.25 + (i % 8) * 0.07, 0.25 + Math.floor(i / 8) * 0.07);
  const O = new OrganismSwarm(S); KL.grow(S); S.link(0.11); return O; }
const inv = JSON.parse(readFileSync("inventory.json", "utf8")), mods = {};
for (const f of new Set(inv.items.filter(i => i.signatures?.length).map(i => i.file))) mods[f] = await import("./" + f);
const ab = abilitiesFrom(inv, (f, n) => mods[f]?.[n]);
const { midiToHz } = await import("./bhantugh_ops.js");
const host = [{ path: "test.js", text: `import { pitch } from './pitch.js';\n` + [60, 69, 72, 81].map(m => `assert(JSON.stringify(pitch(${m})) === ${JSON.stringify(JSON.stringify(midiToHz(m)))});`).join("\n") }];
console.time("org"); const O = organism(); console.timeEnd("org"); console.time("without"); const without = finishApp(O, host)[0]; console.timeEnd("without"); console.log("abilities",ab.length); console.time("with"); const withSelf = finishApp(organism(), host, { abilities: ab })[0]; console.timeEnd("with");
console.log("inventory:", inv.files, "files,", inv.items.length, "parts,", ab.length, "usable");
console.log("needs a note->frequency function. without self-knowledge:", without?.ok ? "built" : "not built (" + (without?.why ?? "").slice(0, 60) + ")");
console.log("with self-knowledge:", withSelf?.ok ? "built: " + withSelf.plan?.join(" → ") : "not built (" + (withSelf?.why ?? "").slice(0, 80) + ")");
