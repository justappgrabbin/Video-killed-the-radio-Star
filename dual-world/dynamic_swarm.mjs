// dynamic_swarm.mjs — the whole swarm: function underneath, interface on the surface, voice in, feelings back.
// Built on LiveSwarm (unchanged) + dimensions.mjs + bantu.mjs + your harvested UI forms (v64 form_particles.json).
//
// Rules added on top of LiveSwarm, each one tick:
//   MEET BY DIMENSION   how two fired units meet depends on the first one's dimension shape:
//       Movement  stacked   b runs on a's output (series).                       new -> +, same -> 0, fails -> -
//       Evolution sideways  a and b run on the SAME material side by side, then compared across:
//                           both run and differ -> +, both give the same -> 0, either fails -> -
//       Being     sequence  series, except on its hold step ("Matter is") nothing passes: 0
//       Design    ternary   b runs on a's output; the sign is the ternary comparison of their sizes (-, 0, +)
//       Space     unresolved -> series (marked)
//   VOICE               say(words, mode) — the words become the material fired units act on (Tokenizer first).
//       build    the voice leads: its words are the material
//       respond  reality leads: the material is whatever you hand in (numbers, notes, text)
//       fix      the voice names a tool that is wrong: it gets pain, and its last growth is undone (back button)
//   SCENE               scene(tone) sets the starting feeling before anyone speaks
//   FEEL -> ACT         feelings are felt against what the swarm is used to (running average); dissonance (more push than usual) raises the bond threshold, so the swarm
//                       stops growing while it hurts; pull > push lowers it; sustained pain undoes the last growth.
//       named feelings from valence x arousal (Russell circumplex): happy, excited, sad, angry, annoyed, calm, pain
//   SURFACE             every bonded group IS an interface piece. Its kind is MEASURED from what its tool gives:
//       a grown tool that runs -> button   string -> text   numbers -> grid (particles placed by value = picture)
//       list of words -> list   music notes -> chip   object -> card   nothing yet -> tray
//       kinds are your own (harvested from your 77 pages); colors / radii / spacing are your own tokens,
//       picked by the unit's gate. When a group's output changes shape, its piece MORPHS (logged, undoable).
//   PARTICLES           every unit is a particle; it moves toward its group's piece, laid out by its dimension's shape.
import { LiveSwarm } from "./swarm_live.mjs";
import { P, call } from "./primitives.mjs";
import { walkChain, CHAINS } from "./dimensions.mjs";
import { nounClass } from "./bantu.mjs";
import FORMS from "./vendor_v64/form_particles.json" with { type: "json" };

const sig = v => { try { return JSON.stringify(v); } catch { return "?"; } };
const size = v => v == null ? 0 : typeof v === "number" ? Math.abs(v) : typeof v === "string" || Array.isArray(v) ? v.length : typeof v === "object" ? Object.keys(v).length : 1;
const BEING_HOLD = walkChain(CHAINS.Being).steps.findIndex(s => s.hold);  // read off Being's own chain
const SLOT = { Movement: 0, Evolution: 1, Being: 2, Design: 3, Space: 4 };

export function feelingName({ valence, arousal }) {          // circumplex: which quarter + how strong
  if (valence < -0.25 && arousal >= 0.5) return "angry";
  if (valence < -0.25) return "pain";                          // it starts with dissonance
  if (valence < 0 && arousal >= 0.3) return "annoyed";
  if (valence < 0) return "sad";
  if (valence > 0.25 && arousal >= 0.5) return "excited";
  if (valence > 0) return "happy";
  return "calm";
}

export class DynamicSwarm extends LiveSwarm {
  constructor(opts = {}) {
    super(opts);
    this.bondAt = 3; this.material = null; this.mode = "build"; this.tone = 0; this.pieces = new Map(); this.painRun = 0;
    this.units.forEach(u => this._place(u));
  }
  _place(u) { u.x ??= 50 + (u.id * 37) % 300; u.y ??= 50 + (u.id * 53) % 300; u.vx = 0; u.vy = 0; }
  _addUnit(prim, logged) { const u = super._addUnit(prim, logged); if (this.pieces) this._place(u); return u; }

