// vectors.js — laws for the five vector kinds of the "Little Miracles" spec (Atlas: rigid, articulated, elastic,
// branching, fluid). Each kind is a real physical law, applied to the units of a formation every frame as
// position-based constraints (Müller et al., "Position Based Dynamics", 2007; "Meshless deformations based on
// shape matching", 2005). Nothing here is decoration: the law decides how the formation moves and holds its shape.
//
//   rigid       shape matching: members keep their relative layout and move/turn as one body
//   articulated chain of fixed-length links (bones): the head leads, each link keeps its length to the one before
//   elastic     springs between rest neighbours (Hooke's law): stretches, wobbles, comes back
//   branching   a tree: every member hangs from a parent at fixed length; the root is pinned, tips sway
//   fluid       no fixed neighbours: keep spacing (incompressible), stick loosely together, fall gently
//
// A formation = the units given targets plus the rest shape those targets make. Laws act on unit positions (u.x, u.y,
// in the swarm's 0..1 space) after the swarm's own step, so the swarm still lives; the law shapes what it becomes.

import { World, cuboid, link } from "./kin_physics.js"

export const KINDS = ["rigid", "articulated", "elastic", "branching", "fluid"]

// ---- real mechanics for the laws (kin_physics.js, the JavaScript Kinigami core) ----
// Each member of a formation is a Kin: a 20 mm, 20 g cube (Kinigami's fixture_link_cube). Neighbours are joined by
// Kinigami's 6-DOF compliant link. The law decides which members are joined and how stiff each axis is, using
// Kinigami's own qualified stiffness grid (Q52: soft / mid / stiff). The form itself pulls each member home with a
// declared spring–damper (the swarm's pull toward what it is becoming; this one is the swarm's, not Kinigami's).
// Screen space 0..1 maps to 1 m; the picture plane is world x–z; no gravity on a formation (a picture floats).
// A swarm Kin weighs 1 kg (its size is the fixture's 20 mm). With Kinigami's stiffest grid point the link's fastest
// mode is then ω = √(k/μ) ≈ 141 rad/s, stable at the 8 ms substep (ω·Δt ≈ 1.1; the trapezoidal link adds no numerical damping and stays stable; it is not inside Kinigami's ω·Δt ≤ 0.2 accuracy envelope, which is for measured dynamics, not the picture). With 20 g it would be 1000 rad/s,
// which a phone frame cannot resolve. The mass is the swarm's own declared value, not a material claim.
const KIN_MASS = 1, SUB_TICKS = 8000
const SCALE = 1, MAX_KINS = 300 // above this many members the position-based law runs instead (phone budget)
const GRID = { soft: [1e2, 1e-2], mid: [1e3, 1e-1], stiff: [1e4, 1] }
const LAWS = { // which pairs are linked, grid point, which rotational axes resist, damping ratio, home pull (N/m)
  rigid:       { grid: "stiff", bend: true,  zeta: 1.0, home: 2 },
  elastic:     { grid: "soft",  bend: true,  zeta: 0.05, home: 0.5 },
  articulated: { grid: "stiff", bend: false, zeta: 0.5, home: 0.2, headHome: 5 },  // joints turn freely: bones keep length
  branching:   { grid: "mid",   bend: true,  zeta: 0.2, home: 0.3 }                 // root is a fixed anchor
}
class KinMechanics {
  constructor(F, kind) {
    const law = LAWS[kind], [kl, kr] = GRID[law.grid], m = KIN_MASS, I = m * 0.02 * 0.02 / 6
    this.law = law; this.F = F; this.w = new World({ gravity: [0, 0, 0], iterations: 6 })
    const P = a => [a.u.x * SCALE, 0, (1 - a.u.y) * SCALE]
    for (const a of F.m) { const fixed = kind === "branching" && a === F.root; a.home = [a.rx * SCALE, 0, (1 - a.ry) * SCALE]; a.kin = this.w.addBody(cuboid({ size: [0.02, 0.02, 0.02], mass: m, pos: fixed ? a.home : P(a), static: fixed, collide: false })) } // the root is pinned where it belongs
    const pairs = []
    if (kind === "elastic" || kind === "rigid") for (const a of F.m) for (const [b] of a.springs ?? nearest(F.m, a, 3)) if (!pairs.some(([x, y]) => (x === b && y === a))) pairs.push([a, b])
    if (kind === "articulated") for (let i = 1; i < F.chain.length; i++) pairs.push([F.chain[i - 1], F.chain[i]])
    if (kind === "branching") for (const a of F.m) if (a.parent) pairs.push([a.parent, a])
    const cz = (k, mm) => 2 * law.zeta * Math.sqrt(k * mm)
    for (const [a, b] of pairs) {
      const d = [b.home[0] - a.home[0], 0, b.home[2] - a.home[2]], L0 = Math.hypot(...d); if (L0 < 1e-9) continue
      const kt = law.bend ? kr : 0
      this.w.addLink(link({ A: a.kin, B: b.kin, pa: [0, 0, 0], pb: [0, 0, 0], axis: d.map(x => x / L0), L0, k: { axial: kl, shear: kl, torsion: kt, bend: kt }, c: { axial: cz(kl, m / 2), shear: cz(kl, m / 2), torsion: cz(kt, I / 2), bend: cz(kt, I / 2) } }))
    }
    this.head = kind === "articulated" ? F.chain[0] : null
  }
  step(dt) {
    const law = this.law, n = Math.max(1, Math.round(Math.min(dt, 1 / 30) * 1e6 / SUB_TICKS))
    for (const a of this.F.m) { const b = a.kin; if (b.isStatic) continue
      // the swarm may have moved this member (its own step); the Kin starts from where the member really is
      b.pos = [a.u.x * SCALE, 0, (1 - a.u.y) * SCALE] }
    for (const a of this.F.m) if (a.kin.isStatic) { a.u.x = a.kin.pos[0] / SCALE; a.u.y = 1 - a.kin.pos[2] / SCALE }
    for (let i = 0; i < n; i++) {
      for (const a of this.F.m) { const b = a.kin; if (b.isStatic) continue
        const k = (a === this.head ? law.headHome : law.home) * KIN_MASS / 0.02, c = 2 * Math.sqrt(k * b.mass)
        b.force = [0, 1, 2].map(j => -k * (b.pos[j] - a.home[j]) - c * b.v[j]) }
      this.w.step(SUB_TICKS)
    }
    for (const a of this.F.m) { a.u.x = a.kin.pos[0] / SCALE; a.u.y = 1 - a.kin.pos[2] / SCALE }
  }
}
const nearest = (m, a, k) => m.filter(b => b !== a).map(b => [b, Math.hypot(b.rx - a.rx, b.ry - a.ry)]).sort((p, q) => p[1] - q[1]).slice(0, k)

