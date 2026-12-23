// Finds a face, stands a character in frame, and works out which of its points your face takes over.
import { findFace } from './facefinder';

export type Pt = [number, number];
/** Points on an image, 0..1. */
export interface Anchors { eyeL: Pt; eyeR: Pt; mouth: Pt }
export interface Picture { canvas: HTMLCanvasElement; anchors: Anchors }
/** Where the lips meet, on the picture: both corners and the middle. `teeth`: the drawing already shows upper teeth. */
export interface Lips { left: Pt; middle: Pt; right: Pt; teeth: boolean }
export interface Character extends Picture { name: string; matte: Uint8Array; lips?: Lips; /** Dark glasses: no blinking. */ shades?: boolean; /** The side whose arm is free in the picture: 1 is the right of the screen. */ free?: 1 | -1 }

export const loadImage = (src: string): Promise<HTMLImageElement> => new Promise((ok, no) => {
  const i = new Image();
  i.onload = () => ok(i);
  i.onerror = () => no(new Error('That picture could not be opened. Try a JPG or PNG.'));
  i.src = src;
});
export const makeCanvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
export const ctxOf = (c: HTMLCanvasElement) => c.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
export const toCanvas = (img: HTMLImageElement, max: number) => {
  const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = makeCanvas(img.naturalWidth * s, img.naturalHeight * s);
  ctxOf(c).drawImage(img, 0, 0, c.width, c.height);
  return c;
};

/** First guess at eyes and mouth: the face cascade, then the dark and red spots where those should be. */
export function guessAnchors(src: HTMLCanvasElement): Anchors {
  const s = Math.min(1, 320 / Math.max(src.width, src.height)), w = Math.round(src.width * s), h = Math.round(src.height * s), c = makeCanvas(w, h);
  ctxOf(c).drawImage(src, 0, 0, w, h);
  const d = ctxOf(c).getImageData(0, 0, w, h).data, lum = new Float32Array(w * h), red = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) { lum[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]; red[i] = 0.5 * d[i * 4] - 0.419 * d[i * 4 + 1] - 0.081 * d[i * 4 + 2]; }
  const f = findFace(lum, w, h);
  if (!f) return guessFromSkin(src);
  // darkest (or reddest) small patch near where it is expected, pulled toward the expected spot
  const pick = (x: number, y: number, rx: number, ry: number, pw: number, ph: number, val: (i: number) => number): Pt => {
    let bv = -1e9, bx = x, by = y;
    for (let yy = Math.max(ph, y - ry) | 0; yy < Math.min(h - ph, y + ry); yy++) for (let xx = Math.max(pw, x - rx) | 0; xx < Math.min(w - pw, x + rx); xx++) {
      let v = 0; for (let j = -ph; j <= ph; j++) for (let k = -pw; k <= pw; k++) v += val((yy + j) * w + xx + k);
      v = v / ((2 * ph + 1) * (2 * pw + 1)) - 34 * (((xx - x) / rx) ** 2 + ((yy - y) / ry) ** 2);
      if (v > bv) { bv = v; bx = xx; by = yy; }
    }
    return [bx, by];
  };
  const z = f.size, ew = Math.max(1, Math.round(z * 0.05)), eh = Math.max(1, Math.round(z * 0.025));
  let L = pick(f.x + z * 0.2, f.y + z * 0.22, z * 0.1, z * 0.09, ew, eh, (i) => -lum[i]), R = pick(f.x + z * 0.8, f.y + z * 0.22, z * 0.1, z * 0.09, ew, eh, (i) => -lum[i]);
  if (Math.abs(L[1] - R[1]) > z * 0.1) { L = [f.x + z * 0.2, f.y + z * 0.22]; R = [f.x + z * 0.8, f.y + z * 0.22]; }
  const M = pick((L[0] + R[0]) / 2, (L[1] + R[1]) / 2 + z * 0.6, z * 0.08, z * 0.1, Math.max(1, Math.round(z * 0.09)), eh, (i) => red[i] * 2.4 - lum[i] * 0.15);
  return { eyeL: [L[0] / w, L[1] / h], eyeR: [R[0] / w, R[1] / h], mouth: [M[0] / w, M[1] / h] };
}

