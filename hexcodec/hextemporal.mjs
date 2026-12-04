// hextemporal.mjs — ORDER AS STATE, from the temporal logic gate the user shared (a then b != b then a).
// Each event changes the state, and a state can remove what a later event needed (the excision in the figure:
// b first cuts out a's site, so a later does nothing). Rules only: an event acts if its site is still there,
// and acting can remove other sites.
export class TemporalGate {
  /** rules: { [event]: { needs: site, removes: [sites], outputIfAlone, then: { [laterEvent]: output } } } */
  constructor(rules, sites) { this.rules = rules; this.sites = new Set(sites); this.history = []; this.output = null; }
  fire(e) {
    const r = this.rules[e]; if (!r || !this.sites.has(r.needs)) { this.history.push(e + "(no site)"); return this.output; }
    this.history.push(e);
    const prev = this.history.filter(h => !h.includes("(")).slice(0, -1);
    const before = prev[prev.length - 1];
    this.output = before && this.rules[before]?.then?.[e] !== undefined ? this.rules[before].then[e] : (prev.length ? this.output : r.outputIfAlone ?? null);
    for (const s of r.removes ?? []) this.sites.delete(s);
    return this.output;
  }
  get state() { return "S" + (this.history.filter(h => !h.includes("(")).join("") || "o"); }
}

/** The figure's gate: a only -> RFP, a then b -> GFP, b only -> none, b then a -> none (b removed a's site). */
export const figureGate = () => new TemporalGate({
  a: { needs: "attA", removes: ["attA"], outputIfAlone: "RFP", then: { b: "GFP" } },
  b: { needs: "attB", removes: ["attB", "attA"], outputIfAlone: null },
}, ["attA", "attB"]);
