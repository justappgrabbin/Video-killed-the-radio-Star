// dragon3d.mjs — the dragon in 3D, on a plain processor: 3D distance fields raymarched per pixel (no GPU, no
// mesh, no model), the camera orbiting so the depth shows.
// PARTICLES are one pixel each and carry the user's structure:
//   5 of 5   : a 5x5 state — each of the five dimensions holds a reading of all five (row = the dimension
//              doing the reading, column = the dimension read); the diagonal is each one's own reading
//   4 duals  : the four contributing dimensions (Movement, Evolution, Being, Design) are each dual — one bit
//              each says which side is active; Space has no duality of its own, it is read from the four
//   3 snaps  : a particle is only SEEN in this (third) dimension once three of its four dualities have snapped
//              (been picked up); before that it travels unseen
// Timing: Tzolk'in (13 wing beat, 20 breath). Fire only on inhale THEN exhale. Speed from Ǝ = M·E².
import fs from "fs";
import { encodeFrame, decodeFrame } from "./hexcodec.mjs";
import { speed, breathGate } from "./engine_wire.mjs";

const W = +(process.argv[2] ?? 160), H = +(process.argv[3] ?? 120), FRAMES = +(process.argv[4] ?? 60), TIER = process.argv[5] ?? "base";
const DIMS = ["Movement", "Evolution", "Being", "Design", "Space"];

// ---- 3D distance fields
const v3 = (x, y, z) => [x, y, z], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.sqrt(dot(a, a));
const norm = a => mul(a, 1 / (len(a) || 1)), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sphere = (p, c, r) => len(sub(p, c)) - r;
function capsule(p, a, b, r) { const pa = sub(p, a), ba = sub(b, a), h = Math.max(0, Math.min(1, dot(pa, ba) / dot(ba, ba))); return len(sub(pa, mul(ba, h))) - r; }
function ellipsoid(p, c, r) { const q = sub(p, c), k0 = len([q[0] / r[0], q[1] / r[1], q[2] / r[2]]), k1 = len([q[0] / r[0] ** 2, q[1] / r[1] ** 2, q[2] / r[2] ** 2]); return k0 * (k0 - 1) / (k1 || 1e-9); }
function smin(a, b, k) { const h = Math.max(0, Math.min(1, 0.5 + 0.5 * (b - a) / k)); return b + (a - b) * h - k * h * (1 - h); }
function wing(p, root, tip, back, thick) {   // thin flat panel: distance to a triangle in 3D, thickened
  const ab = sub(tip, root), ac = sub(back, root), n = norm(cross(ab, ac)), ap = sub(p, root);
  const proj = sub(ap, mul(n, dot(ap, n)));
  const inside = (u, v, w) => { const e = sub(v, u), q = sub(add(root, proj), u); return dot(cross(e, q), n) >= 0; };
  const P = add(root, proj);
  if (inside(root, tip, P) && inside(tip, back, P) && inside(back, root, P)) return Math.abs(dot(ap, n)) - thick;
  return Math.min(capsule(p, root, tip, thick), capsule(p, tip, back, thick), capsule(p, back, root, thick));
}

