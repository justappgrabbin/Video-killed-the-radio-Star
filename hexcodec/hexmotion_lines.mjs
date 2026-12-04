// hexmotion_lines.mjs — Movement as a CHANGING LINE, plus the SPACE rule. Sits beside hexmotion.mjs
// (that file stays as it is; this one adds the user's two rules on top of it).
//
// Changing line: a block's motion is a 6-bit mask on its own hexagram. Lower trigram = horizontal, upper =
//   vertical (same split as the patterns). Line position = step size (line 1 -> 1, line 2 -> 2, line 3 -> 4).
//   Direction comes from the line itself: yin turning yang moves +, yang turning yin moves -.
//   So the same mask moves differently in different blocks: its meaning depends on where it lands.
// Space: a block with no texture (its strongest pattern under the threshold) belongs to Space. It is never
//   given a move of its own and nothing is learned from it; during playback it takes what its textured
//   neighbours are doing.
import { arrive } from "./vendor_synthia/formation_motion.js";
import { similarity } from "./vendor_synthia/placememory.js";
import { blockTransform } from "./hexcodec.mjs";
import { movedBlock } from "./hexmotion.mjs";

export const TEXTURE_MIN = 600;      // strongest non-flat pattern weight below this = no texture = Space

const blockOf = (img, bx, by) => movedBlock(img, bx, by, [0, 0]);
const sad = (a, b) => { let s = 0; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) s += Math.abs(a[y][x] - b[y][x]); return s; };
const mean = b => b.flat().reduce((s, v) => s + v, 0) / 64;

/** The block's own hexagram (its strongest non-flat pattern) and whether it has texture at all. */
export function blockHexagram(img, bx, by) {
  const c = blockTransform(blockOf(img, bx, by));
  let h = 0, w = 0; for (let k = 1; k < 64; k++) if (Math.abs(c[k]) > w) { w = Math.abs(c[k]); h = k; }
  return { hex: h, space: w < TEXTURE_MIN };
}

/** The changing-line rule: mask on hexagram -> move.
 *  rule "lines" : direction from the line's own value (yin->yang +, yang->yin -), steps 1,2,4 (first try, kept)
 *  rule "turn"  : in each trigram, lines 1-2 are the step (1,2 -> 0..3) times the dimension's RATE, and line 3
 *                 changing turns the direction around. Direction lives in the change itself, not in the block. */
export const RULE = { name: "turn", rate: 2 };
export function moveFromLines(hex, mask) {
  if (RULE.name === "lines") {
    let dx = 0, dy = 0;
    for (let i = 0; i < 3; i++) {
      if (mask >> i & 1) dx += (hex >> i & 1 ? -1 : 1) << i;
      if (mask >> (i + 3) & 1) dy += (hex >> (i + 3) & 1 ? -1 : 1) << i;
    }
    return [dx, dy];
  }
  const axis = t => ((t & 3) * RULE.rate) * (t & 4 ? -1 : 1);
  return [axis(mask & 7), axis(mask >> 3)];
}

export function bestMask(prev, next, bx, by, hex) {
  const target = blockOf(next, bx, by), still = sad(blockOf(prev, bx, by), target);
  let best = { mask: 0, err: still };
  for (let m = 1; m < 64; m++) { const e = sad(movedBlock(prev, bx, by, moveFromLines(hex, m)), target); if (e < best.err) best = { mask: m, err: e }; }
  return { ...best, delta: still ? (still - best.err) / still : 0 };
}

export function situation(img, bx, by, lastMasks, info) {
  const f = {}, add = (k, w = 1) => f[k] = (f[k] ?? 0) + w;
  const H = img.length / 8, W = img[0].length / 8, m = mean(blockOf(img, bx, by));
  add("hex:" + info[by][bx].hex);
  for (const [n, dx, dy] of [["L", -1, 0], ["R", 1, 0], ["U", 0, -1], ["D", 0, 1]]) {
    const nx = bx + dx, ny = by + dy;
    if (nx < 0 || ny < 0 || nx >= W || ny >= H) { add("edge" + n + ":out"); continue; }
    const d = mean(blockOf(img, nx, ny)) - m;
    add("edge" + n + ":" + (d > 24 ? "+" : d < -24 ? "-" : "="));
    add("nlast" + n + ":" + lastMasks[ny][nx], 2);
  }
  add("last:" + lastMasks[by][bx], 3);
  return f;
}

export const grid = (H, W, v) => Array.from({ length: H }, () => Array.from({ length: W }, () => v));
export const infoOf = img => Array.from({ length: img.length / 8 }, (_, by) => Array.from({ length: img[0].length / 8 }, (_, bx) => blockHexagram(img, bx, by)));

