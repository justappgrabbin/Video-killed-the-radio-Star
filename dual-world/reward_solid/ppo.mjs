// PPO builder policy π(a | s, z) on the solid (ReWARD §Implementations / App. H, PCGRL turtle).
// Observation: every cell's tile (one-hot) + where the builder stands + the 64-d instruction representation.
// [closest understanding] paper's policy sees a 31x31 crop through a conv net; the solid has 32 cells, so the
// whole board is seen directly by an MLP.
import { BOARD } from './geometry.mjs';
import { Env, N_ACTIONS, HORIZON, mulberry32, measure, progress } from './env.mjs';
import { T, Linear, ReLU, Tanh, Seq, AdamW, saveParams, loadParams } from './nn.mjs';
import { DIM } from './model.mjs';

export const OBS = BOARD.N * 5 + BOARD.N + DIM;
export function observe(s, pos, z, out, o) {
  for (let n = 0; n < BOARD.N; n++) out[o + n * 5 + s[n]] = 1;
  out[o + BOARD.N * 5 + pos] = 1;
  for (let i = 0; i < DIM; i++) out[o + BOARD.N * 6 + i] = z[i];
}

export class Policy {
  constructor({ hidden = 128, seed = 3 } = {}) {
    let s = seed; const rng = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
    this.trunk = new Seq(new Linear(OBS, hidden, rng), new Tanh(), new Linear(hidden, hidden, rng), new Tanh());
    this.pi = new Linear(hidden, N_ACTIONS, rng); this.v = new Linear(hidden, 1, rng);
    this.pi.W.v.d.forEach((_, i, a) => a[i] *= 0.01);
  }
  params() { return [...this.trunk.params(), ...this.pi.params(), ...this.v.params()]; }
  forward(x) { const h = this.trunk.forward(x); return { logits: this.pi.forward(h), value: this.v.forward(h) }; }
  backward(dl, dv) { const dh = this.pi.backward(dl), dh2 = this.v.backward(dv); for (let i = 0; i < dh.d.length; i++) dh.d[i] += dh2.d[i]; this.trunk.backward(dh); }
  save() { return saveParams(this.params()); }
  load(a) { loadParams(this.params(), a); return this; }
}

function softmaxRow(L, o, n, out) { let m = -Infinity; for (let k = 0; k < n; k++) m = Math.max(m, L[o + k]); let s = 0;
  for (let k = 0; k < n; k++) { out[k] = Math.exp(L[o + k] - m); s += out[k]; } for (let k = 0; k < n; k++) out[k] /= s; return out; }
const sample = (p, r) => { let k = 0; while (k < p.length - 1 && r >= p[k]) { r -= p[k]; k++; } return k; };

