// The town: a whole cast living by their own designs. Nobody has to press anything for it to go on.
//   design.ts  what each person is, from their birth          rules.ts   what a life is made of (drives, stance, dice, inheritance)
//   day.ts     what happens in one part of a day, decided and told by Klein's Automatic Novel Writer
// Only the start and what people chose are ever saved. Any moment is made again from those, so every step can be taken back.
import { completeAnalogy, toBitString, verifyInvolution } from '../swarm/vendor/klein/boolean-ato.mjs';
import { channelBetween, designOf, openDesigns as open, readAll, type Birth, type Design, type Reading, type Someone } from './design';
import { apart, carried, fade, GONE, inherit, MARKS, marksDo, REACTION, roll, rollDrive, stanceOf, strongest, TURN_GAP, type Drive, type Leaves, type Seen, type Turning } from './rules';
import { tellDay } from './day';

// ---------- places: the six environments of the traits file are the town ----------
export type PlaceId = 'caves' | 'markets' | 'kitchens' | 'mountains' | 'valleys' | 'shores';
/** Where each one is on the map (0 to 1, down is down), and the trigram of its ground, bottom line first. */
export const PLACES: Record<PlaceId, { name: string; x: number; y: number; ground: string }> = {
  mountains: { name: 'the mountain', x: 0.5, y: 0.07, ground: '001' }, caves: { name: 'the caves', x: 0.12, y: 0.32, ground: '010' }, markets: { name: 'the market', x: 0.5, y: 0.5, ground: '111' },
  kitchens: { name: 'the kitchen', x: 0.2, y: 0.74, ground: '101' }, valleys: { name: 'the valley', x: 0.56, y: 0.93, ground: '000' }, shores: { name: 'the shore', x: 0.95, y: 0.45, ground: '110' },
};
export const PLACE_IDS = Object.keys(PLACES) as PlaceId[];
/** The four parts of a day, and the trigram of the sky in each. */
export const PARTS = [{ name: 'morning', sky: '011' }, { name: 'midday', sky: '111' }, { name: 'evening', sky: '101' }, { name: 'night', sky: '110' }] as const;
export const dayOf = (turn: number) => Math.floor(turn / 4) + 1;
export const partOf = (turn: number) => PARTS[turn % 4];

// ---------- what there is ----------
export interface Person { id: string; name: string; birth: Birth; /** Who lives this life: themselves, you, or Synthia. */ by: 'self' | 'you' | 'synthia'; place: PlaceId; energy: number; health: number; gold: number; drives: Partial<Record<Drive, number>>; favor: Record<string, number>; trust: Record<string, number>; met: Record<string, number>; knows: Record<string, number>; marks: string[]; turned: number; good: number; stats: Leaves['stats']; owes: Array<{ to: string; item?: string }>; follows?: string; rescued?: string; touched: number; /** The turn they came to where they are. */ since: number; heard: number; seen: Someone['seen']; plate?: Someone['plate']; gone?: number }
export interface Thing { id: string; name: string; owner?: string; holder?: string; place?: PlaceId }
/** Something that happened between two people and can be told. */
export interface News { id: string; kind: Seen; by: string; to: string; item?: string; turn: number; place: PlaceId; /** It was tried and did not work. */ failed?: boolean }
export type Verb = 'go' | 'eat' | 'rest' | 'work' | 'visit' | 'give' | 'help' | 'ask' | 'tell' | 'teach' | 'practise' | 'take' | 'slight' | 'mend' | 'pick up' | 'wait' | 'trouble';
export interface Deed { actor: string; verb: Verb; target?: string; about?: string }
export interface Happening extends Deed { turn: number; place: PlaceId; ok: boolean; /** Who was there and took it in. */ by: string[]; told?: string }
export interface Town { version: 1; kind: 'town'; seed: number; since: string; turn: number; people: Person[]; things: Thing[]; news: News[]; last: Happening[]; telling: string[] }
export interface Start { seed: number; since: string; people: Array<{ id: string; name: string; birth: Birth; by: Person['by'] }>; things?: string[] }