const len = (x, y) => Math.hypot(x, y)

export class VectorFormation {
  constructor(units, kind = "rigid") {
    this.kind = kind
    this.m = units.filter(u => u.target).map(u => ({ u, rx: u.target.x, ry: u.target.y }))
    const n = this.m.length || 1
    this.vx = 0; this.vy = 0; this.t = 0
    this.h = Math.max(0.006, Math.sqrt(1 / Math.max(1, n)) * 0.12) // fluid spacing from how many there are
    // A picture has thousands of particles but each one came out of a unit (its hexagram's cluster). Then each
    // cluster is one Kin, the law joins the clusters, and every particle rides on its cluster's pose.
    if (LAWS[kind] && this.m.length > MAX_KINS && this.m.every(a => a.u.owner)) {
      const groups = new Map(); for (const a of this.m) { const g = groups.get(a.u.owner) ?? []; g.push(a); groups.set(a.u.owner, g) }
      if (groups.size > 1 && groups.size <= MAX_KINS) {
        const avg = (g, f) => g.reduce((s, a) => s + f(a), 0) / g.length
        this.clusters = [...groups.values()].map(g => { const c = { u: { x: avg(g, a => a.u.x), y: avg(g, a => a.u.y) }, rx: avg(g, a => a.rx), ry: avg(g, a => a.ry), members: g }; for (const a of g) { a.cl = c; a.ox = a.rx - c.rx; a.oy = a.ry - c.ry } return c })
        this.whole = this.m; this.m = this.clusters
      }
    }
    this.shape(kind)
    // fluid keeps the position-based law: it needs body–body spacing contact, which the core does not have yet
    if (LAWS[kind] && this.m.length > 1 && this.m.length <= MAX_KINS) { if (kind === "rigid") for (const a of this.m) a.springs = nearest(this.m, a, 3); this.mech = new KinMechanics(this, kind) }
    else if (this.whole) { this.m = this.whole; this.whole = null; this.shape(kind) } // too many clusters: position-based law on the particles
  }

