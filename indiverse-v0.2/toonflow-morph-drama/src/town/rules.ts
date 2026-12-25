// The rules carried over from 太虚幻境 / Chronoverse (ruiyayouqing/illusory-world-simulator, MIT, commit c4e3e81), with its
// numbers. Each block names the file it came from and what had to change. Two of its parts were finished there but never
// joined to anything: what people hear from each other was never read, and influence was never called. Both are used here.

export type Rand = () => number;
const pickOne = <T,>(list: T[], weight: (t: T) => number, r: Rand): T => { let x = r() * list.reduce((s, t) => s + weight(t), 0); for (const t of list) { x -= weight(t); if (x <= 0) return t; } return list[list.length - 1]; };

// ---------- modules/motivation.py: six drives ----------
export const DRIVES = ['survival', 'social', 'career', 'exploration', 'legacy', 'transcendence'] as const;
export type Drive = (typeof DRIVES)[number];
export const DECAY = 0.7, GONE = 20;
export interface DriveState { hp: number; energy: number; ill: boolean; /** Best feeling they have for anyone. */ favor: number; working: boolean; age: number; curious: boolean; hasFollower: boolean; practising: boolean }
/** One new drive for somebody, or none. Same order, weights and strengths as roll_motivation. Changed: a drive can be about anybody, not only the player. */
export function rollDrive(s: DriveState, have: Partial<Record<Drive, number>>, r: Rand): { type: Drive; intensity: number } | null {
  const c: Array<{ type: Drive; intensity: number; weight: number }> = [];
  if (s.hp < 0.3 || s.energy < 0.2 || s.ill) c.push({ type: 'survival', intensity: Math.min(100, Math.floor(60 + (1 - s.hp) * 40)), weight: 5 });
  if (s.favor >= 70) c.push({ type: 'social', intensity: Math.min(80, 40 + Math.floor(s.favor / 2)), weight: 3 }); else if (s.favor >= 30 && r() < 0.3) c.push({ type: 'social', intensity: 40, weight: 1.5 });
  if (s.working || r() < 0.2) c.push({ type: 'career', intensity: 50, weight: 2 });
  if (s.age <= 35 && s.curious) c.push({ type: 'exploration', intensity: 55, weight: 2 }); else if (r() < 0.1) c.push({ type: 'exploration', intensity: 35, weight: 1 });
  if (s.age >= 55 && (s.hasFollower || s.age >= 70)) c.push({ type: 'legacy', intensity: Math.min(80, 50 + (s.age - 55) * 2), weight: 3 });
  if (s.practising || r() < 0.15) c.push({ type: 'transcendence', intensity: 50, weight: 2.5 });
  const open = c.filter((x) => !have[x.type]); if (!open.length) return null; const got = pickOne(open, (x) => x.weight, r); return { type: got.type, intensity: got.intensity };
}
/** A day passes: every drive keeps 0.7 of itself, and one under 20 is over. */
export const fade = (d: Partial<Record<Drive, number>>): Partial<Record<Drive, number>> => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, Math.floor((v as number) * DECAY)]).filter(([, v]) => (v as number) >= GONE));
export const strongest = (d: Partial<Record<Drive, number>>): Drive | null => (Object.entries(d).sort((a, b) => (b[1] as number) - (a[1] as number))[0]?.[0] as Drive) ?? null;

// ---------- modules/alignment_system.py: seven stances ----------
export const STANCES = ['kind', 'upright', 'even', 'fearless', 'defiant', 'wild', 'their own'] as const;
export type Seen = 'took' | 'helped' | 'gave' | 'slighted' | 'saved';
/** [liking, trust] for each stance in the order above. Its "killed" row is left out: nobody can kill anybody here. */
export const REACTION: Record<Seen, Array<[number, number]>> = {
  took: [[-20, -15], [-15, -10], [-5, 0], [0, 0], [3, 0], [8, 5], [3, 0]],
  helped: [[20, 15], [15, 10], [8, 5], [3, 0], [-3, 0], [-8, -3], [-3, 0]],
  gave: [[10, 10], [8, 5], [10, 5], [5, 0], [5, 0], [5, -3], [8, 0]],
  slighted: [[-15, -10], [-20, -15], [-15, -10], [-15, -10], [-25, -15], [-30, -20], [-25, -15]],
  saved: [[40, 30], [35, 25], [30, 20], [25, 15], [20, 10], [15, 5], [15, 5]],
};
/** Where somebody stands. In the original it is typed in. Here it comes from their design (my closest understanding): how they
 *  are with others (social design) sets the place on the scale, and a left mind stands one step nearer the kind end. */
