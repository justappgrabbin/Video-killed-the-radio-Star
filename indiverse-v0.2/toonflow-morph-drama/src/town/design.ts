// A person's design, from their birth, and what it does. The charts and the traits are the user's own files, unchanged
// (vendor/human-design, from Experiential-swarm, branch traits-and-couplings). Nothing here says what a trait means: it
// hands each person to those same functions, with the town standing where the swarm stands.
//
// WHICH CHART IS ASKED FOR WHAT (my closest understanding, change it here only):
//   Being (body)      type, authority, diet, environment, sleep: when they act, what feeds them, where they are well
//   Evolution (mind)  view and mind: who matters to them, and why they move toward someone or away
//   Movement          social design: how they pass on what they have, and what they know
//   Design            role: how their two lines go about it
//   Space             the four together: a channel two charts complete between them
// Senses are not traits. They run first, as their own step, and decide what reaches a person at all.
import { CENTER, PARTNERS } from '../swarm/vendor/human-design/address.js';
import { fourCharts } from '../swarm/vendor/human-design/charts.js';
import { loadRules, transferred } from '../swarm/vendor/human-design/resonance_rules.js';
import * as T from '../swarm/vendor/human-design/traits.js';

export interface Birth { date: string; time: string; zone: string }
export type Side = 'left' | 'right';
interface Colour { n: number; side: Side }
interface OneDesign { type: string; authority: string; defined: Set<string>; open: string[]; role: string; social: string | null; mind: Colour; diet: Colour; environment: Colour; view: Colour; sense: number; bedtime: boolean; channels: Array<[number, number]>; channelGates: Map<number, number> }
export interface Design {
  type: string; authority: string; diet: Colour; environment: Colour; bedtime: boolean;
  view: Colour; mind: Colour; social: string | null; role: string; line: number; sense: number;
  gate: number; gates: Set<number>; defined: Set<string>; phase: number; center: string; state: 'defined' | 'bridged' | 'open'; openCenters: string[];
  strength: number; agility: number; intelligence: number; luck: number;
}
let ready: Promise<unknown> | null = null;
/** The circuit table the traits read. Everything else here can run once this has. */
export const openDesigns = () => (ready ??= loadRules());

const kept = new Map<string, Design>();
export function designOf(b: Birth): Design {
  const key = `${b.date} ${b.time} ${b.zone}`, had = kept.get(key); if (had) return had;
  const four = fourCharts({ date: b.date, time: b.time, zone: b.zone }) as { charts: Record<string, { lons: number[]; addresses: Array<{ gate: number; line: number }> }> };
  const all = T.designsOf(four.charts) as unknown as Record<string, OneDesign>, { Being, Evolution, Movement, Design: D, Space } = all;
  const sun = four.charts.Being.addresses[0], center = (CENTER as Record<number, string>)[sun.gate], has = (...c: string[]) => c.filter((x) => Being.defined.has(x)).length * 3;
  const d: Design = {
    type: Being.type, authority: Being.authority, diet: Being.diet, environment: Being.environment, bedtime: Being.bedtime,
    view: Evolution.view, mind: Evolution.mind, social: Movement.social ?? Space.social, role: D.role, line: sun.line, sense: Being.sense,
    gate: sun.gate, gates: new Set(four.charts.Being.addresses.map((a) => a.gate)), defined: Being.defined, openCenters: Being.open,
    phase: (four.charts.Being.lons[0] / 360) * T.TRAITS.MOON, center, state: Being.defined.has(center) ? 'defined' : Space.defined.has(center) ? 'bridged' : 'open',
    // the dice engine's four numbers start at 5; each defined centre that does that kind of thing adds 3
    strength: 5 + has('Heart', 'Root'), agility: 5 + has('Sacral', 'Spleen'), intelligence: 5 + has('Head', 'Ajna'), luck: 5 + has('G', 'Throat'),
  };
  kept.set(key, d); return d;
}
/** Between two people a channel is made when one holds the gate at the other end of the other's gate. */
export const channelBetween = (a: Design, b: Design): [number, number] | null => { for (const g of a.gates) for (const p of (PARTNERS as Record<number, Set<number>>)[g] ?? []) if (b.gates.has(p) && !(a.gates.has(p) || b.gates.has(g))) return [g, p]; return null; };