  // the rest shape: centre, springs (elastic), parents (branching), chain (articulated)
  shape(kind) {
    const n = this.m.length || 1
    this.rcx = this.m.reduce((s, a) => s + a.rx, 0) / n; this.rcy = this.m.reduce((s, a) => s + a.ry, 0) / n
    const near = (a, k) => nearest(this.m, a, k)
    if (kind === "elastic") for (const a of this.m) a.springs = near(a, 3)
    if (kind === "branching") {
      const root = this.m.reduce((r, a) => (a.ry > r.ry ? a : r), this.m[0]) // lowest point is the root
      this.root = root; const placed = [root]
      for (const a of [...this.m].sort((p, q) => len(p.rx - root.rx, p.ry - root.ry) - len(q.rx - root.rx, q.ry - root.ry))) {
        if (a === root) continue
        let best = placed[0], bd = Infinity
        for (const b of placed) { const d = len(b.rx - a.rx, b.ry - a.ry); if (d < bd && len(b.rx - root.rx, b.ry - root.ry) <= len(a.rx - root.rx, a.ry - root.ry)) { bd = d; best = b } }
        a.parent = best; a.L = bd; best.kids = (best.kids ?? 0) + 1; placed.push(a)
      }
    }
    if (kind === "articulated") { // order along the shape; each link keeps its rest length
      const ordered = [this.m[0]], left = new Set(this.m.slice(1))
      while (left.size) { const last = ordered.at(-1); let best = null, bd = Infinity; for (const b of left) { const d = len(b.rx - last.rx, b.ry - last.ry); if (d < bd) { bd = d; best = b } } ordered.push(best); left.delete(best); best.L = bd }
      this.chain = ordered
    }
  }

