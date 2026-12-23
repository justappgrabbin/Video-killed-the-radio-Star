// What a whole body does: standing, talking with the hands, walking in and out, dancing, and every move in mind.ts.
import { stand, type Hand, type Pose } from './body';
import type { Mood } from './drama';
import { forAct, forMood, forWord, poseFrom, type Known } from './taught';
import { has, type Piece } from './verb';

type V3 = [number, number, number];
const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v), smooth = (t: number) => t * t * (3 - 2 * t), mix = (a: number, b: number, k: number) => a + (b - a) * k, mix3 = (a: V3, b: V3, k: number): V3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
export interface Doing {
  t: number; /** Seconds into the beat, and into the line. */ into: number; ms: number; seconds: number;
  /** 1: the other person is to the right. -1: to the left. 0: alone. */ side: -1 | 0 | 1;
  /** The move as a word of bits. */ verb: number; /** How far the other person's causative has reached you. */ moved: number; /** How far the move is in, 0 to 1. */ e: number; act: string | null; mine: boolean; mood: Mood; /** How big they move: calm people small, worked up people bigger. The middle they swing around stays their own. */ heat: number; /** The clock of this drama: a movement goes on where the last shot left it. */ story: number;
  says: number; talk: number; energy: number; word: number; shake: number; seed: number;
}
/** From one whole pose to another. */
const toward = (p: Pose, q: Pose, k: number): void => { p.root = mix3(p.root, q.root, k); p.yaw = mix(p.yaw, q.yaw, k); p.lean = mix3(p.lean, q.lean, k); p.head = mix3(p.head, q.head, k); p.shoulders = mix(p.shoulders, q.shoulders, k); p.hands = [blend(p.hands[0], q.hands[0], k), blend(p.hands[1], q.hands[1], k)]; p.feet = [mix3(p.feet[0], q.feet[0], k), mix3(p.feet[1], q.feet[1], k)]; };
const blend = (h: Hand, to: Hand, k: number): Hand => ({ at: mix3(h.at, to.at, k), elbow: mix3(h.elbow, to.elbow, k), curl: mix(h.curl, to.curl, k), index: to.index === undefined ? undefined : mix(h.curl, to.index, k), dir: mix3(h.dir ?? [0, -1, 0], to.dir ?? h.dir ?? [0, -1, 0], k), palm: mix3(h.palm ?? [0, 0, -1], to.palm ?? h.palm ?? [0, 0, -1], k) });

