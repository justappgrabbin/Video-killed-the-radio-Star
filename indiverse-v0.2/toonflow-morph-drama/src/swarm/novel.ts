// AutoNovel inside the drama. Klein's Automatic Novel Writer (vendor/klein/klein-novel-writer.js, unchanged: the
// 1973 simulation language, semantic network and grammar) runs a small world: two people, a thing, a secret, a
// third person. What happens is picked by its rules from how they feel about each other, and it writes the telling.
// Everything that can happen, and everything a person asks for, goes in the same way: as a plain sentence that is
// read into triples. So a story someone asked for is also something the world can do again later.
import * as kleinWriter from './vendor/klein/klein-novel-writer.js';
import type { Act, Beat, Drama, Mood } from './drama';
import { FLAVORS, type Flavor } from './flavors';
import { gateBetween, gateOf, glyphOf } from './yijing';

interface Frame { text: string[]; prints?: string[] }
interface Writer { load(src: string): Writer; run(): Writer; frames: Frame[] }
interface Klein { NovelWriter: new (o: { seed: number }) => Writer; makeRng(seed: number): () => number }
// it exports to a module when bundled and to the page when served as it is
const ns = kleinWriter as unknown as { default?: Klein; NovelWriter?: Klein['NovelWriter'] }, K = (ns.NovelWriter ? ns : ns.default ?? (globalThis as unknown as { KleinNovelWriter: Klein }).KleinNovelWriter) as Klein;