/** When no face is found (a drawing, a mask): the largest patch of skin near the middle. */
function guessFromSkin(src: HTMLCanvasElement): Anchors {
  const s = 180 / Math.max(src.width, src.height), w = Math.round(src.width * s), h = Math.round(src.height * s);
  const c = makeCanvas(w, h); ctxOf(c).drawImage(src, 0, 0, w, h);
  const d = ctxOf(c).getImageData(0, 0, w, h).data;
  const skin = new Uint8Array(w * h), lum = new Float32Array(w * h), red = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], y = 0.299 * r + 0.587 * g + 0.114 * b;
    const cb = 128 - 0.169 * r - 0.331 * g + 0.5 * b, cr = 128 + 0.5 * r - 0.419 * g - 0.081 * b;
    lum[i] = y; red[i] = cr;
    skin[i] = y > 28 && cb > 78 && cb < 130 && cr > 133 && cr < 178 ? 1 : 0;
  }
  const seen = new Uint8Array(w * h);
  let best: number[] = [], top = 0;
  for (let i = 0; i < w * h; i++) if (skin[i] && !seen[i]) {
    const q = [i]; seen[i] = 1; let sum = 0;
    for (let k = 0; k < q.length; k++) {
      const p = q[k], x = p % w, y = (p / w) | 0;
      sum += Math.exp(-(((x / w - 0.5) * 2.2) ** 2 + ((y / h - 0.4) * 1.8) ** 2));
      for (const n of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) if (n >= 0 && n < w * h && skin[n] && !seen[n]) { seen[n] = 1; q.push(n); }
    }
    if (sum > top) { top = sum; best = q; }
  }
  const fallback: Anchors = { eyeL: [0.4, 0.4], eyeR: [0.6, 0.4], mouth: [0.5, 0.58] };
  if (best.length < w * h * 0.006) return fallback;
  const rows = new Array(h).fill(0), minX = new Array(h).fill(w), maxX = new Array(h).fill(0);
  for (const p of best) { const x = p % w, y = (p / w) | 0; rows[y]++; if (x < minX[y]) minX[y] = x; if (x > maxX[y]) maxX[y] = x; }
  const y0 = rows.findIndex((n) => n > 3);
  // face width: widest row in the first stretch, before neck and shoulders
  let fw = 0, cx = w / 2;
  for (let y = y0; y < Math.min(h, y0 + h * 0.45); y++) { const span = maxX[y] - minX[y]; if (span > fw && span < (y - y0 + 12) * 2.6) { fw = span; cx = (minX[y] + maxX[y]) / 2; } }
  if (fw < w * 0.06) return fallback;
  const pick = (x0: number, x1: number, ya: number, yb: number, val: (i: number) => number): Pt => {
    let bx = (x0 + x1) / 2, by = (ya + yb) / 2, bv = -1e9; const r = Math.max(1, Math.round(fw * 0.045));
    for (let y = Math.max(r, ya | 0); y < Math.min(h - r, yb); y++) for (let x = Math.max(r, x0 | 0); x < Math.min(w - r, x1); x++) {
      let v = 0; for (let j = -r; j <= r; j++) for (let k = -r * 2; k <= r * 2; k++) v += val((y + j) * w + Math.min(w - 1, Math.max(0, x + k)));
      v /= (2 * r + 1) * (4 * r + 1); v -= Math.abs(y - (ya + yb) / 2) / fw * 40 + Math.abs(x - (x0 + x1) / 2) / fw * 40;
      if (v > bv) { bv = v; bx = x; by = y; }
    }
    return [bx, by];
  };
  const eyeY = y0 + fw * 0.52;
  const eL = pick(cx - fw * 0.34, cx - fw * 0.1, eyeY - fw * 0.2, eyeY + fw * 0.2, (i) => -lum[i]);
  const eR = pick(cx + fw * 0.1, cx + fw * 0.34, eyeY - fw * 0.2, eyeY + fw * 0.2, (i) => -lum[i]);
  const ey = (eL[1] + eR[1]) / 2, ed = Math.max(fw * 0.3, eR[0] - eL[0]), ex = (eL[0] + eR[0]) / 2;
  const m = pick(ex - ed * 0.25, ex + ed * 0.25, ey + ed * 0.75, ey + ed * 1.4, (i) => red[i] * 3 - lum[i] * 0.25);
  return { eyeL: [eL[0] / w, eL[1] / h], eyeR: [eR[0] / w, eR[1] / h], mouth: [m[0] / w, m[1] / h] };
}

