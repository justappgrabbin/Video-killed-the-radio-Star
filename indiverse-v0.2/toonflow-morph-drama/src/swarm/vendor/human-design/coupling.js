// coupling.js — the swarm's channels as couplings. The mechanics are Eco-Simulator's (vendor/eco-simulator, Brett Layman):
// in its second demo one kind makes what the other needs and the other makes what the first needs, so each lives by the
// other. Here that pair is a CHANNEL:
//   every unit takes in its home dimension's own matter (the first word of that dimension's chain: Energy, Gravity, …),
//   turns it into its gate's product, and leaves it where it stands;
//   what it cannot make, and must have, is the product of the gate at the other end of its channel.
// So 36 channels are 36 couplings, and a unit is only well when its other half is near and well.
// What neighbours show each other (the simulator's phenotype bits) is the hexagram: the gate's six lines.
// Traits (traits.js) stay in charge of the unit: type and authority decide when it gets a full turn, diet decides how well
// it can take food in, sleep stops it.
// MY CLOSEST UNDERSTANDING, change freely: one cell is about one touch wide; a chart's units are the person, so they learn
// by trying a small change and keeping it only if they do better, instead of having children (ReproAction is ported, unused).
// They also do not die of hunger, so eating is free (in the demo it costs 1, and a creature at 0 can never eat again), and a
// move costs a tenth of the demo's because a step here is a tenth of a cell.
import { ConsumeFromLand, Convert, Deposit, MoveAction, Creature, CreatureResource, Land, ResourceStore } from "./vendor/eco-simulator/eco.js";
import { PARTNERS } from "./address.js";
import { KW_MASK } from "./kingwen.js";
import { rules } from "./resonance_rules.js";

export const COUPLING = { ON: true, CELLS: 16, HEALTH: 1.5 / 1000, TRIAL: 80, RENEW_EVERY: 50, REST_TIME: 30, SUPPLY: 6 };
const linesOf = g => Array.from({ length: 6 }, (_, i) => (KW_MASK[g - 1] >> i) & 1);
export const channelName = (a, b) => { const C = rules()?.channels ?? {}; return C[`${a}-${b}`] ? `${a}-${b}` : C[`${b}-${a}`] ? `${b}-${a}` : `${Math.min(a, b)}-${Math.max(a, b)}`; };

/** a gate can have more than one other end (10, 20, 34, 57): any of them answers the same need */
class TakeFromPartner extends ConsumeFromLand {
  constructor(o) { super(o); this.partners = o.partners; this.from = o.from; }
  perform(c, eco) { const land = c.neighborLands[0]; if (land.isDummy) return 0; let best = null; for (const g of this.partners) { const r = land.propertyDict.get("gate " + g); if (r && r.amountStored > (best?.amountStored ?? 0)) best = r; }
    if (!best) return 0; const s = c.storedResources.get("need"), got = best.attemptConsumption(this.timeCost, c.abilities.get("need") ?? 0, s.maxLevel - s.currentLevel); s.currentLevel += got;
    if (got > 0) eco.flowed(c, +best.name.slice(5), got); return got; }
}
class SenseLand extends Land {}      // the need is felt on the land as whatever partner product lies there (Coupling.look)

