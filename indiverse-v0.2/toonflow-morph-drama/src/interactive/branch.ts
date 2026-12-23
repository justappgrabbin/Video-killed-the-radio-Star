// The original engines remain the authors of the new future. Completed shots are not rewritten.
import { buildNovel, type Names } from '../swarm/novel';
import { feel } from '../swarm/feelings';
import { act, type Mind, type HDType } from '../swarm/mind';
import { direct } from '../swarm/director';
import type { Drama, Beat } from '../swarm/drama';
import type { SwarmMemory } from '../swarm/memory';
export function branchDrama(current: Drama, at: number, input: string, seed: number, names: Names, memory: SwarmMemory, mind: Mind, types: Record<string, HDType | undefined>, revision: number, event?: Beat): Drama {
  if (!Number.isInteger(at) || at < 0 || at >= current.beats.length || !input.trim() || input.length > 1000) throw new Error('Choose a current shot and enter a direction of up to 1000 characters.');
  const prefix = current.beats.slice(0, at + 1);
  const next = buildNovel({ seed, flavor: current.flavor ?? 'drama', names, request: input, taste: memory });
  // AutoNovel adds a photo and title for every new episode. This is a continuation, not a new opening.
  const future = next.beats.filter(b => b.id !== 'photo' && b.id !== 'title').map(b => ({ ...b, id: 'branch-' + revision + '-' + b.id }));
  if (!future.length) throw new Error('AutoNovel did not produce a continuation.');
  // Reconstruct physiological state from the retained history; retain its original rendered shots.
  const candidate = direct(act(feel({ ...current, result: next.result, hook: next.hook, beats: [...prefix, ...(event ? [event] : []), ...future] }), mind, types));
  return { ...candidate, beats: [...prefix, ...candidate.beats.slice(prefix.length).map(b => event && b.id === event.id ? {...b, frame:event.frame, figure:event.figure, shot:event.shot, move:event.move, text:event.text, speaker:event.speaker} : b)] };
}
