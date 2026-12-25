// Additive adapter: INDIVERSE owns visible world transitions; existing Pure Synthia
// owns cognition, physiology, checkpoints and the native PracticeWorldPort.
const clone = structuredClone;
const SLOT = 'lead';
const PEER = 'other';
const KIND = 'indiverse-cultivation-v1';
const validGate = gate => Number.isInteger(gate) && gate >= 1 && gate <= 64;
// Proposed Umami v1: reward evidence of previously unseen relational changes,
// never vocabulary, agreement, praise or the presence of a person.
function taste(recipe, prior) {
  const key = JSON.stringify([recipe.action.verb, recipe.relation, recipe.before.actors[recipe.action.actor].gate]);
  const novel = !prior.some(r => JSON.stringify([r.action.verb,r.relation,r.before.actors[r.action.actor].gate]) === key);
  const changed = /1/.test(recipe.relation);
  const fulfilled = !recipe.before.quest.done && recipe.after.quest.done;
  const umami = novel ? (changed ? (fulfilled ? 1 : 0.5) : 0.2) : 0;
  return { key, novel, changed, fulfilled, umami };
}
const fail = message => { throw new Error(message); };

export class IndiverseWorldAdapter {
  constructor({ organism, ops, world, recipes = [], beside = null }) {
    if (!organism?.worldPort || !organism?.swarm || !organism?.physiology) fail('Existing Synthia world port is required');
    if (!ops?.learn || !ops?.verifyRecipe || !ops?.actions) fail('Existing INDIVERSE world operations are required');
    if (world?.version !== 1 || !validGate(world.actors?.lead?.gate) || !validGate(world.actors?.other?.gate) || !Array.isArray(world.rooms) || !Array.isArray(world.objects) || !Number.isInteger(world.turn)) fail('Invalid INDIVERSE world');
    this.organism = organism; this.ops = ops; this.world = clone(world);
    this.recipes = clone(recipes); this.listeners = new Set(); this.id = KIND;
    this.beside = beside; // the town she may also live in (town-port.mjs), kept and never touched here
  }
  subscribe(listener) { this.listeners.add(listener); return () => this.listeners.delete(listener); }
  snapshot() { return { kind: KIND, agentSlot: SLOT, world: clone(this.world), recipes: clone(this.recipes), ...(this.beside ? { beside: clone(this.beside) } : {}) }; }
  #observe(recipe) {
    const event = { id: recipe.id, type: 'indiverse.verified-action', source: KIND,
      gate: this.world.actors[recipe.action.actor].gate,
      summary: recipe.outcome, accepted: true,
      payload: { action: recipe.action, room: this.world.actors[recipe.action.actor].room, relation: recipe.relation } };
    for (const listener of this.listeners) listener(event);
  }
  #transition(action) {
    if (action.verb === 'talk') fail('Use a real utterance; scripted talk is not a cultivation experience.');
    if (!this.ops.actions(this.world, action.actor).some(a => a.verb === action.verb && a.target === action.target)) fail('Action is not reachable.');
    const recipe = this.ops.learn(this.world, action);
    if (!this.ops.verifyRecipe(recipe)) fail('World recipe verification failed.');
    const nourishment = taste(recipe, this.recipes);
    this.world = clone(recipe.after); this.recipes.push(clone(recipe));
    this.#observe(recipe);
    if (nourishment.umami > 0) {
      this.organism.physiology.metabolism.observationMade();
      this.organism.physiology.metabolism.satiate('understand', nourishment.umami * 0.05);
      this.organism.physiology.observeOutcome({ source: KIND, summary: recipe.outcome, address: { gate: this.world.actors[recipe.action.actor].gate }, accepted:true });
    }
    return { ok: true, recipe: clone(recipe), nourishment };
  }
  async applyAction(action) {
    if (action.actor !== 'synthia') fail('Only the bound Synthia identity may use this port.');
    return this.#transition({ actor: SLOT, verb: action.type, target: action.target });
  }
  humanAction(action) {
    if (action.actor !== PEER) fail('Human action must belong to the companion slot.');
    return this.#transition(action);
  }
  async save() {
    await this.organism.worldPort.pull();
    await this.organism.swarm.checkpoint('indiverse-cultivation');
  }
}

