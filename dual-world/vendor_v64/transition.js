// transition.js — the semantic swarm's step: how one address becomes the next.
// A faithful JavaScript build of §19 "Transition generator (operational)" in the user's own research document
// "Tanit, the 64 transitions, Bantu morphology and BHANTUGH" (Drive, Oct 30 2026), with every layer taken from
// §13 (BHANTUGH × 64 gates) and every gate's dimension from §17.0 (dimension by center, Ra). The rule names R1–R11
// and their sources are the document's. Where the document marks something a [design choice], it is kept as that
// default and is changeable in DEFAULT_CONFIG.
//
//   next(state, context) → { state′, fired, whatChanged, whatPreserved, why }
//
// One deliberate difference from the document's demo: its gate-data still used the OLD gate_dimension column; §17.0
// says that column is superseded by dimension-by-center. This file uses the current one (§17.0), so traces differ.
import { WHEEL, WHEEL_START, CENTER, PARTNERS } from "./address.js"
import { maskFromKingWen, kingWenFromMask } from "./kingwen.js"

export const FIELDS = ["planetary", "dimension", "gate", "line", "color", "tone", "base", "degree", "minute", "second", "arc", "zodiac", "house"]
const SIGNS = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"]

// §17.0 dimension by center (Ra): G = Movement (Magnetic Monopole), Head = Evolution (Personality Crystal),
// Ajna = Design (Design Crystal), gate 16 = Space (Ra names it, BB pp.119–120), every other center = Being (the vehicle).
export function dimensionOf(gate) {
  if (gate === 16) return "Space"
  const c = CENTER[gate]
  return c === "G" ? "Movement" : c === "Head" ? "Evolution" : c === "Ajna" ? "Design" : "Being"
}
// her vowel primitives ("Rules and syntax" §3): I Movement, A Evolution, E Being, U Design, O Space
export const VOWEL = { Movement: "I", Evolution: "A", Being: "E", Design: "U", Space: "O" }
// 2-bit packs (SI_XIANG, fragments.js): 00 Space, 10 Movement, 01 Design, 11 Evolution — written as their vowels.
// A pack is read as the string "line(a) line(b)", bottom first, packs L1-2 · L3-4 · L5-6.
const PACK = { "00": "Space", "10": "Movement", "01": "Design", "11": "Evolution" }
// trigrams (lines bottom→top within the trigram) with her secondary dimension, sound (T13, Wen) and color (T14)
const TRIGRAM = {
  "111": { name: "Qian", dim: "Design", sound: "steady slow drumbeat", color: "deep red (da chi)", rgb: "#8b1a1a" },
  "000": { name: "Kun", dim: "Being", sound: "silence; night sounds, crickets", color: "black (black earth)", rgb: "#151515" },
  "100": { name: "Zhen", dim: "Movement", sound: "clamorous, boisterous", color: "blue-black + golden yellow (xuan huang)", rgb: "#2b3a55" },
  "010": { name: "Kan", dim: "Space", sound: "mantras, minor keys, lamentations, nocturnes", color: "red (blood)", rgb: "#a3121f" },
  "001": { name: "Gen", dim: "Being", sound: "dark rounded timbres, precise pitches", color: "yellow (wuxing fill, H-F5)", rgb: "#d9b21f" },
  "101": { name: "Li", dim: "Evolution", sound: "fast tempo, higher-pitched", color: "red (wuxing fill, H-F5)", rgb: "#d6372a" },
  "011": { name: "Xun", dim: "Movement", sound: "arias, chamber music, birdsong", color: "white", rgb: "#f2f2ee" },
  "110": { name: "Dui", dim: "Design", sound: "chimes, bells, clanging", color: "white (wuxing fill, H-F5)", rgb: "#e6e6e6" },
}

const bitsOf = gate => { const m = maskFromKingWen(gate); return [0, 1, 2, 3, 4, 5].map(i => (m >> i) & 1) } // line 1 first
const fnv1a = str => { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0 } return h.toString(16).padStart(8, "0") }

