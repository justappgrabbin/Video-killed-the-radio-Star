// Eco-Simulator — JavaScript port of the simulation core (C#/Unity).
// Copyright (c) 2019 Brett Layman. Dual-licensed, see LICENSE.txt in this folder.
// This project derives from one or more projects with source code found at: https://github.com/BLayman/Artificial-Life-Simulator
// Ported from commit fa8af51c57f9007809b9c09fb4423e3b43d603ef, class by class; see PROVENANCE.md for the changes.

/** ResourceStore.cs — a resource lying on a piece of land */
export class ResourceStore {
  constructor(name, { amountStored = 0, maxAmount = 150, amountConsumedPerTimeUnit = 10, proportionExtracted = 0.4, renewalAmt = 0, clusterFactor = -1 } = {}) {
    Object.assign(this, { name, amountStored, maxAmount, amountConsumedPerTimeUnit, proportionExtracted, renewalAmt, clusterFactor }); }
  attemptConsumption(timeDedicated, creatureAbility, cStorageSpace) {
    const actualProportion = this.proportionExtracted * 2 ** creatureAbility;
    let amountToTake = timeDedicated * this.amountConsumedPerTimeUnit * actualProportion;
    if (amountToTake > cStorageSpace) amountToTake = cStorageSpace;
    if (amountToTake < this.amountStored) this.amountStored -= amountToTake;
    else { amountToTake = this.amountStored; this.amountStored = 0; }
    return amountToTake; }
  renewResource() { this.amountStored = Math.min(this.maxAmount, this.amountStored + this.renewalAmt); }
  renewClusterResource() { this.amountStored = Math.min(this.maxAmount, this.amountStored + (this.clusterFactor === -1 ? this.renewalAmt : this.renewalAmt * this.clusterFactor)); }
  getProportionStored() { return this.amountStored / this.maxAmount; }
}

/** Land.cs */
export class Land {
  constructor({ isDummy = false } = {}) { this.propertyDict = new Map(); this.creatureOn = null; this.isDummy = isDummy; }
  creatureIsOn() { return this.creatureOn !== null; }
  attemptResourceConsumption(key, time, ability, space) { const r = this.propertyDict.get(key); return r ? r.attemptConsumption(time, ability, space) : 0; }
  depositResource(res, amt) { const r = this.propertyDict.get(res); r.amountStored = Math.min(r.maxAmount, r.amountStored + amt); }
}

/** CreatureResource.cs — a resource inside a creature, and what having or lacking it does to health */
export class CreatureResource {
  constructor(name, { maxLevel = 100, currentLevel = 90, healthGain = 0, healthGainThreshold = 90, deficiencyHealthDrain = 0, deficiencyThreshold = 20, baseUsage = 1 } = {}) {
    Object.assign(this, { name, maxLevel, currentLevel, healthGain, healthGainThreshold, deficiencyHealthDrain, deficiencyThreshold, baseUsage }); }
  healthUpdate(creature) {
    if (this.currentLevel < this.deficiencyThreshold) creature.health -= this.deficiencyHealthDrain;
    if (this.currentLevel > this.healthGainThreshold) creature.health = Math.min(creature.maxHealth, creature.health + this.healthGain); }
  baseUseUpdate() { this.currentLevel = Math.max(0, this.currentLevel - this.baseUsage); }
}

