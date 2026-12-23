// The score under a story. Five pieces from scenarix's music folder, by Liborio Conti
// (no-copyright-music.com), trimmed; levels follow scenarix's DramaVideo: 0.3, and 0.15 under a voice.
import opening from '../assets/audio/dark-ambient.mp3';
import secret from '../assets/audio/tense-electronic.mp3';
import after from '../assets/audio/cinematic-sorrow.mp3';
import funny from '../assets/audio/upbeat-pop.mp3';
import warm from '../assets/audio/acoustic-indie.mp3';
import type { Beat } from './drama';
import { FLAVORS, type Cue, type Flavor } from './flavors';

const SCORE: Record<Cue, string> = { opening, secret, after, funny, warm };
/** Which piece plays under a beat: before the secret, while it comes out, after the slap. */
export const cueFor = (b: Beat, flavor: Flavor = 'drama'): Cue => b.cue ?? FLAVORS[flavor].cues[/^(found|caught|fact|slap)$/.test(b.id) ? 1 : /^(plea|go|twist|stare|next)$/.test(b.id) ? 2 : 0];

export class Score {
  private parts = new Map<Cue, { el: HTMLAudioElement; gain: GainNode }>(); private cue: Cue | null = null;
  constructor(private ac: AudioContext, outs: AudioNode[]) {
    this.outs = outs;
  }
  private outs: AudioNode[];
  /** A piece is fetched the first time it is needed. */
  private open(cue: Cue): void {
    const el = new Audio(SCORE[cue]), gain = this.ac.createGain(); el.loop = true; gain.gain.value = 0;
    this.ac.createMediaElementSource(el).connect(gain); this.outs.forEach((o) => gain.connect(o)); this.parts.set(cue, { el, gain });
  }
  /** Fades to the piece for this moment; null fades everything out. */
  to(cue: Cue | null, level: number): void {
    if (cue && !this.parts.has(cue)) this.open(cue);
    for (const [name, { el, gain }] of this.parts) {
      const on = name === cue; if (on && name !== this.cue) el.currentTime = 0;
      if (on && el.paused) void el.play().catch(() => undefined);
      gain.gain.setTargetAtTime(on ? level : 0, this.ac.currentTime, on ? 0.35 : 0.5);
      if (!on && !el.paused && gain.gain.value < 0.004) el.pause();
    }
    if (cue) this.cue = cue;
  }
  stop(): void { this.parts.forEach(({ el }) => el.pause()); }
}
