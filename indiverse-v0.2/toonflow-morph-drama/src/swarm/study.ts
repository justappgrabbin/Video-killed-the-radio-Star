// Studying a face, the way boolean_picture.js does it (Experiential-swarm): observe, make it hexagrams, let the picture
// go, and draw it back from the lines. One particle is six lines, and each line is one dot: light or dark. Its colour is
// four bits for red, green and blue. Added here: how far apart its light and dark lines are, four bits more, because a
// face has no black page behind it to be its dark. That makes 22 bits for every six dots.
import { ctxOf, makeCanvas, type Character, type Picture } from './face';
import { learnHair, lookAtHair } from './grow';
import { encode } from './vendor/boolean-encode.js';

const STEP = 12; // one step between light and dark, out of 255
export interface Hexagrams { w: number; h: number; cols: number; rows: number; lines: Uint8Array; colour: Uint16Array; apart: Uint8Array; units: number }
export function study(d: Uint8ClampedArray, w: number, h: number, body: Uint8Array): Hexagrams {
  const e = encode({ data: d, W: w, H: h }, 1), n = e.cols * e.rows, m: Hexagrams = { w, h, cols: e.cols, rows: e.rows, lines: new Uint8Array(n), colour: new Uint16Array(n), apart: new Uint8Array(n), units: 0 };
  for (const c of e.cells) {
    const dot = (q: number) => (c.cy * 3 + (q >> 1)) * w + c.cx * 2 + (q & 1); let mine = false, light = 0, dark = 0, many = 0; for (let q = 0; q < 6; q++) { const o = dot(q), i = o * 4, l = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; if (body[o] > 127) mine = true; if ((c.hex >> (5 - q)) & 1) { light += l; many++; } else dark += l; }
    if (!mine) continue; const u = c.cy * e.cols + c.cx; m.units++; m.lines[u] = c.hex; m.colour[u] = c.color; if (many && many < 6) m.apart[u] = Math.min(15, Math.round((light / many - dark / (6 - many)) / STEP));
  } return m;
}
/** Every particle draws its own six lines. */
export function paint(m: Hexagrams): HTMLCanvasElement {
  const c = makeCanvas(m.w, m.h), g = ctxOf(c), im = g.createImageData(m.w, m.h), o = im.data; for (let i = 3; i < o.length; i += 4) o[i] = 255;
  for (let cy = 0; cy < m.rows; cy++) for (let cx = 0; cx < m.cols; cx++) { const u = cy * m.cols + cx, hex = m.lines[u], col = m.colour[u]; if (!hex && !col) continue; let on = 0; for (let q = 0; q < 6; q++) on += (hex >> q) & 1; const r = ((col >> 8) & 15) * 17, gr = ((col >> 4) & 15) * 17, b = (col & 15) * 17, far = m.apart[u] * STEP;
    for (let q = 0; q < 6; q++) { const i = ((cy * 3 + (q >> 1)) * m.w + cx * 2 + (q & 1)) * 4, k = ((hex >> (5 - q)) & 1 ? 6 - on : -on) * (far / 6); o[i] = r + k; o[i + 1] = gr + k; o[i + 2] = b + k; } }
  g.putImageData(im, 0, 0); return c;
}

export interface Studied { canvas: HTMLCanvasElement; units: number }
const memory = new WeakMap<HTMLCanvasElement, Studied>();
export const rememberedFace = (p: Picture): Studied | undefined => memory.get(p.canvas);
/** Study somebody once. The canvas that comes back was drawn by the swarm. */
export async function studyFace(p: Picture | Character): Promise<Studied> {
  const had = memory.get(p.canvas); if (had) return had; await new Promise((r) => setTimeout(r)); const { width: w, height: h } = p.canvas, m = study(ctxOf(p.canvas).getImageData(0, 0, w, h).data, w, h, 'matte' in p ? p.matte : new Uint8Array(w * h).fill(255)), s = { canvas: paint(m), units: m.units }; memory.set(p.canvas, s); return s;
}

/** The hair in somebody's picture, at the size the net knows hair. */
export function hairOf(p: Picture & { matte: Uint8Array }): ReturnType<typeof lookAtHair> {
  const W = p.canvas.width, H = p.canvas.height, a = p.anchors, mx = ((a.eyeL[0] + a.eyeR[0]) / 2) * W, my = ((a.eyeL[1] + a.eyeR[1]) / 2) * H, V = Math.hypot(a.mouth[0] * W - mx, a.mouth[1] * H - my) || 1, s = 32 / V, w = Math.round(W * s), h = Math.round(H * s), c = makeCanvas(w, h), g = ctxOf(c); g.imageSmoothingQuality = 'high'; g.drawImage(p.canvas, 0, 0, w, h);
  const u = [((a.eyeR[0] - a.eyeL[0]) / 2) * W, ((a.eyeR[1] - a.eyeL[1]) / 2) * H], v = [a.mouth[0] * W - mx, a.mouth[1] * H - my], det = u[0] * v[1] - u[1] * v[0] || 1, hair = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = Math.min(W - 1, Math.round(x / s)), Y = Math.min(H - 1, Math.round(y / s)); if (p.matte[Y * W + X] < 128) continue; const dx = X - mx, dy = Y - my, q = (dx * v[1] - dy * v[0]) / det, b = (u[0] * dy - u[1] * dx) / det; if (b < 1.3 && b > -3 && Math.abs(q) < 4.5 && !(b > -0.75 && Math.abs(q) < 2)) hair[y * w + x] = 1; }
  return lookAtHair(g.getImageData(0, 0, w, h).data, w, h, hair);
}
/** A new face teaches the net its hair. The picture itself is not kept, only which hexagrams stood together. */
export function meet(p: Picture & { matte: Uint8Array }, says: string): boolean {
  const seen = hairOf(p); let id = 5381; for (const [k, n] of seen.side) id = ((id * 33) ^ (k * 131 + n)) >>> 0; return learnHair(id.toString(36), says, seen);
}