export class CultivationSession {
  constructor({ organism, ops }) { this.organism = organism; this.ops = ops; this.adapter = null; this.queue = Promise.resolve(); this.failed = false; }
  #serial(fn) { const next = this.queue.then(fn); this.queue = next.catch(() => {}); return next; }
  #state() {
    const state = this.organism.swarm.snapshot();
    return { attached: Boolean(this.adapter), identity: state.identity, processes: state.processCount, physiology: this.organism.physiology.context(), metabolism: this.organism.physiology.metabolism.snapshot(), worldPort: this.organism.worldPort.snapshot(), world: this.adapter?.snapshot() ?? null };
  }
  start({ world, consent }) { return this.#serial(async () => {
    if (consent !== true) fail('Explicit cultivation consent is required.');
    if (this.failed) fail('Session requires recovery after a persistence error.');
    if (this.adapter) return this.#state();
    const last = this.organism.worldPort.snapshot().externalSnapshot, town = last?.kind === 'indiverse-town-v1' ? { ...last, beside: undefined } : last?.beside ?? null;
    const saved = last?.kind === 'indiverse-town-v1' ? last.beside ?? null : last;
    const restored = saved?.kind === KIND ? saved : null;
    if (saved && !restored) fail('Another habitat already owns the saved world.');
    if (this.organism.worldPort.adapter) fail('Another habitat is already connected.');
    this.adapter = new IndiverseWorldAdapter({ organism: this.organism, ops: this.ops, world: restored?.world ?? world, recipes: restored?.recipes ?? [], beside: town });
    this.organism.worldPort.attach(this.adapter);
    try { await this.adapter.save(); } catch (err) { this.failed = true; throw err; }
    return this.#state();
  }); }
  step({ action, turn }) { return this.#serial(async () => {
    if (!this.adapter || this.failed) fail('No writable cultivation session.');
    if (turn !== this.adapter.world.turn) fail('Stale turn; reload the world before acting.');
    if (!action || ![SLOT, PEER].includes(action.actor) || typeof action.verb !== 'string' || typeof action.target !== 'string') fail('Invalid world action.');
    if (action.verb === 'talk') fail('Use a real utterance; scripted talk is not a cultivation experience.');
    if (!this.ops.actions(this.adapter.world, action.actor).some(a => a.verb === action.verb && a.target === action.target)) fail('Action is not reachable.');
    const result = action.actor === SLOT
      ? (await this.organism.worldPort.act({ actor: 'synthia', type: action.verb, target: action.target, reason: 'verified INDIVERSE practice action' })).result
      : this.adapter.humanAction(action);
    if (!result?.ok || !result.recipe) fail('World action did not complete.');
    try { await this.adapter.save(); } catch (err) { this.failed = true; throw err; }
    return { ...this.#state(), recipe: result.recipe, nourishment: result.nourishment };
  }); }
  utterance({ text, turn }) { return this.#serial(async () => {
    if (!this.adapter || this.failed) fail('No writable cultivation session.');
    if (turn !== this.adapter.world.turn) fail('Stale turn; reload the world before speaking.');
    if (typeof text !== 'string' || !text.trim() || text.length > 1000) fail('Supply an actual utterance, up to 1000 characters.');
    const w = this.adapter.world;
    if (w.actors.lead.room !== w.actors.other.room) fail('Both participants must be in the same room.');
    // The speech is supplied by the human, not a scripted response or fabricated reward.
    this.organism.physiology.observeInput(text.trim(), { address: { gate: w.actors.other.gate }, surface: 'indiverse-human-utterance' });
    w.turn++; w.history.push(`${w.actors.other.name}: ${text.trim()}`);
    try { await this.adapter.save(); } catch (err) { this.failed = true; throw err; }
    return this.#state();
  }); }
  stop() { return this.#serial(async () => { if (this.adapter) { await this.adapter.save(); this.organism.worldPort.detach(); this.adapter = null; } return this.#state(); }); }
  status() { return this.#serial(() => this.#state()); }
}
