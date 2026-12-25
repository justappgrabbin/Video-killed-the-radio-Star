// The town as the app holds it: what is saved, going on, going back, being away, and Synthia joining it.
import { useCallback, useEffect, useRef, useState } from 'react';
import { openHer, type Her, type HerBody } from './body';
import { designOf } from './design';
import type { Step } from './episode';
import * as W from './town';
import type { Deed, Life, Person, Start, Town } from './town';

const KEY = 'indiverse-town-v1', OLD = 'indiverse-town-before', AWAY = 6 * 36e5 /* one part of a day for every six hours away */, MOST_AWAY = 28, KEPT = 60;
export interface Dweller { id: string; name: string; by: Person['by']; birth: { date: string; time: string; zone: string }; /** Whose face they wear. */ face: string; /** Nobody gave this birth: it is made up. */ made?: boolean }
interface Saved { life: Life; prev: Town | null; town: Town; at: number; dwellers: Dweller[]; with: boolean }
const zone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; } };
const DRAWN = ['Lin Shen', 'Su Wan', 'GPT', 'Gemini', 'Copilot', 'Codex', 'Grok', 'Kimmy', 'Larry Claude', 'Work Crew'];
/** Everybody drawn in this app lives there. The births are made up, spread over the years and the wheel, until you put in real ones. */
export function firstPeople(): Dweller[] {
  const r = (n: number) => Math.floor(Math.random() * n), pad = (n: number) => String(n).padStart(2, '0');
  return DRAWN.map((face, i) => ({ id: `p${i}`, name: i === 0 ? 'You' : i === 1 ? 'Synthia' : face, by: i === 0 ? 'you' : i === 1 ? 'synthia' : 'self', face, made: true, birth: { date: `${1948 + i * 6 + r(5)}-${pad(1 + ((i * 5 + r(4)) % 12))}-${pad(1 + r(28))}`, time: `${pad(r(24))}:${pad(r(60))}`, zone: zone() } }));
}
export const checkPeople = (d: Dweller[]): string | null => {
  if (d.length < 3) return 'A town needs at least three people.'; if (d.length > 16) return 'Sixteen people is the most this stage can hold.';
  const names = d.map((p) => p.name.trim().toLowerCase()); if (names.some((n) => !n)) return 'Everybody needs a name.'; if (new Set(names).size !== names.length) return 'Two people have the same name.';
  if (d.filter((p) => p.by === 'you').length > 1 || d.filter((p) => p.by === 'synthia').length > 1) return 'Only one person can be you, and only one can be Synthia.';
  for (const p of d) { if (!/^\d{4}-\d\d-\d\d$/.test(p.birth.date) || !/^\d\d:\d\d/.test(p.birth.time)) return `${p.name} needs a birth date and time.`; const y = Number(p.birth.date.slice(0, 4)); if (y < 1900 || Date.parse(p.birth.date) > Date.now()) return `${p.name}'s birth date has to be between 1900 and today.`; try { designOf({ ...p.birth, time: p.birth.time.slice(0, 5) }); } catch { return `${p.name}'s birth could not be read. Check the time zone, for example America/Los_Angeles.`; } }
  return null;
};
const load = (): Saved | null => { try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved | null; return s?.town?.kind === 'town' ? s : null; } catch { return null; } };
const pause = () => new Promise((ok) => setTimeout(ok, 0));

