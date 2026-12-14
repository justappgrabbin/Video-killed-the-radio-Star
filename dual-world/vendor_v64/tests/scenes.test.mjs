// scene memory: a revisit loads instantly; core cells change only after repeated evidence; scenes never overwrite each other
const store = {}; globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => store[k] = v }
const { recognise, retain } = await import("../scenes.js")
const field = (n, f) => ({ cells: Array.from({ length: n }, (_, i) => ({ cx: i % 40, cy: Math.floor(i / 40), hex: f(i), color: 0x8af })) })
const parts = enc => enc.cells.map(c => ({ cell: c.cx + "," + c.cy, want: c.hex, wantColor: c.color }))
const A = field(400, i => (i * 7) % 62 + 1), B = field(300, i => (i * 13) % 61 + 2)
let ok = true; const check = (n, c) => { ok &&= c; console.log(c ? "PASS" : "FAIL", n) }
let s = recognise(A, "stats"); check("first sight is a new scene", !s.known); for (let v = 0; v < 5; v++) retain(recognise(A, "stats").known ? recognise(A, "stats") : s, parts(A), A, "stats")
s = recognise(B, "uploader"); check("a different form opens its own scene", !s.known); retain(s, parts(B), B, "uploader")
s = recognise(A, "stats"); check("revisit is recognised", s.known && s.id === "s1")
check("revisit carries every cell", Object.keys(s.cells).length === 400)
// one visit changes a well-used (core) cell and a never-confirmed one: core waits, free one learns
const A2 = { cells: A.cells.map((c, i) => i === 0 ? { ...c, hex: 5 } : c) }
let r = retain(recognise(A2, "stats"), parts(A2), A2, "stats"); check("core cell protected on first contrary visit", r.waiting === 1 && JSON.parse(store["synthia-scenes"])[0].cells["0,0"][0] !== 5)
for (let v = 0; v < 6; v++) r = retain(recognise(A2, "stats"), parts(A2), A2, "stats")
check("core cell learns after repeated evidence", JSON.parse(store["synthia-scenes"])[0].cells["0,0"][0] === 5)
check("the other scene was not touched", Object.keys(JSON.parse(store["synthia-scenes"])[1].cells).length === 300)
console.log(ok ? "ALL PASS" : "SOME FAIL")
