// Looks: what the swarm's points are coloured from. Works on the picture before the points are placed.
export type Look = 'real' | 'cartoon' | 'comic' | 'painting' | 'noir';
export const LOOKS_LIST: Array<[Look, string]> = [['real', 'Photo real'], ['cartoon', 'Cartoon'], ['comic', 'Comic book'], ['painting', 'Painting'], ['noir', 'Black and white']];

const lum = (d: ArrayLike<number>, p: number) => d[p] * 0.3 + d[p + 1] * 0.59 + d[p + 2] * 0.11;
/** Flattens small detail and keeps edges: each point takes the calmest of the four patches around it. */
function flatten(d: Uint8ClampedArray, w: number, h: number, r: number): Uint8ClampedArray {
  // summed tables, so the patch size costs nothing
  const W = w + 1, S = [0, 1, 2, 3].map(() => new Float64Array(W * (h + 1))), n = (r + 1) ** 2;
  for (let y = 0; y < h; y++) { const run = [0, 0, 0, 0]; for (let x = 0; x < w; x++) { const p = (y * w + x) * 4, l = lum(d, p), o = (y + 1) * W + x + 1; run[0] += d[p]; run[1] += d[p + 1]; run[2] += d[p + 2]; run[3] += l * l; for (let k = 0; k < 4; k++) S[k][o] = S[k][o - W] + run[k]; } }
  const box = (k: number, x: number, y: number) => S[k][(y + r + 1) * W + x + r + 1] - S[k][y * W + x + r + 1] - S[k][(y + r + 1) * W + x] + S[k][y * W + x], out = new Uint8ClampedArray(d);
  for (let y = r; y < h - r; y++) for (let x = r; x < w - r; x++) {
    let least = Infinity; const o = (y * w + x) * 4;
    for (let q = 0; q < 4; q++) { const X = q & 1 ? x : x - r, Y = q & 2 ? y : y - r, a = box(0, X, Y) / n, b = box(1, X, Y) / n, c = box(2, X, Y) / n, v = box(3, X, Y) / n - (a * 0.3 + b * 0.59 + c * 0.11) ** 2; if (v < least) { least = v; out[o] = a; out[o + 1] = b; out[o + 2] = c; } }
  }
  return out;
}
/** face: eyes to mouth in px, so a small face is not brushed away. alpha: the figure's own outline is inked as well as the edges inside it. */
export function restyle(src: Uint8ClampedArray, w: number, h: number, look: Look, alpha?: Uint8Array, face = 99): Uint8ClampedArray {
  if (look === 'real') return src;
  const flat = flatten(src, w, h, look === 'noir' ? 1 : look === 'painting' ? (face < 48 ? 2 : face < 80 ? 4 : 5) : face < 48 ? 1 : 3), out = new Uint8ClampedArray(flat), soft = look === 'cartoon' || look === 'comic' ? flatten(flat, w, h, face < 48 ? 1 : 2) : flat;
  const steps = look === 'comic' ? 4 : 6, ink = look === 'cartoon' ? 22 : look === 'comic' ? 17 : 1e9;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, p = i * 4; let r = soft[p], g = soft[p + 1], b = soft[p + 2]; const l = lum(soft, p);
    if (look === 'noir') { let v = (l - 118) * 1.5 + 112; v += (((x * 7919 + y * 104729) % 97) / 97 - 0.5) * 12; out[p] = v * 1.02; out[p + 1] = v; out[p + 2] = v * 0.96; continue; }
    if (look === 'painting') { const grain = Math.sin(x * 0.55 + Math.sin(y * 0.21) * 3) * Math.sin(y * 0.4 + x * 0.12) * 9, k = 1.22; out[p] = l + (r - l) * k + grain + 4; out[p + 1] = l + (g - l) * k + grain; out[p + 2] = l + (b - l) * k + grain - 5; continue; }
    // bands of light, stronger colour, ink where the light changes fast
    const q = (Math.round((l / 255) * steps) / steps) * 255, m = l > 4 ? (l + (q - l) * 0.8) / l : 1, k = look === 'comic' ? 1.55 : 1.4; r = (l + (r - l) * k) * m; g = (l + (g - l) * k) * m; b = (l + (b - l) * k) * m;
    if (look === 'comic' && l < 150 && l > 45 && (x + y) % 6 < 2 && (x - y + 6000) % 6 < 2) { r *= 0.72; g *= 0.72; b *= 0.72; }
    const gx = lum(soft, p + 4) - lum(soft, p - 4), gy = lum(soft, p + w * 4) - lum(soft, p - w * 4), e = Math.hypot(gx, gy), rim = !!alpha && alpha[i] > 127 && (alpha[i - 2] < 128 || alpha[i + 2] < 128 || alpha[i - w * 2] < 128 || alpha[i + w * 2] < 128);
    const t = rim ? 1 : Math.max(0, Math.min(1, (e - ink) / 22)); out[p] = r * (1 - t) + 22 * t; out[p + 1] = g * (1 - t) + 18 * t; out[p + 2] = b * (1 - t) + 30 * t;
  }
  return out;
}
