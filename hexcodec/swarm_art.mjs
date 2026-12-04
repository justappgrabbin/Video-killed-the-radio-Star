// swarm_art.mjs — particles make the picture themselves (no scrapbooking). Faithful port of
//   Choi & Ahn, "A Swarm Art Based on Evolvable Boids with Genetic Programming", JAIT 8(1), 2017:
//   - every agent has three GP trees (R, G, B); terminals X, Y (its location) and R (a random number)
//   - 13 functions: AND OR XOR NOT, left shift (x2), right shift (/2), ADD SUB MUL, DIV (only if y > 0.0001),
//     SIN COS TAN (each x255)
//   - agents move by the three Boids rules (alignment, cohesion, separation)
//   - an agent leaves a dot only if its colour fits the target there better than the canvas colour
//   - at each evaluation an agent survives if it left more than THRESHOLD colours, else it is removed; each
//     survivor has one child, made by mutating its trees, placed at the parent's location; ends when none remain
// Not given in the paper (chosen here, marked): population, radii scaled to the small canvas, speeds,
// mutation rate, tree depth, "better" = smaller colour distance, threshold scaled to the evaluation period.
// ADDED (user's design):
//   - the 13 functions are the 13 places of the address, in order; an agent's starting trees are built from its
//     own 13-place address (each place picks how often its function appears)
//   - each agent carries the 5x5 state and 4 dualities; it can only touch the canvas once 3 dualities snapped
//   - MEMORY: what worked is remembered by place (placememory-style fingerprint of the spot); in a new picture
//     agents recall the trees that worked at similar places and start from them
import fs from "fs";
import { similarity } from "./vendor_synthia/placememory.js";

// SIZES by layer of the BHANTUGH chain (user): binary smallest ... Unicode biggest. A particle's layer comes from how
// much of its address it carries: all 13 places -> binary (finest); few places -> Unicode (broadest, paints Space).
export const LAYERS = [{ name: "binary", size: 1 }, { name: "ASCII", size: 2 }, { name: "NATO", size: 3 }, { name: "transliteration", size: 5 }, { name: "Unicode", size: 8 }];
export const LAYER_MIX = [5, 4, 3, 2, 1];   // more small than big
export const OPT = { sizes: true };
export const PLACES = ["dimension", "planet", "zodiac", "gate", "line", "color", "tone", "base", "degree", "minute", "second", "arc second", "house"];
const FN = [   // index i = place i
  ["AND", 2, (a, b) => (a | 0) & (b | 0)], ["OR", 2, (a, b) => (a | 0) | (b | 0)], ["XOR", 2, (a, b) => (a | 0) ^ (b | 0)],
  ["NOT", 1, a => ~(a | 0) & 255], ["SHL", 1, a => a * 2], ["SHR", 1, a => a / 2],
  ["ADD", 2, (a, b) => a + b], ["SUB", 2, (a, b) => a - b], ["MUL", 2, (a, b) => a * b / 255],
  ["DIV", 2, (a, b, y) => (y > 0.0001 && Math.abs(b) > 1e-9) ? a / b * 16 : a], ["SIN", 1, a => Math.sin(a / 40) * 255],
  ["COS", 1, a => Math.cos(a / 40) * 255], ["TAN", 1, a => Math.max(-255, Math.min(255, Math.tan(a / 80) * 255))],
];
export const P = { relativeThreshold: false, keepFrac: 0.6, pop: 120, steps: 2400, evalEvery: 200, threshold: 6, depth: 4, mutate: 0.2, maxSpeed: 1.2, maxForce: 0.08, rAlign: 10, rSep: 5 };   // marked: chosen here

let seed = 3; const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const clamp = v => Math.max(0, Math.min(255, Number.isFinite(v) ? v : 0));