// §13 layers for one gate (everything derived; nothing stored per gate)
export function layersOf(gate, address = null) {
  const b = bitsOf(gate), binary = b.join(""), value = maskFromKingWen(gate)
  const packs = [binary.slice(0, 2), binary.slice(2, 4), binary.slice(4, 6)]
  const stem = packs.map(p => VOWEL[PACK[p]]).join(""), dimension = dimensionOf(gate)
  const lower = TRIGRAM[binary.slice(0, 3)], upper = TRIGRAM[binary.slice(3, 6)]
  return {
    binary, packs, packDimensions: packs.map(p => PACK[p]), stem, value, hex: "0x" + value.toString(16).toUpperCase().padStart(2, "0"),
    ascii: value === 63 ? "ESCAPE (bridge token 63)" : value < 32 || value === 127 ? `control ${value}` : String.fromCharCode(value),
    unicode: "U+" + (0x4dc0 + gate - 1).toString(16).toUpperCase(), glyph: String.fromCodePoint(0x4dc0 + gate - 1), html: `&#x${(0x4dc0 + gate - 1).toString(16).toUpperCase()};`,
    dimension, prefix: VOWEL[dimension], morph: VOWEL[dimension] + "-" + stem,
    trigrams: { lower: lower.name, upper: upper.name }, sound: [lower.sound, upper.sound], color: [lower.color, upper.color], rgb: [lower.rgb, upper.rgb],
    hash: address ? fnv1a(address) : null,
  }
}

// R1: HD arithmetic — the planet's longitude gives the whole substructure
export function substructure(lon) {
  const L = ((lon % 360) + 360) % 360, off = (((L - WHEEL_START) % 360) + 360) % 360, k = Math.floor(off / 5.625)
  const f = (off - k * 5.625) / 5.625
  const inSign = L % 30, degree = Math.floor(inSign), mf = (inSign - degree) * 60, minute = Math.floor(mf), second = Math.floor((mf - minute) * 60)
  return { gate: WHEEL[k], arc: k + 1, line: Math.floor(f * 6) + 1, color: Math.floor(f * 36) % 6 + 1, tone: Math.floor(f * 216) % 6 + 1, base: Math.floor(f * 1080) % 5 + 1,
    degree, minute, second, zodiac: SIGNS[Math.floor(L / 30)] }
}

export const DEFAULT_CONFIG = {
  step: 0.9856,                         // [design choice] one mean solar day of the Sun
  weights: { transit: 3, klein: 2, line: 1 }, // [design choice] R10
  returnPenalty: 0.2,                    // [design choice] R11
  strictConcord: true,                   // [design choice] R7 (transit may break it, logged)
  spaceGate: true,                       // [design choice] R8 as a hard gate
}

export function format(s) { return FIELDS.map(k => s[k] ?? "-").join(".") }

export function start(planetary, lon, seed = 1) {
  const t = substructure(lon)
  const state = { planetary, dimension: dimensionOf(t.gate), ...t, house: "-", lon }
  return { state, context: { tick: 0, history: [maskFromKingWen(t.gate)], dimsSeen: new Set([state.dimension]), gatesSeen: new Set([t.gate]), seed: seed >>> 0 || 1, prevGate: null } }
}