// ---------- the town, standing where the swarm stands ----------
export interface Someone { id: string; design: Design; x: number; y: number; energy: number; health: number; met: Record<string, number>; favor: Record<string, number>; touched: number; heard: number; still?: boolean; seen: Array<{ id: string; x: number; y: number }>; plate?: { ids: string[]; until: number } }
interface Unit { id: number; who: string; x: number; y: number; health: number; mass: number; phase: number; broken: boolean; address: { gate: number }; bonds: Array<{ a: number; b: number; strength: number }>; traits: Record<string, unknown>; sound: { f0: number }; origin: { born: number }; life: Record<string, unknown> & { met: Map<number, number>; seen: Array<{ o: Unit; x: number; y: number }>; invited: Unit | null; heading: [number, number]; plate: { ids: number[]; until: number } | null } }
interface Seen { o: Unit; x: number; y: number; d: number }
type Fn<A extends unknown[], R> = Record<string | number, (...a: A) => R>;
const SENSE = T.SENSE as unknown as Fn<[unknown, Unit, Seen[]], Seen[]>, VIEW = T.VIEW as unknown as Fn<[unknown, Unit, Seen], number>, MIND = T.MIND as unknown as Fn<[unknown, Unit, Seen], number>;
const ENVIRONMENT = T.ENVIRONMENT as unknown as Fn<[unknown, Unit, Seen[], Side], { ok: number }>, DIET = T.DIET as unknown as Fn<[unknown, Unit, Array<{ o: Unit; w: number }>, Side], number>;
const CENTRE = T.CENTRE as unknown as Record<string, Record<'defined' | 'open', (S: unknown, u: Unit, T: Array<{ o: Unit; w: number }>, all: Seen[]) => { gain?: number; cost?: number }>>;
const AUTHORITY = T.AUTHORITY as unknown as Fn<[unknown, Unit, Array<{ o: Unit; w: number }>], boolean>, TYPE = T.TYPE as unknown as Fn<[unknown, Unit], boolean>;

