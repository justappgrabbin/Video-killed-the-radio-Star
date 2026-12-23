// Where a line gets its voice. Three places, best first: a recording that already exists, a CosyVoice server
// if this app has one, and the voices that run on this device. Each line is made once and kept.
import { clipFrom, clipFromFile, type Clip } from './clip';
import { RATE, VOICES, type VoiceName } from './kitten';
import type { Ask, Reply } from './worker';

export { VOICES, type VoiceName, type Clip };
export interface Say { text: string; voice: VoiceName; speed: number; pitch: number; /** How it is said, for CosyVoice. */ mood?: string; /** A recording made earlier. */ file?: string; /** Someone's own voice: a sample to follow. */ sample?: string }
export type State = 'closed' | 'opening' | 'open' | 'failed';

export class Voices {
  state: State = 'closed'; progress = 0; server = false;
  private worker: Worker | null = null; private asked = new Map<number, (a: Float32Array | null) => void>(); private n = 0; private made = new Map<string, Promise<Clip | null>>(); private opening: Promise<boolean> | null = null;
  constructor(private changed: () => void) {}
  /** Is a CosyVoice server connected to this app? */
  async look(): Promise<void> { try { const r = await fetch('/api/voice/status'); this.server = r.ok && ((await r.json()) as { ready?: boolean }).ready === true; } catch { this.server = false; } this.changed(); }
  open(): Promise<boolean> {
    return (this.opening ??= new Promise<boolean>((ok) => {
      this.state = 'opening'; this.progress = 0; this.changed();
      const end = (good: boolean) => { this.state = good ? 'open' : 'failed'; if (!good) { this.opening = null; this.worker?.terminate(); this.worker = null; this.asked.forEach((f) => f(null)); this.asked.clear(); } this.changed(); ok(good); };
      try {
        const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }); this.worker = w; w.onerror = () => end(false);
        w.onmessage = ({ data: m }: MessageEvent<Reply>) => { if (m.kind === 'got') { const p = m.bytes / m.of; if (p - this.progress > 0.01 || p === 1) { this.progress = p; this.changed(); } } else if (m.kind === 'said') { this.asked.get(m.id)?.(m.audio); this.asked.delete(m.id); } else end(m.kind === 'open'); };
        w.postMessage({ kind: 'open', base: new URL(`${import.meta.env.BASE_URL}voice/`, document.baseURI).href } satisfies Ask);
      } catch { end(false); }
    }));
  }
  /** The line as sound, or nothing if no voice could say it. */
  say(s: Say): Promise<Clip | null> {
    const key = JSON.stringify([s.file ?? '', s.text, s.voice, s.speed, s.pitch, this.server ? s.mood : '', this.server ? s.sample?.slice(-400) : 0]), had = this.made.get(key); if (had) return had;
    const p = this.make(s).catch(() => null); this.made.set(key, p); void p.then((c) => { if (!c) this.made.delete(key); }); return p;
  }
  private async make(s: Say): Promise<Clip | null> {
    if (s.file) return clipFromFile(await (await fetch(s.file)).arrayBuffer(), s.pitch);
    if (this.server) { const r = await fetch('/api/voice/speak', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: s.text, voice: s.voice, mood: s.mood, speed: s.speed, sample: s.sample }) }); if (r.ok) return clipFromFile(await r.arrayBuffer(), s.pitch); }
    if (this.state === 'closed' || this.state === 'failed' || !(await this.open())) return null;
    const a = await new Promise<Float32Array | null>((ok) => { const id = ++this.n; this.asked.set(id, ok); this.worker?.postMessage({ kind: 'say', id, text: s.text, voice: s.voice, speed: s.speed } satisfies Ask); }); return a && a.length > 200 ? clipFrom(a, Math.round(RATE * s.pitch)) : null;
  }
  close(): void { this.worker?.terminate(); this.worker = null; }
}
