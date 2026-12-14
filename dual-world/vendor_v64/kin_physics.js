// kin_physics.js — rigid-body core for the swarm, written fresh in JavaScript from Kinigami's published requirements
// and decisions (github.com/404khai/kinigami: AGENTS.md, Q35 physics formulation, Q43 simulated time, Q46–Q48 fixture
// validation, Q47 friction law, Q52–Q53 compliant link). No Kinigami code is copied (the repo carries no license);
// the behaviour is built from the written rules and checked against the repo's own preregistered numbers
// (criteria/fixture-validation/analytic-v1.json, criteria/qualification/compliant-link-v2.json).
//
// Rules followed (from those documents):
//  • Full 3D only: quaternion orientation, no planar constraint, no snapping, no pose or velocity correction.
//  • Separate rigid bodies; contact and links are compliant constraints with DECLARED stiffness k and damping c,
//    solved implicitly in one projected Gauss–Seidel pass (Q35 option D, Q52). Reported forces = solver impulses ÷ h.
//  • Integration is the trapezoidal rule (positions advance with the mean of old and new velocity, spring forces are
//    averaged over the step). For a linear spring this adds no numerical damping, so solver numerics cannot pass for
//    physical damping (PHY-006 / L7), and free fall is exact.
//  • Coulomb friction with separate static and kinetic coefficients, μs ≥ μk (Q47).
//  • Integer simulated time (ticks of 1 µs), explicit ordering, deterministic: same input → same bits.
//  • Gyroscopic term omitted (declared).
// Every number that is not from the published criteria is marked PROVISIONAL.

export const TICK_S = 1e-6 // Q43: time unit 1 µs

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const qmul = (p, q) => [p[0] * q[0] - p[1] * q[1] - p[2] * q[2] - p[3] * q[3], p[0] * q[1] + p[1] * q[0] + p[2] * q[3] - p[3] * q[2], p[0] * q[2] - p[1] * q[3] + p[2] * q[0] + p[3] * q[1], p[0] * q[3] + p[1] * q[2] - p[2] * q[1] + p[3] * q[0]]
const qconj = q => [q[0], -q[1], -q[2], -q[3]]
const rot = (q, v) => { const r = qmul(qmul(q, [0, ...v]), qconj(q)); return [r[1], r[2], r[3]] }
const irot = (q, v) => rot(qconj(q), v)
// rotation vector of a unit quaternion (shortest arc)
const qlog = q => { const s = q[0] < 0 ? -1 : 1, w = q[0] * s, v = [q[1] * s, q[2] * s, q[3] * s], n = Math.hypot(...v); return n < 1e-300 ? mul(v, 2) : mul(v, 2 * Math.atan2(n, w) / n) }
const qexp = th => { const a = Math.hypot(...th); if (a < 1e-300) return [1, 0, 0, 0]; const s = Math.sin(a / 2) / a; return [Math.cos(a / 2), th[0] * s, th[1] * s, th[2] * s] }
export const V = { add, sub, mul, dot, cross, rot, irot, qmul, qconj, qlog, qexp }

// Uniform cuboid. static:true gives an infinite-mass world anchor (Q52: fixture_validation only).
export function cuboid({ size, mass, pos = [0, 0, size[2] / 2], q = [1, 0, 0, 0], v = [0, 0, 0], w = [0, 0, 0], static: isStatic = false, collide = true }) {
  const [a, b, c] = size
  const I = [mass * (b * b + c * c) / 12, mass * (a * a + c * c) / 12, mass * (a * a + b * b) / 12]
  const h = size.map(s => s / 2), corners = []
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) corners.push([sx * h[0], sy * h[1], sz * h[2]])
  return { size, mass, I, isStatic, collide, invMass: isStatic ? 0 : 1 / mass, invI: isStatic ? [0, 0, 0] : I.map(x => 1 / x), pos: [...pos], q: [...q], v: [...v], w: [...w], corners, contacts: new Map(), force: [0, 0, 0], torque: [0, 0, 0], loads: [] }
}
const invIw = (b, x) => { if (b.isStatic) return [0, 0, 0]; const l = irot(b.q, x); return rot(b.q, [l[0] * b.invI[0], l[1] * b.invI[1], l[2] * b.invI[2]]) }

