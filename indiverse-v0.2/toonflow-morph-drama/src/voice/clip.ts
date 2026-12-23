// A spoken line, ready to play: the sound, how loud it is moment by moment, and how much has been said by then.
export interface Clip { audio: AudioBuffer; seconds: number; /** 0..1 loudness, 50 a second. */ loud: Float32Array; /** Share of the line said so far, 50 a second. Silence does not move it. */ said: Float32Array }
export function clipFrom(x: Float32Array, rate: number): Clip {
  let a = 0, b = x.length; const quiet = 0.006; while (a < b && Math.abs(x[a]) < quiet) a++; while (b > a && Math.abs(x[b - 1]) < quiet) b--;
  const y = x.slice(Math.max(0, a - rate * 0.03), Math.min(x.length, b + rate * 0.06)), step = Math.round(rate / 50), n = Math.max(1, Math.ceil(y.length / step)), loud = new Float32Array(n), said = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let j = i * step; j < Math.min(y.length, (i + 1) * step); j++) s += y[j] * y[j]; loud[i] = Math.sqrt(s / step); }
  // every voice at the same level: the loud parts sit at the same height, and nothing clips
  const top = [...loud].sort((p, q) => q - p)[Math.floor(n * 0.1)] || 1e-3; let peak = 0; for (const v of y) peak = Math.max(peak, Math.abs(v)); const gain = Math.min(0.24 / top, 0.97 / (peak || 1)); for (let i = 0; i < y.length; i++) y[i] *= gain;
  let sum = 0; for (let i = 0; i < n; i++) { loud[i] = Math.min(1, loud[i] / top); if (loud[i] > 0.12) sum++; said[i] = sum; } for (let i = 0; i < n; i++) said[i] /= sum || 1;
  const audio = new AudioBuffer({ length: Math.max(1, y.length), numberOfChannels: 1, sampleRate: rate }); audio.copyToChannel(y, 0); return { audio, seconds: y.length / rate, loud, said };
}
/** `pitch` plays it higher or lower, the way a tape does. */
export async function clipFromFile(data: ArrayBuffer, pitch = 1): Promise<Clip> { const a = await new OfflineAudioContext(1, 1, 24000).decodeAudioData(data); return clipFrom(a.getChannelData(0), Math.round(a.sampleRate * pitch)); }
/** A voice sample as a plain 16 kHz WAV, at most 20 seconds, for CosyVoice to follow. */
export async function sampleFrom(file: Blob): Promise<string> {
  const a = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(await file.arrayBuffer()), x = a.getChannelData(0).subarray(0, 16000 * 20); if (a.duration < 3) throw new Error('That sample is too short. Use 5 to 20 seconds of one person talking.');
  const b = new DataView(new ArrayBuffer(44 + x.length * 2)), put = (at: number, t: string) => [...t].forEach((c, i) => b.setUint8(at + i, c.charCodeAt(0)));
  put(0, 'RIFF'); b.setUint32(4, 36 + x.length * 2, true); put(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 16000, true); b.setUint32(28, 32000, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); put(36, 'data'); b.setUint32(40, x.length * 2, true);
  x.forEach((v, i) => b.setInt16(44 + i * 2, Math.max(-32767, Math.min(32767, v * 32767)), true)); let s = ''; const u = new Uint8Array(b.buffer); for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s);
}
