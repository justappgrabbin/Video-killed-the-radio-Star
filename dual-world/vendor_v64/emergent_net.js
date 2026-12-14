// emergent_net.js — neural nets that GROW out of the swarm's own bonds (not imported, not pre-shaped).
// Correct connections only. Channels happen at EVERY level (Celestial), so a synapse forms per level where a channel
// exists between two units — and only there:
//   gate      — the two gates make one of the 36 channels (bhantugh_rules.json "channels")
//   line / color / tone — the values are in harmony: equal, or opposite trigram position (differ by 3)  (BHANTUGH §19)
//   base      — equal, or mirror pair (sum to 6)                                                     (BHANTUGH §19)
//   dimension — same dimension (BHANTUGH §19 counts dimension equality); optional, "depending on the matter"
// Each synapse remembers its level, so nets can grow at the gate level, the colour level, and so on, separately or
// together. Units with no channel at any level can fire together forever and never wire.
// Learning is Hebbian (units that fire together wire together) with decay (unused bonds fade):
//   w_ij += rate · a_i · a_j − decay · w_ij          a_i(next) = tanh(input_i + Σ_j w_ij · a_j)
// A net is a connected set of synapses above `alive`; each net is named by the channels it runs through, so the
// swarm's emergent behaviours can be read against the 36 channels. No trained weights, no outside model.
const h6 = (a, b) => a === b || Math.abs(a - b) === 3, hb = (a, b) => a === b || a + b === 6;

export function loadChannels(rules) {
  const ch = new Map();
  for (const [k, v] of Object.entries(rules.channels ?? {})) { const [a, b] = k.split("-").map(Number); ch.set(a < b ? `${a}-${b}` : `${b}-${a}`, { key: k, ...v }); }
  return ch;
}
export const channelOf = (channels, g1, g2) => channels.get(g1 < g2 ? `${g1}-${g2}` : `${g2}-${g1}`) ?? null;

/** every level at which A and B form a channel — the correct-connection rule */
export function channelsBetween(channels, A, B, { dimension = true } = {}) {
  const out = [];
  if (Number.isInteger(A.gate) && Number.isInteger(B.gate) && A.gate !== B.gate) { const c = channelOf(channels, A.gate, B.gate); if (c) out.push({ level: "gate", channel: c.key, name: c.name, circuit: c.circuit ?? null }); }
  for (const k of ["line", "color", "tone"]) if (A[k] != null && B[k] != null && h6(A[k], B[k])) out.push({ level: k, channel: `${k} ${A[k]}-${B[k]}`, name: A[k] === B[k] ? "resonance" : "opposite-trigram harmony" });
  if (A.base != null && B.base != null && hb(A.base, B.base)) out.push({ level: "base", channel: `base ${A.base}-${B.base}`, name: A.base === B.base ? "resonance" : "mirror" });
  if (dimension && A.dimension && A.dimension === B.dimension) out.push({ level: "dimension", channel: A.dimension, name: "same dimension" });
  return out;
}

export class EmergentNet {
  constructor(units, rules, { rate = 0.05, decay = 0.01, alive = 0.15, levels = null, dimension = true } = {}) {
    Object.assign(this, { units, rate, decay, alive, channels: loadChannels(rules), a: units.map(() => 0), syn: new Map() });
    for (let i = 0; i < units.length; i++) for (let j = i + 1; j < units.length; j++)
      for (const c of channelsBetween(this.channels, units[i], units[j], { dimension }))
        if (!levels || levels.includes(c.level)) this.syn.set(`${i}|${j}|${c.level}`, { i, j, w: 0, ...c });
  }
  /** one tick: inputs (array or {index: value}) drive activity; activity spreads along synapses; co-activity strengthens them */
  step(input = {}) {
    const ext = i => (Array.isArray(input) ? input[i] : input[i]) ?? 0, sum = this.a.map(() => 0);
    this.perPair ??= [...this.syn.values()].reduce((m, s) => m.set(`${s.i}|${s.j}`, (m.get(`${s.i}|${s.j}`) ?? 0) + 1), new Map());
    for (const s of this.syn.values()) { const k = this.perPair.get(`${s.i}|${s.j}`); sum[s.i] += s.w * this.a[s.j] / k; sum[s.j] += s.w * this.a[s.i] / k; }   // a pair's levels share one path (no runaway echo)
    this.a = this.a.map((_, i) => Math.tanh(ext(i) + sum[i]));
    for (const s of this.syn.values()) s.w = Math.min(1, Math.max(0, s.w + this.rate * this.a[s.i] * this.a[s.j] - this.decay * s.w));   // bounded: a bond cannot grow without limit
    return this.a;
  }
  /** the nets that have formed: connected groups of living synapses, named by their channels */
  nets() {
    const live = [...this.syn.values()].filter(s => s.w >= this.alive), parent = new Map(), find = x => parent.get(x) === x ? x : (parent.set(x, find(parent.get(x))), parent.get(x));
    for (const s of live) for (const x of [s.i, s.j]) if (!parent.has(x)) parent.set(x, x);
    for (const s of live) parent.set(find(s.i), find(s.j));
    const groups = new Map(); for (const s of live) { const r = find(s.i); if (!groups.has(r)) groups.set(r, { units: new Set(), channels: new Set(), levels: new Set(), synapses: 0, strength: 0 }); const g = groups.get(r); g.units.add(s.i).add(s.j); g.channels.add(s.level === "gate" ? s.name : s.channel); g.levels.add(s.level); g.synapses++; g.strength += s.w; }
    return [...groups.values()].map(g => ({ units: [...g.units], channels: [...g.channels], levels: [...g.levels], synapses: g.synapses, strength: +g.strength.toFixed(3) }));
  }
  possible() { return this.syn.size; }
  toJSON() { return { rate: this.rate, decay: this.decay, alive: this.alive, synapses: [...this.syn.values()].filter(s => s.w > 0) }; }
}