/** Action.cs */
export class Action {
  constructor({ name, priority = 1, timeCost = 10, resourceCosts = {} } = {}) { Object.assign(this, { name, priority, timeCost, resourceCosts }); }
  isPossible() { return true; }
  enoughResources(c) { for (const r in this.resourceCosts) if (c.storedResources.get(r).currentLevel <= this.resourceCosts[r]) return false; return true; }
  spendTimeAndResources(c) { c.remainingTurnTime -= this.timeCost;
    for (const r in this.resourceCosts) { const s = c.storedResources.get(r); if (s.currentLevel > this.resourceCosts[r]) s.currentLevel -= this.resourceCosts[r]; } }
  performWrapper(c, eco) { this.spendTimeAndResources(c); this.perform(c, eco); }
}
/** ConsumeFromLand.cs */
export class ConsumeFromLand extends Action {
  constructor(o) { super(o); this.neighborIndex = o.neighborIndex ?? 0; this.resourceToConsume = o.resourceToConsume; }
  perform(c) { const land = c.neighborLands[this.neighborIndex]; if (land.isDummy) return 0;
    const cr = c.storedResources.get(this.resourceToConsume), space = cr.maxLevel - cr.currentLevel;
    const consumed = land.attemptResourceConsumption(this.resourceToConsume, this.timeCost, c.abilities.get(this.resourceToConsume) ?? 0, space);
    cr.currentLevel = space < consumed ? cr.maxLevel : cr.currentLevel + consumed; return consumed; }
}
/** Convert.cs */
export class Convert extends Action {
  constructor(o) { super(o); this.startResources = o.startResources; this.endResources = o.endResources; this.amtToProduce = o.amtToProduce; }
  perform(c) { let amt = this.amtToProduce;      // PROVENANCE change 1: local, so one full store does not lower it for good
    for (const k in this.endResources) { const r = c.storedResources.get(k), space = r.maxLevel - r.currentLevel; if (space < amt * this.endResources[k]) amt = space / this.endResources[k]; }
    let actual = amt;
    for (const k in this.startResources) { const need = this.startResources[k], stored = c.storedResources.get(k).currentLevel; if (stored < amt * need) actual = Math.min(actual, stored / need); }
    for (const k in this.startResources) c.storedResources.get(k).currentLevel -= this.startResources[k] * actual;
    for (const k in this.endResources) c.storedResources.get(k).currentLevel += this.endResources[k] * actual; return actual; }
}
/** Deposit.cs */
export class Deposit extends Action {
  constructor(o) { super(o); this.neighborIndex = o.neighborIndex ?? 0; this.resourceToDeposit = o.resourceToDeposit; this.amountToDeposit = o.amountToDeposit; }
  perform(c) { const land = c.neighborLands[this.neighborIndex]; if (land.isDummy) return 0; const r = c.storedResources.get(this.resourceToDeposit), amt = Math.min(r.currentLevel, this.amountToDeposit);
    r.currentLevel -= amt; land.depositResource(this.resourceToDeposit, amt); return amt; }
}
/** Attack.cs */
export class Attack extends Action {
  constructor(o) { super(o); this.victimSpecies = o.victimSpecies; this.baseResourceFractionTaken = o.baseResourceFractionTaken; this.backfireHealthLost = o.backfireHealthLost; }
  victims(c) { return c.neighborLands.filter(l => l.creatureIsOn() && l.creatureOn.species === this.victimSpecies).map(l => l.creatureOn); }
  isPossible(c) { return this.victims(c).length > 0; }
  perform(c, eco) { const vs = this.victims(c), v = vs[Math.floor(eco.rand() * vs.length)], att = c.abilities.get(v.species + "Attack") ?? 0, def = v.abilities.get(c.species + "Defense") ?? 0;
    const fraction = this.baseResourceFractionTaken * (att + 1) / (def + 1), backfire = Math.min(1, 2 ** def / 10);
    if (eco.rand() <= backfire) { c.health -= this.backfireHealthLost; return false; }
    for (const [k, r] of v.storedResources) { const mine = c.storedResources.get(k); if (!mine) continue; const taken = r.currentLevel * fraction; mine.currentLevel = Math.min(mine.maxLevel, mine.currentLevel + taken); r.currentLevel -= taken; } return true; }
}
/** MoveAction.cs — where the creature goes is the ecosystem's own map, so the ecosystem carries it out */
export const DIRECTIONS = { up: 1, down: 2, left: 3, right: 4 };
export class MoveAction extends Action { constructor(o) { super(o); this.direction = o.direction; } perform(c, eco) { return eco.move(c, DIRECTIONS[this.direction]); } }
/** ReproAction.cs — a child beside the parent, weights varied by the annealed deviation */
export class ReproAction extends Action { perform(c, eco) { return eco.reproduce(c); } }

export const logistic = x => 1 / (1 + Math.exp(-x));
/** Copier.normRand */
export const normRand = (sd, rand) => sd * Math.sqrt(-2 * Math.log(1 - rand())) * Math.sin(2 * Math.PI * (1 - rand()));

/** Network.cs + NonInputNode.cs — fully connected layers, a bias node first in the input layer, logistic activation.
 *  `sizes` counts the nodes without the bias. extra = weights kept for neighbours that may or may not be there. */
