// Synthia living in the town. Additive: world-port.mjs (the two-room practice) stays as it was. The town owns what happens;
// her own body (Pure Synthia, unchanged) owns what she makes of it. This file only carries verified happenings between them.
//   - Every deed of hers goes out through her own PracticeWorldPort, and comes back as something that really changed or did not.
//   - She is told only what reached her: what she did, what was done to her or beside her, and what somebody told her.
//   - Nothing here gives her a feeling, a reply or an opinion. Words to her come only from a person who typed them.
// The same code runs in the browser on a phone and in the Node residence.
const clone = structuredClone;
export const TOWN_KIND = 'indiverse-town-v1';
const fail = (m) => { throw new Error(m); };
const KEEP = 1000;

/** Umami, as proposed for the two rooms: evidence of something new, never praise, agreement or somebody's company.
 *  First time and nothing moved 0.2, first time and something changed 0.5, first time and it answered what the situation asked for 1, a repeat 0. */
export const keyOf = (x) => [x.gate, x.deed.verb, x.before, x.relation].join('|');
export function taste(e, lived) {
  const known = lived instanceof Set ? lived : new Set(lived.map(keyOf)), novel = !known.has(keyOf(e)), fulfilled = e.met.length > 0;
  return { novel, changed: e.changed, fulfilled, umami: !novel ? 0 : e.changed ? (fulfilled ? 1 : 0.5) : 0.2 };
}

export class TownAdapter {
  constructor({ organism, ops, life, her, you = null, lived = [], words = [], town = null, beside = null, known = null, count = 0 }) {
    if (!organism?.worldPort || !organism?.swarm || !organism?.physiology) fail('Existing Synthia world port is required');
    for (const k of ['begin', 'replay', 'experience', 'verify', 'decide', 'actions', 'same', 'who', 'design', 'asks']) if (typeof ops?.[k] !== 'function') fail('The town is missing ' + k);
    Object.assign(this, { organism, ops, her, you, id: TOWN_KIND, listeners: new Set(), pending: null });
    this.life = clone(life); this.lived = clone(lived); this.words = clone(words); this.beside = clone(beside); // what she has tasted is kept for good, though only the latest experiences are kept whole
    this.known = new Set(known ?? this.lived.map(keyOf)); this.count = Math.max(count, this.lived.length);
    this.town = town && town.turn === life.chosen.length ? clone(town) : ops.replay(life);
    if (ops.who(this.town, her).by !== 'synthia') fail('Synthia has no life in this town yet.');
  }
  subscribe(l) { this.listeners.add(l); return () => this.listeners.delete(l); }
  /** What is kept is the start and the choices. The town as it stands is there only so it opens quickly. */
  snapshot() { return { kind: TOWN_KIND, life: clone(this.life), her: this.her, you: this.you, lived: clone(this.lived), known: [...this.known], count: this.count, words: clone(this.words.slice(-KEEP)), town: clone(this.town), beside: clone(this.beside) }; }
  #tell(event) { for (const l of this.listeners) l(event); }
  /** Happenings of the last part of the day that reached her, other than her own deed. */
  reached() {
    const { town: t, her, ops } = this; // in the words the town's own writer told it in
    return t.last.map((h, i) => ({ ...h, gate: ops.design(ops.who(t, h.actor)).gate, summary: t.telling[i] || `${ops.who(t, h.actor).name}: ${h.verb}` })).filter((h) => (h.actor !== her || h.verb === 'trouble') && (h.target === her || h.by.includes(her)));
  }
  /** One part of the day with these choices. Her deed first, then the person's, then everybody else. */
  live(chosen) {
    const before = this.town, mine = chosen.find((d) => d.actor === this.her) ?? { actor: this.her, verb: 'wait' };
    const { town, experience } = this.ops.experience(before, chosen.length ? chosen : [mine], mine);
    if (!this.ops.verify(before, experience)) fail('That experience could not be lived again the same way.');
    const nourishment = taste(experience, this.known), body = this.organism.physiology;
    this.town = town; this.life.chosen.push(clone(chosen)); this.lived.push(clone(experience)); this.known.add(keyOf(experience)); this.count++; if (this.lived.length > KEEP) this.lived.shift();
    this.#tell({ id: experience.id, type: 'indiverse.town-deed', source: TOWN_KIND, gate: experience.gate, summary: experience.outcome, accepted: true, payload: { deed: experience.deed, before: experience.before, after: experience.after, relation: experience.relation, met: experience.met } });
    if (nourishment.umami > 0) {
      body.metabolism.observationMade(); body.metabolism.satiate('understand', nourishment.umami * 0.05);
      body.observeOutcome({ source: TOWN_KIND, summary: experience.outcome, address: { gate: experience.gate }, accepted: true });
    }
    const reached = this.reached(); for (const h of reached) this.#tell({ id: `${experience.id}-${h.turn}-${h.actor}-${h.verb}-${h.target ?? ''}`, type: 'indiverse.town-heard', source: TOWN_KIND, gate: h.gate, summary: h.summary, accepted: true, payload: { deed: { actor: h.actor, verb: h.verb, target: h.target }, place: h.place } });
    const cycle = body.tick(); // her own cycle, once for each part of the day
    return { ok: true, experience: clone(experience), nourishment, reached, initiation: cycle?.initiation ?? null };
  }
  async applyAction(a) {
    if (a.actor !== 'synthia') fail('Only the bound Synthia identity may use this port.');
    const deed = { actor: this.her, verb: a.type, ...(a.target ? { target: a.target } : {}), ...(a.payload?.about ? { about: a.payload.about } : {}) };
    const yours = this.pending; this.pending = null; return this.live([deed, ...(yours ? [yours] : [])]);
  }
  async save() { await this.organism.worldPort.pull(); await this.organism.swarm.checkpoint('indiverse-town'); }
}

