// fill.mjs — the "become it" step, driven by open centers.
// Clusters with open centers are the ones with an agenda; they take the host's
// missing pieces. The work itself is the user's own lifecycle.js, unchanged:
// observe → discover → experiment → test → clone → integrate → extract → learn.
// The cluster's members stand in as the gate units while it is built, then
// leave; the clone stays in the host and runs with no swarm attached.
// A cluster that fills something has its bonds strengthened (used together);
// one that fails has them weakened.
import { lifecycle, observe, discover, runHost } from "./vendor_synthia/lifecycle.js";
import { experiment16, clone16 } from "./all16.mjs";

// RECOGNIZE: a need is compared with what was built before by its truth table (its behavior,
// not its name). Same table -> reuse. Klein strong equivalence (XNOR) of the two tables tells how
// they relate: all-agree = same; all-disagree = the complement (one NOT unit added on the end).
const table = need => need.cases.slice().sort((x, y) => x.args.join("").localeCompare(y.args.join(""))).map(c => c.args.join("") + ">" + c.out).join(",");
export function recognize16(need, library) {
  const mine = need.cases;
  for (const e of Object.values(library.entries)) {
    if (e.arity !== need.arity || !e.cases) continue;
    const theirs = new Map(e.cases.map(c => [c.args.join(""), c.out]));
    if (!mine.every(c => theirs.has(c.args.join("")))) continue;
    const agree = mine.map(c => +(c.out === theirs.get(c.args.join(""))));   // *AB per case
    if (agree.every(x => x)) return { as: e.name, how: "same behavior", sol: e.solution };
    if (agree.every(x => !x) && e.solution.gates) {                            // complement: add NOT
      const g = e.solution.gates, last = need.arity + g.length - 1;
      return { as: e.name, how: "opposite behavior (+NOT)", sol: { gates: [...g, [last, last, 3]] } };
    }
  }
  return null;
}

// Same cycle as lifecycle.js, with all 16 Boolean functions as units (NAND path kept as before).
export function lifecycle16(host, library = { entries: {} }, units = []) {
  const steps = [], step = (n, d) => steps.push({ step: n, ...d });
  const needs = discover(observe(host)); step("discover", { missing: needs.map(n => n.name) });
  const out = host.map(f => ({ ...f }));
  for (const need of needs) {
    const r0 = recognize16(need, library); if (r0) step("recognize", { name: need.name, as: r0.as, how: r0.how });
    const r = r0?.sol ?? experiment16(need); if (!r0) step("experiment", { name: need.name, tried: r.tried, found: !!r.gates || r.wire !== undefined });
    if (!r.gates && r.wire === undefined) { step("fail", { name: need.name }); continue; }
    units.slice(0, r.gates?.length ?? 0).forEach((u, i) => u.role = { builds: need.name, gate: i });
    const code = clone16(need.name, need.arity, r); step("clone", { name: need.name, units: r.gates?.length ?? 0 });
    const f = out.find(x => x.path === need.path); if (f) f.text += "\n" + code; else out.push({ path: need.path, text: code });
    library.entries[need.name] = { name: need.name, arity: need.arity, cases: need.cases, solution: r };
  }
  for (const u of units) delete u.role;
  const clean = out.map(f => ({ path: f.path, text: f.text })), alone = runHost(clean);
  step("extract", { hostRunsWithoutSwarm: alone.ok }); step("learn", { library: Object.keys(library.entries).length });
  return { host: clean, ok: alone.ok, report: { steps }, library };
}

export function hunger(cluster) { return cluster.body.open.length; }   // open centers = what it looks for

export function fill(host, organizer, library = { entries: {} }, { rate = 0.3, decay = 0.1, units16 = true } = {}) {
  const needs = discover(observe(host));
  if (!needs.length) return { host, ok: true, filledBy: null, needs: [], library };
  const clusters = organizer.clusters().filter(c => c.members.length > 1)
    .sort((a, b) => hunger(b) - hunger(a));
  const log = [];
  for (const c of clusters) {
    const units = c.members.map(id => ({ id }));
    const r = units16 ? lifecycle16(host, library, units) : lifecycle(host, library, units);
    const delta = r.ok ? rate : -decay;
    for (let i = 0; i < c.members.length; i++) for (let j = i + 1; j < c.members.length; j++) {
      const k = organizer.key(c.members[i], c.members[j]);
      organizer.w.set(k, Math.min(1, Math.max(0, (organizer.w.get(k) || 0) + delta)));
    }
    log.push({ cluster: c.members, open: c.body.open, ok: r.ok, steps: r.report.steps });
    if (r.ok) return { host: r.host, ok: true, filledBy: c.members, needs: needs.map(n => n.name), log, library: r.library };
  }
  return { host, ok: false, filledBy: null, needs: needs.map(n => n.name), log, library };
}
