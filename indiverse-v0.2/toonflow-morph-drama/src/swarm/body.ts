// A whole body for everyone. The skeleton, skin and body shapes are curvy-character.glb's own (74 of its joints, every
// finger included). Hands and feet are told where to go, and shoulders, elbows, hips and knees follow.
import raw from './body.json';
import makehuman from './makehuman-skin.json';

type V3 = [number, number, number];
type M3 = Float64Array<ArrayBuffer>; // rows
const D = raw as unknown as { joints: Array<{ n: string; p: number; at: V3 }>; v: number[]; f: number[]; j: number[]; w: number[]; k: number[]; shapes: number[][] };
const J = D.joints, NJ = J.length, id = (n: string) => J.findIndex((q) => q.n === n);
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a: V3) => Math.hypot(...a) || 1e-9, unit = (a: V3): V3 => mul(a, 1 / len(a)), cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const app = (m: M3, v: V3): V3 => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
const times = (a: M3, b: M3): M3 => { const r = new Float64Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]; return r; };
export const turn = (axis: V3, t: number): M3 => { const [x, y, z] = unit(axis), c = Math.cos(t), s = Math.sin(t), k = 1 - c; return Float64Array.of(c + x * x * k, x * y * k - z * s, x * z * k + y * s, y * x * k + z * s, c + y * y * k, y * z * k - x * s, z * x * k - y * s, z * y * k + x * s, c + z * z * k); };
const between = (a: V3, b: V3): M3 => { const u = unit(a), v = unit(b), x = cross(u, v), d = Math.max(-1, Math.min(1, dot(u, v))); return len(x) < 1e-6 ? turn([0, 0, 1], d > 0 ? 0 : Math.PI) : turn(x, Math.acos(d)); };
const ID = Float64Array.of(1, 0, 0, 0, 1, 0, 0, 0, 1);

/** How someone is built: slim to full, and straight to curvy. */
export interface Build { full: number; curvy: number }
/** What the body is doing, in metres: x to its left hand, y up, z ahead. */
export interface Pose {
  root: V3; /** Whole body facing. */ yaw: number; lean: V3; /** Forward, turn, side. */ head: V3; shoulders: number;
  hands: [Hand, Hand]; feet: [V3, V3];
}
/** `curl` 0 is an open hand and 1 a fist. `palm` is the way the palm faces, `dir` the way the fingers go. */
export interface Hand { at: V3; elbow: V3; curl: number; index?: number; dir?: V3; palm?: V3 }

const S = (side: 'l' | 'r') => ({ clav: id(`${side}_clavicle`), up: id(`${side}_uparm`), low: id(`${side}_lowarm`), wrist: id(`${side}_wrist`), mid: id(`${side}_middle1`), idx: id(`${side}_index1`), pinky: id(`${side}_pinky1`), hip: id(`${side}_upleg`), knee: id(`${side}_lowleg`), foot: id(`${side}_foot`), fingers: J.map((q, i) => [q.n, i] as const).filter(([n]) => new RegExp(`^${side}_(index|middle|ring|pinky)[123]$`).test(n)).map(([n, i]) => [n.includes('index'), i] as const), thumb: J.map((q, i) => [q.n, i] as const).filter(([n]) => new RegExp(`^${side}_thumb[123]$`).test(n)).map(([, i]) => i) });
const SIDE = [S('l'), S('r')], SPINE = ['c_spine0', 'c_spine1', 'c_spine2', 'c_spine3'].map(id), NECK = id('c_neck'), HEAD = id('c_head');
const headish = new Set(J.flatMap((q, i) => (/^(c_head|c_jaw|c_teeth|c_tongue|[lr]_eye)/.test(q.n) ? [i] : [])));

/** What covers a place on the body: 0 skin, 1 top, 2 legs, 3 shoes, 4 collar and cuffs, 5 belt. */
export const clothAt = (x: number, y: number, z: number): number => { const ax = Math.abs(x), neck = Math.hypot(x, (z - 0.02) * 0.8), arm = ax > 0.2 && y > 0.95; return arm ? (ax > 0.355 ? 0 : ax > 0.338 ? 4 : 1) : y > 1.4 && neck < 0.083 + Math.max(0, 1.43 - y) * -1.2 ? 0 : y > 1.4 && neck < 0.1 ? 4 : y > 0.955 ? 1 : y > 0.925 ? 5 : y > 0.105 ? 2 : 3; };