/** Cuts a character off a plain background by spreading in from the edges. */
export function matteFromEdges(c: HTMLCanvasElement, face?: Anchors, photo = false): Uint8Array {
  const w = c.width, h = c.height, d = ctxOf(c).getImageData(0, 0, w, h).data, out = new Uint8Array(w * h).fill(255);
  const q: number[] = [], add = (i: number) => { if (out[i]) { out[i] = 0; q.push(i); } };
  for (let i = 0; i < w * h; i++) if (d[i * 4 + 3] < 40) add(i);
  for (let y = 0; y < h * 0.6; y++) { add(y * w); add(y * w + w - 1); }
  for (let x = 0; x < w; x++) add(x);
  for (let k = 0; k < q.length; k++) {
    const p = q[k], x = p % w;
    for (const n of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) {
      if (n < 0 || n >= w * h || !out[n]) continue;
      const a = p * 4, b = n * 4;
      if (Math.abs(d[a] - d[b]) + Math.abs(d[a + 1] - d[b + 1]) + Math.abs(d[a + 2] - d[b + 2]) < 16) add(n);
    }
  }
  const kept = out.reduce((s, v) => s + (v ? 1 : 0), 0) / out.length;
  const f = face && [((face.eyeL[0] + face.eyeR[0]) / 2) * w, face.mouth[1] * h];
  if (kept < 0.08 || kept > 0.94 || photo || (f && !out[Math.round(f[1]) * w + Math.round(f[0])])) return face ? matteFromColours(c, face) : out.fill(255);
  return out;
}

/** A person in a real photo: learns the colours of the person and of the room, then lets neighbours settle the edge. */
function matteFromColours(c: HTMLCanvasElement, face: Anchors): Uint8Array {
  const S = Math.min(1, 300 / Math.max(c.width, c.height)), w = Math.round(c.width * S), h = Math.round(c.height * S), k = makeCanvas(w, h), n = w * h;
  ctxOf(k).drawImage(c, 0, 0, w, h);
  const d = ctxOf(k).getImageData(0, 0, w, h).data, b = basis(face, w, h), v = Math.hypot(...b.v), prior = new Float32Array(n), bin = new Uint16Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, dx = (x - b.mid[0]) / v, dy = (y - b.mid[1]) / v; bin[i] = (d[i * 4] >> 4) * 256 + (d[i * 4 + 1] >> 4) * 16 + (d[i * 4 + 2] >> 4);
    const head = (dx / 1.75) ** 2 + ((dy + 0.1) / 2.25) ** 2, wide = 1 + Math.min(3.1, Math.max(0, dy - 1.7) * 1.7), body = dy > 1.4 ? (dx / wide) ** 2 : 9, r = Math.min(head, body);
    prior[i] = r < 0.35 ? 0.97 : r < 1 ? 0.78 : r < 1.6 ? 0.28 : r < 2.6 ? 0.1 : 0.02;
  }
  let p = Float32Array.from(prior); const box = (src: Float32Array, rad: number) => { const t = new Float32Array(n), o = new Float32Array(n); for (let y = 0; y < h; y++) { let a = 0, m = 0; for (let x = -rad; x < w; x++) { if (x + rad < w) { a += src[y * w + x + rad]; m++; } if (x - rad - 1 >= 0) { a -= src[y * w + x - rad - 1]; m--; } if (x >= 0) t[y * w + x] = a / m; } } for (let x = 0; x < w; x++) { let a = 0, m = 0; for (let y = -rad; y < h; y++) { if (y + rad < h) { a += t[(y + rad) * w + x]; m++; } if (y - rad - 1 >= 0) { a -= t[(y - rad - 1) * w + x]; m--; } if (y >= 0) o[y * w + x] = a / m; } } return o; };
  for (let pass = 0; pass < 6; pass++) {
    const F = new Float32Array(4096).fill(0.4), B = new Float32Array(4096).fill(0.4); let sf = 0, sb = 0;
    for (let i = 0; i < n; i++) { F[bin[i]] += p[i]; sf += p[i]; B[bin[i]] += 1 - p[i]; sb += 1 - p[i]; }
    const q = new Float32Array(n); for (let i = 0; i < n; i++) { const a = (F[bin[i]] / sf) * prior[i], o = (B[bin[i]] / sb) * (1 - prior[i]); q[i] = a / (a + o); }
    p = box(q, pass < 4 ? 2 : 1);
  }
  // keep the piece that holds the face, and fill anything enclosed by it
  const on = new Uint8Array(n), flood = (from: number[], ok: (i: number) => boolean, mark: Uint8Array) => { const q = from.filter(ok); q.forEach((i) => { mark[i] = 1; }); for (let z = 0; z < q.length; z++) { const i = q[z], x = i % w; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && !mark[j] && ok(j)) { mark[j] = 1; q.push(j); } } };
  flood([Math.round(b.mid[1] + b.v[1] * 0.5) * w + Math.round(b.mid[0])], (i) => p[i] > 0.5, on);
  const out = new Uint8Array(n), rim: number[] = []; for (let x = 0; x < w; x++) rim.push(x); for (let y = 0; y < h; y++) rim.push(y * w, y * w + w - 1); flood(rim, (i) => !on[i], out);
  const soft = box(Float32Array.from(out, (o) => 1 - o), 1), full = new Uint8Array(c.width * c.height);
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const fx = Math.min(w - 1.001, x * S), fy = Math.min(h - 1.001, y * S), ix = fx | 0, iy = fy | 0, u = fx - ix, t = fy - iy, i = iy * w + ix; full[y * c.width + x] = 255 * ((soft[i] * (1 - u) + soft[i + 1] * u) * (1 - t) + (soft[i + w] * (1 - u) + soft[i + w + 1] * u) * t) > 128 ? 255 : 0; }
  return full;
}

