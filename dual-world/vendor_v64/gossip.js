// gossip.js — how every unit comes to know what the WHOLE swarm has become, using only its neighbours.
// After Badalov (2026, UMD thesis): local features + repeated neighbour averaging ("gossip"), no coordinator, no map.
// Pure version: no trained network. Each unit computes a local fingerprint, then averages with its neighbours for a few
// rounds; every unit ends with (nearly) the same reading of the formation. Badalov's known limit — rings of 5+ look the
// same from inside — is answered with what his robots lacked: each unit's own ADDRESS (its scalar promises) and the
// channels it shares (its vector promises): bits XOR'd across bonds.
// Note (checked): plain neighbour averaging converges to a DEGREE-weighted mean on irregular graphs, not the exact mean.

/** Badalov's 5 structural features for unit v: δ degree, λ unlinked neighbour pairs, γ linked pairs, ρ new two-hop
 *  reach, η hub (δ≥3 and λ>γ). adj: array of Sets. */
export function structure(adj, v) {
  const N = [...adj[v]], d = N.length; let lam = 0, gam = 0;
  for (let a = 0; a < d; a++) for (let b = a + 1; b < d; b++) adj[N[a]].has(N[b]) ? gam++ : lam++;
  const two = new Set(); for (const j of N) for (const k of adj[j]) if (k !== v && !adj[v].has(k)) two.add(k);
  return [d, lam, gam, two.size, d >= 3 && lam > gam ? 1 : 0];
}
/** distance features: mean, min, max, std of neighbour distances, and degree */
export function distances(units, adj, v) {
  const ds = [...adj[v]].map(j => Math.hypot(units[j].x - units[v].x, units[j].y - units[v].y));
  if (!ds.length) return [0, 0, 0, 0, 0];
  const m = ds.reduce((a, b) => a + b, 0) / ds.length;
  return [m, Math.min(...ds), Math.max(...ds), Math.sqrt(ds.reduce((a, b) => a + (b - m) ** 2, 0) / ds.length), ds.length];
}
const bits = g => (g ?? 0).toString(2).split("").filter(c => c === "1").length;
/** address features (what Badalov's robots could not see): own gate bits set, mean XOR distance to neighbours' gates,
 *  share of bonds that are real channels (needs isChannel(gA,gB)) */
export function addressFeatures(units, adj, v, isChannel = () => false) {
  const N = [...adj[v]], g = units[v].bin ?? units[v].gate ?? 0;
  const xor = N.map(j => bits(g ^ (units[j].bin ?? units[j].gate ?? 0)));
  return [bits(g) / 6, xor.length ? xor.reduce((a, b) => a + b, 0) / xor.length / 6 : 0, N.length ? N.filter(j => isChannel(units[v].gate, units[j].gate)).length / N.length : 0];
}
/** local fingerprint of every unit, then `rounds` of gossip: h ← (h + Σ neighbours) / (1 + degree) */
export function gossip(features, adj, rounds = 5) {
  let H = features.map(f => f.slice());
  for (let r = 0; r < rounds; r++) H = H.map((h, v) => { const N = [...adj[v]]; return h.map((x, k) => (x + N.reduce((a, j) => a + H[j][k], 0)) / (1 + N.length)); });
  return H;
}
/** how much the units agree (0 = everyone holds the same reading) */
export const disagreement = H => { const m = H[0].map((_, k) => H.reduce((a, h) => a + h[k], 0) / H.length); return Math.max(...H.map(h => Math.hypot(...h.map((x, k) => x - m[k])))); };
export const adjacencyByRadius = (units, r) => units.map((u, i) => new Set(units.map((w, j) => j).filter(j => j !== i && Math.hypot(units[j].x - u.x, units[j].y - u.y) <= r)));

// ── five dimensions ─────────────────────────────────────────────────────────────────────────────────────────────────
// Each particle carries one hexagram (6 bits) per contributing dimension: M Movement, E Evolution, B Being, D Design.
// Space is NOT given its own bits: it is read from the interplay of the four (JUT: Space "exists through the interplay of
// the other four … has no substance"). The relations come from the source's own square ("When 2 becomes 4", p.114):
//   edges   — Speed E–D (top), Force B–M (bottom), Material E–B (left), Position D–M (right)
//   centre  — Personality/Space, reached only by the diagonals E–M and D–B
// Every relation between two dimensions is computed in bits (XOR = which lines differ), so it is itself a hexagram.
export const DIMS = ["M", "E", "B", "D"];
export const EDGES = { Speed: ["E", "D"], Force: ["B", "M"], Material: ["E", "B"], Position: ["D", "M"] };
export const DIAGONALS = [["E", "M"], ["D", "B"]];
const frac = x => bits(x) / 6;
/** one particle, read through all five: own bits per dimension, the four edge relations, and Space from the diagonals */
export function fiveFold(u) {
  const own = DIMS.map(d => frac(u[d])), edge = Object.values(EDGES).map(([a, b]) => frac(u[a] ^ u[b]));
  const [d1, d2] = DIAGONALS.map(([a, b]) => u[a] ^ u[b]);
  return { own, edge, space: [frac(d1), frac(d2), frac(d1 ^ d2)] };   // Space = the two diagonals and how they meet
}
/** what each dimension sees of its neighbours: mean XOR (in that dimension's own bits) across bonds */
export function perDimension(units, adj, v) {
  const N = [...adj[v]];
  return DIMS.map(d => N.length ? N.reduce((a, j) => a + frac(units[v][d] ^ units[j][d]), 0) / N.length : 0);
}
/** full local fingerprint across five dimensions + Badalov structure, then gossip. Returns per-unit readings and the
 *  swarm's agreed reading split back into its named parts. */
export function gossip5(units, adj, rounds = "auto", { tol = 0.05, max = 200 } = {}) {   // auto: keep gossiping until the units agree (a long, thin swarm needs more rounds than Badalov's small ones)
  const F = units.map((u, v) => { const f = fiveFold(u); return [...structure(adj, v), ...f.own, ...perDimension(units, adj, v), ...f.edge, ...f.space]; });
  let H = F; if (rounds === "auto") { let k = 0; do { H = gossip(H, adj, 1); k++; } while (disagreement(H) > tol && k < max); } else H = gossip(F, adj, rounds);
  const r = H[0];
  const named = { structure: r.slice(0, 5), own: Object.fromEntries(DIMS.map((d, i) => [d, r[5 + i]])), seen: Object.fromEntries(DIMS.map((d, i) => [d, r[9 + i]])),
    edges: Object.fromEntries(Object.keys(EDGES).map((k, i) => [k, r[13 + i]])), space: { diagonalEM: r[17], diagonalDB: r[18], meeting: r[19] } };
  return { H, reading: named };
}
