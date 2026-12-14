// node test_reward_solid.mjs — checks each piece does what it says, on the real code.
import { BOARD } from './geometry.mjs';
import { measure, reward, progress, TASKS, HORIZON } from './env.mjs';
import { buildDataset, normalizer } from './dataset.mjs';
import { buildWithLibrary } from './library.mjs';
import { realize } from './realize.mjs';
import { existsSync, readFileSync } from 'node:fs';
let pass = 0, fail = 0; const ok = (c, m) => { console.log((c ? '  PASS ' : '  FAIL ') + m); c ? pass++ : fail++; };

ok(BOARD.N === 32 && BOARD.cells.filter(c => c.kind === 'pentagon').length === 12, 'solid: 12 dodecahedron faces + 20 icosahedron faces');
ok(BOARD.adj.slice(0, 12).every(a => a.filter(j => j < 12).length === 5 && a.filter(j => j >= 12).length === 5), 'each pentagon touches 5 pentagons and the 5 triangles at its vertex');
ok(BOARD.adj.slice(12).every(a => a.filter(j => j >= 12).length === 3 && a.filter(j => j < 12).length === 3), 'each triangle touches 3 triangles and 3 pentagons');
ok(BOARD.adj.every((a, i) => a.every(j => BOARD.adj[j].includes(i))), 'touching is mutual');
const allEmpty = new Int8Array(32), allWall = new Int8Array(32).fill(1);
ok(measure(allEmpty, 0) === 1 && measure(allWall, 0) === 0, 'regions: all floor = 1 region, all wall = 0');
ok(measure(allEmpty, 1) >= 3, `path: diameter of the whole solid = ${measure(allEmpty, 1)}`);
const s1 = allEmpty.slice(); s1[5] = 4; ok(measure(s1, 4) === 1, 'counts read the tile roles');
ok(reward(allEmpty, s1, 4, 3) > 0 && reward(s1, allEmpty, 4, 3) < 0, 'reward is positive exactly when an edit moves toward the target (Eq. 43)');
ok(progress(allEmpty, s1, 4, 1) === 1 && progress(allEmpty, allEmpty, 4, 1) === 0, 'Progress (Eq. 11)');
ok(HORIZON === 192, 'episode horizon = cells x 2 x 3 board scans');
const { records } = buildDataset({ perDomain: 30 }); const n = normalizer(records);
ok(records.every(r => r.value === measure(r.board, r.task)), 'every instruction carries the board\'s measured value');
ok(Math.abs(n.denorm(2, n.norm(2, 7)) - 7) < 1e-9, 'log min-max normalisation inverts (Eq. 40-41)');
ok(new Set(records.map(r => r.domain)).size === 5 && records.some(r => /dashboard/.test(r.text)) && records.some(r => /dungeon/.test(r.text)), 'games and apps in one dataset, each in its own words');

// library cycle with a stand-in builder that always returns a fixed board (tests the cycle, not the policy)
const LIB = { entries: {} }, fixed = s1;
const fake = { forward: () => { throw 0; } };
const r0 = (() => { const job = { task: 4, target: 0, z: new Array(64).fill(0) }; return buildWithLibrary(LIB, null, job, { text: 'x' }); });
LIB.boards = { '4:1': { name: 'seed', task: 4, target: 1, board: Array.from(fixed), uses: 0 } };
const reused = buildWithLibrary(LIB, null, { task: 4, target: 1, z: [] }, { text: 'again' });
ok(reused.from === 'reused' && LIB.boards['4:1'].uses === 1, 'library: a known build is reused after passing its own check');
LIB.boards['4:2'] = { name: 'bad', task: 4, target: 2, board: Array.from(fixed), uses: 0 };
let threw = false; try { buildWithLibrary(LIB, null, { task: 4, target: 2, z: [] }); } catch { threw = true; }
ok(threw && LIB.boards['4:2'].uses === 0, 'library: a stored build that fails its check is NOT reused (goes to construct)');
ok(LIB.entries && Object.keys(LIB.entries).length === 0, "v64's own circuit entries are untouched");

const html = realize(Array.from(s1), { id: 'dungeon', kind: 'game', terms: ['floor', 'wall', 'door', 'monster', 'treasure'] });
ok(/<svg/.test(html) && /treasure/.test(html), 'a game build becomes a playable page');

if (existsSync(new URL('./trained.json', import.meta.url))) {
  const { ReWARDModel } = await import('./model.mjs'), { Policy } = await import('./ppo.mjs');
  const T = JSON.parse(readFileSync(new URL('./trained.json', import.meta.url))); const m = ReWARDModel.load(T.model), p = new Policy().load(T.policy);
  const nm = { denorm: (k, c) => Math.expm1(c * T.norm.M[k]) };
  const [j] = m.predict(['In dungeon, there are many monsters.'], nm), [j2] = m.predict(['In dungeon, there are few monsters.'], nm);
  ok(j.task === 3 && j2.task === 3 && j.target > j2.target, `trained decoder: "many monsters" → hazard ${j.target}, "few" → ${j2.target}`);
  const L2 = { entries: {} }; const b = buildWithLibrary(L2, p, j, { domain: 'dungeon', text: 'many monsters' });
  ok(b.report.steps.some(s => s.step === 'construct') && b.report.steps.at(-1).step === 'learn', `trained builder: built hazard=${measure(Int8Array.from(b.board), 3)} for target ${j.target}, passed=${b.ok}`);
  console.log('  training result:', JSON.stringify(T.result));
}
console.log(`\n${pass} passed, ${fail} failed`); if (fail) process.exit(1);
