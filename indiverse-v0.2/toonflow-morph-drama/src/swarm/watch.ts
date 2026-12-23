// Watching somebody move. A recording of a real person (a .bvh file, the usual motion capture format) becomes what a
// body here can feel: how it leans, where its head points, where each hand and foot is. Nothing in it is drawn by hand.
type V3 = [number, number, number];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k], dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a: V3) => Math.hypot(...a) || 1e-9, unit = (a: V3) => mul(a, 1 / len(a)), cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** What is felt in each moment, in this order. Hands and feet are measured from the shoulder and from under the hips. */
export const FELT = ['rootX', 'rootY', 'rootZ', 'yaw', 'leanF', 'leanT', 'leanS', 'headF', 'headT', 'headS', ...['L', 'R'].flatMap((s) => ['at', 'elbow', 'dir', 'palm'].flatMap((q) => ['X', 'Y', 'Z'].map((x) => `${s}${q}${x}`))), ...['L', 'R'].flatMap((s) => ['X', 'Y', 'Z'].map((x) => `${s}foot${x}`)), ...['L', 'R'].flatMap((s) => ['near', 'X', 'Y', 'Z'].map((x) => `${s}face${x}`))];
export const FPS = 30;
export interface Seen { /** One list per thing felt, FPS moments a second. */ tracks: Float32Array[]; seconds: number; /** Metres walked forward each second. */ pace: number }

