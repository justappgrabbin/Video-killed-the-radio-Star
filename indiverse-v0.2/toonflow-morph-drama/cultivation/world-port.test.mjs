import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCultivationHost } from './local-host.mjs';

// Load the actual TypeScript world implementation without downloading build dependencies.
registerHooks({
  resolve(specifier, context, nextResolve) {
    try { return nextResolve(specifier, context); }
    catch (error) {
      if (!specifier.startsWith('.')) throw error;
      for (const ext of ['.ts', '.js', '.mjs']) {
        try { return nextResolve(specifier + ext, context); } catch {}
      }
      throw error;
    }
  },
  load(url, context, nextLoad) {
    if (url.endsWith('.json')) return { format:'module', source:'export default ' + readFileSync(fileURLToPath(url), 'utf8'), shortCircuit:true };
    return nextLoad(url, context);
  }
});
const ops = await import('../src/interactive/world.ts');
const sourceDir = process.env.SYNTHIA_HOME;
const actor = (id, name, gate) => ({ id, name, gate, room:'scene', motivation:'practice', trust:0, tension:0 });
const world = {version:1,title:'Practice',seed:81,gate:6,line:4, rooms:[{id:'scene',name:'Classroom'},{id:'quiet',name:'Quiet room'}], actors:{lead:actor('lead','Synthia',6),other:actor('other','Human companion',59)},objects:[{id:'book',name:'book',parent:'scene',portable:true}],quest:{object:'book',recipient:'other',done:false},turn:0,history:[]};

test('native donor body + actual INDIVERSE transitions, real words, consent, checkpoint', async () => {
  assert.ok(sourceDir, 'Set SYNTHIA_HOME to the preserved v0.5.8 source');
  const stateDir = await mkdtemp(join(tmpdir(),'indiverse-body-'));
  try {
    const host = createCultivationHost({ ops, sourceDir, stateDir });
    assert.equal((await host('status')).attached,false);
    await assert.rejects(host('start',{world}), /consent/);
    await assert.rejects(host('step', {turn:0}), /explicitly/);
    const initial = await host('start',{world,consent:true});
    assert.equal(initial.attached,true);
    assert.ok(initial.processes >= 47, JSON.stringify(initial));
    assert.ok(initial.physiology.felt);
    await assert.rejects(host('step',{turn:0,action:{actor:'lead',verb:'talk',target:'other'}}),/real utterance/);
    const first = await host('step',{turn:0,action:{actor:'lead',verb:'get',target:'book'}});
    assert.equal(first.world.world.objects[0].parent,'lead');
    assert.ok(ops.verifyRecipe(first.recipe));
    assert.equal(first.nourishment.umami,0.5);
    assert.equal(first.worldPort.eventCount,initial.worldPort.eventCount+1);
    await assert.rejects(host('step',{turn:0,action:{actor:'lead',verb:'give',target:'book'}}),/Stale/);
    const next = await host('utterance',{turn:1,text:'Hello. Would you like to share the book?'});
    assert.equal(next.world.world.turn,2);
    assert.ok(next.world.world.history[1].includes('Would you like to share'));
    assert.ok(next.physiology.metrics.observationCount > initial.physiology.metrics.observationCount);
    const final = await host('step',{turn:2,action:{actor:'lead',verb:'give',target:'book'}});
    assert.equal(final.world.world.quest.done,true);
    assert.equal(final.nourishment.umami,1);
    assert.equal(final.world.recipes.length,2);
    const stopped = await host('stop');
    assert.equal(stopped.attached,false);
    const resumed = await host('start',{world,consent:true});
    assert.equal(resumed.world.world.turn,3);
    assert.deepEqual(resumed.identity,initial.identity);
    assert.equal(resumed.world.recipes.length,2);
    // A new host opens the persisted state instead of replacing the body or returning to turn zero.
    await host('stop');
    const restored = await createCultivationHost({ops,sourceDir,stateDir})('start',{world,consent:true});
    assert.equal(restored.world.world.turn,3);
    assert.deepEqual(restored.identity,initial.identity);
    console.log('Native body processes:', initial.processes, 'verified recipes:', restored.world.recipes.length);
  } finally { await rm(stateDir,{recursive:true,force:true}); }
});
