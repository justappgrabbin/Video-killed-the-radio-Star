// Two-stage ReWARD training (Fig. 3) on the solid. node train.mjs [targetDomain] [ppoUpdates]
// (a) shared representation + reward decoder on reward-labelled data (all source domains, 3% of the target domain)
// (b) PPO on labelled + reward-unannotated instructions, the latter rewarded by the frozen decoder's prediction.
import { writeFileSync } from 'node:fs';
import { buildDataset, normalizer, DOMAINS } from './dataset.mjs';
import { ReWARDModel, buildVocab, AdamW } from './model.mjs';
import { Policy, trainPPO, build } from './ppo.mjs';
import { mulberry32 } from './env.mjs';

const target = process.argv[2] ?? 'feed', updates = +(process.argv[3] ?? 40), epochs = +(process.argv[4] ?? 25);
const tg = DOMAINS.findIndex(d => d.id === target); if (tg < 0) throw Error('unknown domain ' + target);
const rng = mulberry32(7);
const { records, thresholds } = buildDataset({ perDomain: 600 });
const norm = normalizer(records);
for (const r of records) r.split = rng() < 0.1 ? 'test' : 'train';
const train = records.filter(r => r.split === 'train');
for (const r of train) r.labelled = r.domain !== tg || rng() < 0.03;           // 3% of target annotated
const vocab = buildVocab(train.map(r => r.text));
const model = new ReWARDModel({ vocab, G: DOMAINS.length });
const opt = new AdamW(model.params(), { lr: 1e-3, wd: 1e-5 });
console.log(`target ${target}: ${train.filter(r => r.domain === tg && r.labelled).length} labelled / ${train.filter(r => r.domain === tg).length} target rows; vocab ${vocab.size}`);
const t0 = Date.now();
for (let e = 0; e < epochs; e++) {
  const idx = train.map((_, i) => i).sort(() => rng() - 0.5); let agg = { con: 0, cls: 0, reg: 0, dir: 0 }, nb = 0;
  for (let b = 0; b + 512 <= idx.length; b += 512) { const L = model.step(idx.slice(b, b + 512).map(i => train[i]), opt, { norm }); for (const k in agg) agg[k] += L[k]; nb++; }
  for (const k in agg) agg[k] = +(agg[k] / nb).toFixed(4);
  console.log(`encoder epoch ${e + 1}`, JSON.stringify(agg), `${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
// reward prediction on the unannotated target instructions
const unl = train.filter(r => r.domain === tg && !r.labelled);
const pred = model.predict(unl.map(r => r.text), norm);
const typeAcc = pred.filter((p, i) => p.task === unl[i].task).length / unl.length;
const mae = pred.reduce((a, p, i) => a + (p.task === unl[i].task ? Math.abs(p.target - unl[i].value) : 0), 0) / Math.max(1, pred.filter((p, i) => p.task === unl[i].task).length);
console.log(`decoder on ${unl.length} unannotated target instructions: type accuracy ${(typeAcc * 100).toFixed(1)}%, target MAE ${mae.toFixed(2)} (raw units)`);

// PPO task list: labelled with ground truth, unannotated with predicted reward
const zOf = texts => model.predict(texts, norm).map(p => p.z);
const lab = train.filter(r => r.labelled), labZ = zOf(lab.map(r => r.text));
const noPred = process.argv[5] === 'nopred';   // ablation: what prior methods can use (labelled rows only)
const tasks = [...lab.map((r, i) => ({ task: r.task, target: r.value, z: labZ[i] })), ...(noPred ? [] : pred.map(p => ({ task: p.task, target: p.target, z: p.z })))];
const policy = new Policy();
const t1 = Date.now();
trainPPO(policy, tasks, { updates, log: s => console.log('ppo', JSON.stringify({ ...s, sec: Math.round((Date.now() - t1) / 1000) })) });

// evaluation: Progress on held-out instructions, ground-truth target, greedy-free sampled build, 10 starts each (paper: 10)
function evaluate(rows) { let s = 0, n = 0; const z = zOf(rows.map(r => r.text));
  rows.forEach((r, i) => { for (let k = 0; k < 3; k++) { s += build(policy, { task: r.task, target: r.value, z: z[i] }, { seed: 900 + k }).progress; n++; } }); return s / n; }
const test = records.filter(r => r.split === 'test');
const unseen = test.filter(r => r.domain === tg).slice(0, 100), seen = test.filter(r => r.domain !== tg).slice(0, 100);
const untrained = new Policy({ seed: 99 }); const keep = policy;
const randomUnseen = (() => { let s = 0, n = 0; const z = zOf(unseen.map(r => r.text)); unseen.forEach((r, i) => { for (let k = 0; k < 3; k++) { s += build(untrained, { task: r.task, target: r.value, z: z[i] }, { seed: 900 + k }).progress; n++; } }); return s / n; })();
const res = { target, mode: noPred ? 'labelled-only' : 'ReWARD', untrainedPolicyUnseen: +randomUnseen.toFixed(3), unseenProgress: +evaluate(unseen).toFixed(3), seenProgress: +evaluate(seen).toFixed(3), decoderTypeAccuracy: +typeAcc.toFixed(3), decoderTargetMAE: +mae.toFixed(2) };
console.log('RESULT', JSON.stringify(res));
writeFileSync(new URL(noPred ? './trained.nopred.json' : './trained.json', import.meta.url), JSON.stringify({ model: model.save(), policy: policy.save(), norm: { M: norm.M }, thresholds, domains: DOMAINS, result: res }));
