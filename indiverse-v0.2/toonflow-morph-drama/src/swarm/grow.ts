// Filling in what no picture showed. The net is emergent_net.js (Experiential-swarm), run unchanged on the hair of every
// face in the cast together: a unit for each hexagram here, beside and below, wired only where a channel joins them, and
// strengthened when they are seen together. What stays is how strongly each hexagram holds to its neighbours
// (hair-net.json). Growing starts at the edge of the hair in the picture and goes inward, one hexagram at a time, each
// one held by the neighbours it already has. Its colour comes along from them.
import raw from './hair-net.json';
import { encode } from './vendor/boolean-encode.js';

const read = (s: string) => Float32Array.from(atob(s), (c) => (c.charCodeAt(0) / 255) ** 2), side = new Float32Array(4096), down = new Float32Array(4096);

// ---- it keeps learning ----
// The same rule as the net's own, w += rate·a·a − decay·w, with the rate shrinking as it has seen more: every place it
// ever looked at counts the same, so somebody new is one more voice and nobody is washed away. Tested both ways: more
// faces make it better at hair it never saw, and turning one photo up louder makes it worse. Of a photo only this
// stays: which hexagrams were seen together, and how often.
const FIRE = 5 * Math.tanh(1) ** 2, KEY = 'morph-hair-1'; // where the net's own rule settles, for something always seen
export interface HairLesson { id: string; says: string; saw: number; side: number[]; down: number[] }
let lessons: HairLesson[] = []; try { lessons = JSON.parse(localStorage.getItem(KEY) ?? '[]') as HairLesson[]; } catch { /* starts from what it came with */ }
const live = (w: Float32Array, seen: number[], n: number, before: number, most: number) => { const stay = before / (before + n); for (let i = 0; i < w.length; i++) w[i] *= stay; for (let i = 0; i < seen.length; i += 2) w[seen[i]] += (FIRE * seen[i + 1]) / (before + n) / most; };
/** Everything is made again from the lessons, so the last one can always be taken back. */
const again = () => { side.set(read(raw.side)); down.set(read(raw.down)); let n = raw.saw; for (const l of lessons) { live(side, l.side, l.saw, n, raw.most[0]); live(down, l.down, l.saw, n, raw.most[1]); n += l.saw; } }; again();
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(lessons)); } catch { /* private window */ } };
export const hairLessons = (): HairLesson[] => lessons;
export function unlearnHair(): HairLesson | null { const l = lessons[lessons.length - 1] ?? null; if (l) { lessons = lessons.slice(0, -1); again(); keep(); } return l; }
/** What stands beside and below what, in hair. `d` is the picture with eyes to mouth 32 dots apart. */
export function lookAtHair(d: Uint8ClampedArray, w: number, h: number, hair: Uint8Array): { side: Map<number, number>; down: Map<number, number>; saw: number } {
  const e = encode({ data: d, W: w, H: h }, 1), g = new Int16Array(e.cols * e.rows).fill(-1), out = { side: new Map<number, number>(), down: new Map<number, number>(), saw: 0 };
  for (let y = 0; y < e.rows; y++) for (let x = 0; x < e.cols; x++) { let all = true; for (let q = 0; q < 6; q++) if (!hair[(y * 3 + (q >> 1)) * w + x * 2 + (q & 1)]) all = false; if (all) g[y * e.cols + x] = 0; } for (const c of e.cells) if (g[c.cy * e.cols + c.cx] === 0) g[c.cy * e.cols + c.cx] = c.hex;
  for (let y = 0; y < e.rows - 1; y++) for (let x = 0; x < e.cols - 1; x++) { const a = g[y * e.cols + x], b = g[y * e.cols + x + 1], c = g[(y + 1) * e.cols + x]; if (a < 0 || b < 0 || c < 0) continue; out.saw++; out.side.set(a * 64 + b, (out.side.get(a * 64 + b) ?? 0) + 1); out.down.set(a * 64 + c, (out.down.get(a * 64 + c) ?? 0) + 1); } return out;
}
/** Learn the hair of somebody new, once. */
export function learnHair(id: string, says: string, seen: ReturnType<typeof lookAtHair>): boolean {
  if (seen.saw < 150 || lessons.some((l) => l.id === id)) return false; const flat = (m: Map<number, number>) => [...m].flat(); lessons = [...lessons, { id, says, saw: seen.saw, side: flat(seen.side), down: flat(seen.down) }].slice(-40); again(); keep(); return true;
}
/** How strongly it holds to what really stands beside what, 0 to 1. */
export function holdsHair(seen: ReturnType<typeof lookAtHair>): number { let n = 0, k = 0; for (const [ab, c] of seen.side) { let all = 1e-9; const a = ab >> 6; for (let j = 0; j < 64; j++) all += side[a * 64 + j]; k += (side[ab] / all) * c; n += c; } return n ? k / n : 0; }
/** How many of six lines it gets right about what stands beside what. */
export function knowsHair(seen: ReturnType<typeof lookAtHair>): number { let n = 0, k = 0; for (const [ab, c] of seen.side) { const a = ab >> 6; let best = 0; for (let j = 1; j < 64; j++) if (side[a * 64 + j] > side[a * 64 + best]) best = j; let x = best ^ (ab & 63), miss = 0; while (x) { miss += x & 1; x >>= 1; } k += (6 - miss) * c; n += c; } return n ? k / n : 0; }