// ---------- reading a sentence ----------
const PAST: Record<string, string> = Object.fromEntries('steal:stole,take:took,find:found,go:went,come:came,see:saw,say:said,tell:told,know:knew,think:thought,give:gave,get:got,make:made,run:ran,leave:left,lose:lost,win:won,eat:ate,drink:drank,break:broke,bring:brought,buy:bought,catch:caught,choose:chose,draw:drew,drive:drove,fall:fell,feel:felt,fight:fought,fly:flew,forget:forgot,forgive:forgave,hear:heard,hide:hid,hold:held,keep:kept,lie:lied,meet:met,pay:paid,read:read,ride:rode,ring:rang,send:sent,shoot:shot,sing:sang,sit:sat,sleep:slept,speak:spoke,stand:stood,swear:swore,teach:taught,throw:threw,wake:woke,wear:wore,write:wrote,become:became,begin:began,bite:bit,blow:blew,build:built,burn:burned,cut:cut,dig:dug,hit:hit,hurt:hurt,let:let,put:put,sell:sold,shake:shook,show:showed,sink:sank,spend:spent,swim:swam,tear:tore,weep:wept,grow:grew,creep:crept,sneak:snuck,freeze:froze,light:lit,spill:spilled,slay:slew,bet:bet,quit:quit,have:had,do:did,rise:rose,spin:spun,stick:stuck,strike:struck'.split(',').map((x) => x.split(':') as [string, string]));
const FROM_PAST: Record<string, string> = Object.fromEntries(Object.entries(PAST).map(([b, p]) => [p, b]));
const REG = 'accuse,admit,agree,answer,appear,arrest,arrive,ask,attack,bake,beg,believe,betray,blackmail,blame,call,carry,change,chase,cheat,confess,control,cook,crash,crawl,cry,curse,dance,date,deny,destroy,die,disappear,discover,divorce,drop,escape,explode,expose,faint,fake,fart,follow,frame,hate,haunt,help,hug,ignore,inherit,insult,invite,join,jump,kick,kidnap,kill,kiss,knock,laugh,lick,like,live,lock,look,love,marry,melt,miss,move,murder,need,notice,open,order,own,plan,play,poison,possess,pretend,promise,propose,prove,pull,punch,push,quit,reach,refuse,remember,rescue,return,reveal,rob,save,scare,scream,search,slap,smash,smell,smile,snore,squeeze,stab,stalk,stare,start,stay,stop,summon,surprise,suspect,swallow,switch,talk,tease,threaten,touch,trap,trick,trip,trust,try,turn,use,visit,wait,walk,want,warn,watch,whisper,wish,work,worship,yell,transform,adopt,cancel,reject,replace,offer,hire,fire,text,record,film,rent,borrow,return,paint,plant,wash,clean,count,guess,claim,cause,cross,crown,challenge,defend,deliver,demand,describe,drag,dream,enter,face,fix,float,force,gossip,grab,hack,hunt,hire,interrupt,judge,launch,lift,mail,mix,obey,offend,pack,pass,pay,pet,phone,pick,point,pray,prank,press,print,protect,race,receive,recognize,roll,rule,sail,scratch,serve,shout,shrink,sign,slip,sneeze,solve,sparkle,spit,spy,squash,stretch,tie,trade,travel,type,unlock,upload,wrap,wrestle,yawn,sue,tickle,vanish,vote,whistle,zap'.split(',');
const VERBS = new Set([...REG, ...Object.keys(PAST)]), DET = /^(a|an|the|my|your|his|her|their|our|this|that|some|every|each|no|one|two|three|\w+[’']s)$/i, PREP = /^(to|with|from|in|into|on|onto|at|about|for|by|over|under|behind|inside|through|against|after|before|near|of|without|across|between|during|as|because|like)$/i, PARTICLE = /^(up|out|off|away|back|down|over|on|in)$/i;
const AUX = /^(want|try|decide|plan|start|begin|forget|refuse|need|agree|pretend|promise|have|love|hate|threaten|learn)$/;
function lemma(w: string): string | null {
  if (VERBS.has(w)) return w; if (FROM_PAST[w]) return FROM_PAST[w];
  for (const [end, fix] of [['ies', ['y']], ['es', ['', 'e']], ['s', ['']], ['ied', ['y']], ['ed', ['', 'e']], ['ing', ['', 'e']]] as Array<[string, string[]]>) if (w.endsWith(end)) for (const f of fix) { const b = w.slice(0, -end.length) + f; if (VERBS.has(b)) return b; if (end !== 's' && b.length > 3 && b.at(-1) === b.at(-2) && VERBS.has(b.slice(0, -1))) return b.slice(0, -1); }
  return null;
}
export interface Clause { s: string; v: string; o?: string; pps: Array<[string, string]>; that?: Clause; adj?: string; raw: string }
export interface Names { lead: string; other: string }
const L = '@LEAD', O = '@OTHER', B = '@BOTH';

/** Splits what someone wrote into things that happen. A part it cannot read is kept in their own words. */
export function readTale(text: string, names: Names): { clauses: Array<Clause | string>; topic?: string } {
  let t = text.replace(/[’`]/g, "'").replace(/\s+/g, ' ').trim();
  t = t.replace(/^(okay |ok |so |um |hey |please )+/i, '').replace(/^((can|could|will) you )?(please )?(make|write|tell|do|give|create|generate|i want|i'd like)( me| us)?( to see)?( an?| the| some)?( \w+){0,2}? (story|drama|episode|video|show|one|movie|short|scene)s?( (where|in which|about|with|when|that has|of))? /i, '').replace(/^(a |the )?(story|drama|episode|one)? ?(about|where|in which) /i, '');
  const parts = t.split(/[.;!?\n]+|,? (?:and then|then|but then|but|so|until|while|when|because|after that|and suddenly|suddenly) |, (?:and )?/i).map((p) => p.trim()).filter(Boolean), clauses: Array<Clause | string> = []; let last = '', topic: string | undefined;
  for (const p of parts) for (const q of splitAnd(p, names)) {
    const c = clause(q, names, last); if (!c) { if (q.split(' ').length <= 5 && !clauses.length && !topic) topic = np(q, names, last); else clauses.push(q); continue; }
    if (c.s !== B && !(c.s === L && /^(i|my|we)\b/i.test(c.raw))) last = c.s; else if (c.o && !c.o.startsWith('@')) last ||= c.o; clauses.push(c);
  }
  return { clauses: clauses.slice(0, 12), topic };
}
// "the goat eats the cake and runs away" is two things the goat does
function splitAnd(p: string, names: Names): string[] {
  const i = p.search(/ and /i); if (i < 0) return [p]; const a = p.slice(0, i), b = p.slice(i + 5), first = clause(a, names, ''); if (!first) return [p];
  const w = b.split(' ')[0].toLowerCase(); if (lemma(w) && !DET.test(w)) { const subj = /^(.*?) (?=\S+)/.exec(a) && a.split(' ').slice(0, first.raw.split(' ').length ? cut(a) : 1).join(' '); return [a, ...splitAnd(`${subj} ${b}`, names)]; }
  return clause(b, names, first.s) ? [a, ...splitAnd(b, names)] : [p];
}
/** How many words belong to who is doing it. */
function cut(p: string): number { const w = p.split(' '); for (let i = 1; i < w.length; i++) { const x = w[i].toLowerCase().replace(/[^a-z']/g, ''); if (/^(is|are|was|were|am)$/.test(x)) return i; if (lemma(x) && !(i === 1 && DET.test(w[0]))) return i; } return 0; }
function np(s: string, n: Names, last: string): string {
  const x = s.trim().replace(/[^\w' -]/g, ''), l = x.toLowerCase(), is = (name: string) => !!name && l === name.toLowerCase();
  if (/^(i|me|myself|we|us)$/.test(l) || is(n.lead)) return /^(we|us)$/.test(l) ? B : L; if (/^you$/.test(l) || is(n.other)) return O;
  if (/^(he|she|him|they|them|it|her)$/.test(l)) return last || O; if (/ and /.test(l) && [n.lead, n.other, 'i', 'me', 'you'].filter((q) => q && new RegExp(`\\b${q}\\b`, 'i').test(l)).length > 1) return B;
  const own = (name: string, you: string) => (name ? `${name}'s` : you);
  return x.replace(/\bmy\b/gi, own(n.lead, 'your')).replace(/\byour\b/gi, (m) => (n.lead ? own(n.other, 'your') : m)).replace(/\b(his|her|their)\b/gi, last === O ? own(n.other, 'their') : last === L ? own(n.lead, 'your') : '$1').trim();
}
export function clause(p: string, n: Names, last: string): Clause | null {
  const w = p.replace(/^(and|then|but|so|that|suddenly|finally|one day|now) /i, '').replace(/[^\w' -]/g, '').split(/\s+/).filter(Boolean); if (w.length < 2 || w.length > 26 || /\b(not|never|n't|don't|doesn't|didn't|can't|cannot|won't|isn't|wasn't|gonna|will|would|could|should|might|can|must)\b/i.test(p)) return null;
  const k = cut(w.join(' ')); if (!k || k > 6) return null; const who = w.slice(0, k); if (PREP.test(who.at(-1) as string) || (DET.test(who.at(-1) as string) && !/^(this|that|one)$/i.test(who.at(-1) as string))) return null;
  const s = np(who.join(' '), n, last), head = w[k].toLowerCase(); let rest = w.slice(k + 1), v: string;
  if (/^(is|are|was|were|am)$/.test(head)) {
    if (rest[0] && /ing$/.test(rest[0]) && lemma(rest[0].toLowerCase())) { v = lemma(rest[0].toLowerCase()) as string; rest = rest.slice(1); }
    else { if (!rest.length) return null; const c = rest.join(' '); return DET.test(rest[0]) ? { s, v: 'be', o: np(c, n, s), pps: [], raw: p } : { s, v: 'be', adj: np(c, n, s).toLowerCase() === c.toLowerCase() ? c : np(c, n, s), pps: [], raw: p }; }
  } else v = lemma(head) as string;
  if (AUX.test(v) && rest[0]?.toLowerCase() === 'to' && lemma(rest[1]?.toLowerCase() ?? '')) { v = `${v} to ${rest[1].toLowerCase()}`; rest = rest.slice(2); }
  if (rest[0] && PARTICLE.test(rest[0]) && !(rest[1] && DET.test(rest[1]) && PREP.test(rest[0]))) { v += ` ${rest[0].toLowerCase()}`; rest = rest.slice(1); }
  // "finds out that the priest is a clone": what follows is a clause of its own
  const inner = /^(find|find out|discover|see|say|tell|know|think|learn|realize|notice|admit|confess|reveal|believe|prove|remember|hear|pretend|swear)$/.test(v) && rest.length > 2 ? clause(rest.join(' '), n, s) : null;
  if (inner && (/^that$/i.test(rest[0]) || cut(rest.join(' ')) > 0)) return { s, v, that: inner, pps: [], raw: p };
  const pps: Array<[string, string]> = []; let o: string[] = [], cur: string[] | null = null, prep = '';
  for (const x of rest) { if (PREP.test(x) && !/^of$/i.test(x)) { if (cur?.length) pps.push([prep, np(cur.join(' '), n, s)]); prep = x.toLowerCase(); cur = []; } else (cur ?? o).push(x); } if (cur?.length) pps.push([prep, np(cur.join(' '), n, s)]);
  return { s, v, o: o.length ? np(o.join(' '), n, s) : undefined, pps, raw: p };
}

// ---------- what can happen ----------
type Heart = 'any' | 'love' | 'hate';
interface Event { id: string; stage: 1 | 2 | 3 | 4 | 5 | 6; heart: Heart; tell: string; feel?: number; by: 0 | 1; say: string[]; moods: [Mood, Mood]; act?: { type: Act; by: 0 | 1 }; camera?: 'push' | 'crash'; sting?: boolean }
const ev = (id: string, stage: Event['stage'], heart: Heart, tell: string, feel: number, by: 0 | 1, moods: [Mood, Mood], say: string[], more: Partial<Event> = {}): Event => ({ id, stage, heart, tell, feel, by, moods, say, ...more });
const hit = (by: 0 | 1): Partial<Event> => ({ act: { type: 'slap', by }, sting: true }), crash: Partial<Event> = { camera: 'crash', sting: true };
interface World { things: string[]; thirds: string[]; places: Array<[string, string, string]>; secrets: string[]; events: Event[] }
// sky and ground of each place are trigrams, bottom line first
const COMMON: Event[] = [
  ev('wants', 1, 'any', '{L} wants {T}', 0, 0, ['cold', 'calm'], ['I came for {T}. Where is it?', 'Do not get up. I only want {T}.'], { act: { type: 'enter', by: 0 } }),
  ev('returns', 1, 'any', '{L} returns to {P}', 0, 0, ['cold', 'shock'], ['Miss me?', 'I told you I would come back.'], { act: { type: 'enter', by: 0 } }),
  ev('hides', 2, 'any', '{O} hides {T}', -1, 1, ['cold', 'cold'], ['There is nothing in here. Why are you looking at the closet?', 'What {T}? I have never owned {t}.']),
  ev('trusts', 2, 'any', '{L} trusts {O}', 2, 0, ['warm', 'cold'], ['You are the only one I trust with this.', 'I would tell you anything. You know that.']),
  ev('finds', 3, 'any', '{L} finds {T} in {P}', -1, 0, ['cold', 'shock'], ['Then what is this? This is {T}.', 'I found {T}. Do not lie to me again.'], { camera: 'push' }),
  ev('told', 3, 'any', '{H} tells the truth to {L}', -2, 0, ['shock', 'cold'], ['{H} told me everything.', 'I talked to {H}. You should have paid them.'], crash),
  ev('hits', 4, 'hate', '{L} slaps {O}', -2, 0, ['angry', 'shock'], ['You lied to my face!', 'That was for {T}!'], hit(0)),
  ev('hitback', 4, 'hate', '{O} slaps {L}', -2, 1, ['shock', 'angry'], ['How dare you!', 'You went through my things!'], hit(1)),
  ev('begs', 4, 'love', '{O} begs {L} for time', 1, 1, ['sad', 'crying'], ['I was going to tell you. I swear I was.', 'Please. Give me one more day.'], { camera: 'push' }),
  ev('leaves', 5, 'hate', '{L} leaves {O}', -1, 0, ['cold', 'crying'], ['Keep {T}. Keep all of it. I am done.', 'We are finished.'], { act: { type: 'leave', by: 0 } }),
  ev('forgives', 5, 'love', '{L} forgives {O}', 2, 0, ['warm', 'crying'], ['Come here. I am tired of being angry.', 'I forgive you. Do not make me say it twice.'], { act: { type: 'closer', by: 1 } }),
];
const WORLDS: Record<Flavor, World> = {
  drama: {
    things: ['the will', 'the wedding ring', 'the hidden phone', 'the other passport', 'the hospital bracelet'], thirds: ['the maid', 'the twin sister', 'the family lawyer', 'the first husband'], places: [['the penthouse', '101', '101'], ['the funeral', '010', '000'], ['the family estate', '111', '000'], ['the harbor', '100', '110']],
    secrets: ['the baby is alive', 'the wedding was a lie', 'the twin sister is the bride', 'the family owns nothing'],
    events: [ev('photo', 3, 'any', '{L} finds a photograph of {H}', -2, 0, ['shock', 'cold'], ['Why is {H} in your wallet?', 'You were both in this picture. Holding hands.'], crash), ev('buys', 4, 'any', '{O} offers money to {L}', -1, 1, ['angry', 'cold'], ['How much to make you forget {T}?', 'Name a number and leave my family alone.']), ev('faints', 4, 'love', '{O} faints in {P}', 1, 0, ['shock', 'sad'], ['Somebody help! Somebody call a doctor!'], { sting: true })],
  },
  funny: {
    things: ['the last burrito', 'the haunted air fryer', 'the emotional support goose', 'a suspicious casserole', 'the good scissors'], thirds: ['the neighbor in the towel', 'the wedding DJ', 'a very tired goose', 'the self-checkout machine'], places: [['the laundromat', '110', '101'], ['the parking lot', '111', '000'], ['the buffet', '101', '101'], ['the petting zoo', '011', '011']],
    secrets: ['the goose is the landlord', 'the casserole is the evidence', 'the DJ is the father', 'the towel is rented'],
    events: [
      ev('eats', 2, 'any', '{O} eats {T}', -1, 1, ['shock', 'warm'], ['I ate it. I ate {T}. I regret nothing.', 'It was {T} or me. I chose me.'], { act: { type: 'dance', by: 1 } }), ev('dances', 3, 'any', '{L} dances with {H}', 1, 0, ['warm', 'shock'], ['This is how my people settle things.', 'Watch my feet. This is a legal argument.'], { act: { type: 'dance', by: 0 } }),
      ev('sues', 4, 'hate', '{L} sues {O} for {T}', -1, 0, ['angry', 'shock'], ['See you in small claims court, sweetheart!', 'My lawyer is a goose and he is undefeated!'], hit(0)), ev('trips', 4, 'any', '{O} trips over {H}', 0, 1, ['shock', 'crying'], ['I meant to do that.', 'The floor started it.'], { sting: true, act: { type: 'dance', by: 1 } }), ev('weds', 5, 'love', '{L} marries {T}', 1, 0, ['warm', 'shock'], ['We are very happy together. Me and {T}.', 'You had your chance. I choose {T}.']),
    ],
  },
  scary: {
    things: ['the music box', 'the tooth', 'a doll with your face', 'the black candle', 'the key to the basement'], thirds: ['the thing in the mirror', 'the dead grandmother', 'a child with no shadow', 'the man under the stairs'], places: [['the basement', '000', '010'], ['the old church', '001', '000'], ['the forest', '010', '011'], ['the empty hospital', '100', '101']],
    secrets: ['the grandmother never left the house', 'the mirror is empty', 'the grave has your name', 'the door locks from the outside'],
    events: [
      ev('hears', 2, 'any', '{L} hears {H} in {P}', 0, 0, ['shock', 'cold'], ['Did you hear that? It said my name.', 'There is somebody breathing behind the wall.'], { sting: true }), ev('stares', 2, 'any', '{O} stares at {H}', -1, 1, ['shock', 'cold'], ['Do not turn around.', 'It is standing right behind you.'], crash),
      ev('possess', 3, 'any', '{H} possesses {O}', -2, 1, ['shock', 'cold'], ['{O} is not here any more.', 'You should not have opened it.'], crash), ev('vanishes', 4, 'any', '{O} vanishes in {P}', -1, 0, ['shock', 'cold'], ['Where did you go? Answer me!', 'You were right there. You were right there.'], { act: { type: 'vanish', by: 1 }, sting: true }),
      ev('burns', 4, 'any', '{L} burns {T}', 0, 0, ['angry', 'shock'], ['If I burn it, it cannot follow us.', 'Burn. Please, just burn.']), ev('locks', 5, 'hate', '{L} locks {O} in {P}', -1, 0, ['crying', 'shock'], ['I am sorry. One of us had to stay.', 'It promised to let me go.'], { act: { type: 'leave', by: 0 } }), ev('runs', 5, 'love', '{L} runs away with {O}', 1, 0, ['shock', 'shock'], ['Run. Do not look at it. Run!'], { act: { type: 'leave', by: 0 } }),
    ],
  },
  crazy: {
    things: ['the moon', 'a talking sandwich', 'the last Tuesday', 'the president of bees', 'gravity'], thirds: ['the time-traveling dentist', 'a horse named Kevin', 'the inside of a clock', 'the other you'], places: [['the ceiling', '111', '111'], ['the inside of a whale', '110', '110'], ['the volcano wedding', '101', '100'], ['the year 3000', '011', '001']],
    secrets: ['the moon is a cousin', 'the horse wrote the script', 'the story already ended', 'the bees are watching this'],
    events: [
      ev('swaps', 2, 'any', '{L} switches bodies with {H}', 0, 0, ['shock', 'warm'], ['Why do I have hooves? Why do I like them?', 'I can taste colors now. You are mostly orange.'], { act: { type: 'dance', by: 0 } }), ev('explodes', 3, 'any', '{T} explodes in {P}', 0, 1, ['shock', 'warm'], ['Again! Do it again!', 'That was my favorite one.'], crash), ev('sings', 3, 'any', '{H} sings to {T}', 1, 0, ['warm', 'crying'], ['It knows all the words. How does it know all the words?'], { act: { type: 'dance', by: 1 } }),
      ev('swallows', 4, 'any', '{O} swallows {T}', -1, 1, ['shock', 'warm'], ['It is inside me now. It says hello.', 'Tastes like Wednesday.'], { sting: true, act: { type: 'dance', by: 1 } }), ev('weds2', 5, 'love', '{L} marries {H}', 1, 0, ['warm', 'shock'], ['It was a small ceremony. On the sun.', 'Do not cry. You can be the cake.'], { act: { type: 'dance', by: 0 } }), ev('melts', 5, 'hate', '{O} melts in {P}', 0, 0, ['shock', 'calm'], ['You always do this.', 'Somebody get a bucket.'], { act: { type: 'vanish', by: 1 } }),
    ],
  },
  romantic: {
    things: ['the letter', 'the train ticket', 'the old song', 'the blue umbrella', 'the unopened gift'], thirds: ['the ex', 'the best friend', 'the florist', 'the other bride'], places: [['the train station', '001', '101'], ['the rooftop', '111', '001'], ['the lake house', '110', '110'], ['the rainy street', '010', '101']],
    secrets: ['the letter arrived ten years ago', 'the best friend knew', 'the other bride said no', 'the song was about you'],
    events: [ev('remembers', 2, 'any', '{L} remembers {T}', 1, 0, ['warm', 'sad'], ['You kept it. After all this time you kept {T}.', 'I still know every word you said that night.'], { camera: 'push' }), ev('misses', 3, 'any', '{O} misses {L}', 2, 1, ['sad', 'crying'], ['I looked for you in every city.', 'I never stopped. Not for one day.'], { camera: 'push' }), ev('kisses', 5, 'love', '{L} kisses {O}', 2, 0, ['warm', 'warm'], ['Stop talking.', 'I should have done this years ago.'], { act: { type: 'closer', by: 1 } }), ev('chooses', 4, 'any', '{O} chooses {H}', -2, 1, ['crying', 'cold'], ['I made a promise to {H}.', 'You were too late. By one hour.'])],
  },
  mystery: {
    things: ['the missing page', 'the second key', 'the bloody glove', 'the train schedule', 'the coded postcard'], thirds: ['the butler', 'the night nurse', 'the man in the gray coat', 'the witness'], places: [['the library', '001', '101'], ['the night train', '100', '001'], ['the greenhouse', '010', '011'], ['the empty theater', '101', '000']],
    secrets: ['the witness was never there', 'the butler has a brother', 'the clock was wrong', 'the body is a mannequin'],
    events: [ev('follows', 2, 'any', '{H} follows {L} to {P}', 0, 0, ['cold', 'cold'], ['Somebody has been behind me since the station.', 'Do not look. Gray coat. By the door.']), ev('proves', 3, 'any', '{L} proves the lie with {T}', -2, 0, ['cold', 'shock'], ['The clock stopped at nine. You said ten.', 'Only one person could have had {T}.'], crash), ev('accuses', 4, 'any', '{L} accuses {O}', -1, 0, ['angry', 'cold'], ['It was you. It was always you.', 'You were in the room when the lights went out.'], { camera: 'push', sting: true }), ev('confesses', 5, 'any', '{O} confesses to {L}', 1, 1, ['cold', 'crying'], ['I did it. But I was not the first.', 'You are looking at the wrong body.'], { camera: 'push' })],
  },
};
// what people say when something someone asked for happens
const REACT: Array<[RegExp, string[], [Mood, Mood], Partial<Event>]> = [
  [/^(steal|take|rob|cheat|trick|frame|fake|lie|betray|sell|blackmail)/, ['Give it back!', 'You thought I would not notice?', 'You would do that to me?'], ['angry', 'cold'], { camera: 'push' }],
  [/^(slap|hit|punch|kick|attack|fight|stab|shoot|kill|murder|break|smash|destroy|push|bite|strike)/, ['Stop! Stop it!', 'You did not just do that!'], ['angry', 'shock'], hit(0)],
  [/^(find|discover|see|learn|hear|notice|reveal|confess|admit|prove|expose|catch|remember|know)/, ['So it is true.', 'How long were you going to hide that?'], ['shock', 'cold'], crash],
  [/^(love|kiss|marry|hug|date|propose|forgive|save|rescue|help)/, ['I have waited my whole life for this.', 'Do not let go.'], ['warm', 'warm'], { act: { type: 'closer', by: 1 } }],
  [/^(die|vanish|disappear|melt|explode|burn|leave|go|escape|run|divorce|quit)/, ['No. No, no, no.', 'You cannot leave me with this!'], ['crying', 'shock'], { sting: true }],
  [/^(haunt|chase|scream|scare|stalk|follow|curse|possess|summon|threaten|trap|kidnap|poison)/, ['Do not move. Do not even breathe.', 'What is that? What IS that?'], ['shock', 'shock'], crash],
  [/^(dance|sing|eat|fart|trip|laugh|play|drink|snore|lick|tickle|bake|cook|swallow)/, ['This is the best day of my life.', 'I have so many questions.'], ['warm', 'shock'], { act: { type: 'dance', by: 0 } }],
  [/./, ['You are telling me this now?', 'And you just stood there?', 'I need to sit down.'], ['shock', 'cold'], {}],
];
const TOGETHER: (typeof REACT)[number] = [/./, ['Drive. Just drive.', 'I never liked this town anyway.', 'Do not look back.'], ['warm', 'warm'], { act: { type: 'closer', by: 1 } }];
/** Lines a flavour adds when it is reacting. */
const EXTRA: Partial<Record<Flavor, string[]>> = { funny: ['In front of the goose?', 'Not again. This is the third time this week.', 'My therapist is going to need a therapist.'], scary: ['The lights. Look at the lights.', 'It wants us to know.', 'It has my voice.'], crazy: ['Finally. Something normal.', 'The bees warned me about this.', 'I felt that in my elbows.'], mystery: ['Write that down. The exact time.', 'Somebody wanted us to see it.'] };

// ---------- the world, written in Klein's language ----------
const clean = (s: string) => s.replace(/'/g, '’').replace(/[\n;%$]/g, ' ').trim();
class Program {
  private nodes = new Map<string, string>(); private rels = new Map<string, string>(); private lex: string[] = []; private kinds: string[] = [];
  constructor(private n: Names) {
    const who = (id: string, name: string, no: string) => { this.nodes.set(id, id.slice(1)); this.lex.push(name ? `${id.slice(1)} = P'${clean(name)}';` : no); };
    who(L, n.lead, "LEAD PL PRON = P'you' / P'you';"); who(O, n.other, "OTHER = M'the stranger';"); this.nodes.set(B, 'BOTH'); this.lex.push(`BOTH PL = M'${clean(`${n.lead || 'you'} and ${n.other || 'the stranger'}`)}';`);
  }
  node(s: string): string { const had = this.nodes.get(s.toLowerCase()) ?? this.nodes.get(s); if (had) return had; const id = `N${this.nodes.size}`; this.nodes.set(s.toLowerCase(), id); this.lex.push(`${id}${/^(the |my |your |some |two |three )?\w+[^s’']s$/i.test(s) && !/(ss|us|is)$/i.test(s) ? ' PL' : ''} = M'${clean(s)}';`); return id; }
  rel(v: string, type: string): string { const key = `${type}:${v}`, had = this.rels.get(key); if (had) return had; const id = `R${this.rels.size}`; this.rels.set(key, id); this.kinds.push(`${id} ${type} = '${clean(v).toUpperCase()}';`); return id; }
  /** One thing that happens, as a triple with its secondary triples. */
  insert(c: Clause): string {
    const fact = (k: Clause): string => (k.v === 'be' ? (k.o ? `(${this.node(k.s)} IS ${this.node(k.o)})` : `(${this.node(k.s)} ${this.rel(`be ${k.adj}`, 'A')})`) : `(${this.node(k.s)} ${this.rel(k.v, k.o ? 'T' : 'I')}${k.o ? ` ${this.node(k.o)}` : ''})`);
    if (c.that) return `*INSERT (${this.node(c.s)} ${this.rel(c.v, 'T')} THAT)${fact(c.that)}`;
    const r = c.v === 'be' ? '' : this.rel(c.v, c.o ? 'T' : 'I'); return `*INSERT ${fact(c)}${c.v === 'be' ? '' : c.pps.map(([p, x]) => `(${r} ${this.rel(p, 'P')} ${this.node(x)})`).join('')}`;
  }
  source(classes: string[], groups: string[]): string {
    const irregular = Object.entries(PAST).map(([b, p]) => `${b.toUpperCase()} V '${p}';`).join(' ');
    return `$DICTIONARY ${irregular}\n$RELATIONS\nIS C = 'BE'; FEELS NI = -3:'LOATHE' / -2:'HATE' / -1:'DISLIKE' / 1:'LIKE' / 2:'LOVE' / 3:'ADORE';\n${this.kinds.join('\n')}\n$NODES\nTHAT;\n${this.lex.join('\n')}\n$CLASSES\n${classes.join('\n')}\n$START 0;\n${groups.join('\n')}\n$END;`;
  }
}

export interface Taste { weight(flavor: string, event: string): number; tales(): string[] }
export function buildNovel(o: { seed: number; flavor: Flavor; names: Names; request?: string; taste?: Taste; before?: string }): Drama {
  const { flavor, names, seed } = o, world = WORLDS[flavor], rng = K.makeRng(seed * 7919 + 13), pick = <T,>(a: readonly T[]) => a[Math.floor(rng() * a.length)]; for (let i = 0; i < 5; i++) rng();
  const asked = o.request?.trim() ? readTale(o.request, names) : { clauses: [], topic: undefined };
  // what it is about can be somewhere, someone, or something
  const about = asked.topic, where = !!about && /(mat|house|hotel|motel|school|church|hospital|island|forest|ship|castle|town|city|room|store|shop|mall|farm|beach|office|park|station|mansion|diner|restaurant|bar|club|street|planet|kitchen|village|prison|museum|zoo|circus)$/i.test(about), whoIs = !!about && !where && /(ghost|vampire|witch|robot|dog|cat|king|queen|man|woman|girl|boy|alien|clown|baby|mother|father|sister|brother|boss|doctor|teacher|priest|detective|monster|demon|angel|wizard|pirate|princess|prince|cowboy|zombie|werewolf|clone|twin)s?$/i.test(about);
  const place = pick(world.places), told = asked.clauses.filter((c): c is Clause => typeof c !== 'string'), someone = told.map((c) => c.s).find((s) => !s.startsWith('@')), object = told.map((c) => c.o).find((x) => x && !x.startsWith('@'));
  const slot: Record<string, string> = { L, O, T: (!where && !whoIs && about) || object || pick(world.things), H: whoIs ? (about as string) : someone ?? pick(world.thirds), P: where ? (about as string) : told.flatMap((c) => c.pps).find(([p]) => /^(in|at|inside|into|on)$/.test(p))?.[1] ?? place[0] };
  const inWords = (s: string) => s.replace(/\{(\w)\}/g, (_, k: string) => (k === 'L' ? names.lead || 'you' : k === 'O' ? names.other || 'the stranger' : k === 't' ? (/s$/.test(slot.T) ? 'any' : 'one') : slot[k])).replace(/(^|[.!?] )([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase());
  const read = (tell: string): Clause => {
    const m = /^(\{\w\}) (\w+)(.*)$/.exec(tell) as RegExpExecArray, keep = (s: string) => s.replace(/\{(\w)\}/g, (_, k: string) => slot[k]); const s = slot[m[1][1]]; let v = lemma(m[2]) as string, rest = m[3].trim(); if (/^away\b/.test(rest)) { v += ' away'; rest = rest.slice(5); }
    const at = rest.search(/(^| )(to|with|from|in|for|at|over|of(?= \{))( |$)/), ob = (at < 0 ? rest : rest.slice(0, at)).trim(), pp = at < 0 ? '' : rest.slice(at).trim(), sp = pp.indexOf(' '); return { s, v, o: ob ? keep(ob) : undefined, pps: pp ? [[pp.slice(0, sp), keep(pp.slice(sp + 1))]] : [], raw: tell };
  };
  const prog = new Program(names), events = [...COMMON, ...world.events];
  // things it was told before can happen again
  const old = (o.taste?.tales() ?? []).filter((t) => t !== o.request).flatMap((t) => readTale(t, names).clauses.filter((c): c is Clause => typeof c !== 'string' && !!c.v)).slice(0, 24);
  const again = !told.length && old.length && rng() < Math.min(0.6, 0.16 + old.length * 0.04) ? pick(old) : null;
  const classes = ['NOWE = ;'], groups: string[] = [], all = new Map<string, Event | Clause>(), names2: string[] = [];
  const rule = (id: string, act: string, feel: number) => `$RULE: *PRINT '${id}', ${act}${feel ? `, OTHER FEELS + ${feel} LEAD` : ''};\n 10,-10: (E EQL ${id.toUpperCase()});`;
  const stage = (g: string, next: string | null, list: Event[], start: boolean) => {
    const cls = (h: Heart) => { const name = `${g}${h.toUpperCase()}`, m = list.filter((e) => e.heart === h || e.heart === 'any').flatMap((e) => Array.from({ length: Math.max(1, Math.round((o.taste?.weight(flavor, e.id) ?? 1) * 3)) }, () => `E_${e.id}`.toUpperCase())); classes.push(`${name} = ${m.join(' ')};`); return name; };
    list.forEach((e) => { const id = `E_${e.id}`.toUpperCase(); all.set(id, e); names2.push(id); });
    const love = cls('love'), hate = cls('hate');
    groups.push(`$GROUP ${g}: 10M/${start ? 'ON' : 'OFF'};\n$RULE: *DISABLE ${g}${next ? `, *ENABLE ${next} IN 10M` : ''};\n$RULE: *MOVE PICK(${love}) TO NOWE;\n 10,-10: (OTHER FEELS GE 0 LEAD);\n$RULE: *MOVE PICK(${hate}) TO NOWE;\n 10,-10: (OTHER FEELS LT 0 LEAD);\n$LOOP: E.NOWE;\n${list.map((e) => rule(`E_${e.id}`.toUpperCase(), prog.insert(read(e.tell)), e.feel ?? 0)).join('\n')}\n$ENDLOOP;\n$ENDGROUP;`);
  };
  const fixed = (g: string, next: string | null, c: Clause) => { const id = `E_${g}`; all.set(id, c); groups.push(`$GROUP ${g}: 10M/OFF;\n$RULE: *DISABLE ${g}${next ? `, *ENABLE ${next} IN 10M` : ''}, *PRINT '${id}', ${prog.insert(c)};\n$ENDGROUP;`); };
  const at = (n: number) => events.filter((e) => e.stage === n), script: Array<{ g: string; make(next: string | null): void }> = [];
  const add = (g: string, f: (next: string | null) => void) => script.push({ g, make: f });
  add('SA', (n) => stage('SA', n, at(1), true));
  const verbatim = asked.clauses.map((c, i) => ({ c, i }));
  if (told.length) {
    verbatim.forEach(({ c, i }) => { if (typeof c === 'string') all.set(`W${i}`, { s: B, v: '', pps: [], raw: c }); add(`SQ${i}`, (n) => (typeof c === 'string' ? groups.push(`$GROUP SQ${i}: 10M/OFF;\n$RULE: *DISABLE SQ${i}${n ? `, *ENABLE ${n} IN 10M` : ''}, *PRINT 'W${i}';\n$ENDGROUP;`) : fixed(`SQ${i}`, n, c))); });
    if (told.length < 4) add('SD', (n) => stage('SD', n, at(4), false)); if (told.length < 6) add('SF', (n) => stage('SF', n, at(5), false));
  } else {
    if (verbatim.length) verbatim.forEach(({ c, i }) => { all.set(`W${i}`, { s: B, v: '', pps: [], raw: c as string }); add(`SQ${i}`, (n) => groups.push(`$GROUP SQ${i}: 10M/OFF;\n$RULE: *DISABLE SQ${i}${n ? `, *ENABLE ${n} IN 10M` : ''}, *PRINT 'W${i}';\n$ENDGROUP;`)); });
    add('SB', (n) => stage('SB', n, at(2), false)); if (again) add('SG', (n) => fixed('SG', n, again)); add('SC', (n) => stage('SC', n, at(3), false)); add('SD', (n) => stage('SD', n, at(4), false)); if (rng() < 0.45) add('SE', (n) => stage('SE', n, at(4).filter((e) => e.heart !== 'love'), false)); add('SF', (n) => stage('SF', n, at(5), false));
  }
  const secret = clause(pick(world.secrets), names, ''); if (secret) add('SZ', (n) => fixed('SZ', n, { s: pick([L, slot.H]), v: 'find out', that: secret, pps: [], raw: '' }));
  script.forEach((x, i) => x.make(script[i + 1]?.g ?? null)); classes.push(`EVENTS = ${[...new Set(names2)].join(' ')};`);
  const writer = new K.NovelWriter({ seed }).load(prog.source(classes, groups)).run();

  // ---------- from what happened to scenes ----------
  const cues = FLAVORS[flavor].cues, gate = gateBetween(place[1], place[2]), others = world.places.filter((p) => p !== place), second = pick(others), third = pick(others), used = new Set<string>(), beats: Beat[] = [];
  const secs = (s: string, lo = 3) => Math.max(lo, Math.min(11, 1.6 + s.split(/\s+/).length * 0.36)), fresh = (a: string[]) => { const left = a.filter((x) => !used.has(x)), x = pick(left.length ? left : a); used.add(x); return x; };
  const frames = writer.frames.filter((f) => f.prints?.length), here = (i: number) => (i < frames.length * 0.4 ? gate : i < frames.length * 0.75 ? gateBetween(second[1], second[2]) : gateBetween(third[1], third[2]));
  beats.push({ id: 'photo', label: 'You', gate, figure: 'photo', shot: 'medium', speaker: o.before ? 'narrator' : 'title', text: o.before ? `Last time: ${o.before}` : '', seconds: o.before ? secs(o.before) + 1 : 2 });
  const name = (about ?? (told.length || rng() < 0.7 ? slot.T : slot.P)).replace(/^(a|an) /i, 'the '), title = name.replace(/(^| )(\w)/g, (_, a: string, b: string) => a + b.toUpperCase());
  beats.push({ id: 'title', label: 'Title', gate, figure: 'glyph', shot: 'medium', speaker: 'title', text: `${title}\n${FLAVORS[flavor].label} · AutoNovel`, seconds: 3.2, cue: cues[0] });
  frames.forEach((f, i) => {
    const id = f.prints![0], e = all.get(id), said = f.text.join(' ').replace(/\s+([.,])/g, '$1'), cue = cues[i < frames.length * 0.4 ? 0 : i < frames.length * 0.72 ? 1 : 2], g = here(i), end = i === frames.length - 1; if (!e) return;
    if ('tell' in e) {
      const both = !!e.act || i === 0, line = fresh(e.say.map(inWords));
      if (said && (i === 0 || i === 2 || i === frames.length - 2 || rng() < 0.4)) beats.push({ id: `t${i}`, label: 'What happens', gate: g, figure: 'two', shot: 'wide', speaker: 'narrator', text: said, moods: e.moods, cut: i > 0 && g === here(i - 1), seconds: secs(said), cue, event: e.id, act: i === 0 ? { type: 'enter', by: 0 } : undefined });
      beats.push({ id: `s${i}`, label: e.by ? 'The co-star' : 'The lead', gate: g, figure: both ? 'two' : e.by ? 'partner' : 'you', shot: both ? 'wide' : 'close', speaker: e.by ? 'partner' : 'you', text: line, moods: e.moods, act: i === 0 && said ? undefined : e.act, camera: e.camera, sting: e.sting, cut: true, seconds: Math.max(secs(line), e.act ? 3.6 : 0), cue, event: e.id });
    } else {
      const mine = id === 'E_SG', words2 = said || `${e.raw[0].toUpperCase()}${e.raw.slice(1)}.`, [, lines, moods, more] = (e.s === B && /^(run|leave|go|escape)/.test(e.v) ? TOGETHER : REACT.find(([x]) => x.test((e.that ?? e).v || 'x'))) as (typeof REACT)[number], victim: 0 | 1 = e.s === L ? 1 : e.s === O ? 0 : rng() < 0.5 ? 0 : 1, flip = victim === 1, act = more.act && { ...more.act, by: (e.s === O ? 1 : e.s === L ? 0 : more.act.type === 'slap' ? victim : more.act.by) as 0 | 1 };
      const between = /^@(LEAD|OTHER)$/.test(e.s) && /^@(LEAD|OTHER)$/.test(e.o ?? ''), use = act?.type === 'slap' && !between ? undefined : act;
      beats.push({ id: `t${i}`, label: end ? 'The twist' : mine ? 'Something you told it before' : 'What happens', gate: g, figure: 'two', shot: 'wide', speaker: 'narrator', text: words2, moods: flip ? [moods[1], moods[0]] : moods, act: use, sting: more.sting, camera: more.camera, cut: i > 0 && g === here(i - 1), seconds: secs(words2, use ? 3.8 : 3), cue, learned: mine });
      if (!end) { const extra = EXTRA[flavor], line = fresh(extra && rng() < 0.45 ? extra : lines); beats.push({ id: `s${i}`, label: victim ? 'The co-star' : 'The lead', gate: g, figure: victim ? 'partner' : 'you', shot: 'close', speaker: victim ? 'partner' : 'you', text: line, moods: flip ? [moods[1], moods[0]] : moods, cut: true, camera: 'push', seconds: secs(line, 2.6), cue }); }
      else beats.push({ id: 'stare', label: 'Cliffhanger', gate: g, figure: 'you', shot: 'close', speaker: 'title', text: '', moods: ['shock', 'cold'], cut: true, camera: 'crash', sting: true, seconds: 2.4, cue });
    }
  });
  const result = gateBetween(third[2], third[1]), hook = [...beats].reverse().find((b) => b.speaker === 'narrator')?.text ?? '';
  beats.push({ id: 'next', label: 'To be continued', gate: result, figure: 'glyph', shot: 'medium', speaker: 'title', text: `To be continued\n${glyphOf(result)} ${gateOf(result).name}`, seconds: 3.6, cue: cues[2] });
  return { gate, line: (seed % 6) + 1, result, partnerGate: gateBetween(second[1], second[2]), channel: '', title, beats, flavor, hook };
}
