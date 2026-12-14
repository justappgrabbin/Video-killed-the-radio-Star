// become.js — the swarm becomes what is asked for, right away, made of swarm (Celestial, Apr–Nov 2026, repeated:
// "hey Synthia how's the business → boom, stats"; "I got new files → boom, the uploader"; "drop a file in and the
// swarm becomes that file"; "describe something new, Qwen writes it while the swarm moves, then it snaps into it").
//
// How: the real, working element is built first (an uploader that uploads, a chat that talks, numbers that are live).
// It is laid out invisibly over the swarm's canvas; its outline and its text are sampled into points; every free unit
// is given one of those points as its target, so the swarm flies into the shape at once. When enough units have
// arrived, the real element fades in where they stand. The units stay as its body. Back returns to the last form.
//
// Known forms are built here directly (no model needed). Anything else goes to the coder model (Qwen2.5-Coder 0.5B
// in the browser), which writes it; the swarm keeps moving while it writes, then becomes what it wrote.

const FORMS = [
  { kind: "slides", words: ["powerpoint", "presentation", "slides", "slide", "deck", "pptx", "present"] },
  { kind: "uploader", words: ["upload", "file", "files", "drop", "give you", "new files", "zip", "document"] },
  { kind: "stats", words: ["business", "how's", "how is", "stats", "numbers", "status", "doing", "report"] },
  { kind: "chat", words: ["talk", "chat", "speak", "conversation", "tell me", "ask you"] },
]
export function intentOf(text) {
  const t = String(text).toLowerCase()
  let best = null, score = 0
  for (const f of FORMS) { const s = f.words.filter(w => t.includes(w)).length; if (s > score) { score = s; best = f.kind } }
  return best ?? "new"
}

const css = (el, o) => (Object.assign(el.style, o), el)
const mk = (tag, o = {}, kids = []) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(o)) k === "style" ? css(e, v) : (e[k] = v); e.append(...kids); return e }
const panel = () => mk("div", { style: { background: "rgba(10,14,22,.55)", backdropFilter: "blur(1px)", border: "1px solid #3a4a66", borderRadius: "12px", padding: "14px", color: "#e6f0ff", font: "15px/1.4 system-ui,sans-serif", display: "grid", gap: "10px" } })

