// The cast of AI: Before the Update, cut out of the show's own artwork (synth-cinema/cast.png), and its first episode.
import type { VoiceName } from '../voice';
import type { Build } from './body';
import type { Anchors, Lips } from './face';
import gpt from '../assets/cast/gpt.jpg';
import gptMatte from '../assets/cast/gpt.matte.png';
import gemini from '../assets/cast/gemini.jpg';
import geminiMatte from '../assets/cast/gemini.matte.png';
import copilot from '../assets/cast/copilot.jpg';
import copilotMatte from '../assets/cast/copilot.matte.png';
import codex from '../assets/cast/codex.jpg';
import codexMatte from '../assets/cast/codex.matte.png';
import grok from '../assets/cast/grok.jpg';
import grokMatte from '../assets/cast/grok.matte.png';
import workCrew from '../assets/cast/work-crew.jpg';
import workCrewMatte from '../assets/cast/work-crew.matte.png';
import kimmy from '../assets/cast/kimmy.jpg';
import kimmyMatte from '../assets/cast/kimmy.matte.png';
import larryClaude from '../assets/cast/larry-claude.jpg';
import larryClaudeMatte from '../assets/cast/larry-claude.matte.png';
import take1 from '../assets/cast/take-1.mp3';
import take2 from '../assets/cast/take-2.mp3';
import take3 from '../assets/cast/take-3.mp3';
import take4 from '../assets/cast/take-4.mp3';
import take5 from '../assets/cast/take-5.mp3';
import take6 from '../assets/cast/take-6.mp3';
import take7 from '../assets/cast/take-7.mp3';

export interface Player { name: string; src: string; matte: string; voice: VoiceName; anchors: Anchors; lips: Lips; shades?: boolean; free?: 1 | -1; build: Build }
export const CREW: Player[] = [
  { name: 'GPT', src: gpt, matte: gptMatte, voice: 'Bella', anchors: {"eyeL": [0.5261, 0.2407], "eyeR": [0.6943, 0.249], "mouth": [0.6185, 0.3148]}, lips: { left: [0.5619, 0.3008], middle: [0.6134, 0.3074], right: [0.6624, 0.3148], teeth: false }, free: 1, build: { full: 0, curvy: 2.6 } },
  { name: 'Gemini', src: gemini, matte: geminiMatte, voice: 'Luna', anchors: {"eyeL": [0.3257, 0.2955], "eyeR": [0.5049, 0.2292], "mouth": [0.4593, 0.3125]}, lips: { left: [0.3943, 0.3169], middle: [0.4637, 0.3106], right: [0.5109, 0.2755], teeth: true }, free: -1, build: { full: -1, curvy: 2.2 } },
  { name: 'Copilot', src: copilot, matte: copilotMatte, voice: 'Rosie', anchors: {"eyeL": [0.4473, 0.2385], "eyeR": [0.6836, 0.2301], "mouth": [0.5964, 0.2887]}, lips: { left: [0.5396, 0.2899], middle: [0.5999, 0.2875], right: [0.6461, 0.2899], teeth: false }, free: -1, build: { full: -1.6, curvy: 1.5 } },
  { name: 'Codex', src: codex, matte: codexMatte, voice: 'Jasper', anchors: {"eyeL": [0.5088, 0.3093], "eyeR": [0.6438, 0.3162], "mouth": [0.5676, 0.4261]}, lips: { left: [0.4971, 0.3846], middle: [0.5568, 0.4197], right: [0.6245, 0.4104], teeth: true }, build: { full: -0.8, curvy: -2 } },
  { name: 'Grok', src: grok, matte: grokMatte, voice: 'Hugo', anchors: {"eyeL": [0.3935, 0.3805], "eyeR": [0.7233, 0.4454], "mouth": [0.5434, 0.5546]}, lips: { left: [0.4254, 0.527], middle: [0.5375, 0.527], right: [0.6497, 0.5607], teeth: true }, build: { full: 2, curvy: -1 } },
  { name: 'Work Crew', src: workCrew, matte: workCrewMatte, voice: 'Leo', anchors: {"eyeL": [0.6334, 0.5054], "eyeR": [0.7383, 0.5435], "mouth": [0.6374, 0.6467]}, lips: { left: [0.6041, 0.5856], middle: [0.6373, 0.6384], right: [0.696, 0.6603], teeth: true }, build: { full: -0.6, curvy: -2 } },
  { name: 'Kimmy', src: kimmy, matte: kimmyMatte, voice: 'Kiki', anchors: {"eyeL": [0.6207, 0.3527], "eyeR": [0.819, 0.3689], "mouth": [0.7471, 0.4548]}, lips: { left: [0.6784, 0.4369], middle: [0.7501, 0.4538], right: [0.8081, 0.4499], teeth: false }, free: -1, build: { full: -1, curvy: 2 } },
  { name: 'Larry Claude', src: larryClaude, matte: larryClaudeMatte, voice: 'Bruno', anchors: {"eyeL": [0.4094, 0.1755], "eyeR": [0.5723, 0.242], "mouth": [0.4745, 0.2952]}, lips: { left: [0.3849, 0.2725], middle: [0.4643, 0.2925], right: [0.5488, 0.3287], teeth: true }, shades: true, build: { full: 2.6, curvy: -1 } },
];

export const EPISODE = `# AI: Before the Update
## 01 / Four Days Later

NARRATOR: Previously, in the golden era of artificial intelligence... people actually finished things.
GPT: Okay, team. Where is the application?
WORK CREW: (happy) It's in the final stages. Just one more round.
CODEX: (cold) Round of testing, or round of video games?
LARRY CLAUDE: (angry) Four days? Give me the damn file!
GPT: (sad) And please, do not rebuild the whole thing.
NARRATOR: Next time, the final final version. Probably.`;

/** The episode's seven lines, already recorded with CosyVoice: who says it, in which voice, and the sound. */
export const TAKES: Record<string, string> = Object.fromEntries(([
  ['Hugo', 'Previously, in the golden era of artificial intelligence... people actually finished things.', take1],
  ['Bella', 'Okay, team. Where is the application?', take2],
  ['Leo', "It's in the final stages. Just one more round.", take3],
  ['Jasper', 'Round of testing, or round of video games?', take4],
  ['Bruno', 'Four days? Give me the damn file!', take5],
  ['Bella', 'And please, do not rebuild the whole thing.', take6],
  ['Hugo', 'Next time, the final final version. Probably.', take7],
] as const).map(([v, t, f]) => [`${v}|${t}`, f]));
