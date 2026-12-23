// A move is a word. It is built the way a Bantu verb is built, from a root and extensions, and every piece is one bit.
// The extensions are the reconstructed Proto-Bantu ones: causative -ic-, applicative -id-, reciprocal -an-, contactive
// -at-, reversive -ud-, stative -am-, passive -u-, and doubling the root for "again and again".
// A line somebody says is read into the same sixteen bits, so Klein's analogy works across the two:
// *AB is the operator between A and B (strong equivalence, bit by bit), and *C*AB is what stands to C as B stands to A.
import type { Beat } from './drama';

export const BIT = { hand: 1, head: 2, trunk: 4, feet: 8, up: 16, out: 32, open: 64, one: 128, cause: 256, at: 512, both: 1024, touch: 2048, undo: 4096, hold: 8192, done: 16384, again: 32768 } as const;
export type Piece = keyof typeof BIT;
const PIECES = Object.keys(BIT) as Piece[], ALL = 0xffff, B = BIT;
export const has = (w: number, p: Piece) => (w & BIT[p]) !== 0;
export const say = (...p: Piece[]) => p.reduce((w, q) => w | BIT[q], 0);
/** Klein's strong equivalence: 1 where the two agree. */
export const ato = (a: number, b: number) => ~(a ^ b) & ALL;
/** a is to b as c is to what? */
export const analogy = (a: number, b: number, c: number) => ato(c, ato(a, b));
export const apart = (a: number, b: number) => { let x = a ^ b, n = 0; while (x) { n += x & 1; x >>= 1; } return n; };

/** Klein warns that an analogy can come out with parts that contradict each other. These are the ones a body cannot do. */
export function possible(w: number): number {
  if (!(w & 15)) return 0; // nothing moves without a root
  if (has(w, 'touch')) w = (w | B.hand) & ~B.out; // a hand on yourself is not stretched out
  if (has(w, 'one')) w &= ~B.open; // one finger, or all of them
  if (has(w, 'again')) w &= ~B.hold; // over and over, or held still
  if (has(w, 'done')) w &= ~B.cause; // it happens to you, or you make it happen
  if (has(w, 'one') && has(w, 'both') && has(w, 'touch')) w &= ~B.both; return w;
}

