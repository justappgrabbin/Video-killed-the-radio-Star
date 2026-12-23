// One episode of a vertical soap, plotted by the gate and line.
//   line            whose kind of trouble it is (six plots)
//   channel circuit what the two are to each other
//   nuclear gate    the secret: upper trigram is the object, lower trigram is what it proves
//   moving line     yang: the lead strikes, yin: the co-star does
//   resulting gate  the cliffhanger, and the topic of the next episode
import { LINE_ROLES, type Beat, type Drama, type Mood } from './drama';
import type { SwarmMemory } from './memory';
import { changeLine, gateOf, glyphOf, lowerOf, nuclear, opposite, partner, upperOf } from './yijing';

const THING: Record<string, string> = {
  Heaven: 'the will', Earth: 'the deed to the house', Thunder: 'the recording', Water: 'the letter',
  Mountain: 'the key to the vault', 'Wind / Wood': 'the plane ticket', Fire: 'the photograph', Lake: 'the contract',
};
const FACT: Record<string, string> = {
  Heaven: 'You were never broke. You own all of it.', Earth: 'This house was mine before I ever walked in.', Thunder: 'You were in the car that night.', Water: 'You have been married this whole time.',
  Mountain: 'You knew where I was. For three years.', 'Wind / Wood': 'Somebody paid you to meet me.', Fire: 'You set that fire yourself.', Lake: 'You signed my name.',
};
const TWIST: Record<string, string> = {
  Heaven: 'Then you should know who your father really is.', Earth: 'The baby is alive.', Thunder: 'He is not dead. He is downstairs.', Water: 'I am not {other}. I am the twin.',
  Mountain: 'Look at the date. You wrote it.', 'Wind / Wood': 'Do not turn around.', Fire: 'I did it because you asked me to. You just do not remember.', Lake: 'It was never me you should have been afraid of.',
};
const TIE: Record<string, { us: string; vow: string }> = {
  tribal: { us: 'We are family', vow: 'You sat at my table' },
  individual: { us: 'I loved you', vow: 'You swore it was only me' },
  collective: { us: 'Everybody trusted you', vow: 'The whole city heard you promise' },
};

interface Plot { hook: string; enter: string; reply: string; press: string; deny: string; found: string; caught: string; hit: string; plea: string; go: string }
const PLOTS: Plot[] = [
  { // Investigator
    hook: 'Say it again. Say it to my face.', enter: 'I went through your desk.', reply: 'You did what?', press: 'Three locked drawers. Who locks an empty drawer?', deny: 'Stop digging, {lead}.',
    found: 'It was not empty. I found {thing}.', caught: 'You were never supposed to see that.', hit: '{vow}!', plea: 'I hid it to keep you alive.', go: 'I will find the rest without you.',
  },
  { // Hermit
    hook: 'You told me nobody was looking for me.', enter: 'Somebody knocked today. They knew my name.', reply: 'Nobody knows you are here.', press: 'That is what you always say.', deny: 'Close the curtains, {lead}. Please.',
    found: 'They slid {thing} under the door.', caught: 'Give that to me. Now.', hit: 'You kept me in here!', plea: 'Out there, they will take you from me.', go: 'I am opening that door.',
  },
  { // Martyr
    hook: 'I gave you everything, and you laughed.', enter: 'Surprised? You should be. I walked out of that river.', reply: 'We buried you.', press: 'You buried an empty box. You cried so beautifully.', deny: '{lead}, you are not well.',
    found: 'I kept {thing}. I had it in my hand the whole time.', caught: 'That burned. I watched it burn.', hit: 'You let me fall!', plea: 'I came back for you. You were already gone.', go: 'This time I am the one who walks away.',
  },
  { // Opportunist
    hook: 'My best friend. My best friend.', enter: 'You introduced us. Remember? You were so proud.', reply: 'I wanted you to be happy.', press: 'You wanted me to be useful.', deny: 'After all I have done for you?',
    found: 'Your assistant gave me {thing}.', caught: 'Who else has seen it?', hit: '{us}!', plea: 'They would have ruined us both. I chose us.', go: 'You are out of favors.',
  },
  { // Heretic
    hook: 'They all think I did it. Because you told them.', enter: 'They threw stones at my window last night.', reply: 'You should leave town, {lead}.', press: 'You called me a savior in the spring.', deny: 'People need somebody to blame.',
    found: 'Then let us show them {thing}.', caught: 'If they see that, we both burn.', hit: 'You let them hate me!', plea: 'I was going to tell them. I ran out of time.', go: 'Tomorrow the whole town hears it.',
  },
  { // Role Model
    hook: 'I looked up to you.', enter: 'Ten years on that roof, and you never once came down.', reply: 'I was watching over you.', press: 'You were watching. That is all you did.', deny: 'Some things you only see from far away.',
    found: 'I saw this up close. {thing}.', caught: 'Where did you get that?', hit: 'You could have stopped it!', plea: 'I made one mistake, and I built a whole life on top of it.', go: 'Then come down and live in it.',
  },
];

