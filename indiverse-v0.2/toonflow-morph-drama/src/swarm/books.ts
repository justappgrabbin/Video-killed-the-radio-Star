// The I Ching feeder. Reads a book as text and finds which passage belongs to which line of which hexagram.
// Legge's translation (1882, public domain) is built in; any other book stays in this browser.
import builtin from './legge.json';

export interface HexText { judgement: string; image?: string; lines: string[] }
export interface Book { id: string; name: string; hex: Record<string, HexText> }
export const LEGGE: Book = { id: 'legge', name: 'James Legge, 1882', hex: builtin as Record<string, HexText> };

const ONES = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60 };
const number = (s: string): number => {
  const t = s.toLowerCase().trim(); if (/^\d+$/.test(t)) return Number(t);
  const [a, b] = t.split(/[- ]/), n = ONES.indexOf(a) + 1; return n || (TENS[a] ?? 0) + (b ? ONES.indexOf(b) + 1 : 0);
};
const NUM = '(\\d{1,2}|(?:twenty|thirty|forty|fifty|sixty)(?:[- ](?:one|two|three|four|five|six|seven|eight|nine))?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen)';
const LABEL = /^([A-Z][\w/ .-]{1,24}(?:\(\d\))?):\s+(?=[A-Z"“'])/;

/** One passage: drop who said it, join its broken lines, stop where the next voice or section starts. */
function passage(rows: string[], prefer?: string): string {
  let at = 0;
  if (prefer) { const k = rows.findIndex((r) => r.trim().startsWith(`${prefer}:`)); if (k < 0) return ''; at = k; }
  const out: string[] = [];
  for (let i = at; i < rows.length; i++) {
    const r = rows[i].trim(); if (!r) { if (out.length) break; continue; }
    if (out.length && (LABEL.test(r) || /^\S [ps] /.test(r))) break;
    if (!/[a-z]{3}/.test(r) || /^\d+ -- .* -- \d+$/.test(r)) continue; // running heads and page numbers
    out.push(out.length ? r : r.replace(LABEL, '')); if (out.join(' ').length > 420) break;
  }
  return tidy(out.join(' '));
}
/** Short enough to be said: whole sentences, up to about 40 words. */
export function tidy(s: string): string {
  const t = s.replace(/[*†‡]|\[\d+\]/g, '').replace(/(\w)- (?=[a-z])/g, '$1').replace(/\s+/g, ' ').trim(), all = t.match(/[^.!?;]+[.!?;]+["”']?|[^.!?;]+$/g) ?? []; let out = '';
  for (const x of all) { if (out && (out + x).split(/\s+/).length > 40) break; out += x; }
  const w = out.trim().split(/\s+/); return (w.length > 46 ? `${w.slice(0, 44).join(' ')}…` : out.trim()).replace(/[;,:]$/, '.');
}

type Mark = { row: number; hex?: number; line?: number; judgement?: boolean; rest?: string; only?: boolean };
const PLACE: Array<[RegExp, number]> = [[/at the (beginning|bottom)/i, 1], [/(in the )?second( place)?/i, 2], [/(in the )?third( place)?/i, 3], [/(in the )?fourth( place)?/i, 4], [/(in the )?fifth( place)?/i, 5], [/at the top/i, 6]];
/** The ways a book marks its places. Every one is tried and the one that finds most of the 384 lines is used. */
const STYLES: Array<(r: string, rows: string[], i: number) => Mark | null> = [
  (r, _, i) => { // "Hexagram 12" / "HEXAGRAM NUMBER TWELVE", "Line-3" / "Line 3" / "Judgment"
    let m = new RegExp(`^(?:hexagram|gate|kua|gua)(?: number| no\\.?| #)?[ :#]*${NUM}\\b(.*)$`, 'i').exec(r);
    if (m && /^[A-Z]/.test(r) && /^[\s.:–—-]*([A-Z("“‘].{0,60})?$/.test(m[2])) return { row: i, hex: number(m[1]) }; // a heading, not a sentence that mentions one
    m = new RegExp(`^(?:the )?(?:line|yao)[ -]*${NUM}\\b[.: -]*(.*)$`, 'i').exec(r); if (m && /^[A-Z]/.test(r) && !/^[,;a-z]/.test(m[2])) return { row: i, line: number(m[1]), rest: m[2] };
    if (/^(the )?judge?ment:?$/i.test(r)) return { row: i, judgement: true }; return null;
  },
  (r, _, i) => { const m = /^(\d{2})\.([0-6MTX])(x?)\b[ -]*(.*)$/.exec(r); return m ? { row: i, hex: Number(m[1]), ...(m[2] === '0' && !m[3] ? { judgement: true } : m[3] ? { line: Number(m[2]) || undefined, rest: m[4], only: true } : {}) } : null; }, // "12.3x"
  (r, _, i) => { // Wilhelm's way: "12. P'i / Standstill", "Six in the third place means:"
    let m = /^(\d{1,2})\. .{2,40}\/.{2,60}$/.exec(r); if (m) return { row: i, hex: Number(m[1]) };
    m = /^[°O() ]*(?:nine|six) (?:at|in) the/i.exec(r); if (m) { const p = PLACE.find(([x]) => x.test(r.slice(0, 44))); return p ? { row: i, line: p[1] } : null; }
    if (/^(the )?judge?ment$/i.test(r)) return { row: i, judgement: true }; return null;
  },
  (r, rows, i) => { // the Rave I'Ching: "42 v 3 w 27" names the gate, "6 Surrender" the line, its degrees between
    if (/^THE GATE OF /.test(r)) { for (let k = i; k < Math.min(rows.length, i + 22); k++) { const m = /^\d{1,2} ?[a-z]+ ?(\d{1,2}) ?[a-z]+ ?\d{1,2}$/i.exec(rows[k].trim()); if (m) return { row: i, hex: Number(m[1]) }; } return null; }
    const deg = /^\d{1,2}°/, m = /^([1-6]) (?:[A-Z][\w' -]{2,40}|\d{1,2}°.*)$/.exec(r);
    return m && (/°/.test(r) || deg.test((rows[i + 1] ?? '').trim())) ? { row: i, line: Number(m[1]) } : null;
  },
];

export function readBook(name: string, text: string, prefer?: string): Book | null {
  const rows = text.replace(/\r/g, '').replace(/\f/g, '\n').split('\n'); let best: Book['hex'] = {}, most = 0;
  STYLES.forEach((style, si) => {
    const marks: Mark[] = []; let hex = 0, last = 0;
    rows.forEach((raw, i) => {
      const r = raw.trim(); if (!r || r.length > 160) return; const m = style(r, rows, i); if (!m) return;
      if (m.hex) { if (m.hex > 64) return; hex = m.hex; last = 0; }
      if (m.line) { if (m.line > 6) return; if (!m.hex && si !== 3 && m.line === 1 && last === 6) hex++; last = m.line; } // a missing heading: the lines start over
      if (m.judgement && !m.hex && last === 6) { hex++; last = 0; }
      if (hex) marks.push({ ...m, hex });
    });
    const out: Book['hex'] = {}; let found = 0;
    marks.forEach((m, k) => {
      if (!m.line && !m.judgement) return;
      const to = marks[k + 1]?.row ?? rows.length, body = rows.slice(m.row + 1, Math.min(to, m.row + 60)).filter((r) => !/°/.test(r)), got = passage(m.rest ? (m.only ? [m.rest] : [m.rest, ...body]) : body, prefer); if (got.split(/\s+/).length < 3) return;
      const h = (out[m.hex as number] ??= { judgement: '', lines: ['', '', '', '', '', ''] });
      if (m.judgement) h.judgement ||= got; else if (!h.lines[(m.line as number) - 1]) { h.lines[(m.line as number) - 1] = got; found++; }
    });
    if (found > most) { most = found; best = out; }
  });
  return most >= 40 ? { id: `book-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}`, name, hex: best } : null;
}
export const coverage = (b: Book) => Object.values(b.hex).reduce((n, h) => n + h.lines.filter(Boolean).length, 0);
/** A line as the chosen book says it, or as Legge does where the book is silent. */
export const lineOf = (b: Book, gate: number, line: number) => b.hex[gate]?.lines[line - 1] || LEGGE.hex[gate].lines[line - 1];
export const judgementOf = (b: Book, gate: number) => b.hex[gate]?.judgement || LEGGE.hex[gate].judgement;

/** Text of a file. PDFs are opened with pdf.js, which is only loaded when one is given. */
export async function textOf(f: File, onPage?: (n: number, of: number) => void): Promise<string> {
  if (!/\.pdf$/i.test(f.name) && f.type !== 'application/pdf') { const raw = await f.text(); return /\.html?$/i.test(f.name) ? new DOMParser().parseFromString(raw, 'text/html').body.innerText : raw; }
  const lib = await import('pdfjs-dist'); lib.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).href;
  const doc = await lib.getDocument({ data: await f.arrayBuffer() }).promise; let out = '';
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p), { items } = await page.getTextContent(); let y: number | null = null;
    for (const it of items) if ('str' in it) { const h = it.transform[5]; if (y !== null && Math.abs(h - y) > 3) out += Math.abs(h - y) > 20 ? '\n\n' : '\n'; y = h; out += it.str; if (it.hasEOL) { out += '\n'; } }
    out += '\n\n'; page.cleanup(); if (p % 10 === 0 || p === doc.numPages) onPage?.(p, doc.numPages);
  }
  return out;
}

// fed books live in this browser's database
const db = () => new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open('toonflow-books', 1); r.onupgradeneeded = () => r.result.createObjectStore('books', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const run = async <T,>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> => { const d = await db(); return new Promise((ok, no) => { const r = f(d.transaction('books', mode).objectStore('books')); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); };
export const shelf = () => run<Book[]>('readonly', (s) => s.getAll() as IDBRequest<Book[]>).catch(() => [] as Book[]);
export const keep = (b: Book) => run('readwrite', (s) => s.put(b)).catch(() => undefined);
export const remove = (id: string) => run('readwrite', (s) => s.delete(id)).catch(() => undefined);
