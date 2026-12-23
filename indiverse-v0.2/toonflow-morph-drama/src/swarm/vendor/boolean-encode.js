// encode() copied unchanged from boolean_picture.js (Experiential-swarm, swarm-site): cells of 2×3 points → hexagram
// (top line first, as Klein writes them) + colour vector (RGB 4-4-4)
export function encode({ data, W, H }, pt = 2) {
  const cw = 2 * pt, ch = 3 * pt, cols = Math.floor(W / cw), rows = Math.floor(H / ch), cells = []
  const lum = (x, y) => { const i = (y * W + x) * 4; return 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2] }
  for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < cols; cx++) {
    let sum = 0, R = 0, G = 0, B = 0, n = 0; const pts = []
    for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) { let L = 0, k = 0; for (let y = 0; y < pt; y++) for (let x = 0; x < pt; x++) { const X = cx * cw + c * pt + x, Y = cy * ch + r * pt + y, i = (Y * W + X) * 4; L += lum(X, Y); R += data[i]; G += data[i + 1]; B += data[i + 2]; k++; n++ } pts.push(L / k); sum += L / k }
    const mean = sum / 6, spread = Math.max(...pts) - Math.min(...pts)
    let hex = 0
    if (spread < 12) hex = mean > 40 ? 63 : 0                                        // flat cell: all light or all dark
    else pts.forEach((v, i) => { const line = 5 - Math.floor(i / 2) * 2 - (i % 2) ; if (v > mean) hex |= 1 << line })
    const q = v => Math.round(v / n / 17) & 15, color = (q(R) << 8) | (q(G) << 4) | q(B)
    if (hex === 0 && mean < 40 && color === 0) continue                               // empty dark cells aren't needed
    cells.push({ cx, cy, hex, color })
  }
  return { cells, cols, rows, cw, ch }
}
