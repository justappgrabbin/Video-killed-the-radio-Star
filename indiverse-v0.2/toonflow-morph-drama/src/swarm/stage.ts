import { applySkin, type SkinRecipe } from '../interactive/skin';
// The stage: one swarm of points in 3D that becomes every picture in the drama.
// Pure JavaScript, no GPU. Between pictures the points travel through the Morphing Swarm 5D
// projection; once formed they keep moving (breath, speech, wind, water).
import './vendor/yijing-data.js';
import * as fiveD from './vendor/yi-jing-5d.js';
import * as reality from './vendor/swarm-reality-engine.js';
import { FLAVORS } from './flavors';
import { restyle, type Look as Style } from './looks';
import { ANIMATION, mouthAt, mouthTimeline, mouthTrack, type MouthTimeline, type MouthTrack } from './avatar';
import type { Beat, Drama, Mood } from './drama';
import { ctxOf, mouthOf, frameCharacter, framePhoto, makeCanvas, tones, type Character, type Framed, type Mouth, type Picture } from './face';
import type { SwarmMemory } from './memory';
import { cueFor, Score } from './score';
import { splitIntoChunks } from './subtitles';
import { HORIZON, MOTION, paintScene } from './scenery';
import { engineCode, gateOf } from './yijing';
import type { Clip } from '../voice/clip';
import { perform } from './acting';
import { MOVES } from './mind';
import { dotOf, grow } from './grow';
import { has } from './verb';
import { drawProps, type SceneProp } from '../interactive/prism';
import { paintPlace, type Place } from '../town/places';
import { Body, clothAt, faceOf, type Build } from './body';

interface State5D { code: number; vector: Record<string, number>; setCode(c: number, s?: string): void; measure(s: unknown, t: number): void }
interface Trial { particles: Array<{ x: number; y: number; token: string; charIndex: number; coherence: number; alpha: number; dimension: string }>; step(dt: number): { coherence: number; space: number }; setPrimitiveFeed(n: string, t: string): void; setAgent(a: unknown): void; disturb(x: number, y: number, s: number, r: number): void }
// The engines export to a module when bundled and to the page when served as they are.
const from = <T,>(ns: unknown, name: string): T => { const m = ns as Record<string, unknown>; return (m.default ?? (Object.keys(m).length ? m : (globalThis as unknown as Record<string, unknown>)[name])) as T; };
const lib = {
  YiJingFiveD: from<{ YiJingFiveDState: new (o: object) => State5D }>(fiveD, 'YiJingFiveD'),
  SwarmReality: from<{ SwarmTrial: new (o: object) => Trial }>(reality, 'SwarmReality'),
};

/** One person on the stage. */
export interface Player { skin?: SkinRecipe; /** How they are built, for whole bodies. */ build?: Build; character: Character; you: Picture | null; amount: number; photo: boolean; label: string }
export interface Cast { /** Everyone else in the story, by name. */ extras?: Record<string, Player>; you: Picture | null; lead: Character; other: Character; amount: number; /** The co-star's photo, if they have one. */ them: Picture | null; /** Whose face is a photograph: lead, co-star. */ /** Whole bodies in wide shots and for big moves. */ bodies?: boolean; builds?: [Build, Build]; photos: [boolean, boolean]; labels: [string, string]; /** Photo real, cartoon and so on. */ look: Style }
export interface StageEvents { onBeat?(index: number): void; onEnd?(): void; onTime?(t: number, total: number): void }

const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const smooth = (t: number) => t * t * (3 - 2 * t);
/** When a line starts, seconds into its beat. */
export const speechAt = (b: Beat) => (b.cut ? 0.35 : 0.9);
/** Is there a line to say aloud? */
export const spoken = (b: Beat) => !!b.text.trim() && b.speaker !== 'title';


/** What a feeling does to a face, in face units. inner: inner brows up. press: lips together. */
interface Look { brow: number; inner: number; eye: number; smile: number; press: number; tears: number; lean: number; shake: number }
const LOOKS: Record<Mood, Look> = {
  calm: { brow: 0, inner: 0, eye: 1, smile: 0, press: 0.35, tears: 0, lean: 0, shake: 0 },
  warm: { brow: 0.04, inner: 0.05, eye: 0.94, smile: 0.09, press: 0, tears: 0, lean: 0.01, shake: 0 },
  angry: { brow: -0.05, inner: -0.17, eye: 0.84, smile: -0.1, press: 0.5, tears: 0, lean: 0.03, shake: 0.5 },
  sad: { brow: 0, inner: 0.13, eye: 0.86, smile: -0.1, press: 0.55, tears: 0, lean: -0.01, shake: 0 },
  shock: { brow: 0.13, inner: 0.04, eye: 1.3, smile: -0.03, press: -0.25, tears: 0, lean: -0.035, shake: 0.2 },
  cold: { brow: -0.04, inner: -0.07, eye: 0.76, smile: -0.04, press: 0.65, tears: 0, lean: 0, shake: 0 },
  crying: { brow: 0, inner: 0.17, eye: 0.74, smile: -0.12, press: 0.45, tears: 1, lean: -0.015, shake: 0.9 },
};
const INNER = 0.14; // the share of a face's points that wait behind the lips and become the inside of the mouth
const ARM = 4; // one body point in this many can become a raised arm

interface Target {
  x: Float32Array; y: Float32Array; z: Float32Array; c: Uint8Array;
  head: Uint8Array; jaw: Uint8Array; lid: Uint8Array;
  size: [number, number, number];
  frames: Framed[]; who: Uint8Array; fa: Float32Array; fb: Float32Array; /** Place on the mouth: across it, -1 to 1, and down from where the lips meet. */ mp: Float32Array; mq: Float32Array; mouths: Mouth[]; /** Whole bodies: 1 is a point of the head's picture, 2 is a point of the body, and where they all are right now. */ wb: Uint8Array | null; lx: Float32Array; ly: Float32Array; lz: Float32Array; lc: Uint8Array; wholes: Whole[]; spin: boolean; /** Bodies whose points are resting: how they stood last. */ asleep: Array<ReturnType<Stage['actor']>> | null; sky: string; ground: string; /** Background: how many places wide each point stands for. 0 is one that can rest. */ big: Uint8Array | null; cell: number;
}

/** One person with a body: their skin and clothes, and where they stand. */
interface Whole { faces: Uint16Array; rest: Float32Array; /** Colours of skin, top, legs, shoes, trim and belt. */ tones: number[][]; body: Body; from: number; tri: Uint16Array; bary: Float32Array; kind: Uint8Array; scale: number; x0: number; y0: number; sc: number; up: number; q: number }
const NONE = new Float32Array(0), NOC = new Uint8Array(0);

export class Stage {
  readonly W: number; readonly H: number;
  readonly B: number; readonly F: number; readonly O: number; readonly N: number;
  playing = false; time = 0; index = -1; yaw = 0; pitch = 0; voiceOn = true; soundOn = true;
  drama: Drama | null = null;
  private cast: Cast | null = null;
  private a: Target | null = null; private b: Target | null = null;
  private ready = new Map<string, Target>();
  private morphAt = 0; private morphLen = 1.9; private clock = 0; private last = 0; private raf = 0; private moved = false;
  private buf: ImageData; private bufCanvas: HTMLCanvasElement; private own: Uint8Array; private zb: Float32Array;
  private ctx: CanvasRenderingContext2D;
  private delay: Float32Array; private seed: Float32Array; private wS: Float32Array; private wC: Float32Array; private qS: Float32Array; private qC: Float32Array;
  private five = new lib.YiJingFiveD.YiJingFiveDState({}); private trial: Trial; private tick = 0; private said = 0;
  private taping = false;
  private sceneProps: SceneProp[] = [];
  private skins: (SkinRecipe | undefined)[] = [];
  setSkin(slot: number, recipe: SkinRecipe | undefined): void { this.skins[slot] = recipe; this.setSceneProps(this.sceneProps); }
  /** Rebuild the active picture without resetting the clock, voice or cast. */
  setSceneProps(props: SceneProp[]): void {
    this.sceneProps = props; this.ready.clear();
    const b = this.drama?.beats[this.index];
    if (b && this.cast) this.morph(this.build(b, this.moved), 0.7);
  }
  /** Keep the current shot and its elapsed time; replace only the future. */
  replaceFuture(drama: Drama): void {
    if (!this.drama || this.index < 0 || drama.beats.length <= this.index ||
        this.drama.beats.slice(0, this.index + 1).some((b, i) => drama.beats[i]?.id !== b.id)) throw new Error('The current stage changed; retry the direction.');
    const prefix = this.drama.beats.slice(0, this.index + 1);
    this.drama = { ...drama, beats: [...prefix, ...drama.beats.slice(prefix.length).map(b => ({...b}))] };
    const ids = new Set(prefix.map(b => b.id));
    for (const id of this.clips.keys()) if (!ids.has(id)) this.clips.delete(id);
    for (const key of this.ready.keys()) if (!ids.has(key.slice(0, key.lastIndexOf(':')))) this.ready.delete(key);
  }
  private get flavor() { return FLAVORS[this.drama?.flavor ?? 'drama']; }
  private whole = false; // a still shows the whole line, playback shows what is being said
  private audio: { ac: AudioContext; out: GainNode; drone: OscillatorNode[]; hum: GainNode[]; tap: MediaStreamAudioDestinationNode; score: Score; voice: GainNode } | null = null;
  private dragging = false; slow = 0;

