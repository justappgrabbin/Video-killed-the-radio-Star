import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as W from '../src/town/town.ts';
import { carried, fade, inherit, MARKS, roll, rollDrive } from '../src/town/rules.ts';

await W.open();
const names = ['Mei', 'Jonah', 'Ada', 'Rook', 'Sable', 'Tomas', 'Ivy', 'Noor'];
const birth = (i: number, y = 1950) => ({ date: `${y + ((i * 17) % 55)}-${String(1 + ((i * 7) % 12)).padStart(2, '0')}-${String(1 + ((i * 11) % 28)).padStart(2, '0')}`, time: `${String((i * 5) % 24).padStart(2, '0')}:15`, zone: 'UTC' });
const start = (n = 8, by: Record<number, W.Person['by']> = {}, seed = 11): W.Start => ({ seed, since: '2026-12-25', people: [...Array(n)].map((_, i) => ({ id: `p${i}`, name: names[i], by: by[i] ?? 'self', birth: birth(i) })) });
const run = (s: W.Start, turns: number) => W.replay({ start: s, chosen: Array(turns).fill([]) });
/** Put two people in one place, awake and rested, so a single deed can be looked at. */
const face = (t: W.Town, a = 'p0', b = 'p1') => { for (const id of [a, b]) Object.assign(W.who(t, id), { place: 'markets', energy: 90, health: 100, met: { [id === a ? b : a]: 1 }, stats: { strength: 10, agility: 10, intelligence: 10, luck: 10 } }); return t; };

