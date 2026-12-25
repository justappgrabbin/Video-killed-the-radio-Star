// Local-only bridge to the user's exact preserved v0.5.8 source, never a new model.
import { existsSync, realpathSync } from 'node:fs';
import * as nodeModule from 'node:module';
import { resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readFile } from 'node:fs/promises';
import { CultivationSession } from './world-port.mjs';
import { TownSession } from './town-port.mjs';
/** npm run dev uses tsx, which opens X.ts when a file asks for X.js. In her source both exist, and one hands back to the other, so
 *  it went round in a circle and she never woke. Inside her folder, a file is now opened exactly as it is written. */
function asWritten(root) {
  const home = pathToFileURL(realpathSync(root) + sep).href, given = pathToFileURL(root + sep).href;
  nodeModule.registerHooks?.({ resolve(specifier, context, next) {
    if (/^\.\.?\//.test(specifier) && (context.parentURL?.startsWith(home) || context.parentURL?.startsWith(given))) { const url = new URL(specifier, context.parentURL); if (existsSync(fileURLToPath(url))) return { url: url.href, shortCircuit: true }; }
    return next(specifier, context);
  } });
}
/** @param {{ ops?: object, townOps?: object, sourceDir?: string, stateDir?: string }} options */
export function createCultivationHost({ ops, townOps, sourceDir = process.env.SYNTHIA_HOME, stateDir = process.env.SYNTHIA_CULTIVATION_STATE } = {}) {
  let pending;
  async function session() {
    if (!sourceDir || !stateDir) throw new Error('Set SYNTHIA_HOME and SYNTHIA_CULTIVATION_STATE to the preserved v0.5.8 source and a dedicated local state directory.');
    if (!pending) pending = (async () => {
      const root = resolve(sourceDir), manifest = JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8'));
      if (manifest.version !== '0.5.8') throw new Error('Expected exact Synthia v0.5.8 source; no silent replacement.');
      asWritten(root);
      const { FederatedSynthia } = await import(pathToFileURL(resolve(root, 'src/index.mjs')).href);
      const organism = await FederatedSynthia.create({ persistenceDir: resolve(stateDir) });
      if (townOps?.open) await townOps.open();
      return { rooms: new CultivationSession({ organism, ops }), town: townOps ? new TownSession({ organism, ops: townOps }) : null }; // one body, two places to practise
    })().catch(err => { pending = undefined; throw err; });
    return pending;
  }
  return async function handle(operation, body = {}) {
    if (operation.startsWith('town-')) {
      const op = operation.slice(5), configured = Boolean(sourceDir && stateDir); if (!['start', 'act', 'speak', 'stop', 'status'].includes(op)) throw new Error('Unknown town operation');
      if (!configured) { if (op === 'status') return { configured: false, attached: false }; throw new Error('No Synthia residence is set up on this computer.'); }
      if (op === 'status' && !pending && !body.open) return { configured: true, attached: false }; // looking does not wake her
      const { town } = await session(); if (!town) throw new Error('The town is not part of this host.'); return { configured: true, ...await town[op](body) };
    }
    if (operation === 'status' && !pending) return { configured: Boolean(sourceDir && stateDir), attached: false };
    if (operation === 'start' && body.consent !== true) throw new Error('Explicit cultivation consent is required.');
    if (!['start','step','utterance','stop','status'].includes(operation)) throw new Error('Unknown cultivation operation');
    if (operation !== 'start' && !pending) throw new Error('Start cultivation explicitly first.');
    const s = (await session()).rooms;
    return { configured: true, ...await s[operation](body) };
  };
}
