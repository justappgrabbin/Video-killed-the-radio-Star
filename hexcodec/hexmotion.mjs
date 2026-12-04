// hexmotion.mjs — Movement for the hexagram codec, wired from the user's own modules. Rules only:
// no neural net, no training weights, no GPU.
//
//   moves      : morph.js PRIMITIVES.move (up, down, left, right, stay), taken at step sizes 1, 2, 4, 8
//   trial/keep : morph.js rule: try each behaviour, the host's own check is the only judge, keep the best
//                (here the check is how well the moved block matches the next frame)
//   mover      : formation_motion.js arrive(): the block's content unit is given its target and arrives there
//   recall     : placememory.js similarity() (weighted Jaccard) and its recall ranking sim * (1 + max(0, delta));
//                a situation is a bag of features, so similar situations are found, not only identical ones
//   XOR        : hexcodec stays for change inside a block; this file only carries content between blocks
//
// vendor_synthia/ holds formation_motion.js, placememory.js (+ health.js, lifecycle.js it imports) copied unchanged.
import { arrive } from "./vendor_synthia/formation_motion.js";
import { similarity } from "./vendor_synthia/placememory.js";
import { encodeBlock } from "./hexcodec.mjs";

const MORPH_MOVES = [[0, 1], [0, -1], [-1, 0], [1, 0], [0, 0]];          // morph.js PRIMITIVES.move, unchanged
const STEPS = [1, 2, 4, 8];
export const MOVES = [[0, 0], ...MORPH_MOVES.filter(([x, y]) => x || y).flatMap(([x, y]) => STEPS.map(s => [x * s, y * s]))];
const key = ([x, y]) => `${x},${y}`;

const px = (img, x, y) => img[Math.max(0, Math.min(img.length - 1, y))][Math.max(0, Math.min(img[0].length - 1, x))];
/** The block at (bx,by) if its content moved by (dx,dy) since `prev`. */
export function movedBlock(prev, bx, by, [dx, dy]) {
  return Array.from({ length: 8 }, (_, y) => Array.from({ length: 8 }, (_, x) => px(prev, bx * 8 + x - dx, by * 8 + y - dy)));
}
const blockOf = (img, bx, by) => movedBlock(img, bx, by, [0, 0]);
const sad = (a, b) => { let s = 0; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) s += Math.abs(a[y][x] - b[y][x]); return s; };
const mean = b => b.flat().reduce((s, v) => s + v, 0) / 64;

/** morph.js trial rule: every move is tried; the check (match with the next frame) is the only judge. */
export function bestMove(prev, next, bx, by) {
  const target = blockOf(next, bx, by);
  let best = { move: [0, 0], err: sad(movedBlock(prev, bx, by, [0, 0]), target) };
  const still = best.err;
  for (const m of MOVES) { const e = sad(movedBlock(prev, bx, by, m), target); if (e < best.err) best = { move: m, err: e }; }
  return { ...best, delta: still ? (still - best.err) / still : 0 };
}

/** A block's situation as a bag of features (placememory style): its shape, its edges with each neighbour,
 *  how it moved last time, how its neighbours moved last time. Relational, not absolute. */
export function situation(img, bx, by, lastMoves) {
  const f = {}, add = (k, w = 1) => f[k] = (f[k] ?? 0) + w;
  const here = blockOf(img, bx, by), m = mean(here);
  add("shape:" + (encodeBlock(here, "line", 1).terms[0]?.[0] ?? 0));
  const W = img[0].length / 8, H = img.length / 8;
  for (const [n, dx, dy] of [["L", -1, 0], ["R", 1, 0], ["U", 0, -1], ["D", 0, 1]]) {
    const nx = bx + dx, ny = by + dy;
    if (nx < 0 || ny < 0 || nx >= W || ny >= H) { add("edge" + n + ":out"); continue; }
    const d = mean(blockOf(img, nx, ny)) - m;
    add("edge" + n + ":" + (d > 24 ? "+" : d < -24 ? "-" : "="));
    add("nlast" + n + ":" + key(lastMoves[ny][nx]), 2);
  }
  add("last:" + key(lastMoves[by][bx]), 3);
  return f;
}

