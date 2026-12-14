// Minimal dense layers with explicit backprop + AdamW. Pure JS, no deps.
// Tensors are { d: Float64Array, r: rows, c: cols } in row-major order.
export const T = (r, c, d = new Float64Array(r * c)) => ({ r, c, d });

export class Param {
  constructor(r, c, scale, rng) {
    this.v = T(r, c); this.g = T(r, c); this.m = new Float64Array(r * c); this.s = new Float64Array(r * c);
    if (scale) for (let i = 0; i < this.v.d.length; i++) this.v.d[i] = (rng() * 2 - 1) * scale;
  }
}

export class Linear {
  constructor(i, o, rng) { this.W = new Param(i, o, Math.sqrt(6 / (i + o)), rng); this.b = new Param(1, o); }
  params() { return [this.W, this.b]; }
  forward(x) {
    this.x = x; const { r } = x, I = this.W.v.r, O = this.W.v.c, y = T(r, O), W = this.W.v.d, b = this.b.v.d;
    for (let n = 0; n < r; n++) {
      const yo = n * O; for (let o = 0; o < O; o++) y.d[yo + o] = b[o];
      for (let i = 0; i < I; i++) { const xv = x.d[n * I + i]; if (xv === 0) continue; const wo = i * O; for (let o = 0; o < O; o++) y.d[yo + o] += xv * W[wo + o]; }
    }
    return y;
  }
  backward(dy) {
    const x = this.x, I = this.W.v.r, O = this.W.v.c, dx = T(x.r, I), W = this.W.v.d, gW = this.W.g.d, gb = this.b.g.d;
    for (let n = 0; n < x.r; n++) {
      const yo = n * O;
      for (let o = 0; o < O; o++) gb[o] += dy.d[yo + o];
      for (let i = 0; i < I; i++) {
        const xv = x.d[n * I + i], wo = i * O; let acc = 0;
        for (let o = 0; o < O; o++) { const g = dy.d[yo + o]; acc += g * W[wo + o]; if (xv !== 0) gW[wo + o] += xv * g; }
        dx.d[n * I + i] = acc;
      }
    }
    return dx;
  }
}

const act = (f, df) => class { params() { return []; } forward(x) { this.x = x; const y = T(x.r, x.c); for (let i = 0; i < x.d.length; i++) y.d[i] = f(x.d[i]); this.y = y; return y; }
  backward(dy) { const dx = T(dy.r, dy.c); for (let i = 0; i < dy.d.length; i++) dx.d[i] = dy.d[i] * df(this.x.d[i], this.y.d[i]); return dx; } };
export const ReLU = act(x => x > 0 ? x : 0, x => x > 0 ? 1 : 0);
export const Tanh = act(Math.tanh, (_, y) => 1 - y * y);
export const Sigmoid = act(x => 1 / (1 + Math.exp(-x)), (_, y) => y * (1 - y));
const GC = Math.sqrt(2 / Math.PI);
export const GELU = act(x => 0.5 * x * (1 + Math.tanh(GC * (x + 0.044715 * x ** 3))), x => {
  const u = GC * (x + 0.044715 * x ** 3), t = Math.tanh(u); return 0.5 * (1 + t) + 0.5 * x * (1 - t * t) * GC * (1 + 3 * 0.044715 * x * x);
});

export class LayerNorm {
  constructor(c) { this.g = new Param(1, c); this.b = new Param(1, c); this.g.v.d.fill(1); }
  params() { return [this.g, this.b]; }
  forward(x) {
    const { r, c } = x, y = T(r, c); this.xh = T(r, c); this.inv = new Float64Array(r);
    for (let n = 0; n < r; n++) {
      let m = 0, v = 0; for (let i = 0; i < c; i++) m += x.d[n * c + i]; m /= c;
      for (let i = 0; i < c; i++) v += (x.d[n * c + i] - m) ** 2; const inv = 1 / Math.sqrt(v / c + 1e-5); this.inv[n] = inv;
      for (let i = 0; i < c; i++) { const h = (x.d[n * c + i] - m) * inv; this.xh.d[n * c + i] = h; y.d[n * c + i] = h * this.g.v.d[i] + this.b.v.d[i]; }
    }
    return y;
  }
  backward(dy) {
    const { r, c } = dy, dx = T(r, c);
    for (let n = 0; n < r; n++) {
      let s1 = 0, s2 = 0;
      for (let i = 0; i < c; i++) { const k = n * c + i, dh = dy.d[k] * this.g.v.d[i]; this.g.g.d[i] += dy.d[k] * this.xh.d[k]; this.b.g.d[i] += dy.d[k]; s1 += dh; s2 += dh * this.xh.d[k]; }
      for (let i = 0; i < c; i++) { const k = n * c + i, dh = dy.d[k] * this.g.v.d[i]; dx.d[k] = this.inv[n] / c * (c * dh - s1 - this.xh.d[k] * s2); }
    }
    return dx;
  }
}

export class Seq {
  constructor(...layers) { this.layers = layers; }
  params() { return this.layers.flatMap(l => l.params()); }
  forward(x) { for (const l of this.layers) x = l.forward(x); return x; }
  backward(d) { for (let i = this.layers.length - 1; i >= 0; i--) d = this.layers[i].backward(d); return d; }
}

export class AdamW {
  constructor(params, { lr = 1e-3, wd = 1e-5, b1 = 0.9, b2 = 0.999, clip = Infinity } = {}) { Object.assign(this, { params, lr, wd, b1, b2, clip, t: 0 }); }
  zero() { for (const p of this.params) p.g.d.fill(0); }
  step() {
    this.t++;
    let gn = 0; for (const p of this.params) for (const g of p.g.d) gn += g * g; gn = Math.sqrt(gn);
    const sc = gn > this.clip ? this.clip / gn : 1, c1 = 1 - this.b1 ** this.t, c2 = 1 - this.b2 ** this.t;
    for (const p of this.params) for (let i = 0; i < p.v.d.length; i++) {
      const g = p.g.d[i] * sc;
      p.m[i] = this.b1 * p.m[i] + (1 - this.b1) * g; p.s[i] = this.b2 * p.s[i] + (1 - this.b2) * g * g;
      p.v.d[i] -= this.lr * ((p.m[i] / c1) / (Math.sqrt(p.s[i] / c2) + 1e-8) + this.wd * p.v.d[i]);
    }
    return gn;
  }
}

export const saveParams = ps => ps.map(p => Array.from(p.v.d));
export const loadParams = (ps, arr) => ps.forEach((p, i) => p.v.d.set(arr[i]));
