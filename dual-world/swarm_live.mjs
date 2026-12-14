// swarm_live.mjs — stage 1: the FUNCTION layer of the autonomous swarm (Dec 5 2026).
// Runs on its own, tick by tick, with no outside input. Built from the user's pieces, brought in as they are:
//   primitives.mjs            — every unit holds one primitive (46 tested ones, language + music)
//   hexternary.mjs  cmp/mul   — ternary meeting: + pull, 0 contact, - push (Klein Table 2 sign multiplication)
//   vendor_v64/messy_world.js — MESSY as the world the swarm lives in (v64, unchanged): units + bonds become facts
// Rules, each one tick:
//   1 ACTIVATE  Tzolk'in: two wheels turning together, 13 and 20, neither influencing the other. A unit sits at
//               (tone, sign) by its place in the swarm; it fires when today's tone OR today's sign is its own.
//   2 ACT       a fired unit runs its primitive on its own material (its test inputs, taken in turn).
//   3 MEET      fired units meet in order of firing. a meets b: b runs on a's output.
//               runs and gives something new -> + (pull); gives back the same thing -> 0 (contact); fails -> - (push).
//   4 BOND      a pull between the same two kinds, repeated BOND_AT times, makes a bond (a then b).
//   5 GROW      a bond is tried as a new tool "a>b". THE GATE (fixed): kept only if it runs on every test input
//               (at least 2), its outputs are new (no existing primitive gives the same outputs on those inputs —
//               AmpliCI's rule: new only if the existing parts cannot explain it), and it is not identity.
//               Also: a's output must have the shape b takes (measured from b's own test inputs), and no
//               output may be empty. A kept tool becomes a primitive and new units can hold it (recursive: tools of tools).
//   6 SPLIT     a group (units joined by bonds) splits on a real difference that divides it (PacBio phaser rule):
//               the dimension its members sit in; both parts must reach the minimum size. Splits form a tree.
//   7 FEEL      per tick: valence = (pull - push) / meets, arousal = fired / units, control = runs ok / runs tried.
//   8 WORLD     everything is written into MESSY as facts; MESSY's own clock ticks.
//   BACK BUTTON every change is logged with its undo; undo(n) steps back one change at a time.
// Each unit's address: body = i mod 13, place = an equal share of the wheel per starting unit (grown units continue
// with the same step); every other field, dimension included, follows by the user's address.js. Chosen, not sourced (marked): BOND_AT = 3, MIN_GROUP = 2, unit count = one per primitive.
import { P, call } from "./primitives.mjs";
import { cmp } from "./hexternary.mjs";
import { MessyWorld } from "./vendor_v64/messy_world.js";
import { addressOf, WHEEL_START } from "./vendor_r65/address.js";
import { arrange } from "./dimensions.mjs";  // each dimension arranges the address in its own shape  // each unit's own 13-field ontological address

export const DIMS = ["Movement", "Evolution", "Being", "Design", "Space"];
const BOND_AT = 3, MIN_GROUP = 2;                                  // chosen
const sig = v => { try { return JSON.stringify(v); } catch { return "?"; } };

export class LiveSwarm {
  constructor({ seed = 23 } = {}) {
    this.t = 0; this.units = []; this.log = []; this.born = []; this.feel = []; this.splits = [];
    this.pairCount = new Map(); this.bondsByKind = new Set();
    this.world = new MessyWorld(seed);
    const kinds = [...P.values()].filter(p => !p.async && p.probes.length && p.probes.every(([i]) => typeof i !== "function"));
    this.wheelStep = 360 / kinds.length;                                   // each starting unit gets an equal share of the wheel
    kinds.forEach(p => this._addUnit(p.name, false));
  }
  // ---------- back button
  _do(label, fwd, back) { fwd(); this.log.push({ t: this.t, label, back }); }
  undo(n = 1) { for (let i = 0; i < n && this.log.length; i++) this.log.pop().back(); }

  _addUnit(prim, logged = true) {
    const i = this.units.length;
    const u = { id: i, kind: prim, tone: i % 13 + 1, sign: i % 20 + 1, address: addressOf(i % 13, WHEEL_START + i * this.wheelStep), /* equal shares of the wheel */ bonds: [], k: 0, out: undefined };
    u.shape = arrange(u.address);                                         // its dimension's own shape + the gate's reorder
    const fwd = () => this.units.push(u), back = () => this.units.splice(this.units.indexOf(u), 1);
    logged ? this._do("unit " + prim, fwd, back) : fwd();
    return u;
  }
  today() { return { tone: this.t % 13 + 1, sign: this.t % 20 + 1 }; }