export class MotionMemory {
  constructor() { this.entries = []; }
  remember(fp, move, delta) { this.entries.push({ fp, move, delta }); }
  /** placememory.js recall ranking: sim * (1 + max(0, delta)), best first */
  recall(fp, k = 5) {
    return this.entries.map(e => ({ ...e, sim: similarity(fp, e.fp) })).filter(e => e.sim > 0)
      .sort((a, b) => b.sim * (1 + Math.max(0, b.delta)) - a.sim * (1 + Math.max(0, a.delta))).slice(0, k);
  }
  /** vote among the closest situations (weighted by their rank score) */
  choose(fp) {
    const top = this.recall(fp, 5); if (!top.length) return { move: [0, 0], known: false };
    const votes = new Map();
    for (const e of top) votes.set(key(e.move), (votes.get(key(e.move)) ?? 0) + e.sim * (1 + Math.max(0, e.delta)));
    const [best] = [...votes.entries()].sort((a, b) => b[1] - a[1])[0];
    return { move: best.split(",").map(Number), known: true, sim: top[0].sim };
  }
}

const grid = (H, W, v) => Array.from({ length: H }, () => Array.from({ length: W }, () => v));

/** Loop 1: watch real video. For every block and step, find the move by trial and remember the situation. */
export function watchVideo(mem, frames) {
  const H = frames[0].length / 8, W = frames[0][0].length / 8;
  let last = grid(H, W, [0, 0]);
  for (let t = 0; t + 1 < frames.length; t++) {
    const now = grid(H, W, [0, 0]);
    for (let by = 0; by < H; by++) for (let bx = 0; bx < W; bx++) {
      const b = bestMove(frames[t], frames[t + 1], bx, by);
      mem.remember(situation(frames[t], bx, by, last), b.move, b.delta);
      now[by][bx] = b.move;
    }
    last = now;
  }
}

/** One predicted step: each block's content unit is given its target and arrives (formation_motion.js arrive). */
export function predictStep(mem, img, last) {
  const H = img.length / 8, W = img[0].length / 8;
  const out = img.map(r => r.slice()), moves = grid(H, W, [0, 0]); let known = 0;
  for (let by = 0; by < H; by++) for (let bx = 0; bx < W; bx++) {
    const c = mem.choose(situation(img, bx, by, last)); if (c.known) known++;
    const unit = { x: bx * 8, y: by * 8, target: { x: bx * 8 + c.move[0], y: by * 8 + c.move[1] } };
    arrive(unit, { maxSpeed: 16, slowRadius: 0, dt: 1 });
    const m = [Math.round(unit.x - bx * 8), Math.round(unit.y - by * 8)];
    const blk = movedBlock(img, bx, by, m);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) out[by * 8 + y][bx * 8 + x] = blk[y][x];
    moves[by][bx] = m;
  }
  return { img: out, moves, known };
}

export function rollout(mem, keyframe, steps) {
  const H = keyframe.length / 8, W = keyframe[0].length / 8;
  let img = keyframe, last = grid(H, W, [0, 0]), known = 0; const frames = [];
  for (let s = 0; s < steps; s++) { const r = predictStep(mem, img, last); img = r.img; last = r.moves; known += r.known; frames.push(img); }
  return { frames, known };
}

/** Loop 2: watch its own output. Predict each step from the real previous frame; where the prediction
 *  misses, the move that actually happened is remembered (morph.js: keep what raises the check). */
export function selfCorrect(mem, frames) {
  const H = frames[0].length / 8, W = frames[0][0].length / 8;
  let last = grid(H, W, [0, 0]), added = 0;
  for (let t = 0; t + 1 < frames.length; t++) {
    const now = grid(H, W, [0, 0]);
    for (let by = 0; by < H; by++) for (let bx = 0; bx < W; bx++) {
      const fp = situation(frames[t], bx, by, last), guess = mem.choose(fp).move, real = bestMove(frames[t], frames[t + 1], bx, by);
      if (key(guess) !== key(real.move)) { mem.remember(fp, real.move, real.delta); added++; }
      now[by][bx] = real.move;
    }
    last = now;
  }
  return added;
}