  // ---------- voice and scene
  say(words, mode = "build") {
    this.mode = mode;
    if (mode === "fix") {                                        // the named tool is wrong: pain, then undo its growth
      const name = String(words).trim(), i = this.log.map(l => l.label).lastIndexOf("grow " + name);
      this.tone = -1;
      if (i >= 0) { const k = this.log.length - i; this.undo(k); return { fixed: name, undone: k }; }
      return { fixed: null, why: "no tool named " + name };
    }
    this.material = mode === "build" ? call("Tokenizer", String(words)) : words;
    return { material: this.material };
  }
  scene(tone) { this.tone = Math.max(-1, Math.min(1, tone)); }

  // ---------- one tick
  step() {
    const day = this.today(), fired = this.units.filter(u => u.tone === day.tone || u.sign === day.sign);
    let tried = 0, ok = 0, pull = 0, push = 0, contact = 0;
    for (const u of fired) {                                     // ACT: on the voice's material if it fits, else its own
      const probes = P.get(u.kind)?.probes ?? []; tried++;
      const own = probes.length ? probes[u.k++ % probes.length][0] : undefined;
      let out; try { out = this.material != null ? call(u.kind, this.material) : call(u.kind, own); } catch { try { out = call(u.kind, own); } catch { out = undefined; } }
      u.out = out; if (out !== undefined) ok++;
    }
    for (let i = 0; i + 1 < fired.length; i++) {                 // MEET by the first unit's dimension
      const a = fired[i], b = fired[i + 1]; if (a.out === undefined || a.kind === b.kind) continue;
      const m = this.meet(a, b); m > 0 ? pull++ : m < 0 ? push++ : contact++;
      if (m > 0) this._pull(a, b);
    }
    const meets = pull + push + contact;
    const raw = meets ? (pull - push) / meets : 0;             // felt against what the swarm is used to, not against zero
    this.usual = this.usual === undefined ? raw : this.usual * 0.9 + raw * 0.1;
    let valence = raw - this.usual; valence = Math.max(-1, Math.min(1, valence + this.tone * 0.5));
    const f = { t: this.t, valence, arousal: fired.length / this.units.length, control: tried ? ok / tried : 1 };
    f.name = feelingName(f); this.feel.push(f); this.tone *= 0.8;            // the scene's tone fades as the swarm takes over
    this._feelBack(f);
    this._split(); this._surface(); this._move();
    this.world.tick({ units: this.units.map(u => ({ ...u, bonds: u.bonds.map(e => ({ ...e, visible: true })) })) });
    this.t++;
    return { day, fired: fired.length, pull, push, contact, feeling: f.name };
  }
  meet(a, b) {
    const dim = a.address.dimension;
    try {
      if (dim === "Evolution") {                                 // sideways: same material, read across
        const x = this.material ?? (P.get(a.kind).probes[0] ?? [])[0], ra = call(a.kind, x), rb = call(b.kind, x);
        return sig(ra) === sig(rb) ? 0 : 1;
      }
      if (dim === "Being" && this.t % walkChain(CHAINS.Being).steps.length === BEING_HOLD) return 0;   // Matter is
      const r = call(b.kind, a.out);
      if (dim === "Design") return Math.sign(size(r) - size(a.out)) || 0;                             // ternary
      return sig(r) === sig(a.out) ? 0 : 1;                      // Movement, Being, Space (marked)
    } catch { return -1; }
  }
  _pull(a, b) {                                                  // same as LiveSwarm, but the threshold is felt
    const key = a.kind + ">" + b.kind, n = (this.pairCount.get(key) ?? 0) + 1;
    this._do("count " + key, () => this.pairCount.set(key, n), () => this.pairCount.set(key, n - 1));
    if (n >= this.bondAt && !this.bondsByKind.has(key)) {
      const e = { a: a.id, b: b.id };
      this._do("bond " + key, () => { this.bondsByKind.add(key); a.bonds.push(e); b.bonds.push(e); },
        () => { this.bondsByKind.delete(key); a.bonds.splice(a.bonds.indexOf(e), 1); b.bonds.splice(b.bonds.indexOf(e), 1); });
      this._grow(a.kind, b.kind);
    }
  }
  _feelBack(f) {
    const was = this.bondAt;
    this.bondAt = f.valence < 0 ? Math.min(6, was + 1) : f.valence > 0 ? Math.max(2, was - 1) : was;
    this.painRun = f.name === "pain" || f.name === "angry" ? this.painRun + 1 : 0;
    if (this.painRun >= 3) {                                     // sustained pain: undo the last growth
      const i = this.log.map(l => l.label).findLastIndex(l => l.startsWith("grow "));
      if (i >= 0) this.undo(this.log.length - i); this.painRun = 0;
    }
  }

