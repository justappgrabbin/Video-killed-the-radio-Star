import { structure, distances, addressFeatures, gossip, disagreement, adjacencyByRadius } from "./gossip.js";
let p = 0, n = 0; const ok = (c, m) => { n++; if (c) p++; console.log(c ? "ok  " : "FAIL", m); };
const ring = (k, gates) => Array.from({ length: k }, (_, i) => ({ x: Math.cos(2 * Math.PI * i / k), y: Math.sin(2 * Math.PI * i / k), gate: gates[i % gates.length] }));
const side = k => 2 * Math.sin(Math.PI / k) * 1.05;   // radius reaches only the two ring neighbours
const P = ring(5, [1, 2, 3, 4, 5]), H6 = ring(6, [1, 2, 3, 4, 5, 6]);
const aP = adjacencyByRadius(P, side(5)), aH = adjacencyByRadius(H6, side(6));
ok(JSON.stringify(structure(aP, 0)) === "[2,1,0,2,0]" && JSON.stringify(structure(aH, 0)) === "[2,1,0,2,0]", "Badalov's tie reproduced: pentagon and hexagon units both read (2,1,0,2,0)");
const gP = gossip(P.map((_, v) => [...structure(aP, v), ...addressFeatures(P, aP, v)]), aP), gH = gossip(H6.map((_, v) => [...structure(aH, v), ...addressFeatures(H6, aH, v)]), aH);
console.log("pentagon reading", gP[0].map(x => x.toFixed(3)).join(","), "| hexagon reading", gH[0].map(x => x.toFixed(3)).join(","));
ok(gP[0].some((x, k) => Math.abs(x - gH[0][k]) > 1e-3), "with their addresses added, the two formations read differently");
ok(disagreement(gP) < 0.05 && disagreement(gH) < 0.05, "after 5 rounds of gossip every unit holds (nearly) the same reading of its formation");
const star = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }], aS = adjacencyByRadius(star, 1.05);
ok(structure(aS, 0)[4] === 1 && structure(aS, 1)[4] === 0, "the centre of a star knows it is a hub; the tips know they are not");
ok(distances(star, aS, 0)[0] === 1, "distance features computed locally");
console.log(`${p}/${n}`);
