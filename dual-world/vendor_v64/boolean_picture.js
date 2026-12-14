// boolean_picture.js — the front swarm reconstructs a picture through Boolean vectors ("Little Miracles" spec §6:
// observe → reconstruct through Boolean vectors → compare → retain). No cutting, no copied pixels.
//
//   OBSERVE      the form's layout is read (boxes, borders, text runs) and drawn into a reference — that is looking.
//   ENCODE       the reference becomes a field of hexagrams: every cell is 2 columns × 3 rows of points, each point
//                light or dark → six lines → one 6-bit vector. Colour is its own Boolean vector: 4 bits per channel.
//   RECONSTRUCT  every particle starts as the hexagram of the swarm unit that carries it (its own gate's bits) and
//                changes one line at a time toward its cell — Klein's changing lines. Colour bits change the same way.
//   COMPARE      agreement = how many lines match = popcount(*ab), Klein's strong equivalence. 6 of 6 is home.
//   RETAIN       each finished cell is remembered (cell → code) so the same form comes back faster next time.
// What you see is the particles' own bits drawn as their six lines and colour. Underneath, the real element is the
// function swarm (buttons, typing); every change to it is re-observed and the particles rebuild what changed.

import { maskFromKingWen } from "./kingwen.js"
import { VectorFormation } from "./vectors.js"
import { recognise, retain } from "./scenes.js"

const star = (a, b) => ~(a ^ b) & 63                  // Klein: 1 where lines agree
const agree = (a, b) => { let x = star(a, b), n = 0; while (x) { n += x & 1; x >>= 1 } return n }

// OBSERVE: draw the element's own layout into an untainted canvas (boxes, borders, text) — reading it, not copying it
function observe(el, scale = 1) {
  const r = el.getBoundingClientRect(), W = Math.ceil(r.width * scale), H = Math.ceil(r.height * scale)
  const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d")
  const box = node => {
    const cs = getComputedStyle(node), b = node.getBoundingClientRect(), x = (b.left - r.left) * scale, y = (b.top - r.top) * scale, w = b.width * scale, h = b.height * scale
    const bg = cs.backgroundColor; if (bg && !/rgba\(0, 0, 0, 0\)|transparent/.test(bg)) { g.fillStyle = bg; g.fillRect(x, y, w, h) }
    const bw = parseFloat(cs.borderTopWidth) || 0; if (bw && cs.borderTopStyle !== "none") { g.strokeStyle = cs.borderTopColor; g.lineWidth = bw * scale; if (cs.borderTopStyle === "dashed") g.setLineDash([6 * scale, 4 * scale]); g.strokeRect(x + bw / 2, y + bw / 2, w - bw, h - bw); g.setLineDash([]) }
    if (/^(INPUT|TEXTAREA)$/.test(node.tagName) && node.type !== "file" && node.value) { g.fillStyle = cs.color; g.font = `${cs.fontWeight} ${parseFloat(cs.fontSize) * scale}px ${cs.fontFamily}`; g.textBaseline = "middle"; g.fillText(node.value, x + (parseFloat(cs.paddingLeft) || 6) * scale, y + h / 2) }
    for (const k of node.childNodes) {
      if (k.nodeType === 1) { if (getComputedStyle(k).display !== "none" && !k.hidden) box(k) }
      else if (k.nodeType === 3 && k.textContent.trim()) {
        const rg = document.createRange(); rg.selectNodeContents(k); const ks = getComputedStyle(node)
        g.fillStyle = ks.color; g.font = `${ks.fontWeight} ${parseFloat(ks.fontSize) * scale}px ${ks.fontFamily}`; g.textBaseline = "top"
        // one line box per rect; split the text across them by width
        const rects = [...rg.getClientRects()], words = k.textContent.trim().split(/\s+/); let wi = 0
        for (const t of rects) { let line = ""; while (wi < words.length && g.measureText(line + words[wi]).width <= (t.width + 2) * scale) line += words[wi++] + " "; g.fillText(line.trim(), (t.left - r.left) * scale, (t.top - r.top) * scale + 1) }
      }
    }
  }
  box(el)
  return { g, W, H, data: g.getImageData(0, 0, W, H).data }
}

// ENCODE: cells of 2×3 points → hexagram (top line first, as Klein writes them) + colour vector (RGB 4-4-4)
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