/** Swarm steps in one part of a day: the traits count 240 steps to a day, and a town day has four parts. */
export const STEPS = T.TRAITS.DAY / 4;
export interface Reading { /** It is their moment: their type and their authority both say so. */ ready: boolean; asleep: boolean; /** Who reached them through their sense. */ notices: string[]; /** How each of those draws them: above nothing is toward, below is away. */ draw: Record<string, number>; /** How well what is around them feeds them, 0 to 1. */ food: number; /** What their centre gives them in this part of the day, in energy, and how much acting costs them. */ gain: number; cost: number; /** How well they are at each place, 0 to 1. */ well: Record<string, number>; seen: Someone['seen']; plate?: Someone['plate'] }
/** Everyone's reading of the same moment. */
export function readAll(people: Someone[], places: Record<string, { x: number; y: number }>, turn: number, rand: () => number): Record<string, Reading> {
  const t = turn * STEPS, index = new Map(people.map((p, i) => [p.id, i]));
  const units: Unit[] = people.map((p, i) => ({ id: i, who: p.id, x: p.x, y: p.y, health: p.energy / 100 * 0.5 + p.health / 100 * 0.5, mass: 1 + Object.values(p.favor).filter((f) => f >= 60).length / 4, phase: p.design.phase, broken: false, address: { gate: p.design.gate }, bonds: [], sound: { f0: p.design.gate }, origin: { born: 0 },
    traits: { type: p.design.type, state: p.design.state, center: p.design.center, openCenters: p.design.openCenters, home: p.design.type, social: p.design.social },
    life: { met: new Map(), heading: [0, 0], touched: p.touched === turn ? t : -1e6, fresh: -1e6, invited: null, plate: null, seen: [], last: p.heard, heard: p.health / 100 >= p.heard } }));
  const at = (id: string) => units[index.get(id) as number];
  people.forEach((p, i) => { const u = units[i];
    for (const [id, n] of Object.entries(p.met)) { const o = index.get(id); if (o === undefined) continue; u.life.met.set(o, n * 4); if (n) u.bonds.push({ a: i, b: o, strength: (p.favor[id] ?? 50) / 100 }); }
    u.life.seen = p.seen.flatMap((m) => (index.has(m.id) ? [{ o: at(m.id), x: m.x, y: m.y }] : [])); if (p.plate) u.life.plate = { ids: p.plate.ids.flatMap((x) => (index.has(x) ? [index.get(x) as number] : [])), until: p.plate.until };
    // somebody they never met is here: that is a first moment, and a first contact is a touch
    if (people.some((o) => o !== p && Math.hypot(o.x - p.x, o.y - p.y) < 0.14 && !p.met[o.id])) { u.life.fresh = t; u.life.touched = t; } });
  // recognised: the person someone holds closest is invited by them, unless that someone waits to be invited too
  units.forEach((u) => { const best = [...u.bonds].sort((a, b) => b.strength - a.strength)[0]; if (best && best.strength >= 0.6 && !['Supporter', 'Drifter'].includes(u.traits.type as string)) units[best.b].life.invited = u; });
  const S = { t, units, rand, leader: null, near: (x: number, y: number, r: number) => units.filter((o) => Math.hypot(o.x - x, o.y - y) < r) };
  const around = (u: Unit, x = u.x, y = u.y): Seen[] => units.filter((o) => o !== u).map((o) => ({ o, x: o.x, y: o.y, d: Math.max(1e-6, Math.hypot(o.x - x, o.y - y)) })).filter((n) => n.d < 0.35).sort((a, b) => a.d - b.d);
  const out: Record<string, Reading> = {}, spot = units.map((u) => [u.x, u.y]);
  // centres first: a defined Head or Root sets the people near it going, and that is what a Worker can respond to
  const own = units.map((u) => { const all = around(u), near = all.filter((n) => n.d < 0.14).map((n) => ({ o: n.o, w: (people[u.id].favor[n.o.who] ?? 50) / 100 })), st = u.traits.state as string, r = CENTRE[u.traits.center as string]?.[st === 'open' ? 'open' : 'defined'](S, u, near, all) ?? {}, part = st === 'bridged' ? 0.5 : 1; return { gain: (r.gain ?? 0) * part * STEPS * 100, cost: 1 + ((r.cost ?? 1) - 1) * part }; });
  units.forEach((u, i) => { [u.x, u.y] = spot[i]; });
  people.forEach((p, i) => { const u = units[i], D = p.design, near = around(u), touching = near.filter((n) => n.d < 0.14).map((n) => ({ o: n.o, w: (p.favor[n.o.who] ?? 50) / 100 })).sort((a, b) => b.w - a.w);
    const notices = SENSE[D.sense](S, u, near), mind = u.health < 0.25 ? (transferred as (n: number) => number)(D.mind.n) : D.mind.n, draw: Record<string, number> = {}; // worn down, they move for a reason that is not their own
    for (const n of notices) { const o = people[n.o.id], ch = channelBetween(D, o.design), line = D.line === o.design.line || Math.abs(D.line - o.design.line) === 3;
      draw[o.id] = VIEW[D.view.n](S, u, n) * MIND[mind](S, u, n) * (D.mind.side === 'left' ? 1 : 0.5) + (ch ? 0.35 : 0) + (line ? 0.08 : 0) + ((p.favor[o.id] ?? 50) - 50) / 100; }
    const well: Record<string, number> = {}; for (const [name, pl] of Object.entries(places)) { const x = u.x, y = u.y; u.x = pl.x; u.y = pl.y; well[name] = ENVIRONMENT[D.environment.n](S, u, around(u), D.environment.side).ok; u.x = x; u.y = y; }
    const food = DIET[D.diet.n](S, u, touching, D.diet.side), light = 0.5 + 0.5 * Math.sin((2 * Math.PI * t) / T.TRAITS.DAY);
    const asleep = D.bedtime ? light < 0.15 : p.energy < 15; // without life-force they rest when it is time; with it, when it is used up
    out[p.id] = { ready: !asleep && TYPE[D.type](S, u) && AUTHORITY[D.authority](S, u, touching), asleep, notices: notices.map((n) => n.o.who), draw, food, gain: own[i].gain, cost: own[i].cost, well, seen: u.life.seen.map((m) => ({ id: m.o.who, x: m.x, y: m.y })), plate: u.life.plate ? { ids: u.life.plate.ids.map((n) => people[n].id), until: u.life.plate.until } : undefined }; });
  return out;
}
/** Their design in the words of the traits file, for when somebody taps on them. */
export function words(d: Design): string[] {
  const side = (table: Record<number, string[]>, c: Colour) => table[c.n][c.side === 'left' ? 0 : 1], role = d.role.split('/').map((n) => (T.ROLES as Record<number, string>)[Number(n)]).join(' and ');
  return [`${d.type}, decides by ${d.authority}`, `${role} (${d.role})${d.social ? `, ${d.social.toLowerCase()} design` : ''}`, `Well in ${side(T.ENVIRONMENT_SIDES, d.environment)} ${(T.ENVIRONMENTS as Record<number, string>)[d.environment.n].toLowerCase()}. Eats ${(T.DIETS as Record<number, string>)[d.diet.n]}`, `View: ${(T.VIEWS as Record<number, string>)[d.view.n]}. Mind: ${(T.MINDS as Record<number, string>)[d.mind.n]}`, `Senses by ${(T.SENSES as Record<number, string>)[d.sense].toLowerCase()}`];
}