const COL = { body: [0.62, 0.2, 0.24], belly: [0.86, 0.64, 0.38], wing: [0.42, 0.16, 0.26], horn: [0.92, 0.86, 0.72], eye: [1, 0.92, 0.35] };
function scene(p, t) {
  const flap = Math.sin(2 * Math.PI * (t % 13) / 13), b = t % 20, jaw = b >= 8 && b < 18 ? 0.22 : 0.05, bob = Math.sin(2 * Math.PI * b / 20) * 0.04;
  p = [p[0], p[1] - bob, p[2]];
  let d = ellipsoid(p, [0, 0, 0], [1.1, 0.55, 0.55]), m = "body";
  const put = (dd, mm, k = 0) => { const nd = k ? smin(d, dd, k) : Math.min(d, dd); if (dd < d) m = mm; d = nd; };
  put(capsule(p, [0.8, 0.2, 0], [1.4, 0.9, 0], 0.22), "body", 0.15);                       // neck
  put(capsule(p, [1.35, 1.0, 0], [1.95, 1.0, 0], 0.27), "body", 0.1);                      // head
  put(capsule(p, [1.45, 0.78, 0], [2.0, 0.78 - jaw, 0], 0.12), "body", 0.04);              // jaw
  put(capsule(p, [-0.9, -0.1, 0], [-1.8, -0.4, 0.3], 0.2), "body", 0.15);                   // tail
  put(capsule(p, [-1.8, -0.4, 0.3], [-2.4, 0.0, 0.5], 0.1), "body", 0.08);
  for (const z of [-0.3, 0.3]) for (const x of [-0.5, 0.5]) put(capsule(p, [x, -0.3, z], [x + 0.05, -0.95, z * 1.1], 0.11), "body", 0.08);   // legs
  put(ellipsoid(p, [0.15, -0.28, 0], [0.75, 0.28, 0.42]), "belly");
  for (const s of [-1, 1]) {
    put(wing(p, [-0.1, 0.35, 0.3 * s], [-0.7, 1.2 + flap * 0.35, (1.4 - flap * 0.3) * s], [0.6, 0.6 + flap * 0.15, (1.1 - flap * 0.2) * s], 0.03), "wing");
    put(capsule(p, [1.55, 1.2, 0.12 * s], [1.35, 1.65, 0.2 * s], 0.05), "horn");
    put(sphere(p, [1.82, 1.1, 0.2 * s], 0.06), "eye");
  }
  return [d, m];
}
function normalAt(p, t) { const e = 1e-3, f = q => scene(q, t)[0]; return norm([f([p[0] + e, p[1], p[2]]) - f([p[0] - e, p[1], p[2]]), f([p[0], p[1] + e, p[2]]) - f([p[0], p[1] - e, p[2]]), f([p[0], p[1], p[2] + e]) - f([p[0], p[1], p[2] - e])]); }

// ---- particles: one pixel, 5x5 state, 4 dualities, seen after 3 snaps
let seed = 11; const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
function newParticle(pos, vel) {
  const state = new Int8Array(25);                  // row = reader, col = read; values -1/0/+1 (ternary)
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) state[r * 5 + c] = r === c ? 1 : Math.round(rand() * 2) - 1;
  for (let c = 0; c < 4; c++) state[4 * 5 + c] = 0;   // Space reads only by interplay: filled as the duals snap
  return { pos, vel, state, duals: 0, age: 0 };      // duals: 4 bits, one per contributing dimension
}
const snapped = p => (p.duals & 1) + (p.duals >> 1 & 1) + (p.duals >> 2 & 1) + (p.duals >> 3 & 1);
function stepParticle(p) {
  p.pos = add(p.pos, p.vel); p.vel = add(mul(p.vel, 0.985), [0, 0.004, 0]); p.vel = add(p.vel, [(rand() - 0.5) * 0.004, (rand() - 0.5) * 0.004, (rand() - 0.5) * 0.004]);
  p.age++;
  const free = [0, 1, 2, 3].filter(i => !(p.duals >> i & 1));
  if (free.length && rand() < 0.45) { const i = free[Math.floor(rand() * free.length)]; p.duals |= 1 << i; p.state[4 * 5 + i] = p.state[i * 5 + i]; }   // a duality snaps; Space reads it
}
const FIRE = [[1, 0.98, 0.8], [1, 0.86, 0.32], [1, 0.55, 0.12], [0.86, 0.24, 0.08], [0.3, 0.26, 0.28]];
function fireColour(p) {
  const k = Math.min(FIRE.length - 1.001, p.age / 9), i = Math.floor(k), c = FIRE[i].map((v, j) => v + (FIRE[i + 1][j] - v) * (k - i));
  const tint = p.state.reduce((s, v) => s + v, 0) / 25 * 0.12;     // the 5x5 reading shades each particle a little
  return c.map(v => Math.max(0, Math.min(1, v + tint)));
}

