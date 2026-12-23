// Learning to move from what was watched. Nothing recorded is kept: only the laws that explain it.
// A law is the swarm's own rule of motion from motion_lessons.js (Experiential-swarm), next = a·now + b·before + push,
// with b held at −1, which that lesson found holds still for everything that swings. Each part of the body gets its own
// push (where it rests) and as many swings as it needs. It is shown four moments of every five and checked on the
// fifth, and it stops adding swings when the ones it was not shown stop getting easier to guess.
import { FPS, type Seen } from './watch';

/** One swing: `n` whole swings in the lesson, so `a` = 2·cos(2πn / moments), and how far, in its two halves. */
export interface Swing { n: number; c: number; s: number }
export interface Learned { name: string; /** The word it was taught with. */ word: number; seconds: number; pace: number; rest: number[]; swings: Swing[][]; /** Mean miss on moments it was never shown, and what standing still would have missed. */ miss: number; still: number }

/** The stretch that ends most like it began, so the movement can go round without a jump. */
function round(s: Seen, least: number): [number, number] {
  const n = s.tracks[0].length, want = Math.min(n - 1, Math.round(least * FPS)); let best: [number, number] = [0, n - 1], low = Infinity;
  for (let a = 0; a < n - want; a += 2) for (let b = a + want; b < n; b += 2) { let d = 0; for (const t of s.tracks) d += (t[a] - t[b]) ** 2 + 9 * (t[Math.min(n - 1, a + 1)] - t[a] - t[b] + t[b - 1]) ** 2; d *= 1 + (0.5 * (n - (b - a))) / n; if (d < low) { low = d; best = [a, b]; } } return best;
}
export function learn(s: Seen, name: string, word: number, most = 26): Learned {
  const [a, b] = round(s, Math.min(s.seconds * 0.62, 5)), N = b - a, rest: number[] = [], swings: Swing[][] = []; let miss = 0, still = 0;
  const cos = Array.from({ length: N }, (_, i) => Math.cos((2 * Math.PI * i) / N)), sin = Array.from({ length: N }, (_, i) => Math.sin((2 * Math.PI * i) / N)), shown = Array.from({ length: N }, (_, i) => i).filter((i) => i % 5 !== 2), kept = Array.from({ length: N }, (_, i) => i).filter((i) => i % 5 === 2);
  for (const t of s.tracks) {
    const gap = t[b] - t[a], x = Array.from({ length: N }, (_, i) => t[a + i] - gap * (i / N - 0.5)), m = shown.reduce((q, i) => q + x[i], 0) / shown.length, left = x.map((v) => v - m), off = () => kept.reduce((q, i) => q + left[i] ** 2, 0) / kept.length, first = off(), mine: Swing[] = []; let had = first, dull = 0;
    while (mine.length < most && dull < 3 && had > 9e-6) { // which swing explains the most of what is left?
      let top: Swing | null = null, gain = 0; for (let n = 1; n <= Math.min(FPS * 0.2 * (N / FPS), N / 3); n++) { if (mine.some((q) => q.n === n)) continue; let c = 0, d = 0; for (const i of shown) { const k = (n * i) % N; c += left[i] * cos[k]; d += left[i] * sin[k]; } c *= 2 / shown.length; d *= 2 / shown.length; const g = c * c + d * d; if (g > gain) { gain = g; top = { n, c, s: d }; } }
      if (!top) break; for (let i = 0; i < N; i++) { const k = (top.n * i) % N; left[i] -= top.c * cos[k] + top.s * sin[k]; } mine.push(top); const now = off(); dull = now < had * 0.985 ? 0 : dull + 1; if (now < had) had = now;
    }
    mine.splice(mine.length - dull); rest.push(m); swings.push(mine); miss += Math.sqrt(had); still += Math.sqrt(first);
  }
  return { name, word, seconds: N / FPS, pace: s.pace, rest, swings, miss: miss / s.tracks.length, still: still / s.tracks.length };
}
/** Everything felt at a moment, from the laws alone. `size` makes every swing bigger or smaller. */
export function feltAt(l: Learned, t: number, size = 1): number[] {
  const u = (2 * Math.PI * t) / l.seconds; return l.rest.map((r, k) => { let v = r; for (const q of l.swings[k]) v += size * (q.c * Math.cos(q.n * u) + q.s * Math.sin(q.n * u)); return v; });
}
export const lawsIn = (l: Learned) => l.swings.reduce((n, q) => n + q.length, 0);