export interface Framed {
  w: number; h: number;
  rgb: Uint8ClampedArray;      // RGBA
  alpha: Uint8Array;           // figure coverage
  face: Float32Array;          // 0..1 how much of the point is face
  depth: Float32Array;         // px toward the viewer
  mid: Pt; mouth: Pt; u: Pt; v: Pt; // face frame in px: u = half eye distance, v = eyes to mouth
  lid: [number, number, number];
}
const cheeks = (d: Uint8ClampedArray, w: number, h: number, mid: Pt, u: Pt, v: Pt): [number, number, number] => {
  const s: number[][] = [];
  for (const a of [-0.95, -0.75, 0.75, 0.95]) for (const b of [0.42, 0.55, 0.66]) { const x = Math.round(mid[0] + a * u[0] + b * v[0]), y = Math.round(mid[1] + a * u[1] + b * v[1]); if (x >= 0 && y >= 0 && x < w && y < h) { const i = (y * w + x) * 4; s.push([d[i], d[i + 1], d[i + 2]]); } }
  if (!s.length) return [190, 150, 125];
  s.sort((p, q) => p[0] + p[1] + p[2] - q[0] - q[1] - q[2]);
  const m = s[Math.floor(s.length * 0.6)];
  return [m[0], m[1], m[2]];
};
const basis = (a: Anchors, W: number, H: number) => {
  const L: Pt = [a.eyeL[0] * W, a.eyeL[1] * H], R: Pt = [a.eyeR[0] * W, a.eyeR[1] * H], M: Pt = [a.mouth[0] * W, a.mouth[1] * H];
  const mid: Pt = [(L[0] + R[0]) / 2, (L[1] + R[1]) / 2];
  return { mid, u: [(R[0] - L[0]) / 2, (R[1] - L[1]) / 2] as Pt, v: [M[0] - mid[0], M[1] - mid[1]] as Pt, M };
};
export const FACE_H = { wide: 0.06, medium: 0.082, close: 0.128 };

/** Roundness: how far each figure point sits from its own outline. */
function bulge(alpha: Uint8Array, w: number, h: number, max: number): Float32Array {
  const d = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; d[i] = alpha[i] < 128 ? 0 : Math.min(max, x ? d[i - 1] + 1 : max, y ? d[i - w] + 1 : max, x && y ? d[i - w - 1] + 1.4 : max); }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; if (d[i]) d[i] = Math.min(d[i], x < w - 1 ? d[i + 1] + 1 : max, y < h - 1 ? d[i + w] + 1 : max, x < w - 1 && y < h - 1 ? d[i + w + 1] + 1.4 : max); }
  for (let i = 0; i < d.length; i++) d[i] = Math.sqrt(1 - (1 - d[i] / max) ** 2);
  return d;
}