export class LineMemory {
  constructor() { this.entries = []; }
  remember(fp, mask, delta) { this.entries.push({ fp, mask, delta }); }
  choose(fp) {     // placememory.js ranking, weighted vote among the five closest
    const top = this.entries.map(e => ({ ...e, sim: similarity(fp, e.fp) })).filter(e => e.sim > 0)
      .sort((a, b) => b.sim * (1 + Math.max(0, b.delta)) - a.sim * (1 + Math.max(0, a.delta))).slice(0, 5);
    if (!top.length) return { mask: 0, known: false };
    const v = new Map(); for (const e of top) v.set(e.mask, (v.get(e.mask) ?? 0) + e.sim * (1 + Math.max(0, e.delta)));
    return { mask: [...v.entries()].sort((a, b) => b[1] - a[1])[0][0], known: true };
  }
}

/** Loop 1: watch real video (textured blocks only — Space is not learned from). */
export function watchVideo(mem, frames) {
  const H = frames[0].length / 8, W = frames[0][0].length / 8;
  let last = grid(H, W, 0), spaceSkipped = 0;
  for (let t = 0; t + 1 < frames.length; t++) {
    const info = infoOf(frames[t]), now = grid(H, W, 0);
    for (let by = 0; by < H; by++) for (let bx = 0; bx < W; bx++) {
      if (info[by][bx].space) { spaceSkipped++; continue; }
      const b = bestMask(frames[t], frames[t + 1], bx, by, info[by][bx].hex);
      mem.remember(situation(frames[t], bx, by, last, info), b.mask, b.delta);
      now[by][bx] = b.mask;
    }
    last = now;
  }
  return spaceSkipped;
}

/** One step: textured blocks move by their changing lines (arrive carries them); Space blocks take the
 *  move their textured neighbours make most. */
export function predictStep(mem, img, last) {
  const H = img.length / 8, W = img[0].length / 8, info = infoOf(img);
  const moves = grid(H, W, null), masks = grid(H, W, 0); let known = 0, space = 0;
  for (let by = 0; by < H; by++) for (let bx = 0; bx < W; bx++) {
    if (info[by][bx].space) continue;
    const c = mem.choose(situation(img, bx, by, last, info)); if (c.known) known++;
    const [dx, dy] = moveFromLines(info[by][bx].hex, c.mask);
    const unit = { x: bx * 8, y: by * 8, target: { x: bx * 8 + dx, y: by * 8 + dy } };
    arrive(unit, { maxSpeed: 16, slowRadius: 0, dt: 1 });
    moves[by][bx] = [Math.round(unit.x - bx * 8), Math.round(unit.y - by * 8)]; masks[by][bx] = c.mask;
  }
  for (let by = 0; by < H; by++) for (let bx = 0; bx < W; bx++) {
    if (moves[by][bx]) continue; space++;
    const v = new Map();
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const m = moves[by + dy]?.[bx + dx]; if (m) v.set(m.join(), (v.get(m.join()) ?? 0) + 1); }
    moves[by][bx] = v.size ? [...v.entries()].sort((a, b) => b[1] - a[1])[0][0].split(",").map(Number) : [0, 0];
  }
  const out = img.map(r => r.slice());
  for (let by = 0; by < H; by++) for (let bx = 0; bx < W; bx++) {
    const blk = movedBlock(img, bx, by, moves[by][bx]);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) out[by * 8 + y][bx * 8 + x] = blk[y][x];
  }
  return { img: out, masks, known, space };
}

export function rollout(mem, keyframe, steps) {
  const H = keyframe.length / 8, W = keyframe[0].length / 8;
  let img = keyframe, last = grid(H, W, 0), known = 0, space = 0; const frames = [];
  for (let s = 0; s < steps; s++) { const r = predictStep(mem, img, last); img = r.img; last = r.masks; known += r.known; space += r.space; frames.push(img); }
  return { frames, known, space };
}

/** Loop 2: own output vs. the real next frame; textured misses are remembered. */
export function selfCorrect(mem, frames) {
  const H = frames[0].length / 8, W = frames[0][0].length / 8;
  let last = grid(H, W, 0), added = 0;
  for (let t = 0; t + 1 < frames.length; t++) {
    const info = infoOf(frames[t]), now = grid(H, W, 0);
    for (let by = 0; by < H; by++) for (let bx = 0; bx < W; bx++) {
      if (info[by][bx].space) continue;
      const fp = situation(frames[t], bx, by, last, info), real = bestMask(frames[t], frames[t + 1], bx, by, info[by][bx].hex);
      if (mem.choose(fp).mask !== real.mask) { mem.remember(fp, real.mask, real.delta); added++; }
      now[by][bx] = real.mask;
    }
    last = now;
  }
  return added;
}
