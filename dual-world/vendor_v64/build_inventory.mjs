// node build_inventory.mjs — the swarm takes stock of itself: imports every module, probes, writes inventory.json.
import { readdirSync, readFileSync, writeFileSync } from "fs"; import { discover, headerOf } from "./selfknow.js";
const files = readdirSync(".").filter(f => /\.(m?js)$/.test(f) && !/^test_|^build_|^_/.test(f) && f !== "sw.js");
const mods = []; for (const f of files) { try { const ns = await import("./" + f); mods.push({ file: f, header: headerOf(readFileSync(f, "utf8")), ns, text: readFileSync(f, "utf8") }); } catch (e) { mods.push({ file: f, header: headerOf(readFileSync(f, "utf8")) + " [browser-only: " + e.message.slice(0, 50) + "]", ns: {} }); } }
const inv = discover(mods); writeFileSync("inventory.json", JSON.stringify(inv, null, 1));
console.log(`files ${inv.files}, things ${inv.items.length}, usable by the builder ${inv.usable}`);
console.log(inv.items.filter(i => i.signatures?.length).map(i => `${i.file}:${i.name} ${i.signatures.map(s => s.inputs.join("+") + "→" + s.output).join(" | ")}`).join("\n"));
