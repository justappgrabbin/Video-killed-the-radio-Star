// How the characters decide what to do with their bodies. Nobody writes it down for them: every line presses on the
// moves that could answer it, and Cynthia's PressureMesh (Sovereign First Mind, unchanged) weighs that need against
// what has worked before. Your own directions are its lessons, and so are "more like this" and "less like this".
import type { Beat, Drama, Mood } from './drama';
import { bend, lineOf, readHow, readLine, say } from './verb';
import { PressureMesh } from './vendor/first-mind/PressureMesh.mjs';

export type Move = 'point' | 'wave' | 'fist' | 'heart' | 'facepalm' | 'shrug' | 'nod' | 'shakes' | 'lean' | 'jump' | 'laugh' | 'away' | 'recoil';
/** What each move answers: feelings, words, and the way it is written in a script. */
interface Skill { says: string; /** The move, as a word of bits, and a line it belongs to: the pair every analogy starts from. */ word: number; line: string; moods: Partial<Record<Mood, number>>; cue: RegExp; how: RegExp }
export const MOVES: Record<Move, Skill> = {
  point: { says: 'points', word: say('hand', 'out', 'one', 'at', 'hold'), line: 'You did this.', moods: { angry: 0.7, cold: 0.45 }, cue: /\b(you|your|there|him|her|them|that one)\b/i, how: /\bpoint/i },
  wave: { says: 'waves', word: say('hand', 'up', 'out', 'open', 'at', 'again'), line: 'Hello there, my friend.', moods: { warm: 0.4, calm: 0.15 }, cue: /\b(hi|hello|hey|bye|goodbye|welcome|over here|good (morning|night))\b/i, how: /\bwav(e|es|ing)\b/i },
  fist: { says: 'shakes a fist', word: say('hand', 'up', 'at', 'again'), line: 'Give me that!', moods: { angry: 0.75 }, cue: /\b(give|damn|never|stop|dare|swear|fight|mine)\b/i, how: /\b(fist|threat)/i },
  heart: { says: 'hand on heart', word: say('hand', 'open', 'touch', 'hold'), line: 'I love you, I promise.', moods: { warm: 0.6, sad: 0.5, crying: 0.6 }, cue: /\b(love|promise|heart|sorry|please|thank|believe|miss)\b/i, how: /\b(hand (on|to) (her|his|their|my)? ?(heart|chest)|heart)\b/i },
  facepalm: { says: 'facepalms', word: say('hand', 'up', 'open', 'touch', 'hold'), line: 'It is wrong again.', moods: { cold: 0.4, sad: 0.3 }, cue: /\b(again|seriously|wrong|oh no|why me|unbelievable|rebuild|mistake)\b/i, how: /\b(facepalm|face ?palm|covers (her|his|their) (face|eyes))/i },
  shrug: { says: 'shrugs', word: say('hand', 'trunk', 'out', 'open', 'both'), line: 'Maybe it is.', moods: { calm: 0.35, cold: 0.35 }, cue: /\b(maybe|probably|guess|whatever|don't know|do not know|who knows|nobody|just)\b/i, how: /\bshrug/i },
  nod: { says: 'nods', word: say('head', 'again'), line: 'Yes, I know.', moods: { warm: 0.4, calm: 0.35 }, cue: /\b(yes|yeah|okay|ok|right|exactly|of course|true|sure)\b/i, how: /\bnod/i },
  shakes: { says: 'shakes head', word: say('head', 'again', 'undo'), line: 'No, I do not know.', moods: { sad: 0.45, cold: 0.45, angry: 0.3 }, cue: /\b(no|not|never|nothing|can't|cannot|won't|didn't|don't)\b/i, how: /\bshak(e|es|ing) (her|his|their|my)? ?head/i },
  lean: { says: 'leans in', word: say('trunk', 'at', 'hold'), line: 'Listen, tell me the secret.', moods: { cold: 0.4, calm: 0.25, angry: 0.35 }, cue: /\b(listen|secret|between us|tell me|where|who|what|truth)\b/i, how: /\bleans? in/i },
  jump: { says: 'jumps', word: say('hand', 'feet', 'up', 'both', 'again'), line: 'We finally won!', moods: { shock: 0.6, warm: 0.35 }, cue: /\b(wow|yay|finally|yes!|we did it|won|surprise|oh my)\b/i, how: /\b(jump|hops?|leaps?)/i },
  laugh: { says: 'laughs', word: say('hand', 'trunk', 'open', 'touch', 'again'), line: 'That is so funny.', moods: { warm: 0.6 }, cue: /\b(ha(ha)*|funny|joke|kidding|games?|one more round|lol)\b/i, how: /\b(laugh|giggl|cackl)/i },
  away: { says: 'looks away', word: say('head', 'trunk', 'undo', 'hold'), line: 'I am alone, it is over.', moods: { sad: 0.55, crying: 0.6, cold: 0.3 }, cue: /\b(leave|alone|forget|over|gone|goodbye|used to|remember)\b/i, how: /\b(looks?|turns?) away/i },
  recoil: { says: 'steps back', word: say('hand', 'trunk', 'up', 'open', 'both', 'done'), line: 'Help, what is behind me!', moods: { shock: 0.75 }, cue: /\b(what|no|ghost|who|alive|scared|help|behind)\b/i, how: /\b(steps? back|recoil|backs? (up|away)|flinch|gasp)/i },
};
export const MOVE_LIST = Object.keys(MOVES) as Move[];
export const moveIn = (how: string): Move | null => MOVE_LIST.find((m) => MOVES[m].how.test(how)) ?? null;
/** A direction as a word: a known move with your changes to it, or one put together from the pieces you named. */
export function wordIn(how: string): { type: Move; word: number } | null {
  const known = moveIn(how); if (known) return { type: known, word: readHow(how, MOVES[known].word) }; const word = readHow(how); if (!word) return null;
  let type: Move = 'lean', near = 99; for (const m of MOVE_LIST) { let x = MOVES[m].word ^ word, n = 0; while (x) { n += x & 1; x >>= 1; } if (n < near) { near = n; type = m; } } return { type, word }; // filed under the closest move it already knows
}

/** The five Human Design Types, by strategy (after hd-field-learning-platform). A Type changes when someone moves and what moves they reach for. */
export type HDType = 'Manifestor' | 'Generator' | 'Manifesting Generator' | 'Projector' | 'Reflector';
export const TYPES: HDType[] = ['Manifestor', 'Generator', 'Manifesting Generator', 'Projector', 'Reflector'];
type Pull = Partial<Record<Move, number>>;
/** What came just before: the other person's line, if there was one. */
interface Before { text: string; move: Move | null }
function pull(type: HDType, b: Beat, before: Before | null, me: string): Pull | 'still' | Move {
  const asked = !!before && /\?/.test(before.text), named = !!before && me.length > 2 && before.text.toLowerCase().includes(me.toLowerCase());
  const gut: Pull = /\b(no|not|never|won't|don't|can't)\b/i.test(b.text) ? { shakes: 0.6 } : { nod: 0.55 };
  if (type === 'Reflector') return before?.move ?? 'still'; // mirrors the one who was just there
  if (type === 'Projector') return asked || named ? { lean: 0.6, point: 0.3, nod: 0.25 } : 'still'; // waits for the invitation
  if (type === 'Generator') return before ? gut : 'still'; // answers from the gut, does not start
  if (type === 'Manifesting Generator') return before ? { ...gut, jump: 0.4, wave: 0.2, point: 0.3 } : { lean: 0.1 }; // answers, then tells everybody
  return asked ? { away: 0.3, shrug: 0.25 } : { point: 0.55, lean: 0.35, fist: 0.25 }; // Manifestor: starts things, and does not like to be asked
}

export interface Lesson { text: string; move: Move; word?: number; good: boolean; from: 'you' | 'rating' }
const KEY = 'morph-acting-1', STOP = new Set('a an and are as at be but by do for from had has have he her him his how i if in is it its just me my of on or our she so that the their them then there they this to too us was we were what when where who will with would you your'.split(' '));
const words = (t: string) => new Set((t.toLowerCase().match(/[a-z']{2,}/g) ?? []).filter((w) => !STOP.has(w)).map((w) => w.replace(/(ing|ed|es|s)$/, '')));

export class Mind {
  lessons: Lesson[] = []; private mesh = new PressureMesh();
  constructor() { try { this.lessons = (JSON.parse(localStorage.getItem(KEY) ?? '[]') as Lesson[]).filter((l) => MOVES[l.move]); } catch { /* starts fresh */ } this.rebuild(); }
  /** Everything it knows is made again from its lessons, so any one of them can be taken back. */
  private rebuild(): void { this.mesh = new PressureMesh(); this.mesh.register('body', { competence: 0.8 }); for (const m of MOVE_LIST) { this.mesh.register(m, { competence: 0.6 }); } for (const l of this.lessons) this.mesh.record(l.move, l.good); }
  private save(): void { try { localStorage.setItem(KEY, JSON.stringify(this.lessons.slice(-400))); } catch { /* private window */ } }
  /** Lines you directed yourself. The same line with the same move counts once. */
  study(list: Array<{ text: string; move: Move; word?: number }>): number { const fresh = list.filter((l) => l.text.trim() && !this.lessons.some((o) => o.from === 'you' && o.text === l.text && o.move === l.move)); if (fresh.length) { this.lessons = [...this.lessons, ...fresh.map((l) => ({ ...l, good: true, from: 'you' as const }))]; this.rebuild(); this.save(); } return fresh.length; }
  rate(list: Array<{ text: string; move: Move }>, good: boolean): void { this.lessons = [...this.lessons, ...list.map((l) => ({ ...l, good, from: 'rating' as const }))]; this.rebuild(); this.save(); }
  back(n = 1): void { this.lessons = this.lessons.slice(0, Math.max(0, this.lessons.length - n)); this.rebuild(); this.save(); }
  get known(): Array<[Move, number]> { const c = new Map<Move, number>(); for (const l of this.lessons) if (l.good) c.set(l.move, (c.get(l.move) ?? 0) + 1); return [...c].sort((a, b) => b[1] - a[1]); }

  /** The best example of a move for a line: which words it was done to, and how it was done. */
  pairFor(move: Move, text: string): { line: number; word: number } { const w = words(text); let best: Lesson | null = null, top = 0; for (const l of this.lessons) if (l.move === move && l.good && l.from === 'you') { let n = 0; words(l.text).forEach((x) => { if (w.has(x)) n++; }); if (n > top) { top = n; best = l; } } return best ? { line: readLine(best.text), word: best.word ?? MOVES[move].word } : { line: readLine(MOVES[move].line), word: MOVES[move].word }; }
  /** How much a line is like the ones it was taught this move on, or taught not to use it on. */
  private echo(move: Move, line: Set<string>): number { let s = 0; for (const l of this.lessons) { if (l.move !== move || !line.size) continue; const w = words(l.text); let n = 0; w.forEach((x) => { if (line.has(x)) n++; }); const like = n / Math.max(1, Math.min(w.size, line.size)); if (Math.abs(s) < like) s = l.good ? like : -like; } return s; }
  /** The move that most wants to come out on this line, or none when nothing presses hard enough. */
  choose(b: Beat, recent: Move[], pulls: Pull = {}): Move | null {
    const slot = b.speaker === 'partner' ? 1 : 0, mood = b.moods?.[slot] ?? 'calm', body = b.body?.[slot], line = words(b.text); let best: Move | null = null, top = 0.145;
    for (const m of MOVE_LIST) {
      const k = MOVES[m], hit = k.cue.test(b.text) ? 1 : 0, echo = this.echo(m, line), at = recent.lastIndexOf(m), rest = at < 0 ? 1 : Math.min(1, (recent.length - at - 1) / 4); // not the same thing again and again
      this.mesh.press(m, { need: (k.moods[mood] ?? 0) + (pulls[m] ?? 0) + hit * 0.3 + Math.max(0, echo) * 1.6, urgency: (body?.charge ?? 0) + Math.max(0, echo) * 0.4 + (/!/.test(b.text) ? 0.4 : 0), unresolved: /\?/.test(b.text) && (m === 'lean' || m === 'shrug' || m === 'recoil' || m === 'point') ? 0.7 : 0, salience: Math.max(hit, echo) });
      const w = this.mesh.weight('body', m, Math.max(0, 0.55 + hit * 0.25 + (pulls[m] ?? 0) * 0.4 + echo * 0.6) * (0.35 + 0.65 * rest)); this.mesh.release(m); if (w > top) { top = w; best = m; }
    }
    return best;
  }
}

/** The same drama with everyone acting. A move that was written in the script always wins. */
export function act(d: Drama, mind: Mind, types: Record<string, HDType | undefined> = {}): Drama {
  const did = new Map<string, Move[]>(); let last: (Before & { who: string }) | null = null;
  return { ...d, beats: d.beats.map((b) => {
    if (b.speaker !== 'you' && b.speaker !== 'partner') return b; const slot = b.speaker === 'partner' ? 1 : 0, who = b.as?.[slot] ?? `*${slot}`, list = did.get(who) ?? [];
    const kind = types[who], p = kind ? pull(kind, b, last && last.who !== who ? last : null, who.replace(/^\*.*/, '')) : {};
    const type = b.move?.type ?? (b.act || !b.text.trim() || p === 'still' ? null : typeof p === 'string' ? p : mind.choose(b, list, p)); last = { who, text: b.text, move: type }; did.set(who, [...list, ...(type ? [type] : ['none' as Move])]);
    if (b.move?.word) return b; // a word written out in the script
    if (!type) return b; const from = mind.pairFor(type, b.text); // the nearest line this move is known from: yours, or the one it was born with
    return { ...b, move: { type, by: slot as 0 | 1, own: !b.move, word: b.move ? MOVES[type].word : bend(from.word, from.line, lineOf(b)) } };
  }) };
}
