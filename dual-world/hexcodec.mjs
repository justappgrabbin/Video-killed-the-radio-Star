// hexcodec.js — JavaScript port of hexcodec.py (same layers, same numbers).
// Address packer, Fuxi/Walsh hexagram block codec, tiers, reversible XOR
// video, extraction and transition recorder. No GPU, no AI model, no deps.
// Works in Node and in the browser (ES module).

export const DIMENSIONS = ["Movement", "Evolution", "Being", "Design", "Space"];
export const PLANETS = ["Sun", "Earth", "Moon", "North Node", "South Node", "Mercury", "Venus",
  "Mars", "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto"];
export const ZODIAC = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra",
  "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"];
export const ARCSEC_PER_CIRCLE = 360 * 3600;
export const RADIX = [["dimension", 5], ["planet", 13], ["house", 12], ["second", 60], ["position", ARCSEC_PER_CIRCLE]];
export const TOTAL_STATES = RADIX.reduce((p, [, r]) => p * r, 1);   // 60,652,800,000 (< 2^53, safe)
export const ADDRESS_BITS = Math.ceil(Math.log2(TOTAL_STATES));     // 36

// ---------------------------------------------------------------- 1. ADDRESS
export class Address {
  constructor(dimension, planet, house, second, position) {
    Object.assign(this, { dimension, planet, house, second, position });
  }
  pack() {
    const v = { dimension: this.dimension, planet: this.planet, house: this.house - 1, second: this.second, position: this.position };
    let n = 0;
    for (const [name, r] of RADIX) {
      if (!(v[name] >= 0 && v[name] < r)) throw new RangeError(`${name}=${v[name]} out of range`);
      n = n * r + v[name];
    }
    return n;
  }
  static unpack(n) {
    if (!(n >= 0 && n < TOTAL_STATES)) throw new RangeError("outside the address space");
    const v = {};
    for (const [name, r] of [...RADIX].reverse()) { v[name] = n % r; n = Math.floor(n / r); }
    return new Address(v.dimension, v.planet, v.house + 1, v.second, v.position);
  }
  step(k = 1) { return Address.unpack(((this.pack() + k) % TOTAL_STATES + TOTAL_STATES) % TOTAL_STATES); }
  readings(wheelOffsetArcsec = 0) {
    const p = this.position;
    const zod = Math.floor(p / 108000), inSign = p % 108000;
    const deg = Math.floor(inSign / 3600), rem = inSign % 3600;
    const q = ((p - wheelOffsetArcsec) % ARCSEC_PER_CIRCLE + ARCSEC_PER_CIRCLE) % ARCSEC_PER_CIRCLE;
    const unit = Math.floor(q * 4 / 75);                     // one base = 18.75"
    const slot = Math.floor(unit / 1080); let r = unit % 1080;
    const line = Math.floor(r / 180); r %= 180;
    const color = Math.floor(r / 30); r %= 30;
    const tone = Math.floor(r / 5), base = r % 5;
    return { dimension: DIMENSIONS[this.dimension], planet: PLANETS[this.planet], zodiac: ZODIAC[zod],
      degree: deg, minute: Math.floor(rem / 60), arc_second: rem % 60, time_second: this.second,
      wheel_slot: slot, line: line + 1, color: color + 1, tone: tone + 1, base: base + 1, house: this.house };
  }
  asHexagrams() { const n = this.pack(); return [5, 4, 3, 2, 1, 0].map(i => Math.floor(n / 2 ** (6 * i)) % 64); }
  asParams() { const n = this.pack(); return [8, 7, 6, 5, 4, 3, 2, 1, 0].map(i => Math.floor(n / 2 ** (4 * i)) % 16); }
}

// ------------------------------------------------------------- 2. PATTERNS
const popcount = x => { let c = 0; while (x) { c += x & 1; x >>= 1; } return c; };
const walsh = (i, x) => (popcount(i & x) % 2 ? -1 : 1);
export const hexagramPattern = h => {
  const lower = h & 7, upper = h >> 3;
  return Array.from({ length: 8 }, (_, y) => Array.from({ length: 8 }, (_, x) => walsh(upper, y) * walsh(lower, x)));
};
export const PATTERNS = Array.from({ length: 64 }, (_, h) => hexagramPattern(h));

function fwht8(v) {
  v = v.slice();
  for (let h = 1; h < 8; h *= 2)
    for (let i = 0; i < 8; i += h * 2)
      for (let j = i; j < i + h; j++) { const a = v[j], b = v[j + h]; v[j] = a + b; v[j + h] = a - b; }
  return v;
}
export function blockTransform(block) {
  const rows = block.map(fwht8);
  const cols = Array.from({ length: 8 }, (_, u) => fwht8(rows.map(r => r[u])));
  return Array.from({ length: 64 }, (_, h) => cols[h & 7][h >> 3]);
}
export function blockInverse(coeffs) {
  const out = Array.from({ length: 8 }, () => new Array(8).fill(0));
  coeffs.forEach((c, h) => {
    if (!c) return;
    const P = PATTERNS[h];
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) out[y][x] += c * P[y][x];
  });
  return out.map(r => r.map(v => v / 64));
}

// ---------------------------------------------------------- 3. BLOCK CODEC
export const TIERS = { line: 6, color: 36, tone: 216, base: 1080 };
const MAX_AMP = 255 * 64;
const pyRound = x => { const f = Math.floor(x), d = x - f; return d > 0.5 ? f + 1 : d < 0.5 ? f : (f % 2 === 0 ? f : f + 1); }; // matches Python round()