  constructor(readonly canvas: HTMLCanvasElement, private events: StageEvents, private memory: SwarmMemory, detail: 'high' | 'low' = 'high') {
    const hi = detail === 'high';
    this.W = hi ? 432 : 324; this.H = hi ? 768 : 576;
    this.B = hi ? 60000 : 34000; this.F = hi ? 23000 : 12700; this.O = hi ? 46000 : 26000; this.N = this.B + this.F + this.O;
    canvas.width = 720; canvas.height = 1280;
    this.ctx = canvas.getContext('2d', { alpha: false }) as CanvasRenderingContext2D;
    this.bufCanvas = makeCanvas(this.W, this.H); this.buf = ctxOf(this.bufCanvas).createImageData(this.W, this.H); this.buf.data.fill(255);
    this.zb = new Float32Array(this.W * this.H); this.own = new Uint8Array(this.W * this.H);
    const n = this.N;
    this.delay = new Float32Array(n); this.seed = new Float32Array(n); this.wS = new Float32Array(n); this.wC = new Float32Array(n); this.qS = new Float32Array(n); this.qC = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const r = Math.sin(i * 127.1 + 311.7) * 43758.5453; this.seed[i] = r - Math.floor(r); const g0 = i < this.B ? 0 : i < this.B + this.F ? this.B : this.B + this.F, gn = i < this.B ? this.B : i < this.B + this.F ? this.F : this.O; this.delay[i] = ((i - g0) / gn) * 0.4 + this.seed[i] * 0.15;
      // point5() of the 5D engine, split so each frame needs two sines instead of two per point
      this.wS[i] = Math.sin(i * 0.197); this.wC[i] = Math.cos(i * 0.197); this.qS[i] = Math.sin(i * 0.151); this.qC[i] = Math.cos(i * 0.151);
    }
    this.trial = new lib.SwarmReality.SwarmTrial({ width: 360, height: 640, count: 260, seed: 'drama' });
  }

  // ---------- making targets ----------
  private blank(): Target {
    const n = this.N;
    return { x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), c: new Uint8Array(n * 3), head: new Uint8Array(n), jaw: new Uint8Array(n), lid: new Uint8Array(n), size: [3, 2, 2], frames: [], who: new Uint8Array(n), fa: new Float32Array(n).fill(9), fb: new Float32Array(n).fill(9), mp: new Float32Array(n).fill(9), mq: new Float32Array(n), mouths: [], wb: null, lx: NONE, ly: NONE, lz: NONE, lc: NOC, wholes: [], spin: false, sky: '111', ground: '000', big: null, cell: 1, asleep: null };
  }
  /** Fill `count` slots from `from` with evenly spread points where keep() is true. */
  private sample(t: Target, from: number, count: number, keep: (i: number) => boolean, put: (slot: number, x: number, y: number, i: number) => void): number {
    const { W, H } = this; let area = 0;
    for (let i = 0; i < W * H; i++) if (keep(i)) area++;
    if (!area) return 0;
    // never more spots than points, or the skipped ones show as pinholes
    let step = Math.max(0.75, Math.sqrt(area / count) * 0.985), list: number[] = [];
    do { step *= 1.012; list = []; for (let y = step / 2; y < H; y += step) for (let x = step / 2; x < W; x += step) { const i = (y | 0) * W + (x | 0); if (keep(i)) list.push(x, y); } } while (list.length / 2 > count);
    const m = list.length / 2; if (!m) return 0;
    for (let k = 0; k < count; k++) { const j = Math.floor((k * m) / count) * 2, x = list[j], y = list[j + 1]; put(from + k, x, y, (y | 0) * W + (x | 0)); }
    return step;
  }
  private scene(t: Target, gate: number, dim: number, place?: Place): void {
    const { W, H, B } = this, over = 1.38, w = Math.round(W * 1.02), h = Math.round(H * 1.02);
    const c = makeCanvas(w, h), g = ctxOf(c); paintScene(g, w, h, gate); if (place) paintPlace(g, w, h, place); drawProps(g, w, h, this.sceneProps);
    const d = g.getImageData(0, 0, w, h).data, learned = this.memory.paletteFor(gate);
    if (learned) { // a picture it was shown: the scene takes on those colours
      const own = tones(d, w, h, HORIZON), cut = h * HORIZON;
      for (let y = 0; y < h; y++) { const k = clamp((y - cut) / (h * 0.12) + 0.5); for (let x = 0; x < w; x++) for (let n = 0; n < 3; n++) { const i = (y * w + x) * 4 + n, f = (from: typeof own.sky, to: typeof own.sky) => (d[i] - from.mean[n]) * clamp(to.spread[n] / from.spread[n], 0.5, 1.8) + to.mean[n]; d[i] = f(own.sky, learned.sky) * (1 - k) + f(own.ground, learned.ground) * k; } }
    }
    const style = this.cast?.look ?? 'real'; if (style !== 'real') d.set(restyle(d, w, h, style));
    const bits = gateOf(gate).bits; t.sky = bits.slice(3); t.ground = bits.slice(0, 3);
    const step = Math.sqrt((w * h) / B); t.size[0] = Math.ceil(step * over * 0.86 + 1.1);
    const cols = Math.floor(w / step), rows = Math.ceil(B / cols);
    for (let i = 0; i < B; i++) {
      const cx = i % cols, cy = Math.floor(i / cols), x = Math.min(w - 1, (cx + 0.5) * (w / cols)), y = Math.min(h - 1, (cy + 0.5) * (h / rows)), j = ((y | 0) * w + (x | 0)) * 4;
      const near = clamp((y / h - HORIZON) / (1 - HORIZON)); // the ground comes toward you
      const zz = -W * (0.42 - near * 0.3), wide = (900 - zz) / 900 * (1.17 - near * 0.05);
      t.x[i] = (x - w / 2) * wide; t.y[i] = (y - h / 2) * wide; t.z[i] = zz;
      t.c[i * 3] = d[j] * dim; t.c[i * 3 + 1] = d[j + 1] * dim; t.c[i * 3 + 2] = d[j + 2] * dim;
    }
    // where the picture is plain, one point stands for four or sixteen and the others rest until they are needed
    const big = new Uint8Array(B).fill(1), plain = (cx: number, cy: number, n: number, most: number) => { const o = (cy * cols + cx) * 3; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (cy + y) * cols + cx + x; if (i >= B || big[i] !== 1) return false; for (let q = 0; q < 3; q++) if (Math.abs(t.c[i * 3 + q] - t.c[o + q]) > most) return false; } return true; };
    for (const n of [4, 2]) for (let cy = 0; cy + n <= rows; cy += n) for (let cx = 0; cx + n <= cols; cx += n) if (plain(cx, cy, n, n === 4 ? 5 : 7)) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) big[(cy + y) * cols + cx + x] = x || y ? 0 : n;
    t.big = big; t.cell = step;
  }
  /** Wide shots and big moves show the whole person. Close-ups stay close. */
  private whole3(b: Beat): 'two' | 'full' | 'knees' | null {
    if (!this.cast?.bodies || b.figure === 'glyph' || b.figure === 'photo') return null; if (b.frame) return b.frame === 'close' ? null : b.frame; if (b.figure === 'two') return 'two';
    if (b.act && ['dance', 'enter', 'leave', 'vanish'].includes(b.act.type)) return 'full'; if (!b.move) return null; const w = b.move.word ?? MOVES[b.move.type].word; return has(w, 'feet') ? 'full' : has(w, 'hand') || (has(w, 'trunk') && (has(w, 'head') || has(w, 'undo') || has(w, 'done'))) ? 'knees' : null;
  }
  private bodied(t: Target, k: number, of: number, p: Player, frame: 'two' | 'full' | 'knees'): void {
    const { W, H, B } = this, n = this.N; if (!t.wb) { t.wb = new Uint8Array(n); t.lx = new Float32Array(n); t.ly = new Float32Array(n); t.lz = new Float32Array(n); t.lc = new Uint8Array(n * 3); }
    const f0 = frameCharacter(p.character, p.you, p.amount, W, H, 'medium'), V = Math.hypot(...f0.v), U = Math.hypot(...f0.u), F = this.F / of, O = this.O / of, startF = B + F * k, startO = B + this.F + O * k, hair = Math.floor(O * 0.3), det = f0.u[0] * f0.v[1] - f0.u[1] * f0.v[0] || 1;
    const seat = (i: number): [number, number] => { const dx = (i % W) - f0.mid[0], dy = Math.floor(i / W) - f0.mid[1]; return [(dx * f0.v[1] - dy * f0.v[0]) / det, (f0.u[0] * dy - f0.u[1] * dx) / det]; }, isHead = (i: number) => { if (f0.alpha[i] < 128) return false; const [a, b] = seat(i); return b < (p.character.shades ? 2.3 : 1.86) && b > -7 && Math.abs(a) < 6 && (!p.photo || b < 1 || Math.abs(a) < 2.5 - b * 0.75); };
    // only the head comes from the picture. A big cartoon head stays big, but not wider than shoulders can carry
    const keep = new Uint8Array(W * H), todo = [Math.round(f0.mid[1] + f0.v[1] * 0.4) * W + Math.round(f0.mid[0] + f0.v[0] * 0.4)]; while (todo.length) { const i = todo.pop() as number; if (i < 0 || i >= W * H || keep[i] || !isHead(i)) continue; keep[i] = 255; const x = i % W; if (x) todo.push(i - 1); if (x < W - 1) todo.push(i + 1); todo.push(i - W, i + W); } // one piece, so no scrap of background floats beside it
    { // where the picture ran out, the hair does not end in a straight line: it rounds off in curls
      let ax = 0, up = 0, down = 0; for (let i = 0; i < W * H; i++) if (keep[i]) { const [a, b] = seat(i); ax = Math.max(ax, Math.abs(a)); up = Math.min(up, b); down = Math.max(down, b); }
      const mb = (up + down) / 2, rb = (down - up) / 2; if (!p.photo) for (let i = 0; i < W * H; i++) if (keep[i]) { const [a, b] = seat(i); if (Math.abs(a) < 1.5 && b > -1 && b < 1.7) continue; const th = Math.atan2((b - mb) / rb, a / ax), r = (Math.abs(a / ax) ** 2.6 + Math.abs((b - mb) / rb) ** 2.6) ** (1 / 2.6); if (r > 0.95 + Math.sin(th * 13) * 0.035 + Math.sin(th * 29 + 1) * 0.02) keep[i] = 0; } }
    const f: Framed = { ...f0, alpha: keep }; let wide = 0; for (let b = -0.4; b < 0.9; b += 0.2) { let lo = 1e9, hi = -1e9; const y = Math.round(f.mid[1] + f.v[1] * b); if (y < 0 || y >= H) continue; for (let x = 0; x < W; x++) if (f.alpha[y * W + x] > 127) { lo = Math.min(lo, x); hi = Math.max(hi, x); } wide = Math.max(wide, hi - lo); }
    const sc = Math.min((p.photo ? 0.078 : p.character.shades ? 0.2 : 0.1) / (V * 0.5 + U * 1.1), (p.photo ? 0.3 : p.character.shades ? 0.78 : 0.5) / Math.max(20, wide)), scale = frame === 'two' ? H * 0.445 : frame === 'full' ? H * 0.47 : H * 0.535;
    const own = this.cast?.look === 'noir', grey = (c: number[]) => { const m = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11; return own ? [m, m, m] : c; }, top = grey(this.cloth(f0)), skin = grey([...f0.lid]), lum = top[0] + top[1] + top[2], legs = grey(lum < 150 ? [top[0] * 0.5 + 46, top[1] * 0.5 + 50, top[2] * 0.5 + 66] : [top[0] * 0.22 + 18, top[1] * 0.22 + 20, top[2] * 0.22 + 34]), shoes = grey([34, 30, 34]), trim = top.map((v) => v + ((lum < 380 ? 235 : 40) - v) * 0.32), tones4 = applySkin([skin, top, legs, shoes, trim, legs.map((v) => v * 0.55)], p.skin);
    const front = Math.floor(hair * 0.62); this.person(t, f, k, of, p.you ? undefined : p.character, front);
    { // a head has a back. The picture never showed it, so the net grows it, from the edge of the hair inward
      const on: number[] = [], w2 = W >> 1, h2 = H >> 1, half = new Uint8ClampedArray(w2 * h2 * 4), known = new Uint8Array(w2 * h2), rim = (i: number, r: number) => !keep[i - r] || !keep[i + r] || !keep[i - r * W] || !keep[i - r * W + r] || !keep[i - r * W - r];
      for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) { const i = y * 2 * W + x * 2, o = y * w2 + x; for (let q = 0; q < 3; q++) half[o * 4 + q] = (f.rgb[i * 4 + q] + f.rgb[(i + 1) * 4 + q] + f.rgb[(i + W) * 4 + q] + f.rgb[(i + W + 1) * 4 + q]) / 4; if (keep[i]) { const [a, b] = seat(i), v = V * 0.42; if (b < 1.25 && Math.abs(a) < 4.2) known[o] = b < 0.9 && !(b > -0.7 && Math.abs(a) < 1.9) && rim(i, Math.round(v)) ? 1 : 2; } }
      const mains: number[][] = []; for (let i = 0; i < W * H; i += 3) if (keep[i]) { const [a, b] = seat(i); if ((b < -0.85 && b > -2.6) || (Math.abs(a) > 2 && b < 0.8)) mains.push([f.rgb[i * 4], f.rgb[i * 4 + 1], f.rgb[i * 4 + 2]]); } // up to three colours, if that much of the hair is each one
      let owns = [0.2, 0.5, 0.8].map((q) => [...mains].sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2])[Math.floor(mains.length * q)] ?? [60, 50, 50]); for (let pass = 0; pass < 8; pass++) { const sum = owns.map(() => [0, 0, 0, 0]); for (const c of mains) { let b = 0, d = 1e9; owns.forEach((o, n) => { const q = (o[0] - c[0]) ** 2 + (o[1] - c[1]) ** 2 + (o[2] - c[2]) ** 2; if (q < d) { d = q; b = n; } }); for (let q = 0; q < 3; q++) sum[b][q] += c[q]; sum[b][3]++; } owns = owns.map((o, n) => (sum[n][3] ? sum[n].slice(0, 3).map((v) => v / sum[n][3]) : o)); if (pass === 7) { const top = Math.max(...sum.map((v) => v[3])), kept = owns.filter((o, n) => sum[n][3] === top || (sum[n][3] > top * 0.6 && Math.abs(o[0] - f0.lid[0]) + Math.abs(o[1] - f0.lid[1]) + Math.abs(o[2] - f0.lid[2]) > 110)); if (kept.length) owns = kept; } }
      const g = grow(half, w2, h2, known, p.label.length + k, owns); for (let i = 0; i < W * H; i++) if (keep[i] && known[(Math.floor(i / W) >> 1) * w2 + ((i % W) >> 1)]) on.push(i);
      let deep = 0; for (const i of on) deep = Math.max(deep, f.depth[i]); const sides = on.filter((i) => f.depth[i] < deep * 0.8); // where the front bends round to the back
      const c = [0, 0, 0]; if (on.length) for (let j = front; j < hair; j++) { const s = startO + j, wall = sides.length > 0 && j % 5 < 2, from = wall ? sides : on, i = from[Math.floor((((j - front) * 0.6180339887) % 1) * from.length)], x = i % W, y = Math.floor(i / W), sh = 0.94; dotOf(g, x >> 1, y >> 1, c); const m = own ? (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) : 0; t.x[s] = x - W / 2; t.y[s] = y - H / 2; t.z[s] = -Math.min(f.depth[i], W * 0.15) * 0.95 - 1; if (wall) t.z[s] += this.seed[s] * (Math.min(f.depth[i], W * 0.15) * 1.8 - 2); t.who[s] = k; t.head[s] = 255; t.fa[s] = 9; t.mp[s] = 9; t.jaw[s] = 0; t.lid[s] = 0; for (let q = 0; q < 3; q++) t.c[s * 3 + q] = (own ? m : c[q]) * sh; } }
    const body = new Body(p.skin ? {full:p.skin.full,curvy:p.skin.curvy} : p.build ?? { full: 0, curvy: 0.5 }, p.skin?.mesh ?? 'original'), count = O - hair, { tri, bary, kind } = body.scatter(count), from = startO + hair;
    for (let j = 0; j < F; j++) t.wb[startF + j] = 1; for (let j = 0; j < hair; j++) t.wb[startO + j] = 1;
    for (let j = 0; j < count; j++) { const s = from + j, c = tones4[kind[j]], g = kind[j] ? 0.95 + this.seed[s] * 0.1 : 0.985 + this.seed[s] * 0.03; t.wb[s] = 2; t.who[s] = k; t.head[s] = 0; t.fa[s] = 9; t.mp[s] = 9; t.jaw[s] = 0; t.lid[s] = 0; for (let q = 0; q < 3; q++) t.c[s * 3 + q] = Math.min(255, c[q] * g); }
    t.wholes[k] = { ...body.surface(), tones: tones4, body, from, tri, bary, kind, scale, x0: frame === 'two' ? (k ? 0.24 : -0.24) * W : 0, y0: frame === 'knees' ? -H * 0.17 + 1.62 * scale : H * 0.455, sc, up: 1.72 * V * sc - 0.035, q: Math.ceil(Math.sqrt((scale * scale * 0.95) / (count / 2)) * 1.6) + 1 };
    t.size[1] = Math.max(2, Math.ceil(t.size[1] * sc * scale + 0.6)); t.size[2] = Math.max(3, t.wholes[k].q);
  }
  /** Move every point of a body to where the pose puts it. */
  private flesh(t: Target, A: ReturnType<Stage['actor']>, k: number, rest = false): void {
    const w = t.wholes[k], P = A.pose; if (!w || !P) return; w.body.pose(P); if (rest) return; const { v, n } = w.body, cy = Math.cos(P.yaw), sy = Math.sin(P.yaw), { tri, bary, from, scale } = w, ox = w.x0 + P.x * scale;
    for (let j = 0, s = from; j < w.kind.length; j++, s++) {
      const a = tri[j * 3] * 3, b = tri[j * 3 + 1] * 3, c = tri[j * 3 + 2] * 3, p = bary[j * 3], q = bary[j * 3 + 1], o = bary[j * 3 + 2], x = v[a] * p + v[b] * q + v[c] * o, y = v[a + 1] * p + v[b + 1] * q + v[c + 1] * o, z = v[a + 2] * p + v[b + 2] * q + v[c + 2] * o;
      const nx = n[a] * p + n[b] * q + n[c] * o, ny = n[a + 1] * p + n[b + 1] * q + n[c + 1] * o, nz = n[a + 2] * p + n[b + 2] * q + n[c + 2] * o, l = Math.hypot(nx, ny, nz) || 1, NX = (nx * cy + nz * sy) / l, NY = ny / l, NZ = (nz * cy - nx * sy) / l;
      t.lx[s] = ox + (x * cy + z * sy) * scale; t.ly[s] = w.y0 - y * scale; t.lz[s] = NZ < -0.12 ? -999 : (z * cy - x * sy) * scale; const g = 0.56 + 0.5 * Math.max(0, NX * -0.32 + NY * 0.4 + NZ * 0.86) + (NZ < 0.35 ? (0.35 - Math.max(0, NZ)) * 0.25 : 0); for (let i = 0; i < 3; i++) t.lc[s * 3 + i] = Math.min(255, t.c[s * 3 + i] * g);
    }
  }
  /** A target as it stands this moment, for the next picture to start from. */
  private alive(t: Target): Target { if (t.asleep) { t.asleep.forEach((A, k) => this.flesh(t, A, k)); t.asleep = null; } return t.wb ? { ...t, x: t.lx.slice(), y: t.ly.slice(), z: t.lz.map((z) => (z < -900 ? 0 : z)), c: t.lc.slice() } : t; }
  private person(t: Target, f: Framed, k = 0, of = 1, ch?: Character, only?: number): void {
    const M = mouthOf(f, ch); t.mouths[k] = M; const style = this.cast?.look ?? 'real'; if (style !== 'real') f = { ...f, rgb: restyle(f.rgb, f.w, f.h, style, f.alpha, Math.hypot(...f.v)) };
    const { W, H, B } = this, F = this.F / of, O = this.O / of, startF = B + F * k, startO = B + this.F + O * k; t.frames[k] = f;
    const det = f.u[0] * f.v[1] - f.u[1] * f.v[0] || 1;
    const put = (s: number, x: number, y: number, i: number) => {
      t.x[s] = x - W / 2; t.y[s] = y - H / 2; t.z[s] = f.depth[i] + (of > 1 && !k ? 22 : 0); t.who[s] = k;
      t.c[s * 3] = f.rgb[i * 4]; t.c[s * 3 + 1] = f.rgb[i * 4 + 1]; t.c[s * 3 + 2] = f.rgb[i * 4 + 2];
      const dx = x - f.mid[0], dy = y - f.mid[1], a = (dx * f.v[1] - dy * f.v[0]) / det, b = (f.u[0] * dy - f.u[1] * dx) / det;
      t.head[s] = 255 * clamp((2.5 - b) / 0.9) * clamp((3.6 - Math.abs(a)) / 0.8);
      if (Math.abs(a) < 2 && b > -0.8 && b < 1.7) { t.fa[s] = a; t.fb[s] = b; }
      if (f.face[i]) {
        const mx = x - M.c[0], my = y - M.c[1], p = (mx * M.m[0] + my * M.m[1]) / M.half ** 2; if (Math.abs(p) < 1.9) { t.mp[s] = p; t.mq[s] = mx * M.n[0] + my * M.n[1] - M.bow * (1 - Math.min(1, p * p)); }
        const e = Math.min(((a - 1) / 0.5) ** 2, ((a + 1) / 0.5) ** 2) + (b / 0.2) ** 2; t.lid[s] = e < 1 ? (b > 0.05 && b < 0.13 ? 1 : 255) : 0;
      }
    };
    const inner = Math.floor(F * INNER), sf = this.sample(t, startF, F - inner, (i) => f.alpha[i] > 127 && f.face[i] > 0, put);
    const so = this.sample(t, startO, only ?? O, (i) => f.alpha[i] > 127 && !f.face[i], put);
    for (let j = 0; j < inner; j++) { // spread evenly over the mouth; mq carries how far down each one sits, 0 to 1
      const s = startF + F - inner + j, p = ((j * 0.7548776662) % 1) * 2 - 1, q = (j + 0.5) / inner, z = f.depth[clamp(Math.round(M.c[1]), 0, H - 1) * W + clamp(Math.round(M.c[0]), 0, W - 1)] ?? 0;
      t.x[s] = M.c[0] + M.m[0] * p + M.n[0] * M.bow * (1 - p * p) - W / 2; t.y[s] = M.c[1] + M.m[1] * p + M.n[1] * M.bow * (1 - p * p) - H / 2; t.z[s] = z + (of > 1 && !k ? 22 : 0) - 9; t.who[s] = k; t.head[s] = 255; t.jaw[s] = 7; t.mp[s] = p; t.mq[s] = q;
    }
    t.size[1] = Math.max(k ? t.size[1] : 0, Math.ceil(sf + 0.75)); t.size[2] = Math.max(k ? t.size[2] : 0, Math.ceil(so + 0.75));
  }
  private glyph(t: Target, gate: number): void {
    const { W, H, B, N } = this, bits = gateOf(gate).bits, bw = W * 0.56, bh = H * 0.034, gap = H * 0.061, deep = W * 0.13;
    t.spin = true; t.size[1] = t.size[2] = 3;
    for (let s = B; s < N; s++) {
      const i = s - B, line = i % 6, yang = bits[line] === '1', half = ((i / 6) | 0) % 2;
      const r1 = this.seed[s], r2 = (i * 0.61803398875) % 1, r3 = (i * 0.7548776662) % 1;
      const L = yang ? bw : bw * 0.42, cx = yang ? 0 : (half ? 1 : -1) * (bw - L) * 0.5;
      const front = L * bh, top = L * deep, side = deep * bh, pick = r1 * (front * 2 + top * 2 + side * 2);
      let x, y, z, shade;
      if (pick < front * 2) { x = r2 - 0.5; y = r3 - 0.5; z = pick < front ? 0.5 : -0.5; shade = 0.94; }
      else if (pick < front * 2 + top * 2) { x = r2 - 0.5; z = r3 - 0.5; y = pick < front * 2 + top ? -0.5 : 0.5; shade = y < 0 ? 1.18 : 0.5; }
      else { z = r2 - 0.5; y = r3 - 0.5; x = pick < front * 2 + top * 2 + side ? -0.5 : 0.5; shade = 0.7; }
      t.x[s] = cx + x * L; t.y[s] = -H * 0.12 + (2.5 - line) * gap + y * bh; t.z[s] = z * deep;
      const c = yang ? [255, 206, 122] : [150, 196, 226], g = shade * (0.9 + 0.16 * r2);
      for (let k = 0; k < 3; k++) t.c[s * 3 + k] = clamp(c[k] * g, 0, 255);
    }
  }
  /** Who stands in a place during a beat: 0 is the lead's, 1 the co-star's. */
  private player(b: Beat | undefined, k: number): Player {
    const c = this.cast as Cast, name = b?.as?.[k]; return (name && c.extras?.[name]) || { character: k ? c.other : c.lead, you: k ? c.them : c.you, amount: c.amount, photo: c.photos[k], label: name || c.labels[k], build: c.builds?.[k], skin: this.skins[k] };
  }
  private build(b: Beat, moved: boolean): Target {
    const key = `${b.id}:${moved ? 1 : 0}`, had = this.ready.get(key); if (had) return had;
    const t = this.blank(), c = this.cast as Cast, gate = moved && b.toGate ? b.toGate : b.gate;
    if (b.figure === 'photo') {
      if (c.you) {
        const f = framePhoto(c.you, this.W, this.H); this.person(t, f); const seen = restyle(f.rgb, f.w, f.h, c.look);
        const { W, H, B } = this, step = Math.sqrt((W * H) / B), cols = Math.floor(W / step), rows = Math.ceil(B / cols); t.size[0] = Math.ceil(step * 1.12 + 1); t.sky = '';
        for (let i = 0; i < B; i++) { const x = ((i % cols) + 0.5) * (W / cols), y = Math.min(H - 1, (Math.floor(i / cols) + 0.5) * (H / rows)), j = ((y | 0) * W + (x | 0)) * 4; t.x[i] = (x - W / 2) * 1.12; t.y[i] = (y - H / 2) * 1.12; t.z[i] = -W * 0.2; for (let k = 0; k < 3; k++) t.c[i * 3 + k] = seen[j + k]; }
      } else { this.scene(t, gate, 1); this.person(t, frameCharacter(c.lead, null, 0, this.W, this.H, 'medium'), 0, 1, c.lead); }
    } else {
      this.scene(t, gate, b.figure === 'glyph' ? 0.42 : b.shot === 'close' ? 0.8 : 0.94, b.place);
      if (b.figure === 'glyph') this.glyph(t, gate);
      else if (this.whole3(b)) { const w = this.whole3(b) as 'two' | 'full' | 'knees'; if (w === 'two') [0, 1].forEach((k) => this.bodied(t, k, 2, this.player(b, k), w)); else this.bodied(t, 0, 1, this.player(b, b.figure === 'you' ? 0 : 1), w); }
      else if (b.figure === 'two') (b.as ? [{ x: 0.23, rise: 0.56 }, { x: 0.8, rise: 0.6 }] : [{ x: 0.27, rise: 0.585 }, { x: 0.74, rise: 0.57 }]).forEach((at, k) => { const p = this.player(b, k); this.person(t, frameCharacter(p.character, p.you, p.amount, this.W, this.H, 'wide', at), k, 2, p.you ? undefined : p.character); });
      else { const p = this.player(b, b.figure === 'you' ? 0 : 1); this.person(t, frameCharacter(p.character, p.you, p.amount, this.W, this.H, b.shot), 0, 1, p.you ? undefined : p.character); }
    }
    this.ready.set(key, t);
    return t;
  }

  // ---------- running ----------
  load(drama: Drama, cast: Cast): void {
    this.hush(); this.clips.clear(); drama = { ...drama, beats: drama.beats.map((b) => ({ ...b })) }; this.drama = drama; this.cast = cast; this.ready.clear(); this.playing = false; this.time = 0; this.index = -1; this.a = this.b = null;
    this.trial.setAgent({ id: drama.title, humanDesignState: { gates: [{ gate: drama.gate, line: drama.line }, { gate: drama.partnerGate, line: drama.line }], channels: [{ gates: [drama.gate, drama.partnerGate] }] } });
    const w = this.memory.grownWords(drama.gate, 24);
    ['Movement', 'Evolution', 'Being', 'Design'].forEach((d, i) => this.trial.setPrimitiveFeed(d, w.filter((_, k) => k % 4 === i).join(' ')));
    this.enter(0, true); this.start();
  }
  get total() { return this.drama ? this.drama.beats.reduce((s, b) => s + b.seconds, 0) : 0; }
  startOf(i: number) { return (this.drama?.beats ?? []).slice(0, i).reduce((s, b) => s + b.seconds, 0); }
  private enter(i: number, still = false): void {
    const d = this.drama; if (!d) return; const b = d.beats[i];
    this.index = i; this.moved = false; this.said = 0; this.five.setCode(engineCode(b.gate), b.id);
    this.morph(this.build(b, false), still ? 0.01 : b.cut ? 0.5 : 1.9); this.events.onBeat?.(i);
    if (this.playing) { this.speak(b); if (b.sting) this.sting(b.cut ? 0.35 : 1.1); else if (!b.cut) this.chime(b.gate); }
    // get the next picture ready while this one is on screen
    setTimeout(() => { if (this.drama !== d) return; if (b.toGate) this.build(b, true); if (d.beats[i + 1]) this.build(d.beats[i + 1], false); for (const k of [...this.ready.keys()]) { const n = d.beats.findIndex((q) => k.startsWith(`${q.id}:`)); if (n < i - 1 || n > i + 1) this.ready.delete(k); } }, still ? 60 : b.cut ? 650 : 2100);
  }
  private morph(t: Target, len: number): void {
    if (this.a && this.b && this.b !== t) this.a = this.freeze(); else this.a = t;
    this.b = t; this.morphAt = this.clock; this.morphLen = len;
  }
  /** Where every point is right now, so a new picture can start from the middle of the last one. */
  private freeze(): Target {
    const k = (this.clock - this.morphAt) / this.morphLen; if (k >= 1) return this.alive(this.b as Target);
    const a = this.a as Target, b = this.alive(this.b as Target), t: Target = { ...b, wb: null, wholes: [], x: new Float32Array(this.N), y: new Float32Array(this.N), z: new Float32Array(this.N), c: new Uint8Array(this.N * 3) };
    for (let i = 0; i < this.N; i++) { const e = smooth(clamp(k * 1.55 - this.delay[i])); t.x[i] = a.x[i] + (b.x[i] - a.x[i]) * e; t.y[i] = a.y[i] + (b.y[i] - a.y[i]) * e; t.z[i] = a.z[i] + (b.z[i] - a.z[i]) * e; for (let n = i * 3; n < i * 3 + 3; n++) t.c[n] = a.c[n] + (b.c[n] - a.c[n]) * e; }
    return t;
  }
  play(): void {
    if (!this.drama) return; if (this.time >= this.total - 0.05) { this.time = 0; this.playing = true; this.sound(); this.enter(0); return; }
    this.playing = true; this.sound(); const b = this.drama.beats[this.index]; this.speak(b); this.chime(b.gate);
  }
  pause(): void { this.playing = false; this.hush(); }
  jump(i: number): void { if (!this.drama) return; this.hush(); this.time = this.startOf(i); this.enter(i); }
  restart(): void { if (!this.drama) return; this.time = 0; this.playing = true; this.sound(); this.enter(0); }
  /** How many points had something to do in the last picture. */
  busy = 0;
  /** Points in the swarm. */
  get size() { return this.N; }
  start(): void { if (!this.raf) { this.last = performance.now(); const go = (n: number) => { this.raf = requestAnimationFrame(go); this.frame(n); }; this.raf = requestAnimationFrame(go); } }
  stop(): void { cancelAnimationFrame(this.raf); this.raf = 0; this.pause(); this.audio?.score.stop(); void this.audio?.ac.close().catch(() => undefined); this.audio = null; }
  private frame(now: number): void {
    const dt = Math.min(0.1, (now - this.last) / 1000); this.last = now; const t0 = performance.now();
    this.advance(dt); this.draw(); this.canvas.dataset.busy = String(this.busy); this.canvas.dataset.ms = this.slow.toFixed(1); this.slow = this.slow * 0.94 + (performance.now() - t0) * 0.06;
  }
  /** Step the clock by hand (also used by the tests). */
  advance(dt: number): void {
    this.clock += dt; const d = this.drama; if (!d) return;
    if (this.playing) {
      const b = d.beats[this.index], had = this.time - this.startOf(this.index), from = speechAt(b); let into = had + dt;
      if (into > from && this.voiceOn && spoken(b) && this.clips.get(b.id) === 'coming') into = Math.max(had, from); // the actor waits for their voice
      const v = this.saying; if (v?.beat === b.id && this.audio?.ac.state === 'running') into = Math.max(into, v.from + (this.audio.ac.currentTime - v.at)); // the picture keeps up with the sound
      this.time = this.startOf(this.index) + into; this.voice(b, into);
      if (b.toGate && !this.moved && into > b.seconds * 0.42) { this.moved = true; this.five.setCode(engineCode(b.toGate), 'moving line'); this.morph(this.build(b, true), 1.5); this.chime(b.toGate); }
      if (into >= b.seconds) { if (this.index + 1 < d.beats.length) this.enter(this.index + 1); else { this.time = this.total; this.playing = false; this.hush(); this.events.onEnd?.(); } }
      this.events.onTime?.(this.time, this.total);
    }
    if (++this.tick % 3 === 0) { const s = this.trial.step(1); this.five.measure({ ...s, particles: 260 }, this.clock * 1000); this.tone(s.coherence); }
    if (!this.dragging) { this.yaw *= 1 - Math.min(1, dt * 0.8); this.pitch *= 1 - Math.min(1, dt * 0.8); }
  }
  orbit(dx: number, dy: number): void { this.dragging = true; this.yaw = clamp(this.yaw + dx * 0.006, -0.75, 0.75); this.pitch = clamp(this.pitch + dy * 0.004, -0.32, 0.32); }
  release(): void { this.dragging = false; }

  // ---------- acting ----------
  private looks: [Look, Look] = [{ ...LOOKS.calm }, { ...LOOKS.calm }];
  /** The morphing surface: once somebody has formed, their body is this and the points that made it rest. It bends, so it never tears. */
  private surface(w: Whole, A: ReturnType<Stage['actor']>, see: (x: number, y: number, z: number, out: Float32Array, o: number) => void, lit: number[]): void {
    const P = A.pose; if (!P) return; const { v, n } = w.body, { faces, rest, scale } = w, { W, H, zb, own } = this, px = this.buf.data, nv = v.length / 3, S = new Float32Array(nv * 4), back = new Uint8Array(nv), cy = Math.cos(P.yaw), sy = Math.sin(P.yaw), ox = w.x0 + P.x * scale;
    for (let i = 0; i < nv; i++) { const a = i * 3, x = v[a], z = v[a + 2], l = Math.hypot(n[a], n[a + 1], n[a + 2]) || 1, nx = (n[a] * cy + n[a + 2] * sy) / l, ny = n[a + 1] / l, nz = (n[a + 2] * cy - n[a] * sy) / l; see(ox + (x * cy + z * sy) * scale, w.y0 - v[a + 1] * scale, (z * cy - x * sy) * scale, S, i * 4); back[i] = nz < -0.25 ? 1 : 0; S[i * 4 + 3] = 0.56 + 0.5 * Math.max(0, nx * -0.32 + ny * 0.4 + nz * 0.86) + (nz < 0.35 ? (0.35 - Math.max(0, nz)) * 0.25 : 0); }
    for (let f = 0; f < faces.length; f += 3) { if (back[faces[f]] && back[faces[f + 1]] && back[faces[f + 2]]) continue; // it faces away
      const a = faces[f] * 4, b = faces[f + 1] * 4, c = faces[f + 2] * 4, ax = S[a], ay = S[a + 1], bx = S[b], by = S[b + 1], cx = S[c], cy2 = S[c + 1], area = (bx - ax) * (cy2 - ay) - (by - ay) * (cx - ax); if (area > -1e-3 && area < 1e-3) continue;
      const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), x1 = Math.min(W - 1, Math.floor(Math.max(ax, bx, cx) + 0.5)), y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy2) - 0.5)), y1 = Math.min(H - 1, Math.floor(Math.max(ay, by, cy2) + 0.5)), ra = (a / 4) * 3, rb = (b / 4) * 3, rc = (c / 4) * 3;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const q = ((x - ax) * (cy2 - ay) - (y - ay) * (cx - ax)) / area, o = ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / area, p = 1 - q - o; if (p < -0.02 || q < -0.02 || o < -0.02) continue;
        const i = y * W + x, z = S[a + 2] * p + S[b + 2] * q + S[c + 2] * o; if (z <= zb[i]) continue; zb[i] = z; own[i] = 1;
        const X = rest[ra] * p + rest[rb] * q + rest[rc] * o, Y = rest[ra + 1] * p + rest[rb + 1] * q + rest[rc + 1] * o, Z = rest[ra + 2] * p + rest[rb + 2] * q + rest[rc + 2] * o, k = clothAt(X, Y, Z), col = w.tones[k], weave = k ? 0.965 + (((Math.floor(X * 420) * 73 + Math.floor(Y * 420) * 151 + Math.floor(Z * 420) * 199) & 7) / 7) * 0.05 : 1, g = (S[a + 3] * p + S[b + 3] * q + S[c + 3] * o) * weave, j = i * 4;
        px[j] = col[0] * g * lit[0]; px[j + 1] = col[1] * g * lit[1]; px[j + 2] = col[2] * g * lit[2];
      }
    }
  }
  private actor(f: Framed, k: number, all: Framed[], beat: Beat | undefined, into: number, talk: number) {
    const c = beat?.figure === 'two' ? k : beat?.figure === 'partner' ? 1 : 0, t = this.clock, two = all.length > 1, look = this.looks[c], want = beat?.moods ? LOOKS[beat.moods[c]] : beat?.figure === 'photo' ? { ...LOOKS.calm, press: 0 } : { ...LOOKS.calm, press: 0.1 };
    if (this.clock !== this.lookAt[c]) { for (const n of Object.keys(look) as Array<keyof Look>) look[n] += (want[n] - look[n]) * 0.13; this.lookAt[c] = this.clock; }
    const nerve = beat?.body?.[c] ?? { threat: 0, charge: 0 }, shake = Math.min(1.1, look.shake + nerve.threat * 0.3 + nerve.charge * 0.35); // what they have been through is still in the body
    const says = (beat?.speaker === 'you' && c === 0) || (beat?.speaker === 'partner' && c === 1) ? 1 : 0, toward = two ? (k ? -1 : 1) : 0, eyes = two ? 0 : (beat?.eyes ?? 0) * 0.5, act = beat?.act, mine = act?.by === c, W = this.W;
    let dx = 0, dy = 0, lean = look.lean * (toward || 0.4), turn = toward * 0.3 + eyes * 0.3 + Math.sin(t * 0.5 + c * 2) * 0.05, headTurn = toward * 0.16 + eyes * 0.2 + says * Math.sin(t * 1.9) * 0.05, tilt = Math.sin(t * 0.53 + c) * 0.022 + says * this.energy * Math.sin(this.beatOf * 1.57) * 0.055; dx += says * this.energy * Math.sin(this.beatOf * 0.785 + c) * W * 0.014;
    if (act?.type === 'enter' && mine) { const p = smooth(clamp((into - 0.2) / 2)); dx = -(1 - p) * W * 0.75; dy = -Math.abs(Math.sin(into * 6.5)) * 7 * (1 - p); }
    if (act?.type === 'closer' && mine) { const p = smooth(clamp((into - 0.5) / 1.1)); dx = toward * p * W * 0.09; lean += toward * p * 0.03; }
    if (act?.type === 'leave') { const p = clamp((into - 2.2) / 2.2); if (mine) { dx = -toward * p * p * W * 0.95; turn -= toward * smooth(clamp((into - 1.7) / 0.6)) * 0.95; dy = -Math.abs(Math.sin(into * 7)) * 7 * (p > 0 ? 1 : 0); } else { dx = toward * smooth(p) * W * 0.07; } }
    if (act?.type === 'dance' && mine) { const p = smooth(clamp(into / 0.5)) * smooth(clamp(((beat?.seconds ?? 4) - into) / 0.5)); dx = Math.sin(into * 5.2) * W * 0.045 * p; dy = -Math.abs(Math.sin(into * 10.4)) * 13 * p; tilt += Math.sin(into * 5.2) * 0.17 * p; turn += Math.sin(into * 2.6) * 0.5 * p; }
    if (act?.type === 'slap') { const h = into - 0.95; if (mine) { const p = clamp((into - 0.5) / 0.45); lean += toward * 0.07 * Math.sin(Math.PI * clamp(p * 0.8)); dx = toward * 14 * smooth(p); turn += toward * 0.25 * p; } else if (h > 0) { const q = Math.min(1, h / 0.09) * (0.4 + 0.6 * Math.exp(-h * 1.6)); headTurn -= toward * 0.8 * q; tilt += toward * 0.2 * q; dx = -toward * 9 * q; lean -= toward * 0.03 * q; } }
    const V = Math.hypot(...f.v), mv = beat?.move?.by === c && beat.act?.type !== 'slap' ? beat.move.type : null, last = beat?.seconds ?? 4, ms = into - speechAt(beat ?? { cut: true } as Beat), e = mv ? smooth(clamp(ms / 0.35)) * smooth(clamp((last - 0.15 - into) / 0.4)) : 0, face = toward || 0.6; let lift = 0, near = 0, dip = 0;
    if (mv === 'nod') dip = Math.sin(ms * 7.5) * 0.17 * e; if (mv === 'shakes') headTurn += Math.sin(ms * 8.5) * 0.5 * e; if (mv === 'shrug') { lift = Math.sin(Math.PI * clamp(ms / 1.5)) ** 0.5 || 0; tilt += 0.13 * lift; }
    if (mv === 'lean') { near = e; lean += face * 0.05 * e; } if (mv === 'jump') { const j = Math.abs(Math.sin(ms * 5.6)) * smooth(clamp((1.7 - ms) / 0.4)) * e; dy -= j * V * 0.75; } if (mv === 'laugh') { dy -= Math.abs(Math.sin(ms * 13)) * V * 0.12 * e; dip = (-0.12 + Math.sin(ms * 13) * 0.05) * e; tilt += Math.sin(ms * 3) * 0.06 * e; }
    if (mv === 'away') { headTurn -= face * 0.75 * e; tilt -= face * 0.07 * e; dip = 0.07 * e; } if (mv === 'recoil') { const q = smooth(clamp(ms / 0.18)) * smooth(clamp((last - 0.15 - into) / 0.5)); near = -0.55 * q; dx -= face * V * 0.5 * q; lean -= face * 0.05 * q; }
    const whole = this.b?.wholes[all.length > 1 ? k : 0], pose = whole ? perform({ heat: clamp((says ? 0.85 : 0.75) + nerve.charge * 0.45 + nerve.threat * 0.2 + (['angry', 'crying', 'shock'].includes(beat?.moods?.[c] ?? '') ? 0.15 : 0) + this.energy * says * 0.12, 0.7, 1.35), t, into, ms, seconds: last, story: t, side: two ? (k ? -1 : 1) : (beat?.act?.type === 'dance' ? 0 : beat?.eyes ?? 0), verb: mv ? beat?.move?.word ?? MOVES[mv].word : 0, moved: beat?.move && beat.move.by !== c && has(beat.move.word ?? 0, 'cause') ? smooth(clamp((ms - 0.35) / 0.2)) * smooth(clamp((last - 0.3 - into) / 0.6)) : 0, e, act: act?.type ?? null, mine, mood: beat?.moods?.[c] ?? 'calm', says, talk, energy: this.energy, word: this.beatOf, shake, seed: c * 3.7 }) : null;
    if (pose) { pose.root[0] = Math.max(-0.1, Math.min(0.1, pose.root[0])); if (toward && act?.type !== 'closer' && act?.type !== 'slap') { pose.root[0] = toward * Math.min(0.015, toward * pose.root[0]); pose.lean[2] = toward * Math.min(0.03, toward * pose.lean[2]); pose.head[2] = toward * Math.min(0.08, toward * pose.head[2]); }
      pose.head[0] = Math.max(-0.4, Math.min(0.32 - pose.lean[0] * 0.35, pose.head[0])); pose.head[2] = Math.max(-0.3, Math.min(0.3, pose.head[2])); const h = pose.yaw + pose.head[1], most = beat?.act?.type === 'dance' ? 9 : 0.7, m = Math.max(-most, Math.min(most, h)); pose.head[1] += m - h; if (act?.type !== 'enter' && act?.type !== 'leave') { const edge = two ? 0.05 : 0.2; pose.x = toward ? Math.max(toward > 0 ? -edge : -0.4, Math.min(toward > 0 ? 0.4 : edge, pose.x)) : clamp(pose.x, -edge, edge); } } // one picture only shows the front, so only a dancer turns all the way round
    if (pose && toward && act?.type !== 'slap') { const h = faceOf(pose), near = toward * (h[0] * Math.cos(pose.yaw) + h[2] * Math.sin(pose.yaw) + pose.x) - (act?.type === 'closer' && mine ? 0.13 : 0.045); if (near > 0) pose.x -= toward * near; } // room for the other person's head, wherever the lean has taken this one
    const tremble = shake * Math.sin(t * 31 + c) * 0.55; dx += tremble;
    const nod = Math.sin(t * 0.9 + c) * 0.3 + talk * says * 0.7, nx = f.mid[0] + f.v[0] * 2.4 - W / 2, ny = f.mid[1] + f.v[1] * 2.4 - this.H / 2;
    const blink = !(this.cast && this.player(beat, c).character.shades) && look.eye < 1.12 && (t + 0.6 + c * 1.7) % ANIMATION.idle_blink_frequency < 0.11 ? 1 : 0;
    return { pose, whole, photo: !!this.cast && this.player(beat, c).photo, wide: says * clamp((this.mouth.wide - 0.3) * 2.6, -1, 1) * Math.min(1, talk * 3), f, look, says, dx, dy, lean, nod, nx, ny, blink, breath: 1.5 + shake * 2.2, drop: says * talk * clamp(((this.clock - this.morphAt) / this.morphLen - 0.62) / 0.2) * Math.min(this.b?.mouths[all.length > 1 ? k : 0]?.half ?? 0, Math.hypot(...f.v) * 0.7) * 0.82, ct: Math.cos(tilt), st: Math.sin(tilt), hc: Math.cos(headTurn), hs: Math.sin(headTurn), bc: Math.cos(turn), bs: Math.sin(turn), mv, e, ms, free: this.cast ? this.player(beat, c).character.free : undefined, lift: lift * V * 0.42, near: 1 + near * 0.13, dip: dip * V, V };
  }
  private lookAt = [-1, -1];
  /** For a slap, some of the body's own points gather into an arm, swing, and go back. */
  private arm(by: number, all: Framed[], into: number) {
    const on = smooth(clamp((into - 0.42) / 0.2)) * (1 - smooth(clamp((into - 1.25) / 0.35))); if (on <= 0) return null;
    const { W, H } = this, me = all[by], you = all[1 - by], v = Math.hypot(...me.v), dir = by ? -1 : 1;
    const sx = me.mid[0] - W / 2 + dir * v * 1.5, sy = me.mid[1] - H / 2 + v * 4.1, hx1 = you.mid[0] - W / 2 - dir * v * 0.95, hy1 = you.mid[1] - H / 2 + v * 0.6, hx0 = sx + dir * v * 1.6, hy0 = sy - v * 4.2, p = clamp((into - 0.72) / 0.23), q = p * p, over = clamp((into - 0.95) / 0.25);
    const hx = hx0 + (hx1 - hx0) * q + dir * over * v * 0.7, hy = hy0 + (hy1 - hy0) * q + over * v * 0.9, ex = (sx + hx) / 2 - dir * v * 0.25, ey = (sy + hy) / 2 + v * 1.1;
    return this.limb(me, by, 2, this.player(this.drama?.beats[this.index], by).photo, on, [sx, sy, ex, ey, hx, hy], 'open');
  }
  /** An arm that comes up while they talk: where the shoulder, elbow and hand are for each move. */
  private reach(A: ReturnType<Stage['actor']>, k: number, of: number) {
    const m = A.mv; if (!m || A.e <= 0.01 || !['point', 'wave', 'fist', 'heart', 'facepalm'].includes(m)) return null;
    const f = A.f, v = A.V, { W, H } = this, mx = f.mid[0] - W / 2, my = f.mid[1] - H / 2, d = of > 1 ? (k ? -1 : 1) : A.free ?? (mx > 12 ? -1 : 1), t = A.ms, at = (a: number, b: number): [number, number] => [Math.max(-W * 0.42, Math.min(W * 0.42, mx + d * a * v)), Math.min(H * 0.46, my + b * v)];
    const s = at(1.75, 4.5), talk = Math.sin(this.beatOf * 3.14) * 0.16, pose: Record<string, [[number, number], [number, number], 'open' | 'point' | 'fist']> = {
      wave: [at(3.1, 3.7), at(2.75 + Math.sin(t * 10) * 0.42, 0.75), 'open'], point: [at(2.3, 4.3), at(3.2 + talk, 2.5 + talk), 'point'], fist: [at(2.9, 4), at(2.35, 1.9 + Math.sin(t * 13) * 0.2), 'fist'], heart: [at(2.7, 5.6), at(0.35, 3.9 + talk * 0.4), 'open'], facepalm: [at(2.7, 3.6), at(0.75, 0.55), 'open'] };
    const [e, h, shape] = pose[m], g = 1 - A.e, rest = at(1.9, 7); // it rises from below and goes back down
    return this.limb(f, k, of, A.photo, clamp(A.e * 3), [s[0], s[1], e[0] + (rest[0] - e[0]) * g, e[1] + (rest[1] - e[1]) * g * 0.6, h[0] + (rest[0] - h[0]) * g, h[1] + (rest[1] - h[1]) * g], shape);
  }
  private limb(me: Framed, k: number, of: number, real: boolean, on: number, [sx, sy, ex, ey, hx, hy]: number[], shape: 'open' | 'point' | 'fist') {
    const O = this.O / of, start = this.B + this.F + O * k, to = start + O, from = start, v = Math.hypot(...me.v);
    // sleeve and hand are made of the person's own points: cloth from the chest, skin from the cheek
    const cloth = this.cloth(me), at = (a: number, b: number, or: number[]): number[] => { const x = Math.round(me.mid[0] + me.u[0] * a + me.v[0] * b), y = Math.round(me.mid[1] + me.u[1] * a + me.v[1] * b), o = y * me.w + x; return x < 0 || y < 0 || x >= me.w || y >= me.h || me.alpha[o] < 128 ? or : [me.rgb[o * 4], me.rgb[o * 4 + 1], me.rgb[o * 4 + 2]]; };
    const near = (c: number[]) => { const l = c[0] + c[1] + c[2], m = cloth[0] + cloth[1] + cloth[2] || 1, k = l / m; return k > 0.45 && k < 1.6 && Math.abs(c[0] / l - cloth[0] / m) + Math.abs(c[2] / l - cloth[2] / m) < 0.16 ? c : cloth; };
    return { from, to, on, at: (i: number, s: number): number[] => {
      const j = i / ARM, w = (j * 0.61803398875) % 1, r2 = ((j * 0.7548776662) % 1) * 2 - 1, th = s * Math.PI, hand = w >= 0.78, u = hand ? 1 : w / 0.78;
      const px = (1 - u) ** 2 * sx + 2 * u * (1 - u) * ex + u * u * hx, py = (1 - u) ** 2 * sy + 2 * u * (1 - u) * ey + u * u * hy, tx = 2 * (1 - u) * (ex - sx) + 2 * u * (hx - ex), ty = 2 * (1 - u) * (ey - sy) + 2 * u * (hy - ey), n = Math.hypot(tx, ty) || 1;
      let off: number, along = 0, depth: number, c: number[], lit: number;
      if (!hand) { const rad = v * (0.56 - 0.2 * u); off = r2 * rad; depth = Math.sqrt(1 - r2 * r2) * rad; lit = 0.62 + 0.42 * Math.sqrt(1 - r2 * r2) + 0.08 * Math.sin(u * 23 + r2 * 2); c = real ? near(at(-1.2 + r2 * 1.1, 5 + u * 2.4, cloth)) : cloth; if (u > 0.93) lit *= 0.8; }
      else { // an open hand: palm, four fingers and a thumb
        const h = (w - 0.78) / 0.22, k = Math.floor(h * 11);
        if (k < 6) { const q = (h * 11 / 6) % 1; off = r2 * v * (0.3 + 0.06 * Math.sin(q * 3)); along = q * v * 0.62; lit = 0.95 + 0.1 * Math.sqrt(1 - r2 * r2); }
        else if (k < 10) { const f = k - 6, q = (h * 11) % 1, long = [0.42, 0.56, 0.6, 0.5][f] * (shape === 'fist' || (shape === 'point' && f !== 0) ? 0.22 : shape === 'point' ? 1.35 : 1); off = v * ((f - 1.5) * 0.165 * (1 + q * 0.16) + r2 * 0.066 * (1 - q * 0.25)); along = v * (0.6 + q * long); lit = 0.74 + 0.32 * Math.sqrt(1 - r2 * r2); }
        else if (shape === 'fist') { const q = (h * 11) % 1; off = v * (0.3 - q * 0.5) + r2 * v * 0.05; along = v * 0.42 + r2 * v * 0.07; lit = 0.72 + 0.26 * Math.sqrt(1 - r2 * r2); }
        else { const q = (h * 11) % 1; off = -v * (0.26 + q * 0.3) + r2 * v * 0.07; along = v * (0.12 + q * 0.42) + r2 * v * 0.05; lit = 0.78 + 0.26 * Math.sqrt(1 - r2 * r2); }
        depth = v * 0.2 + s; c = me.lid;
      }
      if (!real && Math.abs(r2) > 0.88) lit *= 0.4;
      return [px - (ty / n) * off + (tx / n) * along, py + (tx / n) * off + (ty / n) * along, 95 + depth, c[0] * lit, c[1] * lit, c[2] * lit];
    } };
  }
  private cloths = new WeakMap<Framed, number[]>();
  private cloth(f: Framed): number[] {
    const had = this.cloths.get(f); if (had) return had; const m: number[][] = [[], [], []];
    for (let y = Math.round(f.mid[1] + f.v[1] * 5); y < Math.min(f.h, f.mid[1] + f.v[1] * 8); y += 2) for (let x = Math.max(0, Math.round(f.mid[0] - f.v[1] * 3)); x < Math.min(f.w, f.mid[0] + f.v[1] * 3); x += 2) { const i = y * f.w + x; if (f.alpha[i] > 127) for (let k = 0; k < 3; k++) m[k].push(f.rgb[i * 4 + k]); }
    const c = m.map((q) => q.sort((g, h) => g - h)[q.length >> 1] ?? 90); this.cloths.set(f, c); return c;
  }

  draw(): void {
    const a = this.a, b = this.b; if (!a || !b) return;
    const { W, H, B, F, N, zb } = this, px = this.buf.data, t = this.clock, k = (t - this.morphAt) / this.morphLen, going = k < 1;
    const T0 = performance.now(); zb.fill(-1e9);
    const beat = this.drama?.beats[this.index], talk = this.speech();
    const len = Math.max(1.5, beat?.seconds ?? 4), run = smooth(clamp((this.time - this.startOf(this.index)) / len)), cam = beat?.camera, yaw = this.yaw + (cam === 'orbit' ? (run - 0.5) * (b.wholes.length > 1 ? 0.14 : 0.3) * (this.index % 2 ? -1 : 1) : 0) + Math.sin(t * 0.42) * 0.055, pitch = this.pitch + (cam === 'tilt' ? (0.5 - run) * 0.09 : 0) + Math.sin(t * 0.31 + 1) * 0.018, push = 1 + (beat && !going && beat.figure !== 'photo' ? 0.012 * Math.sin(t * 0.25) : 0);
    const ca = Math.cos(yaw), sa = Math.sin(yaw), cb = Math.cos(pitch), sb = Math.sin(pitch);
    const spinA = a.spin ? Math.sin(t * 0.7) * 0.6 : 0, spinB = b.spin ? Math.sin(t * 0.7) * 0.6 : 0, sA = Math.sin(spinA), cA = Math.cos(spinA), sB = Math.sin(spinB), cB = Math.cos(spinB);
    // the 5D state for this frame
    const v = this.five.vector, code = this.five.code, phW = code * 0.037 + t * 0.43, phQ = code * 0.063 - t * 0.31, wA = v.Evolution * 0.8 + v.Movement * 0.35, qA = v.Design * 0.75 + v.Being * 0.4;
    const rw = 0.3 + v.Movement * 0.65 + 0.022 * (t % 60), rq = 0.21 + v.Evolution * 0.48 + v.Design * 0.18, crw = Math.cos(rw), srw = Math.sin(rw), crq = Math.cos(rq), srq = Math.sin(rq), sW = Math.sin(phW), cW = Math.cos(phW), sQ = Math.sin(phQ), cQ = Math.cos(phQ);
    const S = W * 0.5, into = this.time - this.startOf(this.index), cut = !!beat?.cut;
    const acts = b.frames.map((f, k) => this.actor(f, k, b.frames, beat, into, talk));
    const slapT = beat?.act?.type === 'slap' ? into - 0.95 : -9, jolt = slapT > 0 && slapT < 0.5 ? (0.5 - slapT) * 20 : beat?.camera === 'crash' && into > 0.45 && into < 0.8 ? (0.8 - into) * 16 : 0;
    const room = acts.length > 1 && b.wb ? 0.3 : 1, zoom = beat?.camera === 'crash' ? 1 + 0.2 * room * smooth(clamp((into - 0.45) / 0.22)) + into * 0.006 : cam === 'pull' ? 1 + 0.12 * room * (1 - run) : cam === 'pan' ? 1 + 0.06 * room : beat?.camera === 'push' ? 1 + 0.13 * room * smooth(clamp(into / Math.max(1, beat.seconds))) : 1;
    const rests = !going && beat?.act?.type !== 'vanish' && !this.flavor.ripple; if (b.wb) { acts.forEach((A, k) => this.flesh(b, A, k, rests)); b.asleep = rests ? acts : null; } const heads = acts.map((A) => { const P = A.pose, w = A.whole; if (!P || !w) return null; const cy = Math.cos(P.yaw), sy = Math.sin(P.yaw), R = w.body.headR, y3 = (a: number, c: number) => [a * cy + c * sy, c * cy - a * sy], [r0, r6] = y3(R[0], R[6]), [r1, r7] = y3(R[1], R[7]), [r2, r8] = y3(R[2], R[8]), [hx, hz] = y3(w.body.headAt[0], w.body.headAt[2]); return { r: [r0, r1, r2, R[3], R[4], R[5], r6, r7, r8], x: w.x0 + (P.x + hx) * w.scale, y: w.y0 - w.body.headAt[1] * w.scale, z: hz * w.scale, k: w.sc * w.scale, up: w.up * w.scale, mx: A.f.mid[0] - W / 2, my: A.f.mid[1] - H / 2 }; });
    const fl = this.flavor, grey = this.cast?.look === 'noir', [lr, lg, lb] = grey ? [1, 1, 1].map(() => (fl.light[0] + fl.light[1] + fl.light[2]) / 3) : fl.light, fail = fl.flicker ? 1 - fl.flicker * clamp(Math.sin(t * 2.1) + Math.sin(t * 5.3) * 0.7 + Math.sin(t * 17) * 0.5 - 0.9) : 1, spinHue = fl.hue ? t * fl.hue : 0, hc = Math.cos(spinHue), hs = Math.sin(spinHue), gone = beat?.act?.type === 'vanish' ? clamp((into - 0.9) / 1.3) : 0, lit = [lr * fail, lg * fail, lb * fail];
    const lone = b.wb && acts.length === 1 && heads[0] && beat?.act?.type !== 'enter' && beat?.act?.type !== 'leave' ? -clamp(heads[0].x + heads[0].z * Math.sin(yaw), -W, W) * 0.75 * zoom : 0, camX = lone + Math.sin(t * 71) * jolt + (cam === 'pan' ? (0.5 - run) * W * 0.06 * room * (beat?.act?.by ? -1 : 1) : 0), camY = Math.cos(t * 57) * jolt * 0.7, eyeLine = zoom > 1 && b.wholes[0] ? (b.wholes[0].y0 - 1.55 * b.wholes[0].scale) * (1 - zoom) : zoom > 1 && b.frames[0] ? (b.frames[0].mid[1] - H / 2) * (1 - zoom) : 0;
    const arms = b.wb || (going && k < 0.7) ? [] : [beat?.act?.type === 'slap' && acts.length > 1 ? this.arm(beat.act.by, b.frames, into) : null, ...acts.map((A, k) => this.reach(A, k, acts.length))].filter((x) => !!x);
    const skyM = MOTION[b.sky], grM = MOTION[b.ground], flash = b.sky === '100' && Math.sin(t * 1.7) + Math.sin(t * 4.3) > 1.72 ? 1.5 : 1;
    const xs = b.x, ys = b.y, zs = b.z, cs = b.c, cc = a.c, own = this.own; own.fill(0);
    const surf = !!b.wb && rests, rest = !going && !fl.ripple && b.big, half = b.cell / 2; let used = 0;
    if (surf) acts.forEach((A, n) => { const w = b.wholes[n]; if (w) this.surface(w, A, (x, y, z, out, o) => { const X = x * ca + z * sa, Z0 = -x * sa + z * ca, Y = y * cb - Z0 * sb, Z = y * sb + Z0 * cb, per = (900 / (900 - Z)) * push * zoom; out[o] = W / 2 + X * per + camX - 0.5; out[o + 1] = H / 2 + Y * per + camY + eyeLine - 0.5; out[o + 2] = Z; }, lit); });
    const T1 = performance.now();
    for (let i = 0; i < N; i++) {
      const bg = i < B; if (surf && b.wb && b.wb[i] === 2) continue; if (rest && bg && !rest[i] && !(b.sky && i % 97 === 7)) continue; used++; let e = 1, ch = 0;
      if (going) { e = k * 1.55 - this.delay[i]; e = e <= 0 ? 0 : e >= 1 ? 1 : e * e * (3 - 2 * e); ch = 4 * e * (1 - e); }
      const many = rest && bg && !(b.sky && i % 97 === 7) ? rest[i] : 1; let x = xs[i] + (many - 1) * half * 1.17 * 1.1, y = ys[i] + (many - 1) * half * 1.17 * 1.1, z = zs[i], r = cs[i * 3], g = cs[i * 3 + 1], bl = cs[i * 3 + 2], gain = 1, air = false;
      if (bg) {
        if (b.sky && i % 97 === 7) { // loose points: rain, embers, leaves, motes
          const s = this.seed[i], u = this.wC[i] * 0.5 + 0.5; air = true; z = -W * 0.1 + s * W * 0.34;
          const fall = b.sky === '010' ? 1.5 : b.sky === '101' || b.sky === '111' ? -0.05 : b.sky === '011' ? 0.04 : 0.025, slide = b.sky === '011' ? 0.32 : b.sky === '010' ? -0.12 : 0.012;
          let py = (u + t * fall * (0.6 + s * 0.6)) % 1; if (py < 0) py += 1; let pxx = (s * 7.3 % 1 + t * slide * (0.5 + s) + Math.sin(t * 0.8 + i) * 0.012) % 1; if (pxx < 0) pxx += 1;
          x = (pxx - 0.5) * W * 1.15; y = (py - 0.5) * H * 1.1;
          if (b.sky === '101') { r = 255; g = 150 + s * 70; bl = 60; } else if (b.sky === '011') { r = 206; g = 214; bl = 128; } else if (b.sky === '010') { r = 176; g = 206; bl = 220; } else { r = 250; g = 240; bl = 214; }
        } else if (y < H * (HORIZON - 0.5)) { if (skyM === 'sway') x += Math.sin(t * 0.7 + y * 0.03) * 3; gain = flash; } else {
          const low = (y + H * 0.5) / H - HORIZON;
          if (grM === 'wave') { x += Math.sin(y * 0.22 + t * 1.9) * 7 * low; y += Math.sin(x * 0.05 + t * 1.3) * 5 * low; } else if (grM === 'sway') x += Math.sin(t * 1.1 + y * 0.012 + x * 0.01) * 5 * low + Math.sin(t * 0.6) * 1.5; else if (grM === 'flicker') { if (r > 200) gain = 0.9 + 0.16 * Math.sin(t * 6 + this.seed[i] * 40); }
          if (flash > 1) gain *= 1.2;
        }
      } else if (b.wb && b.wb[i] === 2) { x = b.lx[i]; y = b.ly[i]; z = b.lz[i]; if (z < -900) { if (!going) continue; z = 0; } r = b.lc[i * 3]; g = b.lc[i * 3 + 1]; bl = b.lc[i * 3 + 2]; } else if (b.spin) { const x0 = x; x = x0 * cB + z * sB; z = -x0 * sB + z * cB; gain = 1 + z / W * 0.9; } else if (acts.length) {
        const A = acts[b.who[i]] ?? acts[0], f = A.f, hw = b.head[i] / 255, fa = b.fa[i], fb = b.fb[i], L = A.look, T3 = heads[b.who[i]] ?? heads[0]; if (!T3) y += Math.sin(t * A.breath + b.who[i] * 2) * 1.3 * (1 - (y / H + 0.5) * 0.8);
        if (fa < 9) { // the feeling moves the points of the face
          const aa = Math.abs(fa), brow = Math.exp(-(((fb + 0.38) / 0.17) ** 2)) * clamp((1.95 - aa) / 0.3), inn = clamp(1.25 - aa), ey = Math.exp(-(((aa - 1) / 0.55) ** 2) - (fb / 0.24) ** 2), mo = Math.exp(-(((fb - 1) / 0.24) ** 2) - (aa / 0.95) ** 4);
          let d = -(L.brow + L.inner * inn - L.inner * 0.35 * (1 - inn)) * brow + fb * (L.eye - 1) * ey - L.smile * clamp(aa / 0.6) * mo + (1 - fb) * Math.min(0.62, (A.photo ? Math.max(0.22, Math.min(0.5, L.press)) : Math.min(0, L.press) * 0.5) * (1 - talk * A.says * 0.8) + this.mouth.shut * A.says * 0.4) * mo;
          const s0 = this.seed[i]; if (L.tears > 0.15 && s0 < 0.05 && aa > 0.72 && aa < 1.12 && fb > 0.1) { const run = (s0 * 41 + t * 0.42) % 1; d = 0.16 + run * 1.15 - fb; r = 214; g = 236; bl = 255; z += 5; x += f.u[0] * (Math.sign(fa) * (0.86 + (s0 * 97 % 1) * 0.12) - fa); }
          x += f.v[0] * d; y += f.v[1] * d;
        }
        const p = b.mp[i];
        if (b.jaw[i] === 7) { // the inside of the mouth: dark, a tongue, and teeth if the drawing has none
          if (A.drop < 1.2) continue; const M = b.mouths[b.who[i]] ?? b.mouths[0], q = b.mq[i], o = Math.sqrt(1 - p * p), up = A.drop * 0.2, tall = (up + A.drop) * o, w = 1 + A.wide * 0.3, down = -up * o + q * tall, above = q * tall, below = tall - above;
          x += M.n[0] * down + M.m[0] * p * (w - 1); y += M.n[1] * down + M.m[1] * p * (w - 1);
          if (!M.teeth && above < Math.min(M.half * 0.24, A.drop * 0.42) && Math.abs(p) < 0.74) { const s = 0.98 - Math.abs(p) * 0.3; r = 246 * s; g = 238 * s; bl = 226 * s; }
          else if (below < M.half * 0.3 * (1 - p * p * 1.7)) { const s = 0.72 + 0.4 * clamp(1 - below / (M.half * 0.3)); r = 205 * s; g = 84 * s; bl = 92 * s; } else { const s = 0.55 + q * 0.5; r = 74 * s; g = 18 * s; bl = 28 * s; }
        } else if (p < 9 && A.says && (A.drop > 0.3 || A.wide)) { // the lips part, the chin gives way, the corners pull in or out
          const M = b.mouths[b.who[i]] ?? b.mouths[0], q = b.mq[i], h = q / M.tall, ap = Math.abs(p), o = ap < 1 ? Math.sqrt(1 - p * p) : 0;
          const d = q >= 0 ? A.drop * o * clamp(1.12 - h / 0.72) : -A.drop * 0.2 * o * clamp(1 + h / 0.3), side = A.wide * 0.3 * p * Math.exp(-((h / 0.3) ** 2)) * clamp((1.9 - ap) / 0.8);
          x += M.n[0] * Math.min(d, A.drop) + M.m[0] * side; y += M.n[1] * Math.min(d, A.drop) + M.m[1] * side;
        }
        if (T3 && T3.r[8] < -0.12 && z >= 0) continue; // they have turned round: their face is on the other side
        if (T3) { // the head rides on the neck: tilt, turn and nod come from the skeleton
          if (A.blink && b.lid[i]) { const m = b.lid[i] === 1 ? 0.24 : 0.9; r = f.lid[0] * m; g = f.lid[1] * m; bl = f.lid[2] * m; }
          const big = fl.head ? 1 + fl.head : 1, X = (x - T3.mx) * T3.k * big, Y = T3.up * big - (y - T3.my) * T3.k * big, Z = z * T3.k * (z < 0 ? 1.35 : 1.05) + 6, R = T3.r; x = T3.x + R[0] * X + R[1] * Y + R[2] * Z; y = T3.y - (R[3] * X + R[4] * Y + R[5] * Z); z = T3.z + R[6] * X + R[7] * Y + R[8] * Z; b.lx[i] = x; b.ly[i] = y; b.lz[i] = z; b.lc[i * 3] = r; b.lc[i * 3 + 1] = g; b.lc[i * 3 + 2] = bl;
        } else {
        if (fl.head && hw > 0) { x += (x - A.nx) * fl.head * hw; y += (y - A.ny) * fl.head * hw; }
        if (fl.bounce && A.says) y -= Math.abs(Math.sin(t * 7.5)) * fl.bounce * (0.35 + talk) * (hw > 0 ? 1 : 0.4);
        if (hw > 0) { const dx = x - A.nx, dy = y - A.ny; x += (dx * A.ct - dy * A.st - dx) * hw; y += (dx * A.st + dy * A.ct - dy) * hw + (A.nod * 14 + A.dip * clamp((A.ny - y) / (A.V * 2.4) + 0.35)) * hw; const hx = x - A.nx; x += (hx * A.hc + z * A.hs - hx) * hw; }
        if (A.lift && hw < 1) { const sx = Math.abs(x - A.nx) / A.V, sy = (y - A.ny) / A.V; y -= A.lift * (1 - hw) * clamp((sx - 0.5) / 1.1) * clamp(sy / 1.2 + 0.7) * clamp((5.2 - sy) / 3); } // the shoulders go up
        if (A.near !== 1) { x = A.nx + (x - A.nx) * A.near; y = A.ny + (y - A.ny) * A.near; }
        if (A.blink && b.lid[i]) { const m = b.lid[i] === 1 ? 0.24 : 0.9; r = f.lid[0] * m; g = f.lid[1] * m; bl = f.lid[2] * m; }
        const bx = x - A.nx; x = A.nx + bx * A.bc + z * A.bs; z = z * A.bc - bx * A.bs * 0.5; x += A.dx + (H * 0.5 - y) * A.lean; y += A.dy;
        }
        for (const arm of arms) if (i >= arm.from && i < arm.to && i % ARM === 0) { const q = arm.at(i, this.seed[i]); x += (q[0] - x) * arm.on; y += (q[1] - y) * arm.on; z += (q[2] - z) * arm.on; r += (q[3] - r) * arm.on; g += (q[4] - g) * arm.on; bl += (q[5] - bl) * arm.on; }
      }
      if (fl.ripple) { const w = fl.ripple * (bg ? 1 : 0.55); x += Math.sin(y * 0.045 + t * 3.1) * w; y += Math.sin(x * 0.04 + t * 2.3) * w * 0.5; }
      if (gone && !bg && acts.length && (acts.length < 2 || b.who[i] === beat?.act?.by)) { const s = this.seed[i], q = clamp(gone * 1.6 - s * 0.6); if (q >= 1) continue; y -= q * q * H * (0.2 + s * 0.4); x += Math.sin(s * 40 + t * 2) * q * W * 0.16; r *= 1 - q * 0.75; g *= 1 - q * 0.7; bl *= 1 - q * 0.6; }
      if (going) {
        let ax = a.x[i], az = a.z[i]; const ay = a.y[i];
        if (!bg && a.spin) { const x0 = ax; ax = x0 * cA + az * sA; az = -x0 * sA + az * cA; }
        x = ax + (x - ax) * e; y = ay + (y - ay) * e; z = az + (z - az) * e;
        const cE = clamp((e - 0.25) / 0.5); r = cc[i * 3] + (r - cc[i * 3]) * cE; g = cc[i * 3 + 1] + (g - cc[i * 3 + 1]) * cE; bl = cc[i * 3 + 2] + (bl - cc[i * 3 + 2]) * cE;
        if (ch > 0.002) { // in flight: through the 5D rotation of the current hexagram
          const nx = x / S, ny = y / S, w5 = (this.wS[i] * cW + this.wC[i] * sW) * wA, q5 = (this.qC[i] * cQ - this.qS[i] * sQ) * qA;
          const x1 = nx * crw - w5 * srw, w1 = nx * srw + w5 * crw, y1 = ny * crq - q5 * srq, q1 = ny * srq + q5 * crq, sp = w1 * 0.44 + q1 * 0.4, p = 2.9 / (2.9 + (sp < -1.7 ? -1.7 : sp)), m = ch * (bg ? 0.2 : 0.36) * (cut ? 0.25 : 1);
          x += (x1 * p * S - x) * m; y += (y1 * p * S - y) * m; z = (z + (w1 + q1) * S * 0.35 * m) * (1 + (0.32 * v.Being - 0.16) * m); gain *= 1 + ch * 0.18;
        }
      }
      const X = x * ca + z * sa, Z0 = -x * sa + z * ca, Y = y * cb - Z0 * sb, Z = y * sb + Z0 * cb, per = (900 / (900 - Z)) * push * (bg ? 1 + (zoom - 1) * 0.55 : zoom);
      const sx = W / 2 + X * per + (bg ? camX - lone * 0.8 : camX), sy = H / 2 + Y * per + camY + (bg ? eyeLine * 0.4 : eyeLine);
      let q = air ? (this.seed[i] > 0.86 ? 2 : 1) : bg ? b.size[0] + (many - 1) * Math.ceil(b.cell * 1.42) : i < B + F || (b.wb && b.wb[i] === 1) ? b.size[1] : b.size[2]; if (!air && (zoom > 1.04 || (!bg && acts.length > 1 && beat?.act?.type === 'slap'))) q++; if (arms.length && !bg && i % ARM === 0) for (const m of arms) if (i >= m.from && i < m.to) q += 2; if (b.wb && b.wb[i] === 1 && zs[i] < 0) q++; if (going && !air) q = Math.max(q, Math.round((bg ? a.size[0] : i < B + F ? a.size[1] : a.size[2]) * (1 - e) + q * e), bg ? 4 : 3);
      const x0 = Math.round(sx - q / 2), y0 = Math.round(sy - q / 2); if (x0 + q <= 0 || y0 + q <= 0 || x0 >= W || y0 >= H) continue; const xa = x0 < 0 ? 0 : x0, xb = x0 + q > W ? W : x0 + q;
      if (spinHue && bg) { const m = (r + g + bl) / 3, a1 = r - m, a2 = (g - bl) * 0.577, n1 = a1 * hc - a2 * hs, n2 = (a1 * hs + a2 * hc) * 0.866; r = m + n1; g = m - n1 / 2 + n2; bl = m - n1 / 2 - n2; }
      r *= gain * lit[0]; g *= gain * lit[1]; bl *= gain * lit[2]; const qy = air && b.sky === '010' ? q + 7 : q;
      for (let yy = y0 < 0 ? 0 : y0; yy < y0 + qy && yy < H; yy++) { let o = yy * W + xa; for (let xx = xa; xx < xb; xx++, o++) if (Z > zb[o] - 4) { zb[o] = Z; own[o] = bg ? 0 : 1; const p = o * 4; px[p] = r; px[p + 1] = g; px[p + 2] = bl; } }
    }
    this.busy = used; const T2 = performance.now();
    // a stretched face leaves hairlines: close them with the points on either side
    if (acts.length && !going) for (let y = 1; y < H - 2; y++) for (let x = 1, o = y * W + 1; x < W - 2; x++, o++) {
      if (own[o]) continue; const v = own[o - W] && (own[o + W] ? o + W : own[o + 2 * W] ? o + 2 * W : 0), h = own[o - 1] && (own[o + 1] ? o + 1 : own[o + 2] ? o + 2 : 0), j = v || h; if (!j) continue;
      const p = o * 4, u = (v ? o - W : o - 1) * 4, w = j * 4; px[p] = (px[u] + px[w]) >> 1; px[p + 1] = (px[u + 1] + px[w + 1]) >> 1; px[p + 2] = (px[u + 2] + px[w + 2]) >> 1; zb[o] = 0; own[o] = 1;
    }
    // a gap takes the colour of its nearest neighbour; in flight, old light fades out instead
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = y * W + x; if (zb[o] > -1e8) continue; const p = o * 4; if (going) { px[p] *= 0.86; px[p + 1] *= 0.86; px[p + 2] *= 0.88; } else { const s = x && zb[o - 1] > -1e8 ? p - 4 : y && zb[o - W] > -1e8 ? p - W * 4 : y < H - 1 ? p + W * 4 : p; px[p] = px[s]; px[p + 1] = px[s + 1]; px[p + 2] = px[s + 2]; zb[o] = x || y ? 0 : -1e9; } }
    ctxOf(this.bufCanvas).putImageData(this.buf, 0, 0);
    const c = this.ctx, cw = this.canvas.width, chh = this.canvas.height; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(this.bufCanvas, 0, 0, cw, chh);
    const T3x = performance.now(); this.letters(k); this.captions(beat); this.canvas.dataset.parts = [T1 - T0, T2 - T1, T3x - T2, performance.now() - T3x].map((v) => v.toFixed(1)).join('/');
  }
  /** The word swarm shows while the picture is between forms. */
  private letters(k: number): void {
    const c = this.ctx, s = this.canvas.width / 360, alpha = this.drama?.beats[this.index]?.cut ? 0 : k < 1 ? Math.sin(Math.PI * clamp(k)) : this.b?.spin ? 0.34 : 0; if (alpha < 0.02) return;
    const tint: Record<string, string> = { Movement: '#ffe3a3', Evolution: '#ffd0c2', Being: '#c8f0df', Design: '#cfd8ff' }; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `600 ${11 * s}px "JetBrains Mono", monospace`;
    for (const p of this.trial.particles) { c.globalAlpha = alpha * clamp(p.alpha * (0.5 + p.coherence)); c.fillStyle = tint[p.dimension] ?? '#fff'; c.fillText(p.token[p.charIndex % p.token.length] ?? '', p.x * s, p.y * s); }
    c.globalAlpha = 1;
  }
  private captions(b?: Beat): void {
    if (!b) return; const c = this.ctx, w = this.canvas.width, h = this.canvas.height, into = this.time - this.startOf(this.index), show = clamp((into - (b.cut ? 0.15 : 0.5)) / (b.cut ? 0.25 : 0.6)) * clamp((b.seconds - into) / 0.35 + (this.playing ? 0 : 1)); if (!b.text || show <= 0) return;
    const title = b.speaker === 'title', size = title ? 50 : 38; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.globalAlpha = show; const lines: Array<{ t: string; f: string; lh: number }> = [];
    const clip = this.clip(b), said = b.speaker === 'title' || this.whole ? null : splitIntoChunks(b.text, clip ? clip.seconds : Math.max(1, b.seconds - (b.cut ? 0.5 : 1.1))), now = clip ? clip.said[clamp(Math.floor((into - speechAt(b)) * 50), 0, clip.said.length - 1)] * clip.seconds : into - (b.cut ? 0.15 : 0.6), piece = said && (said.filter((q) => q.startSec <= now).pop() ?? said[0]);
    (piece?.text ?? b.text).split('\n').forEach((row, i) => { const f = title ? (i ? '500 32px "DM Sans", sans-serif' : `700 ${size}px "Plus Jakarta Sans", sans-serif`) : b.speaker === 'narrator' ? `italic 500 ${size}px "DM Sans", sans-serif` : `600 ${size}px "DM Sans", sans-serif`; c.font = f; let cur = ''; for (const word of row.split(' ')) { const n = cur ? `${cur} ${word}` : word; if (c.measureText(n).width > w * 0.84 && cur) { lines.push({ t: cur, f, lh: (title && i ? 32 : size) * 1.28 }); cur = word; } else cur = n; } lines.push({ t: cur, f, lh: (title && i ? 32 : size) * 1.28 }); });
    const tall = lines.reduce((s, l) => s + l.lh, 0); let y = h * (title ? 0.8 : 0.87) - tall / 2;
    const g = c.createLinearGradient(0, y - 130, 0, h); g.addColorStop(0, 'rgba(6,8,16,0)'); g.addColorStop(0.45, 'rgba(6,8,16,.62)'); g.addColorStop(1, 'rgba(6,8,16,.8)'); c.fillStyle = g; c.fillRect(0, y - 130, w, h);
    c.shadowColor = 'rgba(0,0,0,.7)'; c.shadowBlur = 10;
    if (!title) { c.font = '600 25px "DM Sans", sans-serif'; c.fillStyle = b.speaker === 'you' ? '#ffd27a' : b.speaker === 'partner' ? '#a9d8ff' : '#d8dbe6'; c.fillText(b.speaker === 'you' ? this.player(b, 0).label : b.speaker === 'partner' ? this.player(b, 1).label : 'Narrator', w / 2, y - 14); }
    c.fillStyle = '#fff'; for (const l of lines) { c.font = l.f; y += l.lh; c.fillText(l.t, w / 2, y); } c.shadowBlur = 0; c.globalAlpha = 1;
  }
  private track: ({ clip: Clip; words: number } & MouthTrack) | null = null;
  private beatOf = 0; // which word the voice is on: the body moves at the speed of the talking, not of the clock
  private energy = 0; // how much of their body goes into the words
  private mouth = { open: 0, wide: 0.3, shut: 0 };
  private line: { beat: string; t: MouthTimeline; rate: number; from: number; at: number } | null = null;
  /** Mouth shapes for the line being spoken, from the avatar engine's timeline. */
  private speech(): number {
    const b = this.drama?.beats[this.index]; let want = { open: 0, wide: 0.3, shut: 0 };
    if (b && this.playing && b.text && (b.speaker === 'you' || b.speaker === 'partner')) {
      const clip = this.clip(b), start = this.startOf(this.index) + (clip ? speechAt(b) : b.cut ? 0.5 : 1.1);
      if (this.line?.beat !== b.id) { const t = mouthTimeline(b.text); this.line = { beat: b.id, t, rate: Math.max(1, t.total / Math.max(1, b.seconds - (b.cut ? 0.9 : 1.5))), from: start, at: 0 }; }
      const L = this.line;
      if (clip) {
        if (this.track?.clip !== clip) this.track = { clip, words: L.t.words.length, ...mouthTrack(L.t, clip.loud, clip.said) };
        const T = this.track, x = (this.time - start) * 50, i = Math.floor(x); if (i >= 0 && i < T.open.length - 1) { const f = x - i, q = (a: Float32Array) => a[i] + (a[i + 1] - a[i]) * f, m = this.mouth; m.open = q(T.open); m.wide = q(T.wide); m.shut = q(T.shut); this.beatOf = clip.said[i] * T.words; this.energy += ((m.open > 0.08 ? 1 : 0) - this.energy) * 0.07; return m.open; }
      }
      else { const now = L.at + (this.time - L.from) * L.rate; if (now >= 0 && now < L.t.total) want = mouthAt(L.t, now); }
    } else if (this.line) this.line = null;
    const k = 1 - ANIMATION.mouth_animation_smoothing, m = this.mouth; m.open += (want.open - m.open) * k; m.wide += (want.wide - m.wide) * k; m.shut += (want.shut - m.shut) * k;
    const talk = Math.min(1, m.open * 1.7); this.energy += ((talk > 0.08 ? 1 : 0) - this.energy) * 0.07; return talk;
  }

  // ---------- voice and sound ----------
  private clips = new Map<string, Clip | 'coming'>();
  private saying: { beat: string; at: number; from: number; node: AudioBufferSourceNode } | null = null;
  /** Said before the voice is ready: the stage waits at that line instead of playing it silent. */
  expect(ids: string[], preserve = false): void { if (!preserve) { this.quiet(); this.clips.clear(); } for (const id of ids) if (!this.clips.has(id)) this.clips.set(id, 'coming'); }
  hasClip(id: string): boolean { const c = this.clips.get(id); return !!c && c !== 'coming'; }
  /** Hand the stage the voice for a line, or null when there is none and the device should read it. */
  give(id: string, clip: Clip | null): void {
    const d = this.drama, i = d?.beats.findIndex((b) => b.id === id) ?? -1; if (!d || i < 0) return; if (!clip) { this.clips.delete(id); if (i === this.index && this.playing) this.speak(d.beats[i]); return; }
    const b = d.beats[i], long = Math.max(b.act ? 3.6 : 1.8, speechAt(b) + clip.seconds + 0.55); if (i < this.index) this.time += long - b.seconds; b.seconds = long; this.clips.set(id, clip);
  }
  private clip(b?: Beat): Clip | null { const c = b && this.voiceOn ? this.clips.get(b.id) : null; return c && c !== 'coming' ? c : null; }
  /** Starts the line at its moment, and picks it up in the middle after a pause. */
  private voice(b: Beat, into: number): void {
    const c = this.clip(b), a = this.audio, from = speechAt(b); if (!c || !a || this.saying?.beat === b.id || into < from || into > from + c.seconds - 0.05) return;
    const node = a.ac.createBufferSource(); node.buffer = c.audio; node.connect(a.voice); node.start(0, into - from); this.saying = { beat: b.id, at: a.ac.currentTime, from: into, node };
  }
  private quiet(): void { try { this.saying?.node.stop(); } catch { /* already over */ } this.saying = null; }
  private speak(b: Beat): void {
    this.hush(); if (this.clips.has(b.id) || !this.voiceOn || !b.text || b.speaker === 'title' || !('speechSynthesis' in window)) return; const id = ++this.said;
    setTimeout(() => { if (id !== this.said || !this.playing) return; const u = new SpeechSynthesisUtterance(b.text); u.pitch = Math.min(2, (b.speaker === 'you' ? 1 : b.speaker === 'partner' ? 1.25 : 0.72) * this.flavor.pitch); u.rate = (b.speaker === 'narrator' ? 0.94 : 1) * this.flavor.rate; u.onboundary = (e) => { const L = this.line; if (!L || L.beat !== b.id || id !== this.said || (e.name && e.name !== 'word')) return; const w = L.t.words.filter((q) => q.at <= e.charIndex).pop(); if (w) { L.at = w.time; L.from = this.time; } }; speechSynthesis.speak(u); }, b.cut ? 350 : 1000);
  }
  private hush(): void { this.said++; this.quiet(); try { speechSynthesis.cancel(); } catch { /* no voices here */ } }
  private sound(): void {
    if (!this.audio) { try { const ac = new AudioContext(), out = ac.createGain(), tap = ac.createMediaStreamDestination(); out.gain.value = 0; out.connect(ac.destination); out.connect(tap); const voice = ac.createGain(); voice.connect(ac.destination); voice.connect(tap);
      const hum: GainNode[] = [], drone = (['sine', 'triangle', 'sine'] as OscillatorType[]).map((type, i) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = 110 * (i + 1); g.gain.value = [0.25, 0.12, 0.08][i]; hum.push(g); o.connect(g).connect(out); o.start(); return o; }); this.audio = { ac, out, drone, hum, tap, score: new Score(ac, [ac.destination, tap]), voice }; } catch { return; } }
    void this.audio.ac.resume();
  }
  private tone(coherence: number): void {
    const a = this.audio; if (!a) return; const t = a.ac.currentTime, base = 76 + coherence * 50 + this.five.vector.Space * 29 + (this.five.code % 12) * 3 + this.five.vector.Evolution * 26;
    a.drone.forEach((o, i) => o.frequency.setTargetAtTime(base * [1, 1.5, 2.03][i], t, 0.4)); a.out.gain.setTargetAtTime(this.playing && this.soundOn ? 0.16 : 0, t, 0.25);
    const beat = this.drama?.beats[this.index], spoken = this.voiceOn && !!beat?.text && beat.speaker !== 'title';
    a.drone.forEach((_, i) => a.hum[i].gain.setTargetAtTime([0.25, 0.12, 0.08][i] * 0.35, t, 0.4));
    a.score.to(this.playing && this.soundOn && beat ? cueFor(beat, this.drama?.flavor) : null, this.taping && !this.clip(beat) ? 0.5 : spoken ? 0.13 : 0.3); // the device's own reader is not in a saved video, so the music fills in
  }
  /** Each hexagram is a phrase: six notes from the bottom line up, solid lines ring a fifth higher. */
  private chime(gate: number): void {
    const a = this.audio; if (!a || !this.soundOn) return; const root = 196 * 2 ** ((gate % 12) / 12), scale = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2];
    [...gateOf(gate).bits].forEach((bit, i) => { const t = a.ac.currentTime + 0.12 + i * 0.17, o = a.ac.createOscillator(), g = a.ac.createGain(); o.type = 'sine'; o.frequency.value = root * scale[i] * (bit === '1' ? 1.5 : 1); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + 1.5); o.connect(g).connect(a.out); o.start(t); o.stop(t + 1.6); });
  }
  /** The gasp chord. */
  private sting(after: number): void {
    const a = this.audio; if (!a || !this.soundOn) return; const t = a.ac.currentTime + after;
    if (this.flavor.bounce) { const o = a.ac.createOscillator(), g = a.ac.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(170, t); for (let i = 1; i < 9; i++) o.frequency.linearRampToValueAtTime(i % 2 ? 620 - i * 42 : 210 + i * 12, t + i * 0.075); g.gain.setValueAtTime(1.6, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.8); o.connect(g).connect(a.out); o.start(t); o.stop(t + 0.85); return; } // a spring
    [55, 110, 130.8, 155.6, 233.1].forEach((hz, i) => { const o = a.ac.createOscillator(), g = a.ac.createGain(), f = a.ac.createBiquadFilter(); o.type = i < 2 ? 'sawtooth' : 'triangle'; o.frequency.setValueAtTime(hz * 1.03, t); o.frequency.exponentialRampToValueAtTime(hz, t + 0.09); f.type = 'lowpass'; f.frequency.setValueAtTime(1900, t); f.frequency.exponentialRampToValueAtTime(260, t + 1.4); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.75, t + 0.015); g.gain.exponentialRampToValueAtTime(0.001, t + 1.9); o.connect(f).connect(g).connect(a.out); o.start(t); o.stop(t + 2); });
  }
  /** Plays from the top and returns the finished video. */
  record(): { done: Promise<Blob>; cancel(): void } {
    this.sound(); // the film is a smaller copy of the stage: the points are drawn at 432 across, so nothing is lost and it stays easy to send
    const film = makeCanvas(540, 960), g = film.getContext('2d', { alpha: false }) as CanvasRenderingContext2D, copy = () => { g.drawImage(this.canvas, 0, 0, 540, 960); if (this.taping) requestAnimationFrame(copy); }; g.imageSmoothingQuality = 'medium';
    const stream = film.captureStream(24); this.audio?.tap.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
    const type = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm', 'video/mp4'].find((m) => MediaRecorder.isTypeSupported(m)); const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 1.1e6, audioBitsPerSecond: 64e3 }), parts: Blob[] = []; const end = this.events.onEnd; let dropped = false;
    const done = new Promise<Blob>((ok, no) => { rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); }; rec.onstop = () => { this.taping = false; this.events.onEnd = end; if (dropped) no(new Error('Recording stopped.')); else ok(new Blob(parts, { type: (type ?? 'video/webm').split(';')[0] })); }; rec.onerror = () => no(new Error('This browser stopped the recording.')); });
    this.events.onEnd = () => { end?.(); setTimeout(() => rec.state !== 'inactive' && rec.stop(), 500); }; this.taping = true; copy(); rec.start(1000); this.restart();
    return { done, cancel: () => { dropped = true; if (rec.state !== 'inactive') rec.stop(); this.pause(); } };
  }
  /** A still of one beat, fully formed, without disturbing what is playing. */
  still(i: number): string {
    const keep = { a: this.a, b: this.b, at: this.morphAt, index: this.index, time: this.time, playing: this.playing }, b = (this.drama as Drama).beats[i];
    this.playing = false; this.whole = true; this.a = this.b = this.build(b, false); this.morphAt = this.clock - 9; this.index = i; this.time = this.startOf(i) + b.seconds * 0.6; this.draw(); this.whole = false; const out = this.snapshot();
    this.a = keep.a; this.b = keep.b; this.morphAt = keep.at; this.index = keep.index; this.time = keep.time; this.playing = keep.playing; return out;
  }
  snapshot(w = 270): string { const c = makeCanvas(w, (w * 16) / 9); ctxOf(c).drawImage(this.canvas, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.72); }
}