// Real, working forms ---------------------------------------------------------------------------
export function buildForm(kind, ctx) {
  const p = panel()
  if (kind === "uploader") {
    const zone = mk("label", { style: { border: "2px dashed #6b86b8", borderRadius: "10px", padding: "28px 12px", textAlign: "center", cursor: "pointer", display: "block" } },
      [mk("b", { textContent: "Drop files here, or tap to choose" }), mk("div", { textContent: "Files, zips, books, code — I'll read them.", style: { fontSize: "13px", color: "#9fb3d1", marginTop: "6px" } })])
    const input = mk("input", { type: "file", multiple: true, hidden: true }); zone.append(input)
    const out = mk("div", { style: { fontSize: "13px", color: "#cfe" } })
    const take = files => { if (!files?.length) return; out.textContent = `Taking ${files.length} file${files.length > 1 ? "s" : ""}…`; ctx.onFiles?.(files) }
    input.onchange = () => take(input.files)
    zone.ondragover = e => { e.preventDefault(); zone.style.borderColor = "#ff5c8a" }
    zone.ondragleave = () => zone.style.borderColor = "#6b86b8"
    zone.ondrop = e => { e.preventDefault(); zone.style.borderColor = "#6b86b8"; take(e.dataTransfer.files) }
    p.append(mk("b", { textContent: "Uploader", style: { fontSize: "18px" } }), zone, out)
  } else if (kind === "stats") {
    p.append(mk("b", { textContent: "How it's going", style: { fontSize: "18px" } }))
    const grid = mk("div", { style: { display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: "8px" } })
    const tile = (label, get) => { const v = mk("div", { style: { fontSize: "26px", fontWeight: "600" } }); const t = mk("div", { style: { background: "#132036", borderRadius: "8px", padding: "10px" } }, [v, mk("div", { textContent: label, style: { fontSize: "13px", color: "#9fb3d1" } })]); const upd = () => v.textContent = get(); upd(); return { t, upd } }
    const tiles = ctx.stats().map(([l, g]) => tile(l, g)); grid.append(...tiles.map(x => x.t)); p.append(grid)
    const iv = setInterval(() => { if (!p.isConnected) return clearInterval(iv); tiles.forEach(x => x.upd()) }, 1000)
  } else if (kind === "slides") {
    // a real slide viewer: give it a .pptx and it reads the slides out of the file itself (a .pptx is a zip of XML)
    const view = mk("div", { style: { minHeight: "180px", background: "#f7f9fc", color: "#111", borderRadius: "10px", padding: "18px", display: "grid", alignContent: "start", gap: "8px" } }, [mk("div", { textContent: "Drop a PowerPoint (.pptx) here, or tap Open.", style: { color: "#556" } })])
    const input = mk("input", { type: "file", accept: ".pptx", hidden: true })
    const open = mk("button", { textContent: "Open", style: { minHeight: "44px", borderRadius: "8px", padding: "0 14px" } }), prev = mk("button", { textContent: "◀", style: { minHeight: "44px", borderRadius: "8px" } }), next = mk("button", { textContent: "▶", style: { minHeight: "44px", borderRadius: "8px" } })
    const count = mk("span", { style: { fontSize: "13px", color: "#9fb3d1" } })
    let deck = [], i = 0
    const showSlide = () => { if (!deck.length) return; const sl = deck[i]; view.replaceChildren(mk("div", { textContent: sl.title || `Slide ${i + 1}`, style: { fontSize: "22px", fontWeight: "700" } }), ...sl.body.map(t => mk("div", { textContent: "• " + t }))); count.textContent = `${i + 1} / ${deck.length}` }
    const load = async f => { view.replaceChildren(mk("div", { textContent: "Reading " + f.name + "…" })); try { deck = await readPptx(f); i = 0; showSlide() } catch (e) { view.replaceChildren(mk("div", { textContent: "Couldn't read that file: " + e.message })) } }
    open.onclick = () => input.click(); input.onchange = () => input.files[0] && load(input.files[0])
    view.ondragover = e => e.preventDefault(); view.ondrop = e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) load(f) }
    prev.onclick = () => { if (i > 0) { i--; showSlide() } }; next.onclick = () => { if (i < deck.length - 1) { i++; showSlide() } }
    if (ctx.pptx) load(ctx.pptx)
    p.append(mk("b", { textContent: "Presentation", style: { fontSize: "18px" } }), view, mk("div", { style: { display: "flex", gap: "8px", alignItems: "center" } }, [open, prev, next, count, input]))
  } else if (kind === "chat") {
    const log = mk("div", { style: { minHeight: "120px", maxHeight: "260px", overflow: "auto", display: "grid", gap: "6px", fontSize: "14px" } })
    const say = (who, text) => log.append(mk("div", { textContent: text, style: { justifySelf: who === "me" ? "end" : "start", background: who === "me" ? "#24406b" : "#1a2638", borderRadius: "10px", padding: "6px 10px", maxWidth: "85%" } }))
    const box = mk("input", { placeholder: "Say something…", style: { font: "16px system-ui", padding: "10px", borderRadius: "8px", border: "1px solid #3a4a66", background: "#0d1522", color: "#e6f0ff" } })
    box.onkeydown = async e => { if (e.key !== "Enter" || !box.value.trim()) return; const q = box.value.trim(); box.value = ""; say("me", q); say("her", "…"); const r = await ctx.reply(q).catch(err => "I couldn't answer: " + err.message); log.lastChild.textContent = r; log.scrollTop = 1e9 }
    p.append(mk("b", { textContent: "Synthia", style: { fontSize: "18px" } }), log, box)
    setTimeout(() => box.focus(), 50)
  }
  return p
}

// A page the coder model wrote, run sealed (its scripts run, but it can't reach this page or the network's cookies)
export function sealedPage(html) {
  const f = mk("iframe", { sandbox: "allow-scripts allow-forms", srcdoc: html, title: "what Synthia built" })
  return css(f, { width: "100%", height: "100%", border: "0", borderRadius: "12px", background: "#fff" })
}

