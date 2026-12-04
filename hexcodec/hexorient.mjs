// hexorient.mjs — the 8 orientations of a block (the symmetries of the square) done on the hexagram
// coefficients directly, with no recomputing:
//   mirror left-right : x -> 7-x is x XOR 7, so a pattern with lower trigram u changes sign when u has odd parity
//   mirror up-down    : same with the upper trigram
//   diagonal (y = x)  : horizontal and vertical trade places = swap the upper and lower trigrams
//   rotations         : a diagonal swap followed by a mirror
// 8 orientations = 3 bits: bit0 mirror left-right, bit1 mirror up-down, bit2 diagonal swap (applied first).
const parity = t => (t ^ (t >> 1) ^ (t >> 2)) & 1;
export const swapTrigrams = h => ((h & 7) << 3) | (h >> 3);

export function orientCoeffs(c, o) {
  const out = new Array(64);
  for (let h = 0; h < 64; h++) {
    let k = o & 4 ? swapTrigrams(h) : h, v = c[h];
    if (o & 1 && parity(k & 7)) v = -v;
    if (o & 2 && parity(k >> 3)) v = -v;
    out[k] = v;
  }
  return out;
}

/** The same orientation done on pixels, to check the coefficient version against. */
export function orientBlock(b, o) {
  return Array.from({ length: 8 }, (_, y) => Array.from({ length: 8 }, (_, x) => {
    let sx = o & 1 ? 7 - x : x, sy = o & 2 ? 7 - y : y;
    return o & 4 ? b[sx][sy] : b[sy][sx];
  }));
}
export const NAMES = ["as is", "mirror left-right", "mirror up-down", "turn 180", "diagonal", "turn 90 (one way)", "turn 90 (other way)", "anti-diagonal"];