/** A tree built from an address: place k's value biases how often function k is chosen. */
function grow(depth, weights) {
  if (depth === 0 || rand() < 0.25) { const t = rand(); return t < 0.4 ? { t: "X" } : t < 0.8 ? { t: "Y" } : { t: "R", v: rand() * 255 }; }
  let r = rand() * weights.reduce((a, b) => a + b, 0), f = 0; while ((r -= weights[f]) > 0) f++;
  return { f, a: grow(depth - 1, weights), b: FN[f][1] === 2 ? grow(depth - 1, weights) : null };
}
function evalTree(n, x, y) { if (n.t) return n.t === "X" ? x : n.t === "Y" ? y : n.v; const a = evalTree(n.a, x, y); return FN[n.f][2](a, n.b ? evalTree(n.b, x, y) : 0, y); }
const clone = n => JSON.parse(JSON.stringify(n));
function mutate(n, weights) { if (rand() < P.mutate) return grow(2, weights); if (n.t) { if (n.t === "R") n.v = clamp(n.v + (rand() - 0.5) * 40); return n; } n.a = mutate(n.a, weights); if (n.b) n.b = mutate(n.b, weights); return n; }

function pickLayer() { let r = rand() * LAYER_MIX.reduce((a, b) => a + b, 0), l = 0; while ((r -= LAYER_MIX[l]) > 0) l++; return l; }
function newAgent(x, y, trees = null, address = null, layer = null) {
  const L = OPT.sizes ? (layer ?? pickLayer()) : 0, carried = 13 - L * 2;       // places carried: 13, 11, 9, 7, 5
  const addr = address ?? PLACES.map((_, i) => i < carried ? Math.floor(rand() * 64) : 0);
  const weights = addr.map(v => 1 + v / 16);
  return { layer: L, x, y, vx: rand() - 0.5, vy: rand() - 0.5, addr, weights, trees: trees ?? [0, 1, 2].map(() => grow(P.depth, weights)), left: 0, duals: 0,
           state: Int8Array.from({ length: 25 }, (_, i) => i % 6 === 0 ? 1 : Math.round(rand() * 2) - 1) };
}
const colourOf = (a, x, y, W, H) => a.trees.map(t => clamp(evalTree(t, x / W * 255, y / H * 255)));
const snaps = a => (a.duals & 1) + (a.duals >> 1 & 1) + (a.duals >> 2 & 1) + (a.duals >> 3 & 1);

/** A spot's fingerprint for memory: its target colour coarsely + its position band + its neighbourhood contrast. */
function spotFingerprint(target, x, y, W, H) {
  const c = target[y][x], f = {};
  f["hue:" + c.map(v => v >> 6).join("")] = 3;
  f["band:" + Math.floor(y / H * 4) + "," + Math.floor(x / W * 4)] = 1;
  const n = target[Math.min(H - 1, y + 2)][Math.min(W - 1, x + 2)];
  f["edge:" + (Math.abs(n[0] - c[0]) + Math.abs(n[1] - c[1]) + Math.abs(n[2] - c[2]) > 90 ? 1 : 0)] = 2;
  return f;
}

export class PlaceMemory {   // Evolution's memory of what worked where
  constructor() { this.entries = []; }
  remember(fp, trees, gain) { this.entries.push({ fp, trees: clone(trees), gain }); if (this.entries.length > 40000) this.entries.splice(0, 5000); }
  recall(fp) { let best = null, bs = 0; for (const e of this.entries) { const s = similarity(fp, e.fp) * (1 + e.gain); if (s > bs) { bs = s; best = e; } } return best; }
  toJSON() { return JSON.stringify({ dimension: "Evolution", entries: this.entries }); }
  static fromJSON(s) { const m = new PlaceMemory(); m.entries = JSON.parse(s).entries; return m; }
}