/** Your own photo, filling the frame. */
export function framePhoto(p: Picture, w: number, h: number): Framed {
  const b = basis(p.anchors, p.canvas.width, p.canvas.height), fh = Math.hypot(...b.v) || 1;
  const s = Math.max((h * 0.1) / fh, w / p.canvas.width, h / p.canvas.height);
  const x = Math.min(0, Math.max(w - p.canvas.width * s, w / 2 - b.mid[0] * s)), y = Math.min(0, Math.max(h - p.canvas.height * s, h * 0.38 - b.mid[1] * s));
  const c = makeCanvas(w, h), g = ctxOf(c); g.imageSmoothingQuality = 'high'; g.drawImage(p.canvas, x, y, p.canvas.width * s, p.canvas.height * s);
  const rgb = g.getImageData(0, 0, w, h).data;
  const mid: Pt = [b.mid[0] * s + x, b.mid[1] * s + y], u: Pt = [b.u[0] * s, b.u[1] * s], v: Pt = [b.v[0] * s, b.v[1] * s];
  const alpha = new Uint8Array(w * h), face = new Float32Array(w * h), depth = new Float32Array(w * h), det = u[0] * v[1] - u[1] * v[0] || 1;
  for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
    const i = yy * w + xx, dx = xx - mid[0], dy = yy - mid[1], a = (dx * v[1] - dy * v[0]) / det, t = (u[0] * dy - u[1] * dx) / det;
    const f = Math.sqrt((a / 1.8) ** 2 + ((t - 0.42) / 1.15) ** 2);
    face[i] = f < 1 ? 1 : 0;
    const head = ((a / 2.7) ** 2 + ((t - 0.2) / 1.9) ** 2), body = t > 1.4 ? (a / (3.2 + (t - 1.4) * 2.2)) ** 2 : 9;
    alpha[i] = Math.min(head, body) < 1 ? 255 : 0;
    const l = (rgb[i * 4] * 0.2126 + rgb[i * 4 + 1] * 0.7152 + rgb[i * 4 + 2] * 0.0722) / 255;
    depth[i] = Math.sqrt(Math.max(0, 1 - Math.min(head, body))) * w * 0.12 + (l - 0.5) * w * 0.05;
  }
  return { w, h, rgb, alpha, face, depth, mid, u, v, mouth: [mid[0] + v[0], mid[1] + v[1]], lid: lidOf(rgb, w, h, mid, u, v) };
}