const YOU = /\b(you|your|yours|yourself|everybody|everyone|team|guys|hey|hello|hi|listen|look)\b/i, WE = /\b(we|us|our|together|each other|both|all of)\b/i, ME = /\b(i|me|my|mine|myself|heart|feel)\b/i;
/** What a line is made of, in the same pieces. */
export function readLine(text: string, mood = 'calm'): number {
  let w = 0; const t = ` ${text} `, on = (p: Piece, r: RegExp | boolean) => { if (typeof r === 'boolean' ? r : r.test(t)) w |= BIT[p]; };
  on('hand', /\b(give|take|gave|took|hold|make|made|build|built|rebuild|write|wrote|file|hand|throw|bring|put|stop)\b/i); on('head', /\b(yes|yeah|no|okay|ok|know|think|see|saw|hear|heard|remember|forget|believe|right|sure|look|guess)\b/i); on('trunk', /\b(feel|tired|sorry|sad|love|hate|hurt|alone|scared|afraid|laugh|funny|please)\b/i); on('feet', /\b(go|going|come|came|leave|left|run|ran|walk|win|won|dance|party|away|finally|here)\b/i);
  on('up', /!/.test(t) || mood === 'angry' || mood === 'shock' || /\b(wow|yay|finally|never|hello|sky|roof|up)\b/i.test(t)); on('out', /\b(there|that|those|out|everywhere|all|whole|world|them)\b/i); on('open', ['warm', 'sad', 'crying', 'shock'].includes(mood) || /\b(please|welcome|promise|thank|maybe|friend|friends|hello|goodbye)\b/i.test(t)); on('one', /\b(this|that|it was|only|one|the one|who|which)\b/i);
  on('cause', /^\W*(give|stop|let|make|get|go|tell|look|listen|do not|don't|come|bring|put|leave)\b/i); on('at', YOU); on('both', WE); on('touch', ME); on('undo', /\b(not|no|never|nothing|nobody|can't|cannot|won't|don't|didn't|undo|back|without|leave|gone|over|wrong)\b|n't\b/i); on('hold', /\b(am|is|are|was|were|be|been|have|has|had|stay|still|wait|always)\b/i); on('done', /\b(was|were|got|been|happened)\b.*\b(to me|by|\w+ed)\b|\b(help|scared|afraid|behind)\b/i); on('again', /\b(again|every|always|more|another|over and over|days|keep)\b/i.test(t) || /\b(\w{3,})\b.*\b\1\b/i.test(t)); return w;
}
/** A direction in a script, piece by piece: "(raises both hands)", "(points at himself)", "(stomps one foot)". */
export function readHow(how: string, base = 0): number {
  let w = base; const t = how.toLowerCase(), on = (p: Piece, r: RegExp) => { if (r.test(t)) w |= BIT[p]; };
  if (!base) { on('hand', /\b(hands?|arms?|fists?|fingers?|palms?|claps?|reach|reaches|throws?|grabs?|high five|surrender\w*)\b|\b(covers?|holds?|touch\w*|rubs?) (her|his|their)\b/); on('head', /\b(head|chin|bows?|looks?|nose|tilts?)\b/); on('trunk', /\b(body|shoulders?|chest|sway|sways|bends?|bows?|hips?|collapses?|twists?)\b/); on('feet', /\b(foot|feet|legs?|stomps?|stamps?|hops?|leaps?|kicks?|steps?|marches|spins?)\b/); on('open', /\b(open|palms?|hands?|claps?|surrender\w*)\b/); on('touch', /\bon (her|his|their|my) (chest|heart|head|face|cheek|mouth|hips?|belly|stomach)|\b(covers?|holds?|touch\w*|rubs?) (her|his|their)\b/); }
  on('up', /\b(up|rais\w+|high|sky|over (her|his|their) head|leaps?|hops?|surrender\w*)\b|\b(on|over|to|covers?|holds?|touch\w*|rubs?) (her|his|their|my) (face|head|cheeks?|mouth|eyes?|chin|nose)\b/); on('out', /\b(out|wide|reach\w*|stretch\w*|throws?|kicks?)\b/); on('one', /\b(one finger|a finger|finger)\b/); on('cause', /\b(orders?|push\w*|makes?|scares?|startles?)\b/); on('at', /\bat\b|\bto(ward)?s? (?!the sky)/); on('both', /\b(both|two|hands|arms|together|everyone|claps?|surrender\w*)\b/); on('undo', /\b(away|back|down|behind|refus\w+)\b/); on('hold', /\b(holds?|still|slowly|freez\w+|keeps?)\b/); on('again', /\b(again|over and over|keeps|shak\w+|fast|claps?|stomps?|marches|repeatedly|twice)\b/);
  if (/\b(fists?|clench\w*)\b/.test(t)) w &= ~B.open; if (/\b(himself|herself|themselves|myself|itself)\b/.test(t)) w = (w | B.touch) & ~B.at; if (/\bsurrender/.test(t)) w = (w | B.done) & ~B.again; return possible(w);
}

/** Which pieces a line may change in a move. The root stays: a wave is still a wave. */
const BENDS = B.up | B.both | B.again | B.undo | B.cause | B.at;
/** Only pieces the words carried the first time can carry over: where that line and its move agreed.
 *  The move for this line: what stands to it as `move` stands to the line that move was learned on. */
export function bend(move: number, learned: number, line: number): number { const carried = ato(learned, move) & BENDS; return possible((move & ~carried) | (analogy(learned, move, line) & carried)); }

const WORDS: Array<[number, number, string]> = [ // all of these, none of those
  [say('hand', 'touch', 'up'), 0, 'hand to face'], [say('trunk', 'hand', 'touch'), 0, 'holds belly'], [say('hand', 'touch', 'one'), 0, 'points at themself'], [say('hand', 'touch', 'both'), 0, 'hands on heart'], [say('hand', 'touch'), 0, 'hand on heart'], [say('hand', 'one', 'both'), 0, 'points with both hands'], [say('hand', 'one', 'undo'), 0, 'points away'], [say('hand', 'one', 'up'), 0, 'points up'], [say('hand', 'one'), 0, 'points'],
  [say('feet', 'up'), 0, 'jumps'], [say('hand', 'done', 'both'), 0, 'hands up, backs off'], [say('trunk', 'done'), 0, 'steps back'], [say('trunk', 'hand', 'both', 'out'), B.up, 'shrugs'], [say('hand', 'up', 'open', 'both'), 0, 'waves both arms'], [say('hand', 'up', 'open'), 0, 'waves'], [say('hand', 'up', 'both'), B.open, 'shakes both fists'], [say('hand', 'up'), B.open, 'shakes a fist'], [say('hand', 'both', 'open', 'again'), B.out, 'claps'], [say('hand', 'both'), 0, 'opens both hands'], [say('hand', 'open'), 0, 'reaches out'], [say('hand'), 0, 'makes a fist'],
  [say('head', 'again', 'undo'), 0, 'shakes head'], [say('head', 'again'), 0, 'nods'], [say('head', 'undo'), 0, 'looks away'], [say('trunk', 'undo'), 0, 'turns away'], [say('trunk', 'again'), 0, 'rocks'], [say('head', 'trunk'), 0, 'bows'], [say('trunk'), 0, 'leans in'], [say('head', 'up'), 0, 'chin up'], [say('head'), 0, 'tilts head'], [say('feet', 'again'), 0, 'stomps'], [say('feet'), 0, 'steps up'],
];
export const nameOf = (w: number) => WORDS.find(([a, n]) => (w & a) === a && !(w & n))?.[2] ?? 'moves';
export const piecesOf = (w: number) => PIECES.filter((p) => has(w, p));
export const lineOf = (b: Beat) => readLine(b.text, b.moods?.[b.speaker === 'partner' ? 1 : 0]);