// seeded generator (mulberry32) — R10: stochastic but repeatable
function rand(ctx) { let t = (ctx.seed += 0x6d2b79f5) >>> 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const popcount = x => { let n = 0; while (x) { n += x & 1; x >>= 1 } return n }

// R9: how a dimension change is classified (Ra BB 113-R/114-R, 116-R, 118-L)
function raEdge(a, b) {
  if (a === b) return "same dimension"
  if (b === "Space") return "emergence into Space"
  if (a === "Space") return "return from Space"
  const pair = [a, b].sort().join("–")
  return { "Evolution–Movement": "same object (shell↔core, Yang)", "Being–Design": "same object (shell↔core, Yin)",
    "Design–Evolution": "edge: Speed", "Being–Movement": "edge: Force", "Being–Evolution": "edge: Material", "Design–Movement": "edge: Position" }[pair]
}

export function next(state, context, config = DEFAULT_CONFIG) {
  const ctx = { ...context, history: [...context.history], dimsSeen: new Set(context.dimsSeen), gatesSeen: new Set(context.gatesSeen) }
  const why = []
  // R1 external driver: the planet advances one step
  const lon = state.lon + config.step, t = substructure(lon)
  // R2 carry-forward: base → tone → color → line, one level per tick; only the base takes outside information
  const carried = { line: state.color, color: state.tone, tone: state.base, base: t.base }
  why.push(`R2 carried base→tone→color→line: line ${carried.line}, color ${carried.color}, tone ${carried.tone}, base ${carried.base} (transit)`)
  const cur = state.gate, curMask = maskFromKingWen(cur), curDim = state.dimension
  // R3, R4, R1: three candidates
  const cands = [{ kind: "transit", gate: t.gate, w: config.weights.transit }]
  if (ctx.history.length >= 3) { const [A, B, C] = ctx.history.slice(-3); cands.push({ kind: "klein", gate: kingWenFromMask((A ^ B ^ C) & 63), w: config.weights.klein, note: "D = A⊕B⊕C (strong-equivalence ATO on the last three)" }) }
  cands.push({ kind: "line", gate: kingWenFromMask(curMask ^ (1 << (carried.line - 1))), w: config.weights.line, note: `flip line ${carried.line}` })
  // filters
  const survivors = []
  for (const c of cands) {
    if (c.gate === cur) continue
    const dist = popcount(maskFromKingWen(c.gate) ^ curMask)
    const residency = [...ctx.gatesSeen].some(g => PARTNERS[g]?.has(c.gate))
    const accepted = c.kind === "transit" || dist === 1 || residency                 // R5 promise
    if (!accepted) { why.push(`R5 ${c.kind} → ${c.gate} not accepted (${dist} lines away, no channel partner in memory)`); continue }
    const L = layersOf(c.gate), concord = L.stem.includes(VOWEL[curDim]) || L.prefix === VOWEL[curDim]   // R7
    if (!concord && config.strictConcord && c.kind !== "transit") { why.push(`R7 ${c.kind} → ${c.gate} breaks concord (${VOWEL[curDim]} not in ${L.morph})`); continue }
    if (L.dimension === "Space" && config.spaceGate && !["Movement", "Evolution", "Being", "Design"].every(d => ctx.dimsSeen.has(d))) { why.push(`R8 ${c.kind} → 16 held: Space has not emerged (needs all four in memory)`); continue } // R8
    survivors.push({ ...c, w: c.w * (c.gate === ctx.prevGate ? config.returnPenalty : 1), concordBroken: !concord })
  }
  // R10 choice
  let pick = null
  if (survivors.length) { const tot = survivors.reduce((s, c) => s + c.w, 0); let r = rand(ctx) * tot; for (const c of survivors) { r -= c.w; if (r <= 0) { pick = c; break } } pick ??= survivors.at(-1) }
  const s2 = { ...state, ...carried, degree: t.degree, minute: t.minute, second: t.second, zodiac: t.zodiac, lon }
  if (pick) {
    s2.gate = pick.gate; s2.arc = WHEEL.indexOf(pick.gate) + 1; s2.dimension = dimensionOf(pick.gate)
    ctx.tick++; ctx.history.push(maskFromKingWen(pick.gate)); if (ctx.history.length > 3) ctx.history.shift()
    ctx.dimsSeen.add(s2.dimension); ctx.gatesSeen.add(pick.gate); ctx.prevGate = cur
    why.push(`fired ${pick.kind} → gate ${pick.gate}${pick.note ? " (" + pick.note + ")" : ""}${pick.concordBroken ? "; concord broken by transit (logged, Zentz)" : ""}; R6 tick ${ctx.tick}; R9 ${raEdge(curDim, s2.dimension)}`)
  } else why.push("nothing passed: the gate holds, no tick (R6: time is counted by distinguishable changes of state)")
  const whatChanged = FIELDS.filter(k => s2[k] !== state[k]), whatPreserved = FIELDS.filter(k => s2[k] === state[k])
  const keptLines = pick ? [0, 1, 2, 3, 4, 5].filter(i => !(((maskFromKingWen(pick.gate) ^ curMask) >> i) & 1)).map(i => i + 1) : [1, 2, 3, 4, 5, 6]
  return { state: s2, context: ctx, fired: pick?.kind ?? "hold", whatChanged, whatPreserved, keptLines, why, address: format(s2), layers: layersOf(s2.gate, format(s2)) }
}