// The coder model, asleep until asked (Qwen2.5-Coder 0.5B Instruct, ONNX build for Transformers.js)
export function qwenCoder({ model = "onnx-community/Qwen2.5-Coder-0.5B-Instruct", cdn = "https://cdn.jsdelivr.net/npm/@huggingface/transformers" } = {}) {
  let gen = null
  return async (request, onStatus = () => {}) => {
    if (!gen) { onStatus("waking the coder…"); const { pipeline } = await import(cdn); const gpu = typeof navigator !== "undefined" && !!navigator.gpu
      gen = await pipeline("text-generation", model, gpu ? { dtype: "q4f16", device: "webgpu" } : { dtype: "q4" }) }
    onStatus("writing…")
    const messages = [{ role: "system", content: "You write one complete, self-contained HTML page with inline CSS and JavaScript. No external resources. Reply with only the HTML." },
      { role: "user", content: request }]
    const out = await gen(messages, { max_new_tokens: 900, do_sample: false })
    const text = String(out?.[0]?.generated_text?.at?.(-1)?.content ?? out?.[0]?.generated_text ?? "")
    const m = text.match(/<!DOCTYPE[\s\S]*<\/html>|<html[\s\S]*<\/html>/i)
    return m ? m[0] : `<!DOCTYPE html><html><body>${text.replace(/[<&]/g, c => c === "<" ? "&lt;" : "&amp;")}</body></html>`
  }
}

// Sample the element's outline and text into points, normalised to the swarm's 0..1 space
function pointsOf(el, cv, n) {
  const R = cv.getBoundingClientRect(), W = R.width * 0.9, H = R.height * 0.9, X0 = R.left + R.width * 0.05, Y0 = R.top + R.height * 0.05
  const rects = []
  const walk = node => {
    if (node.nodeType === 1) { const r = node.getBoundingClientRect(); if (r.width > 2 && r.height > 2) rects.push({ r, w: 1 }); for (const c of node.childNodes) walk(c) }
    else if (node.nodeType === 3 && node.textContent.trim()) { const rg = document.createRange(); rg.selectNodeContents(node); for (const r of rg.getClientRects()) rects.push({ r, w: 2, text: true }) }
  }
  walk(el)
  const per = []
  for (const { r, text } of rects) {
    if (text) { const k = Math.max(2, Math.round(r.width / 6)); for (let i = 0; i < k; i++) per.push([r.left + (i + 0.5) * r.width / k, r.top + r.height * (0.35 + 0.3 * (i % 2))]) }
    else { const P = 2 * (r.width + r.height), k = Math.max(4, Math.round(P / 14)); for (let i = 0; i < k; i++) { let d = i * P / k, x, y
      if (d < r.width) [x, y] = [r.left + d, r.top]; else if ((d -= r.width) < r.height) [x, y] = [r.right, r.top + d]; else if ((d -= r.height) < r.width) [x, y] = [r.right - d, r.bottom]; else [x, y] = [r.left, r.bottom - (d - r.width)]
      per.push([x, y]) } }
  }
  const pts = per.map(([x, y]) => ({ x: (x - X0) / W, y: (y - Y0) / H })).filter(p => p.x > -0.05 && p.x < 1.05 && p.y > -0.05 && p.y < 1.05)
  if (pts.length <= n) return pts
  const step = pts.length / n; return Array.from({ length: n }, (_, i) => pts[Math.floor(i * step)])
}

// The stage over the canvas where forms appear
export function makeStage(cv) {
  const st = mk("div", { style: { position: "absolute", pointerEvents: "none", zIndex: 5 } })
  document.body.append(st)
  const place = () => { const r = cv.getBoundingClientRect(); css(st, { left: r.left + scrollX + r.width * 0.08 + "px", top: r.top + scrollY + r.height * 0.08 + "px", width: r.width * 0.84 + "px", height: r.height * 0.84 + "px" }) }
  place(); addEventListener("resize", place); addEventListener("scroll", place, { passive: true })
  return { el: st, place }
}

