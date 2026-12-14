// ReWARD shared text–board space, reward decoder and the three losses (Eq. 1–10, App. B–C), ported to pure JS.
// Paper: frozen CLIP text backbone + trainable projection; residual CNN level encoder with CoordConv + domain channels.
// Here: frozen word/bigram reader (fixed, never trained) + trainable projection; graph encoder over the solid's own
// neighbourhoods with each cell's 3-D position as the coordinate channels + broadcast domain one-hot.
// [closest understanding] the frozen reader stands where CLIP stood; no outside model is downloaded.
import { BOARD } from './geometry.mjs';
import { T, Param, Linear, GELU, ReLU, LayerNorm, Seq, AdamW, saveParams, loadParams } from './nn.mjs';

export const DIM = 64;
const tokens = s => String(s).toLowerCase().match(/[a-z]+/g) ?? [];

// ---------------- frozen reader ----------------
export function buildVocab(texts) {
  const v = new Map();
  for (const t of texts) { const w = tokens(t); for (const x of w) if (!v.has(x)) v.set(x, v.size); for (let i = 0; i + 1 < w.length; i++) { const b = w[i] + '_' + w[i + 1]; if (!v.has(b)) v.set(b, v.size); } }
  return v;
}
export function readText(texts, vocab) {
  const x = T(texts.length, vocab.size);
  texts.forEach((t, n) => { const w = tokens(t); const f = [...w, ...w.slice(1).map((x, i) => w[i] + '_' + x)];
    for (const k of f) { const j = vocab.get(k); if (j !== undefined) x.d[n * vocab.size + j] = 1; } });
  return x;
}

// ---------------- board encoder over the solid ----------------
const NB = BOARD.adj;
class NeighbourMean { // y[b,n] = mean over neighbours m of x[b,m]
  params() { return []; }
  forward(x) { const C = x.c, y = T(x.r, C);
    for (let row = 0; row < x.r; row++) { const b = Math.floor(row / BOARD.N), n = row % BOARD.N, nb = NB[n];
      for (const m of nb) { const src = (b * BOARD.N + m) * C; for (let c = 0; c < C; c++) y.d[row * C + c] += x.d[src + c] / nb.length; } }
    return y; }
  backward(dy) { const C = dy.c, dx = T(dy.r, C);
    for (let row = 0; row < dy.r; row++) { const b = Math.floor(row / BOARD.N), n = row % BOARD.N, nb = NB[n];
      for (const m of nb) { const dst = (b * BOARD.N + m) * C; for (let c = 0; c < C; c++) dx.d[dst + c] += dy.d[row * C + c] / nb.length; } }
    return dx; }
}
class GraphLayer { // h' = act(h Ws + mean_nbr(h) Wn), residual when widths match
  constructor(i, o, rng) { this.s = new Linear(i, o, rng); this.n = new Linear(i, o, rng); this.agg = new NeighbourMean(); this.act = new ReLU(); this.res = i === o; }
  params() { return [...this.s.params(), ...this.n.params()]; }
  forward(x) { const a = this.s.forward(x), b = this.n.forward(this.agg.forward(x)); const z = T(a.r, a.c);
    for (let i = 0; i < z.d.length; i++) z.d[i] = a.d[i] + b.d[i]; const y = this.act.forward(z);
    if (this.res) for (let i = 0; i < y.d.length; i++) y.d[i] += x.d[i]; this.x = x; return y; }
  backward(dy) { const dz = this.act.backward(dy); const dx = this.s.backward(dz), dn = this.agg.backward(this.n.backward(dz));
    for (let i = 0; i < dx.d.length; i++) dx.d[i] += dn.d[i] + (this.res ? dy.d[i] : 0); return dx; }
}
class MeanPool { params() { return []; }
  forward(x) { const C = x.c, B = x.r / BOARD.N, y = T(B, C); for (let r = 0; r < x.r; r++) { const b = Math.floor(r / BOARD.N); for (let c = 0; c < C; c++) y.d[b * C + c] += x.d[r * C + c] / BOARD.N; } this.r = x.r; return y; }
  backward(dy) { const C = dy.c, dx = T(this.r, C); for (let r = 0; r < this.r; r++) { const b = Math.floor(r / BOARD.N); for (let c = 0; c < C; c++) dx.d[r * C + c] = dy.d[b * C + c] / BOARD.N; } return dx; } }

