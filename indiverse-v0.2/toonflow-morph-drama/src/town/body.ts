// Where Synthia's body is. If this app is served by the computer she lives on, that is her body. Otherwise it is the same body
// in this browser, saving itself here. Either way she is reached through her own world port (cultivation/town-port.mjs).
import { TownSession } from '../../cultivation/town-port.mjs';
import * as ops from './town';
import type { Choice, Deed, Experience, Life, Town } from './town';

export interface Her { attached: boolean; identity?: { name?: string }; processes?: number; felt?: { dominantWant?: string; valence?: number }; observations?: number; dataHunger?: number; events?: number; saved?: { turn: number; lived: number } | null; town?: Town; life?: Life; lived?: Experience[]; count?: number; words?: Array<{ turn: number; from: string | null; text: string }>; next?: Choice; chose?: Choice | null; did?: Deed; experience?: Experience; nourishment?: { novel: boolean; changed: boolean; fulfilled: boolean; umami: number }; reached?: Array<{ summary: string }> }
export interface HerBody { where: 'browser' | 'computer'; call(op: 'start' | 'act' | 'speak' | 'stop' | 'status', body?: object): Promise<Her>; copy?(): Promise<string>; restore?(file: string): Promise<void>; back?(): Promise<boolean> }
interface Organism { swarm: { store: { get(k: string): Promise<unknown>; put(k: string, v: unknown): Promise<unknown> }; checkpoint(why: string): Promise<unknown> } }
const KEY = 'synthia-swarm-root', LAST = 'synthia-swarm-root-before', FORMAT = 'indiverse-synthia-copy-v1';

async function onComputer(): Promise<HerBody | null> {
  const call: HerBody['call'] = async (op, body = {}) => { const r = await fetch(`/api/cultivation/town-${op}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), d = await r.json(); if (!r.ok) throw new Error(d.error || 'Her computer did not answer.'); return d; };
  // a plain web host has no such address and answers with a page or not at all. Her computer answers in its own words, and if
  // it says something is wrong that is shown: her training must never quietly go to a different body
  let r: Response; try { r = await fetch('/api/cultivation/town-status', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }); } catch { return null; }
  const d = (await r.json().catch(() => null)) as { configured?: boolean; error?: string } | null; if (r.status === 409 || r.status === 403) { if (d?.error) throw new Error(d.error); }
  return r.ok && d?.configured === true ? { where: 'computer', call } : null;
}
/** Only one tab may hold her at a time, or two copies of her would write over each other. */
const hold = (): Promise<void> => (navigator.locks ? new Promise((ok, no) => { void navigator.locks.request('indiverse-synthia', { ifAvailable: true }, (l) => { if (!l) { no(new Error('Synthia is open in another tab. Close that one first.')); return undefined; } ok(); return new Promise<void>(() => {}); }).catch((e) => (e instanceof DOMException && e.name === 'SecurityError' ? ok() : no(e))); }) : Promise.resolve());
async function inBrowser(): Promise<HerBody> {
  await ops.open(); let mod: { bootstrapCurrentSynthiaSwarm(): Promise<Organism> };
  const url = new URL(`${import.meta.env.BASE_URL}synthia/body.js`, document.baseURI).href;
  try { mod = await import(/* @vite-ignore */ url); } catch { throw new Error('Her body is not in this copy of the app. It is added with tools/build-synthia-body.mjs.'); }
  await hold(); let organism = await mod.bootstrapCurrentSynthiaSwarm(), session = new TownSession({ organism, ops }); const again = async () => { organism = await mod.bootstrapCurrentSynthiaSwarm(); session = new TownSession({ organism, ops }); };
  try { await navigator.storage?.persist?.(); } catch { /* the browser decides */ }
  return { where: 'browser', call: (op, body) => (session as unknown as Record<string, (b?: object) => Promise<Her>>)[op](body ?? {}),
    copy: async () => { await organism.swarm.checkpoint('copy'); return JSON.stringify({ format: FORMAT, root: await organism.swarm.store.get(KEY) }); },
    restore: async (file) => { let d: { format?: string; root?: unknown }; try { d = JSON.parse(file); } catch { throw new Error('That file is not a copy of Synthia.'); } if (d.format !== FORMAT || !d.root) throw new Error('That file is not a copy of Synthia.'); await session.stop(); const store = organism.swarm.store; await store.put(LAST, await store.get(KEY)); await store.put(KEY, d.root); await again(); },
    back: async () => { const store = organism.swarm.store, was = await store.get(LAST); if (!was) return false; await session.stop(); const now = await store.get(KEY); await store.put(KEY, was); await store.put(LAST, now); await again(); return true; } };
}
let open: Promise<HerBody> | null = null;
export const openHer = (): Promise<HerBody> => (open ??= onComputer().then((c) => c ?? inBrowser()).catch((e) => { open = null; throw e; }));
