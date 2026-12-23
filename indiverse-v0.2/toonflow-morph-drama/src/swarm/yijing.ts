// Hexagram operations for the drama, on lines written bottom-to-top (L1..L6), using the gate
// names, keynotes, judgements, trigrams and channels from the HUMAN-DESIGN app.
//
// The vendored 5D engine (vendor/yi-jing-5d.js, untouched) stores a hexagram as upper trigram then
// lower trigram, but treats the first bit as line 1, so its change()/nuclear land on the wrong
// lines. We do the line operations here and only hand it finished states through setCode().
import hd from './hd-data.json';

export interface Gate {
  bits: string;
  name: string;
  center: string;
  keyword: string;
  pinyin: string;
  title: string;
  judgement: string;
}
export interface Trigram {
  symbol: string;
  pinyin: string;
  name: string;
  image: string;
  element: string;
  quality: string;
}

const GATES = hd.gates as Record<string, Gate>;
const TRIGRAMS = hd.trigrams as Record<string, Trigram>;
const BY_BITS = new Map(Object.entries(GATES).map(([g, v]) => [v.bits, Number(g)]));

/** The gate made of these two trigrams, each written bottom line first. */
export const gateBetween = (upper: string, lower: string): number => BY_BITS.get(lower + upper) as number;
export const gateOf = (n: number): Gate => GATES[String(n)];
export const glyphOf = (n: number): string => String.fromCodePoint(0x4dc0 + n - 1);
export const lowerOf = (n: number): Trigram => TRIGRAMS[gateOf(n).bits.slice(0, 3)];
export const upperOf = (n: number): Trigram => TRIGRAMS[gateOf(n).bits.slice(3)];

const fromBits = (bits: string): number => BY_BITS.get(bits) as number;
const flip = (c: string) => (c === '1' ? '0' : '1');

/** Moving line: line 1 is the bottom line. */
export const changeLine = (n: number, line: number): number => {
  const b = gateOf(n).bits;
  return fromBits(b.slice(0, line - 1) + flip(b[line - 1]) + b.slice(line));
};
/** Hu gua: lines 2-3-4 below, 3-4-5 above. */
export const nuclear = (n: number): number => {
  const b = gateOf(n).bits;
  return fromBits(b.slice(1, 4) + b.slice(2, 5));
};
/** Cuo gua: every line turned over. */
export const opposite = (n: number): number => fromBits([...gateOf(n).bits].map(flip).join(''));

/** The gate across the channel. Gates with several channels pick one by line. */
export const partner = (n: number, line: number): { gate: number; channel: string; id: string; circuit: string } => {
  const own = hd.channels.filter((c) => c.gates.includes(n));
  const c = own[(line - 1) % own.length];
  return { gate: c.gates[0] === n ? c.gates[1] : c.gates[0], channel: c.name, id: c.gates.join('-'), circuit: c.circuit };
};

/** State number in the 5D engine's own encoding (upper trigram first). */
export const engineCode = (n: number): number => {
  const b = gateOf(n).bits;
  return parseInt(b.slice(3) + b.slice(0, 3), 2);
};

/** Tropical Sun right now, on the wheel that starts at gate 41 = 2 degrees Aquarius. */
export const sunNow = (date = new Date()): { gate: number; line: number } => {
  const d = date.getTime() / 86400000 + 2440587.5 - 2451545;
  const rad = Math.PI / 180;
  const g = (357.529 + 0.98560028 * d) * rad;
  const lon = 280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g);
  const pos = (((lon - 302) % 360) + 360) % 360;
  const step = 360 / 64;
  return { gate: hd.wheel[Math.floor(pos / step)], line: Math.floor((pos % step) / (step / 6)) + 1 };
};