  step() {
    const day = this.today(), fired = this.units.filter(u => u.tone === day.tone || u.sign === day.sign);
    let tried = 0, ok = 0, pull = 0, push = 0, contact = 0;
    // 2 ACT
    for (const u of fired) {
      const probes = P.get(u.kind)?.probes ?? []; if (!probes.length) continue;
      tried++; try { u.out = call(u.kind, probes[u.k++ % probes.length][0]); ok++; } catch { u.out = undefined; }
    }
    // 3 MEET (in order of firing)
    for (let i = 0; i + 1 < fired.length; i++) {
      const a = fired[i], b = fired[i + 1]; if (a.out === undefined || a.kind === b.kind) continue;
      let m; try { const r = call(b.kind, a.out); m = sig(r) === sig(a.out) ? 0 : 1; } catch { m = -1; }
      m > 0 ? pull++ : m < 0 ? push++ : contact++;
      if (m > 0) this._pull(a, b);
    }
    const meets = pull + push + contact;
    this.feel.push({ t: this.t, valence: meets ? (pull - push) / meets : 0, arousal: fired.length / this.units.length, control: tried ? ok / tried : 1 });
    this._split();
    this.world.tick({ units: this.units.map(u => ({ ...u, bonds: u.bonds.map(e => ({ ...e, visible: true })) })) });
    this.t++;
    return { day, fired: fired.length, pull, push, contact };
  }
  // 4 BOND + 5 GROW
  _pull(a, b) {
    const key = a.kind + ">" + b.kind, n = (this.pairCount.get(key) ?? 0) + 1;
    this._do("count " + key, () => this.pairCount.set(key, n), () => this.pairCount.set(key, n - 1));
    if (n === BOND_AT && !this.bondsByKind.has(key)) {
      const e = { a: a.id, b: b.id };
      this._do("bond " + key, () => { this.bondsByKind.add(key); a.bonds.push(e); b.bonds.push(e); },
        () => { this.bondsByKind.delete(key); a.bonds.splice(a.bonds.indexOf(e), 1); b.bonds.splice(b.bonds.indexOf(e), 1); });
      this._grow(a.kind, b.kind);
    }
  }
  gate(aKind, bKind) {
    const inputs = (P.get(aKind)?.probes ?? []).map(([i]) => i);
    if (inputs.length < 2) return { keep: false, why: "fewer than 2 test inputs" };
    // fit: what a gives must have the shape b actually takes (measured from b's own test inputs)
    const shape = v => v === null ? "null" : Array.isArray(v) ? "array" : typeof v;
    const takes = new Set((P.get(bKind)?.probes ?? []).map(([i]) => shape(i)));
    let mids; try { mids = inputs.map(x => call(aKind, x)); } catch { return { keep: false, why: "a does not run on every input" }; }
    if (!mids.every(m => takes.has(shape(m)))) return { keep: false, why: "a's output does not fit what b takes" };
    let outs; try { outs = inputs.map(x => call(bKind, call(aKind, x))); } catch (e) { return { keep: false, why: "does not run on every input" }; }
    if (outs.some(o => o === null || o === undefined || Number.isNaN(o))) return { keep: false, why: "gives no value" };
    const s = sig(outs);
    if (s === sig(inputs)) return { keep: false, why: "identity" };
    for (const p of P.values()) {
      if (p.async) continue; let o; try { o = sig(inputs.map(x => p.run(x))); } catch { continue; }
      if (o === s) return { keep: false, why: "already explained by " + p.name };
    }
    return { keep: true, inputs, outs };
  }
  _grow(aKind, bKind) {
    const name = aKind + ">" + bKind, g = this.gate(aKind, bKind);
    this.born.push({ t: this.t, name, ...g, inputs: undefined, outs: undefined });
    if (!g.keep || P.has(name)) return;
    const prim = { name, source: "grown by the swarm at t=" + this.t, run: x => call(bKind, call(aKind, x)), probes: g.inputs.map((x, i) => [x, g.outs[i]]) };
    this._do("grow " + name, () => P.set(name, prim), () => P.delete(name));
    this._addUnit(name);                                               // a unit can now hold the new tool
  }
  // 6 SPLIT (groups = units joined by bonds)
  groups() {
    const seen = new Set(), out = [];
    for (const u of this.units) {
      if (seen.has(u.id) || !u.bonds.length) continue;
      const g = [], q = [u]; seen.add(u.id);
      while (q.length) { const x = q.pop(); g.push(x); for (const e of x.bonds) { const o = this.units.find(v => v.id === (e.a === x.id ? e.b : e.a)); if (o && !seen.has(o.id)) { seen.add(o.id); q.push(o); } } }
      out.push(g);
    }
    return out;
  }
  _split() {
    for (const g of this.groups()) {
      const key = g.map(u => u.id).sort((a, b) => a - b).join(","); if (this.splits.some(s => s.group === key)) continue;
      for (const d of DIMS) {
        const has = g.filter(u => u.address.dimension === d), rest = g.filter(u => u.address.dimension !== d);
        if (has.length >= MIN_GROUP && rest.length >= MIN_GROUP) {
          const rec = { t: this.t, group: key, on: "dimension=" + d, parts: [has.map(u => u.id), rest.map(u => u.id)] };
          this._do("split " + key, () => this.splits.push(rec), () => this.splits.splice(this.splits.indexOf(rec), 1));
          break;
        }
      }
    }
  }
  run(ticks) { for (let i = 0; i < ticks; i++) this.step(); return this; }
  report() {
    const kept = this.born.filter(b => b.keep), f = this.feel.at(-1) ?? {};
    return { ticks: this.t, units: this.units.length, bonds: this.bondsByKind.size, toolsGrown: kept.map(b => b.name),
      rejected: this.born.filter(b => !b.keep).map(b => `${b.name}: ${b.why}`), groups: this.groups().length, splits: this.splits.length,
      feeling: f, worldFacts: this.world.k.active().length, changesLogged: this.log.length };
  }
}