export function perform(d: Doing): Pose & { x: number } {
  const p = stand(), { t, ms, into, e, seed } = d, w = t * 0.9 + seed * 2, near = d.side || 0.6, R = d.side < 0 ? 1 : 0, m = R ? -1 : 1; let x = 0; // R: the hand nearer the other person leads
  const flip = (a: V3): V3 => [a[0] * m, a[1], a[2]], lead = (h: Hand, k: number) => { p.hands[R] = blend(p.hands[R], { ...h, at: flip(h.at), elbow: flip(h.elbow), dir: h.dir && flip(h.dir), palm: h.palm && flip(h.palm) }, k); }, both = (h: Hand, k: number) => [1, -1].forEach((s, i) => { p.hands[i] = blend(p.hands[i], { ...h, at: [h.at[0] * s, h.at[1], h.at[2]], elbow: [h.elbow[0] * s, h.elbow[1], h.elbow[2]], dir: h.dir && [h.dir[0] * s, h.dir[1], h.dir[2]], palm: h.palm && [h.palm[0] * s, h.palm[1], h.palm[2]] }, k); });
  // breathing, and weight going from foot to foot
  p.root = [Math.sin(w * 0.7) * 0.022, Math.sin(w * 1.6) * 0.004 - 0.008, 0]; p.lean = [Math.sin(w * 1.6) * 0.014, 0, Math.sin(w * 0.7) * -0.03]; p.head = [0, 0, Math.sin(w * 0.6) * 0.03]; p.yaw = d.side * 0.5; p.head[1] = d.side * -0.22;
  // how somebody feels was learned from watching people. What follows it is only for when there was no lesson
  const felt = forMood(d.mood, d.says > 0, seed), quiet = d.mood === 'calm' || d.mood === 'cold', faced = (k: Known, t: number, size = 1) => { const q = poseFrom(k, t, d.side > 0, size); q.yaw += d.side * 0.5; q.head[1] -= d.side * 0.22; return q; };
  if (felt) toward(p, faced(felt, d.story + seed * 3, d.heat), d.mood === 'crying' && d.talk > 0.3 ? 0.55 : 0.94);
  if (!felt) { if (d.mood === 'angry') { p.lean[0] += 0.09; both({ at: [0.3, 0.84, 0.06], elbow: [1, 0, -0.7], curl: 0.95, dir: [0.05, -1, 0.1], palm: [-1, 0, 0] }, 0.9); }
  if (d.mood === 'cold') both({ at: [0.185, 0.985, 0.075], elbow: [1, 0, -0.7], curl: 0.45, dir: [-0.6, -0.6, 0.5], palm: [-1, 0, -0.1] }, 0.95); // hands on hips
  if (d.mood === 'sad' || d.mood === 'crying') { p.lean[0] += 0.13; p.head[0] += 0.2; p.shoulders -= 0.12; } if (d.mood === 'shock') { p.lean[0] -= 0.08; p.shoulders += 0.3; }
  if (d.mood === 'crying' && !d.talk) both({ at: [0.07, 1.5, 0.19], elbow: [0.8, -1, 0.2], curl: 0.35, dir: [-0.3, 1, 0], palm: [0, 0, -1] }, 0.9); }
  // everybody breathes, whatever else they do: in, a moment, out, and a rest. Faster when it matters
  { const c = ((d.story * (0.2 + 0.16 * (d.heat - 0.7)) + seed * 0.31) % 1 + 1) % 1, air = c < 0.36 ? smooth(c / 0.36) : c < 0.44 ? 1 : c < 0.84 ? 1 - smooth((c - 0.44) / 0.4) : 0; p.shoulders += air * 0.11 * d.heat; p.lean[0] -= air * 0.022 * d.heat; p.root[1] += air * 0.004; }
  // talking with the hands, at the speed of the words
  const g = (felt && !quiet ? 0.25 : felt ? 0.45 : 1) * d.says * d.energy * (e > 0 && has(d.verb, 'hand') ? 0.35 : e > 0 ? 0.8 : 1); if (g > 0.01) { const a = Math.sin(d.word * 1.57), b = Math.sin(d.word * 0.785 + 1); lead({ at: [0.27 + b * 0.09, 1.14 + a * 0.08, 0.3 + b * 0.04], elbow: [0.6, -1, -0.5], curl: 0.22, dir: [0.35 + b * 0.3, 0.35 + a * 0.3, 0.8], palm: [-0.35, 0.7, 0.2] }, g * 0.95); p.lean[2] += b * 0.035 * g; p.lean[1] += a * 0.05 * g; p.head[0] += d.talk * 0.06; }
  const lesson = e > 0 && d.verb ? forWord(d.verb, seed) : null; if (lesson) toward(p, faced(lesson, Math.max(0, ms)), e * 0.96);
  if (e > 0 && d.verb && !lesson) { // no lesson for this one: the word, piece by piece. No move is written here, only what each piece does to a body
    const w = d.verb, on = (q: Piece) => has(w, q), beat = Math.sin(ms * 10), re = on('again') ? 1 : 0, away = on('undo') ? -1 : 1;
    if (on('hand')) {
      const up = on('up'), out = on('out'), open = on('open'), one = on('one'), to = on('at') && !!d.side; let at: V3, dir: V3, palm: V3, elbow: V3 = [1, -0.7, 0];
      if (on('touch')) { at = up ? [0.09, 1.55, 0.2] : on('trunk') ? [0.03, 1.12, 0.21] : [-0.01, 1.27, 0.2]; dir = up ? [-0.35, 1, -0.05] : [-1, 0.2, 0]; palm = [0, 0, -1]; if (up) elbow = [0.8, -1, 0.3]; if (on('both')) at = [at[0] + 0.06, at[1], at[2] + 0.02]; at[1] += re * Math.sin(ms * 13) * 0.02; p.head[0] += up ? 0.24 * e : 0; if (!up) p.head[2] += 0.06 * e; }
      else if (on('done')) { at = [on('trunk') ? 0.23 : 0.33, up ? (on('trunk') ? 1.34 : 1.66) : 1.15, on('trunk') ? 0.34 : 0.14]; dir = [0.1, 1, 0.15]; palm = [0, -0.1, 1]; elbow = [0.7, -1, -0.2]; }
      else if (one) { at = up ? [0.22, 1.72, 0.16] : [to ? 0.56 : 0.44, 1.4, to ? 0.14 : 0.3]; dir = up ? [0.1, 1, 0.1] : to ? [1, 0.05, 0] : [0.85, 0.12, 0.5]; palm = up ? [0, 0, 1] : [0, -1, 0]; elbow = [0.4, -1, -0.3]; const jab = Math.sin(d.word * 3.1) * 0.03 + re * beat * 0.05; at[0] += up ? 0 : jab; at[1] += up ? jab : 0; }
      else if (up && open) { at = [(on('feet') ? 0.36 : 0.31) + re * beat * 0.06, 1.68, 0.14]; dir = [0.12 + re * beat * 0.35, 1, 0]; palm = [0, 0, 1]; elbow = [1, -0.4, -0.2]; }
      else if (up) { at = [0.32, 1.5 + re * Math.sin(ms * 13) * 0.045, 0.24]; dir = [0, 1, 0.1]; palm = [-0.4, 0, -0.6]; elbow = [1, -0.8, 0]; if (on('at')) p.lean[0] += 0.1 * e; }
      else if (out) { at = [on('at') ? 0.5 : 0.42, on('at') ? 1.28 : 1.1, 0.24 + re * beat * 0.05]; dir = [0.8, 0.15, 0.5]; palm = open ? [0, 1, 0.1] : [0, -1, 0]; elbow = [0.4, -1, -0.4]; }
      else if (open && re && on('both')) { at = [0.035 + Math.abs(Math.sin(ms * 9)) * 0.13, 1.24, 0.33]; dir = [0, 0.75, 0.65]; palm = [-1, 0, 0]; elbow = [1, -0.8, -0.3]; } // palms meet
      else { at = [0.24, 1.15 + re * beat * 0.05, 0.32]; dir = [0.15, 0.2, 1]; palm = open ? [0, 1, 0.1] : [-1, 0, 0]; elbow = [0.6, -1, -0.5]; }
      const h: Hand = { at, dir, palm, elbow, curl: open ? 0.07 : one ? 0.95 : 1, index: one ? 0 : undefined };
      if (on('both')) both(h, e); else if (on('undo') && !on('touch')) { const o = R ? 0 : 1, s = o ? -1 : 1; p.hands[o] = blend(p.hands[o], { ...h, at: [h.at[0] * s, h.at[1], h.at[2]], elbow: [h.elbow[0] * s, h.elbow[1], h.elbow[2]], dir: h.dir && [h.dir[0] * s, h.dir[1], h.dir[2]], palm: h.palm && [h.palm[0] * s, h.palm[1], h.palm[2]] }, e); p.head[1] -= near * 0.3 * e; } else lead(h, e); // undone, the other hand sends it the other way
    }
    if (on('head')) { if (re) { if (away < 0) p.head[1] += Math.sin(ms * 8.5) * 0.4 * e; else p.head[0] += (0.06 + Math.sin(ms * 7.5) * 0.17) * e; } else if (away < 0) { p.head[1] -= near * 0.35 * e; p.head[0] += 0.12 * e; } else if (on('up')) p.head[0] -= 0.22 * e; else { p.head[2] += near * 0.2 * e; if (on('at')) p.head[1] += near * 0.25 * e; } }
    if (on('trunk')) {
      if (on('done')) { x -= near * 0.2 * e; p.lean[0] -= 0.2 * e; p.feet[R ? 0 : 1][2] -= 0.2 * e; p.root[2] -= 0.07 * e; }
      else if (away < 0) { p.yaw -= near * 0.75 * e; if (!on('hand')) { const o = R ? 0 : 1, s = o ? -1 : 1; p.hands[o] = blend(p.hands[o], { at: [-0.16 * s, 1.12, 0.24], elbow: [s, -0.8, 0], curl: 0.3, dir: [-s, 0.1, 0.1], palm: [0, 0, -1] }, e * 0.9); lead({ at: [-0.13, 1.08, 0.26], elbow: [1, -0.8, 0], curl: 0.3, dir: [-1, 0.15, 0.1], palm: [0, 0, -1] }, e * 0.9); } }
      else if (on('hand') && on('both') && on('out')) { const k = re ? 0.6 + 0.4 * beat : Math.sin(Math.PI * clamp(ms / 1.9)) ** 0.6 || 0; p.shoulders += k * e; p.head[2] += 0.16 * k * e; }
      else if (re) { const h = Math.sin(ms * 13); p.lean[0] += (on('touch') ? -0.12 + h * 0.035 : h * 0.07) * e; p.head[0] -= on('touch') ? 0.2 * e : 0; p.shoulders += (0.2 + h * 0.15) * e; }
      else if (on('head')) { p.lean[0] += 0.42 * e; p.head[0] += 0.25 * e; }
      else { p.lean[0] += 0.3 * e; p.root[2] += 0.12 * e; p.head[0] -= 0.12 * e; }
    }
    if (on('feet')) {
      if (on('up')) { const most = re ? 1.9 : 0.62, c = (ms * 1.75) % 1, live = ms < most, up = live ? Math.max(0, Math.sin(Math.PI * clamp((c - 0.25) / 0.6))) : 0, sq = live ? Math.max(0, Math.sin(Math.PI * clamp(c / 0.25))) + Math.max(0, Math.sin(Math.PI * clamp((c - 0.85) / 0.15))) * 0.6 : 0; p.root[1] += (up * 0.26 - sq * 0.13) * e; p.feet.forEach((f) => { f[1] += up * 0.24 * e; }); if (on('hand')) p.hands.forEach((h) => { h.at[1] += (up * 0.22 - 0.16) * e; }); }
      else if (re) { const c = ms * 9, i = on('both') && Math.floor(c / Math.PI) % 2 ? 1 : R; p.feet[i][1] += Math.abs(Math.sin(c)) * 0.17 * e; p.root[1] -= 0.012 * Math.abs(Math.cos(c)) * e; }
      else { const k = away < 0 || on('done') ? -1 : 1; x += near * 0.13 * k * e; p.feet[R][2] += 0.22 * k * e; p.root[2] += 0.06 * k * e; }
    }
  }
  if (d.moved > 0) { p.lean[0] -= 0.16 * d.moved; x -= near * 0.09 * d.moved; p.shoulders += 0.35 * d.moved; p.head[0] -= 0.1 * d.moved; } // somebody's causative lands on you
  const walk = (k: number, dir: number, pace: number) => { const l = forAct('walk', d.mood, seed); if (l) { const q = poseFrom(l, into, dir < 0); q.yaw += dir * 1.15; q.head[1] -= dir * 0.35; toward(p, q, k); return; } const c = pace * Math.PI * 2; p.yaw = mix(p.yaw, dir * 1.15, k); p.head[1] = mix(p.head[1], -dir * 0.35, k); p.feet = [0, 1].map((i): V3 => { const a = c + i * Math.PI, sx = i ? -1 : 1; return [sx * 0.07, 0.074 + Math.max(0, Math.cos(a)) * 0.13 * k, Math.sin(a) * 0.29 * k]; }) as [V3, V3]; p.root[1] += -0.035 * k + Math.abs(Math.cos(c)) * 0.03 * k; [0, 1].forEach((i) => { const s = i ? -1 : 1, a = c + (1 - i) * Math.PI; p.hands[i] = blend(p.hands[i], { at: [s * 0.24, 0.88, Math.sin(a) * 0.3], elbow: [s * 0.5, 0, -1], curl: 0.45, dir: [0, -1, 0.35 * Math.sin(a)], palm: [-s, 0, 0] }, k); }); };
  if (d.mine) {
    if (d.act === 'enter') { const q = clamp((into - 0.2) / 2.1); x -= (1 - smooth(q)) * 1.1 * (d.side || 1); walk(smooth(clamp((1 - q) * 5)), d.side || 1, into * 1.15); }
    if (d.act === 'leave') { const q = clamp((into - 1.9) / 2.4); x -= q * q * 1.35 * (d.side || -1); walk(smooth(clamp((into - 1.7) / 0.45)), -(d.side || -1), into * 1.2); }
    if (d.act === 'closer') { const q = clamp((into - 0.5) / 1.1); x += (d.side || 0) * smooth(q) * 0.16; walk(Math.sin(Math.PI * q) * 0.7, d.side || 1, into * 1.1); }
    const dance = d.act === 'dance' ? forAct('dance', d.mood, seed + d.seconds * 7) : null; if (dance) toward(p, poseFrom(dance, into, false), smooth(clamp(into / 0.5)) * smooth(clamp((d.seconds - into) / 0.5)));
    if (d.act === 'dance' && !dance) { const k = smooth(clamp(into / 0.5)) * smooth(clamp((d.seconds - into) / 0.5)), b = into * 5.2, s = Math.sin(b), h = Math.sin(b * 2); p.root = [s * 0.09 * k, -0.04 * k - Math.abs(Math.cos(b)) * 0.05 * k, 0]; p.lean = [0.04, s * 0.3 * k, -s * 0.16 * k]; p.head = [h * 0.08 * k, -s * 0.2 * k, s * 0.12 * k]; p.yaw = Math.sin(b * 0.5) * 0.55 * k; p.feet[0] = [0.17, 0.074 + Math.max(0, s) * 0.12 * k, 0.05]; p.feet[1] = [-0.17, 0.074 + Math.max(0, -s) * 0.12 * k, 0.05];
      p.hands[0] = blend(p.hands[0], { at: [0.34 + s * 0.06, 1.3 + h * 0.12 + Math.max(0, s) * 0.45, 0.2], elbow: [1, -0.5, -0.2], curl: 0.4, dir: [0.1, 1, 0.1], palm: [-0.3, 0, 0.8] }, k); p.hands[1] = blend(p.hands[1], { at: [-0.34 + s * 0.06, 1.3 - h * 0.12 + Math.max(0, -s) * 0.45, 0.2], elbow: [-1, -0.5, -0.2], curl: 0.4, dir: [-0.1, 1, 0.1], palm: [0.3, 0, 0.8] }, k); }
    if (d.act === 'slap') { const up = smooth(clamp((into - 0.35) / 0.35)), hit = clamp((into - 0.74) / 0.21), back = smooth(clamp((into - 1.25) / 0.5)); x += (d.side || 1) * 0.12 * up * (1 - back); p.lean[1] += (d.side || 1) * (-0.45 * up + 0.95 * hit * hit) * (1 - back); lead({ at: hit > 0 ? [mix(0.5, 0.62, hit), mix(1.75, 1.55, hit), mix(-0.12, 0.2, hit)] : [0.5, 1.75, -0.12], elbow: [1, -0.3, -0.6], curl: 0.03, dir: [mix(0.1, 0.6, hit), 1, 0.2], palm: [mix(0.2, -0.2, hit), 0, 1] }, up * (1 - back)); }
  } else if (d.act === 'slap') { const h = into - 0.95; if (h > 0) { const q = Math.min(1, h / 0.09) * (0.35 + 0.65 * Math.exp(-h * 1.5)); p.head[1] -= (d.side || 1) * 0.85 * q; p.lean[2] -= (d.side || 1) * 0.2 * q; x -= (d.side || 1) * 0.06 * q; lead({ at: [0.12, 1.53, 0.17], elbow: [1, -0.8, 0], curl: 0.2, dir: [-0.2, 1, 0], palm: [-0.4, 0, -1] }, smooth(clamp((h - 0.35) / 0.4))); } } // and a hand goes to the cheek
  else if (d.act === 'leave') p.head[1] += (d.side || 0) * 0.2 * smooth(clamp((into - 1.8) / 0.8));
  if (d.shake) { const k = Math.sin(t * 31 + seed) * 0.0035 * d.shake; p.root[0] += k; p.head[2] += k * 2; p.shoulders += Math.abs(k) * 6; }
  return { ...p, x };
}
