// formation.js — formations that can be members of bigger formations (recursive, multiscale).
// Pure-JS port of the core of libGDX gdx-ai "fma" (Formation Motion Architecture): Formation, slot patterns,
// FreeSlot / SoftRole slot assignment, plus the Arrive steering behaviour members use to reach their slot.
// Source: https://github.com/libgdx/gdx-ai (Apache License 2.0, Copyright 2014 See AUTHORS file). Rewritten, not copied;
// the design follows Millington & Funge, "Artificial Intelligence for Games", ch. 3.7.
// What the swarm gets: a shape is a PATTERN of slots around an anchor; units fill slots by local cost (soft roles —
// a unit can take a slot it's not ideal for, at a cost); changing the pattern re-forms the same units; and because a
// Formation is itself a member (it has a position and can be given a target), formations nest: units → objects →
// buildings → districts, the same machinery at every scale. The swarm (or a cluster) chooses patterns; this only moves.
export const patterns = {
  /** members on a ring, facing out (gdx-ai DefensiveCircleFormationPattern) */
  circle: (memberRadius = 1) => (slot, n) => { if (n <= 1) return { x: 0, y: 0, angle: 0 };
    const a = (2 * Math.PI * slot) / n, r = memberRadius / Math.sin(Math.PI / n); return { x: r * Math.cos(a), y: r * Math.sin(a), angle: a }; },
  /** same ring, facing in (OffensiveCircleFormationPattern) */
  ring: (memberRadius = 1) => (slot, n) => { const p = patterns.circle(memberRadius)(slot, n); return { ...p, angle: p.angle + Math.PI }; },
  line: (gap = 1) => (slot, n) => ({ x: (slot - (n - 1) / 2) * gap, y: 0, angle: 0 }),
  grid: (gap = 1) => (slot, n) => { const w = Math.ceil(Math.sqrt(n)); return { x: (slot % w - (w - 1) / 2) * gap, y: (Math.floor(slot / w) - (Math.ceil(n / w) - 1) / 2) * gap, angle: 0 }; },
  /** any shape given as points (e.g. a building outline the swarm read from a picture); slots beyond the points wrap */
  points: pts => (slot) => ({ ...pts[slot % pts.length], angle: pts[slot % pts.length].angle ?? 0 }),
};

/** soft-role assignment (gdx-ai SoftRoleSlotAssignmentStrategy): hardest-to-place members choose first, each takes its
 *  cheapest free slot. cost(member, slot) is local knowledge (distance, role fit, address resonance...). */
export function softRole(members, n, cost, threshold = Infinity) {
  const data = members.map(m => { const cs = []; let ease = 0;
    for (let s = 0; s < n; s++) { const c = cost(m, s); if (c >= threshold) continue; cs.push([c, s]); ease += 1 / (1 + c); }
    return { m, ease, cs: cs.sort((a, b) => a[0] - b[0]) }; }).sort((a, b) => a.ease - b.ease);
  const taken = new Set(), out = new Map();
  for (const d of data) { const pick = d.cs.find(([, s]) => !taken.has(s)); if (!pick) return null; taken.add(pick[1]); out.set(d.m, pick[1]); }
  return out;
}

export class Formation {
  constructor({ anchor = { x: 0, y: 0, angle: 0 }, pattern = patterns.circle(), cost = null } = {}) { Object.assign(this, { anchor, pattern, cost, members: [], slots: new Map() }); }
  get x() { return this.anchor.x; } get y() { return this.anchor.y; }
  /** a Formation as a member of a bigger one: its slot becomes its new anchor */
  setTarget(t) { this.anchor = { ...this.anchor, ...t }; this.update(); }
  add(m) { this.members.push(m); this.assign(); return this; }
  remove(m) { this.members = this.members.filter(x => x !== m); this.assign(); return this; }
  changePattern(p) { this.pattern = p; this.assign(); return this; }
  assign() { const n = this.members.length;
    const c = this.cost ?? ((m, s) => { const t = this.world(s, n); return Math.hypot(m.x - t.x, m.y - t.y); });
    this.slots = softRole(this.members, n, c) ?? new Map(this.members.map((m, i) => [m, i])); this.update(); }
  world(slot, n = this.members.length) { const p = this.pattern(slot, n), c = Math.cos(this.anchor.angle ?? 0), s = Math.sin(this.anchor.angle ?? 0);
    return { x: this.anchor.x + p.x * c - p.y * s, y: this.anchor.y + p.x * s + p.y * c, angle: (this.anchor.angle ?? 0) + p.angle }; }
  update() { for (const [m, slot] of this.slots) { const t = this.world(slot); m.setTarget ? m.setTarget(t) : (m.target = t); } }
  /** how far the members are from their slots (0 = formed) — a health reading for this formation */
  error() { let e = 0; for (const [m, slot] of this.slots) { const t = this.world(slot); e += Math.hypot((m.x ?? 0) - t.x, (m.y ?? 0) - t.y); } return this.members.length ? e / this.members.length : 0; }
}

/** Arrive steering (gdx-ai Arrive): head to the target, slowing inside slowRadius, stop inside arrivalTolerance. */
export function arrive(u, { maxSpeed = 2, slowRadius = 1, arrivalTolerance = 0.01, dt = 0.05 } = {}) {
  if (!u.target) return u; const dx = u.target.x - u.x, dy = u.target.y - u.y, d = Math.hypot(dx, dy);
  if (d <= arrivalTolerance) return u; const v = d > slowRadius ? maxSpeed : maxSpeed * d / slowRadius, k = Math.min(1, v * dt / d);
  u.x += dx * k; u.y += dy * k; return u;
}
