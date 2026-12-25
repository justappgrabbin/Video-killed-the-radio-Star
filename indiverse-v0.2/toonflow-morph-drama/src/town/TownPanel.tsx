// The town's controls: where everybody is, what you can do, Synthia's life there, and who lives in it.
import { useMemo, useState } from 'react';
import { ArrowLeft, Download, Play, Plus, Send, Upload, X } from 'lucide-react';
import { words } from './design';
import { newsLine } from './episode';
import * as W from './town';
import type { Deed, Person, PlaceId } from './town';
import { checkPeople, type Dweller, type TownHold } from './useTown';

const card = 'rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#161922]';
const button = 'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-left text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-45 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800';
const primary = 'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-45';
const field = 'min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-base text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
const quiet = 'text-sm text-slate-600 dark:text-slate-400';
const HUE: Record<Person['by'], string> = { you: '#2563eb', synthia: '#0f9f7a', self: '#6b5b95' };
const say = (f: number) => (f >= 85 ? 'adores' : f >= 70 ? 'loves' : f >= 60 ? 'likes' : f <= 15 ? 'loathes' : f <= 30 ? 'hates' : f <= 40 ? 'dislikes' : '');

/** Two letters that nobody else here has. */
const tag = (t: W.Town, p: Person): string => { const two = (n: string) => { const w = n.split(/\s+/); return w[1] ? w[0][0] + w[1][0] : n.slice(0, 2); }, mine = two(p.name); return t.people.some((o) => o !== p && two(o.name).toLowerCase() === mine.toLowerCase()) ? p.name[0] + p.name.at(-1) : mine; };
function Map({ t, picked, onPerson, onPlace }: { t: W.Town; picked: string; onPerson(id: string): void; onPlace?(id: PlaceId): void }) {
  const X = (x: number) => 34 + x * 292, Y = (y: number) => 34 + y * 262, roads: Array<[PlaceId, PlaceId]> = [['mountains', 'markets'], ['caves', 'markets'], ['caves', 'mountains'], ['markets', 'kitchens'], ['markets', 'shores'], ['kitchens', 'valleys'], ['valleys', 'markets'], ['valleys', 'shores']];
  return (
    <svg viewBox="0 0 360 340" className="mt-3 w-full rounded-xl bg-[#eef1ea] dark:bg-[#1b2027]" role="group" aria-label="Map of the town">
      {roads.map(([a, b]) => <line key={a + b} x1={X(W.PLACES[a].x)} y1={Y(W.PLACES[a].y)} x2={X(W.PLACES[b].x)} y2={Y(W.PLACES[b].y)} stroke="currentColor" strokeOpacity=".16" strokeWidth="9" strokeLinecap="round" />)}
      {W.PLACE_IDS.map((id) => { const p = W.PLACES[id], here = W.alive(t).filter((q) => q.place === id), n = here.length, cols = Math.min(4, n), x = Math.max(56, Math.min(304, X(p.x))), y = Y(p.y), stuff = t.things.filter((q) => q.place === id).length, go = onPlace ? { role: 'button', tabIndex: 0, onClick: () => onPlace(id), onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPlace(id); } }, style: { cursor: 'pointer' }, 'aria-label': `Go to ${p.name}` } : {};
        return <g key={id}>
          <g {...go}><rect x={x - 50} y={y - 24} width="100" height={30 + Math.ceil(n / 4) * 23} rx="13" className="fill-white dark:fill-[#262d37]" stroke="currentColor" strokeOpacity=".2" /><text x={x} y={y - 8} textAnchor="middle" fontSize="12.5" fontWeight="600" fill="currentColor">{p.name.replace(/^the /, '').replace(/^./, (c) => c.toUpperCase())}{stuff ? ` +${stuff}` : ''}</text></g>
          {here.map((q, i) => { const row = Math.floor(i / 4), inRow = row === Math.floor((n - 1) / 4) ? n - row * 4 : cols, cx = x + ((i % 4) - (inRow - 1) / 2) * 23, cy = y + 9 + row * 23; return <g key={q.id} role="button" tabIndex={0} aria-label={q.name} aria-pressed={picked === q.id} style={{ cursor: 'pointer' }} onClick={() => onPerson(q.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPerson(q.id); } }}><circle cx={cx} cy={cy} r="11.5" fill="transparent" /><circle cx={cx} cy={cy} r="10" fill={HUE[q.by]} stroke={picked === q.id ? '#f59e0b' : W.inNeed(q) ? '#dc2626' : 'none'} strokeWidth="3" /><text x={cx} y={cy + 3.8} textAnchor="middle" fontSize="10" fontWeight="700" fill="#fff">{tag(t, q)}</text></g>; })}
        </g>; })}
    </svg>
  );
}
function Bar({ name, v }: { name: string; v: number }) { return <div className="flex items-center gap-2 text-sm"><span className="w-14">{name}</span><span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"><span className="block h-full rounded-full bg-blue-600" style={{ width: `${v}%` }} /></span><span className="w-8 text-right tabular-nums">{v}</span></div>; }

/** Everything there is to know about one person. */
function About({ t, id, onClose }: { t: W.Town; id: string; onClose(): void }) {
  const p = t.people.find((q) => q.id === id); if (!p) return null;
  const feels = Object.entries(p.favor).map(([o, f]) => ({ o: W.who(t, o).name, f, w: say(f) })).filter((x) => x.w).sort((a, b) => Math.abs(b.f - 50) - Math.abs(a.f - 50)).slice(0, 5), hold = t.things.filter((x) => x.holder === id).map((x) => x.name), drive = W.strongest(p.drives), drives: Record<string, string> = { survival: 'staying well', social: 'being with someone', career: 'getting work done', exploration: 'seeing somewhere else', legacy: 'passing something on', transcendence: 'getting better at something' };
  return (
    <div className="mt-3 space-y-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-900" data-testid="about">
      <div className="flex items-center justify-between gap-2"><h3 className="font-semibold">{p.name}, {W.ageOf(t, p)}</h3><button type="button" aria-label="Close" className="flex h-11 w-11 items-center justify-center" onClick={onClose}><X className="h-4 w-4" /></button></div>
      {p.gone !== undefined ? <p className="text-sm">Died on day {W.dayOf(p.gone)}.</p> : <><Bar name="Energy" v={p.energy} /><Bar name="Health" v={p.health} /><p className="text-sm">{[drive ? `What moves ${p.name} now: ${drives[drive]}.` : '', hold.length ? `Has ${hold.join(', ')}.` : '', p.marks.length ? `Life has made them ${p.marks.slice(-4).join(', ')}.` : ''].filter(Boolean).join(' ')}</p></>}
      {feels.length > 0 && <p className="text-sm">{feels.map((x, i) => `${i ? '' : `${p.name} `}${x.w} ${x.o}`).join(', ')}.</p>}
      <ul className="list-disc space-y-0.5 pl-5 text-sm text-slate-600 dark:text-slate-400">{words(W.design(p)).map((x) => <li key={x}>{x}</li>)}</ul>
    </div>
  );
}
/** What somebody can do, by who or what it is done to. */
function Doing({ t, id, busy, onDo }: { t: W.Town; id: string; busy: boolean; onDo(d: Deed): void }) {
  const all = useMemo(() => W.actions(t, id), [t, id]), people = [...new Set(all.map((d) => d.target).filter((x): x is string => !!x && t.people.some((p) => p.id === x)))], [on, setOn] = useState(''), at = people.includes(on) ? on : '', list = all.filter((d) => (at ? d.target === at : !people.includes(d.target ?? '')));
  return (
    <div>
      {people.length > 0 && <div className="flex flex-wrap gap-2" role="group" aria-label="With whom"><button type="button" aria-pressed={!at} className={`${button} ${!at ? '!border-blue-600 !bg-blue-600 !text-white' : ''}`} onClick={() => setOn('')}>On your own</button>{people.map((p) => <button key={p} type="button" aria-pressed={at === p} className={`${button} ${at === p ? '!border-blue-600 !bg-blue-600 !text-white' : ''}`} onClick={() => setOn(p)}>{W.who(t, p).name}</button>)}</div>}
      <div className="mt-2 grid gap-2 sm:grid-cols-2" data-testid="doing">{list.map((d) => <button key={JSON.stringify(d)} type="button" className={`${button} justify-start py-2`} disabled={busy} onClick={() => onDo(d)}>{d.verb === 'wait' ? 'Do nothing' : W.describe(t, d)}</button>)}</div>
    </div>
  );
}
/** Who lives there. Changing somebody changes their whole life, so it starts a new town. */
function People({ town, cast, hasPhoto }: { town: TownHold; cast: string[]; hasPhoto: boolean }) {
  const [list, setList] = useState<Dweller[]>(() => town.now!.dwellers), [bad, setBad] = useState(''), set = (i: number, d: Partial<Dweller>) => setList((l) => l.map((x, k) => (k === i ? { ...x, ...d } : d.by && d.by !== 'self' && x.by === d.by ? { ...x, by: 'self' } : x)));
  const strip = (l: Dweller[]) => JSON.stringify(l.map(({ face, ...x }) => x)), changed = strip(list) !== strip(town.now!.dwellers);
  return (
    <div className="mt-3 space-y-3">
      <p className={quiet}>Their births decide how they live. The ones marked made up are not real people's births, so put in real ones where you have them.</p>
      {list.map((p, i) => (
        <details key={p.id} className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
          <summary className="min-h-[28px] cursor-pointer text-sm"><b>{p.name || 'Somebody new'}</b>{p.by === 'you' ? ' · you' : p.by === 'synthia' ? ' · Synthia lives this life' : ''}{p.made ? ' · made-up birth' : ''}</summary>
          <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
            <label className="col-span-2">Name<input className={field} value={p.name} maxLength={24} onChange={(e) => set(i, { name: e.target.value })} /></label>
            <label>Born<input type="date" className={field} value={p.birth.date} onChange={(e) => set(i, { birth: { ...p.birth, date: e.target.value }, made: false })} /></label>
            <label>At<input type="time" className={field} value={p.birth.time} onChange={(e) => set(i, { birth: { ...p.birth, time: e.target.value }, made: false })} /></label>
            <label className="col-span-2">Time zone of the birthplace<input className={field} value={p.birth.zone} autoCapitalize="off" autoCorrect="off" onChange={(e) => set(i, { birth: { ...p.birth, zone: e.target.value.trim() }, made: false })} /></label>
            <label>Lived by<select className={field} value={p.by} onChange={(e) => set(i, { by: e.target.value as Person['by'] })}><option value="self">Themselves</option><option value="you">You</option><option value="synthia">Synthia</option></select></label>
            <label>Face<select className={field} value={p.face} onChange={(e) => { set(i, { face: e.target.value }); town.faces({ [p.id]: e.target.value }); }}>{hasPhoto && <option value="*you">Your photo</option>}{cast.map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
          </div>
          <button type="button" className={`${button} mt-3`} disabled={list.length <= 3} onClick={() => setList((l) => l.filter((_, k) => k !== i))}><X className="h-4 w-4" />Take out</button>
        </details>
      ))}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={button} disabled={list.length >= 16} onClick={() => setList((l) => [...l, { id: `p${Math.max(...l.map((x) => Number(x.id.slice(1)))) + 1}`, name: '', by: 'self', birth: { date: '', time: '12:00', zone: l[0].birth.zone }, face: cast.find((c) => !l.some((x) => x.face === c)) ?? cast[l.length % cast.length] }])}><Plus className="h-4 w-4" />Add somebody</button>
        {changed && <button type="button" className={button} onClick={() => { setList(town.now!.dwellers); setBad(''); }}>Undo changes</button>}
        <button type="button" className={primary} disabled={!!town.busy} onClick={() => { const b = checkPeople(list); setBad(b ?? ''); if (!b) void town.renew(list); }}>{changed ? 'Start a town with them' : 'Start the town again'}</button>
        {town.hadOld && <button type="button" className={button} disabled={!!town.busy} onClick={() => void town.old()}><ArrowLeft className="h-4 w-4" />Bring the last town back</button>}
      </div>
      {bad && <p role="alert" className="text-sm text-amber-700 dark:text-amber-300">{bad}</p>}
    </div>
  );
}
/** Synthia, living one of the lives. */
function Synthia({ town }: { town: TownHold }) {
  const { her, now } = town, t = now!.town, she = t.people.find((p) => p.by === 'synthia'), me = t.people.find((p) => p.by === 'you'), [text, setText] = useState(''), [teach, setTeach] = useState(false), e = her?.experience, food = her?.nourishment;
  if (!she) return <p className={`${quiet} mt-1`}>Nobody here is Synthia yet. Under The people, choose whose life she lives.</p>;
  if (!her?.attached) return <><p className={`${quiet} mt-1`}>{she.name} only rests until her body is here. When you connect it, she lives this life herself: she chooses, and what comes of it goes into her own memory and stays there.</p><button type="button" className={`${primary} mt-3`} disabled={!!town.busy} data-testid="wake" onClick={() => void town.wake()}>Connect Synthia and let her learn here</button><Copies town={town} /></>;
  const near = !me || me.place === she.place, said = (her.words ?? []).slice(-3);
  return (
    <div className="mt-2 space-y-3 text-sm" data-testid="synthia">
      {her.did && e && <div className="rounded-xl bg-emerald-50 p-3 dark:bg-emerald-950/40"><p>{e.outcome}</p>{her.chose && <p className="mt-1 text-slate-600 dark:text-slate-400">Why she chose it: {her.chose.why}.</p>}{food && <p className="mt-1 text-slate-600 dark:text-slate-400">{!food.novel ? 'She has lived something just like this before, so it fed nothing new.' : `New to her${food.fulfilled ? ', and it met what was needed' : food.changed ? ', and it changed something' : ', though nothing changed'}. It fed her ${food.umami}.`}</p>}{!!her.reached?.length && <p className="mt-1 text-slate-600 dark:text-slate-400">What reached her: {her.reached.map((r) => r.summary).join(' ')}</p>}</div>}
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1"><dt>Lived so far</dt><dd className="tabular-nums" data-testid="lived">{her.count ?? 0} experiences</dd><dt>In her memory</dt><dd className="tabular-nums">{her.observations} observations</dd><dt>What she wants most</dt><dd>{her.felt?.dominantWant ?? 'not known yet'}</dd><dt>Her body</dt><dd>{her.processes} processes, {town.where === 'computer' ? 'on your computer' : 'on this device'}</dd></dl>
      <form className="flex gap-2" onSubmit={(ev) => { ev.preventDefault(); if (!text.trim()) return; void town.say(text).then(() => setText('')); }}><input className={field} value={text} maxLength={1000} onChange={(ev) => setText(ev.target.value)} aria-label={`Say something to ${she.name}`} placeholder={near ? `Say something to ${she.name}` : `She is at ${W.PLACES[she.place].name}. Go to her to talk`} disabled={!near} /><button type="submit" aria-label="Say it" className={primary} disabled={!near || !text.trim() || !!town.busy}><Send className="h-4 w-4" /></button></form>
      {said.map((w, i) => <p key={i} className={quiet}>You said on day {W.dayOf(w.turn)}: {w.text}</p>)}
      <p className={quiet}>Your words go into her memory as you typed them. She does not answer in words here, and nothing is written for her.</p>
      <div className="flex flex-wrap gap-2"><button type="button" className={button} aria-expanded={teach} onClick={() => setTeach((v) => !v)}>{teach ? 'Let her choose' : 'Choose with her'}</button><button type="button" className={button} disabled={!!town.busy} onClick={() => void town.rest()}>Save and disconnect</button></div>
      {teach && <Doing t={t} id={she.id} busy={!!town.busy} onDo={(d) => void town.together(d)} />}
      <Copies town={town} />
    </div>
  );
}
function Copies({ town }: { town: TownHold }) {
  if (town.where === 'computer') return null;
  return <details className="mt-3 text-sm"><summary className="min-h-[28px] cursor-pointer">Her copies</summary><p className={`${quiet} mt-1`}>She lives in this browser. Clearing its data would erase her, so keep a copy.</p><div className="mt-2 flex flex-wrap gap-2">{town.attached && <button type="button" className={button} disabled={!!town.busy} onClick={() => void town.copy()}><Download className="h-4 w-4" />Save a copy of her</button>}<label className={`${button} cursor-pointer`}><Upload className="h-4 w-4" />Bring her back from a copy<input type="file" accept=".json,application/json" className="sr-only" data-testid="bring" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void town.bring(f); }} /></label>{town.attached && <button type="button" className={button} disabled={!!town.busy} onClick={() => void town.unbring()}><ArrowLeft className="h-4 w-4" />Undo the last bring back</button>}</div></details>;
}

