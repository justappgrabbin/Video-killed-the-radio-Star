// What the swarm has been fed, and what it made of it.
//
// Sources are the only thing stored. Everything learned is rebuilt from them, so any one source can be
// taken back out without disturbing the rest. DISEMINER relates words by the company they keep, and
// AUTOLING holds sentence frames found by comparing sentences that differ in one place.
import * as klein from './vendor/klein/klein-tools.mjs';
import { gateOf } from './yijing';

export interface Source {
  id: string;
  kind: 'text' | 'picture';
  name: string;
  at: string;
  text?: string;
  /** Picture: the gate its colours sit closest to, and the colours of its sky and ground. */
  gate?: number;
  palette?: { sky: Tone; ground: Tone };
}
export interface Tone { mean: [number, number, number]; spread: [number, number, number] }
export interface Remembered { text: string; gate: number; source: string; weight: number }
interface Stored { sources: Source[]; weights: Record<string, number>; told: number; taste?: Record<string, number> }

interface Diseminer { ingest(text: string, o?: { source?: string }): unknown; neighbors(term: string, o?: { limit?: number }): ReadonlyArray<{ term: string; similarity: number }> }
interface AutoLing { rules: Map<string, unknown>; learn(rule: { id: string; relation: string; pattern: string[]; template: string; provenance?: string }): unknown }
const DiseminerMemory = klein.DiseminerMemory as unknown as new (o: { windowSize: number }) => Diseminer;
const AutoLingMemory = klein.AutoLingMemory as unknown as new () => AutoLing;