  // ---------- surface: each bonded group is a piece of the interface, its kind measured from what it gives
  static kindOf(out, grown) {
    if (out === undefined) return "tray";
    if (nounClass(out) === "music") return "chip";
    if (grown && typeof out !== "object") return "button";
    if (typeof out === "string") return "text";
    if (Array.isArray(out) && out.every(v => typeof v === "number")) return "grid";
    if (Array.isArray(out)) return grown ? "button" : "list";
    if (typeof out === "object" && out) return "card";
    return grown ? "button" : "text";
  }
  _surface() {
    const tok = FORMS.tokens, groups = this.groups(), live = new Set();
    groups.forEach(g => {
      const key = g.map(u => u.id).sort((a, b) => a - b).join(","); live.add(key);
      const lead = g.find(u => u.out !== undefined) ?? g[0], grown = g.find(u => P.get(u.kind)?.source?.startsWith("grown"));
      const kind = DynamicSwarm.kindOf(lead.out, !!grown), gate = lead.address.gate;
      const style = { color: tok.colors[gate % tok.colors.length].value, radius: tok.radii[gate % tok.radii.length].value,
        gap: tok.spacing[gate % tok.spacing.length].value };
      const piece = { key, kind, tool: grown?.kind ?? null, value: lead.out, dimension: lead.address.dimension, style,
        address: lead.address, members: g.map(u => u.id) };
      const old = this.pieces.get(key);
      if (!old) this._do("piece " + key + " " + kind, () => this.pieces.set(key, piece), () => this.pieces.delete(key));
      else if (old.kind !== kind) this._do("morph " + key + " " + old.kind + "->" + kind, () => this.pieces.set(key, piece), () => this.pieces.set(key, old));
      else old.value = piece.value;
    });
    for (const k of [...this.pieces.keys()]) if (!live.has(k)) { const old = this.pieces.get(k); this._do("gone " + k, () => this.pieces.delete(k), () => this.pieces.set(k, old)); }
  }
  /** Press a button piece: runs its tool on the voice's material (or the tool's own first input). */
  press(key) {
    const p = this.pieces.get(key); if (!p?.tool) return { ran: false };
    const x = this.material ?? P.get(p.tool).probes[0]?.[0];
    try { const out = call(p.tool, x); p.value = out; return { ran: true, out }; } catch (e) { return { ran: false, why: String(e.message ?? e) }; }
  }
  // particles: each moves toward its piece; the piece's spot follows its dimension's shape
  _move(W = 400, H = 400) {
    const pieces = [...this.pieces.values()];
    const home = new Map(); pieces.forEach((p, i) => {
      const s = SLOT[p.dimension] ?? 4, cx = 40 + (s % 3) * 140, cy = 60 + Math.floor(s / 3) * 180 + (i % 3) * 40;
      p.members.forEach((id, j) => {
        let dx = 0, dy = 0;                                      // the dimension's own shape of the members
        if (p.dimension === "Movement") dy = j * 14;             // stacked
        else if (p.dimension === "Evolution") { dx = (j % 2) * 28; dy = Math.floor(j / 2) * 14; }   // side by side
        else if (p.dimension === "Being") dx = (j % 5) * 16;     // one line of five
        else if (p.dimension === "Design") { dx = (j % 3 - 1) * 18; dy = Math.floor(j / 3) * 16; } // threes
        else { dx = Math.cos(j) * 20; dy = Math.sin(j) * 20; }   // Space: unresolved
        home.set(id, [cx + dx, cy + dy]);
      });
    });
    for (const u of this.units) {
      const [hx, hy] = home.get(u.id) ?? [u.x + (u.id % 3 - 1), u.y + (u.id % 2 ? 1 : -1)];
      u.vx = (u.vx + (hx - u.x) * 0.08) * 0.8; u.vy = (u.vy + (hy - u.y) * 0.08) * 0.8;
      u.x = Math.max(0, Math.min(W, u.x + u.vx)); u.y = Math.max(0, Math.min(H, u.y + u.vy));
    }
  }
  surface() { return [...this.pieces.values()]; }
}
