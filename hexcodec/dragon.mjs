// dragon.mjs — a dragon breathing fire, made by rules only: shapes are distance fields (math, no stored
// drawing), the flame is a swarm of particles using morph.js primitives (appear, move, wander, leave colour),
// timing is the Tzolk'in (13 wing-beat, 20 breath), fire happens only when the breath gate sees inhale THEN
// exhale, flame speed comes from Ǝ = M·E², roles are settled by best response over the 24 arrangements,
// and every frame is rendered through the hexagram patterns (hexcodec) at the chosen tier.
import fs from "fs";
import { encodeFrame, decodeFrame } from "./hexcodec.mjs";
import { speed, assignRoles, DIMS, breathGate } from "./engine_wire.mjs";

const W = 128, H = 96, FRAMES = +(process.argv[2] ?? 60), TIER = process.argv[3] ?? "tone";

// ---- roles: four swarm groups (one per dimension) settle onto four jobs
const JOBS = [{ job: "hold the body", dim: "Being" }, { job: "carry the flame", dim: "Movement" },
              { job: "remember the trail", dim: "Evolution" }, { job: "time the breath", dim: "Design" }];
const units = DIMS.map(d => ({ dim: d }));
const PARTNER = { Being: "Design", Design: "Being", Movement: "Evolution", Evolution: "Movement" };   // crystal / monopole pairing
const fit = (u, j) => u.dim === j.dim ? 1 : PARTNER[u.dim] === j.dim ? 0.3 : 0;
const roles = assignRoles(units, JOBS, fit, [3, 2, 1, 0]);             // start scrambled on purpose
const holder = Object.fromEntries(roles.assignment.map((j, u) => [JOBS[j].job, units[u].dim]));

// ---- distance-field shapes
const len = (x, y) => Math.hypot(x, y);
const circle = (px, py, cx, cy, r) => len(px - cx, py - cy) - r;
const ellipse = (px, py, cx, cy, rx, ry) => (len((px - cx) / rx, (py - cy) / ry) - 1) * Math.min(rx, ry);
function capsule(px, py, ax, ay, bx, by, r) { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy))); return len(px - ax - t * dx, py - ay - t * dy) - r; }
function tri(px, py, a, b, c) {      // signed distance to a triangle (negative inside)
  const e = [[a, b], [b, c], [c, a]]; let d = Infinity, s = 0;
  for (const [p, q] of e) { const ex = q[0] - p[0], ey = q[1] - p[1], wx = px - p[0], wy = py - p[1];
    const t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey))); d = Math.min(d, len(wx - t * ex, wy - t * ey));
    s += (ex * wy - ey * wx) > 0 ? 1 : -1; }
  return Math.abs(s) === 3 ? -d : d;
}
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

function dragonField(px, py, t) {
  const flap = Math.sin(2 * Math.PI * (t % 13) / 13);                 // 13-cycle wing beat
  const bob = Math.sin(2 * Math.PI * (t % 20) / 20) * 1.2;           // Being moves slowly
  const breathe = t % 20, jaw = breathe >= 8 && breathe < 18 ? 4 : 1;
  const y = py - bob;
  const parts = [
    ["wing", tri(px, y, [44, 50], [24 + flap * 4, 16 - flap * 10], [64, 34 - flap * 6]), [92, 40, 60]],
    ["body", ellipse(px, y, 50, 62, 23, 12), [150, 52, 60]],
    ["belly", ellipse(px, y, 54, 67, 15, 6), [214, 160, 96]],
    ["tail", Math.min(capsule(px, y, 30, 64, 14, 74, 5), capsule(px, y, 14, 74, 6, 62, 3)), [150, 52, 60]],
    ["spike", tri(px, y, [2, 60], [8, 54], [10, 64]), [92, 40, 60]],
    ["leg", Math.min(capsule(px, y, 42, 70, 40, 82, 3.5), capsule(px, y, 60, 70, 62, 82, 3.5)), [130, 44, 52]],
    ["neck", capsule(px, y, 64, 56, 80, 40, 6), [150, 52, 60]],
    ["head", capsule(px, y, 78, 37, 93, 37, 7), [160, 56, 64]],
    ["jaw", capsule(px, y, 80, 43, 95, 43 + jaw, 3), [150, 52, 60]],
    ["horn", Math.min(tri(px, y, [78, 32], [72, 22], [82, 31]), tri(px, y, [84, 31], [82, 21], [88, 31])), [230, 214, 180]],
    ["eye", circle(px, y, 88, 34, 1.6), [250, 230, 90]],
  ];
  let best = null;
  for (const [name, d, col] of parts) if (d <= 0.5) best = { name, d, col };   // painted back to front
  return best;
}