export class Coupling {
  constructor(S) { this.S = S; this.rand = S.rand; this.n = COUPLING.CELLS; this.flows = new Map(); this.dummy = new SenseLand({ isDummy: true }); this.t = 0;
    const D = rules()?.dimensions ?? {}; this.matter = Object.fromEntries(["Movement", "Evolution", "Being", "Design", "Space"].map(d => [d, D[d]?.chain?.[0] ?? d]));
    // each dimension's matter lies in clusters (MapEditor.addClusteredResource); the total renewed per unit is the
    // demo's times SUPPLY, because units here gather in about a sixth of the space instead of being spread over all of it
    const units = S.units.length || 1, cells = this.n * this.n, dims = Object.values(this.matter), amt = units * 3 * COUPLING.SUPPLY * COUPLING.RENEW_EVERY / (cells * 4);
    const seeds = dims.map(() => Array.from({ length: 5 }, () => [this.rand() * this.n, this.rand() * this.n]));
    this.map = Array.from({ length: cells }, (_, k) => { const L = new SenseLand(), x = k % this.n, y = (k / this.n) | 0;
      dims.forEach((m, i) => { const d = Math.min(...seeds[i].map(([a, b]) => Math.hypot(a - x, b - y))); L.propertyDict.set(m, new ResourceStore(m, { amountStored: 100, renewalAmt: amt, clusterFactor: Math.max(0.3, 1.8 - d * 0.3) })); }); return L; }); }
  cell(x, y) { const i = Math.min(this.n - 1, Math.max(0, Math.floor(x * this.n))), j = Math.min(this.n - 1, Math.max(0, Math.floor(y * this.n))); return j * this.n + i; }
  at(i, j) { return i < 0 || j < 0 || i >= this.n || j >= this.n ? this.dummy : this.map[j * this.n + i]; }
  /** give a unit its body in the ecosystem (EcoDemo2's numbers). Its gate here is the one it was born with: the page can move a
   *  unit's address later on, and what it makes and needs must not change under it */
  body(u) {
    const g = u.address.gate, own = "gate " + g, food = this.matter[u.traits.home] ?? this.matter[u.address.dimension] ?? this.matter.Being, partners = [...PARTNERS[g]];
    const c = new Creature({ species: own, phenotype: linesOf(g) }); c.unit = u; c.gate = g; c.food = food; c.own = own; c.partners = partners;
    c.storedResources.set(food, new CreatureResource(food, { healthGain: 1, healthGainThreshold: 50, deficiencyHealthDrain: 5, deficiencyThreshold: 20 }));
    c.storedResources.set(own, new CreatureResource(own, { currentLevel: 0 }));
    c.storedResources.set("need", new CreatureResource("need", { healthGain: 1, healthGainThreshold: 50, deficiencyHealthDrain: 1, deficiencyThreshold: 5 }));
    const cost = { [food]: 1 };
    c.actionPool = [new ConsumeFromLand({ name: "eat " + food, resourceToConsume: food }), new TakeFromPartner({ name: "take from " + partners.join("/"), partners, resourceToConsume: "need" }),
      new Convert({ name: `make ${own}`, resourceCosts: cost, startResources: { [food]: 1 }, endResources: { [own]: 10 }, amtToProduce: 5 }), new Deposit({ name: `leave ${own}`, resourceToDeposit: own, amountToDeposit: 10 }),
      ...["up", "down", "left", "right"].map(direction => new MoveAction({ name: "move " + direction, direction, resourceCosts: { [food]: 0.5 } }))];
    c.addNetworks([food, own, "need"], this.rand); u.eco = c; c.trial = { until: this.S.t + COUPLING.TRIAL * (1 + this.rand()), sum: 0, n: 0, best: null, kept: null }; return c; }
  /** the five lands a unit touches, who stands on them, and what of its need lies there */
  look(u, c) { const k = this.cell(u.x, u.y), i = k % this.n, j = (k / this.n) | 0; c.neighborLands = [this.at(i, j), this.at(i, j - 1), this.at(i, j + 1), this.at(i - 1, j), this.at(i + 1, j)];
    for (const L of c.neighborLands) { if (L.isDummy) continue; let best = 0; for (const g of c.partners) best = Math.max(best, L.propertyDict.get("gate " + g)?.amountStored ?? 0);
      let s = L.propertyDict.get("need"); if (!s) L.propertyDict.set("need", s = new ResourceStore("need")); s.amountStored = best;
      if (!L.propertyDict.has(c.own)) L.propertyDict.set(c.own, new ResourceStore(c.own, { proportionExtracted: 0.2 })); } }   // nothing of any gate is there until a unit makes it
  move(c, dir) { const d = [null, [0, -1], [0, 1], [-1, 0], [1, 0]][dir]; c.lean[0] += d[0]; c.lean[1] += d[1]; }
  flowed(c, gate, amt) { const k = channelName(c.gate, gate), f = this.flows.get(k) ?? { amount: 0, toward: {} }; f.amount += amt; f.toward[c.gate] = (f.toward[c.gate] ?? 0) + amt; this.flows.set(k, f);
    c.unit.life.fedBy = gate; c.unit.life.fedAt = this.S.t; c.unit.life.received = (c.unit.life.received ?? 0) + amt; c.unit.life.touched = this.S.t; }     // being fed by the other half is a touch
  /** once per swarm step */
  begin() { this.t++; this.standing = new Map(); for (const u of this.S.units) if (!u.broken && u.eco) { const k = this.cell(u.x, u.y); if (!this.standing.has(k)) this.standing.set(k, u.eco); }
    this.map.forEach((L, k) => { L.creatureOn = this.standing.get(k) ?? null; });      // renewed a little each step, as in Ecosystem.runSystem
    for (let k = this.t % COUPLING.RENEW_EVERY; k < this.map.length; k += COUPLING.RENEW_EVERY) for (const r of this.map[k].propertyDict.values()) if (r.renewalAmt > 0) r.renewClusterResource(); }
  /** one unit's turn; food (0..1) is how well its diet is met. Returns health gained and the way its nets lean. */
  turn(u, { ready, food }) {
    const c = u.eco ?? this.body(u); this.look(u, c); c.lean = [0, 0]; c.fullTurnTime = ready ? 100 : COUPLING.REST_TIME; const ability = food * 2 - 1; c.abilities.set(c.food, ability); c.abilities.set("need", ability);
    c.health = 500; c.startTurn(this); const gain = (c.health - 500) * COUPLING.HEALTH;
    this.learn(u, c); return { gain, lean: c.lean }; }
  /** experience: a small change to its nets is lived with for a while, and kept only if it went better */
  learn(u, c) { const T = c.trial, s = c.storedResources; T.sum += s.get("need").currentLevel / 100 + s.get(c.food).currentLevel / 100; T.n++; if (this.S.t < T.until) return;
    const score = T.sum / T.n; if (T.best === null || score >= T.best) { T.best = score; T.kept = c.allNetworks().map(n => n.copy()); T.won = (T.won ?? 0) + 1; }
    else { const [e, i, p, ...o] = T.kept.map(n => n.copy()); c.networks = { external: e, internal: i, phenotype: p, out: o }; T.best = T.best * 0.98 + score * 0.02; }   // conditions change, so an old best fades
    const sd = c.nextDeviation(); for (const n of c.allNetworks()) n.vary(sd * 0.3, this.rand); T.sum = T.n = 0; T.until = this.S.t + COUPLING.TRIAL; }
  /** hunger: the emptier a unit is, the harder it is drawn — to the land beside it with more of its own matter, and to any gate
   *  it can see that makes what it needs */
  hunger(u, all) { const c = u.eco; if (!c) return [0, 0]; let x = 0, y = 0; const lack = r => { const s = c.storedResources.get(r); return (1 - s.currentLevel / s.maxLevel) ** 2; };
    const here = c.neighborLands[0], amt = L => L.isDummy ? -1 : L.propertyDict.get(c.food).getProportionStored(); let best = 0, b = amt(here) + 0.02; for (let i = 1; i < 5; i++) if (amt(c.neighborLands[i]) > b) { b = amt(c.neighborLands[i]); best = i; }
    if (best) { const [a, o] = [null, [0, -1], [0, 1], [-1, 0], [1, 0]][best], k = lack(c.food) * 2; x += a * k; y += o * k; }
    const n = all.find(n => c.partners.includes(n.o.eco?.gate ?? n.o.address.gate)); if (n && n.d > 0.04) { const k = lack("need") * 1.5; x += (n.x - u.x) / n.d * k; y += (n.y - u.y) / n.d * k; }
    return [x, y]; }
  /** channels by how much passed through them, with whether it went both ways */
  strongest(n = 36) { return [...this.flows].map(([channel, f]) => ({ channel, amount: Math.round(f.amount), bothWays: Object.keys(f.toward).length > 1, name: rules()?.channels?.[channel]?.name ?? null })).sort((a, b) => b.amount - a.amount).slice(0, n); }
}
