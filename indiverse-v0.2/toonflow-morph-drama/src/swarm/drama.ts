// A short made from one gate and line. Nothing here is a per-gate script: each scene is a hexagram
// operation (nuclear, channel, opposite, moving line), and the words come from the gates it lands on.
import type { Cue, Flavor } from './flavors';
import type { SwarmMemory } from './memory';
import type { Move } from './mind';
import { changeLine, gateOf, glyphOf, nuclear, opposite, partner } from './yijing';

export type Role = 'you' | 'partner' | 'glyph' | 'photo' | 'two';
export type Mood = 'calm' | 'warm' | 'angry' | 'sad' | 'shock' | 'cold' | 'crying';
export type Act = 'enter' | 'closer' | 'slap' | 'leave' | 'dance' | 'vanish';
export interface Beat {
  id: string;
  label: string;
  gate: number;
  /** Second state of the glyph, when a line moves during the beat. */
  toGate?: number;
  line?: number;
  figure: Role;
  shot: 'wide' | 'medium' | 'close';
  speaker: 'narrator' | 'you' | 'partner' | 'title';
  text: string;
  seconds: number;
  /** Faces: the lead, then the co-star. */
  moods?: [Mood, Mood];
  /** What someone does: 0 is the lead, 1 is the co-star. */
  act?: { type: Act; by: 0 | 1 };
  /** What they do with their body while they talk. `own`: they chose it themselves. */
  move?: { type: Move; by: 0 | 1; own?: boolean; /** The move as a word of bits (verb.ts). */ word?: number };
  camera?: 'push' | 'crash' | 'pull' | 'pan' | 'tilt' | 'orbit' | 'static';
  /** How much of the person the director shows, and which way they look (1 is the right of the screen). */
  frame?: 'two' | 'full' | 'knees' | 'close'; eyes?: -1 | 1;
  /** Same scene, new angle: a fast cut instead of a full morph. */
  cut?: boolean;
  sting?: boolean;
  cue?: Cue;
  /** What happened in AutoNovel's world, for the swarm to learn from. */
  event?: string;
  /** Who stands in the lead's and the co-star's place, by name, when the story has more people than two. */
  as?: [string | null, string | null];
  /** How the lead's and the co-star's bodies are doing: how threatened, and how stirred up. */
  body?: [{ threat: number; charge: number }, { threat: number; charge: number }];
  /** The place in the town where it happens (town/places.ts), painted over the ground of its gate. */
  place?: import('../town/places').Place;
  /** Set when the line came from something the swarm was taught. */
  learned?: boolean;
}
export interface Drama {
  gate: number;
  line: number;
  result: number;
  partnerGate: number;
  channel: string;
  title: string;
  beats: Beat[];
  flavor?: Flavor;
  /** The last cliffhanger, for the next episode to open on. */
  hook?: string;
}

export const LINE_ROLES = ['Investigator', 'Hermit', 'Martyr', 'Opportunist', 'Heretic', 'Role Model'];

// One voice per line. A = the topic gate, N = its nuclear gate.
const VOICE: Array<{ inner: string; turn: string; close: string }> = [
  {
    inner: 'I am not moving until I know what {A} is standing on.',
    turn: 'So I looked underneath. What I found there was {N}.',
    close: 'Now I know what holds me up.',
  },
  {
    inner: 'I was fine alone with {A}. Nobody asked me to open the door.',
    turn: 'Then somebody called my name. Behind the door was {N}.',
    close: 'I did not have to leave myself to be seen.',
  },
  {
    inner: 'I have tried {A} every wrong way there is.',
    turn: 'It broke in my hands. Inside it was {N}.',
    close: 'Every piece I dropped showed me the path.',
  },
  {
    inner: '{A} only works with the right people in the room.',
    turn: 'I stopped knocking for strangers and asked a friend about {N}.',
    close: 'The door opened because someone knew me.',
  },
  {
    inner: 'They think I came here to fix {A} for all of them.',
    turn: 'I told them what I can do, and what I cannot. That took {N}.',
    close: 'They can keep the legend. I kept what is true.',
  },
  {
    inner: 'I have watched {A} from the roof for a long time.',
    turn: 'So I came down. On the way I passed through {N}.',
    close: 'I am not above it any more. I am living it.',
  },
];

const sayTime = (s: string) => Math.max(4.2, Math.min(9, 2.2 + s.split(/\s+/).length * 0.36));

export function buildDrama(gate: number, line: number, memory?: SwarmMemory): Drama {
  const topic = gateOf(gate);
  const inside = nuclear(gate);
  const against = opposite(gate);
  const result = changeLine(gate, line);
  const other = partner(gate, line);
  const fill = (s: string) => s.replace(/\{A\}/g, topic.name).replace(/\{N\}/g, gateOf(inside).name);
  const voice = VOICE[line - 1];

  const raw: Array<Omit<Beat, 'seconds'> & { seconds?: number }> = [
    { id: 'photo', label: 'You', gate, figure: 'photo', shot: 'medium', speaker: 'title', text: '', seconds: 2.6 },
    {
      id: 'title', label: 'The topic', gate, line, figure: 'glyph', shot: 'medium', speaker: 'title',
      text: `Gate ${gate}.${line}  ${topic.name}\n${topic.title} · ${LINE_ROLES[line - 1]}`, seconds: 4.2,
    },
    { id: 'open', label: 'Hexagram', gate, figure: 'you', shot: 'wide', speaker: 'narrator', text: topic.judgement },
    { id: 'inner', label: 'Nuclear: what is inside', gate: inside, figure: 'you', shot: 'close', speaker: 'you', text: fill(voice.inner) },
    {
      id: 'meet', label: `Channel ${other.id}`, gate: other.gate, figure: 'partner', shot: 'medium', speaker: 'partner',
      text: `You carry ${topic.name}. I carry ${gateOf(other.gate).name}. Put together, that is ${other.channel}.`,
    },
    {
      id: 'against', label: 'Opposite: every line turned', gate: against, figure: 'partner', shot: 'close', speaker: 'partner',
      text: `Turn everything you are upside down and you get ${gateOf(against).name}. Can you stand there too?`,
    },
    { id: 'turn', label: 'The answer', gate: inside, figure: 'you', shot: 'close', speaker: 'you', text: fill(voice.turn) },
    {
      id: 'change', label: `Line ${line} moves`, gate, toGate: result, line, figure: 'glyph', shot: 'medium', speaker: 'title',
      text: `Line ${line} moves\n${glyphOf(gate)} ${gate}  →  ${glyphOf(result)} ${result}`, seconds: 5,
    },
    { id: 'after', label: 'What it becomes', gate: result, figure: 'you', shot: 'wide', speaker: 'narrator', text: gateOf(result).judgement },
    { id: 'close', label: 'Last line', gate: result, figure: 'you', shot: 'close', speaker: 'you', text: voice.close, seconds: 5.4 },
  ];

  // What it was taught at a gate is said there in place of the starting words.
  const used = new Set<string>();
  for (const b of raw) {
    if (b.speaker === 'title') continue;
    const r = memory?.recall(b.gate, used) ?? (b.id === 'open' || b.id === 'inner' ? memory?.recall(gate, used) : null);
    if (r) { used.add(r.text); b.text = r.text; b.learned = true; }
  }

  return {
    gate, line, result, partnerGate: other.gate, channel: `${other.id} ${other.channel}`,
    title: `${topic.name} ${gate}.${line}`,
    beats: raw.map((b) => ({ ...b, seconds: b.seconds ?? sayTime(b.text) })),
  };
}
