// PCGRL environment on the dodeca–icosa board (ReWARD Appendix I.3, ported).
import { BOARD } from './geometry.mjs';

export const TILES = ['empty', 'wall', 'interactable', 'hazard', 'collectable'];
export const PASSABLE = new Set([0, 3, 4]);           // Interactable excluded from connectivity (I.1.3)
export const TASKS = ['region', 'path', 'interactable', 'hazard', 'collectable']; // RG PL IC HZ CL
export const N_ACTIONS = TILES.length + BOARD.maxDegree; // write 5 tiles | move to neighbour slot j

// ---- feature functions f_k(s), Eq. 34–38 -----------------------------------
function components(s) {
  const seen = new Int8Array(BOARD.N), comps = [];
  for (let i = 0; i < BOARD.N; i++) {
    if (seen[i] || !PASSABLE.has(s[i])) continue;
    const comp = [], q = [i]; seen[i] = 1;
    while (q.length) { const u = q.pop(); comp.push(u); for (const v of BOARD.adj[u]) if (!seen[v] && PASSABLE.has(s[v])) { seen[v] = 1; q.push(v); } }
    comps.push(comp);
  }
  return comps;
}
function eccentricity(s, src) {
  const d = new Int16Array(BOARD.N).fill(-1); d[src] = 0; const q = [src]; let m = 0;
  for (let h = 0; h < q.length; h++) { const u = q[h]; for (const v of BOARD.adj[u]) if (d[v] < 0 && PASSABLE.has(s[v])) { d[v] = d[u] + 1; if (d[v] > m) m = d[v]; q.push(v); } }
  return m;
}
export function measure(s, k) {
  switch (k) {
    case 0: return components(s).length;
    case 1: { let m = 0; for (const c of components(s)) for (const u of c) m = Math.max(m, eccentricity(s, u)); return m; } // traversable diameter
    default: { let n = 0; for (let i = 0; i < BOARD.N; i++) if (s[i] === k) n++; return n; } // IC=2 HZ=3 CL=4 match tile index
  }
}

// ---- executable reward, Eq. 43–49 -------------------------------------------
const W = [1.111, 2.275, 0.8912, 0.8912, 0.8912], LAMBDA_SP = 0.05;
export function loss(s, k, v) {
  const base = Math.abs(measure(s, k) - v);
  return k === 1 ? base + 0.5 * Math.abs(measure(s, 0) - 1) : base;
}
const specialNot = (s, k) => { let n = 0; for (const t of s) if (t >= 2 && t !== k) n++; return n; };
export function reward(prev, next, k, v) {
  const d = loss(prev, k, v) - loss(next, k, v);
  const sp = specialNot(next, k) - specialNot(prev, k);
  return Math.max(-2, Math.min(2, W[k] * d - LAMBDA_SP * sp));
}

// Progress, Eq. 11
export function progress(s0, sT, k, v) {
  const a = v - measure(s0, k), b = v - measure(sT, k);
  if (a === 0) return b === 0 ? 1 : 0;
  return 1 - Math.abs(b / a);
}

// ---- turtle environment ------------------------------------------------------
export const RESET_P = [0.30, 0.40, 0.10, 0.10, 0.10];
export const HORIZON = BOARD.N * 2 * 3; // max_board_scans = 3

export function randomBoard(rng, p = RESET_P) {
  const s = new Int8Array(BOARD.N);
  for (let i = 0; i < BOARD.N; i++) { let r = rng(), t = 0; while (t < 4 && r >= p[t]) { r -= p[t]; t++; } s[i] = t; }
  return s;
}

export class Env {
  constructor(rng) { this.rng = rng; }
  reset(task, target) {
    this.s = randomBoard(this.rng); this.s0 = this.s.slice(); this.pos = BOARD.centre;
    this.task = task; this.target = target; this.t = 0; return this.s;
  }
  step(a) {
    const prev = this.s.slice();
    if (a < TILES.length) this.s[this.pos] = a;
    else { const n = BOARD.adj[this.pos][a - TILES.length]; if (n !== undefined) this.pos = n; }
    this.t++;
    const r = a < TILES.length ? reward(prev, this.s, this.task, this.target) : 0;
    return { r, done: this.t >= HORIZON };
  }
}

export function mulberry32(seed) {
  return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