export function TownPanel({ town, cast, hasPhoto, going, onGoing }: { town: TownHold; cast: string[]; hasPhoto: boolean; going: boolean; onGoing(v: boolean): void }) {
  const [picked, setPicked] = useState(''), [open, setOpen] = useState<'' | 'people' | 'news'>(''); const now = town.now;
  if (!now) return <section className={card}><h2 className="font-display text-lg font-semibold">The town</h2><p role="status" className={quiet}>{town.busy || town.note || 'Opening the town'}</p></section>;
  const t = now.town, me = W.alive(t).find((p) => p.by === 'you'), asks = me ? W.asks(t, me.id).slice(0, 3) : [], lines = town.steps.at(-1)?.town.telling.filter(Boolean) ?? [], busy = !!town.busy;
  return (
    <>
      <section className={card} data-testid="town">
        <div className="flex items-baseline justify-between gap-3"><h2 className="font-display text-lg font-semibold">The town</h2><span className="text-sm" data-testid="when">Day {W.dayOf(t.turn)}, {W.partOf(t.turn).name}</span></div>
        <Map t={t} picked={picked} onPerson={(id) => setPicked((p) => (p === id ? '' : id))} onPlace={me && !busy ? (id) => { if (id !== me.place) void town.act({ actor: me.id, verb: 'go', target: id }); } : undefined} />
        <p className={`${quiet} mt-2`}>Tap a person to know them.{me ? ' Tap a place to go there.' : ''} Red rings need help.</p>
        {picked && <About t={t} id={picked} onClose={() => setPicked('')} />}
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={primary} disabled={busy} data-testid="next" onClick={() => void town.next()}><Play className="h-4 w-4" />Let it happen</button>
          <button type="button" className={button} disabled={busy} data-testid="day" onClick={() => void town.day()}>Live a whole day</button>
          <button type="button" className={`${button} ${going ? '!border-blue-600 !bg-blue-600 !text-white' : ''}`} aria-pressed={going} onClick={() => onGoing(!going)}>{going ? 'Going on by itself' : 'Go on by itself'}</button>
          <button type="button" className={button} disabled={busy || !now.life.chosen.length} data-testid="back" onClick={() => void town.back()}><ArrowLeft className="h-4 w-4" />Back one step</button>
        </div>
        {(town.busy || town.note) && <p role="status" className="mt-2 text-sm text-amber-700 dark:text-amber-300">{town.busy || town.note}</p>}
      </section>
      {me && <section className={card}><h2 className="font-display text-lg font-semibold">What do you do?</h2><p className={`${quiet} mb-3 mt-1`}>{me.name} {me.name === 'You' ? 'are' : 'is'} at {W.PLACES[me.place].name}. Energy {me.energy}, health {me.health}.{asks.length ? ` ${asks.map((a) => `${a.text}.`).join(' ')}` : ''}</p><Doing t={t} id={me.id} busy={busy} onDo={(d) => void town.act(d)} /></section>}
      <section className={card}><h2 className="font-display text-lg font-semibold">Synthia</h2><Synthia town={town} /></section>
      <section className={card}>
        <h2 className="font-display text-lg font-semibold">What happened</h2>{lines.length ? <ul className="mt-2 space-y-1 text-sm" data-testid="telling">{lines.map((l, i) => <li key={i}>{l}</li>)}</ul> : <p className={quiet}>Nothing yet.</p>}
        <div className="mt-3 flex flex-wrap gap-2"><button type="button" className={button} aria-expanded={open === 'news'} onClick={() => setOpen((o) => (o === 'news' ? '' : 'news'))}>Who knows what</button><button type="button" className={button} aria-expanded={open === 'people'} data-testid="people" onClick={() => setOpen((o) => (o === 'people' ? '' : 'people'))}>The people</button></div>
        {open === 'news' && <ul className="mt-3 space-y-2 text-sm">{[...t.news].reverse().slice(0, 12).map((n) => { const k = W.alive(t).filter((p) => p.knows[n.id] !== undefined); return <li key={n.id}><b>{newsLine(t, n.id)}</b><br /><span className="text-slate-600 dark:text-slate-400">Known by {k.length} of {W.alive(t).length}: {k.map((p) => p.name).join(', ')}</span></li>; })}{!t.news.length && <li className={quiet}>There is no news yet.</li>}</ul>}
        {open === 'people' && <People key={now.life.start.seed} town={town} cast={cast} hasPhoto={hasPhoto} />}
      </section>
      <p className="px-1 text-xs text-slate-500 dark:text-slate-400">This project derives from one or more projects with source code found at: https://github.com/BLayman/Artificial-Life-Simulator</p>
    </>
  );
}