// ---- fire swarm (morph.js primitives: appear at the mouth, move, wander, leave colour)
let seed = 7; const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const flame = [];
const FIRE = [[255, 250, 200], [255, 220, 80], [255, 140, 30], [220, 60, 20], [90, 70, 70]];
function fireColour(age) { const k = Math.min(FIRE.length - 1.001, age / 6); const i = Math.floor(k); return mix(FIRE[i], FIRE[i + 1], k - i); }

const frames = []; let gate = breathGate(), log = [];
for (let t = 0; t < FRAMES; t++) {
  const b = t % 20;
  if (b === 0) gate = breathGate();
  const out = b === 2 ? gate.fire("inhale") : b === 8 ? gate.fire("exhale") : gate.output;
  if (t < 20 && (b === 2 || b === 8)) log.push(`t=${t} ${b === 2 ? "inhale" : "exhale"} -> ${out ?? "nothing"}`);
  const firing = out === "fire" && b >= 8 && b < 18;
  if (firing) for (let k = 0; k < 14; k++) {
    const v = speed({ energy: 6 + rand() * 4, matter: 1, base: 3, z: 2 });  // Ǝ = M·E²: at z = 2 the cap is the base
    const ang = (rand() - 0.5) * 0.5 + 0.12;
    flame.push({ x: 97, y: 44 + Math.sin(2 * Math.PI * b / 20) * 1.2, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, age: 0, r: 1.5 });
  }
  for (const p of flame) { p.x += p.vx; p.y += p.vy; p.vy -= 0.06; p.x += (rand() - 0.5) * 0.8; p.age += 1; p.r += 0.35; }
  for (let i = flame.length - 1; i >= 0; i--) if (flame[i].age > 30 || flame[i].x > W + 10) flame.splice(i, 1);

  const img = [[], [], []];
  for (let y = 0; y < H; y++) { const rows = [[], [], []];
    for (let x = 0; x < W; x++) {
      let c = y > 84 ? [70, 60, 50] : mix([18, 22, 48], [70, 50, 80], y / 84);          // ground and dusk sky
      const d = dragonField(x, y, t); if (d) c = mix(d.col, [0, 0, 0], d.name === "body" ? Math.max(0, (y - 56) / 40) : 0);
      if (out === "glow" && Math.hypot(x - 96, y - 42) < 3) c = [255, 180, 60];
      for (const p of flame) { const dd = Math.hypot(x - p.x, y - p.y); if (dd < p.r) { const a = (1 - dd / p.r) * 0.85; c = mix(c, fireColour(p.age), a); } }
      for (let ch = 0; ch < 3; ch++) rows[ch].push(Math.max(0, Math.min(255, Math.round(c[ch])))); }
    for (let ch = 0; ch < 3; ch++) img[ch].push(rows[ch]); }
  const rendered = img.map(chan => decodeFrame(encodeFrame(chan, W, H, TIER, 16), TIER));     // through the hexagram patterns
  frames.push({ raw: img, hex: rendered });
}
fs.writeFileSync("dragon_frames.json", JSON.stringify({ W, H, frames: frames.map(f => f.hex), raw: frames.map(f => f.raw) }));
console.log("roles settled in", roles.steps, "swaps:", holder);
console.log(log.join("\n"));