// ---- one constraint row between body A and body B (B may be null = the fixed world) ----
// J = { la, aa, lb, ab } linear/angular Jacobian parts; velocity along the row = la·vA + aa·wA + lb·vB + ab·wB
// hot loop: no allocation. r.ia / r.ib = world inverse inertia times the angular parts, fixed for the step
// (orientation does not change while the solver iterates), so each apply is plain multiply-adds.
function rowVel(r) {
  const A = r.A, la = r.la, aa = r.aa, v = A.v, w = A.w
  let s = la[0] * v[0] + la[1] * v[1] + la[2] * v[2] + aa[0] * w[0] + aa[1] * w[1] + aa[2] * w[2]
  const B = r.B; if (B) { const lb = r.lb, ab = r.ab, vb = B.v, wb = B.w; s += lb[0] * vb[0] + lb[1] * vb[1] + lb[2] * vb[2] + ab[0] * wb[0] + ab[1] * wb[1] + ab[2] * wb[2] }
  return s
}
function rowApply(r, d) {
  const A = r.A
  if (!A.isStatic) { const f = d * A.invMass, la = r.la, ia = r.ia, v = A.v, w = A.w; v[0] += la[0] * f; v[1] += la[1] * f; v[2] += la[2] * f; w[0] += ia[0] * d; w[1] += ia[1] * d; w[2] += ia[2] * d }
  const B = r.B
  if (B && !B.isStatic) { const f = d * B.invMass, lb = r.lb, ib = r.ib, v = B.v, w = B.w; v[0] += lb[0] * f; v[1] += lb[1] * f; v[2] += lb[2] * f; w[0] += ib[0] * d; w[1] += ib[1] * d; w[2] += ib[2] * d }
}
function rowMass(r) {
  r.ia = invIw(r.A, r.aa); if (r.B) r.ib = invIw(r.B, r.ab)
  let k = r.A.invMass * dot(r.la, r.la) + dot(r.aa, r.ia)
  if (r.B) k += r.B.invMass * dot(r.lb, r.lb) + dot(r.ab, r.ib)
  return k > 0 ? 1 / k : 0
}
// Compliant row. Positions advance trapezoidally, so the constraint at the end of the step is C₁ = C + h/2·(Jv₀ + Jv₁).
// The spring is evaluated at C + β·h·(Jv₀ + Jv₁):
//   β = 1/4 → spring averaged over the step (trapezoidal): no numerical damping. Used for links, whose modes are resolved.
//   β = 1/2 → spring at the end of the step (implicit end-point): damps modes the step cannot resolve. Used for contact,
//             whose declared stiffness is far beyond the step (that damping is solver numerics, and is said so here).
// Impulse λ = −h·[k·(C + β·h·(Jv₀ + Jv₁)) + c·Jv₁], written as Jv₁ + γλ + bias = 0.
function soft(r, h, k, c, C, jv0, beta = 0.25) {
  const D = h * (k * h * beta + c)
  if (D <= 0) { r.gamma = 0; r.bias = 0; r.kn = r.m; return }
  r.gamma = 1 / D; r.bias = h * k * (C + beta * h * jv0) / D
  r.kn = r.m > 0 ? 1 / (1 / r.m + r.gamma) : 0
}