const flipToward = (a, b) => { const d = (a ^ b) & 63; if (!d) return a; for (let i = 5; i >= 0; i--) if (d & (1 << i)) return a ^ (1 << i); return a } // one changing line
// ---- Dec 13 2026: the rules from the sources (the two above are kept, unused) ----------------------------------
// LINES — a hexagram is built up line by line from the bottom (Rutt, Zhouyi p.128); a line "matches" its partner 3 away
// when they differ (Ten Wings, Xiang; Rutt p.366). Here bit 0 is the bottom line, bit 5 the top (as encode() writes).
// The line that changes first is the one whose change makes it match its partner; among those, the lowest.
export function wingsToward(a, b) {
  const d = (a ^ b) & 63; if (!d) return a
  const lines = [0, 1, 2, 3, 4, 5].filter(i => d & (1 << i))
  const makesMatch = i => { const n = a ^ (1 << i), j = i < 3 ? i + 3 : i - 3; return ((n >> i) & 1) !== ((n >> j) & 1) }
  const pick = lines.find(makesMatch) ?? lines[0]
  return a ^ (1 << pick)
}
// COLOUR — the six Colors (Personality External Color Book). A colour's number is its hue band, 1..6 around the wheel;
// near-grey colours take their band from lightness.                                   [MY CLOSEST UNDERSTANDING: the
// sources give six Colors and the 3-apart move, not which hue is which Color.]
export function colorBand(col) {
  const r = ((col >> 8) & 15) / 15, g = ((col >> 4) & 15) / 15, b = (col & 15) / 15, mx = Math.max(r, g, b), mn = Math.min(r, g, b)
  if (mx - mn < 0.15) return 1 + Math.min(5, Math.floor((r + g + b) / 3 * 6))
  let h = mx === r ? ((g - b) / (mx - mn)) % 6 : mx === g ? (b - r) / (mx - mn) + 2 : (r - g) / (mx - mn) + 4
  return 1 + (Math.floor((h < 0 ? h + 6 : h)) % 6)
}
// capture: same Color = resonance, captured whole; 3 apart = harmony, the particle's Color moves 3 ("harmonizes the 1 to
// the 4") and then captures; anything else = dissonance, the colour does not hold and only creeps (the old rule).
export function relationOf(a, b) { return a === b ? "resonance" : Math.abs(a - b) === 3 ? "harmony" : "dissonance" }
export function captureColor(p) {
  const want = colorBand(p.wantColor), rel = relationOf(p.band, want)
  if (rel === "dissonance") { p.color = nibbleToward(p.color, p.wantColor); return rel }
  if (rel === "harmony") p.band = want
  p.color = p.wantColor; return rel
}
const nibbleToward = (a, b) => { let out = 0; for (const s of [8, 4, 0]) { const x = (a >> s) & 15, y = (b >> s) & 15; out |= (x === y ? x : x + Math.sign(y - x)) << s } return out }