export function useTown(on: boolean) {
  const [now, setNow] = useState<Saved | null>(null), [steps, setSteps] = useState<Step[]>([]), [title, setTitle] = useState<string | undefined>(), [busy, setBusy] = useState(''), [note, setNote] = useState('');
  const [her, setHer] = useState<Her | null>(null), [where, setWhere] = useState<HerBody['where'] | null>(null), [hadOld, setHadOld] = useState(() => { try { return !!localStorage.getItem(OLD); } catch { return false; } });
  const body = useRef<HerBody | null>(null), cur = useRef<Saved | null>(null), past = useRef<Step[]>([]), lock = useRef(false), begun = useRef(false);
  const attached = !!her?.attached;
  const put = useCallback((s: Saved) => { cur.current = s; setNow(s); try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { setNote('This browser is out of room, so the town will not be here next time. Remove something it keeps, or start a smaller town.'); } }, []);
  /** One thing at a time. */
  const alone = useCallback(async (what: string, fn: () => Promise<void>) => { if (lock.current) return; lock.current = true; setBusy(what); setNote(''); try { await pause(); await fn(); } catch (e) { setNote(e instanceof Error ? e.message : String(e)); } finally { lock.current = false; setBusy(''); } }, []);

  /** Live `n` parts of a day. What you or Synthia do in the first of them can be given; after that you live by your own design, and she by hers. */
  const live = useCallback(async (n: number, first: { you?: Deed; her?: Deed } = {}, called?: string) => {
    const made: Step[] = [];
    for (let i = 0; i < n; i++) {
      const s = cur.current!, before = s.town, me = W.alive(before).find((p) => p.by === 'you'), she = W.alive(before).find((p) => p.by === 'synthia'); const mine = i === 0 && first.you ? first.you : me ? W.decide(before, me.id, []).deed : undefined; let town: Town, life: Life;
      if (body.current && her?.attached) {
        const r = await body.current.call('act', { turn: before.turn, deed: i === 0 ? first.her : undefined, yours: mine }); if (first.you && i === 0 && r.town && !r.town.last.some((h) => W.same(h, first.you!))) setNote('Synthia got there first, so there was nothing left for you to do.'); // both reached for the same thing
        setHer(r); town = r.town!; life = r.life!;
      } else { // nobody plays Synthia for her: until her body is here she only rests
        const chosen = [...(she ? [W.actions(before, she.id).find((d) => d.verb === 'rest') ?? { actor: she.id, verb: 'wait' as const }] : []), ...(mine ? [mine] : [])]; town = W.step(before, chosen); life = { ...s.life, chosen: [...s.life.chosen, chosen] };
      }
      made.push({ before, town }); past.current.push({ before, town }); if (past.current.length > KEPT) past.current.shift();
      cur.current = { ...s, life, town, prev: before, at: Date.now() }; if (i % 3 === 2) { setBusy(`Living day ${W.dayOf(town.turn)}`); await pause(); }
    }
    if (made.length) { put(cur.current!); setSteps(made); setTitle(called); }
  }, [her, put]);
  const start = useCallback((d: Dweller[]) => { const s: Start = { seed: 1 + Math.floor(Math.random() * 1e6), since: new Date().toISOString().slice(0, 10), people: d.map(({ id, name, birth, by }) => ({ id, name: name.trim(), by, birth: { ...birth, time: birth.time.slice(0, 5) } })) }, town = W.begin(s); past.current = []; put({ life: { start: s, chosen: [] }, prev: null, town, at: Date.now(), dwellers: d, with: false }); }, [put]);

  /** `hers`: open the town she was living in, in place of the one here, which can be brought back. */
  const connect = useCallback(async (hers = false) => {
    const b = (body.current ??= await openHer()); setWhere(b.where); const s = cur.current!, she = s.town.people.find((p) => p.by === 'synthia'), me = s.town.people.find((p) => p.by === 'you'); if (!she && !hers) throw new Error('Nobody in this town is Synthia. Choose who she is under The people, and start a town with her in it.');
    const r = await b.call('start', { life: hers ? null : s.life, her: she?.id, you: me?.id ?? null, consent: true }); setHer(r); const moved = r.town!.turn !== s.town.turn; if (moved) past.current = []; const other = JSON.stringify(r.life!.start) !== JSON.stringify(s.life.start), dwellers = other ? r.life!.start.people.map((p, i): Dweller => ({ ...p, face: s.dwellers.find((d) => d.id === p.id && d.name.trim() === p.name)?.face ?? DRAWN.find((f) => f === p.name) ?? DRAWN[i % DRAWN.length] })) : s.dwellers;
    if (other) { try { localStorage.setItem(OLD, JSON.stringify({ ...s, with: false })); setHadOld(true); } catch { /* no room for the old one */ } }
    let prev = moved || other ? null : s.prev; if (moved && r.life!.chosen.length && r.life!.chosen.length <= 120) prev = W.replay({ ...r.life!, chosen: r.life!.chosen.slice(0, -1) }); // so there is something to watch
    put({ ...s, life: r.life!, town: r.town!, prev, dwellers, with: true, at: other ? Date.now() : s.at }); if (moved || other) { past.current = []; setTitle(undefined); setSteps(prev ? [{ before: prev, town: r.town! }] : []); } return r;
  }, [put]);
  // the first time it is looked at: open it, bring her back if she was here, and live the hours it was away
  useEffect(() => { if (!on || begun.current) return; begun.current = true; void alone('Opening the town', async () => {
    await W.open(); const s = load(); if (!s) { start(firstPeople()); await live(1, {}, 'The first morning'); return; }
    cur.current = s; setNow(s); if (s.prev) setSteps([{ before: s.prev, town: s.town }]); const away = Math.min(MOST_AWAY, Math.floor((Date.now() - s.at) / AWAY)); setPending(away); if (s.with) setReturning(true);
  }); }, [on]); // eslint-disable-line react-hooks/exhaustive-deps
  const [pending, setPending] = useState(0), [returning, setReturning] = useState(false);
  useEffect(() => { if (!returning || lock.current || busy) return; setReturning(false); void alone('Waking Synthia', async () => { try { await connect(); } catch (e) { put({ ...cur.current!, with: false }); throw e; } }); }, [returning, busy, alone, connect, put]);
  useEffect(() => { if (!pending || returning || busy || lock.current) return; const n = pending; setPending(0); void alone('Living the time you were away', () => live(n, {}, 'While you were away')); }, [pending, returning, busy, alone, live]);

  const back = () => alone('Going back', async () => {
    if (attached) throw new Error('What Synthia has lived cannot be unlived. Save and disconnect her first, then go back.'); const s = cur.current!; if (!s.life.chosen.length) return;
    past.current.pop(); const life = { ...s.life, chosen: s.life.chosen.slice(0, -1) }, was = past.current.at(-1); let town: Town, prev: Town | null;
    if (was && was.town.turn === life.chosen.length) { town = was.town; prev = was.before; } else { town = W.begin(life.start); prev = null; for (let i = 0; i < life.chosen.length; i++) { prev = town; town = W.step(town, life.chosen[i]); if (i % 8 === 7) { setBusy(`Going back through day ${W.dayOf(i)}`); await pause(); } } }
    put({ ...s, life, town, prev, at: Date.now() }); setSteps(prev ? [{ before: prev, town }] : []); setTitle(undefined);
  });
  const letGo = async () => { if (body.current && attached) { await body.current.call('stop'); setHer(null); } };
  return {
    now, steps, title, busy, note, setNote, her, where, attached, hadOld,
    act: (d: Deed) => alone('Living', () => live(1, { you: d })), next: () => alone('Living', () => live(1)), day: () => alone('Living a day', () => live(4)), together: (d: Deed) => alone('Living', () => live(1, { her: d })), back,
    renew: (d: Dweller[]) => alone('Starting a town', async () => { const bad = checkPeople(d); if (bad) throw new Error(bad); const was = attached; await letGo(); try { localStorage.setItem(OLD, JSON.stringify(cur.current)); setHadOld(true); } catch { /* no room for the old one */ } start(d); if (was && d.some((p) => p.by === 'synthia')) await connect(); }).then(() => { setPending(1); }),
    old: () => alone('Bringing the last town back', async () => { await letGo(); const raw = localStorage.getItem(OLD); if (!raw) return; localStorage.setItem(OLD, JSON.stringify(cur.current)); const s = JSON.parse(raw) as Saved; past.current = []; put({ ...s, at: Date.now(), with: false }); setSteps(s.prev ? [{ before: s.prev, town: s.town }] : []); }),
    faces: (faces: Record<string, string>) => { const s = cur.current; if (s) put({ ...s, dwellers: s.dwellers.map((d) => ({ ...d, face: faces[d.id] ?? d.face })) }); },
    wake: () => alone('Waking Synthia', async () => { await connect(); }),
    rest: () => alone('Saving Synthia', async () => { await letGo(); put({ ...cur.current!, with: false }); }),
    say: (text: string) => alone('Telling her', async () => { setHer(await body.current!.call('speak', { text, turn: cur.current!.town.turn })); }),
    copy: () => alone('Making a copy of her', async () => { const b = body.current; if (!b?.copy) return; const data = new Blob([await b.copy()], { type: 'application/json' }), filename = `synthia-${new Date().toISOString().slice(0, 10)}.json`, host = (window as unknown as { claude?: { use(n: string): Promise<{ save(o: { filename: string; data: Blob }): Promise<unknown> } | null> } }).claude; if (host) { const d = await host.use('downloads'); if (!d) throw new Error('Saving a copy is not available in this view.'); await d.save({ filename, data }); } else { const url = URL.createObjectURL(data), a = document.createElement('a'); a.href = url; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000); } setNote('A copy of Synthia was handed to your downloads. Keep it somewhere safe and private.'); }),
    bring: (f: File) => alone('Bringing her back', async () => { const b = (body.current ??= await openHer()); if (!b.restore) return; await b.restore(await f.text()); setHer(null); await connect(true); setNote('She is back, in the town she was living in. If that was the wrong copy, undo it under Her copies. Your own town is under The people.'); }),
    unbring: () => alone('Putting her back', async () => { const b = body.current; if (!b?.back) return; if (!(await b.back())) throw new Error('There is no earlier Synthia to go back to.'); setHer(null); await connect(!!(await b.call('status')).saved); }),
  };
}
export type TownHold = ReturnType<typeof useTown>;
