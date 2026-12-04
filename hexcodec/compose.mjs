// compose.mjs — compositional swarm: units are capability primitives; a combination that is
// NEW + GENERATED (from registered parts) + PASSES its test becomes a unit itself (recursive).
// Uses the user's EmergenceDetector criteria as the do-gate (same three tests, inline).
export class Swarm {
  constructor() { this.units = new Map(); this.stored = new Set(); }
  add(name, fn, from = null) { this.units.set(name, { fn, from }); this.stored.add(name); }
  // try every pair a->b (output of a into b), smallest first; keep first that passes and is new
  grow(cases, name) {
    for (const [an, a] of this.units) for (const [bn, b] of this.units) {
      const fn = x => b.fn(a.fn(x)), sig = `${an}>${bn}`;
      let ok = false; try { ok = cases.every(([i, o]) => JSON.stringify(fn(i)) === JSON.stringify(o)); } catch {}
      if (ok && !this.stored.has(sig)) { this.add(name, fn, [an, bn]); this.stored.add(sig); return { name, from: [an, bn] }; }
    }
    return null;
  }
}

// Autonomous discovery: with NO target, try every pair on probe inputs; keep a pair as a new unit
// when its behavior (outputs on the probes) is new to the swarm and it runs cleanly. Repeat = deeper forms.
Swarm.prototype.explore = function (probes, rounds = 1) {
  const sigOf = fn => { try { return JSON.stringify(probes.map(fn)); } catch { return null; } };
  const seen = new Set([...this.units.values()].map(u => sigOf(u.fn)));
  const found = [];
  for (let r = 0; r < rounds; r++) for (const [an, a] of [...this.units]) for (const [bn, b] of [...this.units]) {
    const fn = x => b.fn(a.fn(x)), s = sigOf(fn), name = `${an}>${bn}`;
    if (s && s !== "null" && !seen.has(s) && !this.units.has(name)) { seen.add(s); this.add(name, fn, [an, bn]); found.push(name); }
  }
  return found;
};
