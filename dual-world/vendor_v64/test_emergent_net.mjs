import { readFileSync } from "fs"; import { EmergentNet, channelsBetween, loadChannels } from "./emergent_net.js";
const rules = JSON.parse(readFileSync("bhantugh_rules.json", "utf8")), CH = loadChannels(rules);
let p = 0, n = 0; const ok = (c, m) => { n++; if (c) p++; console.log(c ? "ok  " : "FAIL", m); };
ok(CH.size === 36, "36 channels loaded");
const U = [
  { gate: 63, line: 1, color: 2, tone: 3, base: 1, dimension: "Movement" },   // 0
  { gate: 4, line: 4, color: 5, tone: 1, base: 5, dimension: "Being" },       // 1  63-4 Logic; line 1/4 harmony; color 2/5 harmony; base 1/5 mirror
  { gate: 17, line: 2, color: 1, tone: 2, base: 2, dimension: "Design" },     // 2
  { gate: 2, line: 6, color: 6, tone: 5, base: 3, dimension: "Evolution" },   // 3  nothing in common with 0 at any level
];
const c01 = channelsBetween(CH, U[0], U[1]).map(c => c.level), c03 = channelsBetween(CH, U[0], U[3]);
console.log("0-1 channels at:", c01.join(", "), "| 0-3:", c03.length);
ok(c01.includes("gate") && c01.includes("line") && c01.includes("color") && c01.includes("base"), "63-4 connect at the gate (Logic) AND at line, color and base");
ok(c03.length === 0, "units with no channel at any level cannot connect");
const net = new EmergentNet(U, rules);
for (let t = 0; t < 300; t++) net.step({ 0: 1, 1: 1, 3: 1 });   // 0, 1 and 3 all fire together, the whole time
const nets = net.nets(); console.log(JSON.stringify(nets));
ok(nets.length === 1 && nets[0].units.sort().join() === "0,1" && nets[0].channels.includes("Logic"), "a net grew between 0 and 1 through their channels, named Logic");
ok(![...net.syn.values()].some(s => (s.i === 0 || s.i === 1) && s.j === 3), "3 fired with them 300 times and never wired: no channel, no synapse");
for (let t = 0; t < 800; t++) net.step({}); ok(net.nets().length === 0, "left unused, the net fades (decay)");
const colorOnly = new EmergentNet(U, rules, { levels: ["color"] }); ok([...colorOnly.syn.values()].every(s => s.level === "color"), "nets can be grown at one level only (here: colour)");
console.log(`${p}/${n}`);
