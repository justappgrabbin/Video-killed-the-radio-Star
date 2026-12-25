// What happened in the town, as a drama for the stage. Nothing is made up here: every shot is something that took place, where
// and when it took place, with the people who were in it, and their faces show how they stand with each other after it.
import type { Beat, Drama, Mood } from '../swarm/drama';
import type { Flavor } from '../swarm/flavors';
import type { Move } from '../swarm/mind';
import { changeLine, gateBetween, partner } from '../swarm/yijing';
import type { Place } from './places';
import { dayOf, design, nameOfNews, partOf, PLACES, TROUBLE, who, type Happening, type PlaceId, type Town } from './town';

export const gateAt = (place: PlaceId, turn: number): number => gateBetween(partOf(turn).sky, PLACES[place].ground);
/** Which happenings make a story. My closest understanding: what changes a life first, then what passes between people, and a day's work last. */
const WEIGHT: Partial<Record<Happening['verb'], number>> = { trouble: 9, take: 9, slight: 8, mend: 8, help: 8, give: 6, tell: 5, teach: 4, ask: 5, practise: 3, 'pick up': 3, visit: 3, go: 1.2, work: 0.6, eat: 0.3, rest: 0.3, wait: 0.2 };
const sentence = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
/** What somebody says while they do it: the deed itself, in the first person. */
function said(t: Town, h: Happening): string | null {
  const o = h.target && t.people.find((p) => p.id === h.target)?.name, it = t.things.find((x) => x.id === h.about)?.name.replace(/^an? /, 'the ');
  switch (h.verb) {
    case 'tell': { const n = t.news.find((x) => x.id === h.told); if (!n) return null; const by = n.by === h.actor ? 'I' : who(t, n.by).name, to = n.to === h.actor ? 'me' : n.to === h.target ? 'you' : who(t, n.to).name, x = t.things.find((q) => q.id === n.item)?.name.replace(/^an? /, 'the ') ?? 'something'; return `${o}, ${n.kind === 'took' ? `${by} ${n.failed ? 'tried to take' : 'took'} ${x} from ${to}` : n.kind === 'gave' ? `${by} gave ${x} to ${to}` : n.kind === 'helped' ? `${by} helped ${to}` : n.kind === 'saved' ? `${by} saved ${to}` : `${by} slighted ${to}`}.`; }
    case 'give': return `${o}, ${it} is for you.`; case 'ask': return `${o}, I need help.`; case 'mend': return `${o}, I want to make it right.`; case 'help': return `${o}, I am here. Hold on to me.`;
    default: return null;
  }
}
export interface Step { /** The town after it. */ town: Town; before: Town }
/** Drama out of one or more parts of a day. `mine` are the people whose story it is: you, and Synthia. */
export function townDrama(steps: Step[], o: { mine: string[]; flavor: Flavor; title?: string; most?: number; feelingsOf?: number }): Drama {
  const end = steps.at(-1)!, t = end.town, beats: Beat[] = [], seconds = (s: string) => Math.max(2.8, Math.min(12, 1.6 + s.split(/\s+/).length * 0.37)), name = (id: string) => who(t, id).name;
  const heard = new Set<string>(), all = steps.flatMap((s, si) => s.town.last.map((h, i) => { const mine = o.mine.includes(h.actor) || (h.target && o.mine.includes(h.target)) || h.by.some((x) => o.mine.includes(x)); let w = (WEIGHT[h.verb] ?? 1) + (h.told === 'passed' ? 14 : 0); if (h.verb === 'tell') { if (heard.has(h.told ?? '')) w -= 2.5; heard.add(h.told ?? ''); } if (o.mine.includes(h.actor)) w += 6; else if (mine) w += 4; return { h, s, si, i, w, text: s.town.telling[i] ?? '' }; })).filter((x) => x.text);
  const picked = [...all].sort((a, b) => b.w - a.w || a.si - b.si || a.i - b.i).slice(0, o.most ?? 7).sort((a, b) => a.si - b.si || a.i - b.i);
  const place = (s: Step, id: PlaceId, h?: Happening): Place => ({ id, seed: t.seed, part: s.before.turn % 4, trouble: h?.verb === 'trouble' ? TROUBLE[id] : undefined, things: s.town.things.filter((x) => x.place === id).map((x) => x.name) });
  /** A face shows where its owner stands: what they feel for the other, how their body is, and what was just done to them. */
  const face = (s: Step, id: string, other: string | undefined, h: Happening): Mood => { const p = s.town.people.find((q) => q.id === id)!, was = s.before.people.find((q) => q.id === id)!, f = other ? p.favor[other] ?? 50 : 50, d = other ? f - (was.favor[other] ?? 50) : 0;
    if (h.verb === 'trouble') return 'shock'; if (d <= -12) return design(p).mind.side === 'left' ? 'angry' : 'crying'; if (p.health < 35) return 'sad'; if (d >= 10 || f >= 70) return 'warm'; if (f <= 30) return 'cold'; if (f <= 40) return 'sad'; return f >= 58 ? 'warm' : 'calm'; };
  const first = picked[0], day = dayOf(steps[0].before.turn), last = dayOf(end.before.turn), when = steps.length === 1 ? `Day ${day}, ${partOf(end.before.turn).name}` : day === last ? `Day ${day}` : `Days ${day} to ${last}`, title = o.title ?? when, here = first?.h.place ?? who(t, o.mine[0] ?? t.people[0].id).place, start = first?.s ?? end;
  const star = first?.h.actor ?? o.mine[0] ?? t.people[0].id;
  beats.push({ id: `${end.before.turn}-title`, label: 'Title', gate: gateAt(here, start.before.turn), figure: 'you', as: [name(star), null], shot: 'wide', speaker: 'title', text: `${title}\n${title === when ? sentence(PLACES[here].name) : when}`, seconds: 3, moods: ['calm', 'calm'], cue: 'opening', place: place(start, here) });
  const MOVE: Partial<Record<Happening['verb'], Move>> = { give: 'heart', tell: 'lean', ask: 'shrug', teach: 'point', practise: 'fist', visit: 'wave', mend: 'heart' };
  picked.forEach(({ h, s, text }, i) => {
    const other = h.target && s.town.people.some((p) => p.id === h.target) ? h.target : h.verb === 'trouble' ? h.by[1] : undefined, as: [string, string | null] = [name(h.actor), other ? name(other) : null], words = said(s.town, h), moods: [Mood, Mood] = [face(s, h.actor, other, h), other ? face(s, other, h.actor, h) : 'calm'], hard = h.verb === 'trouble' || h.verb === 'take' || h.verb === 'slight';
    const base = { gate: gateAt(h.place, s.before.turn), as, moods, place: place(s, h.place, h), event: `town:${h.verb}`, label: sentence(PLACES[h.place].name) };
    beats.push({ ...base, id: `${s.before.turn}-${i}`, figure: other ? 'two' : 'you', shot: other ? 'wide' : 'medium', speaker: 'narrator', text, seconds: seconds(text), act: h.verb === 'go' ? { type: 'enter', by: 0 } : hard && other && h.verb !== 'trouble' ? { type: 'closer', by: 0 } : undefined, sting: hard || undefined, camera: hard ? 'crash' : 'push' });
    if (words) beats.push({ ...base, id: `${s.before.turn}-${i}w`, label: name(h.actor), figure: 'you', shot: 'medium', speaker: 'you', text: words, seconds: seconds(words), cut: true, move: MOVE[h.verb] ? { type: MOVE[h.verb] as Move, by: 0 } : undefined });
  });
  // how they came out of it
  const lines = steps.flatMap((s) => s.town.telling.slice(s.town.last.length).filter(Boolean)), close = lines.slice(-2).join(' ');
  if (close) { const lastly = picked.at(-1), as: [string, string | null] = lastly ? beats.at(-1)!.as as [string, string | null] : [name(star), null], id = who(t, t.people.find((p) => p.name === as[0])!.id).place; beats.push({ id: `${end.before.turn}-after`, label: 'After', gate: gateAt(id, end.before.turn), figure: as[1] ? 'two' : 'you', as, shot: 'wide', speaker: 'narrator', text: close.split(/(?<=\.)\s+/).slice(-3).join(' '), seconds: seconds(close), moods: beats.at(-1)?.moods ?? ['calm', 'calm'], camera: 'pull', place: place(end, id) }); }
  if (beats.length === 1) { const text = `${name(star)} ${steps.length > 1 ? 'lived quietly' : 'let it happen'}.`; beats.push({ ...beats[0], id: `${end.before.turn}-quiet`, label: 'Quiet', speaker: 'narrator', text, seconds: seconds(text), cue: undefined }); }
  const gate = beats[0].gate, line = 1 + (t.turn % 6), p = partner(gate, line);
  return { gate, line, result: changeLine(gate, line), partnerGate: p.gate, channel: p.channel, title, beats, flavor: o.flavor };
}
export const newsLine = (t: Town, id: string) => sentence(nameOfNews(t, t.news.find((n) => n.id === id)!));
