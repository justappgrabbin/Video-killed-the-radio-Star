// Port of avatar_engine.py (AvatarEngine, replit project): the mouth shapes, letter tables, word pause,
// smoothing and blink rate are the original's values. It turns a line into a timeline of mouth shapes.
export type Shape = 'closed' | 'narrow' | 'mid' | 'open' | 'round' | 'pucker' | 'smile' | 'neutral';

export const ANIMATION = { mouth_animation_smoothing: 0.3, idle_blink_frequency: 3.0, word_pause: 0.1 };

export const MOUTH_SHAPES: Record<Shape, { width_factor: number; height_factor: number }> = {
  closed: { width_factor: 0.0, height_factor: 0.0 }, // M, B, P
  narrow: { width_factor: 0.3, height_factor: 0.2 }, // F, V
  mid: { width_factor: 0.5, height_factor: 0.4 }, // E, I
  open: { width_factor: 0.8, height_factor: 0.7 }, // A, O
  round: { width_factor: 0.4, height_factor: 0.6 }, // O, U
  pucker: { width_factor: 0.2, height_factor: 0.3 }, // OO
  smile: { width_factor: 0.7, height_factor: 0.2 }, // EE
  neutral: { width_factor: 0.3, height_factor: 0.1 },
};

const LETTERS: Record<string, [Shape, number, number]> = { // shape, duration, intensity
  a: ['open', 0.15, 0.8], e: ['mid', 0.12, 0.7], i: ['smile', 0.12, 0.7], o: ['round', 0.15, 0.8], u: ['pucker', 0.15, 0.8],
  b: ['closed', 0.08, 0.9], p: ['closed', 0.08, 0.9], m: ['closed', 0.1, 0.8], f: ['narrow', 0.1, 0.7], v: ['narrow', 0.1, 0.7],
  t: ['mid', 0.06, 0.6], d: ['mid', 0.06, 0.6], l: ['mid', 0.08, 0.5], r: ['round', 0.08, 0.6],
};
const OTHER: [Shape, number, number] = ['neutral', 0.05, 0.3];

export interface MouthFrame { time: number; shape: Shape; intensity: number; duration: number }
export interface MouthTimeline { frames: MouthFrame[]; /** Start of each word: place in the text, and time. */ words: Array<{ at: number; time: number }>; total: number }

export function mouthTimeline(text: string): MouthTimeline {
  const frames: MouthFrame[] = [], words: MouthTimeline['words'] = []; let time = 0;
  for (const w of text.matchAll(/\S+/g)) {
    words.push({ at: w.index, time });
    for (const ch of w[0].toLowerCase()) { const [shape, duration, intensity] = LETTERS[ch] ?? OTHER; frames.push({ time, shape, intensity, duration }); time += duration; }
    time += ANIMATION.word_pause;
  }
  return { frames, words, total: time };
}

/** Mouth at a moment: how far it opens and how wide it spreads. At rest between words. */
export function mouthAt(t: MouthTimeline, time: number): { open: number; wide: number; shut: number } {
  const f = t.frames.find((q) => q.time <= time && time <= q.time + q.duration);
  const s = MOUTH_SHAPES[f?.shape ?? 'neutral'], k = f?.intensity ?? 0.5;
  return { open: s.height_factor * k, wide: MOUTH_SHAPES.neutral.width_factor + (s.width_factor - MOUTH_SHAPES.neutral.width_factor) * k, shut: f?.shape === 'closed' ? k : 0 };
}

export interface MouthTrack { open: Float32Array; wide: Float32Array; shut: Float32Array }
/** Savitzky-Golay smoothing, seven steps wide (Motion-X++, eq. 1): takes out the jitter, keeps the peaks, and never trails behind. */
const smooth7 = (x: Float32Array) => x.map((_, i) => [-2, 3, 6, 7, 6, 3, -2].reduce((s, c, j) => s + c * x[Math.max(0, Math.min(x.length - 1, i + j - 3))], 0) / 21);
/** The mouth for a whole recorded line, 50 a second: the letters give the shape, the voice gives the size. `said` is the share of the line spoken by then. */
export function mouthTrack(t: MouthTimeline, loud: Float32Array, said: Float32Array): MouthTrack {
  const n = loud.length, open = new Float32Array(n), wide = new Float32Array(n).fill(0.3), shut = new Float32Array(n);
  for (let i = 0; i < n; i++) { const m = mouthAt(t, said[i] * t.total), size = Math.min(1, 0.25 + loud[i]); if (loud[i] < 0.08) continue; open[i] = (0.3 + 0.7 * Math.min(1, m.open / 0.45)) * size; wide[i] = m.wide; }
  // B, P and M shut the lips. The sound dips there too, so each one closes on the quietest moment nearby.
  for (const f of t.frames) if (f.shape === 'closed') { const at = said.findIndex((s) => s * t.total >= f.time); if (at < 0) continue; let k = at; for (let j = Math.max(0, at - 5); j <= Math.min(n - 1, at + 5); j++) if (loud[j] < loud[k]) k = j; for (let j = -2; j <= 2; j++) if (k + j >= 0 && k + j < n) shut[k + j] = Math.max(shut[k + j], 1 - Math.abs(j) * 0.25); }
  const s = smooth7(shut), o = smooth7(open); return { open: o.map((v, i) => Math.max(0, Math.min(1, v * (1 - Math.max(0, Math.min(1, s[i] * 1.15)))))), wide: smooth7(wide), shut: s };
}
