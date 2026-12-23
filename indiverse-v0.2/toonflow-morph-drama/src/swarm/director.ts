// The director. The rules are from the storyboard-director in AI-Short-Drama-Studio, which hands them to a paid AI as
// instructions; here they are code, and they read the scene instead. In its words, more or less:
//   how close a shot is follows what is done, who is there and what is felt, and talking is never always a close-up;
//   one camera move for each shot; people look at whoever they talk to, never at the camera;
//   the one who speaks may stand behind while the other turns to hear; no two shots in a row last the same;
//   every shot begins exactly as the last one ended.
import type { Beat, Drama, Mood } from './drama';

export type Move1 = 'push' | 'pull' | 'pan' | 'tilt' | 'orbit' | 'static' | 'crash';
export type Frame = 'two' | 'full' | 'knees' | 'close';
const STRONG = new Set<Mood>(['angry', 'crying', 'shock', 'warm', 'sad']);
/** What the shot is for. */
const purpose = (b: Beat, i: number, all: Beat[]) => (i === 0 || (i === 1 && all[0].figure === 'photo') ? 'hook' : i >= all.length - 2 ? 'close' : b.sting || b.camera === 'crash' ? 'reveal' : !b.text.trim() ? 'reaction' : 'tell');

/** The same story, shot properly. Words, order and what people do are left alone. */
export function direct(d: Drama): Drama {
  let last: Frame | null = null, run = 0, cam: Move1 | null = null, had = 0, close = 0, spoken = 0; const side = new Map<string, -1 | 1>();
  return { ...d, beats: d.beats.map((b, i, all) => {
    if (b.figure === 'glyph' || b.figure === 'photo') { last = null; return b; }
    const solo = b.figure !== 'two', slot = b.figure === 'partner' ? 1 : 0, mood = b.moods?.[slot] ?? 'calm', why = purpose(b, i, all), words = b.text.split(/\s+/).filter(Boolean).length; spoken++;
    // the line between two people is never crossed: whoever stood on the left stays on the left
    const who = b.as?.[slot] ?? `*${slot}`; if (!side.has(who)) side.set(who, slot ? -1 : 1);
    let frame: Frame = b.figure === 'two' ? 'two' : 'close';
    if (solo) {
      if (b.act && ['dance', 'enter', 'leave', 'vanish'].includes(b.act.type)) frame = 'full';
      else if (b.move) frame = 'knees'; // something is done with the body: show the body
      else if (why === 'reveal') frame = 'close'; else if (STRONG.has(mood) && last !== 'knees') frame = 'knees'; else if (last === 'close') frame = 'knees';
      if (frame === 'close' && close / spoken > 0.4) frame = 'knees'; if (frame === 'knees' && run >= 2 && !b.move) frame = 'close';
    }
    run = frame === last ? run + 1 : 1; if (frame === 'close') close++; last = frame;
    // one move for each shot, and it means something
    let camera: Move1 = b.camera === 'crash' ? 'crash' : why === 'reveal' ? 'crash' : mood === 'angry' ? 'push' : mood === 'crying' || mood === 'sad' ? 'pull' : b.act?.type === 'dance' ? 'orbit' : b.act?.type === 'enter' || b.act?.type === 'leave' ? 'pan' : frame === 'two' ? (words > 9 ? 'orbit' : 'push') : mood === 'cold' ? 'static' : mood === 'shock' ? 'push' : words > 8 ? 'orbit' : 'tilt';
    if (camera === cam && camera !== 'crash') camera = ({ push: 'orbit', orbit: 'push', pull: 'static', pan: 'static', tilt: 'static', static: 'push' } as Record<string, Move1>)[camera]; cam = camera;
    let seconds = b.seconds; if (Math.abs(seconds - had) < 0.12) seconds += words > 6 ? 0.45 : 0.3; had = seconds; // never two alike, and never less time than the words need
    return { ...b, seconds, camera, frame, eyes: solo ? (side.get(who) as -1 | 1) : undefined };
  }) };
}
