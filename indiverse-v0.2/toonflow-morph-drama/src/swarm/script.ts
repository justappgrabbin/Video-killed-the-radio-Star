// A script somebody wrote, put on the stage. One line of the page is one shot:
//   NAME: (how they feel, or what they do) what they say
// "NARRATOR:" is heard and not seen. "#" is the title and "##" is the episode. An episode.json from synth-cinema opens too.
import { type Act, type Beat, type Drama, type Mood } from './drama';
import type { Flavor } from './flavors';
import { moveIn, wordIn } from './mind';
import { changeLine, partner } from './yijing';

export interface Line { who: string; text: string; how: string }
export interface Script { title: string; episode: string; lines: Line[]; roles: string[] }

const pretty = (s: string) => { const t = s.trim().replace(/\s+/g, ' '); return t === t.toUpperCase() && t.length > 3 ? t.toLowerCase().replace(/(^|[\s-])\p{L}/gu, (c) => c.toUpperCase()) : t; };
export const isNarrator = (who: string) => /^(narrator|voice ?over|v\.?o\.?)$/i.test(who);

export function readScript(raw: string): Script {
  const s: Script = { title: '', episode: '', lines: [], roles: [] }, add = (who: string, how: string, text: string) => { if (!text.trim()) return; const seen = s.lines.find((l) => l.who.toLowerCase() === who.toLowerCase()); s.lines.push({ who: seen?.who ?? who, how: how.trim(), text: text.trim() }); };
  if (/^\s*\{/.test(raw)) try { const j = JSON.parse(raw) as { title?: string; episode?: string; scenes?: Array<{ speaker?: string; line?: string; mood?: string }> }; s.title = String(j.title ?? ''); s.episode = String(j.episode ?? ''); for (const q of j.scenes ?? []) add(pretty(String(q.speaker ?? 'Narrator')), String(q.mood ?? ''), String(q.line ?? '')); } catch { /* read it as words instead */ }
  if (!s.lines.length) for (const row of raw.split(/\r?\n/)) {
    const t = row.trim(); if (!t || /^[-=*_]{3,}$/.test(t)) continue;
    const head = /^(#{1,3})\s*(.+)$/.exec(t); if (head) { if (head[1].length === 1 && !s.title) s.title = head[2]; else s.episode ||= head[2]; continue; }
    const named = /^title\s*:\s*(.+)$/i.exec(t); if (named) { s.title = named[1]; continue; }
    const m = /^\*{0,2}(\p{L}[\p{L}\p{N} .'’-]{0,27}?)\*{0,2}\s*(?:\(([^)]*)\))?\s*:\*{0,2}\s*(?:\(([^)]*)\))?\s*(.*)$/u.exec(t);
    if (m && m[1].split(' ').length <= 3) { if (m[4]) add(pretty(m[1]), [m[2], m[3]].filter(Boolean).join(', '), m[4]); else add(pretty(m[1]), [m[2], m[3]].filter(Boolean).join(', '), m[3] ? '...' : ''); } else add('Narrator', '', t.replace(/^\[|\]$/g, ''));
  }
  s.lines = s.lines.slice(0, 40).map((l) => ({ ...l, text: l.text.slice(0, 300) })); s.roles = [...new Set(s.lines.filter((l) => !isNarrator(l.who)).map((l) => l.who))]; return s;
}

const MOODS: Array<[Mood, RegExp]> = [
  ['crying', /\b(cry|crying|sob|sobbing|tears|weep)/i], ['angry', /\b(angr|angry|furious|mad|shout|yell|scream|snap)/i], ['shock', /\b(shock|scared|afraid|surpris|gasp|panic|terrif)/i],
  ['sad', /\b(sad|sorry|tired|beg|plead|pleading|quiet|hurt)/i], ['warm', /\b(happy|warm|love|smil|laugh|cheer|kind|soft|sweet|proud|excited)/i], ['cold', /\b(cold|dry|flat|suspicious|bored|sarcas|smug|calm threat)/i], ['calm', /\bcalm\b/i],
];
const moodOf = (l: Line): Mood => MOODS.find(([, r]) => r.test(l.how))?.[0] ?? (/!/.test(l.text) ? (/\b(damn|give|stop|never|dare|out|liar|lied|hell)\b/i.test(l.text) ? 'angry' : 'shock') : /\b(sorry|please|miss you)\b/i.test(l.text) ? 'sad' : /\b(love|thank|welcome)\b/i.test(l.text) ? 'warm' : 'calm');
const ACTS: Array<[Act, RegExp]> = [['slap', /\b(slap|hit|smack)/i], ['leave', /\b(leav|walks? (out|away|off)|exit|storms? out)/i], ['dance', /\bdanc/i], ['vanish', /\b(vanish|disappear|poof|glitch)/i], ['enter', /\b(enter|walks? in|comes? in|arriv|bursts? in)/i], ['closer', /\b(closer|steps? (up|forward))/i]];
const back: Record<Mood, Mood> = { calm: 'calm', warm: 'warm', angry: 'shock', sad: 'calm', shock: 'shock', cold: 'cold', crying: 'sad' };

/** `gate` is the place: the hexagram the whole script sounds most like. */
export function buildScript(s: Script, gate: number, line: number, flavor: Flavor): Drama {
  const beats: Beat[] = [], result = changeLine(gate, line), p = partner(gate, line), pair: [string | null, string | null] = [s.roles[0] ?? null, s.roles[1] ?? null], first = [...pair] as typeof pair;
  const time = (t: string) => Math.max(2.4, Math.min(14, 1.6 + t.split(/\s+/).length * 0.37)); let slot: 0 | 1 = 0, shots = 0, last = '';
  const crowd = (as: typeof pair) => (as[0] && as[1] ? 'two' : as[0] ? 'you' : as[1] ? 'partner' : 'glyph') as Beat['figure'];
  beats.push({ id: 'title', label: 'Title', gate, figure: crowd(first), as: first, shot: 'wide', speaker: 'title', text: `${s.title || 'My script'}${s.episode ? `\n${s.episode}` : ''}`, seconds: 3.4, moods: ['calm', 'calm'], cue: 'opening' });
  s.lines.forEach((l, i) => {
    const end = i > s.lines.length * 0.75;
    if (isNarrator(l.who)) { beats.push({ id: `s${i}`, label: 'Narrator', gate: end ? result : gate, figure: crowd(pair), as: [...pair] as typeof pair, shot: 'wide', speaker: 'narrator', text: l.text, seconds: time(l.text), moods: ['calm', 'calm'], camera: 'push' }); last = ''; return; }
    if (l.who !== last && last) slot = slot ? 0 : 1; else if (!last) slot = pair[1] === l.who || (pair[0] !== l.who && !pair[1] && pair[0]) ? 1 : 0;
    const gone = pair[1 - slot]; pair[slot] = l.who; if (gone === l.who) pair[1 - slot] = null;
    const known = moveIn(l.how), act = known ? undefined : ACTS.find(([, r]) => r.test(l.how))?.[0], move = act ? null : wordIn(l.how), hit = act === 'slap' ? s.roles.find((r) => r !== l.who && new RegExp(`\\b${r.replace(/[^\p{L}\p{N} ]/gu, '.')}\\b`, 'iu').test(l.how)) : undefined; if (hit) pair[1 - slot] = hit;
    const both = !!(pair[0] && pair[1]) && (act === 'slap' || act === 'leave' || act === 'enter' || act === 'closer' || (l.who !== last && shots++ % 3 === 2)), mood = moodOf(l), moods: [Mood, Mood] = slot ? [back[mood], mood] : [mood, back[mood]];
    beats.push({ id: `s${i}`, label: l.who, gate: end ? result : gate, figure: both ? 'two' : slot ? 'partner' : 'you', as: [...pair] as typeof pair, shot: both ? 'wide' : mood === 'angry' || mood === 'crying' || mood === 'shock' ? 'close' : 'medium', speaker: slot ? 'partner' : 'you', text: l.text === '...' ? '' : l.text, seconds: act && l.text === '...' ? 3.6 : time(l.text), moods, act: act && (act !== 'slap' || both) ? { type: act, by: slot } : undefined, move: move ? { ...move, by: slot } : undefined, cut: i > 0 && !isNarrator(s.lines[i - 1].who), camera: mood === 'angry' || mood === 'shock' ? 'crash' : undefined, sting: act === 'slap' || (mood === 'shock' && flavor !== 'funny') || undefined });
    last = l.who; if (act === 'leave' || act === 'vanish') { pair[slot] = null; last = ''; }
  });
  return { gate, line, result, partnerGate: p.gate, channel: p.channel, title: s.title || 'My script', beats, flavor };
}

/** Notes, never changes. After the short-drama rules in ai-short-drama-agent: short lines, no slow narrator opening, a hook at the end, under two minutes. */
export function notesOn(s: Script): string[] {
  const out: string[] = [], n = (l: Line) => l.text.split(/\s+/).length, long = s.lines.filter((l) => n(l) > 18), secs = s.lines.reduce((t, l) => t + 1.6 + n(l) * 0.37, 3.4), end = s.lines[s.lines.length - 1], slow = s.lines.findIndex((l) => !isNarrator(l.who));
  if (slow > 2 || (slow === -1 && s.lines.length > 2)) out.push('The narrator talks for a while before anyone else does. Starting on a person grabs faster.');
  if (long.length) out.push(`${long.length === 1 ? 'One line is' : `${long.length} lines are`} long, like "${long[0].text.split(/\s+/).slice(0, 5).join(' ')}...". Short ones hit harder.`);
  if (s.lines.length > 3 && end && !/[?!…]|\.\.\.|\b(next time|tomorrow|until|wait|probably|behind you)\b/i.test(end.text)) out.push('It ends quietly. A question, a secret or a threat makes people want the next one.');
  if (secs > 120) out.push(`It runs about ${Math.round(secs / 60 * 10) / 10} minutes. Most shorts stay under two.`);
  return out;
}
