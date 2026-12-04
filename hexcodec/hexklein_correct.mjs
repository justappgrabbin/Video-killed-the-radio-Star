// hexklein_correct.mjs — loop 2 (the swarm watching its own output) done Klein's way, from his AUTOLING
// paper (sections 2.9.5 Coining and Testing a Transformation, 2.11 Recycle):
//   COIN       : where the output was wrong, line it up with the correction and coin the most SPECIFIC rule
//                (the whole situation as it was)
//   TEST       : the rule stays only if replaying the video does not get worse (also morph.js: keep only what
//                raises the host's check)
//   GENERALIZE : in stages, try the rule with less of the situation (drop a group of features); keep the least
//                restrictive form that still tests well
//   RECYCLE    : if corrections keep undoing each other (a deadlock), discard the learned rules, keep the known
//                good examples, and feed them back through from scratch — the last resort, as in Klein
import * as L from "./hexmotion_lines.mjs";
import { psnr } from "./hexcodec.mjs";

const score = (mem, v) => { const r = L.rollout(mem, v[0], v.length - 1); return r.frames.reduce((s, p, i) => s + psnr(v[i + 1], p), 0) / r.frames.length; };
const GROUPS = [k => k.startsWith("nlast"), k => k.startsWith("edge"), k => k.startsWith("hex:")];   // generalization stages
const without = (fp, drop) => Object.fromEntries(Object.entries(fp).filter(([k]) => !drop(k)));

export function kleinCorrect(mem, video, { maxRounds = 3, log = () => {} } = {}) {
  const initial = [...mem.entries], coined = [];          // known good examples: what it learned before + each correction as first coined (specific)
  let best = score(mem, video), kept = 0, refused = 0, recycles = 0;
  for (let round = 1; round <= maxRounds; round++) {
    const H = video[0].length / 8, W = video[0][0].length / 8;
    let last = L.grid(H, W, 0), keptThisRound = 0, undone = 0;
    for (let t = 0; t + 1 < video.length; t++) {
      const info = L.infoOf(video[t]), now = L.grid(H, W, 0);
      for (let by = 0; by < H; by++) for (let bx = 0; bx < W; bx++) {
        if (info[by][bx].space) continue;
        const fp = L.situation(video[t], bx, by, last, info), real = L.bestMask(video[t], video[t + 1], bx, by, info[by][bx].hex);
        now[by][bx] = real.mask;
        if (mem.choose(fp).mask === real.mask) continue;
        // COIN the specific rule, TEST it
        mem.remember(fp, real.mask, real.delta);
        const s = score(mem, video);
        if (s < best - 1e-9 || (s <= best + 1e-9 && mem.choose(fp).mask !== real.mask)) { mem.entries.pop(); refused++; undone++; continue; }   // worse, or changes nothing: not kept
        best = s; kept++; keptThisRound++; coined.push(mem.entries[mem.entries.length - 1]);
        // GENERALIZE in stages: least restrictive form that still tests at least as well
        for (const g of GROUPS) {
          const e = mem.entries[mem.entries.length - 1], general = { ...e, fp: without(e.fp, g) };
          if (!Object.keys(general.fp).length) break;
          mem.entries[mem.entries.length - 1] = general;
          const s2 = score(mem, video);
          if (s2 >= best) { best = s2; } else { mem.entries[mem.entries.length - 1] = e; break; }
        }
      }
      last = now;
    }
    log(`  round ${round}: kept ${keptThisRound}, refused ${undone}, replay ${best.toFixed(1)} dB`);
    if (keptThisRound === 0 && undone > 0) {            // DEADLOCK -> RECYCLE
      recycles++; const before = mem.entries; mem.entries = [...initial, ...coined];   // generalizations discarded, examples re-fed as coined
      const s = score(mem, video); log(`  recycle: rules rebuilt from ${mem.entries.length} known examples -> ${s.toFixed(1)} dB`);
      if (s < best) mem.entries = before;
      if (s >= best) best = s; else break;
    }
    if (keptThisRound === 0) break;
  }
  return { best, kept, refused, recycles };
}
