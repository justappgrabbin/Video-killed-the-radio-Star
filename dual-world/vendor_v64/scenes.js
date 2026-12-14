// scenes.js — the mechanism that lets the picture swarm morph in the moment AND keep what it learned.
// Taken from SAIDO (Hu et al., arXiv 2512.00539) and done without a neural net:
//
//   SAIDO                                         here
//   VLLM decides the scene, or "new scene"   →    the observed hexagram field's signature is matched against every
//                                                 stored scene (histogram agreement); best match above a threshold
//                                                 is that scene, otherwise a new scene is opened on the spot
//   one LoRA expert per scene, picked at     →    one stored cell field per scene; recognising the scene IS loading
//   once (no retraining to switch)                its field, so the swarm becomes it in the same frame
//   neuron importance I (Eq. 8)              →    per cell: how many visits its lines held unchanged
//   core neurons = top α quantile (Eq. 9)    →    core cells = top α of that count within the scene
//   non-core update freely (Eq. 14)          →    non-core cells take the new lines at once
//   core updates scaled 1/(1+e·Ī) (Eq. 12)   →    a core cell's line changes only after enough repeated visits
//                                                 showing it: needed = 1 + e·Ī (Ī = importance / scene's largest)
// Nothing is replayed and no scene overwrites another: each scene's field is its own.

const KEY = "synthia-scenes", ALPHA = 0.3, E = 3, SAME = 0.8

const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || "[]") } catch { return [] } }
const save = s => { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch {} }

// signature: share of cells per hexagram (64) and per coarse colour (8), and the grid's aspect
// plus WHERE the patterned (non-flat) cells are, on an 8×8 layout grid
export function signature(enc) {
  const h = new Array(72).fill(0), L = new Array(64).fill(0), n = enc.cells.length || 1
  let cols = 1, rows = 1; for (const c of enc.cells) { cols = Math.max(cols, c.cx + 1); rows = Math.max(rows, c.cy + 1) }
  let pat = 0
  for (const c of enc.cells) {
    const col = c.color; h[64 + (((col >> 11) & 1) << 2 | ((col >> 7) & 1) << 1 | ((col >> 3) & 1))]++
    if (c.hex !== 0 && c.hex !== 63) { h[c.hex]++; pat++; L[Math.floor(c.cy / rows * 8) * 8 + Math.floor(c.cx / cols * 8)]++ }
  }
  for (let i = 0; i < 64; i++) h[i] /= pat || 1
  for (let i = 64; i < 72; i++) h[i] /= n
  return { h, L: L.map(x => x / (pat || 1)), n: enc.cells.length }
}
const inter = (a, b, i0, i1) => { let s = 0; for (let i = i0; i < i1; i++) s += Math.min(a[i], b[i]); return s }
const similar = (a, b) => 0.35 * inter(a.h, b.h, 0, 64) + 0.15 * inter(a.h, b.h, 64, 72) + 0.4 * inter(a.L ?? [], b.L ?? [], 0, 64) + 0.1 * Math.min(a.n, b.n) / Math.max(a.n, b.n, 1)

// recognise: returns the scene this field is (known, with its cells), or a fresh one
export function recognise(enc, hint) {
  const scenes = load(), sig = signature(enc)
  let best = null, bs = 0
  for (const sc of scenes) { if (hint && sc.label && hint !== sc.label) continue; const v = similar(sig, sc.sig); if (v > bs) { bs = v; best = sc } }
  if (best && bs >= SAME) return { id: best.id, known: true, score: bs, cells: best.cells, label: best.label }
  return { id: "s" + (scenes.reduce((m, s) => Math.max(m, +s.id.slice(1) || 0), 0) + 1), known: false, score: bs, cells: {}, label: hint, sig }
}

// retain: write what the swarm became into its scene, protecting the cells that matter (SAIDO IDOM, as above)
export function retain(scene, parts, enc, hint) {
  const scenes = load(); let sc = scenes.find(s => s.id === scene.id)
  if (!sc) { sc = { id: scene.id, label: hint, sig: signature(enc), cells: {}, visits: 0 }; scenes.push(sc) }
  sc.visits++; sc.sig = signature(enc)
  const imps = Object.values(sc.cells).map(c => c[2]).sort((a, b) => a - b)
  const q = imps.length ? imps[Math.floor((1 - ALPHA) * (imps.length - 1))] : Infinity, top = imps.at(-1) || 1
  let kept = 0, learned = 0, waiting = 0
  for (const p of parts) {
    const old = sc.cells[p.cell] // [hex, color, importance, evidence]
    if (!old) { sc.cells[p.cell] = [p.want, p.wantColor, 0, 0]; learned++; continue }
    if (old[0] === p.want && old[1] === p.wantColor) { old[2]++; old[3] = 0; kept++; continue }
    const core = old[2] >= q && old[2] > 0
    if (!core) { old[0] = p.want; old[1] = p.wantColor; old[2] = 0; old[3] = 0; learned++; continue }
    old[3]++ // core: needs repeated evidence, more the more it has mattered
    if (old[3] >= 1 + E * old[2] / top) { old[0] = p.want; old[1] = p.wantColor; old[2] = Math.floor(old[2] / 2); old[3] = 0; learned++ } else waiting++
  }
  save(scenes)
  return { scene: sc.id, kept, learned, waiting, scenes: scenes.length }
}
