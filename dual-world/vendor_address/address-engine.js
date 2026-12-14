// address-engine.js — THE ADDRESS IS THE SENTENCE.
// Every number in the address is named by its dimension. A reading = read(position, history).
// History is append-only.
//
// Sources (in this order of authority):
//  - Wheel math: faithful port of sage-human-design BodyGraphAnalyzer.longitudeToGateSubstructure
//    (302° offset, 192 base-units per degree, raveMandalaOrder from hd_constants.json).
//  - Colors/Tones/Bases: user's PHS/Color course page (p.39-40) -> black-book-lexicon.js
//  - Relation (resonance / harmony / dissonance): Personality External Color Book —
//    when capture frequency isn't correct "it harmonizes the 1 to the 4, the 2 to the 5".
//  - Degree/minute/second are gates; color/tone/base are their lines (user, Dec 13).
//    Hexagrams 1-64 recur inside degree, minute, second; what of the 64 doesn't fit is Space (user, Nov 16).
//  - Each dimension's sequence starts at the personality Sun's wheel slot (user, Dec 13).
//  - Orders: Movement=King Wen, Evolution=Mawangdui, Being=Fuxi (= the fixed wheel/body),
//    Design=Ten Wings, Space=Taixuanjing (ternary) (user, Dec 13).
// Anything marked CLOSEST is my closest understanding, changeable in one place.

import { BASES, COLORS, TONES_FULL, relation6 } from './black-book-lexicon.js';
import { TAGS, XUGUA, ZAGUA, ZAGUA_ORDER, xuguaStep } from './zhouyi-lexicon.js';

// ---------- wheel (ported from sage) ----------
export const MANDALA = [41,19,13,49,30,55,37,63,22,36,25,17,21,51,42,3,27,24,2,23,8,20,16,35,45,12,15,52,39,53,62,56,31,33,7,4,29,59,40,64,47,6,46,18,48,57,32,50,28,44,1,43,14,34,9,5,26,11,10,58,38,54,61,60];
const OFFSET = 302, U = 192, TOTAL = 360 * U;
const PER_GATE = 1080, PER_LINE = 180, PER_COLOR = 30, PER_TONE = 5;
const mod = (a, n) => ((a % n) + n) % n;

export function wheel(lon) {
  const units = Math.floor(mod(lon, 360) * U);
  const s = mod(units - OFFSET * U, TOTAL);
  const slot = Math.floor(s / PER_GATE), rg = s % PER_GATE;
  const rl = rg % PER_LINE, rc = rl % PER_COLOR;
  return { slot, gate: MANDALA[slot], line: Math.floor(rg / PER_LINE) + 1,
    color: Math.floor(rl / PER_COLOR) + 1, tone: Math.floor(rc / PER_TONE) + 1, base: (rc % PER_TONE) + 1 };
}
export const slotOfGate = g => MANDALA.indexOf(g);

// ---------- trigrams / hexagrams ----------
// bits bottom->top
const TRI = { Qian:'111', Dui:'110', Li:'101', Zhen:'100', Xun:'011', Kan:'010', Gen:'001', Kun:'000' };
// King Wen number by [lower][upper] (standard table)
const KW_TABLE = {
  Qian:{Qian:1, Zhen:34,Kan:5, Gen:26,Kun:11,Xun:9, Li:14,Dui:43},
  Zhen:{Qian:25,Zhen:51,Kan:3, Gen:27,Kun:24,Xun:42,Li:21,Dui:17},
  Kan: {Qian:6, Zhen:40,Kan:29,Gen:4, Kun:7, Xun:59,Li:64,Dui:47},
  Gen: {Qian:33,Zhen:62,Kan:39,Gen:52,Kun:15,Xun:53,Li:56,Dui:31},
  Kun: {Qian:12,Zhen:16,Kan:8, Gen:23,Kun:2, Xun:20,Li:35,Dui:45},
  Xun: {Qian:44,Zhen:32,Kan:48,Gen:18,Kun:46,Xun:57,Li:50,Dui:28},
  Li:  {Qian:13,Zhen:55,Kan:63,Gen:22,Kun:36,Xun:37,Li:30,Dui:49},
  Dui: {Qian:10,Zhen:54,Kan:60,Gen:41,Kun:19,Xun:61,Li:38,Dui:58},
};
export const LINES = {}; // KW number -> 6 bits bottom->top
for (const lo in KW_TABLE) for (const up in KW_TABLE[lo]) LINES[KW_TABLE[lo][up]] = TRI[lo] + TRI[up];