export class Network {
  constructor(name, sizes, rand, extra = 0) { this.name = name; this.sizes = sizes; const w = () => rand() * 2 - 1; this.w = [];
    for (let l = 1; l < sizes.length; l++) { const n = sizes[l - 1] + (l === 1 ? 1 : 0); this.w.push(Array.from({ length: sizes[l] }, () => Float64Array.from({ length: n }, w))); }
    this.extra = extra ? Array.from({ length: sizes[1] }, () => Float64Array.from({ length: extra }, w)) : null; }
  feedForward(input, more = null) { let v = [1, ...input];
    for (let l = 0; l < this.w.length; l++) v = this.w[l].map((ws, j) => { let s = 0; for (let i = 0; i < ws.length; i++) s += v[i] * ws[i]; if (l === 0 && more) for (let k = 0; k < more.length; k++) s += more[k] * this.extra[j][k]; return logistic(s); });
    return v; }
  /** Creature.addVariationToWeights */
  vary(sd, rand) { for (const L of this.w) for (const ws of L) for (let i = 0; i < ws.length; i++) ws[i] += normRand(sd, rand); if (this.extra) for (const ws of this.extra) for (let i = 0; i < ws.length; i++) ws[i] += normRand(sd, rand); }
  copy() { const n = Object.create(Network.prototype); Object.assign(n, this); n.w = this.w.map(L => L.map(x => x.slice())); n.extra = this.extra?.map(x => x.slice()) ?? null; return n; }
}

/** Creature.cs — one turn: sense → networks → queue by probability → perform what time and resources allow → health → use */
export class Creature {
  constructor({ species, phenotype, fullTurnTime = 100, health = 700, maxHealth = 1000, actionClearInterval = 3, actionClearSize = 10, mutationStandardDeviation = 1, annealMutationFraction = 0.95, baseMutationDeviation = 0.01 }) {
    Object.assign(this, { species, phenotype, fullTurnTime, health, maxHealth, actionClearInterval, actionClearSize, mutationStandardDeviation, annealMutationFraction, baseMutationDeviation });
    this.mutationDeviationCoefficient = 1; this.storedResources = new Map(); this.abilities = new Map(); this.actionPool = []; this.networks = null; this.actionQueue = []; this.actionClearCount = 0; this.neighborLands = []; this.remainingTurnTime = 0; }
  addNetworks(sensed, rand, hidden = 6) { const A = this.actionPool.length;       // EcoDemo2: externalNet, internalNet, phenotypeNet → one output net per action
    this.sensed = sensed; this.networks = { external: new Network("externalNet", [sensed.length * 5, hidden, A], rand), internal: new Network("internalNet", [sensed.length, hidden, A], rand),
      phenotype: new Network("phenotypeNet", [this.phenotype.length + 4, A], rand), out: this.actionPool.map(a => new Network("outNet_" + a.name, [2, 1], rand, 4)) }; }
  updateNets() { const N = this.networks, land = this.neighborLands;
    const ext = N.external.feedForward(this.sensed.flatMap(r => [0, 1, 2, 3, 4].map(i => land[i].isDummy ? 0 : land[i].propertyDict.get(r)?.getProportionStored() ?? 0)));
    const int = N.internal.feedForward(this.sensed.map(r => { const s = this.storedResources.get(r); return s.currentLevel / s.maxLevel; })), ph = [];
    for (let i = 1; i < 5; i++) if (land[i].creatureIsOn()) ph.push(N.phenotype.feedForward([...land[i].creatureOn.phenotype.map(Number), ...[1, 2, 3, 4].map(k => +(k === i))]));
    this.values = this.actionPool.map((_, k) => N.out[k].feedForward([ext[k], int[k]], ph.map(p => p[k]))[0]); return this.values; }
  addActionsToQueue(rand) { const temp = this.actionPool.filter((_, k) => rand() < this.values[k]);
    for (let left = temp.length; left > 0; left--) this.actionQueue.push(temp[Math.floor(rand() * left)]);      // drawn as in the source (a draw can repeat)
    this.actionQueue.sort((a, b) => a.priority - b.priority); }
  performActions(eco) { const next = [];
    for (const a of this.actionQueue) if (a.isPossible(this) && a.enoughResources(this)) { if (a.timeCost <= this.remainingTurnTime) a.performWrapper(this, eco); else next.push(a); }
    this.actionQueue = next; if (this.actionClearCount > this.actionClearInterval || next.length >= this.actionClearSize) { this.actionClearCount = 0; this.actionQueue = []; } this.actionClearCount++; }
  startTurn(eco) { this.remainingTurnTime = this.fullTurnTime; this.updateNets(); this.addActionsToQueue(eco.rand); this.performActions(eco);
    for (const r of this.storedResources.values()) r.healthUpdate(this); for (const r of this.storedResources.values()) r.baseUseUpdate(); }
  /** ReproAction exponentialDecay: the deviation used this time, shrinking toward the base */
  nextDeviation() { this.mutationDeviationCoefficient *= this.annealMutationFraction; return Math.max(this.baseMutationDeviation, this.mutationStandardDeviation * this.mutationDeviationCoefficient); }
  allNetworks() { const N = this.networks; return [N.external, N.internal, N.phenotype, ...N.out]; }
}