export function becomeBoolean(S, cv, stage, el, { law = "rigid", pt = 2, onSettled, memory } = {}) {
  stage.place(); stage.el.replaceChildren(el)
  Object.assign(el.style, { opacity: "0", pointerEvents: "auto", maxHeight: "100%", overflow: "auto" }) // the function swarm, underneath
  const over = document.createElement("canvas"); Object.assign(over.style, { position: "absolute", inset: "0", width: "100%", height: "100%", pointerEvents: "none" }); stage.el.append(over)
  const g = over.getContext("2d"), units = S.units.filter(u => !u.broken)
  let parts = [], form = null, enc = null, scene = null, lastRetain = null, alive = true, settled = false, rebuilt = 0
  const R = () => stage.el.getBoundingClientRect(), C = () => cv.getBoundingClientRect()
  const unitPx = u => { const c = C(), s = R(); return [c.left + c.width * (0.05 + 0.9 * u.x) - s.left, c.top + c.height * (0.05 + 0.9 * u.y) - s.top] }
  const remembered = memory ? (() => { try { return JSON.parse(localStorage.getItem(memory) || "{}") } catch { return {} } })() : {}
  function look() {
    enc = encode(observe(el), pt)
    // SCENE: which form is this? a known one is loaded whole (in the same frame); an unknown one opens a new scene
    scene = recognise(enc, memory)
    const s = R(), er = el.getBoundingClientRect(), ox = er.left - s.left, oy = er.top - s.top
    const byCell = new Map(parts.map(p => [p.cell, p]))
    const next = []
    for (const c of enc.cells) {
      const key = c.cx + "," + c.cy, tx = (ox + c.cx * enc.cw) / s.width, ty = (oy + c.cy * enc.ch) / s.height
      let p = byCell.get(key)
      if (!p) { // a new particle comes out of the nearest unit, carrying that unit's own hexagram
        let owner = units[0], bd = Infinity; const want = colorBand(c.color)
        for (const u of units) { const [ux, uy] = unitPx(u), rel = relationOf(u.address?.color ?? 1, want), d = ((ux / s.width - tx) ** 2 + (uy / s.height - ty) ** 2) * (rel === "resonance" ? 1 : rel === "harmony" ? 2 : 4); if (d < bd) { bd = d; owner = u } }
        const [ux, uy] = unitPx(owner), known = scene.known ? scene.cells[key] : null, start = known ?? remembered[key]
        // a known scene's particle is already what it was: it appears in place, carrying its stored lines
        p = { cell: key, owner, x: known ? tx : ux / s.width, y: known ? ty : uy / s.height, hex: start?.[0] ?? (maskFromKingWen(owner.address?.gate ?? 1) & 63), color: start?.[1] ?? 0x888, band: owner.address?.color ?? 1, captures: { resonance: 0, harmony: 0, dissonance: 0 } }
      } else if (scene.known && scene.cells[key]) { const k = scene.cells[key]; p.hex = k[0]; p.color = k[1] }
      p.target = { x: tx, y: ty }; p.want = c.hex; p.wantColor = c.color; next.push(p)
    }
    parts = next; form = new VectorFormation(parts, form?.kind ?? law); settled = false
  }
  let pending = false
  const relook = () => { if (!alive || pending) return; pending = true; setTimeout(() => { pending = false; if (alive) look() }, 120) }
  const mo = new MutationObserver(relook); mo.observe(el, { subtree: true, childList: true, characterData: true })
  el.addEventListener("input", relook, true)
  requestAnimationFrame(look)
  let frameNo = 0
  ;(function frame() {
    if (!alive || !el.isConnected) return
    const s = R(), dpr = devicePixelRatio || 1
    if (over.width !== Math.round(s.width * dpr)) { over.width = Math.round(s.width * dpr); over.height = Math.round(s.height * dpr) }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, s.width, s.height)
    if (form) {
      form.step(1 / 60); frameNo++
      let home = 0
      for (const p of parts) {
        const near = Math.hypot(p.x - p.target.x, p.y - p.target.y) < 0.02
        if (near && frameNo % 3 === 0) { if (p.hex !== p.want) { p.hex = wingsToward(p.hex, p.want); rebuilt++ } if (p.color !== p.wantColor) p.captures[captureColor(p)]++ }
        if (near && agree(p.hex, p.want) === 6 && p.color === p.wantColor) home++
        // draw the particle as what it is: six lines in its colour (a solid line = 1, two halves = 0 … as points)
        const x0 = p.x * s.width, y0 = p.y * s.height, w = pt, col = p.color
        g.fillStyle = `rgb(${((col >> 8) & 15) * 17},${((col >> 4) & 15) * 17},${(col & 15) * 17})`
        for (let i = 0; i < 6; i++) { const bit = (p.hex >> (5 - i)) & 1, row = Math.floor(i / 2), colm = i % 2
          if (bit) g.fillRect(x0 + colm * w, y0 + row * w, w, w) }
      }
      if (!settled && parts.length && home >= parts.length * 0.97) { settled = true
        if (memory) { const m = {}; for (const p of parts) m[p.cell] = [p.hex, p.color]; try { localStorage.setItem(memory, JSON.stringify(m)) } catch {} }
        lastRetain = retain(scene, parts, enc, memory)
        onSettled?.({ particles: parts.length, changes: rebuilt, captures: parts.reduce((t, p) => (t.resonance += p.captures.resonance, t.harmony += p.captures.harmony, t.dissonance += p.captures.dissonance, t), { resonance: 0, harmony: 0, dissonance: 0 }), scene: lastRetain.scene, known: scene.known, ...lastRetain }) }
    }
    requestAnimationFrame(frame)
  })()
  return { get particles() { return parts.length }, get law() { return form?.kind ?? law }, get scene() { return scene && { id: scene.id, known: scene.known, score: scene.score } }, get retained() { return lastRetain }, setLaw: k => { if (parts.length) form = new VectorFormation(parts, k) }, stop: () => { alive = false; mo.disconnect() },
    get agreement() { return parts.length ? parts.reduce((s, p) => s + agree(p.hex, p.want), 0) / (6 * parts.length) : 0 } }
}