const KEY = 'toonflow_swarm_memory_v1';
const STOP = new Set(('a an and are as at be been but by can could did do does for from had has have he her him his how i if in into is it its just like me my no not of on or our out she so some than that the their them then there these they this to too up us very was we were what when where which who will with would you your about all also any because more most much one only other over own same such through under until while').split(' '));
const words = (s: string) => (s.toLowerCase().match(/[a-z][a-z'-]+/g) ?? []).map((w) => w.replace(/'s$|'$/, ''));
/** Light stemming so "listening" meets "listener". */
const root = (w: string) => (w.length > 5 ? w.replace(/(ations?|ingly|ings?|edly|ers?|ness|ments?|ities|ity|ies|ied|ed|es|s|ly|al|e)$/, '') : w.replace(/s$/, ''));
const content = (s: string) => words(s).filter((w) => w.length > 2 && !STOP.has(w));
export const sentencesOf = (t: string) => t.replace(/\s+/g, ' ').match(/[^.!?\n]+[.!?]*/g)?.map((s) => s.trim()).filter((s) => words(s).length >= 3) ?? [];

export class SwarmMemory {
  sources: Source[] = [];
  told = 0;
  private weights: Record<string, number> = {};
  private taste: Record<string, number> = {};
  private lexicon: Array<Map<string, number>> = [];
  private spread = new Map<string, number>();
  private sayings: Remembered[] = [];
  private diseminer = new DiseminerMemory({ windowSize: 3 });
  private autoling = new AutoLingMemory();
  private born = new Set<string>();

  constructor() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Stored | null;
      if (s) { this.sources = s.sources ?? []; this.weights = s.weights ?? {}; this.told = s.told ?? 0; this.taste = s.taste ?? {}; }
    } catch { /* starts empty */ }
    this.rebuild();
  }

  /** Learn everything again from the sources that are left. */
  private rebuild(): void {
    this.diseminer = new DiseminerMemory({ windowSize: 3 });
    this.autoling = new AutoLingMemory();
    this.sayings = [];
    this.lexicon = [new Map()];
    this.born = new Set();
    for (let g = 1; g <= 64; g++) {
      const v = gateOf(g), m = new Map<string, number>();
      const add = (s: string, k: number) => content(s).forEach((w) => { m.set(root(w), Math.max(m.get(root(w)) ?? 0, k)); this.born.add(root(w)); });
      add(v.judgement, 1); add(v.title, 1.6); add(v.keyword, 1.8); add(v.name, 2.6);
      this.lexicon.push(m);
      this.diseminer.ingest(`${v.name} ${v.title} ${v.keyword} ${v.judgement}`, { source: `gate-${g}` });
    }
    this.recount();
    for (const s of this.sources) if (s.kind === 'text' && s.text) this.learn(s);
  }
  private recount(): void {
    this.spread = new Map();
    for (let g = 1; g <= 64; g++) for (const w of this.lexicon[g].keys()) this.spread.set(w, (this.spread.get(w) ?? 0) + 1);
  }

  /** How strongly a passage sounds like each gate. Words that belong to few gates count for more. */
  resonance(text: string): Array<{ gate: number; score: number }> {
    const ws = [...new Set(content(text).map(root))];
    const out = [];
    for (let g = 1; g <= 64; g++) {
      let score = 0;
      for (const w of ws) { const k = this.lexicon[g].get(w); if (k) score += k * Math.log(1 + 64 / (this.spread.get(w) ?? 1)); }
      out.push({ gate: g, score });
    }
    return out.sort((a, b) => b.score - a.score || a.gate - b.gate);
  }

  private learn(src: Source): void {
    const list = sentencesOf(src.text ?? '');
    list.forEach((s) => this.diseminer.ingest(s, { source: src.id }));
    let last = this.resonance(src.text ?? '')[0].gate;
    for (const s of list) {
      const best = this.resonance(s)[0];
      // a sentence with no known words belongs where the passage already is
      const gate = best.score > 0 ? best.gate : last;
      last = gate;
      this.sayings.push({ text: s, gate, source: src.id, weight: this.weights[s] ?? 1 });
      // growth: words met in this gate's company become part of its vocabulary
      for (const w of new Set(content(s).map(root))) {
        const m = this.lexicon[gate];
        m.set(w, Math.min(2.4, (m.get(w) ?? 0) + 0.45));
      }
    }
    this.recount();
    this.frames(list, src.id);
  }

  /** Two sentences alike except in one place give a frame with an open slot. */
  private frames(list: string[], source: string): void {
    const byLen = new Map<number, string[][]>();
    for (const s of list.slice(0, 600)) { const w = s.toLowerCase().match(/[a-z0-9_'-]+/g) ?? []; if (w.length < 4 || w.length > 12) continue; const a = byLen.get(w.length) ?? []; a.push(w); byLen.set(w.length, a); }
    for (const group of byLen.values()) for (let i = 0; i < group.length; i++) for (let j = i + 1; j < group.length; j++) {
      const at = group[i].reduce<number[]>((d, w, k) => (w === group[j][k] ? d : [...d, k]), []);
      if (at.length !== 1) continue;
      const pattern = group[i].map((w, k) => (k === at[0] ? '$x' : w));
      this.autoling.learn({ id: pattern.join('_'), relation: 'FRAME', pattern, template: pattern.join(' '), provenance: source });
    }
  }

  private save(): void {
    try { localStorage.setItem(KEY, JSON.stringify({ sources: this.sources, weights: this.weights, told: this.told, taste: this.taste })); } catch { /* full or blocked: keeps working this visit */ }
  }
  feed(src: Omit<Source, 'id' | 'at'>): Source {
    const s: Source = { ...src, id: `src-${Date.now().toString(36)}-${this.sources.length}`, at: new Date().toISOString() };
    this.sources = [...this.sources, s];
    if (s.kind === 'text') this.learn(s);
    this.save();
    return s;
  }
  forget(id: string): void { this.sources = this.sources.filter((s) => s.id !== id); this.rebuild(); this.save(); }

  /** The strongest thing it remembers at a gate, short enough to be said aloud. */
  recall(gate: number, not: Set<string> = new Set()): Remembered | null {
    return this.sayings.filter((s) => s.gate === gate && !not.has(s.text) && words(s.text).length <= 22 && s.weight > 0.35)
      .sort((a, b) => b.weight - a.weight || words(b.text).length - words(a.text).length)[0] ?? null;
  }
  /** What the viewer thought of a telling moves the lines that were used in it. */
  reflect(texts: string[], good: boolean): void {
    for (const t of texts) this.weights[t] = Math.max(0.1, Math.min(4, (this.weights[t] ?? 1) * (good ? 1.4 : 0.55)));
    this.sayings.forEach((s) => { s.weight = this.weights[s.text] ?? 1; });
    this.told++;
    this.save();
  }

  /** How likely something is to happen again in a flavour, from what was liked there. */
  weight(flavor: string, event: string): number { return this.taste[`${flavor}/${event}`] ?? 1; }
  prefer(flavor: string, events: string[], k: number): void {
    for (const e of new Set(events)) this.taste[`${flavor}/${e}`] = Math.max(0.15, Math.min(6, this.weight(flavor, e) * k)); this.save();
  }
  /** Short things it was told, which AutoNovel can make happen again. */
  tales(): string[] { return this.sources.filter((s) => s.kind === 'text' && (s.text ?? '').length < 700).map((s) => s.text as string); }

  paletteFor(gate: number): Source['palette'] | undefined { return [...this.sources].reverse().find((s) => s.kind === 'picture' && s.gate === gate)?.palette; }
  /** Words this gate has picked up since birth, for the letter swarm. */
  grownWords(gate: number, limit = 12): string[] {
    const own = this.sayings.filter((s) => s.gate === gate).flatMap((s) => content(s.text));
    return [...new Set(own)].filter((w) => !this.born.has(root(w))).slice(0, limit);
  }
  related(word: string): string[] { return this.diseminer.neighbors(word, { limit: 12 }).filter((n) => n.similarity > 0.2 && !STOP.has(n.term)).slice(0, 4).map((n) => n.term); }
  get stats() {
    const learned = new Set(this.sources.flatMap((s) => (s.text ? content(s.text).map(root) : [])).filter((w) => !this.born.has(w)));
    const gates = new Map<number, number>();
    this.sayings.forEach((s) => gates.set(s.gate, (gates.get(s.gate) ?? 0) + 1));
    this.sources.forEach((s) => s.gate && gates.set(s.gate, (gates.get(s.gate) ?? 0) + 1));
    return { words: learned.size, sentences: this.sayings.length, frames: this.autoling.rules.size, pictures: this.sources.filter((s) => s.kind === 'picture').length, gates };
  }
}