export function boardInput(boards, domains, G) {
  const F = 5 + 3 + G, x = T(boards.length * BOARD.N, F);
  boards.forEach((s, b) => { for (let n = 0; n < BOARD.N; n++) { const o = (b * BOARD.N + n) * F;
    x.d[o + s[n]] = 1; const p = BOARD.cells[n].pos; x.d[o + 5] = p[0]; x.d[o + 6] = p[1]; x.d[o + 7] = p[2]; x.d[o + 8 + domains[b]] = 1; } });
  return x;
}

// ---------------- helpers for the losses ----------------
function rowNormalize(z) { const n = new Float64Array(z.r), y = T(z.r, z.c);
  for (let i = 0; i < z.r; i++) { let s = 0; for (let c = 0; c < z.c; c++) s += z.d[i * z.c + c] ** 2; n[i] = Math.sqrt(Math.max(s, 1e-12));
    for (let c = 0; c < z.c; c++) y.d[i * z.c + c] = z.d[i * z.c + c] / n[i]; } return { y, n }; }
function rowNormalizeBack(y, n, dy) { const dz = T(y.r, y.c);
  for (let i = 0; i < y.r; i++) { let dot = 0; for (let c = 0; c < y.c; c++) dot += y.d[i * y.c + c] * dy.d[i * y.c + c];
    for (let c = 0; c < y.c; c++) dz.d[i * y.c + c] = (dy.d[i * y.c + c] - y.d[i * y.c + c] * dot) / n[i]; } return dz; }

// Eq. 2 — symmetric multi-positive InfoNCE; positives share domain, reward type and target condition
export function contrastive(zn, hn, pos, logTau) {
  const B = zn.r, C = zn.c, tau = Math.exp(logTau), S = new Float64Array(B * B);
  for (let i = 0; i < B; i++) for (let j = 0; j < B; j++) { let s = 0; for (let c = 0; c < C; c++) s += zn.d[i * C + c] * hn.d[j * C + c]; S[i * B + j] = s / tau; }
  const dS = new Float64Array(B * B); let L = 0;
  const side = (get, put) => { for (let i = 0; i < B; i++) {
    let mx = -Infinity; for (let k = 0; k < B; k++) mx = Math.max(mx, get(i, k));
    let all = 0, p = 0; const e = new Float64Array(B); for (let k = 0; k < B; k++) { e[k] = Math.exp(get(i, k) - mx); all += e[k]; if (pos(i, k)) p += e[k]; }
    L -= Math.log(p / all);
    for (let k = 0; k < B; k++) put(i, k, (e[k] / all - (pos(i, k) ? e[k] / p : 0)) / (2 * B)); } };
  side((i, k) => S[i * B + k], (i, k, g) => dS[i * B + k] += g);
  side((i, k) => S[k * B + i], (i, k, g) => dS[k * B + i] += g);
  const dzn = T(B, C), dhn = T(B, C); let dLogTau = 0;
  for (let i = 0; i < B; i++) for (let j = 0; j < B; j++) { const g = dS[i * B + j]; if (!g) continue; dLogTau -= g * S[i * B + j];
    for (let c = 0; c < C; c++) { dzn.d[i * C + c] += g * hn.d[j * C + c] / tau; dhn.d[j * C + c] += g * zn.d[i * C + c] / tau; } }
  return { L: L / (2 * B), dzn, dhn, dLogTau };
}