export interface Grown { cols: number; rows: number; hex: Int16Array; tone: Uint8Array; far: Uint8Array }
/** `d` is the head at half size. `owns`: the main colours of this person's hair. Everything grown keeps coming back to the nearest one. `known`: 1 hair the picture shows at its edge, 2 a place to fill, 0 not head. */
export function grow(d: Uint8ClampedArray, w: number, h: number, known: Uint8Array, seed: number, owns: number[][]): Grown {
  const e = encode({ data: d, W: w, H: h }, 1), n = e.cols * e.rows, g: Grown = { cols: e.cols, rows: e.rows, hex: new Int16Array(n).fill(-1), tone: new Uint8Array(n * 3), far: new Uint8Array(n) }, todo = new Uint8Array(n), hex = new Uint8Array(n); let r = (seed * 7919 + 13) % 2147483647; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const home = (m: number[]) => { let b = owns[0], d = 1e9; for (const o of owns) { const q = Math.abs(o[0] - m[0]) + Math.abs(o[1] - m[1]) + Math.abs(o[2] - m[2]); if (q < d) { d = q; b = o; } } return b; };
  for (const c of e.cells) hex[c.cy * e.cols + c.cx] = c.hex; let sum = 0, many = 0;
  for (let cy = 0; cy < e.rows; cy++) for (let cx = 0; cx < e.cols; cx++) {
    const u = cy * e.cols + cx; let edge = 0, open = 0; const m = [0, 0, 0]; let light = 0, dark = 0, on = 0; for (let q = 0; q < 6; q++) { const o = (cy * 3 + (q >> 1)) * w + cx * 2 + (q & 1), k = known[o]; if (k === 1) edge++; if (k) open++; const l = d[o * 4] * 0.2126 + d[o * 4 + 1] * 0.7152 + d[o * 4 + 2] * 0.0722; for (let i = 0; i < 3; i++) m[i] += d[o * 4 + i] / 6; if ((hex[u] >> (5 - q)) & 1) { light += l; on++; } else dark += l; }
    if (edge > 4) { const own = home(m); g.hex[u] = hex[u]; for (let i = 0; i < 3; i++) g.tone[u * 3 + i] = own[i] + Math.max(-38, Math.min(38, m[i] - own[i])) * 0.7; g.far[u] = on && on < 6 ? Math.min(60, light / on - dark / (6 - on)) : 0; sum += g.far[u]; many++; } else if (open > 1) todo[u] = 1;
  }
  const usual = many ? Math.min(30, sum / many) : 0, c = e.cols, near = (u: number): Array<[number, number]> => { const x = u % c, out: Array<[number, number]> = []; if (x) out.push([u - 1, 0]); if (x < c - 1) out.push([u + 1, 1]); if (u >= c) out.push([u - c, 2]); if (u < n - c) out.push([u + c, 3]); return out.filter(([v]) => g.hex[v] >= 0); };
  let rim: number[] = []; for (let u = 0; u < n; u++) if (todo[u] && near(u).length) rim.push(u);
  while (rim.length) { // ring after ring, from what is known toward the middle
    const made: Array<[number, number, number[], number]> = [];
    for (const u of rim) { const by = near(u), want = new Float32Array(64); let all = 0; for (let j = 0; j < 64; j++) { let p = 1; for (const [v, k] of by) { const o = g.hex[v]; p *= 0.002 + (k === 0 ? side[o * 64 + j] : k === 1 ? side[j * 64 + o] : k === 2 ? down[o * 64 + j] : down[j * 64 + o]); } want[j] = p ** 1.3; all += want[j]; } let t = rnd() * all, j = 0; while (j < 63 && (t -= want[j]) > 0) j++;
      const m = [0, 0, 0]; for (const [v] of by) for (let i = 0; i < 3; i++) m[i] += g.tone[v * 3 + i] / by.length; let f = 0; for (const [v] of by) f += g.far[v] / by.length; const wander = (rnd() - 0.5) * 13, own = home(m); for (let i = 0; i < 3; i++) m[i] += (own[i] - m[i]) * 0.14 + wander; made.push([u, j, m, f * 0.8 + usual * 0.2]); }
    for (const [u, j, m, f] of made) { g.hex[u] = j; todo[u] = 0; g.far[u] = f; for (let i = 0; i < 3; i++) g.tone[u * 3 + i] = Math.max(0, Math.min(255, m[i])); }
    const next = new Set<number>(); for (const [u] of made) { const x = u % c; for (const v of [x ? u - 1 : -1, x < c - 1 ? u + 1 : -1, u - c, u + c]) if (v >= 0 && v < n && todo[v]) next.add(v); } rim = [...next];
  } return g;
}
/** The colour of one dot of what was grown. */
export function dotOf(g: Grown, x: number, y: number, out: number[]): boolean {
  const cx = x >> 1, cy = Math.floor(y / 3), u = cy * g.cols + cx; if (cx < 0 || cy < 0 || cx >= g.cols || cy >= g.rows || g.hex[u] < 0) return false; const h = g.hex[u], q = (y - cy * 3) * 2 + (x & 1); let on = 0; for (let i = 0; i < 6; i++) on += (h >> i) & 1; const k = h === 0 || h === 63 ? 0 : (((h >> (5 - q)) & 1 ? 6 - on : -on) * g.far[u]) / 6; for (let i = 0; i < 3; i++) out[i] = Math.max(0, Math.min(255, g.tone[u * 3 + i] + k)); return true;
}
