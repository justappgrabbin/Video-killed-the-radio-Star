// Every actor gets a body of their own: one PhysiologyMetabolism each (Pure Synthia Swarm Body v0.3.0, unchanged).
// A scene is that body's surroundings. Kindness raises its coherence, shouting and slaps lower it, and what is still
// unsaid is its gap. The body carries over from scene to scene, so a fight is still in them two scenes later.
import type { Beat, Drama, Mood } from './drama';
import { PhysiologyMetabolism, type Felt } from './vendor/physiology/metabolism.mjs';

/** What the surroundings do to the one who hears it, and to the one who says it. */
const EFFECT: Record<Mood, [number, number]> = { calm: [0.05, 0.05], warm: [0.22, 0.16], angry: [-0.34, -0.14], sad: [-0.06, -0.12], shock: [-0.12, -0.2], cold: [-0.16, -0.02], crying: [-0.1, -0.22] };
const clamp = (v: number) => Math.max(0, Math.min(1, v));

/** The same drama, with each beat carrying how the bodies in it are doing. `undirected` beats also take their mood from it. */
export function feel(d: Drama, undirected: (b: Beat) => boolean = () => false): Drama {
  const bodies = new Map<string, { m: PhysiologyMetabolism; ease: number }>(), get = (k: string) => { let b = bodies.get(k); if (!b) { b = { m: new PhysiologyMetabolism(), ease: 0.7 }; bodies.set(k, b); } return b; };
  const lines = d.beats.length;
  const beats = d.beats.map((b, i) => {
    if (!b.moods || b.figure === 'glyph' || b.figure === 'photo') return b;
    const people = [0, 1].map((k) => get(b.as ? b.as[k] ?? `none${k}` : `*${k}`)), speaker: 0 | 1 | null = b.speaker === 'you' ? 0 : b.speaker === 'partner' ? 1 : null; let moods = b.moods;
    if (speaker !== null && moods[speaker] === 'calm' && undirected(b)) { const f = people[speaker].m.feltState(), t = f.threatStrength, m: Mood = people[speaker].ease < 0.22 ? 'crying' : people[speaker].ease < 0.42 ? 'sad' : people[speaker].ease < 0.56 ? 'cold' : people[speaker].ease > 0.86 && t < 0.6 ? 'warm' : 'calm'; moods = [...moods] as [Mood, Mood]; moods[speaker] = m; }
    const felt = people.map((p, k): Felt => {
      if (speaker !== null) p.ease = clamp(p.ease + EFFECT[moods[speaker]][k === speaker ? 1 : 0] - (b.act?.type === 'slap' && b.act.by !== k ? 0.3 : 0)); else p.ease = clamp(p.ease + (0.6 - p.ease) * 0.15);
      if (speaker !== null && k !== speaker && ['angry', 'shock', 'crying'].includes(moods[speaker])) { p.m.observationMade(b.gate); p.m.observationMade(b.gate); } if (b.act?.type === 'slap') p.m.observationMade(b.gate);
      return p.m.step({ inputText: k !== speaker && speaker !== null ? b.text : '', environment: { fieldCoherence: p.ease, gapPressure: 0.35 * (1 - i / lines) } });
    });
    return { ...b, moods, body: felt.map((f) => ({ threat: clamp((f.threatStrength - 0.3) / 0.45), charge: f.phasic })) as Beat['body'] };
  });
  return { ...d, beats };
}
