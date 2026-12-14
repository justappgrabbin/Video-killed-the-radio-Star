// checks transition.js against the rules and the worked rows in the user's research document (§13, §17, §19)
import { start, next, layersOf, dimensionOf, substructure, format, FIELDS } from "../transition.js"
import { WHEEL } from "../address.js"
let ok = true, n = 0; const check = (name, c, x = "") => { n++; ok &&= !!c; if (!c || process.argv[2]) console.log(c ? "PASS" : "FAIL", name, x) }
// §13 rows (her table): binary, packs, stem, value, unicode, trigram sound/color
const rows = { 1: ["111111", "AAA", 63], 2: ["000000", "OOO", 0], 3: ["100010", "IOI", 17], 4: ["010001", "UOU", 34], 21: ["100101", "IUU", 41], 30: ["101101", "IAU", 45], 52: ["001001", "OIU", 36], 51: ["100100", "IUO", 9], 29: ["010010", "UOI", 18] }
for (const [g, [bin, stem, val]] of Object.entries(rows)) { const L = layersOf(+g); check(`§13 gate ${g}`, L.binary === bin && L.stem === stem && L.value === val, `${L.binary} ${L.stem} ${L.value}`) }
check("§13 gate 21 unicode", layersOf(21).unicode === "U+4DD4")
check("§13 gate 59 Dui/Qian sound+color", layersOf(10).trigrams.lower === "Dui" && layersOf(10).sound[0] === "chimes, bells, clanging")
// §17.0 counts: Being 46, Movement 8, Design 6, Evolution 3, Space 1
const cnt = {}; for (let g = 1; g <= 64; g++) cnt[dimensionOf(g)] = (cnt[dimensionOf(g)] || 0) + 1
check("§17.0 dimension-by-center counts", cnt.Being === 46 && cnt.Movement === 8 && cnt.Design === 6 && cnt.Evolution === 3 && cnt.Space === 1, JSON.stringify(cnt))
// §19 HD arithmetic: every gate's start gives 1.1.1.1, its end 6.6.6.5
let arith = true; WHEEL.forEach((g, k) => { const a = substructure(302 + k * 5.625 + 1e-9), b = substructure(302 + (k + 1) * 5.625 - 1e-7); if (!(a.gate === g && a.line === 1 && a.color === 1 && a.tone === 1 && a.base === 1 && b.line === 6 && b.color === 6 && b.tone === 6 && b.base === 5)) arith = false })
check("§19 every gate start 1.1.1.1 and end 6.6.6.5", arith)
// §19 demo row 0: Sun from 10.1° Aries → gate 21 line 1 color 4 tone 6 base 1, 10.6.0, arc 13
let { state, context } = start("Sun", 10.1, 1)
check("§19 demo start row", state.gate === 21 && state.line === 1 && state.color === 4 && state.tone === 6 && state.base === 1 && state.degree === 10 && state.minute === 6 && state.second === 0 && state.arc === 13, format(state))
// run a long trace and check the invariants the document's tests check
let carry = true, accept = true, spaceOK = true, fields = true, ticks = 0, kinds = new Set(), gates = new Set([state.gate]), prev = state, ctx = context
for (let i = 0; i < 365; i++) {
  const r = next(prev, ctx)
  if (!(r.state.line === prev.color && r.state.color === prev.tone && r.state.tone === prev.base)) carry = false
  if (r.address.split(".").length !== 13) fields = false
  if (r.fired !== "hold") { ticks++; kinds.add(r.fired); gates.add(r.state.gate)
    const d = [0,1,2,3,4,5].filter(k => !r.keptLines.includes(k + 1)).length
    if (r.fired === "line" && d !== 1) accept = false
    if (r.state.dimension === "Space" && !["Movement","Evolution","Being","Design"].every(x => ctx.dimsSeen.has(x) || r.context.dimsSeen.has(x))) spaceOK = false }
  if (r.context.tick !== ticks) carry = false
  prev = r.state; ctx = r.context
}
check("R2 carry every step + R6 ticks = fired moves", carry)
check("13 fields every step", fields)
check("R5 line moves are one-line neighbours", accept)
check("R8 Space only after the four", spaceOK)
check("all three mechanisms occur", kinds.has("transit") && kinds.has("klein") && kinds.has("line"), [...kinds].join(","))
check("visits most of the wheel in a year", gates.size >= 40, gates.size + " gates")
// determinism by seed
const run = s => { let a = start("Sun", 120.2, s), x = a.state, c = a.context, out = []; for (let i = 0; i < 50; i++) { const r = next(x, c); out.push(r.address); x = r.state; c = r.context } return out.join("|") }
check("determinism by seed", run(7) === run(7) && run(7) !== run(8))
console.log(ok ? "ALL PASS" : "SOME FAIL", n, "checks")
