// The v64 library (vendor_v64/lifecycle.js) applied to ReWARD builds.
// Same cycle and same rules as v64's lifecycle(): signature → reuse what is known → otherwise construct →
// test against its own check → extract (re-check with nothing of the builder attached) → learn ONLY what passed.
// Same store: v64's "synthia-library" object. v64 keeps circuits in LIB.entries; builds go beside them in
// LIB.boards so nothing of v64's is touched.
// v64: learned arrangements become units of bigger constructions. Here: a learned board is the starting
// formation for a new build that is near it (same measurement), so later builds grow from earlier ones.
import { measure, progress } from './env.mjs';
import { build } from './ppo.mjs';

export const signature = (task, target) => `${task}:${target}`;

export function buildWithLibrary(LIB, policy, job, { domain = null, text = '', enough = 1, tries = 4 } = {}) {
  LIB.boards ??= {};
  const report = { steps: [] }, step = (name, d) => report.steps.push({ step: name, ...d });
  const sig = signature(job.task, job.target), known = LIB.boards[sig];
  // REUSE: the known board is tested against the executable check, not trusted
  if (known) { const ok = measure(Int8Array.from(known.board), job.task) === job.target;
    step('reuse', { sig, learnedFrom: known.name, passes: ok });
    if (ok) { known.uses++; return { board: known.board, from: 'reused', report, ok: true }; } }
  // CONSTRUCT: grown from the nearest learned board of the same measurement, else from a fresh random board
  const near = Object.values(LIB.boards).filter(b => b.task === job.task).sort((a, b) => Math.abs(a.target - job.target) - Math.abs(b.target - job.target))[0];
  let best = null;
  for (let t = 0; t < tries; t++) {
    const r = build(policy, job, { seed: 101 + t, start: t === 0 && near ? near.board : undefined });
    step('construct', { try: t + 1, grewFrom: t === 0 && near ? near.name : 'random start', achieved: r.achieved, target: job.target, progress: +r.progress.toFixed(3) });
    if (!best || Math.abs(r.achieved - job.target) < Math.abs(best.achieved - job.target)) best = { ...r, grewFrom: t === 0 && near ? signature(near.task, near.target) : null };
    if (r.achieved === job.target) break;
  }
  // TEST + EXTRACT: the board alone is measured again (no policy, no builder position)
  const alone = measure(Int8Array.from(best.board), job.task), ok = Math.abs(alone - job.target) <= (1 - enough) * Math.max(1, job.target);
  step('test', { achieved: alone, target: job.target, passes: ok });
  // LEARN: only what passed is kept
  if (ok) LIB.boards[sig] = { name: text || sig, task: job.task, target: job.target, domain, board: best.board, builtFrom: best.grewFrom, uses: 0 };
  step('learn', { kept: Object.keys(LIB.boards).length });
  return { board: best.board, from: 'constructed', report, ok, progress: progress(Int8Array.from(best.start), Int8Array.from(best.board), job.task, job.target) };
}
