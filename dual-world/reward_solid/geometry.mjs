// Dodeca–icosa compound board. Replaces ReWARD's 16x16 grid.
// Everything is derived from coordinates; no hand-written neighbor table.
//
// Cells: 12 dodecahedron faces (macro, outside) + 20 icosahedron faces (micro, inside).
// A dodecahedron face centre lies on an icosahedron vertex direction and an
// icosahedron face centre lies on a dodecahedron vertex direction (duality),
// so the two solids nest and share their neighbourhoods:
//   pentagon–pentagon : dodeca faces sharing an edge (= adjacent icosa vertices)
//   triangle–triangle : icosa faces sharing an edge
//   pentagon–triangle : the 5 icosa faces meeting at the icosa vertex under that pentagon
// "my closest understanding": dodecahedron = outer/macro, icosahedron = inner/micro (Being).

const PHI = (1 + Math.sqrt(5)) / 2;
const norm = v => { const n = Math.hypot(...v); return v.map(x => x / n); };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

function icosaVertices() {
  const v = [];
  for (const s1 of [-1, 1]) for (const s2 of [-1, 1]) {
    v.push([0, s1, s2 * PHI], [s1, s2 * PHI, 0], [s2 * PHI, 0, s1]);
  }
  return v.map(norm);
}

function icosaFaces(V) {
  const edge = Math.min(...V.slice(1).map(p => dist(V[0], p)));
  const near = (a, b) => Math.abs(dist(V[a], V[b]) - edge) < 1e-6;
  const F = [];
  for (let a = 0; a < 12; a++) for (let b = a + 1; b < 12; b++) for (let c = b + 1; c < 12; c++)
    if (near(a, b) && near(b, c) && near(a, c)) F.push([a, b, c]);
  return F; // 20
}

export function buildBoard() {
  const V = icosaVertices();
  const F = icosaFaces(V);
  const cells = [];
  V.forEach((p, i) => cells.push({ id: cells.length, solid: 'dodecahedron', kind: 'pentagon', source: i, pos: p }));
  F.forEach((f, i) => {
    const c = norm([0, 1, 2].map(k => (V[f[0]][k] + V[f[1]][k] + V[f[2]][k]) / 3));
    cells.push({ id: cells.length, solid: 'icosahedron', kind: 'triangle', source: i, verts: f, pos: c.map(x => x * 0.8) });
  });
  const N = cells.length;
  const adj = Array.from({ length: N }, () => []);
  const link = (a, b) => { if (!adj[a].includes(b)) { adj[a].push(b); adj[b].push(a); } };
  const edge = Math.min(...V.slice(1).map(p => dist(V[0], p)));
  for (let a = 0; a < 12; a++) for (let b = a + 1; b < 12; b++) if (Math.abs(dist(V[a], V[b]) - edge) < 1e-6) link(a, b);
  for (let i = 0; i < 20; i++) for (let j = i + 1; j < 20; j++) {
    const shared = F[i].filter(x => F[j].includes(x)).length;
    if (shared === 2) link(12 + i, 12 + j);
  }
  F.forEach((f, i) => f.forEach(v => link(v, 12 + i)));
  for (const a of adj) a.sort((x, y) => x - y);
  const maxDegree = Math.max(...adj.map(a => a.length));
  return Object.freeze({ cells, adj, N, maxDegree, centre: 0 });
}

export const BOARD = buildBoard();