test('the same start and choices always make the same town, and any step can be taken back', () => {
  const s = start(8, { 0: 'you' }), chosen: W.Deed[][] = []; let t = W.begin(s); const kept = [JSON.stringify(t)];
  for (let i = 0; i < 24; i++) { const c = i % 3 ? [] : [W.actions(t, 'p0').at(-1)!]; chosen.push(c); t = W.step(t, c); kept.push(JSON.stringify(t)); }
  for (const k of [24, 23, 10, 1, 0]) assert.equal(JSON.stringify(W.replay({ start: s, chosen: chosen.slice(0, k) })), kept[k]);
});
test('a step never changes the town it was given', () => { const t = run(start(), 5), was = JSON.stringify(t); W.step(t); assert.equal(JSON.stringify(t), was); });
test('nobody decides for you or for Synthia, and neither of you can die', () => {
  let t = W.begin(start(8, { 0: 'you', 1: 'synthia' })); for (const p of t.people) p.birth = { ...p.birth, date: '1925-03-03' };
  for (let i = 0; i < 280; i++) { t = W.step(t); assert.ok(!t.last.some((h) => ['p0', 'p1'].includes(h.actor) && h.verb !== 'trouble' && h.told !== 'passed')); }
  assert.ok(W.who(t, 'p0').gone === undefined && W.who(t, 'p1').gone === undefined); assert.ok(W.who(t, 'p0').health > 0); assert.ok(t.people.some((p) => p.gone !== undefined), 'the very old do die');
});
test('everything stays in range for a month and every deed is possible', () => {
  let t = W.begin(start()); const seen = new Set<string>();
  for (let i = 0; i < 112; i++) { t = W.step(t); assert.equal(t.telling.length >= t.last.length, true); for (const h of t.last) seen.add(h.verb);
    for (const p of t.people) { assert.ok(p.energy >= 0 && p.energy <= 100 && p.health >= 0 && p.health <= 100, JSON.stringify(p)); for (const v of [...Object.values(p.favor), ...Object.values(p.trust)]) assert.ok(v >= 0 && v <= 100); for (const v of Object.values(p.stats)) assert.ok(v <= 20); }
    for (const x of t.things) assert.ok(!!x.holder !== !!x.place, 'a thing is held by somebody or lies somewhere'); }
  for (const v of ['visit', 'tell', 'give', 'help', 'go', 'work', 'eat']) assert.ok(seen.has(v), `nobody ever chose to ${v}`);
});
test('news travels from mouth to mouth and only to people who were told or were there', () => {
  let t = W.begin(start()); let far = 0;
  for (let i = 0; i < 80; i++) { const b = t; t = W.step(t); for (const n of t.news) for (const p of t.people) { const was = b.people.find((q) => q.id === p.id)!.knows[n.id], now = p.knows[n.id]; if (was === undefined && now !== undefined && now > 0) { assert.ok(t.last.some((h) => (h.verb === 'tell' && h.target === p.id && h.told === n.id) || h.told === 'passed')); far = Math.max(far, now); } } }
  assert.ok(far >= 2, 'nothing was ever passed on by somebody who only heard it');
  assert.ok(Math.abs(carried(-20, 60)) > Math.abs(carried(carried(-20, 60), 60))); assert.equal(carried(1, 60), 0);
});
test('taking is noticed, owed, and can be made right', () => {
  let got = 0, failed = 0;
  for (let seed = 1; seed < 40 && !(got && failed); seed++) {
    const t = face(W.begin(start(2, { 0: 'you', 1: 'synthia' }, seed))), x = t.things[0]; x.holder = 'p1'; x.owner = 'p1'; delete x.place;
    const a = W.step(t, [{ actor: 'p0', verb: 'take', target: 'p1', about: x.id }]), h = a.last[0]; assert.ok((W.who(a, 'p1').favor.p0 ?? 50) < 50); assert.ok(W.who(a, 'p0').owes.some((w) => w.to === 'p1'));
    if (!h.ok) { failed++; assert.equal(a.things[0].holder, 'p1'); assert.equal(a.news[0].failed, true); continue; }
    got++; assert.equal(a.things[0].holder, 'p0'); const b = W.step(face(a), [{ actor: 'p0', verb: 'mend', target: 'p1' }]); assert.equal(b.things[0].holder, 'p1'); assert.equal(W.who(b, 'p0').owes.length, 0); assert.ok(W.who(b, 'p1').favor.p0 > W.who(a, 'p1').favor.p0);
  }
  assert.ok(got && failed, 'both ways it can go were seen');
});
test('help is only for somebody who needs it, and saving a life marks them', () => {
  const t = face(W.begin(start(2, { 0: 'you', 1: 'synthia' }))), help: W.Deed = { actor: 'p0', verb: 'help', target: 'p1' }; assert.equal(W.can(t, help), false); assert.throws(() => W.step(t, [help]));
  W.who(t, 'p1').health = 10; assert.equal(W.can(t, help), true); const a = W.step(t, [help]), p = W.who(a, 'p1'); assert.equal(p.rescued, 'p0'); assert.ok(p.favor.p0 > 60 && p.health > 10); for (const m of MARKS.saved) assert.ok(p.marks.includes(m)); assert.equal(a.news[0].kind, 'saved');
});
test('when somebody dies, who they taught carries part of them on', () => {
  const t = W.begin(start(4)), p = W.who(t, 'p0'), q = W.who(t, 'p2'); q.follows = 'p0'; W.who(t, 'p1').favor.p0 = 95; p.favor.p1 = 99; p.good = 50; p.gold = 7; q.good = 10; p.stats.strength = 15; q.stats.strength = 5; const gold = q.gold, x = t.things[0]; x.holder = x.owner = 'p0'; delete x.place; p.knows.n9 = 0; W.who(t, 'p3').owes = [{ to: 'p0' }];
  const heir = W.pass({ t, r: () => 0.5, read: {}, done: [], feelings: [], turns: [] }, p);
  assert.equal(heir!.id, 'p2'); assert.equal(p.gone, 0); assert.equal(q.good, 50); assert.equal(q.stats.strength, 14); assert.equal(q.gold, gold + 7); assert.equal(x.holder, 'p2'); assert.equal(q.knows.n9, 1); assert.deepEqual(W.who(t, 'p3').owes, [{ to: 'p2' }]); assert.ok(W.who(t, 'p1').marks.includes('quiet'));
  assert.deepEqual(inherit({ name: 0, stats: { strength: 19, agility: 0, intelligence: 0, luck: 0 } }, { name: 10, stats: { strength: 10, agility: 5, intelligence: 0, luck: 0 } }), { name: 8, stats: { strength: 20, agility: 3, intelligence: 0, luck: 0 } });
});
test('an experience can be lived again exactly, and a changed one is refused', () => {
  const t = face(W.begin(start(4, { 0: 'synthia' }))), { experience: e } = W.experience(t, [{ actor: 'p0', verb: 'visit', target: 'p1' }]); assert.ok(W.verify(t, e)); assert.equal(e.changed, true);
  for (const bad of [{ ...e, relation: '1' + e.relation.slice(1) }, { ...e, outcome: 'It went well.' }, { ...e, met: ['need'] }, { ...e, chosen: [{ actor: 'p0', verb: 'wait' as const }] }]) assert.equal(W.verify(t, bad), false); assert.equal(W.verify(run(start(4, { 0: 'synthia' }), 2), e), false);
});
test('a different birth makes a different life', () => {
  const a = start(), b = start(); b.people[3].birth = { date: '1988-06-21', time: '04:40', zone: 'UTC' }; const d = (s: W.Start) => { let t = W.begin(s); const out: string[] = []; for (let i = 0; i < 20; i++) { t = W.step(t); out.push(...t.last.filter((h) => h.actor === 'p3').map((h) => `${h.turn}${h.verb}${h.target}`)); } return out.join(); };
  assert.notDeepEqual(W.design(W.begin(a).people[3]), W.design(W.begin(b).people[3])); assert.notEqual(d(a), d(b));
});
test('what Synthia chooses is possible, and what she has lived changes it', () => {
  let t = W.begin(start(6, { 0: 'synthia' })); const lived: W.Experience[] = [], did = new Set<string>();
  for (let i = 0; i < 60; i++) { const c = W.decide(t, 'p0', lived); assert.ok(W.can(t, c.deed)); assert.ok(c.why); const x = W.experience(t, [c.deed]); lived.push(x.experience); did.add(c.deed.verb); t = x.town; }
  assert.ok(did.size >= 5, [...did].join()); t = W.begin(start(6, { 0: 'synthia' })); let differs = false; for (let i = 0; i < 20; i++) { const c = W.decide(t, 'p0', []).deed, d = W.decide(t, 'p0', lived).deed; differs ||= !W.same(c, d); t = W.step(t, [c]); } assert.ok(differs);
});
test('the rules carried over keep their numbers', () => {
  assert.deepEqual(fade({ social: 80, career: 28 }), { social: 56 }); assert.equal(rollDrive({ hp: 0.1, energy: 1, ill: false, favor: 0, working: false, age: 40, curious: false, hasFollower: false, practising: false }, {}, () => 0.99)?.type, 'survival');
  const f = { stat: 10, energy: 90, hp: 1, hurt: false, home: false }; assert.equal(roll(f, f, () => 0.999).outcome, 'success'); assert.equal(roll(f, f, () => 0).outcome, 'failure'); assert.equal(roll(f, { ...f, home: true }, () => 0.75).margin, roll(f, f, () => 0.75).margin - 3);
});
test('whatever is offered can be done, and two people can reach for the same thing', () => {
  for (let seed = 1; seed <= 6; seed++) { let t = W.begin(start(8, { 0: 'you', 1: 'synthia' }, seed)); const lived: W.Experience[] = [];
    for (let i = 0; i < 100; i++) { const hers = W.decide(t, 'p1', lived).deed, all = W.actions(t, 'p0'), yours = i % 2 ? W.decide(t, 'p0', []).deed : all[(i * 7) % all.length], x = W.experience(t, [hers, yours], hers); assert.ok(x.town.last.some((h) => W.same(h, hers))); assert.ok(W.verify(t, x.experience)); lived.push(x.experience); t = x.town; } }
  const t = face(W.begin(start(3, { 0: 'you', 1: 'synthia' }))); Object.assign(W.who(t, 'p2'), { place: 'markets', health: 30, energy: 50 }); const both = W.step(t, [{ actor: 'p1', verb: 'help', target: 'p2' }, { actor: 'p0', verb: 'help', target: 'p2' }]); assert.equal(both.last.filter((h) => h.verb === 'help' && ['p0', 'p1'].includes(h.actor)).length, 1);
});
