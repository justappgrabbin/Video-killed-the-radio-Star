// The drama straight from the I Ching: the judgement opens it, the six lines are its six scenes from the bottom
// up, and the moving line is where it breaks. The lower trigram is the self, so the lead speaks lines 1 to 3;
// the upper trigram is the other, so the co-star answers with 4 to 6. No line of the story is made up.
import { judgementOf, lineOf, type Book } from './books';
import type { Beat, Drama, Mood } from './drama';
import { FLAVORS, type Flavor } from './flavors';
import { changeLine, gateOf, glyphOf, partner } from './yijing';

/** Legge describes each line; the actor says what the line shows. */
export function spoken(s: string): string {
  let t = s.replace(/^(In )?the (first|second|third|fourth|fifth|sixth|topmost|top|lowest)( (dynamic|magnetic))? line,?( (dynamic|magnetic),?)?/i, '').replace(/^[ ,]*(we (see|find|have)|shows?|suggests?|indicates?|represents?|exhibits?|describes?|seems to show|is suggestive of)( us)?( how| that)? /i, '');
  t = t.replace(/\b(its|the) subject of\b/gi, 'the one of'); const had = /\b(its|the) subject\b/i.test(t);
  t = t.replace(/\b(its|the) subject's\b/gi, 'your').replace(/\b(its|the) subject (has|is|does|was|goes|looks|keeps|gets|makes|takes)\b/gi, (_, __, v: string) => `you ${({ has: 'have', is: 'are', does: 'do', was: 'were', goes: 'go', looks: 'look', keeps: 'keep', gets: 'get', makes: 'make', takes: 'take' } as Record<string, string>)[v.toLowerCase()]}`).replace(/\b(its|the) subject\b/gi, 'you').replace(/^you (?=\w+ing\b)/i, 'you are ').replace(/^you (as|with|in|like|exceeding) /i, 'you, $1 ').replace(/^,\s*/, '').trim();
  // once the line is said to someone, its he and she are you, unless another person has walked in
  if (had && !/\b(man|men|king|chief|prince|ruler|duke|count|lady|wife|husband|friends?|maiden|officer|one)\b/i.test(t)) t = t.replace(/\b(he|she) (has|is|does|was|goes)\b/gi, (_, __, v: string) => `you ${({ has: 'have', is: 'are', does: 'do', was: 'were', goes: 'go' } as Record<string, string>)[v.toLowerCase()]}`).replace(/\b(he|she) ([a-z]{3,}?)(es|s)\b(?<!ss)/gi, (_, __, v: string, e: string) => `you ${v}${e === 'es' && !/(sh|ch|ss|x|z|o)$/.test(v) ? 'e' : ''}`).replace(/, and is\b/g, ', and are').replace(/\b(himself|herself)\b/gi, 'yourself').replace(/\b(he|she|him)\b/gi, 'you').replace(/\b(his|her)\b/gi, 'your');
  t = (t || s).replace(/([.!?] )([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase()); return t[0].toUpperCase() + t.slice(1);
}
const BAD = /\b(evil|peril|perilous|danger|dangerous|regret|repent\w*|error|misfortune|ruin|destruction|injur\w*|blood|tears|weep\w*|calamit\w*|die|death|lost|loses|disgrace|humiliat\w*|pitfall|trouble|distress|break\w*|harm|obstruct\w*|captive|ominous|shame)\b/gi, GOOD = /\b(good fortune|great fortune|fortunate|success|advantage\w*|auspicious|progress|no error|without (error|blame)|no (blame|cause)|joy|happy|harmony|propitious|promising|rewarding|great man|union|gain)\b/gi, FIGHT = /\b(blood|fight\w*|battle|smit\w*|strik\w*|wound\w*|stripes|attack\w*|cut\w* off|breaks|hunting|taking|arrow|shoot\w*|contend\w*)\b/i, GO = /\b(retir\w*|retreat\w*|withdraw\w*|go(es|ing)? forth|depart\w*|return\w*|leav\w*|cross\w*)\b/i;
const read = (s: string) => { const good = s.match(GOOD)?.length ?? 0, bad = (s.replace(/no error|without error|no misfortune/gi, '').match(BAD) ?? []).length; return good === bad ? 0 : good > bad ? 1 : -1; };

export function buildOracle(gate: number, line: number, book: Book, flavor: Flavor, before?: string): Drama {
  const result = changeLine(gate, line), other = partner(gate, line), bits = gateOf(gate).bits, cues = FLAVORS[flavor].cues;
  const secs = (s: string, lo = 3.4) => Math.max(lo, Math.min(14, 1.7 + s.split(/\s+/).length * 0.37));
  const beats: Beat[] = [
    { id: 'photo', label: 'You', gate, figure: 'photo', shot: 'medium', speaker: before ? 'narrator' : 'title', text: before ? `Last time: ${before}` : '', seconds: before ? secs(before) + 1 : 2 },
    { id: 'title', label: 'Hexagram', gate, line, figure: 'glyph', shot: 'medium', speaker: 'title', text: `${glyphOf(gate)} ${gateOf(gate).name}\n${book.name}`, seconds: 3.6 },
  ];
  const j = judgementOf(book, gate); beats.push({ id: 'judgement', label: 'The judgement', gate, figure: 'two', shot: 'wide', speaker: 'narrator', text: j, moods: ['cold', 'calm'], act: { type: 'enter', by: 0 }, seconds: secs(j, 5) });
  for (let l = 1; l <= 6; l++) {
    const raw = lineOf(book, gate, l), text = spoken(raw), by: 0 | 1 = l <= 3 ? 0 : 1, yang = bits[l - 1] === '1', turn = read(raw), moving = l === line, fight = FIGHT.test(raw), go = GO.test(raw);
    const mine: Mood = turn < 0 ? (yang ? 'angry' : 'crying') : turn > 0 ? 'warm' : yang ? 'cold' : 'calm', theirs: Mood = moving ? 'shock' : turn < 0 ? (yang ? 'cold' : 'sad') : turn > 0 ? 'calm' : 'cold';
    const wide = l === 1 || l === 4 || (fight && moving) || (go && !moving);
    beats.push({
      id: `line${l}`, label: `Line ${l}${moving ? ', moving' : ''}`, gate: moving ? gate : l % 2 ? gate : other.gate, line: l, figure: wide ? 'two' : by ? 'partner' : 'you', shot: wide ? 'wide' : 'close', speaker: by ? 'partner' : 'you', text,
      moods: by ? [theirs, mine] : [mine, theirs], cut: l > 1, camera: moving ? 'crash' : wide ? undefined : 'push', sting: moving, act: moving && fight ? { type: 'slap', by } : wide && l === 4 ? { type: 'closer', by: 1 } : wide && go ? { type: 'leave', by } : undefined, seconds: secs(text) + (moving && fight ? 0.6 : 0), cue: cues[l < line ? 0 : l === line ? 1 : 2],
    });
    if (moving) beats.push({ id: 'change', label: `Line ${l} moves`, gate, toGate: result, line: l, figure: 'glyph', shot: 'medium', speaker: 'title', text: `Line ${l} moves\n${glyphOf(gate)} ${gateOf(gate).name}  →  ${glyphOf(result)} ${gateOf(result).name}`, seconds: 4.4, cue: cues[1] });
  }
  const end = judgementOf(book, result), last = spoken(lineOf(book, result, line)), who: 0 | 1 = line <= 3 ? 1 : 0;
  beats.push({ id: 'becomes', label: 'What it becomes', gate: result, figure: 'two', shot: 'wide', speaker: 'narrator', text: end, moods: ['calm', 'calm'], seconds: secs(end, 5), cue: cues[2] });
  beats.push({ id: 'twist', label: `Line ${line} answers`, gate: result, figure: who ? 'partner' : 'you', shot: 'close', speaker: who ? 'partner' : 'you', text: last, moods: who ? ['shock', 'cold'] : ['cold', 'shock'], camera: 'push', seconds: secs(last), cue: cues[2] });
  beats.push({ id: 'next', label: 'To be continued', gate: result, figure: 'glyph', shot: 'medium', speaker: 'title', text: `To be continued\n${glyphOf(result)} ${gateOf(result).name}`, seconds: 4, cue: cues[2] });
  return { gate, line, result, partnerGate: other.gate, channel: `${other.id} ${other.channel}`, title: `${gateOf(gate).name} ${gate}.${line}`, beats, flavor, hook: last };
}