export function buildEpisode(gate: number, line: number, names: { lead: string; other: string }, memory?: SwarmMemory, before?: string): Drama {
  const inside = nuclear(gate), against = opposite(gate), result = changeLine(gate, line), other = partner(gate, line);
  const tie = TIE[other.circuit] ?? TIE.individual, p = PLOTS[line - 1], hitter: 0 | 1 = gateOf(gate).bits[line - 1] === '1' ? 0 : 1;
  const say = (s: string) => {
    const r = s.replace(/\{thing\}/g, THING[upperOf(inside).image]).replace(/\{vow\}/g, tie.vow).replace(/\{us\}/g, tie.us).replace(/, \{lead\}|\{lead\}, /g, (q) => (names.lead ? q.replace('{lead}', names.lead) : '')).replace(/\{other\}/g, names.other || 'who you think I am');
    return r.replace(/(^|[.!?] )([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase());
  };
  const m = (a: Mood, b: Mood): [Mood, Mood] => [a, b];
  const raw: Array<Omit<Beat, 'seconds'> & { seconds?: number }> = [
    { id: 'photo', label: 'You', gate, figure: 'photo', shot: 'medium', speaker: before ? 'narrator' : 'title', text: before ? `Last time: ${before}` : '', seconds: before ? 4.2 : 2 }, // a later episode opens on the last cliffhanger
    { id: 'hook', label: 'Cold open', gate: against, figure: 'two', shot: 'wide', speaker: 'you', text: say(p.hook), moods: m('angry', 'shock'), camera: 'push', sting: true },
    { id: 'title', label: 'Title', gate, line, figure: 'glyph', shot: 'medium', speaker: 'title', text: `${gateOf(gate).name}\nGate ${gate}, line ${line} · ${LINE_ROLES[line - 1]}`, seconds: 3.6 },
    { id: 'enter', label: 'Walks in', gate, figure: 'two', shot: 'wide', speaker: 'you', text: say(p.enter), moods: m('cold', 'calm'), act: { type: 'enter', by: 0 }, seconds: 5 },
    { id: 'reply', label: 'The answer', gate, figure: 'partner', shot: 'close', speaker: 'partner', text: say(p.reply), moods: m('cold', 'shock'), cut: true },
    { id: 'press', label: 'Pressing', gate, figure: 'you', shot: 'close', speaker: 'you', text: say(p.press), moods: m('angry', 'cold'), cut: true, camera: 'push' },
    { id: 'deny', label: 'Denial', gate, figure: 'two', shot: 'wide', speaker: 'partner', text: say(p.deny), moods: m('angry', 'warm'), cut: true, act: { type: 'closer', by: 1 } },
    { id: 'found', label: 'The secret', gate: inside, figure: 'you', shot: 'close', speaker: 'you', text: say(p.found), moods: m('cold', 'cold'), camera: 'push' },
    { id: 'caught', label: 'Caught', gate: inside, figure: 'partner', shot: 'close', speaker: 'partner', text: say(p.caught), moods: m('cold', 'shock'), cut: true, camera: 'crash', sting: true },
    { id: 'fact', label: 'The truth', gate: inside, figure: 'two', shot: 'wide', speaker: 'you', text: FACT[lowerOf(inside).image], moods: m('crying', 'cold'), cut: true, camera: 'push' },
    { id: 'slap', label: 'The slap', gate: inside, figure: 'two', shot: 'wide', speaker: hitter ? 'partner' : 'you', text: hitter ? 'How dare you!' : say(p.hit), moods: hitter ? m('shock', 'angry') : m('angry', 'shock'), cut: true, act: { type: 'slap', by: hitter }, sting: true, seconds: 3.6 },
    { id: 'plea', label: 'The plea', gate: other.gate, figure: 'partner', shot: 'close', speaker: 'partner', text: say(p.plea), moods: m('sad', 'crying'), camera: 'push' },
    { id: 'go', label: 'Walking out', gate: other.gate, figure: 'two', shot: 'wide', speaker: 'you', text: say(p.go), moods: m('cold', 'crying'), cut: true, act: { type: 'leave', by: 0 }, seconds: 5 },
    { id: 'twist', label: 'The twist', gate: result, figure: 'partner', shot: 'close', speaker: 'partner', text: say(TWIST[upperOf(result).image]), moods: m('shock', 'cold'), camera: 'push' },
    { id: 'stare', label: 'Cliffhanger', gate: result, figure: 'you', shot: 'close', speaker: 'title', text: '', moods: m('shock', 'cold'), cut: true, camera: 'crash', sting: true, seconds: 2.6 },
    { id: 'next', label: 'To be continued', gate, toGate: result, line, figure: 'glyph', shot: 'medium', speaker: 'title', text: `To be continued\n${glyphOf(gate)} ${gateOf(gate).name}  →  ${glyphOf(result)} ${gateOf(result).name}`, seconds: 5 },
  ];
  // something it was taught at these gates is said in the place where the truth comes out
  const used = new Set<string>();
  for (const id of ['plea', 'press', 'enter']) {
    const b = raw.find((x) => x.id === id)!, r = memory?.recall(b.gate, used) ?? (id === 'plea' ? memory?.recall(gate, used) : null);
    if (r) { used.add(r.text); b.text = r.text; b.learned = true; if (id === 'enter') delete b.seconds; }
  }
  return {
    gate, line, result, partnerGate: other.gate, channel: `${other.id} ${other.channel}`, title: `${gateOf(gate).name} ${gate}.${line}`,
    beats: raw.map((b) => ({ ...b, seconds: b.seconds ?? Math.max(3, Math.min(9, 1.5 + b.text.split(/\s+/).length * 0.36)) })),
  };
}
