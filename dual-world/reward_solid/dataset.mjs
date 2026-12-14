// Multi-domain text–board–reward triples (ReWARD Appendix I.1, ported).
// The paper took levels from real game corpora and captioned them with an LLM.
// Neither exists for this solid, so boards are generated per domain and the
// instructions are rendered from each domain's own terms with 8 ordinal levels
// cut at domain-specific quantiles (Fig. 9). Same tile roles, different words
// and different scales per domain: the condition the paper is built around.
import { BOARD } from './geometry.mjs';
import { TASKS, measure, mulberry32 } from './env.mjs';

export const DOMAINS = [
  { id: 'dungeon',   kind: 'game', terms: ['floor', 'wall', 'door', 'monster', 'treasure'],     p: [0.40, 0.35, 0.07, 0.10, 0.08], smooth: 1 },
  { id: 'garden',    kind: 'game', terms: ['path', 'hedge', 'gate', 'thorn', 'fruit'],          p: [0.30, 0.30, 0.05, 0.15, 0.20], smooth: 2 },
  { id: 'arena',     kind: 'game', terms: ['ground', 'pillar', 'switch', 'trap', 'coin'],       p: [0.55, 0.15, 0.10, 0.12, 0.08], smooth: 0 },
  { id: 'dashboard', kind: 'app',  terms: ['space', 'panel', 'button', 'alert', 'widget'],      p: [0.25, 0.45, 0.15, 0.05, 0.10], smooth: 1 },
  { id: 'feed',      kind: 'app',  terms: ['whitespace', 'divider', 'link', 'ad', 'post'],      p: [0.35, 0.25, 0.12, 0.08, 0.20], smooth: 2 },
];

const ORDINAL = {
  count:  ['no', 'barely any', 'few', 'some', 'several', 'many', 'plenty of', 'countless'],
  region: ['one single', 'a pair of', 'few', 'some', 'several', 'many', 'numerous', 'scattered countless'],
  path:   ['no', 'a tiny', 'a short', 'a modest', 'a medium', 'a long', 'a very long', 'an endless'],
};
const TEMPLATES = {
  0: [(d, o) => `In ${d.id}, ${o} separate passable areas split the ${d.kind === 'app' ? 'screen' : 'map'}.`,
      (d, o) => `In ${d.id}, the ${d.kind === 'app' ? 'screen' : 'map'} holds ${o} disconnected zones of ${d.terms[0]}.`],
  1: [(d, o) => `In ${d.id}, ${o} route runs through the ${d.terms[0]}.`,
      (d, o) => `In ${d.id}, ${o} path stretches across the ${d.kind === 'app' ? 'screen' : 'map'}.`],
  t: [(d, o, term) => `In ${d.id}, the ${d.kind === 'app' ? 'screen' : 'map'} has ${o} ${term}s.`,
      (d, o, term) => `In ${d.id}, there are ${o} ${term}s.`],
};

function smoothBoard(s, rounds, rng) {
  // majority relaxation over the solid's neighbourhoods: gives domains different structure
  for (let r = 0; r < rounds; r++) {
    const n = s.slice();
    for (let i = 0; i < BOARD.N; i++) {
      if (rng() < 0.5) continue;
      const c = new Array(5).fill(0); for (const j of BOARD.adj[i]) c[s[j]]++;
      n[i] = c.indexOf(Math.max(...c));
    }
    s = n;
  }
  return s;
}
function sampleBoard(d, rng) {
  const s = new Int8Array(BOARD.N);
  const jitter = d.p.map(x => x * (0.5 + rng())); const z = jitter.reduce((a, b) => a + b);
  for (let i = 0; i < BOARD.N; i++) { let r = rng() * z, t = 0; while (t < 4 && r >= jitter[t]) { r -= jitter[t]; t++; } s[i] = t; }
  return smoothBoard(s, d.smooth, rng);
}

export function buildDataset({ perDomain = 600, seed = 42 } = {}) {
  const rng = mulberry32(seed), records = [], thresholds = {};
  for (const [g, d] of DOMAINS.entries()) {
    const boards = Array.from({ length: perDomain }, () => sampleBoard(d, rng));
    thresholds[d.id] = {};
    for (let k = 0; k < TASKS.length; k++) {
      const vals = boards.map(b => measure(b, k)).sort((a, b) => a - b);
      const cuts = [1, 2, 3, 4, 5, 6, 7].map(q => vals[Math.floor(q / 8 * (vals.length - 1))]);
      thresholds[d.id][TASKS[k]] = cuts;
      for (const b of boards) {
        const v = measure(b, k);
        let lvl = 0; while (lvl < 7 && v > cuts[lvl]) lvl++;
        const ord = k === 0 ? ORDINAL.region[lvl] : k === 1 ? ORDINAL.path[lvl] : ORDINAL.count[lvl];
        const tpls = k === 0 ? TEMPLATES[0] : k === 1 ? TEMPLATES[1] : TEMPLATES.t;
        const text = tpls[Math.floor(rng() * tpls.length)](d, ord, d.terms[k]);
        records.push({ domain: g, text, board: b, task: k, value: v });
      }
    }
  }
  return { records, thresholds };
}

// Log + task-wise min–max normalisation pooled across domains (Eq. 40–41)
export function normalizer(records) {
  const M = TASKS.map((_, k) => Math.max(...records.filter(r => r.task === k).map(r => Math.log1p(r.value))) || 1);
  return { M, norm: (k, v) => Math.log1p(Math.max(v, 0)) / M[k], denorm: (k, c) => Math.expm1(c * M[k]) };
}