// ---------- the five orders (each a list of 64 KW numbers) ----------
const KING_WEN = Array.from({ length: 64 }, (_, i) => i + 1);
// Mawangdui: upper trigram groups Qian,Gen,Kan,Zhen,Kun,Dui,Li,Xun (all sources agree);
// within each group the doubled trigram first, then lower trigrams in MAWANGDUI_LOWER order.
// VERIFIED: Rutt, Zhouyi, Table 9 (F,M,S3,D3,S2,D2,S1,D1) and Diagram 9 — all 64 match (test-address.mjs).
export let MAWANGDUI_LOWER = ['Qian','Kun','Gen','Dui','Kan','Li','Zhen','Xun'];
function mawangdui() {
  const out = [];
  for (const up of ['Qian','Gen','Kan','Zhen','Kun','Dui','Li','Xun']) {
    out.push(KW_TABLE[up][up]);
    for (const lo of MAWANGDUI_LOWER) if (lo !== up) out.push(KW_TABLE[lo][up]);
  }
  return out;
}
export const ORDERS = {
  Movement: KING_WEN,
  Evolution: mawangdui(),
  Being: MANDALA,          // Fuxi = the fixed wheel = the body
  Design: KING_WEN,        // VERIFIED: Rutt, Ten Wings Table 21 — Xugua (Wing 9) is the 'mnemonic for the hexagrams in order' (received order).
                           // Zagua (Wing 10), 'a second list of hexagrams', is DESIGN_SECOND below (Rutt pp.453-456).
  Space: null,             // ternary: Taixuanjing, 81 tetragrams (see spaceRead)
};
export const DESIGN_SECOND = ZAGUA_ORDER;
export function setMawangduiLower(order) { MAWANGDUI_LOWER = order; ORDERS.Evolution = mawangdui(); }

// Taixuanjing tetragram from an index 0..80: 4 ternary lines, bottom->top (CLOSEST: digit order)
export function tetragram(i) {
  const lines = []; let v = mod(i, 81);
  for (let k = 0; k < 4; k++) { lines.push(v % 3 + 1); v = Math.floor(v / 3); }
  return { tetragram: mod(i, 81) + 1, lines };
}

// ---------- Ten Wings line relations (Design) ----------
// From Rutt's Hexagram 22 example (Xiang): a base line "has no line to ride"; a line "bears the line above";
// a broken line in the fourth place "matches" the base (3 apart: 1-4, 2-5, 3-6).
// Matching = the two lines differ (base 9 whole, fourth 6 broken in Hex 22).
export function lineRelations(hex) {
  const b = LINES[hex].split('').map(Number); // bottom->top, 1 = whole (9), 0 = broken (6)
  return b.map((v, i) => ({
    line: i + 1, whole: !!v,
    rides: i === 0 ? null : i,          // the line below it (base rides nothing)
    bears: i === 5 ? null : i + 2,      // the line above it
    matches: i < 3 ? i + 4 : i - 2,     // its 3-apart partner
    matched: b[i] !== b[i < 3 ? i + 3 : i - 3],
  }));
}

// ---------- dimension reading of a slot ----------
// Each dimension's sequence starts at the personality Sun's wheel slot.
// Entry n of that order sits at wheel slot (sunSlot + n) mod 64.
export function readSlot(dimension, wheelSlot, sunSlot) {
  if (dimension === 'Space') return { dimension, ...tetragram(mod(wheelSlot - sunSlot, 81)) };
  const order = ORDERS[dimension];
  // Being is the body: the fixed wheel, same for everyone — it does not rotate from the Sun.
  const n = dimension === 'Being' ? wheelSlot : mod(wheelSlot - sunSlot, 64);
  const hex = order[n];
  const r = { dimension, index: n + 1, hexagram: hex, tag: TAGS[hex][0], word: TAGS[hex][1], lines: LINES[hex] };
  if (dimension === 'Design') {
    r.relations = lineRelations(hex);
    r.xugua = XUGUA[hex]; r.next = xuguaStep(hex);                 // why it moves on, and to what
    const z = ZAGUA.find(e => e[0] === hex); r.zagua = z ? z[1] : null;
    r.zaguaIndex = ZAGUA_ORDER.indexOf(hex) + 1;
  }
  return r;
}

// ---------- degree / minute / second as gates ----------
// value v indexes the leading dimension's 64 from the Sun; slots past the unit's range are Space.
// Their lines: degree->color, minute->tone, second->base.
function unitGate(leading, v, range, line, sunSlot) {
  const space = Array.from({ length: Math.max(0, 64 - range) }, (_, i) => range + i);
  const g = readSlot(leading, mod(sunSlot + v, 64), sunSlot);
  return { value: v, range, ...g, line, spaceSlots: space.length };
}

// ---------- relation (tripartite) ----------
export function relation(a, b) {
  const r = relation6(a, b);
  return { relation: r, note: r === 'harmony' ? 'transference: what capture shifts to when not correct (Color Book)' : null };
}