// Become: give every free unit a point of the form; reveal the real element when the swarm has arrived.
export function become(S, cv, stage, el, { onSettled } = {}) {
  stage.place()
  stage.el.replaceChildren(el)
  css(el, { opacity: "0", transition: "opacity .45s", pointerEvents: "auto", maxHeight: "100%", overflow: "auto" })
  const units = S.units.filter(u => !u.broken) // quiet (latent) units come too: becoming uses the whole body
  for (const u of units) if (u.target?.form) u.target = null
  const pts = pointsOf(el, cv, units.length)
  // nearest-first assignment so each unit takes a point close to where it already is (the swarm flows, not teleports)
  const free = new Set(units)
  for (const p of pts) { let best = null, bd = Infinity; for (const u of free) { const d = (u.x - p.x) ** 2 + (u.y - p.y) ** 2; if (d < bd) { bd = d; best = u } } if (!best) break; best.target = { x: p.x, y: p.y, layer: 2, form: true }; free.delete(best) }
  const t0 = performance.now(), formUnits = units.filter(u => u.target?.form)
  const check = () => {
    if (!el.isConnected) return
    const arrived = formUnits.filter(u => Math.hypot(u.x - u.target.x, u.y - u.target.y) < 0.02).length
    if (arrived >= formUnits.length * 0.6 || performance.now() - t0 > 1400) { el.style.opacity = "1"; onSettled?.(); return }
    requestAnimationFrame(check)
  }
  requestAnimationFrame(check)
  return { units: formUnits.length, points: pts.length }
}

export function release(S, stage) { for (const u of S.units) if (u.target?.form) u.target = null; stage.el.replaceChildren() }

// Read a .pptx in the browser: it's a zip; each ppt/slides/slideN.xml holds that slide's text in <a:t> runs.
export async function readPptx(file) {
  const buf = new Uint8Array(await file.arrayBuffer()), dv = new DataView(buf.buffer)
  let eocd = -1; for (let i = buf.length - 22; i >= 0; i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break }
  if (eocd < 0) throw new Error("not a zip")
  const n = dv.getUint16(eocd + 10, true); let off = dv.getUint32(eocd + 16, true); const files = {}
  for (let k = 0; k < n; k++) {
    const method = dv.getUint16(off + 10, true), csize = dv.getUint32(off + 20, true), nl = dv.getUint16(off + 28, true), xl = dv.getUint16(off + 30, true), cl = dv.getUint16(off + 32, true), lo = dv.getUint32(off + 42, true)
    const name = new TextDecoder().decode(buf.subarray(off + 46, off + 46 + nl)); off += 46 + nl + xl + cl
    if (!/^ppt\/slides\/slide\d+\.xml$/.test(name)) continue
    const start = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true), data = buf.subarray(start, start + csize)
    const raw = method === 0 ? data : new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer())
    files[name] = new TextDecoder().decode(raw)
  }
  const slides = Object.keys(files).sort((a, b) => +a.match(/\d+/)[0] - +b.match(/\d+/)[0]).map(name => {
    const doc = new DOMParser().parseFromString(files[name], "application/xml")
    const paras = [...doc.getElementsByTagName("a:p")].map(p => [...p.getElementsByTagName("a:t")].map(t => t.textContent).join("")).filter(Boolean)
    return { title: paras[0] ?? "", body: paras.slice(1) }
  })
  if (!slides.length) throw new Error("no slides found")
  return slides
}

// ---------------------------------------------------------------------------------------------
// MADE OF SWARM. The form is not shown as a panel: its picture is cut into tiles, every tile is a particle owned by
// a swarm unit (formation size independent of the 65 units — each unit carries its share of tiles), and the
// particles fly from their unit to their place under the formation's law (vectors.js). What you see IS the swarm.
// The real element stays underneath, invisible, as the function swarm: taps and typing land on it, and every change
// is redrawn into the tiles at once, so the swarm shows what the function is doing.
// ---------------------------------------------------------------------------------------------
import { VectorFormation } from "./vectors.js"

// draw an element (inline-styled, as these forms are) into an image, through SVG <foreignObject>
function snapshot(el) {
  for (const i of el.querySelectorAll("input:not([type=file]),textarea")) if (i.getAttribute("value") !== i.value) i.setAttribute("value", i.value) // typed text shows in the picture
  const r = el.getBoundingClientRect(), w = Math.ceil(r.width), h = Math.ceil(r.height)
  const clone = el.cloneNode(true); clone.style.opacity = "1"; clone.style.margin = "0"
  const xml = new XMLSerializer().serializeToString(clone)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" style="width:${w}px;height:${h}px">${xml}</div></foreignObject></svg>`
  const img = new Image(); img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg)
  return new Promise(ok => { img.onload = () => ok({ img, w, h }); img.onerror = () => ok(null) })
}

