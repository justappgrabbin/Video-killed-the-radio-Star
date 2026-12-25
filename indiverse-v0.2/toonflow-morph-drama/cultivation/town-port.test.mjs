// Synthia's real body (Pure Synthia, unchanged) living in the real town. Run: npm run test:synthia with SYNTHIA_HOME set.
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCultivationHost } from './local-host.mjs';
import { taste } from './town-port.mjs';
registerHooks({
  resolve(specifier, context, nextResolve) { try { return nextResolve(specifier, context); } catch (error) { if (!specifier.startsWith('.')) throw error; for (const ext of ['.ts', '.js', '.mjs']) { try { return nextResolve(specifier + ext, context); } catch {} } throw error; } },
  load(url, context, nextLoad) { if (url.endsWith('.json')) return { format: 'module', source: 'export default ' + readFileSync(fileURLToPath(url), 'utf8'), shortCircuit: true }; return nextLoad(url, context); },
});
const townOps = await import('../src/town/town.ts'), ops = await import('../src/interactive/world.ts');
await townOps.open();
const sourceDir = process.env.SYNTHIA_HOME, names = ['Synthia', 'You', 'Mei', 'Jonah', 'Ada', 'Rook'];
const start = (seed = 7) => ({ seed, since: '2026-12-25', people: names.map((name, i) => ({ id: `p${i}`, name, by: i ? (i === 1 ? 'you' : 'self') : 'synthia', birth: { date: `19${60 + i * 6}-0${1 + i}-1${i}`, time: `0${i + 2}:15`, zone: 'UTC' } })) });
const life = (seed) => ({ start: start(seed), chosen: [] });