// ---------- the address ----------
// Houses: user's archive doc, "Section G & H: Zodiac & House Environmental Framework" —
// each sign carries its house (Aries = House 1 ... Pisces = House 12) and domain.
// Doc lists Capricorn as Fixed; Capricorn is Cardinal — modality not used here, domains kept as written.
export const HOUSES = [null,
  { n:1,  sign:'Aries',       domain:'Emergence / Self-Identity',   keywords:['Initiative','Spark','Primordial Force','Ignition'] },
  { n:2,  sign:'Taurus',      domain:'Resources / Material Form',   keywords:['Persistence','Substance','Value','Grounding'] },
  { n:3,  sign:'Gemini',      domain:'Local Exchange / Duality',    keywords:['Connectivity','Perception','Duality','Syntax'] },
  { n:4,  sign:'Cancer',      domain:'Roots / Containment',         keywords:['Sanctuary','Memory','Container','Ancestry'] },
  { n:5,  sign:'Leo',         domain:'Radiance / Expression',       keywords:['Vitality','Sovereignty','Creation','Heart-Core'] },
  { n:6,  sign:'Virgo',       domain:'Refinement / Synthesis',      keywords:['Discrimination','Order','Synthesis','Craft'] },
  { n:7,  sign:'Libra',       domain:'Equanimity / Mirroring',      keywords:['Harmony','Polarization','Mirroring','Reciprocity'] },
  { n:8,  sign:'Scorpio',     domain:'Transmutation / Depth',       keywords:['Regeneration','Bonding','Fusion','Catharsis'] },
  { n:9,  sign:'Sagittarius', domain:'Vector / Expansion',          keywords:['Truth','Trajectory','Expansion','Synthesis'] },
  { n:10, sign:'Capricorn',   domain:'Architecture / Mastery',      keywords:['Structure','Integrity','Pinnacle','Crystallization'] },
  { n:11, sign:'Aquarius',    domain:'Network / Innovation',        keywords:['Frequency','Universal Mind','Collective','Innovation'] },
  { n:12, sign:'Pisces',      domain:'Dissolution / Transcendent',  keywords:['Boundless','Unity','Resonance','Dissolution'] },
];
const SIGNS = ['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];

export function address({ planet, longitude, leading, sunGate, side = 'personality' }) {
  const w = wheel(longitude);
  const sunSlot = slotOfGate(sunGate);
  const L = mod(longitude, 360);
  const zodiac = Math.floor(L / 30);
  const inSign = L - zodiac * 30;
  const degree = Math.floor(inSign);
  const mf = (inSign - degree) * 60, minute = Math.floor(mf);
  const sf = (mf - minute) * 60, second = Math.floor(sf);
  const arc = +(sf - second).toFixed(6); // arc-second remainder; named per dimension (user: arc second/axon/axle/axis/axiom)
  const base = BASES[w.base];
  return {
    planet, side, dimension: leading,
    zodiac: { n: zodiac + 1, sign: SIGNS[zodiac] },
    gate: w.gate, line: w.line,
    color: { n: w.color, ...COLORS[w.color] },
    tone: { n: w.tone, ...TONES_FULL[w.tone] },
    base: { n: w.base, ...base },
    degree: unitGate(leading, degree, 30, w.color, sunSlot),
    minute: unitGate(leading, minute, 60, w.tone, sunSlot),
    second: unitGate(leading, second, 60, w.base, sunSlot),
    arc, house: HOUSES[zodiac + 1],
    wheelSlot: w.slot,
    readings: Object.fromEntries(['Movement','Evolution','Being','Design','Space'].map(d => [d, readSlot(d, w.slot, sunSlot)])),
  };
}

// the sentence: each number spoken by its dimension's words (no invented words)
export function sentence(a) {
  return [
    `${a.planet} ${a.side}`, a.zodiac.sign, `gate ${a.gate}.${a.line}`,
    `${a.color.response} (${a.color.mode.join('/')})`,
    `${a.tone.theme} — ${a.tone.department}`,
    `${a.base.dimension}: ${a.base.role}, ${a.base.question}`,
    `${a.degree.value}° ${a.minute.value}' ${a.second.value}"`, `House ${a.house.n}: ${a.house.domain}`,
  ].join(' · ');
}

// ---------- ledger: append-only history; read(position, history) ----------
export class Ledger {
  #events = [];
  append(evt) { const e = Object.freeze({ seq: this.#events.length, t: Date.now(), ...evt }); this.#events.push(e); return e; }
  get history() { return this.#events.slice(); }
  // a reading depends on where you are AND the path that got you there
  read(position) {
    const prev = this.#events.at(-1)?.position ?? null;
    const rel = prev ? relation(prev.color.n, position.color.n) : null;
    const e = this.append({ position, from: prev ? prev.gate : null, relation: rel?.relation ?? null });
    return { position, previous: prev, relation: rel, seq: e.seq };
  }
}