interface Bone { name: string; parent: number; off: V3; ch: string[]; at: number }
export function readBvh(text: string): { bones: Bone[]; frames: Float32Array[]; dt: number } {
  const bones: Bone[] = [], stack: number[] = [], lines = text.split(/\r?\n/); let n = 0, i = 0, end = false;
  for (; i < lines.length; i++) { const w = lines[i].trim().split(/\s+/); if (w[0] === 'MOTION') break;
    if (w[0] === 'ROOT' || w[0] === 'JOINT') bones.push({ name: w[1], parent: stack.length ? stack[stack.length - 1] : -1, off: [0, 0, 0], ch: [], at: 0 }); else if (w[0] === 'End') { end = true; bones.push({ name: `${bones[stack[stack.length - 1]].name}End`, parent: stack[stack.length - 1], off: [0, 0, 0], ch: [], at: 0 }); }
    else if (w[0] === '{') stack.push(bones.length - 1); else if (w[0] === '}') { stack.pop(); end = false; } else if (w[0] === 'OFFSET') bones[stack[stack.length - 1]].off = [+w[1], +w[2], +w[3]]; else if (w[0] === 'CHANNELS' && !end) { const b = bones[stack[stack.length - 1]]; b.ch = w.slice(2); b.at = n; n += +w[1]; } }
  if (i >= lines.length || !bones.length) throw new Error('That is not a motion file I can read. It should be a .bvh file.');
  const dt = Number((lines.slice(i, i + 4).find((l) => /Frame Time/i.test(l)) ?? '').split(':')[1]) || 1 / FPS, frames: Float32Array[] = [];
  for (i += 1; i < lines.length; i++) { if (!/^\s*-?[\d.]/.test(lines[i])) continue; const f = Float32Array.from(lines[i].trim().split(/\s+/), Number); if (f.length === n && f.every(Number.isFinite)) frames.push(f); }
  if (frames.length < 10) throw new Error('That motion file has no movement in it.'); return { bones, frames, dt };
}
const apply = (m: number[], v: V3): V3 => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]], times = (a: number[], b: number[]) => { const r = Array(9).fill(0) as number[]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) r[i * 3 + j] += a[i * 3 + k] * b[k * 3 + j]; return r; };
const spin = (axis: string, deg: number) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return axis === 'X' ? [1, 0, 0, 0, c, -s, 0, s, c] : axis === 'Y' ? [c, 0, s, 0, 1, 0, -s, 0, c] : [c, -s, 0, s, c, 0, 0, 0, 1]; };
/** Where every joint is in one frame. */
export function jointsOf(bones: Bone[], f: Float32Array): V3[] {
  const P: V3[] = [], R: number[][] = []; bones.forEach((b, i) => { let r = [1, 0, 0, 0, 1, 0, 0, 0, 1], t: V3 = b.off; b.ch.forEach((c, k) => { const v = f[b.at + k]; if (c.endsWith('position')) { t = [...t] as V3; t['XYZ'.indexOf(c[0])] += v; } else r = times(r, spin(c[0], v)); });
    if (b.parent < 0) { P[i] = t; R[i] = r; } else { P[i] = add(P[b.parent], apply(R[b.parent], t)); R[i] = times(R[b.parent], r); } }); return P;
}
const NAMES: Record<string, RegExp> = { hips: /^(hips?|pelvis|root)$/, lhip: /^(leftupleg|lefthip|lhip|lthigh|leftthigh)$/, rhip: /^(rightupleg|righthip|rhip|rthigh|rightthigh)$/, lknee: /^(leftleg|leftknee|lknee|leftlowleg|lshin|leftshin)$/, lfoot: /^(leftfoot|leftankle|lankle|lfoot)$/, rfoot: /^(rightfoot|rightankle|rankle|rfoot)$/, neck: /^(neck|neck1)$/, head: /^head$/, lsh: /^(leftarm|leftuparm|leftupperarm|lshoulder|lshldr)$/, rsh: /^(rightarm|rightuparm|rightupperarm|rshoulder|rshldr)$/, lel: /^(leftforearm|leftlowarm|leftelbow|lelbow|lforearm)$/, rel: /^(rightforearm|rightlowarm|rightelbow|relbow|rforearm)$/, lwr: /^(lefthand|leftwrist|lwrist|lhand)$/, rwr: /^(righthand|rightwrist|rwrist|rhand)$/ };
/** Our own body's measures, so a tall teacher and a short one teach the same thing. */
const ARM = 0.522, HIP = 0.9;
/** Watch from one second to another. */
export function watch(text: string, from = 0, to = 1e9): Seen {
  const { bones, frames, dt } = readBvh(text), clean = bones.map((b) => b.name.toLowerCase().replace(/^.*:/, '').replace(/[_\s-]/g, '')), id: Record<string, number> = {}; for (const k in NAMES) { id[k] = clean.findIndex((n) => NAMES[k].test(n)); if (id[k] < 0) throw new Error(`I could not find the ${k} in that motion file.`); }
  const kid = (i: number, r: RegExp) => clean.findIndex((n, j) => bones[j].parent === i && r.test(n)), kids = (i: number) => clean.findIndex((_, j) => bones[j].parent === i), top = kids(id.head);
  const fing = [id.lwr, id.rwr].map((i) => { const k = kid(i, /finger|index|middle/); return k < 0 ? kids(i) : k; }), thumb = [id.lwr, id.rwr].map((i) => { const k = kid(i, /thumb/); return k < 0 ? -1 : kids(k) < 0 ? k : kids(k); });
  const t1 = Math.min(to, (frames.length - 1) * dt), n = Math.max(8, Math.floor((t1 - from) * FPS)), J: V3[][] = []; for (let i = 0; i < n; i++) J.push(jointsOf(bones, frames[Math.min(frames.length - 1, Math.round((from + i / FPS) / dt))]));
  const d = (a: string, b: string) => len(sub(J[0][id[a]], J[0][id[b]])), leg = d('lhip', 'lknee') + d('lknee', 'lfoot'), arm = d('lsh', 'lel') + d('lel', 'lwr'), sc = (HIP - 0.074) / leg, as = ARM / arm;
  const face0 = (p: V3[]) => { const l = sub(p[id.lhip], p[id.rhip]); return Math.atan2(-l[2], l[0]); }, face = J.map(face0), un = [face[0]]; for (let i = 1; i < n; i++) { let q = face[i]; while (q - un[i - 1] > Math.PI) q -= 2 * Math.PI; while (q - un[i - 1] < -Math.PI) q += 2 * Math.PI; un.push(q); }
  const far = J[n - 1][id.hips], near = J[0][id.hips], way = Math.hypot(far[0] - near[0], far[2] - near[2]) * sc, going = way > 1.1, mean = un.reduce((a, b) => a + b, 0) / n, calm = un.map((_, i) => { let s = 0, m = 0; for (let k = Math.max(0, i - 30); k <= Math.min(n - 1, i + 30); k++) { s += un[k]; m++; } return going ? s / m : mean; });
  let floor = 1e9; for (const p of J) floor = Math.min(floor, p[id.lfoot][1], p[id.rfoot][1]); const cx = J.reduce((s, p) => s + p[id.hips][0], 0) / n, cz = J.reduce((s, p) => s + p[id.hips][2], 0) / n;
  // Recordings often begin with the arms held straight out. That moment is how this person stands when they stand straight.
  const T = jointsOf(bones, frames[0]), flat = (a: string, b: string) => Math.abs(T[id[a]][1] - T[id[b]][1]) < 0.35 * arm && len(sub(T[id[a]], T[id[b]])) > 0.8 * arm, zero = flat('lwr', 'lsh') && flat('rwr', 'rsh') ? (() => { const up = sub(T[id.neck], mul(add(T[id.lhip], T[id.rhip]), 0.5)), hd = sub(top >= 0 ? T[top] : add(T[id.head], [0, 1, 0]), T[id.neck]), th = -face0(T), c = Math.cos(th), s = Math.sin(th), fz = (v: V3) => Math.atan2(-v[0] * s + v[2] * c, v[1]); return [fz(up), fz(hd) - fz(up)]; })() : [0, 0.25];
  const tracks = FELT.map(() => new Float32Array(n)); const angle = (v: V3): [number, number] => [Math.atan2(v[2], v[1]), Math.atan2(v[0], v[1])];
  J.forEach((p, i) => {
    const th = -calm[i], c = Math.cos(th), s = Math.sin(th), loc = (v: V3): V3 => [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c], q = (k: string) => loc(p[id[k]]), hips = q('hips'), yaw = un[i] - calm[i], out: number[] = [], h0 = loc([cx, 0, cz]);
    const cy = Math.cos(-yaw), sy = Math.sin(-yaw), own = (v: V3): V3 => [v[0] * cy + v[2] * sy, v[1], -v[0] * sy + v[2] * cy]; // seen from inside the body
    const mid = mul(add(q('lhip'), q('rhip')), 0.5), under: V3 = [mid[0], floor, mid[2]]; out.push(going ? 0 : (hips[0] - h0[0]) * sc, (mid[1] - floor) * sc - HIP + 0.074, going ? 0 : (hips[2] - h0[2]) * sc, yaw);
    const spine = own(sub(q('neck'), mid)), [f, side] = angle(spine), sh = own(sub(q('lsh'), q('rsh'))), tw = Math.atan2(-sh[2], sh[0]); out.push(f - zero[0], tw, side);
    const ct = Math.cos(-tw), st = Math.sin(-tw), chest = (v: V3): V3 => { const o = own(v); return [o[0] * ct + o[2] * st, o[1], -o[0] * st + o[2] * ct]; }, up = chest(sub(top >= 0 ? loc(p[top]) : add(q('head'), [0, 1, 0]), q('neck'))), [hf, hs] = angle(up); out.push(hf - f - zero[1], 0, hs - side);
    (['l', 'r'] as const).forEach((k, m) => { const S = q(`${k}sh`), E = q(`${k}el`), W = q(`${k}wr`), at = mul(own(sub(W, S)), as), e = own(sub(E, mul(add(S, W), 0.5))), F = fing[m] >= 0 ? unit(own(sub(loc(p[fing[m]]), W))) : unit(own(sub(W, E))), T = thumb[m] >= 0 ? own(sub(loc(p[thumb[m]]), W)) : ([m ? 1 : -1, 0, 1] as V3), pal = unit(mul(cross(F, T), m ? -1 : 1)); out.push(...at, ...unit(e), ...F, ...pal); });
    (['l', 'r'] as const).forEach((k) => { const v = mul(own(sub(q(`${k}foot`), under)), sc); out.push(v[0], v[1] + 0.074, v[2]); });
    const nod = Math.atan2(up[2], up[1]) - zero[0] - zero[1], fz = (0.07 * Math.cos(nod) - 0.02 * Math.sin(nod)) / as, ahead = add(q('head'), [Math.sin(yaw) * fz, (-0.02 * Math.cos(nod) - 0.07 * Math.sin(nod)) / as, Math.cos(yaw) * fz]); (['l', 'r'] as const).forEach((k, m) => { const palm = fing[m] >= 0 ? loc(p[fing[m]]) : q(`${k}wr`), v = mul(own(sub(palm, ahead)), as); out.push(1 - Math.min(1, Math.max(0, (len(v) - 0.21) / 0.1)), ...v); }); // is a hand on the face?
    out.forEach((v, k) => { tracks[k][i] = v; });
  });
  return { tracks, seconds: n / FPS, pace: going ? way / (n / FPS) : 0 };
}