test('her real body lives in the town, remembers it, and is never handed words nobody typed', async () => {
  assert.ok(sourceDir, 'Set SYNTHIA_HOME to the preserved v0.5.8 source'); const stateDir = await mkdtemp(join(tmpdir(), 'town-body-'));
  try {
    const host = createCultivationHost({ ops, townOps, sourceDir, stateDir });
    assert.equal((await host('town-status')).attached, false);
    await assert.rejects(host('town-start', { life: life(), her: 'p0', you: 'p1' }), /consent/);
    await assert.rejects(host('town-act', { turn: 0 }), /not in the town/);
    await assert.rejects(host('town-start', { life: life(), her: 'p2', you: 'p1', consent: true }), /no life in this town/);
    const s0 = await host('town-start', { life: life(), her: 'p0', you: 'p1', consent: true });
    assert.equal(s0.attached, true); assert.ok(s0.processes >= 47); assert.ok(s0.felt); assert.ok(s0.next.why);
    await assert.rejects(host('town-act', { turn: 4 }), /moved on/);
    await assert.rejects(host('town-act', { turn: 0, deed: { actor: 'p2', verb: 'eat' } }), /not something Synthia/);
    await assert.rejects(host('town-act', { turn: 0, yours: { actor: 'p2', verb: 'eat' } }), /not something you/);
    let s = s0, umami = 0, reached = 0; const did = new Set(), t0 = performance.now();
    for (let i = 0; i < 40; i++) { const at = s.town.turn; s = await host('town-act', { turn: at, ...(i === 3 ? { yours: { actor: 'p1', verb: 'wait' } } : {}) }); assert.equal(s.town.turn, at + 1); assert.equal(s.did.actor, 'p0'); umami += s.nourishment.umami; reached += s.reached.length; did.add(s.did.verb); }
    const each = (performance.now() - t0) / 40;
    assert.ok(umami > 1, `she was fed ${umami}`); assert.ok(reached > 0, 'others reached her'); assert.ok(did.size >= 4, [...did].join()); assert.equal(s.lived.length, 40);
    assert.ok(s.observations > s0.observations, 'it went into her own memory'); assert.ok(s.events >= s0.events + 40, 'every deed went through her own world port');
    assert.equal(JSON.stringify(townOps.replay(s.life)), JSON.stringify(s.town), 'the town can be made again from her choices');
    // real words
    const me = s.town.people[1], she = s.town.people[0];
    if (me.place !== she.place) { await assert.rejects(host('town-speak', { turn: s.town.turn, text: 'Hello Synthia' }), /not where/); s = await host('town-act', { turn: s.town.turn, deed: { actor: 'p0', verb: 'go', target: me.place } }); }
    const w = await host('town-speak', { turn: s.town.turn, text: 'Hello Synthia, how was your walk?' }); assert.equal(w.words.length, 1); assert.ok(w.observations > s.observations); await assert.rejects(host('town-speak', { turn: s.town.turn, text: '  ' }), /Say something/);
    // one body, two practice worlds: one at a time, and neither is lost to the other
    const actor = (id, name, gate) => ({ id, name, gate, room: 'scene', motivation: 'practice', trust: 0, tension: 0 }), world = { version: 1, title: 'Practice', seed: 81, gate: 6, line: 4, rooms: [{ id: 'scene', name: 'Classroom' }, { id: 'quiet', name: 'Quiet room' }], actors: { lead: actor('lead', 'Synthia', 6), other: actor('other', 'Human companion', 59) }, objects: [{ id: 'book', name: 'book', parent: 'scene', portable: true }], quest: { object: 'book', recipient: 'other', done: false }, turn: 0, history: [] };
    await assert.rejects(host('start', { world, consent: true })); await host('town-stop');
    await host('start', { world, consent: true }); await host('step', { turn: 0, action: { actor: 'lead', verb: 'get', target: 'book' } }); assert.equal((await host('town-status')).saved.turn, w.town.turn); await assert.rejects(host('town-start', { life: life(), her: 'p0', consent: true }), /another practice world/); await host('stop');
    // a new process, the same her
    const again = createCultivationHost({ ops, townOps, sourceDir, stateDir }), back = await again('town-status', { open: true }); assert.deepEqual(back.saved, { turn: w.town.turn, lived: w.lived.length }); assert.ok(back.observations >= w.observations, `${back.observations} ${w.observations}`);
    const r = await again('town-start', { her: 'p0', you: 'p1', consent: true }); assert.equal(JSON.stringify(r.town), JSON.stringify(w.town)); assert.equal(r.words[0].text, 'Hello Synthia, how was your walk?'); const rNow = await again('town-act', { turn: r.town.turn }); await again('town-stop');
    const rooms = await again('start', { world, consent: true }); assert.equal(rooms.world.recipes.length, 1, 'the two rooms were kept too'); await again('stop');
    const on = { ...rNow.life, chosen: [...rNow.life.chosen, [{ actor: 'p0', verb: 'wait' }]] }, g = await again('town-start', { life: on, her: 'p0', you: 'p1', consent: true }); assert.equal(g.town.turn, on.chosen.length, 'she joins a town that moved on without her'); await again('town-stop');
    const u = await again('town-start', { life: { ...on, chosen: [[{ actor: 'p1', verb: 'wait' }]] }, her: 'p0', you: 'p1', consent: true }); assert.equal(u.town.turn, 1, 'a town that was taken back stays taken back'); assert.equal(u.lived.length, g.lived.length); await again('town-stop');
    const f = await again('town-start', { life: life(99), her: 'p0', you: 'p1', consent: true }); assert.equal(f.town.turn, 0); assert.ok(f.lived.length > 40, 'a new town, but she keeps what she has lived'); await again('town-stop');
    assert.equal(f.count, w.lived.length + 1, 'nothing she lived is uncounted');
    console.log(`processes ${s0.processes}, umami ${umami.toFixed(1)} over 40 parts of a day, reached by others ${reached} times, observations ${s0.observations} to ${w.observations}, ${each.toFixed(0)} ms each, did ${[...did].join(', ')}`);
  } finally { await rm(stateDir, { recursive: true, force: true }); }
});
test('nourishment is for what is new, never for repeating or for company', () => {
  const e = { gate: 1, deed: { verb: 'visit' }, before: '10', relation: '01', changed: true, met: [] }; assert.equal(taste(e, []).umami, 0.5); assert.equal(taste({ ...e, met: ['meet'] }, []).umami, 1); assert.equal(taste({ ...e, changed: false }, []).umami, 0.2); assert.equal(taste({ ...e, met: ['meet'] }, [e]).umami, 0);
});