  step(dt = 1 / 60) {
    this.t += dt
    const m = this.m; if (!m.length) return
    if (this.mech) {
      this.mech.step(dt)
      if (this.whole) { const k = Math.min(1, 6 * dt)
        for (const c of this.clusters) { const q = c.kin.q, th = 2 * Math.atan2(q[2], q[0]), co = Math.cos(th), si = Math.sin(th)
          for (const a of c.members) { // offset turned with the cluster's Kin (rotation about world y in the x–z picture plane)
            const wx = a.ox, wz = -a.oy, gx = c.u.x + (wx * co + wz * si), gy = c.u.y - (-wx * si + wz * co)
            a.u.x += (gx - a.u.x) * k; a.u.y += (gy - a.u.y) * k } } }
      return
    }
    const k = Math.min(1, 6 * dt) // stiffness per frame
    if (this.kind === "rigid") {
      // shape matching: best rotation of rest offsets onto current offsets, then pull every member to its goal
      let cx = 0, cy = 0; for (const a of m) { cx += a.u.x; cy += a.u.y } cx /= m.length; cy /= m.length
      let dot = 0, crs = 0
      for (const a of m) { const px = a.u.x - cx, py = a.u.y - cy, qx = a.rx - this.rcx, qy = a.ry - this.rcy; dot += px * qx + py * qy; crs += qx * py - qy * px }
      const th = Math.atan2(crs, dot) * (1 - k), c = Math.cos(th), s = Math.sin(th)
      // the body as a whole travels to where it belongs (velocity with damping: it arrives, it doesn't jump)
      this.vx = (this.vx + (this.rcx - cx) * 4 * dt) * 0.88; this.vy = (this.vy + (this.rcy - cy) * 4 * dt) * 0.88
      const ncx = cx + this.vx, ncy = cy + this.vy
      for (const a of m) { const qx = a.rx - this.rcx, qy = a.ry - this.rcy; const gx = ncx + c * qx - s * qy, gy = ncy + s * qx + c * qy; a.u.x += (gx - a.u.x) * k; a.u.y += (gy - a.u.y) * k }
    } else if (this.kind === "articulated") {
      const head = this.chain[0]; head.u.x += (head.rx - head.u.x) * k; head.u.y += (head.ry - head.u.y) * k
      for (let it = 0; it < 3; it++) for (let i = 1; i < this.chain.length; i++) {
        const a = this.chain[i - 1].u, b = this.chain[i].u, L = this.chain[i].L, dx = b.x - a.x, dy = b.y - a.y, d = len(dx, dy) || 1e-9
        b.x = a.x + dx / d * L; b.y = a.y + dy / d * L
      }
      for (const a of this.chain) { a.u.x += (a.rx - a.u.x) * k * 0.15; a.u.y += (a.ry - a.u.y) * k * 0.15 } // the pose it reaches for
    } else if (this.kind === "elastic") {
      for (const a of m) { a.u.x += (a.rx - a.u.x) * k * 0.25; a.u.y += (a.ry - a.u.y) * k * 0.25 }
      for (const a of m) for (const [b, L] of a.springs) { const dx = b.u.x - a.u.x, dy = b.u.y - a.u.y, d = len(dx, dy) || 1e-9, f = (d - L) * 0.25; a.u.x += dx / d * f; a.u.y += dy / d * f; b.u.x -= dx / d * f; b.u.y -= dy / d * f }
    } else if (this.kind === "branching") {
      const r = this.root; r.u.x = r.rx; r.u.y = r.ry // the root is pinned
      const order = [...m].sort((p, q) => len(p.rx - r.rx, p.ry - r.ry) - len(q.rx - r.rx, q.ry - r.ry))
      for (const a of order) { if (!a.parent) continue
        const sway = (a.kids ? 0.15 : 1) * 0.004 * Math.sin(this.t * 1.7 + a.rx * 9) // tips move most, like wind on leaves
        const tx = a.rx + sway, ty = a.ry; a.u.x += (tx - a.u.x) * k * 0.4; a.u.y += (ty - a.u.y) * k * 0.4
        const p = a.parent.u, dx = a.u.x - p.x, dy = a.u.y - p.y, d = len(dx, dy) || 1e-9; a.u.x = p.x + dx / d * a.L; a.u.y = p.y + dy / d * a.L }
    } else if (this.kind === "fluid") {
      let cx = 0, cy = 0; for (const a of m) { cx += a.u.x; cy += a.u.y } cx /= m.length; cy /= m.length
      for (const a of m) { a.u.x += (this.rcx - cx) * k * 0.3 + (a.rx - a.u.x) * k * 0.05; a.u.y += (this.rcy - cy) * k * 0.3 + (a.ry - a.u.y) * k * 0.05 + 0.0006 } // drift home, fall a little
      const h = this.h
      // incompressible: no crowding. Only pairs closer than h can push, so bin by h (same pairs as all-pairs, far fewer checks)
      const bins = new Map(), key = (x, y) => Math.floor(x / h) * 73856093 ^ Math.floor(y / h) * 19349663
      m.forEach((a, i) => { const k = key(a.u.x, a.u.y); (bins.get(k) ?? bins.set(k, []).get(k)).push(i) })
      for (let i = 0; i < m.length; i++) { const a = m[i].u, cx = Math.floor(a.x / h), cy = Math.floor(a.y / h)
        for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) for (const j of bins.get((cx + ox) * 73856093 ^ (cy + oy) * 19349663) ?? []) {
          if (j <= i) continue; const b = m[j].u, dx = b.x - a.x, dy = b.y - a.y, d = len(dx, dy)
          if (d < h && d > 1e-9) { const f = (h - d) / d * 0.5; a.x -= dx * f; a.y -= dy * f; b.x += dx * f; b.y += dy * f } } }
      for (const a of m) a.u.y = Math.min(a.u.y, 1) // the floor holds it
    }
  }
}

// Which law a form takes when nothing else says: built things hold their shape (rigid), living things move by
// their kind. A person's design can later choose the law; this is only the default.
export const DEFAULT_LAW = { uploader: "rigid", stats: "rigid", chat: "rigid", page: "rigid", body: "articulated", plant: "branching", water: "fluid", cloth: "elastic" }