// Eq. 8–9 + App. B.2 — direction of each domain–reward-type group, cosine-aligned across domains (per type)
export function alignment(zn, groupDomain, groupTask, cond, G, K, { nMin = 2, varEps = 1e-4 } = {}) {
  const C = zn.c, dzn = T(zn.r, C), dirs = {};
  for (let g = 0; g < G; g++) for (let k = 0; k < K; k++) {
    const idx = []; for (let i = 0; i < zn.r; i++) if (groupDomain[i] === g && groupTask[i] === k) idx.push(i);
    if (idx.length < nMin) continue;
    const cm = idx.reduce((a, i) => a + cond[i], 0) / idx.length, varc = idx.reduce((a, i) => a + (cond[i] - cm) ** 2, 0) / idx.length;
    if (varc <= varEps) continue;
    const v = new Float64Array(C); for (const i of idx) for (let c = 0; c < C; c++) v[c] += (cond[i] - cm) * zn.d[i * C + c]; // Σ(c−c̄)(z−z̄) = Σ(c−c̄)z
    const nv = Math.sqrt(Math.max(v.reduce((a, x) => a + x * x, 0), 1e-12));
    dirs[g + ',' + k] = { idx, a: idx.map(i => cond[i] - cm), d: v.map(x => x / nv), nv };
  }
  let L = 0, pairs = 0; const dd = {};
  for (let k = 0; k < K; k++) for (let g = 0; g < G; g++) for (let h = g + 1; h < G; h++) {
    const A = dirs[g + ',' + k], Bd = dirs[h + ',' + k]; if (!A || !Bd) continue;
    let cos = 0; for (let c = 0; c < C; c++) cos += A.d[c] * Bd.d[c]; L += 1 - cos; pairs++;
    (dd[g + ',' + k] ??= new Float64Array(C)); (dd[h + ',' + k] ??= new Float64Array(C));
    for (let c = 0; c < C; c++) { dd[g + ',' + k][c] -= Bd.d[c]; dd[h + ',' + k][c] -= A.d[c]; }
  }
  if (!pairs) return { L: 0, dzn, pairs };
  for (const [key, g] of Object.entries(dd)) { const D = dirs[key]; let dot = 0; for (let c = 0; c < C; c++) dot += D.d[c] * g[c];
    const dv = g.map((x, c) => (x - D.d[c] * dot) / D.nv / pairs);
    D.idx.forEach((i, t) => { for (let c = 0; c < C; c++) dzn.d[i * C + c] += D.a[t] * dv[c]; }); }
  return { L: L / pairs, dzn, pairs };
}

// ---------------- the model ----------------
export class ReWARDModel {
  constructor({ vocab, G, K = 5, seed = 1 } = {}) {
    let s = seed; const rng = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
    this.vocab = vocab; this.G = G; this.K = K;
    this.text = new Seq(new Linear(vocab.size, 128, rng), new GELU(), new Linear(128, DIM, rng));
    this.level = new Seq(new GraphLayer(5 + 3 + G, 64, rng), new GraphLayer(64, 64, rng), new MeanPool(), new Linear(64, DIM, rng));
    // decoder: 2-layer trunk 128, GELU, LayerNorm; separate cls / reg heads of 64 (App. C.2). Dropout omitted.
    this.trunk = new Seq(new Linear(DIM, 128, rng), new GELU(), new LayerNorm(128), new Linear(128, 128, rng), new GELU(), new LayerNorm(128));
    this.cls = new Seq(new Linear(128, 64, rng), new GELU(), new Linear(64, K, rng));
    this.reg = new Seq(new Linear(128, 64, rng), new GELU(), new Linear(64, K, rng));
    this.logTau = Math.log(0.07);
  }
  modules() { return [this.text, this.level, this.trunk, this.cls, this.reg]; }
  params() { return this.modules().flatMap(m => m.params()); }
  embedText(texts) { return rowNormalize(this.text.forward(readText(texts, this.vocab))).y; }
  decode(zn) { const h = this.trunk.forward(zn), q = this.cls.forward(h), rr = this.reg.forward(h);
    const c = T(rr.r, rr.c); for (let i = 0; i < c.d.length; i++) c.d[i] = 1 / (1 + Math.exp(-rr.d[i])); return { q, c, rr }; }
  // Eq. 5 — reward type + denormalised target for any instruction
  predict(texts, norm) {
    const zn = this.embedText(texts), { q, c } = this.decode(zn);
    return texts.map((_, i) => { let k = 0; for (let j = 1; j < this.K; j++) if (q.d[i * this.K + j] > q.d[i * this.K + k]) k = j;
      return { task: k, target: Math.round(norm.denorm(k, c.d[i * this.K + k])), z: Array.from(zn.d.slice(i * DIM, (i + 1) * DIM)) }; });
  }
  save() { return { params: saveParams(this.params()), logTau: this.logTau, vocab: [...this.vocab.entries()], G: this.G, K: this.K }; }
  static load(j) { const m = new ReWARDModel({ vocab: new Map(j.vocab), G: j.G, K: j.K }); loadParams(m.params(), j.params); m.logTau = j.logTau; return m; }

