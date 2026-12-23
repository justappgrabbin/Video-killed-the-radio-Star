// Everything the bodies were taught by watching people. Each lesson is watched once, right here on the phone, and what
// stays is the laws in learn.ts. The people are from the Carnegie Mellon motion capture database (mocap.cs.cmu.edu),
// free for any use. Somebody else's movement can be shown the same way, with a name for it.
import { faceOf, shoulderOf, stand, type Pose } from './body';
import type { Mood } from './drama';
import { feltAt, learn, type Learned } from './learn';
import { apart, readHow, say } from './verb';
import { watch } from './watch';

interface Lesson { file: string; /** What it was called when it was shown. */ says: string; word: number; mood?: Mood; act?: 'dance' | 'walk'; /** Learned from somebody who was only waiting or listening. */ still?: boolean }
export const LESSONS: Lesson[] = [
  { file: 'explain', says: 'explaining something', word: 0, mood: 'calm' }, { file: 'stand', says: 'standing around', word: 0, mood: 'calm', still: true }, { file: 'wait', says: 'waiting for a bus', word: 0, mood: 'calm', still: true }, { file: 'hip', says: 'waiting, hand on hip', word: 0, mood: 'calm', still: true }, { file: 'happy', says: 'happy', word: 0, mood: 'warm' }, { file: 'quarrel', says: 'quarrelling', word: 0, mood: 'angry' }, { file: 'sad', says: 'sad', word: 0, mood: 'sad' }, { file: 'cry', says: 'crying', word: say('hand', 'up', 'open', 'touch', 'hold', 'both'), mood: 'crying' }, { file: 'scared', says: 'scared', word: 0, mood: 'shock' },
  { file: 'laugh', says: 'laughing hard', word: say('hand', 'trunk', 'open', 'touch', 'again'), }, { file: 'chuckle', says: 'laughing', word: say('hand', 'trunk', 'open', 'touch', 'again', 'both') }, { file: 'cheer', says: 'so happy', word: say('hand', 'up', 'out', 'open', 'both', 'again') },
  { file: 'chicken', says: 'the chicken dance', word: 0, act: 'dance' }, { file: 'salsa', says: 'salsa', word: 0, act: 'dance' }, { file: 'walk', says: 'walking', word: 0, act: 'walk' }, { file: 'sadwalk', says: 'a sad walk', word: 0, mood: 'sad', act: 'walk' }, { file: 'zombie', says: 'a zombie walk', word: 0, mood: 'shock', act: 'walk' },
];
export interface Known extends Learned { lesson: Omit<Lesson, 'file'>; mine?: boolean }
const KEY = 'morph-moves-1', round = (l: Known): Known => ({ ...l, rest: l.rest.map((v) => +v.toFixed(4)), swings: l.swings.map((q) => q.map((s) => ({ n: s.n, c: +s.c.toFixed(4), s: +s.s.toFixed(4) }))) });
export const known: Known[] = []; let going: Promise<void> | null = null;
const mine = (): Known[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') as Known[]; } catch { return []; } }, keep = () => { try { localStorage.setItem(KEY, JSON.stringify(known.filter((k) => k.mine))); return true; } catch { return false; } };
/** Every lesson, watched and learned. `each` hears about them one at a time. */
export function school(get: (file: string) => Promise<string>, each?: (n: number, of: number) => void): Promise<void> {
  going ??= (async () => { known.push(...mine()); let n = 0; for (const { file, ...lesson } of LESSONS) { try { known.push({ ...learn(watch(await get(file), 1 / 30), lesson.says, lesson.word), lesson }); } catch { /* one missed lesson: they still have the moves built from words */ } each?.(++n, LESSONS.length); await new Promise((r) => setTimeout(r)); } })(); return going;
}
/** Somebody shows them a movement of their own: a .bvh file and what it is called. */
export function show(text: string, says: string): Known {
  const t = says.toLowerCase(), act = /\bdanc/.test(t) ? 'dance' : /\bwalk/.test(t) ? 'walk' : undefined, mood = ([['crying', /\bcry|sob/], ['sad', /\bsad\b/], ['angry', /\bangr|\bmad\b|argu|quarrel/], ['shock', /\bscar|afraid|shock/], ['warm', /\bhappy|love|excited/], ['calm', /\btalk|explain|calm/]] as Array<[Mood, RegExp]>).find(([, r]) => r.test(t))?.[0];
  const word = act ? 0 : /laugh/.test(t) ? say('hand', 'trunk', 'open', 'touch', 'again') : /cheer|celebrat/.test(t) ? say('hand', 'up', 'out', 'open', 'both', 'again') : /wav(e|ing)/.test(t) ? say('hand', 'up', 'out', 'open', 'at', 'again') : /point/.test(t) ? say('hand', 'out', 'one', 'at', 'hold') : /shrug/.test(t) ? say('hand', 'trunk', 'out', 'open', 'both') : /jump|leap|hop/.test(t) ? say('hand', 'feet', 'up', 'both', 'again') : readHow(t);
  if (!act && !mood && !word) throw new Error('Tell them what it is, like "waving", "sad", "dance" or "raises both hands".'); const s = watch(text), k = round({ ...learn(s.seconds > 16 ? watch(text, 0, 16) : s, says, word), lesson: { says, word, mood, act }, mine: true }); known.unshift(k); keep(); return k;
}
export function forget(): Known | null { const i = known.findIndex((k) => k.mine); if (i < 0) return null; const [k] = known.splice(i, 1); keep(); return k; }

/** The lesson whose word is closest to a move, if one is close enough to be the same thing. Yours come first. */
export function forWord(word: number, seed: number): Known | null { let near = 2; for (const k of known) if (k.word) near = Math.min(near, apart(k.word, word) - (k.mine ? 1 : 0)); const all = known.filter((k) => k.word && apart(k.word, word) - (k.mine ? 1 : 0) === near); return near < 2 && all.length ? all[Math.floor(Math.abs(seed)) % all.length] : null; }
/** How somebody feels. When all is calm, the one who talks moves and the one who listens stays put, each in their own way. */
export function forMood(mood: Mood, says: boolean, seed: number): Known | null { const m = mood === 'cold' ? 'calm' : mood, all = known.filter((k) => !k.lesson.act && k.lesson.mood === m && (m !== 'calm' || (k.lesson.still ?? false) === !says || k.mine)); return all.find((k) => k.mine) ?? all[Math.floor(Math.abs(seed)) % (all.length || 1)] ?? null; }
export function forAct(act: 'dance' | 'walk', mood: Mood, seed: number): Known | null { const all = known.filter((k) => k.lesson.act === act); if (!all.length) return null; const own = all.filter((k) => k.mine), felt = all.filter((k) => k.lesson.mood === mood), plain = all.filter((k) => !k.lesson.mood), from = own.length ? own : felt.length ? felt : plain.length ? plain : all; return from[Math.floor(Math.abs(seed)) % from.length]; }

/** The body at one moment of something it learned. `flip` swaps left and right, so the arm nearer the other person leads. */
export function poseFrom(k: Known, t: number, flip = false, size = 1): Pose {
  const f = feltAt(k, t, size), p = stand(), s = flip ? -1 : 1, v = (i: number): [number, number, number] => [f[i] * s, f[i + 1], f[i + 2]];
  p.root = [Math.max(-0.25, Math.min(0.25, f[0])) * s, Math.max(-0.55, Math.min(0.3, f[1])), Math.max(-0.2, Math.min(0.2, f[2]))]; p.yaw = f[3] * s; p.lean = [f[4], f[5] * s, f[6] * s]; p.head = [f[7], f[8] * s, f[9] * s];
  [0, 1].forEach((h) => { const i = 10 + (flip ? 1 - h : h) * 12, at = v(i), a = shoulderOf(p, h as 0 | 1); p.hands[h] = { at: [a[0] + at[0], a[1] + at[1], a[2] + at[2]], elbow: v(i + 3), dir: v(i + 6), palm: v(i + 9), curl: 0.28 }; p.feet[h] = v(34 + (flip ? 1 - h : h) * 3); p.feet[h][0] += p.root[0]; p.feet[h][2] += p.root[2]; p.feet[h][1] = Math.max(0.074, p.feet[h][1]); });
  const face = faceOf(p); [0, 1].forEach((h) => { // a hand on the face finds this body's own face, and a hand never goes through the chest
    const i = 40 + (flip ? 1 - h : h) * 4, on = Math.max(0, Math.min(1, f[i])), H = p.hands[h], d = H.dir as [number, number, number], q = [face[0] + (h ? -0.045 : 0.045), face[1] + Math.max(-0.08, Math.min(0.06, f[i + 2])), face[2] + 0.02].map((c, n) => c - d[n] * 0.09); for (let n = 0; n < 3; n++) H.at[n] += (q[n] - H.at[n]) * on; const wide = Math.abs(H.at[0]) < 0.2, front = 0.17 + Math.sin(p.lean[0]) * Math.max(0, H.at[1] - 0.94) + p.root[2]; if (wide && H.at[1] < 1.42 + p.root[1] && H.at[1] > 0.8 && H.at[2] < front && H.at[2] > -0.06) H.at[2] = front; }); return p;
}
