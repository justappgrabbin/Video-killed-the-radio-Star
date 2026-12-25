// One part of a day, as a program in Klein's 1973 simulation language, run by his Automatic Novel Writer (vendor/klein,
// unchanged). First it decides: each person's drives, their pull toward the others and what they know go in as facts, and
// the rules below pick what they do. Then it tells what really happened. The numbers on a rule's lines are its chances:
// 10 and -10 settle it at once, anything else adds up.
import * as kleinWriter from '../swarm/vendor/klein/klein-novel-writer.js';
import type { Reading } from './design';
import { marksDo, strongest } from './rules';
import { alive, design, homeOf, inNeed, PLACE_IDS, PLACES, stance, TROUBLE, untold, type Deed, type Happening, type PlaceId, type Town } from './town';

interface Frame { text: string[]; prints?: string[] }
interface Writer { load(src: string): Writer; run(): Writer; frames: Frame[] }
interface Klein { NovelWriter: new (o: { seed: number }) => Writer }
const ns = kleinWriter as unknown as { default?: Klein } & Partial<Klein>;
const K = (): Klein => (ns.NovelWriter ? ns : ns.default?.NovelWriter ? ns.default : (globalThis as unknown as { KleinNovelWriter: Klein }).KleinNovelWriter) as Klein;
const num = (v: number) => (Math.round(v * 100) / 100).toString().replace(/^(-?)\./, '$10.');
const quote = (s: string) => s.replace(/'/g, '’').replace(/[\n;%$]/g, ' ').trim();
/** Klein's tables have no line for an empty one, so everything goes through here. */
const cls = (name: string, of: string | null, members: string[]) => `${name}${of ? `(${of})` : ''} = ${members.join(' ')};`;

/** What everyone who lives for themselves does in this part of the day. */
export function tellDay(t: Town, read: Record<string, Reading>, chosen: Set<string>, seed: number): Deed[] {
  const all = alive(t), id = new Map(all.map((p, i) => [p.id, `P${i}`])), back = new Map(all.map((p, i) => [`P${i}`, p.id]));
  const things = t.things.map((x, i) => ({ ...x, node: `I${i}` })), news = t.news.slice(-24).map((n, i) => ({ ...n, node: `N${i}` })), place = (p: PlaceId) => p.toUpperCase();
  for (const x of things) back.set(x.node, x.id); for (const n of news) back.set(n.node, n.id); for (const p of PLACE_IDS) back.set(place(p), p);
  // nobody decides for you or for Synthia, and somebody asleep does nothing. Who goes first moves round
  const free = all.filter((p) => p.by === 'self' && !chosen.has(p.id) && !read[p.id].asleep), order = free.map((_, i) => free[(i + t.turn) % free.length]); if (!order.length) return [];
  const facts: string[] = [], tables: string[] = [];
  for (const p of order) {
    const X = id.get(p.id) as string, r = read[p.id], d = design(p), drive = strongest(p.drives), near = all.filter((o) => o.id !== p.id && o.place === p.place && r.draw[o.id] !== undefined).sort((a, b) => r.draw[b.id] - r.draw[a.id]), pull = marksDo(p.marks, 'draw');
    facts.push(`${X} LEFTN = ${d.type === 'Super-Worker' ? 2 : 1}`, `${X} ENERGY = ${p.energy}`, `${X} STANCE = ${stance(p)}`); if (r.ready) facts.push(`${X} READY`); if (drive) facts.push(`${X} D${drive.toUpperCase()}`);
    // how much of what they know they pass on: a Collective shares, a deal is for those close, the others mostly keep it
    facts.push(`${X} TELLS = ${num({ Collective: 0.55, Communal: 0.3, Individualistic: 0.15, 'Self-survival': 0.05 }[d.social ?? ''] ?? 0.25 + marksDo(p.marks, 'tell'))}`);
    for (const o of near) { const again = t.last.some((h) => ['visit', 'practise', 'teach'].includes(h.verb) && ((h.actor === p.id && h.target === o.id) || (h.actor === o.id && h.target === p.id))) ? 0.6 : 0; /* they have just been together */ facts.push(`${X} DRAWN = ${num(r.draw[o.id] + pull - again)} ${id.get(o.id)}`, `${X} LIKES = ${num(((p.favor[o.id] ?? 50) - 50) / 50)} ${id.get(o.id)}`); if (p.owes.some((w) => w.to === o.id)) facts.push(`${X} OWES ${id.get(o.id)}`); for (const n of untold(t, p, o)) { if (n.by === p.id && ['took', 'slighted'].includes(n.kind) && d.mind.n !== 6) continue; /* only an innocent mind tells on itself */ const m = news.find((y) => y.id === n.id); if (m) facts.push(`${X} CANTELL${id.get(o.id)} ${m.node}`); } }
    tables.push(cls('NEARBY', X, near.map((o) => id.get(o.id) as string)), cls('NEEDY', X, near.filter(inNeed).map((o) => id.get(o.id) as string)), cls('HOLDS', X, things.filter((x) => x.holder === p.id).map((x) => x.node)), cls('LYING', X, things.filter((x) => x.place === p.place).map((x) => x.node)));
    // where they would go: toward whoever draws them most, else where their body is well
    const reach = (o: (typeof all)[number]) => Math.max(r.draw[o.id] ?? -1, p.met[o.id] && (p.favor[o.id] ?? 50) >= 60 ? ((p.favor[o.id] ?? 50) - 50) / 60 : -1) + pull, far = all.filter((o) => o.id !== p.id && o.place !== p.place && reach(o) > 0.25).sort((a, b) => reach(b) - reach(a))[0], well = [...PLACE_IDS].sort((a, b) => r.well[b] - r.well[a])[0];
    const goal = drive === 'exploration' ? PLACE_IDS[(PLACE_IDS.indexOf(p.place) + 1 + (t.turn % 5)) % 6] : far && !near.some((o) => r.draw[o.id] > reach(far)) ? far.place : t.turn - p.since >= 6 ? PLACE_IDS[(PLACE_IDS.indexOf(p.place) + 1 + ((t.turn + design(p).gate) % 5)) % 6] : !near.length ? 'markets' : near.length > 4 && p.place !== homeOf(d) ? homeOf(d) : r.well[well] - r.well[p.place] > 0.3 ? well : null; // someone they like, then company, then where their body is well
    tables.push(cls('GOAL', X, goal && goal !== p.place ? [place(goal)] : []));
  }
  for (const o of all) if (!order.includes(o)) tables.push(cls('HOLDS', id.get(o.id) as string, things.filter((x) => x.holder === o.id).map((x) => x.node)));
  const say = (verb: string, rest = '') => `$RULE: *PRINT '${verb}' X${rest}, X LEFTN + -1;\n -10,0: (X LEFTN LE 0);`, awake = ' 0,-10: (X READY);';
  const src = `$DICTIONARY
$RELATIONS
LEFTN NA; ENERGY NA; STANCE NA; TELLS NA; READY QA; DRAWN NI; LIKES NI; OWES S; ${['SURVIVAL', 'SOCIAL', 'CAREER', 'EXPLORATION', 'LEGACY', 'TRANSCENDENCE'].map((d) => `D${d} QA;`).join(' ')} ${all.map((_, i) => `CANTELLP${i} S;`).join(' ')} MOVED QA; GIVEN QA;
$NODES
${all.map((p, i) => `P${i} = P'${quote(p.name)}';`).join('\n')}
$CLASSES
${cls('PEOPLE', null, order.map((p) => id.get(p.id) as string))}
${things.length ? cls('THINGS', null, things.map((x) => x.node)) : ''}
${news.length ? cls('NEWS', null, news.map((n) => n.node)) : ''}
${tables.join('\n')}
$START 0;
$NETWORK:
${facts.join(',\n')};
$GROUP LIFE: 1D/ON;
$RULE: *DISABLE LIFE;
$LOOP: X.PEOPLE;
% the body first
${say('rest')}
 10,0: (X ENERGY LT 12);
 0,-10: (X DSURVIVAL);
 .3;
${say('eat')}
 10,0: (X ENERGY LT 30);
 0,-10: (X ENERGY LT 45);
 .45;
% somebody here is in trouble
$LOOP: Q.NEEDY(X);
${say('help', ' Q')}
 0,-10: (X STANCE LT 4);
 .45;
 (X DRAWN Q);
 (X LIKES Q) / 2;
$ENDLOOP;
% something to put right
$LOOP: Q.NEARBY(X);
${say('mend', ' Q')}
${awake}
 0,-10: (X OWES Q);
 .1;
 (3 - (X STANCE)) / 6;
$ENDLOOP;
${news.length ? `% what they know that somebody here does not
$LOOP: Q.NEARBY(X);
$LOOP: N.NEWS;
${all.map((_, i) => `$RULE: *PRINT 'tell' X P${i} N, X LEFTN + -1;\n -10,0: (X LEFTN LE 0);\n 0,-10: (Q EQL P${i});\n${awake}\n 0,-10: (X CANTELLP${i} N);\n (X TELLS);\n (X LIKES Q) / 3;`).join('\n')}
$ENDLOOP;
$ENDLOOP;` : ''}
% what they need from somebody
$LOOP: Q.NEARBY(X);
${say('ask', ' Q')}
${awake}
 0,-10: (X DSURVIVAL);
 .3;
 (X LIKES Q) / 2;
$LOOP: I.HOLDS(X);
${say('give', ' Q I')}
${awake}
 0,-10: (X DSOCIAL);
 .05;
 (X LIKES Q) / 2;
 (X DRAWN Q) / 4;
$ENDLOOP;
${say('teach', ' Q')}
${awake}
 0,-10: (X DLEGACY);
 .35;
 (X LIKES Q) / 2;
${say('practise', ' Q')}
${awake}
 0,-10: (X DTRANSCENDENCE);
 .3;
 (X DRAWN Q) / 2;
${say('visit', ' Q')}
${awake}
 0,-10: (X DRAWN Q) GT 0;
 (X DRAWN Q);
 .25,0: (X DSOCIAL);
% wanting what is not theirs, or having had enough of somebody
$LOOP: I.HOLDS(Q);
${say('take', ' Q I')}
${awake}
 0,-10: (X STANCE GE 3);
 0,-10: (X LIKES Q) LT .2;
 .1,0: (X DCAREER);
 .15,0: (X DSURVIVAL);
 .02;
$ENDLOOP;
${say('slight', ' Q')}
${awake}
 0,-10: (X DRAWN Q) LT -.05;
 -(X DRAWN Q) / 3;
 -(X LIKES Q) / 3;
$ENDLOOP;
% things lying about, work, and going somewhere
$LOOP: I.LYING(X);
${say('pick up', ' I')}
 .06;
 .4,0: (X DEXPLORATION);
$ENDLOOP;
${say('work')}
 0,-10: (X ENERGY GE 35);
 .8,0: (X DCAREER);
 .05;
$LOOP: G.GOAL(X);
${say('go', ' G')}
 .3;
 .5,0: (X DEXPLORATION);
$ENDLOOP;
$ENDLOOP;
$ENDGROUP;
$END;`;
  const w = new (K().NovelWriter)({ seed }).load(src).run();
  return w.frames.flatMap((f) => f.prints ?? []).map((line): Deed => { const verb = ['pick up'].find((v) => line.startsWith(v)) ?? line.split(' ')[0], [actor, target, about] = line.slice(verb.length + 1).split(' ').map((x) => back.get(x)); return { actor: actor as string, verb: verb as Deed['verb'], ...(target ? { target } : {}), ...(about ? { about } : {}) }; });
}

/** What happened, told by the same writer: one passage for each happening, then how people came out of it. */
export function narrate(t: Town, done: Happening[], feelings: Array<[string, string, number]>, turns: Array<[string, [string, string]]>): string[] {
  const id = new Map(t.people.map((p, i) => [p.id, `P${i}`])), I = new Map(t.things.map((x, i) => [x.id, `I${i}`])), lex: string[] = [], groups: string[] = [], marks = [...new Set(turns.flatMap(([, m]) => m))];
  const bare = (s: string) => quote(s).replace(/^(an?|the) /i, ''), pl = (p?: string) => (p ?? 'markets').toUpperCase(), acts: string[] = [];
  const what = (h: Happening): string => { const n = t.news.find((x) => x.id === h.told); if (!n) return 'NEWSN'; const node = `T${lex.length}`, it = t.things.find((x) => x.id === n.item), nm = (x: string) => quote(t.people.find((q) => q.id === x)?.name ?? 'somebody'); const verb = { took: n.failed ? 'tried to take' : 'took', gave: 'gave', helped: 'helped', slighted: 'slighted', saved: 'saved' }[n.kind];
    lex.push(`${node} = M'${['took', 'gave'].includes(n.kind) ? `the ${it ? bare(it.name) : 'thing'} that ${nm(n.by)} ${verb} ${n.kind === 'took' ? 'from' : 'to'} ${nm(n.to)}` : `how ${nm(n.by)} ${verb} ${nm(n.to)}`}';`); return node; };
  for (const h of done) { const X = id.get(h.actor) as string, Q = id.get(h.target ?? '') ?? '', it = I.get(h.about ?? '') ?? I.get(h.target ?? '') ?? 'NEWSN', no = !h.ok;
    acts.push({ go: `*INSERT (${X} GOTO ${pl(h.target)})`, eat: `*INSERT (${X} EATS)(EATS PIN ${pl(h.place)})`, rest: `*INSERT (${X} RESTS)(RESTS PIN ${pl(h.place)})`, work: `*INSERT (${X} WORKS)(WORKS PIN ${pl(h.place)})`, trouble: `*INSERT (${TROUBLE[h.place].toUpperCase()} STRIKES ${pl(h.place)})${h.by.length ? `, ${h.by.map((x) => `*INSERT (${id.get(x)} HURT)`).join(', ')}` : ''}`, wait: h.told === 'passed' ? `*INSERT (${Q} DIES), *INSERT (${X} CARRY NAMEOF)` : `*INSERT (${X} WATCHES)(WATCHES PIN ${pl(h.place)})`, 'pick up': `*INSERT (${X} PICKUP ${it})`,
      visit: `*INSERT (${X} VISITS ${Q})(VISITS PIN ${pl(h.place)})`, give: `*INSERT (${X} GIVES ${it})(GIVES PTO ${Q})`, help: `*INSERT (${X} HELPS ${Q})`, ask: `*INSERT (${X} ASKS ${Q})(ASKS PFOR HELPN)${no ? `, *INSERT (${Q} REFUSES)` : ''}`, tell: `*INSERT (${X} TELLS ${Q})(TELLS PABOUT ${h.verb === 'tell' ? what(h) : 'NEWSN'})`, teach: `*INSERT (${X} TEACHES ${Q})`, practise: `*INSERT (${X} PRACTISES)(PRACTISES PWITH ${Q})`,
      take: no ? `*INSERT (${X} TRIES ${it})(TRIES PFROM ${Q}), *INSERT (${Q} STOPS ${X})` : `*INSERT (${X} TAKES ${it})(TAKES PFROM ${Q})`, slight: `*INSERT (${X} SLIGHTS ${Q})`, mend: `*INSERT (${X} APOLOGIZE)(APOLOGIZE PTO ${Q})` }[h.verb]); }
  if (feelings.length) { const last = new Map(feelings.map((f) => [`${f[0]}>${f[1]}`, f])); acts.push([...last.values()].filter((f) => f[2]).map(([a, b, v]) => `${id.get(a)} FEELS = ${v} ${id.get(b)}`).join(', ') || '*NOP'); }
  for (const [p, m] of turns) acts.push(m.map((x) => `${id.get(p)} M${marks.indexOf(x)}`).join(', '));
  if (!acts.length) return [];
  acts.forEach((a, i) => groups.push(`$GROUP G${i}: 10M/${i ? 'OFF' : 'ON'};\n$RULE: *DISABLE G${i}${i + 1 < acts.length ? `, *ENABLE G${i + 1} IN 10M` : ''}, *PRINT '${i}'${a === '*NOP' ? '' : `, ${a}`};\n$ENDGROUP;`));
  const src = `$DICTIONARY
GO V 'went'; EAT V 'ate'; GIVE V 'gave'; TELL V 'told'; TEACH V 'taught'; TAKE V 'took'; COME V 'came'; SPEND V 'spent'; TRY V 'tried'; STOP V 'stopped'; DIE V 'died'; STRIKE V 'struck'; SPEAK V 'spoke';
$RELATIONS
GOTO T = 'GO TO'; EATS I = 'EAT'; RESTS I = 'REST'; WORKS I = 'WORK'; WATCHES I = 'WATCH'; PICKUP T = 'PICK UP'; VISITS T = 'SPEND TIME WITH'; GIVES T = 'GIVE'; HELPS T = 'HELP'; ASKS T = 'ASK'; REFUSES I = 'REFUSE'; TELLS T = 'TELL'; TEACHES T = 'TEACH'; PRACTISES I = 'PRACTISE'; TRIES T = 'TRY TO TAKE'; STOPS T = 'STOP'; TAKES T = 'TAKE'; SLIGHTS T = 'SLIGHT'; APOLOGIZE I = 'APOLOGIZE'; DIES I = 'DIE'; STRIKES T = 'STRIKE'; HURT A = 'BE HURT'; CARRY T = 'CARRY ON';
FEELS NI = -3:'LOATHE' / -2:'HATE' / -1:'DISLIKE' / 1:'LIKE' / 2:'LOVE' / 3:'ADORE'; ${marks.map((m, i) => `M${i} A = 'BE ${m.toUpperCase()}';`).join(' ')}
PIN P = 'AT'; PTO P = 'TO'; PFOR P = 'FOR'; PFROM P = 'FROM'; PABOUT P = 'ABOUT'; PWITH P = 'WITH';
$NODES
${t.people.map((p, i) => `P${i} = P'${quote(p.name)}';`).join('\n')}
${t.things.map((x, i) => `I${i} = D'${bare(x.name)}';`).join('\n')}
${PLACE_IDS.map((p) => `${p.toUpperCase()}${p === 'caves' ? ' PL' : ''} = D'${bare(PLACES[p].name)}';`).join('\n')}
${Object.values(TROUBLE).map((x) => `${x.toUpperCase()} = N'${x}';`).join(' ')} HELPN = M'help'; NEWSN = D'news'; NAMEOF = M'in their name';
${lex.join('\n')}
$CLASSES
$START 0;
${groups.join('\n')}
$END;`;
  const out: string[] = Array.from({ length: acts.length }, () => ''); for (const f of new (K().NovelWriter)({ seed: 1973 }).load(src).run().frames) if (f.prints?.length) out[Number(f.prints[0])] = f.text.join(' ').replace(/\s+([.,])/g, '$1').trim();
  return out;
}
