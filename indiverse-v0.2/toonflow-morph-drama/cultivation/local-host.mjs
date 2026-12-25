// Local-only bridge to the user's exact preserved v0.5.8 source, never a new model.
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readFile } from 'node:fs/promises';
import { CultivationSession } from './world-port.mjs';
export function createCultivationHost({ ops, sourceDir = process.env.SYNTHIA_HOME, stateDir = process.env.SYNTHIA_CULTIVATION_STATE } = {}) {
  let pending;
  async function session() {
    if (!sourceDir || !stateDir) throw new Error('Set SYNTHIA_HOME and SYNTHIA_CULTIVATION_STATE to the preserved v0.5.8 source and a dedicated local state directory.');
    if (!pending) pending = (async () => {
      const root = resolve(sourceDir), manifest = JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8'));
      if (manifest.version !== '0.5.8') throw new Error('Expected exact Synthia v0.5.8 source; no silent replacement.');
      const { FederatedSynthia } = await import(pathToFileURL(resolve(root, 'src/index.mjs')).href);
      return new CultivationSession({ organism: await FederatedSynthia.create({ persistenceDir: resolve(stateDir) }), ops });
    })().catch(err => { pending = undefined; throw err; });
    return pending;
  }
  return async function handle(operation, body = {}) {
    if (operation === 'status' && !pending) return { configured: Boolean(sourceDir && stateDir), attached: false };
    if (operation === 'start' && body.consent !== true) throw new Error('Explicit cultivation consent is required.');
    if (!['start','step','utterance','stop','status'].includes(operation)) throw new Error('Unknown cultivation operation');
    if (operation !== 'start' && !pending) throw new Error('Start cultivation explicitly first.');
    const s = await session();
    return { configured: true, ...await s[operation](body) };
  };
}
