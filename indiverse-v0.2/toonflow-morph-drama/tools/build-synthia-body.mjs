// Puts Synthia's own body, unchanged, into one file a phone's browser can run, so she can train on the phone itself.
//   SYNTHIA_HOME=/path/to/Synthia-Solo-Hover-v0.5.8 node tools/build-synthia-body.mjs
// Her source stays where it is and the file made here is ignored by git, as cultivation/README.md asks.
import { build } from 'esbuild'; // comes with tsx
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const home = process.env.SYNTHIA_HOME; if (!home) { console.error('Set SYNTHIA_HOME to the preserved Synthia-Solo-Hover-v0.5.8 folder.'); process.exit(1); }
const swarm = join(resolve(home), 'vendor/pure-synthia-v0.4.0/src/synthia/swarm'); if (!existsSync(join(swarm, 'bootstrap.mjs'))) { console.error('Her body was not found in ' + swarm); process.exit(1); }
const out = resolve(dirname(fileURLToPath(import.meta.url)), '../public/synthia'); mkdirSync(out, { recursive: true });
const r = await build({ stdin: { contents: `export { bootstrapCurrentSynthiaSwarm } from ${JSON.stringify(join(swarm, 'bootstrap.mjs'))};`, resolveDir: swarm }, bundle: true, format: 'esm', platform: 'browser', target: 'es2022', external: ['node:*'], minify: true, metafile: true, outfile: join(out, 'body.js'), logLevel: 'error' });
const file = readFileSync(join(out, 'body.js')), made = { from: 'Pure Synthia v0.4.0, inside Synthia Solo Hover v0.5.8', files: Object.keys(r.metafile.inputs).length - 1, bytes: file.length, sha256: createHash('sha256').update(file).digest('hex') };
writeFileSync(join(out, 'body.json'), JSON.stringify(made, null, 1)); console.log(made);