const clone = <T,>(v: T): T => structuredClone(v), clamp = (v: number, a = 0, b = 100) => Math.max(a, Math.min(b, v));
export const hash = (s: string): number => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const random = (seed: number) => { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const who = (t: Town, id: string): Person => { const p = t.people.find((q) => q.id === id); if (!p) throw new Error(`Nobody here is called ${id}.`); return p; };
export const alive = (t: Town) => t.people.filter((p) => p.gone === undefined);
export const design = (p: Person): Design => designOf(p.birth);
export const stance = (p: Person) => { const d = design(p); return stanceOf(d.social, d.mind.side); };
export const ageOf = (t: Town, p: Person): number => Math.floor((Date.parse(t.since) + (t.turn / 4) * 864e5 - Date.parse(p.birth.date)) / (365.2425 * 864e5));
export const inNeed = (p: Person) => p.gone === undefined && (p.health < 35 || p.energy < 20 || (p.drives.survival ?? 0) >= 60);
const together = (t: Town, p: Person) => alive(t).filter((o) => o.id !== p.id && o.place === p.place);
const feels = (p: Person, id: string) => p.favor[id] ?? 50;

/** The place a body does well in: the environment colour, in the order the traits file numbers them. */
export const homeOf = (d: Design): PlaceId => (['caves', 'markets', 'kitchens', 'mountains', 'valleys', 'shores'] as const)[d.environment.n - 1];
/** Things to have, give, take and miss. */
export const THINGS = ['a brass key', 'a warm loaf', 'a letter', 'a paper lantern', 'a wooden flute', 'a red umbrella', 'a jar of honey', 'an old map'];
export function begin(s: Start): Town {
  if (s.people.length < 2) throw new Error('A town needs at least two people.'); if (new Set(s.people.map((p) => p.id)).size !== s.people.length) throw new Error('Two people have the same name.');
  const r = random(s.seed * 7919 + 13);
  const people: Person[] = s.people.map((p) => { const d = designOf(p.birth); // everyone starts where their body is well: the environment of their design
    return { ...p, place: homeOf(d), energy: 60 + Math.floor(r() * 35), health: 100, gold: 2 + Math.floor(r() * 5), drives: {}, favor: {}, trust: {}, met: {}, knows: {}, marks: [], turned: -99, good: 0, stats: { strength: d.strength, agility: d.agility, intelligence: d.intelligence, luck: d.luck }, owes: [], touched: -1, since: 0, heard: 0, seen: [] }; });
  const names = s.things ?? THINGS, things: Thing[] = names.map((name, i) => { const h = people[Math.floor(r() * people.length)]; return i % 2 ? { id: `t${i}`, name, place: PLACE_IDS[Math.floor(r() * 6)] } : { id: `t${i}`, name, owner: h.id, holder: h.id }; });
  return { version: 1, kind: 'town', seed: s.seed, since: s.since, turn: 0, people, things, news: [], last: [], telling: [] };
}

// ---------- what somebody can do ----------
/** News this person has that the other has not heard, and that the other was not part of. */
export const untold = (t: Town, p: Person, o: Person): News[] => t.news.filter((n) => p.knows[n.id] !== undefined && o.knows[n.id] === undefined && n.by !== o.id);
export function actions(t: Town, id: string): Deed[] {
  const p = who(t, id), out: Deed[] = []; if (p.gone !== undefined) return out; const say = (verb: Verb, target?: string, about?: string) => out.push({ actor: id, verb, ...(target ? { target } : {}), ...(about ? { about } : {}) });
  say('wait'); if (p.energy < 95) { say('eat'); say('rest'); } if (p.energy >= 15) say('work'); for (const pl of PLACE_IDS) if (pl !== p.place) say('go', pl);
  for (const th of t.things) if (th.place === p.place) say('pick up', th.id);
  const mine = t.things.filter((th) => th.holder === id);
  for (const o of together(t, p)) {
    say('visit', o.id); for (const th of mine) say('give', o.id, th.id); if (inNeed(o)) say('help', o.id); if (inNeed(p)) say('ask', o.id); for (const n of untold(t, p, o).slice(-3)) say('tell', o.id, n.id);
    if (p.owes.some((w) => w.to === o.id)) say('mend', o.id); if (feels(p, o.id) >= 60 || p.met[o.id]) { say('teach', o.id); say('practise', o.id); }
    say('slight', o.id); for (const th of t.things) if (th.holder === o.id) say('take', o.id, th.id);
  }
  return out;
}
export const same = (a: Deed, b: Deed) => a.actor === b.actor && a.verb === b.verb && a.target === b.target && a.about === b.about;
export const can = (t: Town, d: Deed) => actions(t, d.actor).some((a) => same(a, d));
const thing = (t: Town, id?: string) => t.things.find((x) => x.id === id);
export const nameOfNews = (t: Town, n: News): string => { const by = who(t, n.by).name, to = who(t, n.to).name, it = thing(t, n.item)?.name.replace(/^an? /, 'the '); return n.kind === 'took' ? `${by} ${n.failed ? 'trying to take' : 'taking'} ${it ?? 'something'} from ${to}` : n.kind === 'gave' ? `${by} giving ${it ?? 'a gift'} to ${to}` : n.kind === 'helped' ? `${by} helping ${to}` : n.kind === 'saved' ? `${by} saving ${to}` : `${by} slighting ${to}`; };
export function describe(t: Town, d: Deed): string {
  const o = d.target && t.people.find((p) => p.id === d.target)?.name, it = thing(t, d.about)?.name, n = t.news.find((x) => x.id === d.about);
  switch (d.verb) { case 'go': return `Go to ${PLACES[d.target as PlaceId].name}`; case 'pick up': return `Pick up ${thing(t, d.target)?.name}`; case 'give': return `Give ${o} ${it}`; case 'take': return `Take ${it} from ${o}`; case 'tell': return n ? `Tell ${o} about ${nameOfNews(t, n)}` : `Tell ${o}`; case 'visit': return `Spend time with ${o}`; case 'ask': return `Ask ${o} for help`; case 'mend': return `Make it right with ${o}`; case 'practise': return `Practise with ${o}`; case 'eat': return 'Eat'; case 'rest': return 'Rest'; case 'work': return 'Work'; case 'wait': return 'Let it happen'; default: return `${d.verb[0].toUpperCase()}${d.verb.slice(1)} ${o ?? ''}`.trim(); }
}

// ---------- what it does ----------
interface Now { t: Town; r: () => number; read: Record<string, Reading>; done: Happening[]; feelings: Array<[string, string, number]>; turns: Array<[string, Turning]> }
function like(n: Now, p: Person, id: string, favor: number, trust = 0): void { if (!favor && !trust) return; const was = feels(p, id); p.favor[id] = Math.round(clamp(was + favor)); p.trust[id] = Math.round(clamp((p.trust[id] ?? 50) + trust)); const step = (v: number) => (v >= 85 ? 3 : v >= 70 ? 2 : v >= 60 ? 1 : v > 40 ? 0 : v > 30 ? -1 : v > 15 ? -2 : -3); if (step(p.favor[id]) !== step(was)) n.feelings.push([p.id, id, step(p.favor[id])]); }
function turnOf(n: Now, p: Person, why: Turning): void { if (p.gone !== undefined || dayOf(n.t.turn) - p.turned < TURN_GAP) return; p.turned = dayOf(n.t.turn); for (const m of MARKS[why]) if (!p.marks.includes(m)) p.marks.push(m); if (p.marks.length > 10) p.marks = p.marks.slice(-10); n.turns.push([p.id, why]); }
/** Something happened between two people. Whoever was there and took it in knows it, and feels about it by where they stand. */
function news(n: Now, kind: Seen, by: Person, to: Person, item?: string, failed = false): string[] {
  const { t } = n, x: News = { id: `n${t.news.length}`, kind, by: by.id, to: to.id, item, turn: t.turn, place: by.place, ...(failed ? { failed } : {}) }, there: string[] = [];
  t.news.push(x); by.knows[x.id] = 0; to.knows[x.id] = 0;
  for (const o of together(t, by)) if (o.id !== to.id && n.read[o.id]?.notices.some((q) => q === by.id || q === to.id)) { o.knows[x.id] = 0; const [f, tr] = REACTION[kind][stance(o)]; like(n, o, by.id, f, tr); there.push(o.id); }
  by.good = Math.round(clamp(by.good + (kind === 'took' ? -10 : kind === 'slighted' ? -4 : kind === 'saved' ? 10 : 4), -100, 100)); return there;
}
const meet = (n: Now, a: Person, b: Person) => { if (!a.met[b.id]) { const d = apart(stance(a), stance(b)), first = (o: Person) => (o.good >= 80 ? 15 : o.good >= 50 ? 10 : o.good >= 20 ? 5 : o.good <= -80 ? -15 : o.good <= -50 ? -10 : o.good <= -20 ? -5 : 0); like(n, a, b.id, d + first(b)); like(n, b, a.id, d + first(a)); } a.met[b.id] = (a.met[b.id] ?? 0) + 1; b.met[a.id] = (b.met[a.id] ?? 0) + 1; b.touched = n.t.turn + 1; };
const spend = (n: Now, p: Person, e: number) => { const c = Math.max(0.3, (n.read[p.id]?.cost ?? 1) + marksDo(p.marks, 'cost')); p.energy = Math.round(clamp(p.energy - e * c)); };
const ease = (p: Person, d: Drive, by = 40) => { if (p.drives[d] === undefined) return; const v = (p.drives[d] as number) - by; if (v < GONE) delete p.drives[d]; else p.drives[d] = v; };
/** One deed. It has to be possible at that moment, whoever it comes from. */
export function apply(n: Now, d: Deed): Happening | null {
  const { t } = n; if (!can(t, d)) return null; const p = who(t, d.actor), h: Happening = { ...d, turn: t.turn, place: p.place, ok: true, by: [] }, o = t.people.find((q) => q.id === d.target), th = thing(t, d.about);
  switch (d.verb) {
    case 'go': p.place = d.target as PlaceId; p.since = t.turn; h.place = p.place; spend(n, p, 5); ease(p, 'exploration', 60); break;
    case 'eat': p.energy = Math.round(clamp(p.energy + 20 + 40 * (n.read[p.id]?.food ?? 0.3))); ease(p, 'survival', 30); break;
    case 'rest': p.energy = Math.round(clamp(p.energy + 25)); p.health = Math.round(clamp(p.health + 5)); ease(p, 'survival', 30); break;
    case 'work': spend(n, p, 15); p.gold++; ease(p, 'career'); break;
    case 'pick up': { const x = thing(t, d.target) as Thing; x.holder = p.id; delete x.place; x.owner ??= p.id; ease(p, 'exploration', 30); break; }
    case 'wait': break;
    default: { const q = o as Person; meet(n, p, q);
      switch (d.verb) {
        case 'visit': spend(n, p, 4); like(n, p, q.id, 4, 2); like(n, q, p.id, 4, 2); ease(p, 'social'); ease(q, 'social', 20); break;
        case 'give': (th as Thing).holder = q.id; (th as Thing).owner = q.id; like(n, q, p.id, ...REACTION.gave[2]); h.by = news(n, 'gave', p, q, (th as Thing).id); ease(p, 'social'); if (p.owes.some((w) => w.to === q.id && w.item === d.about)) p.owes = p.owes.filter((w) => !(w.to === q.id && w.item === d.about)); break;
        case 'help': { const far = q.health < 15 || (q.health < 35 && q.energy < 20); spend(n, p, 10); q.health = Math.round(clamp(q.health + 25)); q.energy = Math.round(clamp(q.energy + 25)); ease(q, 'survival', 80); like(n, q, p.id, ...REACTION[far ? 'saved' : 'helped'][far ? stance(q) : 2]); h.by = news(n, far ? 'saved' : 'helped', p, q); if (far) { q.rescued = p.id; turnOf(n, q, 'saved'); } break; }
        case 'ask': spend(n, p, 2); q.drives.social = Math.max(q.drives.social ?? 0, 50); if (feels(q, p.id) >= 45) { p.energy = Math.round(clamp(p.energy + 15)); like(n, p, q.id, 3, 3); } else { h.ok = false; like(n, p, q.id, -3, -2); } ease(p, 'survival', 20); break;
        case 'tell': { const x = t.news.find((y) => y.id === d.about) as News, hops = (p.knows[x.id] ?? 0) + 1; q.knows[x.id] = hops; like(n, p, q.id, 1, 1); like(n, q, p.id, 1, 1);
          if (x.to !== q.id) { let [f, tr] = REACTION[x.kind][stance(q)]; for (let k = 0; k < hops; k++) { f = carried(f, 50 + (q.trust[p.id] ?? 50) / 2); tr = carried(tr, 50 + (q.trust[p.id] ?? 50) / 2); } like(n, q, x.by, Math.round(f), Math.round(tr)); } h.told = x.id; break; }
        case 'teach': spend(n, p, 8); q.follows = p.id; { const k = (Object.keys(p.stats) as Array<keyof Leaves['stats']>).sort((a, b) => p.stats[b] - q.stats[b] - (p.stats[a] - q.stats[a]))[0]; if (p.stats[k] > q.stats[k]) q.stats[k]++; else h.ok = false; } like(n, q, p.id, 5, 4); ease(p, 'legacy', 60); break;
        case 'practise': { spend(n, p, 8); const k = (Object.keys(p.stats) as Array<keyof Leaves['stats']>).sort((a, b) => q.stats[b] - p.stats[b] - (q.stats[a] - p.stats[a]))[0], f = (z: Person): Parameters<typeof roll>[0] => ({ stat: z.stats[k], energy: z.energy, hp: z.health / 100, hurt: z.health < 35, home: false }), got = roll(f(p), f(q), n.r); h.ok = got.margin >= 0; if (h.ok && p.stats[k] < 20) p.stats[k]++; like(n, p, q.id, 2, 2); like(n, q, p.id, 2, 2); ease(p, 'transcendence'); if (got.outcome === 'success' && p.stats[k] >= 15) turnOf(n, p, 'wish'); break; }
        case 'slight': like(n, q, p.id, ...REACTION.slighted[stance(q)]); p.owes.push({ to: q.id }); h.by = news(n, 'slighted', p, q); break;
        case 'take': { const f = (z: Person, home: boolean) => ({ stat: z.stats.agility, energy: z.energy, hp: z.health / 100, hurt: z.health < 35, home }), got = roll(f(p, false), f(q, q.place === homeOf(design(q))), n.r); spend(n, p, got.outcome === 'partly' ? 8 : 5);
          if (got.margin < 0) { h.ok = false; like(n, q, p.id, got.outcome === 'nearly' ? -15 : -25, -15); p.owes.push({ to: q.id }); h.by = news(n, 'took', p, q, d.about, true); if (got.outcome === 'failure') turnOf(n, p, 'failure'); break; }
          const close = feels(q, p.id) >= 60; (th as Thing).holder = p.id; like(n, q, p.id, -20, -15); p.owes.push({ to: q.id, item: d.about }); h.by = news(n, 'took', p, q, d.about); if (close) turnOf(n, q, 'betrayed'); break; }
        case 'mend': { const w = p.owes.find((z) => z.to === q.id) as { to: string; item?: string }, x = thing(t, w.item); spend(n, p, 5); if (x && x.holder === p.id) { x.holder = q.id; like(n, q, p.id, 12, 8); } else like(n, q, p.id, 8, 5); like(n, p, q.id, 3, 3); p.owes = p.owes.filter((z) => z !== w); p.good = clamp(p.good + 5, -100, 100); break; }
        default: break;
      } } }
  // somebody near who starts something, or arrives, is what the others can respond to
  if (!['eat', 'rest', 'wait'].includes(d.verb)) for (const q of together(t, p)) q.touched = t.turn + 1;
  n.done.push(h); return h;
}

// ---------- modules/world_tick.py: the world does something too ----------
/** What can go wrong at each place, and how it is told. */
export const TROUBLE: Record<PlaceId, string> = { mountains: 'rockfall', caves: 'flood', markets: 'crush', kitchens: 'fire', valleys: 'frost', shores: 'storm' };
/** The original has one chance in ten each day. Here it is one in sixteen for each part of a day, so there is something to do about it. */
export const TROUBLE_CHANCE = 1 / 16;
function trouble(n: Now): void {
  if (n.r() >= TROUBLE_CHANCE) return; const { t } = n, full = PLACE_IDS.filter((x) => alive(t).some((p) => p.place === x)), place = full[Math.floor(n.r() * full.length)], hurt: string[] = [];
  for (const p of alive(t).filter((q) => q.place === place)) { const luck = 1 + Math.floor(n.r() * 20) + p.stats.luck; if (luck >= 20) continue; p.health = Math.round(clamp(p.health - (luck < 10 ? 75 : 45), 5)); p.energy = Math.round(clamp(p.energy - 30)); p.drives.survival = Math.min(100, Math.floor(60 + (1 - p.health / 100) * 40)); hurt.push(p.id); }
  n.done.push({ actor: hurt[0] ?? alive(t).find((p) => p.place === place)!.id, verb: 'trouble', turn: t.turn, place, ok: hurt.length > 0, by: hurt });
}

// ---------- one part of a day ----------
const spot = (t: Town, p: Person): { x: number; y: number } => { const here = alive(t).filter((o) => o.place === p.place), i = here.indexOf(p), a = (i / Math.max(1, here.length)) * 2 * Math.PI, k = here.length > 1 ? 0.03 : 0; return { x: PLACES[p.place].x + Math.cos(a) * k, y: PLACES[p.place].y + Math.sin(a) * k }; };
export function readTown(t: Town, r: () => number): Record<string, Reading> { return readAll(alive(t).map((p): Someone => ({ id: p.id, design: design(p), ...spot(t, p), energy: p.energy, health: p.health, met: p.met, favor: p.favor, touched: p.touched, heard: p.heard, seen: p.seen, plate: p.plate })), PLACES, t.turn, r); }
/** Everybody lives through the next part of the day. `chosen` is what you or Synthia decided; everyone else decides for themselves. */
export function step(before: Town, chosen: Deed[] = []): Town {
  const t = clone(before), r = random(hash(`${t.seed}/${t.turn}`)), read = readTown(t, r), n: Now = { t, r, read, done: [], feelings: [], turns: [] };
  // what was chosen comes first, in the moment it was chosen in. If two reach for the same thing, the second is too late
  for (const d of chosen) { if (!can(before, d)) throw new Error('That is not possible in the town right now.'); apply(n, d); }
  for (const p of alive(t)) { p.seen = read[p.id].seen.slice(-24); p.plate = read[p.id].plate; p.heard = p.health / 100; const g = read[p.id].gain; if (g) p.energy = Math.round(clamp(p.energy + Math.max(-6, Math.min(6, g)))); }
  if (t.turn % 4 === 0 && t.turn) for (const p of alive(t)) { p.drives = fade(p.drives); for (const k of Object.keys(p.favor)) if (!together(t, p).some((o) => o.id === k)) p.favor[k] += Math.sign(50 - p.favor[k]); } // liking that nobody tends cools, and so does a grudge
  for (const p of alive(t)) { const d = design(p), got = rollDrive({ hp: p.health / 100, energy: p.energy / 100, ill: false, favor: Math.max(50, ...Object.values(p.favor)), working: p.gold < 3, age: ageOf(t, p), curious: d.view.n === 2, hasFollower: t.people.some((q) => q.follows === p.id), practising: d.role.includes('6') }, p.drives, r); if (got && Object.keys(p.drives).length < 3) p.drives[got.type] = got.intensity; }
  trouble(n);
  // whoever is not being lived by somebody decides now. Klein's writer picks, from what presses on each of them
  const picked = tellDay(t, readTown(t, r), new Set(chosen.map((d) => d.actor)), hash(`${t.seed}:${t.turn}`)); for (const d of picked) apply(n, d);
  // the body's own accounts
  for (const p of alive(t)) { const slept = read[p.id].asleep && !n.done.some((h) => h.actor === p.id); p.energy = Math.round(clamp(p.energy + (slept ? 18 : -4))); if (p.energy <= 0) { p.health = Math.round(clamp(p.health - 8, p.by === 'self' ? 0 : 5)); if (p.health < 30) turnOf(n, p, 'hurt'); } else if (p.energy > 50) p.health = Math.round(clamp(p.health + 2)); }
  // the old pass on. Only people the town lives for itself: never you, and never Synthia
  if (t.turn % 28 === 27) for (const p of alive(t)) if (p.by === 'self' && ageOf(t, p) >= 80 && r() < 0.3) pass(n, p);
  t.last = n.done; t.telling = tellAll(n); t.turn++; return t;
}
/** Somebody dies. Who they taught comes first, then whoever was closest, and part of what they were goes on. */
export function pass(n: Pick<Now, 't' | 'feelings' | 'turns' | 'done' | 'r' | 'read'>, p: Person): Person | null {
  const { t } = n; p.gone = t.turn; const rest = alive(t), taught = rest.filter((q) => q.follows === p.id), heir = (taught.length ? taught : rest).sort((a, b) => feels(p, b.id) + (p.trust[b.id] ?? 50) - feels(p, a.id) - (p.trust[a.id] ?? 50))[0] ?? null;
  for (const q of rest) if (feels(q, p.id) >= 70) turnOf(n as Now, q, 'loss'); if (!heir) return null;
  const got = inherit({ name: heir.good, stats: heir.stats }, { name: p.good, stats: p.stats }); heir.good = clamp(got.name, -100, 100); heir.stats = got.stats; heir.gold += p.gold; for (const x of t.things) { if (x.holder === p.id) x.holder = heir.id; if (x.owner === p.id) x.owner = heir.id; }
  for (const [k, v] of Object.entries(p.knows)) heir.knows[k] ??= v + 1; for (const q of rest) q.owes = q.owes.map((w) => (w.to === p.id ? { ...w, to: heir.id } : w)).filter((w) => w.to !== q.id);
  n.done.push({ actor: heir.id, verb: 'wait', target: p.id, turn: t.turn, place: heir.place, ok: true, by: [], told: 'passed' }); return heir;
}
import { narrate } from './day';
const tellAll = (n: Now): string[] => narrate(n.t, n.done, n.feelings, n.turns.map(([id, why]) => [id, MARKS[why]]));

// ---------- saving: the start and the choices, nothing else ----------
export interface Life { start: Start; /** What was chosen in each part of a day since. An empty list is a part the town lived by itself. */ chosen: Deed[][] }
export const replay = (l: Life): Town => l.chosen.reduce((t, c) => step(t, c), begin(l.start));

// ---------- experience: what one deed changed, in a form that can be used again ----------
export const FEATURES = ['same place', 'liked by them', 'disliked by them', 'they are in need', 'in need', 'holding something', 'they are holding something', 'owing them', 'known to them', 'something untold'];
export function vector(t: Town, id: string, target?: string): number[] { const p = who(t, id), o = t.people.find((q) => q.id === target), hold = (x?: string) => t.things.some((h) => h.holder === x); return [!!o && o.place === p.place && o.gone === undefined, !!o && feels(o, id) >= 60, !!o && feels(o, id) <= 35, !!o && inNeed(o), inNeed(p), hold(id), !!o && hold(o.id), !!o && p.owes.some((w) => w.to === o.id), !!o && !!p.met[o.id], !!o && untold(t, p, o).length > 0].map(Number); }
export interface Experience { version: 1; id: string; turn: number; gate: number; deed: Deed; /** Everything chosen in that part of the day, so it can be lived again and checked. */ chosen: Deed[]; before: string; after: string; relation: string; changed: boolean; met: string[]; outcome: string }
/** What a situation asks for, read off the town. Nobody writes these. */
export function asks(t: Town, id: string): Array<{ key: string; verb: Verb; target?: string; text: string }> {
  const p = who(t, id), out: Array<{ key: string; verb: Verb; target?: string; text: string }> = []; if (p.gone !== undefined) return out;
  if (p.energy < 30) out.push({ key: 'own-need', verb: p.energy < 15 ? 'rest' : 'eat', text: 'Running low on energy' });
  for (const o of alive(t)) if (o.id !== id && inNeed(o)) out.push({ key: `need-${o.id}`, verb: 'help', target: o.id, text: `${o.name} needs help at ${PLACES[o.place].name}` });
  for (const w of p.owes) { const o = who(t, w.to); if (o.gone === undefined && !out.some((q) => q.key === `owe-${o.id}`)) out.push({ key: `owe-${o.id}`, verb: 'mend', target: o.id, text: `There is something to make right with ${o.name}` }); }
  for (const o of alive(t)) if (o.id !== id && feels(p, o.id) >= 60) { const x = untold(t, p, o).find((y) => y.to === o.id || feels(o, y.by) >= 60); if (x) out.push({ key: `tell-${o.id}-${x.id}`, verb: 'tell', target: o.id, text: `${o.name} has not heard about ${nameOfNews(t, x)}` }); }
  for (const o of together(t, p)) if (!p.met[o.id]) out.push({ key: `meet-${o.id}`, verb: 'visit', target: o.id, text: `${o.name} is here and they have never met` });
  return out;
}
/** Live one part of the day with these choices, and keep what the first deed changed. */
export function experience(before: Town, chosen: Deed[], of: Deed = chosen[0]): { town: Town; experience: Experience } {
  const after = step(before, chosen), h = after.last.find((x) => same(x as Deed, of)), other = of.target && before.people.some((q) => q.id === of.target) ? of.target : undefined, a = vector(before, of.actor, other), b = vector(after, of.actor, other), rel = completeAnalogy(a, b, a, 'xor');
  if (!verifyInvolution(a, b, 'xor')) throw new Error('That experience does not hold together.');
  const met = asks(before, of.actor).filter((q) => q.verb === of.verb && q.target === other && h?.ok && !asks(after, of.actor).some((z) => z.key === q.key)).map((q) => q.key.replace(/-n\d+$/, ''));
  const kinds = met.map((k) => k.split('-')[0]);
  return { town: after, experience: { version: 1, id: hash(JSON.stringify([before.seed, before.turn, chosen, of])).toString(16).padStart(8, '0'), turn: before.turn, gate: design(who(before, of.actor)).gate, deed: of, chosen, before: toBitString(a), after: toBitString(b), relation: toBitString(rel.relation), changed: /1/.test(toBitString(rel.relation)), met: kinds, outcome: outcomeOf(before, after, of, h?.ok ?? false) } };
}
const outcomeOf = (b: Town, a: Town, d: Deed, ok: boolean): string => { const p = who(b, d.actor).name, o = b.people.find((q) => q.id === d.target), line = describe(b, d), told = a.telling[a.last.findIndex((x) => same(x as Deed, d))]; const f0 = o ? feels(o, d.actor) : 0, f1 = o ? feels(who(a, o.id), d.actor) : 0; return `${told || `${p}: ${line[0].toLowerCase()}${line.slice(1)}${ok ? '' : ', and it did not work'}.`}${o && f1 !== f0 ? ` ${o.name} thinks ${f1 > f0 ? 'better' : 'worse'} of ${p}.` : ''}`; };
export const verify = (before: Town, e: Experience): boolean => { try { return JSON.stringify(experience(before, e.chosen, e.deed).experience) === JSON.stringify(e); } catch { return false; } };

// ---------- choosing for themselves, from their own experience ----------
/** What each of Synthia's own wants reaches for (metabolism.mjs names them). My closest understanding. */
const WANTS: Record<string, Verb[]> = { understand: ['visit', 'ask', 'practise'], connect: ['visit', 'give', 'help'], build: ['work', 'practise', 'teach'], discover: ['go', 'pick up', 'visit'], complete: ['mend', 'help', 'tell'] };
export interface Choice { deed: Deed; why: string }
export function decide(t: Town, id: string, lived: Experience[], want?: string): Choice {
  const p = who(t, id), all = actions(t, id), calls = asks(t, id), read = readTown(t, random(hash(`${t.seed}/${t.turn}`)))[id], mine = lived.filter((e) => e.deed.actor === id);
  const scored = all.filter((d) => d.verb !== 'take' && d.verb !== 'slight' && d.verb !== 'wait').map((d) => { const o = t.people.some((q) => q.id === d.target) ? d.target : undefined, now = toBitString(vector(t, id, o)), alike = mine.filter((e) => e.deed.verb === d.verb && e.before === now); let s = 0, why = '';
    const call = calls.find((q) => q.verb === d.verb && q.target === o); if (call) { s += 3; why = call.text; }
    const road = d.verb === 'go' ? calls.find((q) => q.target && who(t, q.target).place === d.target) : undefined; if (road) { s += 2; why = `${road.text}`; }
    // the same situation before: what it did then, it does again
    if (alike.length) { const did = alike.filter((e) => e.met.length).length * 2 + alike.filter((e) => e.changed).length - alike.filter((e) => !e.changed).length; s += Math.max(-2, Math.min(2, did / alike.length)); if (did > 0 && !why) why = `It changed something the last ${alike.length === 1 ? 'time' : `${alike.length} times`}`; } else { s += 1.2; why ||= 'Never done this from here before'; }
    if (want && WANTS[want]?.includes(d.verb)) s += 1; if (o) s += (read.draw[o] ?? 0); if (d.verb === 'go') s += (read.well[d.target as string] ?? 0) - (read.well[p.place] ?? 0) - 0.6; if (['eat', 'rest'].includes(d.verb) && !call) s -= 3;
    return { deed: d, why: why || 'Nothing else pulls harder right now', s }; }).sort((a, b) => b.s - a.s || JSON.stringify(a.deed).localeCompare(JSON.stringify(b.deed)));
  return scored[0] ? { deed: scored[0].deed, why: scored[0].why } : { deed: { actor: id, verb: 'wait' }, why: 'There is nothing here to do' };
}
export { strongest, channelBetween, open };
export type { Drive };
