// autoling_wiring.mjs — let the swarm learn each codebase's own way of wiring elements, with the user's AUTOLING
// reader (vendor_synthia/reading.js, unchanged). The code is the informant: what it repeats is grammar (frame),
// what it says once is a slot. Seeds come from what the AST reader already KNOWS is wired: the lines that wire those
// elements give the swarm its wiring patterns. Then, for an element the AST reader could not follow, the swarm asks
// "can I say this?" — if a line that mentions it has a wiring pattern the swarm holds, it is wired.
import { readFile, patternOf } from "./vendor_synthia/reading.js";

export function makeSwarm(n = 64) {
  const units = Array.from({ length: n }, (_, id) => ({ id, bonds: [] }));
  units.forEach((u, i) => u.bonds.push({ a: i, b: (i + 1) % n, strength: 0.8 }));   // a ring: contact only
  return { units };
}
const has = (l, id) => new RegExp(`(^|[^\\w-])${id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^\\w-]|$)`).test(l);   // whole id only
const linesOf = text => String(text).split(/\r?\n|(?<=[;{}])\s*/).map(s => s.trim()).filter(s => s.length > 3);

export class WiringGrammar {
  constructor() { this.S = makeSwarm(); this.wiring = new Map(); this.frame = new Set(); }   // wiring: kind -> pattern -> count
  read(js) { const r = readFile(this.S, { text: js }); for (const u of this.S.units) for (const t of u.grammar?.frame ?? []) this.frame.add(t); return r; }
  /** lines that touch an element the AST reader proved is wired give the wiring patterns */
  /** idsByKind: { "handles-click": Set(ids), "filled-by-code": Set(ids), ... } proven by the AST reader */
  seed(js, idsByKind) {
    const ls = linesOf(js);
    for (const [kind, ids] of Object.entries(idsByKind)) { const m = this.wiring.get(kind) ?? this.wiring.set(kind, new Map()).get(kind);
      for (const l of ls) for (const id of ids) if (has(l, id)) { const p = patternOf(l.replaceAll(id, " $ID$ "), this.frame); m.set(p, (m.get(p) ?? 0) + 1); } }
    // a pattern counts for a kind only if it is used for that kind more than for any other (so "read" lines do not pass as "handles")
  }
  kindOf(p) { let best = null, bc = 0, total = 0; for (const [k, m] of this.wiring) { const c = m.get(p) ?? 0; total += c; if (c > bc) { bc = c; best = k; } } return bc >= 2 && bc / total > 0.5 ? best : null; }
  /** can the swarm say a line that wires this element? (pattern held at least twice) */
  /** does a line in this code wire the element for THIS kind of link? */
  wires(js, id, kind) {
    for (const l of linesOf(js)) if (has(l, id)) { const p = patternOf(l.replaceAll(id, " $ID$ "), this.frame); if (this.kindOf(p) === kind) return { yes: true, line: l.slice(0, 120), pattern: p }; }
    return { yes: false };
  }
}