/** A character in frame. With `you`, the face points take your face and the rest of the skin follows your tone. */
export function frameCharacter(ch: Character, you: Picture | null, amount: number, w: number, h: number, shot: 'wide' | 'medium' | 'close', place?: { x: number; rise: number }): Framed {
  const cw = ch.canvas.width, chh = ch.canvas.height, b = basis(ch.anchors, cw, chh), fh = Math.hypot(...b.v) || 1;
  // side by side, both stand on the same floor with their eyes level
  const size = (h * (place ? 0.075 : FACE_H[shot])) / fh, tall = (part: number, most: number) => Math.max(size, Math.min(size * most, (h * part) / (chh - b.mid[1]))), s = place ? Math.min((h * place.rise) / (chh - b.mid[1]), tall(0.4, 1.12)) : tall(0.57, 1.6); // a picture cut off at the chest comes closer, so the face is not left at the bottom
  const wantY = shot === 'wide' ? h * 0.3 : shot === 'medium' ? h * 0.33 : h * 0.37;
  const y = Math.max(h - chh * s, wantY - b.mid[1] * s), x = place ? w * place.x - b.mid[0] * s : w * 0.5 - (shot === 'close' ? b.mid[0] : b.mid[0] * 0.55 + cw * 0.225) * s;
  const c = makeCanvas(w, h), g = ctxOf(c); g.imageSmoothingQuality = 'high'; g.drawImage(ch.canvas, x, y, cw * s, chh * s);
  const rgb = g.getImageData(0, 0, w, h).data;
  const alpha = new Uint8Array(w * h);
  for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) { const sx = Math.round((xx - x) / s), sy = Math.round((yy - y) / s); if (sx >= 0 && sy >= 0 && sx < cw && sy < chh) alpha[yy * w + xx] = ch.matte[sy * cw + sx]; }
  const mid: Pt = [b.mid[0] * s + x, b.mid[1] * s + y], u: Pt = [b.u[0] * s, b.u[1] * s], v: Pt = [b.v[0] * s, b.v[1] * s], det = u[0] * v[1] - u[1] * v[0] || 1;
  const skin = cheeks(rgb, w, h, mid, u, v), sk = skin[0] + skin[1] + skin[2];
  const face = new Float32Array(w * h), depth = bulge(alpha, w, h, w * 0.13);

  let yd: Uint8ClampedArray | null = null, yw = 0, yh = 0, yb = b, mine = skin;
  if (you) {
    // bring your photo to about the size it lands at, so it samples cleanly
    const yr = basis(you.anchors, you.canvas.width, you.canvas.height), ys = Math.min(1, (Math.hypot(...v) * 1.4) / (Math.hypot(...yr.v) || 1));
    const yc = makeCanvas(you.canvas.width * ys, you.canvas.height * ys), yg = ctxOf(yc); yg.imageSmoothingQuality = 'high'; yg.drawImage(you.canvas, 0, 0, yc.width, yc.height);
    yw = yc.width; yh = yc.height; yd = yg.getImageData(0, 0, yw, yh).data; yb = basis(you.anchors, yw, yh); mine = cheeks(yd, yw, yh, yb.mid, yb.u, yb.v);
    // part painted, part photo, with the features pressed a little deeper, like inked line
    const flat = paintly(yd, yw, yh, 2);
    for (let i = 0; i < yd.length; i++) { const c = i & 3; if (c === 3) continue; const mix = yd[i] * 0.55 + flat[i] * 0.45; yd[i] = mine[c] + (mix - mine[c]) * (mix < mine[c] ? 1.22 : 1.02); }
  }
  const own = new Uint8ClampedArray(rgb);
  const ratio = [0, 1, 2].map((k) => Math.max(0.2, Math.min(2.4, mine[k] / Math.max(12, skin[k]))));
  for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
    const i = yy * w + xx; if (alpha[i] < 128) continue;
    const q = i * 4, dx = xx - mid[0], dy = yy - mid[1], a = (dx * v[1] - dy * v[0]) / det, t = (u[0] * dy - u[1] * dx) / det;
    const f = Math.sqrt((a / 1.8) ** 2 + ((t - 0.42) / 1.15) ** 2);
    const r = rgb[q], gg = rgb[q + 1], bb = rgb[q + 2], sum = r + gg + bb;
    depth[i] *= w * 0.15;
    if (f < 1.25) depth[i] += Math.exp(-((a / 0.42) ** 2) - ((t - 0.55) / 0.34) ** 2) * Math.hypot(...u) * 0.5; // nose
    if (yd) {
      const near = Math.abs(r / (sum + 1) - skin[0] / sk) + Math.abs(gg / (sum + 1) - skin[1] / sk) * 1.4;
      const neck = Math.abs(a) < 1.5 && t > 1.1 && t < 2.3, wide = neck ? 0.1 : 0.07;
      const k = near < wide && sum > sk * (neck ? 0.4 : 0.6) && sum < sk * 1.2 ? Math.min(1, (wide - near) / 0.03) * Math.min(1, (1.2 - sum / sk) / 0.08) * Math.min(1, amount * 1.6) : 0;
      if (k) { rgb[q] = r * (1 + (ratio[0] - 1) * k); rgb[q + 1] = gg * (1 + (ratio[1] - 1) * k); rgb[q + 2] = bb * (1 + (ratio[2] - 1) * k); }
    }
    // the character's own brows and eyes give way to plain skin; hair is dark all the way down, so it stays
    if (yd && t < 0.3 && t > -0.62 && Math.abs(a) < 1.86 && sum < sk * 0.94) {
      const dark = (tt: number) => { const x = Math.round(mid[0] + a * u[0] + tt * v[0]), y = Math.round(mid[1] + a * u[1] + tt * v[1]), at = Math.min(h - 1, y) * w + Math.min(w - 1, x), o = at * 4; if (alpha[at] < 128) return Math.abs(a) > 1.7; return own[o] + own[o + 1] + own[o + 2] < sk * 0.6; };
      if (Math.abs(a) < 1.3 || !(dark(0.55) && dark(0.85))) { const k = Math.min(1, amount * 1.4) * Math.min(1, (t + 0.62) / 0.12) * Math.min(1, (1.86 - Math.abs(a)) / 0.12); for (let n = 0; n < 3; n++) rgb[q + n] = rgb[q + n] * (1 - k) + mine[n] * k; }
    }
    if (f >= 1) continue;
    face[i] = 1;
    if (!yd) continue;
    const feature = Math.abs(a) < 1.62 && t > -0.52 && t < 1.25;
    if (!feature && sum < sk * 0.5) continue; // the character's own hair stays in front
    let m = Math.min(1, (1 - f) / 0.22) * amount;
    const px = yb.mid[0] + a * yb.u[0] + t * yb.v[0], py = yb.mid[1] + a * yb.u[1] + t * yb.v[1], ix = Math.floor(px), iy = Math.floor(py);
    if (ix < 0 || iy < 0 || ix >= yw - 1 || iy >= yh - 1) continue;
    const fx = px - ix, fy = py - iy, j = (iy * yw + ix) * 4, val = [0, 1, 2].map((n) => (yd![j + n] * (1 - fx) + yd![j + 4 + n] * fx) * (1 - fy) + (yd![j + yw * 4 + n] * (1 - fx) + yd![j + yw * 4 + 4 + n] * fx) * fy);
    // your fringe stays behind: above the brows only skin crosses over
    if (t < -0.36 || Math.abs(a) > 1.3) { const ms = mine[0] + mine[1] + mine[2], vs = val[0] + val[1] + val[2] + 1, off = Math.abs(vs / ms - 1) * 1.1 + Math.abs(val[0] / vs - mine[0] / ms) * 9 + Math.abs(val[2] / vs - mine[2] / ms) * 9; const pass = Math.max(0, Math.min(1, 1.35 - off * 3.2)), edge = t < -0.36 ? 1 : Math.min(1, (Math.abs(a) - 1.3) / 0.3); m *= (1 - edge + pass * edge) * (t < -0.36 ? Math.max(0, Math.min(1, 1 + (t + 0.36) / 0.3)) : 1); }
    for (let n = 0; n < 3; n++) rgb[q + n] = rgb[q + n] * (1 - m) + val[n] * m;
  }
  return { w, h, rgb, alpha, face, depth, mid, u, v, mouth: [mid[0] + v[0], mid[1] + v[1]], lid: lidOf(rgb, w, h, mid, u, v) };
}

