// Paints the place a hexagram describes: the upper trigram is the sky, the lower trigram is the
// ground, so 8 skies x 8 grounds give all 64 scenes. The swarm samples this; it is never shown itself.
import { gateOf } from './yijing';

type Ctx = CanvasRenderingContext2D;
const rand = (seed: number) => {
  let a = seed * 2654435761 >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const grad = (c: Ctx, y0: number, y1: number, stops: string[]) => {
  const g = c.createLinearGradient(0, y0, 0, y1);
  stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
  return g;
};
const glow = (c: Ctx, x: number, y: number, r: number, inner: string, outer: string) => {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
};
const ridge = (c: Ctx, w: number, h: number, y: number, amp: number, fill: string | CanvasGradient, r: () => number, sharp = 1) => {
  const p = [r() * 9, r() * 9, r() * 9];
  c.beginPath();
  c.moveTo(0, h);
  for (let x = 0; x <= w; x += 3) {
    const u = x / w;
    const a = Math.sin(u * 5 + p[0]) * 0.55 + Math.sin(u * 11 + p[1]) * 0.28;
    const peak = 1 - Math.abs(((u * 3.3 + p[2]) % 1) * 2 - 1);
    c.lineTo(x, y - amp * (a * (1 - sharp * 0.6) + peak * sharp * 0.9) - Math.sin(u * 47 + p[1]) * amp * 0.05);
  }
  c.lineTo(w, h);
  c.fillStyle = fill;
  c.fill();
};
const cloud = (c: Ctx, x: number, y: number, s: number, color: string, r: () => number) => {
  c.fillStyle = color;
  for (let i = 0; i < 9; i++) {
    c.beginPath();
    c.ellipse(x + (r() - 0.5) * s * 2.4, y + (r() - 0.5) * s * 0.42, s * (0.35 + r() * 0.5), s * (0.12 + r() * 0.16), 0, 0, 7);
    c.fill();
  }
};
const stars = (c: Ctx, w: number, h: number, n: number, r: () => number) => {
  for (let i = 0; i < n; i++) {
    c.fillStyle = `rgba(255,250,230,${0.25 + r() * 0.7})`;
    const s = r() < 0.12 ? 3 : 1.7;
    c.fillRect(r() * w, r() * h, s, s);
  }
};

const SKY: Record<string, (c: Ctx, w: number, h: number, r: () => number) => void> = {
  '111': (c, w, h, r) => { // heaven
    c.fillStyle = grad(c, 0, h, ['#1d4f8f', '#5c9bc9', '#f3d79a']); c.fillRect(0, 0, w, h);
    c.save(); c.translate(w * 0.5, h * 0.42); c.fillStyle = 'rgba(255,243,200,.10)';
    for (let i = 0; i < 18; i++) { c.rotate(0.349); c.beginPath(); c.moveTo(0, 0); c.lineTo(w, -w * 0.07); c.lineTo(w, w * 0.07); c.fill(); }
    c.restore();
    glow(c, w * 0.5, h * 0.42, w * 0.55, 'rgba(255,240,190,.9)', 'rgba(255,220,150,0)');
    for (let i = 0; i < 6; i++) cloud(c, r() * w, h * (0.5 + r() * 0.45), w * 0.16, 'rgba(255,246,226,.42)', r);
  },
  '000': (c, w, h, r) => { // earth
    c.fillStyle = grad(c, 0, h, ['#4a3a4d', '#a8715b', '#e9bd80']); c.fillRect(0, 0, w, h);
    for (let i = 0; i < 12; i++) { c.fillStyle = `rgba(${90 + r() * 60},${60 + r() * 40},70,.28)`; c.beginPath(); c.ellipse(r() * w, h * (0.1 + r() * 0.8), w * (0.2 + r() * 0.4), h * 0.022, 0, 0, 7); c.fill(); }
    ridge(c, w, h, h * 0.95, h * 0.06, '#7d5b54', r, 0);
  },
  '100': (c, w, h, r) => { // thunder
    c.fillStyle = grad(c, 0, h, ['#120f26', '#3a2f5e', '#7a5c86']); c.fillRect(0, 0, w, h);
    for (let i = 0; i < 12; i++) cloud(c, r() * w, r() * h * 0.62, w * 0.24, i % 2 ? 'rgba(26,20,46,.6)' : 'rgba(92,76,132,.38)', r);
    for (let b = 0; b < 2; b++) {
      let x = w * (0.18 + b * 0.62 + r() * 0.06), y = h * 0.08;
      glow(c, x, h * 0.4, w * 0.42, 'rgba(202,190,255,.42)', 'rgba(160,140,255,0)');
      c.strokeStyle = '#f4efff'; c.lineWidth = b ? 2.6 : 4; c.lineJoin = 'round'; c.beginPath(); c.moveTo(x, y);
      while (y < h * 0.96) { x += (r() - 0.5) * w * 0.12; y += h * (0.05 + r() * 0.07); c.lineTo(x, y); }
      c.stroke();
    }
  },
  '010': (c, w, h, r) => { // water
    c.fillStyle = grad(c, 0, h, ['#0b1a2c', '#1f4560', '#5f8d9b']); c.fillRect(0, 0, w, h);
    glow(c, w * 0.76, h * 0.26, w * 0.3, 'rgba(214,235,240,.55)', 'rgba(150,190,210,0)');
    c.fillStyle = '#e3eff0'; c.beginPath(); c.arc(w * 0.76, h * 0.26, w * 0.055, 0, 7); c.fill();
    for (let i = 0; i < 9; i++) cloud(c, r() * w, r() * h * 0.6, w * 0.22, 'rgba(20,40,58,.5)', r);
    c.strokeStyle = 'rgba(205,228,238,.30)'; c.lineWidth = 1.4;
    for (let i = 0; i < 130; i++) { const x = r() * w * 1.1, y = r() * h; c.beginPath(); c.moveTo(x, y); c.lineTo(x - w * 0.018, y + h * 0.085); c.stroke(); }
  },
  '001': (c, w, h, r) => { // mountain
    c.fillStyle = grad(c, 0, h, ['#31506b', '#8fb0b5', '#ead9bd']); c.fillRect(0, 0, w, h);
    ridge(c, w, h, h * 0.62, h * 0.36, '#8aa5b0', r); ridge(c, w, h, h * 0.8, h * 0.36, grad(c, h * 0.4, h, ['#4f7284', '#8ea9ab']), r); ridge(c, w, h, h * 0.99, h * 0.3, grad(c, h * 0.6, h, ['#2d4a5a', '#64838a']), r);
  },
  '011': (c, w, h, r) => { // wind
    c.fillStyle = grad(c, 0, h, ['#2c6a72', '#7fb9ac', '#e6e6bd']); c.fillRect(0, 0, w, h);
    c.lineCap = 'round';
    for (let i = 0; i < 34; i++) {
      const y = r() * h, a = h * (0.02 + r() * 0.05), x0 = -w * 0.2 + r() * w * 0.6;
      c.strokeStyle = `rgba(250,252,232,${0.12 + r() * 0.3})`; c.lineWidth = 2 + r() * 8; c.beginPath();
      for (let x = x0; x < x0 + w * (0.5 + r() * 0.6); x += 6) c.lineTo(x, y + Math.sin(x / w * 7 + i) * a);
      c.stroke();
    }
  },
  '101': (c, w, h, r) => { // fire
    c.fillStyle = grad(c, 0, h, ['#3d1230', '#b23a34', '#f8a13f', '#ffdf8a']); c.fillRect(0, 0, w, h);
    glow(c, w * 0.5, h * 0.72, w * 0.62, 'rgba(255,214,120,.8)', 'rgba(255,120,50,0)');
    c.fillStyle = '#fff0b5'; c.beginPath(); c.arc(w * 0.5, h * 0.72, w * 0.17, 0, 7); c.fill();
    for (let i = 0; i < 9; i++) cloud(c, r() * w, r() * h * 0.7, w * 0.2, i % 2 ? 'rgba(92,20,48,.38)' : 'rgba(255,150,80,.26)', r);
  },
  '110': (c, w, h, r) => { // lake
    c.fillStyle = grad(c, 0, h, ['#27265a', '#8a6aa6', '#f1b6ac', '#f9dcc0']); c.fillRect(0, 0, w, h);
    stars(c, w, h * 0.45, 70, r);
    glow(c, w * 0.26, h * 0.24, w * 0.3, 'rgba(255,240,224,.55)', 'rgba(255,220,220,0)');
    c.fillStyle = '#fff4e2'; c.beginPath(); c.arc(w * 0.26, h * 0.24, w * 0.075, 0, 7); c.fill();
    ridge(c, w, h, h * 0.94, h * 0.13, '#8f7199', r, 0.4);
  },
};

const water = (c: Ctx, w: number, h: number, y: number, r: () => number, n: number, amp: number, light: string) => {
  // reflect what is already painted above the shore
  c.save(); c.globalAlpha = 0.72; c.translate(0, y * 2); c.scale(1, -1); c.drawImage(c.canvas, 0, y - (h - y), w, h - y, 0, y - (h - y), w, h - y); c.restore();
  c.fillStyle = 'rgba(16,44,66,.36)'; c.fillRect(0, y, w, h - y);
  for (let i = 0; i < n; i++) {
    const d = r(), yy = y + (h - y) * d * d, len = w * (0.05 + d * 0.25);
    c.strokeStyle = light; c.globalAlpha = 0.12 + r() * 0.4; c.lineWidth = 1 + d * 3.4;
    const x = r() * w; c.beginPath(); c.moveTo(x - len, yy); c.quadraticCurveTo(x, yy - amp * d, x + len, yy); c.stroke();
  }
  c.globalAlpha = 1;
};

const GROUND: Record<string, (c: Ctx, w: number, h: number, y: number, r: () => number) => void> = {
  '111': (c, w, h, y) => { // heaven: a lit terrace
    c.fillStyle = grad(c, y, h, ['#cdb98a', '#7d7a80', '#3f4760']); c.fillRect(0, y, w, h - y);
    c.strokeStyle = 'rgba(40,40,62,.4)'; c.lineWidth = 2;
    for (let i = -9; i <= 9; i++) { c.beginPath(); c.moveTo(w * 0.5 + i * w * 0.07, y); c.lineTo(w * 0.5 + i * w * 0.36, h); c.stroke(); }
    for (let i = 1; i < 9; i++) { const yy = y + (h - y) * (i / 9) ** 2; c.beginPath(); c.moveTo(0, yy); c.lineTo(w, yy); c.stroke(); }
    for (const [x, s] of [[0.03, 1], [0.97, 1], [0.17, 0.62], [0.83, 0.62]]) {
      const pw = w * 0.085 * s, top = y - h * 0.52 * s;
      const g = c.createLinearGradient(w * x - pw, 0, w * x + pw, 0); g.addColorStop(0, '#6c6271'); g.addColorStop(0.4, '#efe0bd'); g.addColorStop(1, '#5a5468');
      c.fillStyle = g; c.fillRect(w * x - pw / 1.3, top, pw * 1.54, y + h * 0.05 * s - top); c.fillRect(w * x - pw, top - h * 0.018 * s, pw * 2, h * 0.026 * s); c.fillRect(w * x - pw, y + h * 0.035 * s, pw * 2, h * 0.022 * s);
    }
  },
  '000': (c, w, h, y, r) => { // earth: ploughed fields
    c.fillStyle = grad(c, y, h, ['#a98350', '#6d4a34', '#2f2226']); c.fillRect(0, y, w, h - y);
    for (let i = -16; i <= 16; i++) { c.fillStyle = i % 2 ? 'rgba(48,30,28,.42)' : 'rgba(226,176,104,.2)'; c.beginPath(); c.moveTo(w * 0.55 + i * w * 0.028, y); c.lineTo(w * 0.55 + (i + 1) * w * 0.028, y); c.lineTo(w * 0.55 + (i + 1) * w * 0.17, h); c.lineTo(w * 0.55 + i * w * 0.17, h); c.fill(); }
    for (let i = 0; i < 26; i++) { const x = r() * w; c.fillStyle = '#5c4038'; c.beginPath(); c.ellipse(x, y + 1, w * 0.02 + r() * w * 0.03, h * 0.012 + r() * h * 0.014, 0, 0, 7); c.fill(); }
  },
  '100': (c, w, h, y, r) => { // thunder is wood in spring: a forest
    for (let l = 0; l < 3; l++) {
      const col = ['#4d6b66', '#2c4a47', '#142a2b'][l], base = y + (h - y) * [0.05, 0.2, 0.55][l];
      c.fillStyle = col; c.fillRect(0, base, w, h - base);
      for (let i = 0; i < [16, 10, 5][l]; i++) {
        let x = r() * w; if (l === 2) x = i % 2 ? w * (0.86 + r() * 0.16) : w * (r() * 0.14);
        const s = h * [0.17, 0.27, 0.46][l] * (0.8 + r() * 0.4), tw = s * 0.05;
        c.fillStyle = col; c.fillRect(x - tw / 2, base - s, tw, s + 4);
        for (let k = 0; k < 6; k++) { const yy = base - s + k * s * 0.13, ww = s * (0.07 + k * 0.038); c.beginPath(); c.moveTo(x, yy - s * 0.13); c.lineTo(x + ww, yy + s * 0.08); c.lineTo(x - ww, yy + s * 0.08); c.fill(); }
      }
    }
  },
  '010': (c, w, h, y, r) => { // water: a running river
    water(c, w, h, y, r, 120, h * 0.02, '#cfe9ee');
    for (let i = 0; i < 9; i++) { const d = r(), x = i % 2 ? w * (0.82 + r() * 0.2) : w * r() * 0.16, yy = y + (h - y) * (0.1 + d * 0.85); c.fillStyle = '#1d2c38'; c.beginPath(); c.ellipse(x, yy, w * (0.05 + d * 0.09), h * (0.012 + d * 0.025), 0, 0, 7); c.fill(); c.fillStyle = 'rgba(190,220,226,.35)'; c.beginPath(); c.ellipse(x - w * 0.012, yy - h * 0.008, w * (0.03 + d * 0.05), h * 0.007, 0, 0, 7); c.fill(); }
  },
  '001': (c, w, h, y, r) => { // mountain: a rock ledge
    ridge(c, w, h, y + (h - y) * 0.12, h * 0.1, grad(c, y, h, ['#6f7a80', '#3a444e']), r);
    ridge(c, w, h, y + (h - y) * 0.5, h * 0.07, grad(c, y, h, ['#4c5660', '#1c232d']), r, 0.7);
    for (let i = 0; i < 60; i++) { const x = r() * w, yy = y + (h - y) * (0.35 + r() * 0.65); c.strokeStyle = r() < 0.5 ? 'rgba(200,214,216,.16)' : 'rgba(8,12,20,.4)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, yy); c.lineTo(x + w * (r() - 0.3) * 0.12, yy + h * 0.02); c.stroke(); }
  },
  '011': (c, w, h, y, r) => { // wind is also wood: bamboo and long grass
    c.fillStyle = grad(c, y, h, ['#7fa06c', '#38593f', '#152a22']); c.fillRect(0, y, w, h - y);
    for (let i = 0; i < 13; i++) {
      const left = i % 2 === 0, x = left ? w * r() * 0.2 : w * (0.8 + r() * 0.2), bw = w * (0.012 + r() * 0.014), lean = w * (0.03 + r() * 0.05);
      c.strokeStyle = r() < 0.5 ? '#2f5a3b' : '#4d7d47'; c.lineWidth = bw; c.beginPath(); c.moveTo(x, h); c.quadraticCurveTo(x, h * 0.5, x + lean, 0); c.stroke();
      c.fillStyle = r() < 0.5 ? '#3f7446' : '#75a058';
      for (let k = 0; k < 13; k++) { c.save(); c.translate(x + lean * r(), r() * h * 0.66); c.rotate((r() - 0.3) * 1.2); c.beginPath(); c.ellipse(w * 0.04, 0, w * 0.05, w * 0.008, 0, 0, 7); c.fill(); c.restore(); }
    }
    for (let i = 0; i < 260; i++) { const d = r(), x = r() * w, yy = y + (h - y) * d * 1.05, s = h * (0.02 + d * 0.06); c.strokeStyle = ['#a9c47c', '#5d8a57', '#2b4d38'][i % 3]; c.lineWidth = 1.5 + d * 2; c.beginPath(); c.moveTo(x, yy); c.quadraticCurveTo(x, yy - s * 0.6, x + s * 0.5, yy - s); c.stroke(); }
  },
  '101': (c, w, h, y, r) => { // fire: a lantern-lit town
    for (let l = 0; l < 3; l++) {
      const base = y + (h - y) * [0.08, 0.28, 0.62][l], n = [9, 6, 4][l];
      for (let i = 0; i <= n; i++) {
        const bw = (w / n) * 0.98, x = i * (w / n) - bw * 0.5, bh = h * [0.09, 0.14, 0.21][l] * (0.75 + r() * 0.5);
        c.fillStyle = ['#5a3547', '#3b2439', '#1f1528'][l]; c.fillRect(x, base - bh, bw * 0.9, bh + h);
        c.fillStyle = ['#432739', '#2a1a2d', '#120d1b'][l]; c.beginPath(); c.moveTo(x - bw * 0.12, base - bh); c.quadraticCurveTo(x + bw * 0.45, base - bh - bh * 0.42, x + bw * 1.02, base - bh); c.lineTo(x + bw * 0.94, base - bh + bh * 0.07); c.lineTo(x - bw * 0.04, base - bh + bh * 0.07); c.fill();
        for (let k = 0; k < 3; k++) if (r() < 0.75) { const xx = x + bw * (0.12 + k * 0.26), yy = base - bh * 0.7; glow(c, xx + bw * 0.07, yy + bh * 0.13, bw * 0.3, 'rgba(255,170,70,.42)', 'rgba(255,120,40,0)'); c.fillStyle = '#ffc767'; c.fillRect(xx, yy, bw * 0.14, bh * 0.28); }
      }
    }
    c.fillStyle = grad(c, y + (h - y) * 0.72, h, ['rgba(24,16,30,0)', '#140e1a']); c.fillRect(0, y, w, h - y);
  },
  '110': (c, w, h, y, r) => { // lake: still water and lilies
    water(c, w, h, y, r, 34, h * 0.004, '#fff0e4');
    for (let i = 0; i < 24; i++) { const d = 0.15 + r() * 0.85, x = r() * w, yy = y + (h - y) * d, s = w * 0.07 * d; c.fillStyle = r() < 0.5 ? '#3f7567' : '#5b947a'; c.beginPath(); c.ellipse(x, yy, s, s * 0.3, 0, 0.3, 6); c.lineTo(x, yy); c.fill(); if (r() < 0.4) { c.fillStyle = '#ffc9d3'; for (let k = 0; k < 5; k++) { c.beginPath(); c.ellipse(x + (k - 2) * s * 0.13, yy - s * 0.26, s * 0.1, s * 0.24, (k - 2) * 0.35, 0, 7); c.fill(); } } }
  },
};

/** How each trigram keeps moving once the swarm has formed it. */
export const MOTION: Record<string, 'still' | 'wave' | 'sway' | 'flicker' | 'flash'> = {
  '111': 'still', '000': 'still', '100': 'flash', '010': 'wave', '001': 'still', '011': 'sway', '101': 'flicker', '110': 'wave',
};
export const HORIZON = 0.58;

export function paintScene(ctx: Ctx, w: number, h: number, gate: number): void {
  const bits = gateOf(gate).bits;
  const r = rand(gate);
  const y = h * HORIZON;
  ctx.save();
  SKY[bits.slice(3)](ctx, w, y, r);
  GROUND[bits.slice(0, 3)](ctx, w, h, y, r);
  // air between the sky and the ground
  const g = ctx.createLinearGradient(0, y - h * 0.1, 0, y + h * 0.1);
  g.addColorStop(0, 'rgba(255,240,220,0)'); g.addColorStop(0.5, 'rgba(255,240,220,.16)'); g.addColorStop(1, 'rgba(255,240,220,0)');
  ctx.fillStyle = g; ctx.fillRect(0, y - h * 0.1, w, h * 0.2);
  ctx.restore();
}