export function paint(target, W, H, { memory = null, recallStart = false, words = [], log = () => {} } = {}) {
  const withWords = fp => { for (const w of words) fp["word:" + w] = 3; return fp; };
  const canvas = Array.from({ length: H }, () => Array.from({ length: W }, () => [0, 0, 0]));
  const layerMap = Array.from({ length: H }, () => new Array(W).fill(-1));   // which layer last painted each cell
  let agents = [];
  for (let i = 0; i < P.pop; i++) {
    const x = rand() * W, y = rand() * H;
    if (recallStart && memory) { const e = memory.recall(withWords(spotFingerprint(target, x | 0, y | 0, W, H))); agents.push(newAgent(x, y, e ? clone(e.trees) : null, null, e ? +(Object.keys(e.fp).find(k => k.startsWith("layer:"))?.slice(6) ?? 0) : null)); }
    else agents.push(newAgent(x, y));
  }
  const dist = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
  const curve = [];
  for (let step = 1; step <= P.steps && agents.length; step++) {
    for (const a of agents) {                      // Boids: alignment, cohesion, separation
      let ax = 0, ay = 0, cx = 0, cy = 0, sx = 0, sy = 0, n = 0, m = 0;
      for (const b of agents) { if (a === b) continue; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
        if (d < P.rAlign) { ax += b.vx; ay += b.vy; cx += b.x; cy += b.y; n++; } if (d < P.rSep && d > 0) { sx -= dx / d; sy -= dy / d; m++; } }
      let fx = 0, fy = 0;
      if (n) { fx += ax / n - a.vx + (cx / n - a.x) * 0.01; fy += ay / n - a.vy + (cy / n - a.y) * 0.01; }
      if (m) { fx += sx / m; fy += sy / m; }
      const fm = Math.hypot(fx, fy); if (fm > P.maxForce) { fx *= P.maxForce / fm; fy *= P.maxForce / fm; }
      a.vx += fx + (rand() - 0.5) * 0.1; a.vy += fy + (rand() - 0.5) * 0.1;
      const s = Math.hypot(a.vx, a.vy); if (s > P.maxSpeed) { a.vx *= P.maxSpeed / s; a.vy *= P.maxSpeed / s; }
      a.x = (a.x + a.vx + W) % W; a.y = (a.y + a.vy + H) % H;
      if (snaps(a) < 3) { if (rand() < 0.2) a.duals |= 1 << Math.floor(rand() * 4); continue; }   // unseen until 3 dualities snap
      const px = a.x | 0, py = a.y | 0, c = colourOf(a, px, py, W, H), size = LAYERS[a.layer].size, r = size / 2;
      let gain = 0;
      for (let yy = Math.max(0, Math.ceil(py - r + 0.5)); yy <= Math.min(H - 1, Math.floor(py + r - 0.5)); yy++)
        for (let xx = Math.max(0, Math.ceil(px - r + 0.5)); xx <= Math.min(W - 1, Math.floor(px + r - 0.5)); xx++) {
          const fall = size === 1 ? 1 : Math.max(0, 1 - Math.hypot(xx - px, yy - py) / (r + 0.5)) * 0.9 + 0.1;   // soft brush
          const t = target[yy][xx], old = canvas[yy][xx], nc = old.map((v, k) => v + (c[k] - v) * fall);
          const before = dist(old, t), after = dist(nc, t);
          if (after < before) { canvas[yy][xx] = nc; layerMap[yy][xx] = a.layer; gain += before - after; }
        }
      if (gain > 0) { a.left++; if (memory && gain > 60) memory.remember({ ...spotFingerprint(target, px, py, W, H), ["layer:" + a.layer]: 2 }, a.trees, Math.min(1, gain / 765 / size)); }
    }
    if (step % P.evalEvery === 0) {               // selection and reproduction
      const next = [];
      // paper: fixed threshold. CALIBRATED option: the bar moves with how hard the picture has become —
      // an agent survives if it is in the top keepFrac of contributors this round (and left at least one colour)
      let bar = P.threshold;
      if (P.relativeThreshold) { const lefts = agents.map(a => a.left).sort((x, y) => y - x); bar = Math.max(0, (lefts[Math.floor(lefts.length * P.keepFrac)] ?? 0) - 1e-9); }
      for (const a of agents) if (a.left > bar) { a.left = 0; next.push(a); const ch = newAgent(a.x, a.y, a.trees.map(t => mutate(clone(t), a.weights)), a.addr, a.layer); next.push(ch); }
      agents = next.slice(0, P.pop * 2);
      curve.push({ step, agents: agents.length, psnr: psnrOf(canvas, target, W, H) });
      log(`  step ${step}: agents ${agents.length}, picture ${curve[curve.length - 1].psnr.toFixed(1)} dB`);
    }
  }
  return { canvas, curve, layerMap };
}
export function psnrOf(a, b, W, H) { let se = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let k = 0; k < 3; k++) se += (a[y][x][k] - b[y][x][k]) ** 2; return se ? 10 * Math.log10(255 ** 2 / (se / (W * H * 3))) : 99; }
