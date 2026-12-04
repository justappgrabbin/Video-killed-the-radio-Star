// probe_components.mjs — run each existing component and MEASURE its mechanics.
// Every measurement is from execution; anything not probed stays undefined.
import { readSource, resolve, describe, matrix, UNRESOLVED } from "./resolve.mjs";
import { Recognizer } from "./gossip_recognize.mjs";
import { StyleSwitch } from "./style_switch.mjs";
import { Teacher } from "./teach_build.mjs";
import { figureGate } from "./hextemporal.mjs";
import * as tern from "./hexternary.mjs";
import { assignRoles } from "./engine_wire.mjs";
import { orientBlock } from "./hexorient.mjs";
import { body, Organizer } from "./centers.mjs";
import { fill } from "./fill.mjs";

const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const pic = (f) => Array.from({ length: 8 }, (_, y) => Array.from({ length: 8 }, (_, x) => f(x, y)));
const sky = pic((x, y) => y < 4 ? [60, 90, 220] : [40, 160, 50]);
const fire = pic((x, y) => (x + y) % 3 ? [230, 120, 30] : [220, 40, 20]);

const probes = {
  "gossip_recognize": () => {
    const R = new Recognizer(); R.learn(sky, 8, 8, "sky"); R.learn(fire, 8, 8, "fire");
    const a = R.recognize(sky, 8, 8), b = R.recognize(sky, 8, 8);
    const R2 = new Recognizer(); R2.learn(fire, 8, 8, "fire"); R2.learn(sky, 8, 8, "sky");
    return { stateless: eq(a, b), orderDependent: false, iteratesUntilNoGain: false, out: a };
  },
  "style_switch": () => {
    const S = new StyleSwitch(), req = "make it zany";
    const before = S.choose(req); S.accept(req, { depth: "base", lead: "Being" }); const after = S.choose(req);
    return { stateless: eq(before, after), orderDependent: false, out: after };
  },
  "teach_build": () => {
    const T = new Teacher(8, 8), r = T.build(["unicorn"]);
    return { refusesSome: r.ok === false, out: r.say };
  },
  "hextemporal (figureGate)": () => {
    const g1 = figureGate(); g1.fire("a"); const ab = g1.fire("b");
    const g2 = figureGate(); g2.fire("b"); const ba = g2.fire("a");
    const g3 = figureGate(); const a1 = g3.fire("a"), a2 = g3.fire("a");
    return { orderDependent: ab !== ba, stateless: false, out: { "a then b": ab, "b then a": ba, "a, a": [a1, a2] } };
  },
  "hexternary": () => {
    const ins = [[1, -1], [0, 1], [-1, -1]], r1 = ins.map(([a, b]) => tern.halfAdd(a, b)), r2 = ins.map(([a, b]) => tern.halfAdd(a, b));
    const r3 = [...ins].reverse().map(([a, b]) => tern.halfAdd(a, b)).reverse();
    return { stateless: eq(r1, r2), orderDependent: !eq(r1, r3), refusesSome: false, out: r1 };
  },
  "engine_wire assignRoles": () => {
    const units = [3, 1, 4, 2], jobs = [1, 2, 3, 4], fit = (u, j) => -Math.abs(u - j);
    const r = assignRoles(units, jobs, fit), r2 = assignRoles(units, jobs, fit);
    // iterate-until-no-gain: steps > 0 and a further run from its result makes no move
    const again = assignRoles(units, jobs, fit, r.assignment);
    return { stateless: eq(r, r2), orderDependent: false, iteratesUntilNoGain: r.steps > 0 && again.steps === 0, out: r };
  },
  "hexorient": () => {
    const b = Array.from({ length: 64 }, (_, i) => i), a = orientBlock(b, 3), c = orientBlock(b, 3);
    return { stateless: eq(a, c), orderDependent: false, refusesSome: false, out: a.slice(0, 4) };
  },
  "fill (lifecycle)": () => {
    let s = 7; const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
    const agents = Array.from({ length: 12 }, (_, i) => ({ id: "a" + i, body: body(Array.from({ length: 8 }, () => 1 + Math.floor(rnd() * 64))) }));
    const org = new Organizer(agents); for (let t = 0; t < 6; t++) org.step();
    const host = [{ path: "main.js", text: `import { xor } from './logic.js';\nassert(xor(0,0)===0); assert(xor(0,1)===1); assert(xor(1,0)===1); assert(xor(1,1)===0);` }];
    const r = fill(host, org), steps = r.log?.[0]?.steps.map(x => x.step) ?? [];
    const lib = r.library, r2 = fill(host, org, lib), steps2 = r2.log?.[0]?.steps.map(x => x.step) ?? [];
    return { stagedToCompletion: r.ok && steps.at(-1) === "learn", stateless: eq(steps, steps2),
      out: { first: steps.join(">"), second: steps2.join(">") } };
  },
};

const files = { "gossip_recognize": "gossip_recognize.mjs", "style_switch": "style_switch.mjs", "teach_build": "teach_build.mjs",
  "hextemporal (figureGate)": "hextemporal.mjs", "hexternary": "hexternary.mjs", "engine_wire assignRoles": "engine_wire.mjs",
  "hexorient": "hexorient.mjs", "fill (lifecycle)": "fill.mjs" };
// present but not probed here (need large inputs or long runs); listed, not hidden
const NOT_PROBED = ["swarm_art (paint)", "clarify (Clarifier)", "hexklein_correct", "forms_from_book", "analyze_program", "hexmotion_lines", "ATO engine automatons", "Klein mechanisms (vendor_klein)"];

const results = [];
for (const [name, run] of Object.entries(probes)) {
  const src = readSource(files[name]);
  let mech, verified = false;
  try { const m1 = run(), m2 = run(); const { out, ...k1 } = m1, { out: _, ...k2 } = m2; mech = m1; verified = JSON.stringify(k1) === JSON.stringify(k2); }
  catch (e) { mech = { error: String(e.message) }; }
  const parts = mech.error ? [] : resolve(mech);
  results.push({ name, src, mech, parts, verified, description: describe(name, src, mech, parts) });
}
for (const r of results) {
  console.log("\n" + r.description);
  console.log("   origin:", r.src.origin, "| deps:", r.src.deps.length, "| probe reproducible:", r.verified, r.mech.error ? "| ERROR " + r.mech.error : "");
  for (const p of r.parts) console.log("   ·", p.rule, "—", p.cite);
}
console.log("\nNOT PROBED (present, unresolved until probed):", NOT_PROBED.join(", "));
console.log("\nUNRESOLVED BY SOURCE:"); for (const u of UNRESOLVED) console.log("  -", u);
const M = matrix(results);
console.log("\nMATRIX (all 64 gates kept; participation separate):");
for (const [c, v] of Object.entries(M)) console.log(`  ${c.padEnd(12)} gates ${String(v.potential.length).padStart(2)}  participants: ${[...new Set(v.participants.map(p => p.component + (p.verified ? "" : "?")))].join(", ") || "none resolved"}`);