export function encodeBlock(block, tier = "tone", keep = 4) {
  const levels = TIERS[tier], c = blockTransform(block);
  const ranked = Array.from({ length: 63 }, (_, i) => i + 1).sort((a, b) => Math.abs(c[b]) - Math.abs(c[a]) || a - b).slice(0, keep);
  const terms = [];
  for (const h of ranked) {
    const lv = pyRound(c[h] / MAX_AMP * levels);
    if (lv) terms.push([h, Math.max(-levels, Math.min(levels, lv))]);
  }
  return { fill: c[0], terms };
}
export function decodeBlock(state, tier = "tone") {
  const levels = TIERS[tier], coeffs = new Array(64).fill(0);
  coeffs[0] = state.fill;
  for (const [h, lv] of state.terms) if (lv && h) coeffs[h] = lv / levels * MAX_AMP;
  return blockInverse(coeffs);
}
export const primary = s => (s.terms.length ? s.terms[0][0] : 0);

export function splitBlocks(img, w, h) {
  const out = [];
  for (let by = 0; by < h / 8; by++) {
    const row = [];
    for (let bx = 0; bx < w / 8; bx++) row.push(Array.from({ length: 8 }, (_, y) => img[by * 8 + y].slice(bx * 8, bx * 8 + 8)));
    out.push(row);
  }
  return out;
}
export function joinBlocks(blocks) {
  const out = [];
  for (const brow of blocks) for (let y = 0; y < 8; y++) out.push(brow.flatMap(b => b[y].map(v => Math.max(0, Math.min(255, pyRound(v))))));
  return out;
}
export const encodeFrame = (img, w, h, tier = "tone", keep = 4) => splitBlocks(img, w, h).map(r => r.map(b => encodeBlock(b, tier, keep)));
export const decodeFrame = (states, tier = "tone") => joinBlocks(states.map(r => r.map(s => decodeBlock(s, tier))));

// ------------------------------------------------------------ 4. XOR VIDEO
const pad = (terms, k) => [...terms, ...Array(Math.max(0, k - terms.length)).fill([0, 0])];
export function deltaBetween(a, b, k) {
  const ta = pad(a.terms, k), tb = pad(b.terms, k);
  return { hexMasks: ta.map((x, i) => x[0] ^ tb[i][0]), fillDelta: b.fill - a.fill, levelDeltas: ta.map((x, i) => tb[i][1] - x[1]) };
}
export function applyDelta(s, d, k, reverse = false) {
  const sign = reverse ? -1 : 1;
  const t = pad(s.terms, k);
  return { fill: s.fill + sign * d.fillDelta, terms: t.map(([hx, lv], i) => [hx ^ d.hexMasks[i], lv + sign * d.levelDeltas[i]]) };
}
const isStill = d => d.fillDelta === 0 && !d.hexMasks.some(Boolean) && !d.levelDeltas.some(Boolean);
export const masksBetween = (a, b, k) => a.map((r, y) => r.map((s, x) => deltaBetween(s, b[y][x], k)));
export const applyMasks = (states, deltas, k, reverse = false) => states.map((r, y) => r.map((s, x) => applyDelta(s, deltas[y][x], k, reverse)));

export class HexVideo {
  constructor(keyframe, keep = 4) { this.keyframe = keyframe; this.keep = keep; this.masks = []; this.frameIndex = 0; this.current = keyframe; }
  forward() {
    if (this.frameIndex < this.masks.length) this.current = applyMasks(this.current, this.masks[this.frameIndex++], this.keep);
    return this.current;
  }
  back() {   // the back button
    if (this.frameIndex > 0) this.current = applyMasks(this.current, this.masks[--this.frameIndex], this.keep, true);
    return this.current;
  }
  maskGrids() { return this.masks.map(g => g.map(r => r.map(d => d.hexMasks[0] || 0))); }
  stats() {
    const blocks = this.keyframe.reduce((n, r) => n + r.length, 0);
    const changed = this.masks.reduce((n, g) => n + g.reduce((m, r) => m + r.filter(d => !isStill(d)).length, 0), 0);
    return { blocks_per_frame: blocks, frames: this.masks.length + 1, changed_blocks: changed, still_blocks: blocks * this.masks.length - changed };
  }
}

// ---------------------------------------------------------- 5. EXTRACTION
export function videoFromFrames(frames, w, h, tier = "tone", keep = 4) {
  const encoded = frames.map(f => encodeFrame(f, w, h, tier, keep));
  const vid = new HexVideo(encoded[0], keep);
  for (let i = 1; i < encoded.length; i++) vid.masks.push(masksBetween(encoded[i - 1], encoded[i], keep));
  vid.encoded = encoded;
  return vid;
}

// ------------------------------------------------------------ 6. RECORDER
export class TransitionRecorder {
  constructor(n = 3) { this.n = n; this.overall = new Map(); this.byBlock = new Map(); }
  watch(stream) {
    if (!stream.length) return;
    const H = stream[0].length, W = stream[0][0].length;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const seq = stream.map(g => g[y][x]);
      for (let i = 0; i + this.n <= seq.length; i++) {
        const gram = seq.slice(i, i + this.n);
        if (!gram.some(Boolean)) continue;
        const key = gram.join(",");
        this.overall.set(key, (this.overall.get(key) || 0) + 1);
        const bk = `${y},${x}`;
        if (!this.byBlock.has(bk)) this.byBlock.set(bk, new Map());
        const m = this.byBlock.get(bk); m.set(key, (m.get(key) || 0) + 1);
      }
    }
  }
  mostCommon(k = 10) { return [...this.overall.entries()].sort((a, b) => b[1] - a[1]).slice(0, k); }
}

export function psnr(a, b) {
  let se = 0; for (let y = 0; y < a.length; y++) for (let x = 0; x < a[0].length; x++) se += (a[y][x] - b[y][x]) ** 2;
  return se === 0 ? Infinity : 10 * Math.log10(255 ** 2 / (se / (a.length * a[0].length)));
}