// tasks: [{ task, target, z }] — rewards from ground truth OR predicted by the frozen decoder (the paper's point)
export function trainPPO(policy, tasks, { envs = 64, steps = 128, updates = 40, epochs = 4, minibatches = 4, lr = 3e-4,
  gamma = 0.99, lam = 0.95, clip = 0.2, ent = 0.01, vf = 0.5, maxGrad = 0.5, seed = 11, log = () => {} } = {}) {
  const rng = mulberry32(seed), opt = new AdamW(policy.params(), { lr, wd: 0, clip: maxGrad });
  const E = Array.from({ length: envs }, () => new Env(rng)), job = new Array(envs);
  const start = i => { job[i] = tasks[Math.floor(rng() * tasks.length)]; E[i].reset(job[i].task, job[i].target); };
  for (let i = 0; i < envs; i++) start(i);
  const N = envs * steps, X = new Float64Array(N * OBS), A = new Int32Array(N), LP = new Float64Array(N), V = new Float64Array(N + envs),
    R = new Float64Array(N), D = new Uint8Array(N), p = new Float64Array(N_ACTIONS);
  for (let u = 0; u < updates; u++) {
    let epRet = 0, epN = 0; const ret = new Float64Array(envs); X.fill(0);
    for (let t = 0; t < steps; t++) {
      const x = T(envs, OBS); for (let i = 0; i < envs; i++) observe(E[i].s, E[i].pos, job[i].z, x.d, i * OBS);
      const { logits, value } = policy.forward(x);
      for (let i = 0; i < envs; i++) { const row = t * envs + i; X.set(x.d.subarray(i * OBS, (i + 1) * OBS), row * OBS);
        softmaxRow(logits.d, i * N_ACTIONS, N_ACTIONS, p); const a = sample(p, rng());
        A[row] = a; LP[row] = Math.log(p[a] + 1e-12); V[row] = value.d[i];
        const { r, done } = E[i].step(a); R[row] = r; D[row] = done ? 1 : 0; ret[i] += r;
        if (done) { epRet += ret[i]; epN++; ret[i] = 0; start(i); } }
    }
    { const x = T(envs, OBS); for (let i = 0; i < envs; i++) observe(E[i].s, E[i].pos, job[i].z, x.d, i * OBS); const { value } = policy.forward(x); for (let i = 0; i < envs; i++) V[N + i] = value.d[i]; }
    const adv = new Float64Array(N), tgt = new Float64Array(N);
    for (let i = 0; i < envs; i++) { let g = 0; for (let t = steps - 1; t >= 0; t--) { const row = t * envs + i, nxt = t === steps - 1 ? N + i : (t + 1) * envs + i;
      const nd = 1 - D[row], delta = R[row] + gamma * V[nxt] * nd - V[row]; g = delta + gamma * lam * nd * g; adv[row] = g; tgt[row] = g + V[row]; } }
    let mu = 0, sd = 0; for (const a of adv) mu += a; mu /= N; for (const a of adv) sd += (a - mu) ** 2; sd = Math.sqrt(sd / N) + 1e-8;
    const idx = Array.from({ length: N }, (_, i) => i), mb = N / minibatches;
    let lastPL = 0, lastVL = 0;
    for (let e = 0; e < epochs; e++) {
      for (let i = N - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
      for (let b = 0; b < minibatches; b++) {
        const rows = idx.slice(b * mb, (b + 1) * mb), x = T(rows.length, OBS);
        rows.forEach((r, k) => x.d.set(X.subarray(r * OBS, (r + 1) * OBS), k * OBS));
        opt.zero(); const { logits, value } = policy.forward(x);
        const dl = T(rows.length, N_ACTIONS), dv = T(rows.length, 1); let pl = 0, vl = 0;
        rows.forEach((r, k) => {
          softmaxRow(logits.d, k * N_ACTIONS, N_ACTIONS, p); const a = A[r], lp = Math.log(p[a] + 1e-12), ratio = Math.exp(lp - LP[r]), A_ = (adv[r] - mu) / sd;
          const clipped = (A_ >= 0 && ratio > 1 + clip) || (A_ < 0 && ratio < 1 - clip);
          pl -= Math.min(ratio * A_, Math.max(1 - clip, Math.min(1 + clip, ratio)) * A_);
          const gr = clipped ? 0 : -A_ * ratio; // d(-ratio*A)/dlogp
          let H = 0; for (let j = 0; j < N_ACTIONS; j++) H -= p[j] * Math.log(p[j] + 1e-12);
          for (let j = 0; j < N_ACTIONS; j++) { const dlog = (j === a ? 1 : 0) - p[j];
            const dH = -p[j] * (Math.log(p[j] + 1e-12) + H); // dH/dlogit_j
            dl.d[k * N_ACTIONS + j] = (gr * dlog - ent * dH) / rows.length; }
          const dvv = value.d[k] - tgt[r]; vl += dvv * dvv; dv.d[k] = vf * 2 * dvv / rows.length;
        });
        policy.backward(dl, dv); opt.step(); lastPL = pl / rows.length; lastVL = vl / rows.length;
      }
    }
    log({ update: u + 1, steps: (u + 1) * N, meanEpisodeReturn: epN ? epRet / epN : null, episodes: epN, policyLoss: lastPL, valueLoss: lastVL });
  }
  return policy;
}

// one build, greedy or sampled; returns the board, the actions and Progress (Eq. 11)
export function build(policy, { task, target, z }, { seed = 5, greedy = false, start } = {}) {
  const rng = mulberry32(seed), env = new Env(rng); env.reset(task, target); if (start) { env.s = Int8Array.from(start); env.s0 = env.s.slice(); }
  const p = new Float64Array(N_ACTIONS), actions = [];
  while (true) { const x = T(1, OBS); observe(env.s, env.pos, z, x.d, 0); const { logits } = policy.forward(x); softmaxRow(logits.d, 0, N_ACTIONS, p);
    let a = greedy ? p.indexOf(Math.max(...p)) : sample(p, rng()); actions.push(a); if (env.step(a).done) break; }
  return { board: Array.from(env.s), start: Array.from(env.s0), actions, achieved: measure(env.s, task), progress: progress(env.s0, env.s, task, target) };
}