/** Kuwahara filter: flattens skin into painted planes and keeps the edges, so a photo sits with drawn art. */
function paintly(d: Uint8ClampedArray, w: number, h: number, r: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(d), n = (r + 1) ** 2;
  for (let y = r; y < h - r; y++) for (let x = r; x < w - r; x++) {
    let least = Infinity; const o = (y * w + x) * 4;
    for (const [qx, qy] of [[-r, -r], [0, -r], [-r, 0], [0, 0]]) {
      let a = 0, b = 0, c = 0, l1 = 0, l2 = 0;
      for (let j = 0; j <= r; j++) for (let i = 0; i <= r; i++) { const p = ((y + qy + j) * w + x + qx + i) * 4, l = d[p] + d[p + 1] + d[p + 2]; a += d[p]; b += d[p + 1]; c += d[p + 2]; l1 += l; l2 += l * l; }
      const v = l2 / n - (l1 / n) ** 2; if (v < least) { least = v; out[o] = a / n; out[o + 1] = b / n; out[o + 2] = c / n; }
    }
  }
  return out;
}

/** Colour of the top and bottom of a picture. */
export function tones(d: Uint8ClampedArray, w: number, h: number, split: number) {
  const one = (y0: number, y1: number) => {
    const m = [0, 0, 0], s = [0, 0, 0]; let n = 0;
    for (let y = y0; y < y1; y += 2) for (let x = 0; x < w; x += 2) { const i = (y * w + x) * 4; for (let k = 0; k < 3; k++) { m[k] += d[i + k]; s[k] += d[i + k] ** 2; } n++; }
    const mean = m.map((v) => v / n) as Pt3;
    return { mean, spread: s.map((v, k) => Math.sqrt(Math.max(1, v / n - mean[k] ** 2))) as Pt3 };
  };
  const y = Math.round(h * split);
  return { sky: one(0, y), ground: one(y, h) };
}
type Pt3 = [number, number, number];