  // one optimisation step on a batch; labelled[i] says whether row i carries a reward annotation
  step(batch, opt, { lambdaDir = 0.03, lambdaCon = 1, norm }) {
    opt.zero();
    const B = batch.length, G = this.G, K = this.K;
    const zRaw = this.text.forward(readText(batch.map(r => r.text), this.vocab));
    const hRaw = this.level.forward(boardInput(batch.map(r => r.board), batch.map(r => r.domain), G));
    const Z = rowNormalize(zRaw), H = rowNormalize(hRaw);
    const cond = batch.map(r => norm.norm(r.task, r.value));
    const key = i => batch[i].domain + '|' + batch[i].task + '|' + batch[i].value;
    const con = contrastive(Z.y, H.y, (i, j) => key(i) === key(j), this.logTau);
    // decoder on labelled rows only (Eq. 4), CE + MAE on the true type's output
    const { q, c, rr } = this.decode(Z.y); const dq = T(B, K), dr = T(B, K); let Lcls = 0, Lreg = 0, nl = 0;
    for (let i = 0; i < B; i++) { if (!batch[i].labelled) continue; nl++;
      let mx = -Infinity; for (let k = 0; k < K; k++) mx = Math.max(mx, q.d[i * K + k]);
      let s = 0; for (let k = 0; k < K; k++) s += Math.exp(q.d[i * K + k] - mx);
      const y = batch[i].task; Lcls -= q.d[i * K + y] - mx - Math.log(s);
      for (let k = 0; k < K; k++) dq.d[i * K + k] = Math.exp(q.d[i * K + k] - mx) / s - (k === y ? 1 : 0);
      const e = c.d[i * K + y] - cond[i]; Lreg += Math.abs(e); const sg = Math.sign(e);
      dr.d[i * K + y] = sg * c.d[i * K + y] * (1 - c.d[i * K + y]); }
    if (nl) { for (let i = 0; i < dq.d.length; i++) { dq.d[i] /= nl; dr.d[i] /= nl; } }
    const dh = this.cls.backward(dq), dh2 = this.reg.backward(dr); for (let i = 0; i < dh.d.length; i++) dh.d[i] += dh2.d[i];
    const dznDec = this.trunk.backward(dh);
    const al = alignment(Z.y, batch.map(r => r.domain), batch.map(r => r.task), cond, G, K);
    const dzn = T(B, DIM); for (let i = 0; i < dzn.d.length; i++) dzn.d[i] = lambdaCon * con.dzn.d[i] + dznDec.d[i] + lambdaDir * al.dzn.d[i];
    const dhn = T(B, DIM); for (let i = 0; i < dhn.d.length; i++) dhn.d[i] = lambdaCon * con.dhn.d[i];
    this.text.backward(rowNormalizeBack(Z.y, Z.n, dzn));
    this.level.backward(rowNormalizeBack(H.y, H.n, dhn));
    this.logTau = Math.max(Math.log(0.01), Math.min(Math.log(1), this.logTau - opt.lr * lambdaCon * con.dLogTau));
    opt.step();
    return { con: con.L, cls: nl ? Lcls / nl : 0, reg: nl ? Lreg / nl : 0, dir: al.L, pairs: al.pairs };
  }
}
export { AdamW };
