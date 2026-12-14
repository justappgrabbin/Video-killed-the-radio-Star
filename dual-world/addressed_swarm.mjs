// addressed_swarm.mjs — the interface layer: the swarm reads and changes itself through the address.
// Brought in unchanged: vendor_address/ (address-engine.js, black-book-lexicon.js, zhouyi-lexicon.js).
// Rules, each tick, for every unit that fired and met another (the meet sign is the swarm's own: + pull, 0 contact, - push):
//   COLOR  (Personality External Color Book, Lesson Two): when the capture is not correct it "harmonizes the 1 to the 4,
//          the 2 to the 5". A push is a capture that was not correct -> the unit's color moves 3 (1<->4, 2<->5, 3<->6).
//          A pull or a contact holds the color (resonance).
//   LINES  (Ten Wings, Xiang, Rutt p.366; changeable lines 9/6, Rutt p.129): a line "matches" its partner 3 away when
//          the two differ. On a push, every line whose partner does NOT match is a changing line and flips;
//          the new six lines are a new hexagram, so the unit moves to that gate.            [MY CLOSEST UNDERSTANDING:
//          which lines change on a push — the sources give the matching rule and that 9/6 lines change, not which ones.]
//   XUGUA  (Wing 9, Rutt pp.449-453): "things cannot go on X for ever: therefore Y". A unit that has held one hexagram
//          for 13 ticks (one turn of the Tzolk'in tones the swarm already runs on) moves to the next in the received
//          order, carrying the Xugua reason.                                               [MY CLOSEST UNDERSTANDING: 13]
//   LEDGER every change is appended (history only grows) and logged with its undo, so the back button still works.
import { DynamicSwarm } from "./dynamic_swarm.mjs";
import { call } from "./primitives.mjs";
import { addressOf, WHEEL, WHEEL_START } from "./vendor_r65/address.js";
import { LINES, readSlot, Ledger, relation } from "./vendor_address/address-engine.js";
import { xuguaStep, TAGS } from "./vendor_address/zhouyi-lexicon.js";

const HOLD = 13;                                                   // closest understanding (see header)
const COLOR_W = 5.625 / 36;                                        // one color on the wheel
const KW_BY_LINES = Object.fromEntries(Object.entries(LINES).map(([k, v]) => [v, +k]));
const sig = v => { try { return JSON.stringify(v); } catch { return "?"; } };

export function changingLines(hex) {                                // lines whose 3-apart partner does not match
  const b = LINES[hex]; return [0, 1, 2, 3, 4, 5].filter(i => b[i] === b[(i + 3) % 6]);
}
export function flip(hex, lines) {
  const b = LINES[hex].split(""); for (const i of lines) b[i] = b[i] === "1" ? "0" : "1"; return KW_BY_LINES[b.join("")];
}

export class AddressedSwarm extends DynamicSwarm {
  constructor(opts = {}) {
    super(opts);
    this.ledger = new Ledger();
    this.sunGate = opts.sunGate ?? this.units[0]?.address.gate;    // the frame every reading starts from
    for (const u of this.units) { u.held = 0; this._read(u); }
  }
  _addUnit(prim, logged) { const u = super._addUnit(prim, logged); if (this.ledger) { u.held = 0; this._read(u); } return u; }
  _read(u) {                                                       // the unit's five readings and words, from its own address
    const slot = WHEEL.indexOf(u.address.gate), sun = WHEEL.indexOf(this.sunGate);
    u.reading = Object.fromEntries(["Movement", "Evolution", "Being", "Design", "Space"].map(d => [d, readSlot(d, slot, sun)]));
    u.word = TAGS[u.address.gate][1];
  }
  _readdress(u, lon, why, extra = {}) {
    const before = u.address, body = BODY(u), after = addressOf(body, lon);
    this._do(why + " " + u.id, () => { u.address = after; this._read(u); }, () => { u.address = before; this._read(u); });
    this.ledger.append({ t: this.t, unit: u.id, why, from: `${before.gate}.${before.line}.${before.color}`, to: `${after.gate}.${after.line}.${after.color}`, ...extra });
  }
  step() {
    const day = this.today(), fired = this.units.filter(u => u.tone === day.tone || u.sign === day.sign);
    const r = super.step();
    // the same meets the swarm just made, read per unit
    for (let i = 0; i + 1 < fired.length; i++) {
      const a = fired[i], b = fired[i + 1]; if (a.out === undefined || a.kind === b.kind) continue;
      let m; try { m = sig(call(b.kind, a.out)) === sig(a.out) ? 0 : 1; } catch { m = -1; }
      b.lastMeet = m;
      if (m < 0) {
        const c = b.address.color, shift = (c <= 3 ? 3 : -3) * COLOR_W;           // COLOR: 1<->4, 2<->5, 3<->6
        this._readdress(b, b.address.longitude + shift, "color", { relation: relation(c, c <= 3 ? c + 3 : c - 3).relation });
        const hex = b.address.gate, ch = changingLines(hex);                       // LINES
        if (ch.length) {
          const nhex = flip(hex, ch), off = (b.address.longitude - WHEEL_START - WHEEL.indexOf(hex) * 5.625);
          this._readdress(b, WHEEL_START + WHEEL.indexOf(nhex) * 5.625 + ((off % 5.625) + 5.625) % 5.625, "lines", { changing: ch.map(i => i + 1), becomes: TAGS[nhex][1] });
        }
        b.held = 0;
      }
    }
    for (const u of this.units) {                                                  // XUGUA
      if (++u.held < HOLD) continue;
      const s = xuguaStep(u.address.gate); u.held = 0; if (!s) continue;
      const off = ((u.address.longitude - WHEEL_START - WHEEL.indexOf(u.address.gate) * 5.625) % 5.625 + 5.625) % 5.625;
      this._readdress(u, WHEEL_START + WHEEL.indexOf(s.to) * 5.625 + off, "xugua", { because: s.because, becomes: s.becomes });
    }
    return r;
  }
}
const BODY = u => u.id % 13;
