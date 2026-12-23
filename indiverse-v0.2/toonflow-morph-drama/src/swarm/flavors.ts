// Flavours: how a story is played. Each one changes the acting, the light, the music and AutoNovel's world.
export type Flavor = 'drama' | 'funny' | 'scary' | 'crazy' | 'romantic' | 'mystery';
export type Cue = 'opening' | 'secret' | 'after' | 'funny' | 'warm';
export interface Play {
  label: string;
  /** Colour of the light, per channel. */ light: [number, number, number];
  /** Bigger heads, bouncing talk, rippling bodies, turning colours, failing light. */ head: number; bounce: number; ripple: number; hue: number; flicker: number;
  /** Voices: pitch and speed. */ pitch: number; rate: number;
  /** Music before the secret, while it comes out, and after. */ cues: [Cue, Cue, Cue];
}
export const FLAVORS: Record<Flavor, Play> = {
  drama: { label: 'Drama', light: [1, 1, 1], head: 0, bounce: 0, ripple: 0, hue: 0, flicker: 0, pitch: 1, rate: 1, cues: ['opening', 'secret', 'after'] },
  funny: { label: 'Funny', light: [1.06, 1.05, 0.98], head: 0.26, bounce: 9, ripple: 0, hue: 0, flicker: 0, pitch: 1.35, rate: 1.1, cues: ['funny', 'funny', 'funny'] },
  scary: { label: 'Scary', light: [0.62, 0.8, 0.86], head: 0, bounce: 0, ripple: 0.8, hue: 0, flicker: 0.42, pitch: 0.62, rate: 0.84, cues: ['opening', 'opening', 'secret'] },
  crazy: { label: 'Crazy', light: [1.06, 1, 1.08], head: 0.1, bounce: 5, ripple: 6, hue: 0.9, flicker: 0, pitch: 1.6, rate: 1.22, cues: ['secret', 'funny', 'secret'] },
  romantic: { label: 'Romantic', light: [1.1, 0.98, 0.94], head: 0, bounce: 0, ripple: 0, hue: 0, flicker: 0, pitch: 1.04, rate: 0.93, cues: ['warm', 'after', 'warm'] },
  mystery: { label: 'Mystery', light: [0.84, 0.88, 1.06], head: 0, bounce: 0, ripple: 0, hue: 0, flicker: 0.12, pitch: 0.86, rate: 0.95, cues: ['opening', 'opening', 'secret'] },
};
export const FLAVOR_LIST = Object.keys(FLAVORS) as Flavor[];