export class Body {
  readonly v: Float32Array; readonly n: Float32Array;
  headAt: V3 = [0, 0, 0]; headR: M3 = ID;
  private rest: Float32Array; private mesh: Pick<typeof D,'v'|'f'|'j'|'w'|'shapes'>; private R: M3[] = Array.from({ length: NJ }, () => ID); private P: V3[] = Array.from({ length: NJ }, () => [0, 0, 0] as V3);
  constructor(b: Build, variant: 'original' | 'makehuman' = 'original') { this.mesh=variant==='makehuman'?makehuman:D; const length=this.mesh.v.length;this.v=new Float32Array(length);this.n=new Float32Array(length);this.rest=new Float32Array(length);for (let i = 0; i < length; i++) this.rest[i] = this.mesh.v[i] / 1e4 + (this.mesh.shapes[0][i] * b.full + this.mesh.shapes[1][i] * b.curvy) / 1e5; }
  private at(j: number): V3 { const p = J[j].p; return p < 0 ? J[j].at : add(this.P[p], app(this.R[p], sub(J[j].at, J[p].at))); }

  /** Two bones and a target: where the middle joint has to be. */
  private bend(from: V3, to: V3, a: number, b: number, pole: V3): [V3, V3] {
    let d = sub(to, from), l = len(d); const most = (a + b) * 0.995; if (l > most) { d = mul(d, most / l); l = most; } l = Math.max(l, Math.abs(a - b) + 0.02); const u = unit(d), x = (a * a - b * b + l * l) / (2 * l), h = Math.sqrt(Math.max(0, a * a - x * x)), w = sub(pole, mul(u, dot(pole, u)));
    return [add(from, add(mul(u, x), mul(unit(w), h))), add(from, mul(u, l))];
  }
  pose(p: Pose): void {
    const extra = new Map<number, M3>(), third = (k: number) => times(turn([1, 0, 0], p.lean[0] * k), times(turn([0, 1, 0], p.lean[1] * k), turn([0, 0, 1], -p.lean[2] * k)));
    for (const s of SPINE) extra.set(s, third(0.25)); extra.set(NECK, times(turn([1, 0, 0], p.head[0] * 0.4), turn([0, 1, 0], p.head[1] * 0.4))); extra.set(HEAD, times(turn([1, 0, 0], p.head[0] * 0.6), times(turn([0, 1, 0], p.head[1] * 0.6), turn([0, 0, 1], -p.head[2]))));
    const aim = new Map<number, [number, V3]>(); // joint: which way its bone must point
    for (let j = 0; j < NJ; j++) {
      const q = J[j].p, up = q < 0 ? ID : this.R[q]; this.P[j] = q < 0 ? add(J[j].at, p.root) : this.at(j);
      SIDE.forEach((s, k) => {
        const sg = k ? -1 : 1;
        if (j === s.clav) extra.set(j, turn([0, 0, 1], sg * p.shoulders * 0.42));
        if (j === s.up) { const a = len(sub(J[s.low].at, J[s.up].at)), b = len(sub(J[s.wrist].at, J[s.low].at)), [e, w] = this.bend(this.P[j], p.hands[k].at, a, b, p.hands[k].elbow); aim.set(s.up, [s.low, sub(e, this.P[j])]); aim.set(s.low, [s.wrist, sub(w, e)]); }
        if (j === s.hip) { const a = len(sub(J[s.knee].at, J[s.hip].at)), b = len(sub(J[s.foot].at, J[s.knee].at)), [e, w] = this.bend(this.P[j], p.feet[k], a, b, [sg * 0.12, 0, 1]); aim.set(s.hip, [s.knee, sub(e, this.P[j])]); aim.set(s.knee, [s.foot, sub(w, e)]); }
      });
      const a = aim.get(j), x = extra.get(j); this.R[j] = a ? times(between(app(up, sub(J[a[0]].at, J[j].at)), a[1]), up) : x ? times(x, up) : up;
      SIDE.forEach((s, k) => {
        const h = p.hands[k];
        if (j === s.foot) this.R[j] = ID; // feet stay flat
        if (j === s.wrist && (h.dir || h.palm)) { // turn the hand so the fingers and the palm face where they should
          const f0 = unit(app(up, sub(J[s.mid].at, J[s.wrist].at))), across = app(up, sub(J[s.idx].at, J[s.pinky].at)), p0 = unit(mul(cross(f0, across), k ? -1 : 1)), m = between(f0, h.dir ?? f0), f1 = app(m, f0), p1 = app(m, p0); let R = times(m, up);
          if (h.palm) { const flat = (q: V3) => unit(sub(q, mul(f1, dot(q, f1)))), u = flat(p1), v = flat(h.palm); R = times(turn(f1, Math.atan2(dot(cross(u, v), f1), dot(u, v))), R); } this.R[j] = R;
        }
        const f = s.fingers.find(([, i]) => i === j), thumb = s.thumb.includes(j);
        if (f || thumb) { const H = this.R[s.wrist], fd = unit(app(H, sub(J[s.mid].at, J[s.wrist].at))), ac = app(H, sub(J[s.idx].at, J[s.pinky].at)), c = f ? (f[0] && h.index !== undefined ? h.index : h.curl) : h.curl * 0.45; this.R[j] = times(turn(unit(sub(ac, mul(fd, dot(ac, fd)))), (k ? 1 : -1) * c * 1.35), up); }
      });
    }
    this.headAt = this.P[HEAD]; this.headR = this.R[HEAD]; this.skin();
  }
  private skin(): void {
    const { v, n, rest } = this, m = new Float32Array(NJ * 12); for (let j = 0; j < NJ; j++) { const R = this.R[j], t = sub(this.P[j], app(R, J[j].at)); for (let i = 0; i < 3; i++) { for (let k = 0; k < 3; k++) m[j * 12 + i * 4 + k] = R[i * 3 + k]; m[j * 12 + i * 4 + 3] = t[i]; } }
    for (let i = 0; i < this.mesh.v.length / 3; i++) { const x = rest[i * 3], y = rest[i * 3 + 1], z = rest[i * 3 + 2]; let a = 0, b = 0, c = 0, s = 0; for (let k = 0; k < 4; k++) { const w = this.mesh.w[i * 4 + k]; if (!w) continue; const o = this.mesh.j[i * 4 + k] * 12; a += w * (m[o] * x + m[o + 1] * y + m[o + 2] * z + m[o + 3]); b += w * (m[o + 4] * x + m[o + 5] * y + m[o + 6] * z + m[o + 7]); c += w * (m[o + 8] * x + m[o + 9] * y + m[o + 10] * z + m[o + 11]); s += w; } v[i * 3] = a / s; v[i * 3 + 1] = b / s; v[i * 3 + 2] = c / s; }
    n.fill(0); const F = this.mesh.f; for (let f = 0; f < F.length; f += 3) { const a = F[f] * 3, b = F[f + 1] * 3, c = F[f + 2] * 3, ux = v[b] - v[a], uy = v[b + 1] - v[a + 1], uz = v[b + 2] - v[a + 2], wx = v[c] - v[a], wy = v[c + 1] - v[a + 1], wz = v[c + 2] - v[a + 2], x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx; for (const q of [a, b, c]) { n[q] += x; n[q + 1] += y; n[q + 2] += z; } }
  }
  /** The surface itself, without the head: three corners for each face, and where every corner sits when the body is at rest. */
  surface(): { faces: Uint16Array; rest: Float32Array } {
    const F = this.mesh.f, out: number[] = []; for (let f = 0; f < F.length; f += 3) { let head = 0; for (let k = 0; k < 3; k++) for (let q = 0; q < 4; q++) if (headish.has(this.mesh.j[F[f + k] * 4 + q])) head += this.mesh.w[F[f + k] * 4 + q] / 255 / 3; if (head <= 0.5) out.push(F[f], F[f + 1], F[f + 2]); } return { faces: Uint16Array.from(out), rest: this.rest };
  }
  /** Points spread evenly over the skin, without the head: three corners and how near each one is. `kind`: 0 skin, 1 top, 2 legs, 3 shoes, 4 collar and cuffs, 5 belt. */
  scatter(count: number): { tri: Uint16Array; bary: Float32Array; kind: Uint8Array } {
    const F = this.mesh.f, r = this.rest, area: number[] = [], faces: number[] = []; let sum = 0;
    for (let f = 0; f < F.length; f += 3) { let head = 0; for (let k = 0; k < 3; k++) for (let q = 0; q < 4; q++) if (headish.has(this.mesh.j[F[f + k] * 4 + q])) head += this.mesh.w[F[f + k] * 4 + q] / 255 / 3; if (head > 0.5) continue; const g = (i: number): V3 => [r[F[f + i] * 3], r[F[f + i] * 3 + 1], r[F[f + i] * 3 + 2]]; const hand = this.mesh.j[F[f] * 4] && /wrist|index|middle|ring|pinky|thumb/.test(J[this.mesh.j[F[f] * 4]].n) ? 2.2 : 1; sum += len(cross(sub(g(1), g(0)), sub(g(2), g(0)))) * hand; area.push(sum); faces.push(f); }
    const tri = new Uint16Array(count * 3), bary = new Float32Array(count * 3), kind = new Uint8Array(count); let at = 0;
    for (let i = 0; i < count; i++) { const t = ((i + 0.5) / count) * sum; while (area[at] < t) at++; const f = faces[at]; let a = (i * 0.7548776662) % 1, b = (i * 0.5698402910) % 1; if (a + b > 1) { a = 1 - a; b = 1 - b; } const w = [1 - a - b, a, b]; let x = 0, y = 0, z = 0; for (let k = 0; k < 3; k++) { tri[i * 3 + k] = F[f + k]; bary[i * 3 + k] = w[k]; const q = F[f + k] * 3; x += w[k] * r[q]; y += w[k] * r[q + 1]; z += w[k] * r[q + 2]; }
      kind[i] = clothAt(x, y, z); } // clean edges at the neck, the sleeves and the waist
    return { tri, bary, kind };
  }
}
/** Hanging arms and planted feet. */
export const stand = (): Pose => ({ root: [0, 0, 0], yaw: 0, lean: [0, 0, 0], head: [0, 0, 0], shoulders: 0, hands: [{ at: [0.27, 0.8, 0.08], elbow: [0.4, 0, -1], curl: 0.3, dir: [0.05, -1, 0.15], palm: [-1, 0, -0.2] }, { at: [-0.27, 0.8, 0.08], elbow: [-0.4, 0, -1], curl: 0.3, dir: [-0.05, -1, 0.15], palm: [1, 0, -0.2] }], feet: [[0.12, 0.074, 0], [-0.12, 0.074, 0]] });
/** Where a joint of the spine, a shoulder or the middle of the face is once the body leans, so a hand can be placed from it. */
function along(p: Pose, end: number, k: 0 | 1, more: V3 = [0, 0, 0]): V3 {
  const chain: number[] = []; for (let j = end; j >= 0; j = J[j].p) chain.unshift(j); const tilt = (l: V3, n: number) => times(turn([1, 0, 0], l[0] * n), times(turn([0, 1, 0], l[1] * n), turn([0, 0, 1], -l[2] * n))), step = tilt(p.lean, 0.25), sg = k ? -1 : 1; let R = ID, P: V3 = add(J[chain[0]].at, p.root);
  chain.forEach((j, i) => { if (i) P = add(P, app(R, sub(J[j].at, J[chain[i - 1]].at))); if (SPINE.includes(j)) R = times(step, R); if (j === NECK) R = times(tilt([p.head[0], p.head[1], 0], 0.4), R); if (j === HEAD) R = times(tilt([p.head[0] * 0.6, p.head[1] * 0.6, p.head[2]], 1), R); if (j === SIDE[k].clav) R = times(turn([0, 0, 1], sg * p.shoulders * 0.42), R); }); return add(P, app(R, more));
}
export const shoulderOf = (p: Pose, k: 0 | 1): V3 => along(p, SIDE[k].up, k);
/** The middle of the face, just in front of it. */
export const faceOf = (p: Pose): V3 => along(p, HEAD, 0, [0, 0.06, 0.1]);