// ---- camera and render
const frames = [], parts = []; let gate = breathGate(), seen = 0, unseen = 0;
for (let t = 0; t < FRAMES; t++) {
  const b = t % 20; if (b === 0) gate = breathGate();
  const out = b === 2 ? gate.fire("inhale") : b === 8 ? gate.fire("exhale") : gate.output;
  const firing = out === "fire" && b >= 8 && b < 18;
  const ang = 0.9 + t * 0.012, eye = [Math.sin(ang) * 6, 1.6, Math.cos(ang) * 6], target = [0.3, 0.3, 0];
  const fw = norm(sub(target, eye)), rt = norm(cross(fw, [0, 1, 0])), up = cross(rt, fw);
  const mouth = [2.05, 0.75, 0];
  if (firing) for (let k = 0; k < 120; k++) {
    const v = speed({ energy: 0.004 + rand() * 0.004, matter: 1, base: 0.12, z: 2 }) ;
    const dir = norm([1, -0.15 + (rand() - 0.5) * 0.35, (rand() - 0.5) * 0.35]);
    parts.push(newParticle(add(mouth, mul(dir, 0.05)), mul(dir, v)));
  }
  parts.forEach(stepParticle);
  for (let i = parts.length - 1; i >= 0; i--) if (parts[i].age > 40) parts.splice(i, 1);

  const rgb = [[], [], []], depth = [];
  for (let y = 0; y < H; y++) {
    const rr = [[], [], []], dr = [];
    for (let x = 0; x < W; x++) {
      const u = (x - W / 2) / H * 1.1, v = -(y - H / 2) / H * 1.1, rd = norm(add(add(fw, mul(rt, u)), mul(up, v)));
      let tt = 0, hit = null;
      for (let s = 0; s < 70 && tt < 14; s++) { const p = add(eye, mul(rd, tt)), [d, m] = scene(p, t); if (d < 1e-3) { hit = { p, m }; break; } tt += d; }
      let c;
      if (hit) {
        const n = normalAt(hit.p, t), L = norm([0.5, 0.8, 0.4]);
        const diff = Math.max(0, dot(n, L)), rim = Math.pow(1 - Math.max(0, -dot(n, rd)), 3) * 0.25;
        const glow = firing ? Math.max(0, 1 - len(sub(hit.p, mouth)) / 1.2) * 0.5 : 0;
        c = COL[hit.m].map((k, j) => k * (0.25 + 0.75 * diff) + rim + glow * [1, 0.55, 0.15][j]);
      } else { const g = Math.max(0, rd[1]); c = [0.08 + 0.2 * (1 - g), 0.07 + 0.1 * (1 - g), 0.2 + 0.15 * g]; if (rd[1] < -0.12) { const gp = add(eye, mul(rd, (-1.05 - eye[1]) / rd[1])); const chk = (Math.floor(gp[0] * 2) + Math.floor(gp[2] * 2)) & 1; c = chk ? [0.2, 0.17, 0.14] : [0.16, 0.13, 0.11]; } }
      for (let j = 0; j < 3; j++) rr[j].push(Math.min(1, c[j])); dr.push(hit ? tt : 1e9);
    }
    for (let j = 0; j < 3; j++) rgb[j].push(rr[j]); depth.push(dr);
  }
  for (const p of parts) {                                 // one pixel each, depth-tested against the dragon
    if (snapped(p) < 3) { unseen++; continue; } seen++;
    const q = sub(p.pos, eye), z = dot(q, fw); if (z <= 0.1) continue;
    const x = Math.round(W / 2 + dot(q, rt) / z / 1.1 * H), y = Math.round(H / 2 - dot(q, up) / z / 1.1 * H);
    if (x < 0 || y < 0 || x >= W || y >= H || z > depth[y][x]) continue;
    const c = fireColour(p); for (let j = 0; j < 3; j++) rgb[j][y][x] = Math.min(1, rgb[j][y][x] * 0.3 + c[j] * 0.9);
  }
  const img = rgb.map(ch => ch.map(r => r.map(v => Math.round(v * 255))));
  frames.push({ raw: img, hex: img.map(ch => decodeFrame(encodeFrame(ch, W, H, TIER, 16), TIER)) });
  if (t % 10 === 0) process.stderr.write(`frame ${t} particles ${parts.length}\n`);
}
fs.writeFileSync("dragon_frames.json", JSON.stringify({ W, H, frames: frames.map(f => f.hex), raw: frames.map(f => f.raw) }));
console.log(`particle draws: seen ${seen} (3+ dualities snapped), travelling unseen ${unseen}`);
