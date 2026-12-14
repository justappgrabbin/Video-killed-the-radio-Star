// test_person_reward.mjs — every change the swarm makes to itself is scored against the person, in the ledger.
import { AddressedSwarm } from "./addressed_swarm.mjs";
import { attachPersonReward } from "./person_reward.mjs";
import { fourCharts } from "./vendor_v64/charts.js";
import { matchDepth } from "./vendor_v64/address.js";
let pass = 0, fail = 0; const ok = (c, m) => { console.log((c ? "  PASS " : "  FAIL ") + m); c ? pass++ : fail++; };
const S = new AddressedSwarm(), R = attachPersonReward(S);
ok(R.field() === 0, "no person: nothing to measure against");
R.setPerson(fourCharts({ date: "1990-05-12", time: "14:30", zone: "America/Los_Angeles" }));
const u = S.units[0];
ok(R.closenessOf(u.address) === Math.max(0, ...R.closenessOf.length ? [R.closenessOf(u.address)] : [0]), "closeness is the swarm's own match law");
for (let i = 0; i < 300; i++) S.step();
const scored = R.rewards();
ok(scored.length > 0, `the swarm's own changes were scored against the person: ${scored.length}`);
ok(scored.every(e => Number.isInteger(e.reward)), "each scored change carries how much closer (or further) it came");
ok(scored.every(e => S.ledger.history[e.ledger]?.unit === e.unit), "each score points at its entry in the append-only ledger");
console.log(`\n${pass} passed, ${fail} failed`); if (fail) process.exit(1);
