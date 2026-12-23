// Runs the voices away from the picture, so making speech never makes the swarm stutter.
import * as ort from 'onnxruntime-web/wasm';
import { phonemize } from 'phonemizer';
import { speakWith, type Maker, type Session, type VoiceName } from './kitten';

export type Ask = { kind: 'open'; base: string } | { kind: 'say'; id: number; text: string; voice: VoiceName; speed: number };
export type Reply = { kind: 'got'; bytes: number; of: number } | { kind: 'open' } | { kind: 'failed'; why: string } | { kind: 'said'; id: number; audio: Float32Array | null };
const me = self as unknown as { postMessage(m: Reply, t?: Transferable[]): void; onmessage: ((e: MessageEvent<Ask>) => void) | null };
const PARTS: Array<[string, number]> = [['ort.wasm', 11246032], ['kitten.onnx', 24369971], ['voices.bin', 3276800]], ALL = PARTS.reduce((n, p) => n + p[1], 0);

let session: Session | null = null, styles = new Float32Array(), got = 0, queue: Promise<unknown> = Promise.resolve();
async function part(base: string, name: string, size: number): Promise<ArrayBuffer> {
  const url = base + name, shelf = await caches.open('voices-1').catch(() => null), had = await shelf?.match(url).catch(() => undefined);
  if (had) { got += size; me.postMessage({ kind: 'got', bytes: got, of: ALL }); return had.arrayBuffer(); }
  const r = await fetch(url); if (!r.ok || !r.body) throw new Error(`${name}: ${r.status}`);
  const out = new Uint8Array(size), reader = r.body.getReader(); let at = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; if (at + value.length > size) throw new Error(`${name} is not the size it should be`); out.set(value, at); at += value.length; got += value.length; me.postMessage({ kind: 'got', bytes: got, of: ALL }); }
  if (at !== size) throw new Error(`${name} stopped early`);
  await shelf?.put(url, new Response(out.slice())).catch(() => undefined); return out.buffer;
}
async function open(base: string): Promise<void> {
  got = 0; const [wasm, model, voices] = await Promise.all(PARTS.map(([n, s]) => part(base, n, s)));
  ort.env.wasm.numThreads = 1; ort.env.wasm.wasmBinary = wasm; ort.env.wasm.wasmPaths = { mjs: `${base}ort-glue.js`, wasm: `${base}ort.wasm` };
  session = (await ort.InferenceSession.create(new Uint8Array(model), { executionProviders: ['wasm'] })) as unknown as Session; styles = new Float32Array(voices);
}
const maker: Maker = { Tensor: ort.Tensor as unknown as Maker['Tensor'], espeak: phonemize as Maker['espeak'] };
me.onmessage = ({ data: a }) => {
  if (a.kind === 'open') void open(a.base).then(() => me.postMessage({ kind: 'open' }), (e: unknown) => me.postMessage({ kind: 'failed', why: String(e) }));
  else queue = queue.then(async () => { try { const x = await speakWith(session as Session, maker, styles, a.text, a.voice, a.speed); me.postMessage({ kind: 'said', id: a.id, audio: x }, [x.buffer]); } catch { me.postMessage({ kind: 'said', id: a.id, audio: null }); } });
};
