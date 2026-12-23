// Kitten TTS Nano 0.8 (KittenML, Apache 2.0) in plain steps, after kittentts/onnx_model.py: the text is split into
// sentences, espeak writes each as sounds, the sounds become numbers, and a 24 MB network speaks them at 24 kHz.
export const VOICES = ['Bella', 'Jasper', 'Luna', 'Bruno', 'Rosie', 'Hugo', 'Kiki', 'Leo'] as const;
export type VoiceName = (typeof VOICES)[number];
export const RATE = 24000;
/** How fast each voice speaks when asked for normal speed (config.json, speed_priors). */
const PRIOR: Record<VoiceName, number> = { Bella: 0.8, Jasper: 0.8, Luna: 0.8, Bruno: 0.8, Rosie: 0.8, Hugo: 0.9, Kiki: 0.8, Leo: 0.8 };

// TextCleaner's alphabet. Position is the number the network knows a sound by; a repeated sign keeps its last place.
const SYMBOLS = ['$', ...';:,.!?¡¿—…"«»"" ', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz', ...'ɑɐɒæɓʙβɔɕçɗɖðʤəɘɚɛɜɝɞɟʄɡɠɢʛɦɧħɥʜɨɪʝɭɬɫɮʟɱɯɰŋɳɲɴøɵɸθœɶʘɹɺɾɻʀʁɽʂʃʈʧʉʊʋⱱʌɣɤʍχʎʏʑʐʒʔʡʕʢǀǁǂǃˈˌːˑʼʴʰʱʲʷˠˤ˞↓↑→↗↘\'̩\'ᵻ'];
const INDEX = new Map(SYMBOLS.map((s, i) => [s, i]));

const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), TENS = '. . twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const say = (n: number): string => (n < 20 ? ONES[n] : n < 100 ? TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : '') : n < 1000 ? `${ONES[Math.floor(n / 100)]} hundred${n % 100 ? ` ${say(n % 100)}` : ''}` : n < 1e6 ? `${say(Math.floor(n / 1000))} thousand${n % 1000 ? ` ${say(n % 1000)}` : ''}` : String(n).split('').map((d) => ONES[Number(d)]).join(' '));
/** Sentences as the original cuts them, with numbers written out. The mark that ended each one is kept. */
export function sentences(text: string): string[] {
  const t = text.replace(/[’‘]/g, "'").replace(/[“”*_()[\]]/g, '').replace(/…|\.{3,}/g, ', ').replace(/&/g, ' and ').replace(/\d[\d,]*/g, (n) => say(Number(n.replace(/,/g, '')))).replace(/\s+/g, ' ').trim();
  return (t.match(/[^.!?]+[.!?]*/g) ?? []).map((s) => s.trim()).filter((s) => /[a-z]/i.test(s)).map((s) => (/[.!?,;:]$/.test(s) ? s.replace(/([.!?])[.!?]+$/, '$1') : `${s},`));
}
export function tokens(sounds: string): number[] {
  const spaced = (sounds.match(/[\p{L}\p{M}\p{N}_]+|[^\p{L}\p{M}\p{N}_\s]/gu) ?? []).join(' '); return [0, ...[...spaced].flatMap((c) => INDEX.get(c) ?? []), 0];
}
/** espeak drops the punctuation, so each stretch between marks is written on its own and the marks put back. */
export async function sound(sentence: string, espeak: (t: string, l: string) => Promise<string[]>): Promise<string> {
  let out = ''; for (const m of sentence.matchAll(/([^,;:.!?—]+)([,;:.!?—]*)/g)) if (/[a-z]/i.test(m[1])) out += `${(await espeak(m[1].trim(), 'en-us')).join(' ').replace(/oːɹ/g, 'ɔːɹ')}${m[2]} `; return out;
}
export interface Session { run(feeds: Record<string, unknown>): Promise<Record<string, { data: Float32Array }>> }
export interface Maker { Tensor: new (type: string, data: unknown, dims: number[]) => unknown; espeak(t: string, l: string): Promise<string[]> }
export async function speakWith(s: Session, m: Maker, styles: Float32Array, text: string, voice: VoiceName, speed = 1): Promise<Float32Array> {
  const parts: Float32Array[] = [], v = VOICES.indexOf(voice);
  for (const line of sentences(text)) {
    const ids = tokens(await sound(line, m.espeak)), at = (v * 400 + Math.min(line.length, 399)) * 256;
    const r = await s.run({ input_ids: new m.Tensor('int64', BigInt64Array.from(ids.map(BigInt)), [1, ids.length]), style: new m.Tensor('float32', styles.slice(at, at + 256), [1, 256]), speed: new m.Tensor('float32', Float32Array.of(speed * PRIOR[voice]), [1]) });
    const a = Object.values(r)[0].data; parts.push(a.slice(0, Math.max(0, a.length - 5000)));
  }
  const all = new Float32Array(parts.reduce((n, p) => n + p.length, 0)); let o = 0; for (const p of parts) { all.set(p, o); o += p.length; } return all;
}
