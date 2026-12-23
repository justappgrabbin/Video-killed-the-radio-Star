// Port of splitIntoChunks from scenarix (lib/subtitleUtils.js, MIT, (c) 2025 Yakup Bülbül):
// a line becomes short pieces of at most 8 words, each on screen while it is being said.
export interface Chunk { text: string; startSec: number; endSec: number }

export function splitIntoChunks(text: string, durationSec: number): Chunk[] {
  if (!text || !durationSec) return [];
  const MAX_WORDS = 8;
  const splitPiece = (piece: string): string[] => {
    const words = piece.trim().split(/\s+/);
    if (words.length <= MAX_WORDS) return [piece.trim()];
    // Prefer a comma split near the centre for natural phrasing
    const commaIdx = piece.indexOf(',', Math.floor(piece.length * 0.25));
    if (commaIdx > 0 && commaIdx < piece.length * 0.75) return [...splitPiece(piece.slice(0, commaIdx + 1).trim()), ...splitPiece(piece.slice(commaIdx + 1).trim())];
    const mid = Math.ceil(words.length / 2);
    return [...splitPiece(words.slice(0, mid).join(' ')), ...splitPiece(words.slice(mid).join(' '))];
  };
  const chunks = text.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean).flatMap(splitPiece);
  if (!chunks.length) return [];
  // Distribute time proportionally by word count, then fund the short ones from the long ones
  const count = (c: string) => c.split(/\s+/).length, totalWords = chunks.reduce((sum, c) => sum + count(c), 0), GAP = 0.15;
  const available = Math.max(durationSec - (chunks.length - 1) * GAP, durationSec * 0.8), MIN_CHUNK_SEC = 1.2;
  const proportional = chunks.map((c) => (count(c) / totalWords) * available);
  const deficit = proportional.reduce((sum, d) => sum + Math.max(0, MIN_CHUNK_SEC - d), 0), surplus = proportional.reduce((sum, d) => sum + Math.max(0, d - MIN_CHUNK_SEC), 0), scale = surplus > 0 ? 1 - deficit / surplus : 1;
  const durations = proportional.map((d) => (d <= MIN_CHUNK_SEC ? MIN_CHUNK_SEC : MIN_CHUNK_SEC + (d - MIN_CHUNK_SEC) * scale));
  let now = 0;
  return chunks.map((c, i) => { const startSec = now, endSec = Math.min(now + durations[i], durationSec); now = endSec + (i < chunks.length - 1 ? GAP : 0); return { text: c, startSec, endSec }; });
}