export const stanceOf = (social: string | null, mind: 'left' | 'right'): number => { const at = { Communal: 0, Collective: 1, Individualistic: 3, 'Self-survival': 5 }[social ?? ''] ?? 2; return Math.min(6, at + (mind === 'right' ? 1 : 0)); };
/** Two people meeting: how far apart they stand (alignment_diff_modifier). */
export const apart = (a: number, b: number): number => [5, 0, -5, -10][Math.abs(a - b)] ?? -15;

// ---------- modules/influence_network.py: how far something carries ----------
/** Each time news is passed on it carries by how close the two are, times a half, and under 0.5 it no longer moves anyone. */
export const carried = (impact: number, favor: number): number => { const x = impact * (favor / 100) * 0.5; return Math.abs(x) < 0.5 ? 0 : x; };

// ---------- modules/dice_engine.py: whether it works ----------
export interface Fighter { stat: number; energy: number; hp: number; hurt: boolean; home: boolean }
export type Outcome = 'success' | 'partly' | 'nearly' | 'failure';
const shape = (f: Fighter) => (f.hurt ? -8 : 0) + (f.energy < 30 ? -3 : 0) + (f.hp < 0.3 ? -4 : 0);
/** 1d20 and what each side brings, against 15 + the other's number - yours, kept between 5 and 25. */
export function roll(a: Fighter, b: Fighter, r: Rand): { outcome: Outcome; margin: number } {
  const difficulty = Math.max(5, Math.min(25, 15 + b.stat - a.stat)), margin = 1 + Math.floor(r() * 20) + shape(a) - shape(b) - (b.home ? 3 : 0) - difficulty;
  return { margin, outcome: margin >= 5 ? 'success' : margin >= 0 ? 'partly' : margin >= -5 ? 'nearly' : 'failure' };
}

// ---------- modules/personality_evolution.py: what changes somebody ----------
export type Turning = 'loss' | 'betrayed' | 'wish' | 'failure' | 'saved' | 'hurt';
/** The marks its rules give when there is no LLM. It looked for these events in the story's words; here the event itself is known. */
export const MARKS: Record<Turning, [string, string]> = { loss: ['quiet', 'wary'], betrayed: ['wary', 'distant'], wish: ['open-hearted', 'at ease'], failure: ['low', 'unsure'], saved: ['loyal', 'grateful'], hurt: ['tough', 'patient'] };
export const TURN_GAP = 7; // days before the same person can turn again
/** What a mark does, so that none of them is only a word (my closest understanding). draw: toward others. cost: of acting. tell: passing things on. */
export const MARK_DOES: Record<string, { draw?: number; cost?: number; tell?: number }> = { quiet: { tell: -0.2 }, wary: { draw: -0.15 }, distant: { draw: -0.1, tell: -0.1 }, 'open-hearted': { draw: 0.15 }, 'at ease': { cost: -0.2 }, low: { cost: 0.2 }, unsure: { draw: -0.05 }, loyal: { draw: 0.1 }, grateful: { tell: 0.1 }, tough: { cost: -0.2 }, patient: { cost: -0.1 } };
export const marksDo = (marks: string[], k: 'draw' | 'cost' | 'tell') => marks.reduce((s, m) => s + (MARK_DOES[m]?.[k] ?? 0), 0);

// ---------- modules/family.py: what is passed on ----------
export interface Leaves { name: number; stats: Record<'strength' | 'agility' | 'intelligence' | 'luck', number> }
/** An heir takes 0.8 of the good name and 0.6 of each number, up to 20. */
export const inherit = (heir: Leaves, gone: Leaves): Leaves => ({ name: heir.name + Math.trunc(gone.name * 0.8), stats: Object.fromEntries(Object.entries(heir.stats).map(([k, v]) => [k, Math.min(20, v + Math.floor(gone.stats[k as keyof Leaves['stats']] * 0.6))])) as Leaves['stats'] });