/** Where the lips part in a photograph, as b = p[0] + p[1]·a². Under the upper teeth if they show, else the dark seam. */
const clamp = (x: number) => Math.max(0, Math.min(1, x));
/** A mouth on the stage: the middle between its corners, half of the way across, straight down (as long as eyes to mouth), and the bow of the lips. */
/** The colour of closed eyelids: the cheeks, unless something is in front of them, then the forehead. */
function lidOf(d: Uint8ClampedArray, w: number, h: number, mid: Pt, u: Pt, v: Pt): [number, number, number] {
  const c = cheeks(d, w, h, mid, u, v), top = cheeks(d, w, h, [mid[0] - v[0] * 1.25, mid[1] - v[1] * 1.25], u, v), hue = (q: number[]) => { const t = q[0] + q[1] + q[2] || 1; return [q[0] / t, q[1] / t, q[2] / t]; }, a = hue(c), b = hue(top), chin = hue(cheeks(d, w, h, [mid[0] + v[0] * 0.75, mid[1] + v[1] * 0.75], u, v)), far = (p: number[], q: number[]) => Math.abs(p[0] - q[0]) + Math.abs(p[2] - q[2]);
  return far(b, chin) < 0.1 && far(a, chin) > 0.12 ? top : c;
}
export interface Mouth { c: Pt; m: Pt; n: Pt; half: number; tall: number; bow: number; teeth: boolean }
export function mouthOf(f: Framed, ch?: Character): Mouth {
  let l: Pt, k: Pt, r: Pt; const px = (a: number, b: number): Pt => [f.mid[0] + f.u[0] * a + f.v[0] * b, f.mid[1] + f.u[1] * a + f.v[1] * b];
  if (ch?.lips) { const w = ch.canvas.width, h = ch.canvas.height, q = basis(ch.anchors, w, h), det = q.u[0] * q.v[1] - q.u[1] * q.v[0] || 1, at = (p: Pt): Pt => { const x = p[0] * w - q.mid[0], y = p[1] * h - q.mid[1]; return px((x * q.v[1] - y * q.v[0]) / det, (q.u[0] * y - q.u[1] * x) / det); }; l = at(ch.lips.left); k = at(ch.lips.middle); r = at(ch.lips.right); }
  else { const [c0, c2] = lipLine(f), e = 0.54; l = px(-e, c0 + c2 * e * e); k = px(0, c0); r = px(e, c0 + c2 * e * e); }
  const m: Pt = [(r[0] - l[0]) / 2, (r[1] - l[1]) / 2], c: Pt = [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2], half = Math.hypot(...m) || 1, tall = Math.hypot(...f.v) || 1, s = -m[1] * f.v[0] + m[0] * f.v[1] < 0 ? -1 : 1, n: Pt = [(-m[1] / half) * s, (m[0] / half) * s];
  const p = ((k[0] - c[0]) * m[0] + (k[1] - c[1]) * m[1]) / half ** 2, d = (k[0] - c[0]) * n[0] + (k[1] - c[1]) * n[1]; return { c, m, n, half, tall, bow: d / Math.max(0.3, 1 - p * p), teeth: ch?.lips?.teeth ?? false };
}
export function lipLine(f: Framed): [number, number] {
  const pts: Array<[number, number, number]> = [], at = (a: number, b: number) => { const x = Math.round(f.mid[0] + f.u[0] * a + f.v[0] * b), y = Math.round(f.mid[1] + f.u[1] * a + f.v[1] * b), o = (y * f.w + x) * 4; return x < 0 || y < 0 || x >= f.w || y >= f.h ? [0, 0] : [f.rgb[o] * 0.3 + f.rgb[o + 1] * 0.59 + f.rgb[o + 2] * 0.11, (f.rgb[o] - f.rgb[o + 2]) / (f.rgb[o] + 20)]; };
  const N = 44, B = (i: number) => 0.76 + i * 0.0135;
  for (let a = -0.5; a <= 0.501; a += 0.1) {
    const lum: number[] = [], red: number[] = []; for (let i = 0; i < N; i++) { let l = 0, r = 0; for (const d of [-0.04, 0, 0.04]) { const q = at(a + d, B(i)); l += q[0] / 3; r += q[1] / 3; } lum.push(l); red.push(r); }
    const skinR = [...red].sort((x, y) => x - y)[N >> 1], skinL = [...lum].sort((x, y) => x - y)[N >> 1]; let i0 = 0; for (let i = 1; i < N; i++) if (red[i] < red[i0]) i0 = i;
    if (skinR - red[i0] > Math.max(0.07, skinR * 0.2) && lum[i0] > skinL * 0.72 && i0 > 1 && i0 < N - 4) { let i = i0; while (i < N - 1 && red[i] < (skinR + red[i0]) / 2) i++; pts.push([a, B(i), 1]); }
    else { let d = 6, best = 1e9; for (let i = 6; i < N - 8; i++) { const v = lum[i] + Math.abs(B(i) - 1) * 40; if (v < best) { best = v; d = i; } } pts.push([a, B(d), clamp((skinL - lum[d]) / 60) * 0.8 + 0.05]); }
  }
  // two passes of weighted least squares, the second without the outliers
  let c0 = 1, c2 = 0;
  for (let pass = 0; pass < 2; pass++) { let w = 0, x = 0, y = 0, xx = 0, xy = 0; for (const [a, b, k] of pts) { if (pass && Math.abs(b - c0 - c2 * a * a) > 0.09) continue; const q = a * a; w += k; x += k * q; y += k * b; xx += k * q * q; xy += k * q * b; } const det = w * xx - x * x; if (w < 0.2) break; c2 = det > 1e-6 ? Math.max(-0.7, Math.min(0.3, (w * xy - x * y) / det)) : 0; c0 = (y - c2 * x) / w; }
  return c0 > 0.8 && c0 < 1.3 ? [c0, c2] : [1, 0];
}
