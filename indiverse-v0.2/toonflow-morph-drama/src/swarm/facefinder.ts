// Looks for a face with OpenCV's LBP frontal-face cascade: a fixed list of yes/no comparisons on
// brightness, no neural net. Returns the strongest face as x, y, size in pixels, or null.
import cascade from './vendor/face-cascade.json';

type Box = { x: number; y: number; size: number };

export function findFace(gray: Float32Array, w: number, h: number): Box | null {
  const hits: Box[] = [], W = cascade.w, feats = cascade.features, stages = cascade.stages as unknown as Array<[number, number[][]]>;
  // the pattern stays 45 px wide; the picture is shrunk step by step until the face fits it
  for (let s = Math.max(0.5, (Math.min(w, h) * 0.09) / W); s * W <= Math.min(w, h); s *= 1.1) {
    const sw = Math.floor(w / s), sh = Math.floor(h / s), I = new Float64Array((sw + 1) * (sh + 1)), R = sw + 1;
    for (let y = 0; y < sh; y++) {
      const y0 = Math.min(h - 1, Math.floor(y * s)), y1 = Math.max(y0 + 1, Math.min(h, Math.ceil((y + 1) * s))); let row = 0;
      for (let x = 0; x < sw; x++) {
        const x0 = Math.min(w - 1, Math.floor(x * s)), x1 = Math.max(x0 + 1, Math.min(w, Math.ceil((x + 1) * s))); let v = 0;
        for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) v += gray[j * w + i];
        row += v / ((y1 - y0) * (x1 - x0)); I[(y + 1) * R + x + 1] = I[y * R + x + 1] + row;
      }
    }
    const sum = (x: number, y: number, a: number, b: number) => I[(y + b) * R + x + a] - I[y * R + x + a] - I[(y + b) * R + x] + I[y * R + x];
    const step = s > 2 ? 1 : 2;
    for (let y = 0; y + W <= sh; y += step) for (let x = 0; x + W <= sw; x += step) {
      let ok = true;
      for (const [limit, weak] of stages) {
        let total = 0;
        for (const n of weak) {
          const [fx, fy, a, b] = feats[n[0]], X = x + fx, Y = y + fy, c = sum(X + a, Y + b, a, b);
          const code = (sum(X, Y, a, b) >= c ? 128 : 0) | (sum(X + a, Y, a, b) >= c ? 64 : 0) | (sum(X + 2 * a, Y, a, b) >= c ? 32 : 0) | (sum(X + 2 * a, Y + b, a, b) >= c ? 16 : 0) | (sum(X + 2 * a, Y + 2 * b, a, b) >= c ? 8 : 0) | (sum(X + a, Y + 2 * b, a, b) >= c ? 4 : 0) | (sum(X, Y + 2 * b, a, b) >= c ? 2 : 0) | (sum(X, Y + b, a, b) >= c ? 1 : 0);
          total += (n[1 + (code >> 5)] & (1 << (code & 31))) !== 0 ? n[9] : n[10];
        }
        if (total < limit - 1e-3) { ok = false; break; }
      }
      if (ok) hits.push({ x: x * s, y: y * s, size: W * s });
    }
  }
  let best: Box | null = null, votes = 0;
  for (const a of hits) {
    const near = hits.filter((b) => Math.hypot(a.x + a.size / 2 - b.x - b.size / 2, a.y + a.size / 2 - b.y - b.size / 2) < a.size * 0.2 && b.size / a.size < 1.35 && a.size / b.size < 1.35);
    if (near.length < 3) continue;
    const v = near.length * Math.sqrt(a.size);
    if (v > votes) { votes = v; const m = (k: keyof Box) => near.reduce((s, b) => s + b[k], 0) / near.length; best = { x: m('x'), y: m('y'), size: m('size') }; }
  }
  return best;
}