export function becomeMadeOfSwarm(S, cv, stage, el, { law = "rigid", tile = 8, onSettled } = {}) {
  stage.place()
  stage.el.replaceChildren(el)
  Object.assign(el.style, { opacity: "0", pointerEvents: "auto", maxHeight: "100%", overflow: "auto" }) // the function swarm: invisible, live
  const over = Object.assign(document.createElement("canvas"), {}); Object.assign(over.style, { position: "absolute", inset: "0", width: "100%", height: "100%", pointerEvents: "none" })
  stage.el.append(over)
  const ctx2 = over.getContext("2d"), units = S.units.filter(u => !u.broken)
  let pic = null, parts = [], formation = null, alive = true, t0 = performance.now(), settled = false
  const R = () => stage.el.getBoundingClientRect(), C = () => cv.getBoundingClientRect()
  // a unit's position in the stage's pixel space (units live in the swarm canvas's 0..1 space, 5% margin)
  const unitPx = u => { const c = C(), s = R(); return [c.left + c.width * (0.05 + 0.9 * u.x) - s.left, c.top + c.height * (0.05 + 0.9 * u.y) - s.top] }
  async function build() {
    const shot = await snapshot(el); if (!shot) return
    pic = shot
    if (!parts.length) { // first time: cut into tiles; each tile is carried by the unit nearest its place
      const s = R(), er = el.getBoundingClientRect(), ox = er.left - s.left, oy = er.top - s.top
      for (let y = 0; y < shot.h; y += tile) for (let x = 0; x < shot.w; x += tile) {
        const gx = (ox + x) / s.width, gy = (oy + y) / s.height
        let owner = units[0], bd = Infinity
        for (const u of units) { const [ux, uy] = unitPx(u), d = (ux / s.width - gx) ** 2 + (uy / s.height - gy) ** 2; if (d < bd) { bd = d; owner = u } }
        const [ux, uy] = unitPx(owner)
        parts.push({ sx: x, sy: y, owner, x: ux / s.width, y: uy / s.height, target: { x: gx, y: gy } })
      }
      formation = new VectorFormation(parts, law)
    }
  }
  let pending = false, busy = false
  const redraw = () => { if (!alive || pending) return; pending = true; setTimeout(async () => { pending = false; if (busy) return redraw(); busy = true; await build(); busy = false }, 150) } // at most a few redraws a second
  const mo = new MutationObserver(ms => { if (ms.some(m => !(m.type === "attributes" && m.attributeName === "value"))) redraw() }); mo.observe(el, { subtree: true, childList: true, characterData: true, attributes: true })
  el.addEventListener("input", redraw, true)
  build()
  ;(function frame() {
    if (!alive || !el.isConnected) return
    const s = R(), dpr = devicePixelRatio || 1
    if (over.width !== Math.round(s.width * dpr)) { over.width = Math.round(s.width * dpr); over.height = Math.round(s.height * dpr) }
    ctx2.setTransform(dpr, 0, 0, dpr, 0, 0); ctx2.clearRect(0, 0, s.width, s.height)
    if (pic && formation) {
      formation.step(1 / 60)
      let arrived = 0
      for (const p of parts) {
        const px = p.x * s.width, py = p.y * s.height, d = Math.hypot(p.x - p.target.x, p.y - p.target.y)
        if (d < 0.004) arrived++
        ctx2.globalAlpha = 0.35 + 0.65 * Math.max(0, 1 - d * 6) // a tile in flight is a glowing particle; arriving, it becomes the picture
        ctx2.drawImage(pic.img, p.sx, p.sy, tile, tile, px, py, tile + 0.6, tile + 0.6)
      }
      ctx2.globalAlpha = 1
      if (!settled && (arrived > parts.length * 0.9 || performance.now() - t0 > 4000)) { settled = true; onSettled?.() }
    }
    requestAnimationFrame(frame)
  })()
  return { get particles() { return parts.length }, setLaw: k => { if (parts.length) formation = new VectorFormation(parts, k) }, get law() { return formation?.kind ?? law },
    stop: () => { alive = false; mo.disconnect() } }
}