// ---- 6-DOF compliant link (Q52): spring–damper between anchor frames ----
// spec: { A, B, pa, pb (anchor points in each body frame), axis (unit, body-A frame), L0, k:{axial,shear,torsion,bend}, c:{…} }
export function link(spec) {
  const { A, B } = spec
  const qRel0 = qmul(qconj(A.q), B.q) // rest relative orientation = as placed
  return { ...spec, qRel0, lam: [0, 0, 0, 0, 0, 0], broken: false }
}
function linkRows(L, h) {
  const { A, B } = L
  const a = rot(A.q, L.axis)
  // two perpendicular axes from anchor A's frame
  const t0 = Math.abs(L.axis[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]
  const e1b = cross(L.axis, t0), n1 = Math.hypot(...e1b), e1l = mul(e1b, 1 / n1), e2l = cross(L.axis, e1l)
  const axes = [a, rot(A.q, e1l), rot(A.q, e2l)]
  const ra = rot(A.q, L.pa), rb = rot(B.q, L.pb)
  const d = sub(sub(add(B.pos, rb), add(A.pos, ra)), mul(a, L.L0))
  // relative rotation of B w.r.t. A measured from rest, resolved in A's frame, then to world
  const th = rot(A.q, qlog(qmul(qconj(L.qRel0), qmul(qconj(A.q), B.q))))
  const rows = [], kk = L.k, cc = L.c
  axes.forEach((e, i) => {
    const r = { A, B, la: mul(e, -1), aa: mul(cross(ra, e), -1), lb: e, ab: cross(rb, e) }
    r.m = rowMass(r); soft(r, h, i ? kk.shear : kk.axial, i ? cc.shear : cc.axial, dot(d, e), rowVel(r))
    r.lam = L.lam[i]; r.slot = i; rows.push(r)
  })
  axes.forEach((e, i) => {
    const r = { A, B, la: [0, 0, 0], aa: mul(e, -1), lb: [0, 0, 0], ab: e }
    r.m = rowMass(r); soft(r, h, i ? kk.bend : kk.torsion, i ? cc.bend : cc.torsion, dot(th, e), rowVel(r))
    r.lam = L.lam[3 + i]; r.slot = 3 + i; rows.push(r)
  })
  return { rows, axes, d, th }
}

// one contact (normal row + two friction rows) between A and B (B null = the fixed world) at world point p, normal n
// pointing from A's surface toward B (pushes B along n). Declared k, c; Coulomb μs/μk (Q47).
function contactRow(A, B, p, n, gap, h, law, prev) {
  const rA = sub(p, A.pos), rB = B ? sub(p, B.pos) : null
  const mk = e => B ? { A, B, la: mul(e, -1), aa: mul(cross(rA, e), -1), lb: e, ab: cross(rB, e) } : { A, B: null, la: e, aa: cross(rA, e) }
  // world-tabletop rows are written from A's side (A is the body, the floor pushes it up along n)
  const r = mk(n); r.m = rowMass(r); r.p = p; r.gap = gap; r.law = law
  r.lam = prev?.n ?? 0; r.t = prev ? [...prev.t] : [0, 0]
  if (gap <= 0) soft(r, h, law.k, law.c, gap, rowVel(r), 0.5) // β = 1/2: damps what the step cannot resolve (contact)
  else { r.gamma = 0; r.bias = gap / h; r.kn = r.m }
  const t1 = Math.abs(n[2]) < 0.9 ? cross(n, [0, 0, 1]) : cross(n, [1, 0, 0]), t1n = mul(t1, 1 / Math.hypot(...t1)), t2 = cross(n, t1n)
  r.tr = [t1n, t2].map(e => { const tr = mk(e); tr.m = rowMass(tr); return tr })
  // Q47 regime: kinetic if this contact is already slipping at the start of the step, else static
  r.sliding = Math.hypot(rowVel(r.tr[0]), rowVel(r.tr[1])) > law.slip
  return r
}
function solveContact(r) {
  const dn = -r.kn * (rowVel(r) + r.bias + r.gamma * r.lam)
  const n0 = r.lam; r.lam = Math.max(0, n0 + dn); rowApply(r, r.lam - n0)
  if (!(r.law.ms > 0)) return
  const want = [r.t[0] - r.tr[0].m * rowVel(r.tr[0]), r.t[1] - r.tr[1].m * rowVel(r.tr[1])]
  const mag = Math.hypot(want[0], want[1]), lim = (r.sliding ? r.law.mk : r.law.ms) * r.lam
  const nt = mag <= lim ? want : [want[0] * lim / mag, want[1] * lim / mag]
  rowApply(r.tr[0], nt[0] - r.t[0]); rowApply(r.tr[1], nt[1] - r.t[1]); r.t = nt
}

export class World {
  // tabletop contact k, c: PROVISIONAL declared compliance of the fixture–tabletop contact (per contact point).
  constructor({ gravity = [0, 0, -9.80665], mu_static = 0.6, mu_kinetic = 0.45, k = 1e6, c = 200, iterations = 80, speculative = 1e-3, slipSpeed = 1e-5 } = {}) {
    if (!(mu_static >= mu_kinetic)) throw new Error("Q47: μs must be ≥ μk")
    Object.assign(this, { gravity, mu_static, mu_kinetic, k, c, iterations, speculative, slipSpeed })
    this.bodies = []; this.links = []; this.couplers = []; this.tick = 0
  }
  addBody(b) { this.bodies.push(b); return b }
  addLink(L) { this.links.push(L); return L }
  addCoupler(C) { this.couplers.push(C); return C }

  step(ticks) {
    if (!Number.isInteger(ticks) || ticks <= 0) throw new Error("step must be a positive integer number of ticks (Q43)")
    const h = ticks * TICK_S
    for (const b of this.bodies) { b.v0 = [...b.v]; b.w0 = [...b.w] }
    // constraint rows from the start-of-step state
    const table = { k: this.k, c: this.c, ms: this.mu_static, mk: this.mu_kinetic, slip: this.slipSpeed }
    const contacts = [], linkSets = []
    for (const b of this.bodies) {
      if (b.isStatic || !b.collide) continue
      const live = new Map()
      b.corners.forEach((lc, i) => {
        const r = rot(b.q, lc), p = add(b.pos, r)
        if (p[2] < this.speculative) { const row = contactRow(b, null, p, [0, 0, 1], p[2], h, table, b.contacts.get(i)); live.set(i, row); contacts.push(row) }
      })
      b.contacts = live
    }
    for (const C of this.couplers) { C.guide = guideContacts(C, h, this.speculative); contacts.push(...C.guide.values()) }
    for (const L of this.links) if (!L.broken && (L.e ?? 1) > 0) linkSets.push({ L, ...linkRows(L, h) })
    // external loads, gravity → velocities
    for (const b of this.bodies) {
      if (b.isStatic) continue
      let F = b.force, T = b.torque
      for (const Ld of b.loads) { const fw = Ld.world ? Ld.f : rot(b.q, Ld.f), rw = rot(b.q, Ld.p); F = add(F, fw); T = add(T, cross(rw, fw)) }
      b.v = add(b.v, mul(add(mul(this.gravity, b.mass), F), h * b.invMass))
      b.w = add(b.w, mul(invIw(b, T), h))
    }
    // warm start
    for (const r of contacts) { rowApply(r, r.lam); rowApply(r.tr[0], r.t[0]); rowApply(r.tr[1], r.t[1]) }
    for (const s of linkSets) for (const r of s.rows) rowApply(r, r.lam)
    // projected Gauss–Seidel: contacts (normal + Coulomb friction) and links in one loop (PHY-007)
    const all = [...contacts.map(r => ({ c: r })), ...linkSets.flatMap(s => s.rows.map(r => ({ l: r })))]
    const rev = [...all].reverse()
    for (let it = 0; it < this.iterations; it++) {
      const order = it % 2 ? rev : all // alternate sweep direction: no row is always first
      for (const o of order) {
        if (o.c) { solveContact(o.c); continue }
        const r = o.l, dl = -r.kn * (rowVel(r) + r.bias + r.gamma * r.lam); r.lam += dl; rowApply(r, dl)
      }
    }
    for (const r of contacts) r.n = r.lam
    for (const s of linkSets) for (const r of s.rows) s.L.lam[r.slot] = r.lam
    // trapezoidal pose update
    for (const b of this.bodies) {
      if (b.isStatic) { b.v = [0, 0, 0]; b.w = [0, 0, 0]; continue }
      b.pos = add(b.pos, mul(add(b.v0, b.v), h / 2))
      const wm = mul(add(b.w0, b.w), h / 2), nq = qmul(qexp(wm), b.q), Ln = Math.hypot(...nq); b.q = nq.map(x => x / Ln)
    }
    // solver-native reports
    for (const b of this.bodies) b.report = { h, contacts: [...b.contacts.values()].map(r => ({ point: r.p, r: sub(r.p, b.pos), normal: r.lam / h, tangent: [r.t[0] / h, r.t[1] / h], sliding: !!r.sliding })) }
    for (const L of this.links) L.report = null
    for (const s of linkSets) {
      const lam = s.L.lam
      // force/moment the link applies to B (A gets the opposite), in anchor-A axes: [axial, shear1, shear2], [torsion, bend1, bend2]
      s.L.report = { force: lam.slice(0, 3).map(x => x / h), moment: lam.slice(3).map(x => x / h), extension: s.axes.map(e => dot(s.d, e)), rotation: s.axes.map(e => dot(s.th, e)) }
    }
    this.tick += ticks
    // after the step, in this order: separation from solver-native loads, then the pawl (Q56 §6–7)
    for (const C of this.couplers) couplerAfterStep(C, h)
  }

  // canonical state hash: SHA-256 over the exact bytes of every body's state, in order
  async hash() {
    const f = new Float64Array(this.bodies.length * 13 + 1); let i = 0; f[i++] = this.tick
    for (const b of this.bodies) for (const x of [...b.pos, ...b.q, ...b.v, ...b.w]) f[i++] = x
    const d = await globalThis.crypto.subtle.digest("SHA-256", f.buffer)
    return [...new Uint8Array(d)].map(x => x.toString(16).padStart(2, "0")).join("")
  }
}

// ---------------- coupler: ball probe in a square-pyramid socket, latched by a pawl (Q56, Q60) ----------------
// Geometry in A's coupler frame: x along the axis a (out of A's face), y, z along A's other two body axes.
export const COUPLER = {
  D: 0.004, w: 0.004, rho: 0.002, stem: 0.004, half: 0.01, preload: 5e-5,
  kFull: { axial: 1e4, shear: 1e4, torsion: 1, bend: 1 }, zeta: 0.2,
  limits: { tension: 2.0, shear: 1.0, bend: 0.01, torsion: 0.005 },
  pawl: { uFull: 1e-3, vMax: 0.01, Fact: 0.3, muP: 0.3 },
  capture: { radial: 5e-5, axial: 1e-4 }, // v2 zone (Q60)
  guide: { k: 1e5, c: 50, slip: 1e-5 }
}
const closestSeg = (p, a, b) => { const ab = sub(b, a); let t = dot(sub(p, a), ab) / dot(ab, ab); t = Math.max(0, Math.min(1, t)); return add(a, mul(ab, t)) }
// closest point on a convex planar polygon (vertices in order)
function closestPoly(p, vs) {
  const nrm = cross(sub(vs[1], vs[0]), sub(vs[2], vs[0])), n = mul(nrm, 1 / Math.hypot(...nrm))
  const q = sub(p, mul(n, dot(sub(p, vs[0]), n)))
  let inside = true
  for (let i = 0; i < vs.length; i++) { const a = vs[i], b = vs[(i + 1) % vs.length]; if (dot(cross(sub(b, a), sub(q, a)), n) < 0) { inside = false; break } }
  if (inside) return q
  let best = null, bd = Infinity
  for (let i = 0; i < vs.length; i++) { const c = closestSeg(p, vs[i], vs[(i + 1) % vs.length]), d = Math.hypot(...sub(p, c)); if (d < bd) { bd = d; best = c } }
  return best
}
// the socket's surface pieces, each convex, wound so the normal points out of solid A
function socketPieces(G) {
  const { D, w, half: H } = G, P = (x, y, z) => [x, y, z], apex = P(-D, 0, 0)
  const m = [P(0, w, w), P(0, -w, w), P(0, -w, -w), P(0, w, -w)]
  const F = [P(0, H, H), P(0, -H, H), P(0, -H, -H), P(0, H, -H)]
  const pieces = []
  for (let i = 0; i < 4; i++) {
    const a = m[i], b = m[(i + 1) % 4]
    pieces.push({ id: "facet" + i, vs: [apex, b, a] })                  // facet: apex and one mouth edge
    pieces.push({ id: "face" + i, vs: [a, b, F[(i + 1) % 4], F[i]] })   // face band outside that mouth edge
  }
  // orient each piece's winding so its normal points into the open side (+x side / into the recess)
  for (const pc of pieces) { const n = cross(sub(pc.vs[1], pc.vs[0]), sub(pc.vs[2], pc.vs[0])), c = mul(pc.vs.reduce(add), 1 / pc.vs.length); if (dot(n, sub([0.001, 0, 0], c)) < 0 && pc.id.startsWith("face")) pc.vs.reverse(); if (pc.id.startsWith("facet") && dot(n, sub([-D / 2, 0, 0], c)) < 0) pc.vs.reverse() }
  return pieces
}
// coupler frame rotation: columns are a and the two other body axes of A
function frameOf(C) { const i = C.axisIndex, s = C.axisSign, j = (i + 1) % 3, k = (i + 2) % 3, ax = [0, 0, 0], ay = [0, 0, 0], az = [0, 0, 0]; ax[i] = s; ay[j] = 1; az[k] = s; return [ax, ay, az] }
const toBody = (F, x) => add(add(mul(F[0], x[0]), mul(F[1], x[1])), mul(F[2], x[2]))
const toFrame = (F, v) => [dot(F[0], v), dot(F[1], v), dot(F[2], v)]

// spec: { A, B, axisIndex (0|1|2), axisSign (±1) on A; B's probe face is B's same axis pointing back (−a in B),
//         guideFriction: {ms, mk}, u (pawl travel, m), command: 'engage'|'hold'|'release' }
export function coupler(spec) {
  const G = { ...COUPLER, ...(spec.params || {}) }
  const C = { ...spec, G, u: spec.u ?? 0, command: spec.command ?? "hold", F: null, pieces: socketPieces(G), prev: new Map(), state: "approaching", separated: null, pawlWork: 0, log: [] }
  C.F = frameOf(C)
  const { A, B } = C, m = (A.isStatic ? B.mass : A.mass * B.mass / (A.mass + B.mass)), I = (A.isStatic ? B.I[0] : A.I[0] * B.I[0] / (A.I[0] + B.I[0]))
  const xs = Math.SQRT2 * G.rho - G.D // seat point x = ρ/sin α − D (α = 45° here; general below)
  const alpha = Math.atan(G.w / G.D); C.xSeat = G.rho / Math.sin(alpha) - G.D
  C.pa = add(mul(C.F[0], G.half), toBody(C.F, [C.xSeat - G.preload, 0, 0]))       // anchor A: seat point moved δ deeper
  C.pb = mul(C.F[0], -(G.half + G.stem))                                            // anchor B: probe centre (B's face toward A is −a)
  const cf = (k, mm) => 2 * G.zeta * Math.sqrt(k * mm)
  C.link = link({ A, B, pa: C.pa, pb: C.pb, axis: C.F[0], L0: 0, k: { ...G.kFull }, c: { axial: cf(G.kFull.axial, m), shear: cf(G.kFull.shear, m), torsion: cf(G.kFull.torsion, I), bend: cf(G.kFull.bend, I) } })
  C.link.qRel0 = [1, 0, 0, 0] // rest relative orientation identity (Q56 §5)
  C.link.kFull = { ...C.link.k }; C.link.cFull = { ...C.link.c }
  setEngagement(C)
  return C
}
function setEngagement(C) {
  const e = Math.max(0, Math.min(1, C.u / C.G.pawl.uFull)); C.e = e; C.link.e = C.link.broken ? 0 : e
  for (const k in C.link.kFull) { C.link.k[k] = e * C.link.kFull[k]; C.link.c[k] = e * C.link.cFull[k] }
}
// ball centre in A's coupler frame (origin at A's face centre)
function ballInFrame(C) {
  const { A, B } = C, cW = add(B.pos, rot(B.q, C.pb)), local = irot(A.q, sub(cW, A.pos))
  return toFrame(C.F, sub(local, mul(C.F[0], C.G.half)))
}
function guideContacts(C, h, spec) {
  const { A, B, G } = C, c = ballInFrame(C), live = new Map(), seen = []
  const law = { k: G.guide.k, c: G.guide.c, slip: G.guide.slip, ms: C.guideFriction?.ms ?? 0, mk: C.guideFriction?.mk ?? 0 }
  for (const pc of C.pieces) {
    const q = closestPoly(c, pc.vs), d = Math.hypot(...sub(c, q)), gap = d - G.rho
    if (gap >= spec) continue
    if (seen.some(s => Math.hypot(...sub(s, q)) < 1e-12)) continue // a shared edge or corner is one contact, not two
    seen.push(q)
    const nF = mul(sub(c, q), 1 / d), n = rot(A.q, toBody(C.F, nF))
    const p = add(A.pos, rot(A.q, add(mul(C.F[0], G.half), toBody(C.F, q))))
    live.set(pc.id + ":" + q.map(x => x.toFixed(12)).join(), contactRow(A, B, p, n, gap, h, law, C.prev.get(pc.id)))
  }
  C.prev = new Map([...live].map(([k, r]) => [k.split(":")[0], r]))
  return live
}
// after-step: separation (solver-native loads vs engagement-scaled limits), then pawl update
function couplerAfterStep(C, h) {
  const { G, link: L } = C, rep = L.report, P = G.pawl
  let sepNow = false
  if (rep && !L.broken) {
    const T = -rep.force[0], S = Math.hypot(rep.force[1], rep.force[2]), Mb = Math.hypot(rep.moment[1], rep.moment[2]), Mt = Math.abs(rep.moment[0]), e = C.e
    const over = T > e * G.limits.tension ? "tension" : S > e * G.limits.shear ? "shear" : Mb > e * G.limits.bend ? "bending" : Mt > e * G.limits.torsion ? "torsion" : null
    if (over) { L.broken = true; sepNow = true; C.separated = { kind: C.command === "release" ? "released_under_load" : "separated_overload", axis: over, load: { T, S, Mb, Mt }, tick: null } }
  }
  // pawl: cam-out Q = −½ Σ k_full C² / u_full, friction μp·max(0, tension)
  const Cs = rep ? [...rep.extension, ...rep.rotation] : [0, 0, 0, 0, 0, 0], kf = L.kFull, kk = [kf.axial, kf.shear, kf.shear, kf.torsion, kf.bend, kf.bend]
  const sumKC2 = Cs.reduce((s, x, i) => s + kk[i] * x * x, 0), Q = -0.5 * sumKC2 / P.uFull
  const N = rep ? Math.max(0, -rep.force[0]) : 0, fric = P.muP * N
  const u0 = C.u; C.stalled = false
  if (C.command === "engage") {
    const b = ballInFrame(C), inZone = Math.hypot(b[1], b[2]) <= G.capture.radial && Math.abs(b[0] - C.xSeat) <= G.capture.axial
    if (P.Fact - Math.abs(Q) > fric && (C.u > 0 || inZone) && !(L.broken && C.u > 0)) C.u = Math.min(P.uFull, C.u + P.vMax * h); else C.stalled = true
  } else if (C.command === "release") {
    if (P.Fact + Math.abs(Q) > fric) C.u = Math.max(0, C.u - P.vMax * h); else C.stalled = true
  }
  if (C.u === 0 && L.broken) { L.broken = false; L.lam = [0, 0, 0, 0, 0, 0] } // may form again only through u = 0
  const wasLinked = !L.broken && u0 > 0
  setEngagement(C)
  // pawl work = change in stored link energy at fixed stretch (reported for the energy audit)
  const dW = 0.5 * (C.e - Math.max(0, Math.min(1, u0 / P.uFull))) * sumKC2
  C.pawlWork += (wasLinked || u0 === 0) ? dW : 0
  if (!wasLinked && C.u > 0 && !L.broken) L.lam = [0, 0, 0, 0, 0, 0]
  // CPL-001 classification, computed from continuous state only (the solver never reads it)
  const guide = C.guide?.size > 0, linked = !L.broken && C.u > 0
  C.state = sepNow || (L.broken) ? "separated" : C.stalled && C.command === "release" ? "latch_blocked" : C.command === "release" && linked ? "releasing" : linked && C.e >= 1 ? "locked" : linked ? "latching" : guide ? "aligning" : "approaching"
}

// Kinigami's result labels (AGENTS.md): every result is exactly one of these
export const LABELS = ["exploratory", "oracle", "fixture", "uncertain", "validated_acceptance"]
