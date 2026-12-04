import { CENTERS, CHANNELS, CODON, body, senses, composite, pull, Organizer } from "./centers.mjs";
const all = Object.values(CENTERS).flat();
console.log("centers", Object.keys(CENTERS).length, "gates", all.length, "unique", new Set(all).size,
  "channels", CHANNELS.length, "codon gates", Object.values(CODON).flat().length);
// seeded agents: 8 activations each
let s = 7; const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
const agents = Array.from({ length: 12 }, (_, i) => {
  const acts = Array.from({ length: 8 }, () => ({ gate: 1 + Math.floor(rnd() * 64), tone: 1 + Math.floor(rnd() * 6) }));
  const b = body(acts.map(a => a.gate)); return { id: "a" + i, acts, body: b };
});
const a0 = agents[0];
console.log("a0 defined", [...a0.body.defined], "open", a0.body.open.length, "hanging", a0.body.hanging);
console.log("a0 senses", senses(a0.acts, a0.body).map(x => `${x.sense}x${x.strength}${x.steady ? " steady" : ""}`).join(", "));
console.log("a0~a1", composite(a0.body, agents[1].body).map(r => r.channel[2] + ":" + r.kind).join(", ") || "none");
const org = new Organizer(agents); let cl;
for (let t = 0; t < 6; t++) cl = org.step();
for (const c of cl.filter(c => c.members.length > 1))
  console.log("cluster", c.members.join("+"), "defines", [...c.body.defined].join(","), "open", c.body.open.join(","));
console.log("solo", cl.filter(c => c.members.length === 1).length);