export class TownSession {
  constructor({ organism, ops }) { Object.assign(this, { organism, ops, adapter: null, queue: Promise.resolve(), failed: false }); }
  #serial(fn) { const next = this.queue.then(fn); this.queue = next.catch(() => {}); return next; }
  #want() { return this.organism.physiology.context().felt?.dominantWant; }
  #state() {
    const s = this.organism.swarm.snapshot(), p = this.organism.physiology.context(), a = this.adapter;
    return { attached: Boolean(a), identity: s.identity, processes: s.processCount, felt: p.felt, observations: p.metrics.observationCount, filledGates: p.metrics.filledGates, dataHunger: this.organism.physiology.metabolism.snapshot().interoceptive.dataHunger, events: this.organism.worldPort.snapshot().eventCount, saved: this.saved(), ...(a ? { town: clone(a.town), life: clone(a.life), her: a.her, you: a.you, lived: clone(a.lived), count: a.count, words: clone(a.words), next: this.ops.decide(a.town, a.her, a.lived, this.#want()), asks: this.ops.asks(a.town, a.her) } : {}) };
  }
  /** Is there already a town she has lived in? */
  saved() { const x = this.organism.worldPort.snapshot().externalSnapshot, s = x?.kind === TOWN_KIND ? x : x?.beside?.kind === TOWN_KIND ? x.beside : null; return s ? { turn: s.life.chosen.length, lived: s.count ?? s.lived.length } : null; }
  #writable(turn) { if (!this.adapter) fail('Synthia is not in the town yet.'); if (this.failed) fail('Her last save did not work. Reconnect before going on.'); if (turn !== undefined && turn !== this.adapter.town.turn) fail('The town has moved on. Reload it before acting.'); }
  async #save() { try { await this.adapter.save(); } catch (e) { this.failed = true; throw e; } }
  /** With no life given she goes back to the town she was last in. With one, that town goes on from wherever it has got to: if it
   *  moved on without her she joins it there, and if it was taken back or is another town, she keeps all she has lived. */
  start({ life = null, her, you, consent }) { return this.#serial(async () => {
    if (consent !== true) fail('Explicit cultivation consent is required.'); if (this.adapter) return this.#state();
    if (this.organism.worldPort.adapter) fail('She is in another practice world. Save and leave that one first.');
    const x = this.organism.worldPort.snapshot().externalSnapshot, had = x?.kind === TOWN_KIND ? x : x?.beside?.kind === TOWN_KIND ? x.beside : null, other = x && x.kind !== TOWN_KIND ? { ...x, beside: undefined } : x?.beside ?? null;
    if (!life && !had) fail('There is no town for her to go back to.');
    const same = life && had && JSON.stringify(life.start) === JSON.stringify(had.life.start), short = same ? Math.min(life.chosen.length, had.life.chosen.length) : 0, along = same && JSON.stringify(life.chosen.slice(0, short)) === JSON.stringify(had.life.chosen.slice(0, short));
    if (had && (!life || (along && had.life.chosen.length >= life.chosen.length))) this.adapter = new TownAdapter({ organism: this.organism, ops: this.ops, ...had, beside: other });
    else this.adapter = new TownAdapter({ organism: this.organism, ops: this.ops, life, her, you, lived: had?.lived ?? [], known: had?.known ?? null, count: had?.count ?? 0, words: had?.words ?? [], beside: other });
    this.organism.worldPort.attach(this.adapter); this.failed = false; await this.#save(); return this.#state();
  }); }
  /** She does this, or, with no deed given, whatever she chooses herself. `yours` is what the person does in the same part of the day. */
  act({ deed, yours, turn }) { return this.#serial(async () => {
    this.#writable(turn); const a = this.adapter, choice = deed ? null : this.ops.decide(a.town, a.her, a.lived, this.#want()), d = deed ?? choice.deed;
    if (d.actor !== a.her) fail('That is not something Synthia is doing.'); const ok = (x) => this.ops.actions(a.town, x.actor).some((y) => this.ops.same(x, y)); if (!ok(d)) fail('That is not possible in the town right now.');
    if (yours) { if (yours.actor !== a.you) fail('That is not something you are doing.'); if (!ok(yours)) fail('You cannot do that right now.'); }
    a.pending = yours ?? null; const out = (await this.organism.worldPort.act({ actor: 'synthia', type: d.verb, target: d.target ?? null, payload: d.about ? { about: d.about } : null, reason: choice ? choice.why : 'chosen with her' })).result;
    if (!out?.ok) fail('It did not happen.'); await this.#save(); return { ...this.#state(), did: d, chose: choice, experience: out.experience, nourishment: out.nourishment, reached: out.reached, initiation: out.initiation };
  }); }
  /** Real words from a real person, when the two of them are in the same place. */
  speak({ text, turn }) { return this.#serial(async () => {
    this.#writable(turn); const a = this.adapter; if (typeof text !== 'string' || !text.trim() || text.length > 1000) fail('Say something, up to 1000 characters.');
    const me = a.you ? this.ops.who(a.town, a.you) : null, she = this.ops.who(a.town, a.her); if (me && me.place !== she.place) fail(`You are not where ${she.name} is.`);
    this.organism.physiology.observeInput(text.trim(), { address: { gate: me ? this.ops.design(me).gate : this.ops.design(she).gate }, surface: 'indiverse-human-utterance' });
    a.words.push({ turn: a.town.turn, from: a.you, text: text.trim() }); await this.#save(); return this.#state();
  }); }
  stop() { return this.#serial(async () => { if (this.adapter) { await this.#save(); this.organism.worldPort.detach(); this.adapter = null; } return this.#state(); }); }
  status() { return this.#serial(() => this.#state()); }
}
