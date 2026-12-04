// engine_wire.mjs — memory, speed and roles wired together (rules only).
//   MEMORY (Evolution): the swarm's learned situations saved and reloaded (placememory-style toJSON / fromJSON)
//   SPEED  (Evolution-Design edge): from Ǝ = M·E^z — energy over matter, capped by the base raised to half the
//          exponent; at z = 2 (duality) the cap is the base itself (Gravity before the bang, Light after)
//   ROLES  : the 24 ways to give four dimensions four jobs; start anywhere, swap neighbours while anyone does
//          better (best response, walking the 24-node swap graph), stop when nobody gains by switching
//   ORDER  : hextemporal's gate decides whether an action can happen given what came first
import fs from "fs";
import { TemporalGate } from "./hextemporal.mjs";

// ---- memory
export const saveMemory = (mem, path) => fs.writeFileSync(path, JSON.stringify({ dimension: "Evolution", entries: mem.entries }));
export function loadMemory(MemClass, path) { const m = new MemClass(); try { m.entries = JSON.parse(fs.readFileSync(path, "utf8")).entries ?? []; } catch {} return m; }

// ---- speed
export function speed({ energy, matter, base = 1, z = 2 }) {
  const free = Math.sqrt(2 * energy / Math.max(matter, 1e-9));   // motion energy = ½·matter·speed²
  return Math.min(free, base ** (z / 2));
}

// ---- roles
export const DIMS = ["Movement", "Evolution", "Being", "Design"];
function* perms(a) { if (a.length <= 1) { yield a; return; } for (let i = 0; i < a.length; i++) for (const p of perms([...a.slice(0, i), ...a.slice(i + 1)])) yield [a[i], ...p]; }
export const ALL_ASSIGNMENTS = [...perms([0, 1, 2, 3])];            // 24
/** fit(unit, job) -> number (higher fits better). Returns {assignment, steps, total}. */
export function assignRoles(units, jobs, fit, start = [0, 1, 2, 3]) {
  let a = [...start], steps = 0;
  const total = x => x.reduce((s, j, u) => s + fit(units[u], jobs[j]), 0);
  for (let improved = true; improved;) {
    improved = false;
    for (let i = 0; i < 4; i++) for (let k = i + 1; k < 4; k++) {          // a neighbour on the swap graph
      const gain = fit(units[i], jobs[a[k]]) + fit(units[k], jobs[a[i]]) - fit(units[i], jobs[a[i]]) - fit(units[k], jobs[a[k]]);
      if (gain > 1e-9) { [a[i], a[k]] = [a[k], a[i]]; steps++; improved = true; }
    }
  }
  return { assignment: a, steps, total: total(a) };
}

// ---- order: breath gate (inhale then exhale -> fire; exhale first -> nothing)
export const breathGate = () => new TemporalGate({
  inhale: { needs: "lungs", removes: [], outputIfAlone: "glow", then: { exhale: "fire" } },
  exhale: { needs: "lungs", removes: ["lungs"], outputIfAlone: null },
}, ["lungs"]);
