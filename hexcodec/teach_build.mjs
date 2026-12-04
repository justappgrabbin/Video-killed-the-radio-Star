// teach_build.mjs — the teaching loop: show the swarm pictures with words, it learns them by place; ask it to
// build by words, and it builds from what it remembers (no outside picture to copy at build time).
//   teach(picture, words, mask?) : the swarm paints the picture (learning by place, as in swarm_art), and keeps a
//                                  RECOLLECTION under each word: the Space-level layout (coarse colours) and, if a
//                                  mask is given, where the thing is (so parts can be combined later)
//   build(words)                 : the recollections are laid together, first word underneath, later words on top
//                                  where they were; that combined recollection is the swarm's own guide, and the
//                                  particles paint it, starting from the colour rules they remembered by place
//   unknown words                : it cannot build what it has never been shown. It says so, and (optionally) asks a
//                                  teacher; the teacher's words alone give no picture, so it still needs to be shown
import { paint, PlaceMemory } from "./swarm_art.mjs";

const CELL = 4;   // recollection resolution (Space level): one colour per 4x4 area

export class Teacher {
  constructor(W, H) { this.W = W; this.H = H; this.memory = new PlaceMemory(); this.recall = new Map(); }
  teach(picture, words, mask = null) {
    const { W, H } = this, before = this.memory.entries.length;
    const r = paint(picture, W, H, { memory: this.memory });
    for (let i = before; i < this.memory.entries.length; i++) for (const w of words) this.memory.entries[i].fp["word:" + w] = 3;
    const cw = W / CELL, ch = H / CELL, layout = [], where = [];
    for (let cy = 0; cy < ch; cy++) { const row = [], mrow = [];
      for (let cx = 0; cx < cw; cx++) { let s = [0, 0, 0], n = 0, m = 0;
        for (let y = cy * CELL; y < (cy + 1) * CELL; y++) for (let x = cx * CELL; x < (cx + 1) * CELL; x++) { for (let k = 0; k < 3; k++) s[k] += picture[y][x][k]; n++; if (!mask || mask[y][x]) m++; }
        row.push(s.map(v => v / n)); mrow.push(m / n); }
      layout.push(row); where.push(mrow); }
    for (const w of words) this.recall.set(w, { layout, where });
    return { learned: this.memory.entries.length - before, psnr: r.curve.at(-1)?.psnr };
  }
  knows(w) { return this.recall.has(w); }
  build(words) {
    const unknown = words.filter(w => !this.knows(w));
    if (unknown.length) return { ok: false, unknown, say: `I have not been shown ${unknown.join(", ")} yet. Show me a picture of it and tell me what it is.` };
    const { W, H } = this, guide = Array.from({ length: H }, () => Array.from({ length: W }, () => [0, 0, 0]));
    for (const w of words) { const { layout, where } = this.recall.get(w);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL), a = where[cy][cx];
        if (a > 0) guide[y][x] = guide[y][x].map((v, k) => v + (layout[cy][cx][k] - v) * a); } }
    const r = paint(guide, W, H, { memory: this.memory, recallStart: true, words });
    return { ok: true, picture: r.canvas, guide };
  }
}
