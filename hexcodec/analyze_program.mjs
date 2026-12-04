// analyze_program.mjs — drop the swarm into a program and it works out WHAT TO FILL, by rules only.
// Two readings, side by side:
//   1. health.js (the user's, unchanged): errors the program gives off on its own — syntax, missing, unknown,
//      broken, promise — each with WHERE
//   2. DISEMINER (the user's, unchanged): the links programs normally have (an element and what serves it), learned
//      from programs it has read; in a new program, a link it should have but does not is a gap to fill — the same
//      check that found the dragon's missing horns. Nothing crashes for these, so health alone cannot see them.
import { readHealth } from "./vendor_synthia/health.js";
import { DISEMINERFixed } from "./vendor_klein/diseminer-engine.fixed.js";
import { readWiring } from "./ast_reader.mjs";

/** Burgess's four semantic spacetime link types (SST.go: GR_NEAR, GR_FOLLOWS, GR_CONTAINS, GR_EXPRESSES), per the user's
 *  dimensions: Movement FOLLOWS (leads to), Evolution NEAR, Being CONTAINS, Design EXPRESSES. The reader's own link names
 *  are kept underneath; this is what they are in the sources' language. */
export const SST = { FOLLOWS: "Movement", NEAR: "Evolution", CONTAINS: "Being", EXPRESSES: "Design" };
export function sstOf(link) {
  if (link.startsWith("handles-")) return `FOLLOWS (${link.slice(8)} leads to its handler)`;
  if (link === "filled-by-code") return "CONTAINS (holds what the code puts in it)";
  if (link === "read-by-code") return "EXPRESSES (gives a value to the code)";
  return link;
}

/** AST version (default): the code is parsed and each element followed through it. The text-pattern partsOf below is kept beside it. */
export function partsOfAst(files) {
  const html = files.filter(f => /\.html?$/.test(f.path)).map(f => f.text).join("\n");
  const inline = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
  const jsList = [...files.filter(f => /\.m?js$/.test(f.path)).map(f => f.text), ...inline];
  const wiring = jsList.map(readWiring), parts = [], links = [];
  for (const m of html.matchAll(/<(button|form|input|select|textarea|ul|ol|div|canvas|img|a|section|span)\b([^>]*)>/gi)) {
    const tag = m[1].toLowerCase(), id = (m[2].match(/\bid=["']([^"']+)/) ?? [])[1], type = (m[2].match(/\btype=["']([^"']+)/) ?? [])[1];
    if (!id) continue;
    const classes = ((m[2].match(/\bclass=["']([^"']+)/) ?? [])[1] ?? "").split(/\s+/).filter(Boolean);
    const p = { id, kind: tag === "input" && type ? `input-${type}` : tag, attrs: m[2] }; parts.push(p);
    const got = new Set();
    for (const a of m[2].matchAll(/\bon(\w+)\s*=/gi)) got.add("handles-" + a[1].toLowerCase());
    for (const w of wiring) { for (const l of w.ids.get(id) ?? []) got.add(l); for (const c of classes) for (const l of w.classes.get(c) ?? []) got.add(l); }
    for (const l of got) links.push({ part: p, link: l });
  }
  return { parts, links, parseErrors: wiring.filter(w => w.error).map(w => w.error) };
}

/** A program's parts and links, read by rule from HTML and JS. part = kind of thing; link = what serves it. */
export function partsOf(files) {
  const html = files.filter(f => /\.html?$/.test(f.path)).map(f => f.text).join("\n");
  const inline = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]).join("\n");   // scripts written inside the page count too
  const js = files.filter(f => /\.m?js$/.test(f.path)).map(f => f.text).join("\n") + "\n" + inline;
  const parts = [];
  for (const m of html.matchAll(/<(button|form|input|select|textarea|ul|ol|div|canvas|img|a)\b([^>]*)>/gi)) {
    const tag = m[1].toLowerCase(), id = (m[2].match(/id=["']([^"']+)/) ?? [])[1], type = (m[2].match(/type=["']([^"']+)/) ?? [])[1];
    if (!id) continue; const part = { id, kind: tag === "input" && type ? `input-${type}` : tag, attrs: m[2] }; parts.push(part);
  }
  const links = [];
  for (const p of parts) {
    for (const a of p.attrs.matchAll(/\bon(\w+)\s*=/gi)) links.push({ part: p, link: `handles-${a[1].toLowerCase()}` });   // onclick="..." in the page itself
    const ref = new RegExp(`(?:getElementById\\(\\s*["']${p.id}["']\\s*\\)|querySelector\\(\\s*["']#${p.id}["']\\s*\\))`);
    const varName = (js.match(new RegExp(`(?:const|let|var)\\s+([\\w$]+)\\s*=\\s*document\\.(?:getElementById\\(\\s*["']${p.id}["']|querySelector\\(\\s*["']#${p.id}["'])`)) ?? [])[1];
    const near = s => s.test(js) || (varName && new RegExp(s.source.replace("__V__", varName)).test(js));
    if (ref.test(js)) links.push({ part: p, link: "read-by-code" });
    const ev = js.match(new RegExp(`(?:${p.id}|${varName ?? "\\u0000"})(?:\\)|)\\s*\\.\\s*addEventListener\\(\\s*["'](\\w+)["']`)) ??
               js.match(new RegExp(`getElementById\\(\\s*["']${p.id}["']\\s*\\)\\s*\\.\\s*addEventListener\\(\\s*["'](\\w+)["']`));
    if (ev) links.push({ part: p, link: `handles-${ev[1]}` });
    if (varName && new RegExp(`${varName}\\s*\\.\\s*(?:innerHTML|textContent|appendChild|append)\\b`).test(js)) links.push({ part: p, link: "filled-by-code" });
    if (/\.on(click|submit|change|input)\s*=/.test(js) && varName && new RegExp(`${varName}\\s*\\.\\s*on(\\w+)\\s*=`).test(js)) links.push({ part: p, link: `handles-${js.match(new RegExp(`${varName}\\s*\\.\\s*on(\\w+)\\s*=`))[1]}` });
  }
  return { parts, links };
}

export class ProgramReader {
  constructor({ ast = true } = {}) { this.dis = new DISEMINERFixed(); this.kinds = new Map(); this.linkCount = new Map(); this.usual = 0.5; this.reader = ast ? partsOfAst : partsOf; }
  /** learn the links programs normally have (from programs it has read) */
  read(files) {
    const { parts, links } = this.reader(files);
    for (const p of parts) this.kinds.set(p.kind, (this.kinds.get(p.kind) ?? 0) + 1);
    const seen = new Set(); for (const l of links) { const k = l.part.id + "|" + l.link; if (seen.has(k)) continue; seen.add(k); const key = l.part.kind + "|" + l.link; this.linkCount.set(key, (this.linkCount.get(key) ?? 0) + 1); }
    this.dis.processText("", { dependencyLinks: links.map(l => ({ from: l.part.kind, to: l.link, isTransitive: false, frequency: 1 })) });
  }
  /** links a kind of part normally has (seen in most programs that had that part) */
  /** links a kind of part USUALLY has: present in M (DISEMINER) and on at least `usual` of the parts of that kind seen */
  expected(kind) { const row = this.dis.mergedMatrix.get(kind), n = this.kinds.get(kind) ?? 0;
    return row ? [...row].filter(([l, w]) => w > 0 && n >= 3 && (this.linkCount.get(kind + "|" + l) ?? 0) / n >= this.usual).map(([l]) => l) : []; }
  analyze(files) {
    const js = files.filter(f => /\.m?js$/.test(f.path)), health = readHealth({ files: js });
    const { parts, links } = this.reader(files), gaps = [];
    // only things a person acts on can be left unfinished this way; containers (div, span, section) are often meant to be static
    const ACTS = /^(button|input|select|textarea|form|canvas|a)/;
    for (const p of parts) {
      if (!ACTS.test(p.kind)) continue;
      const has = new Set(links.filter(l => l.part === p).map(l => l.link));
      // a field a person fills in only has to be READ; a thing a person presses has to be HANDLED
      const want = this.expected(p.kind).filter(l => !/^(input|select|textarea)/.test(p.kind) || l === "read-by-code");
      const check = this.dis.allLinksTrue(want.map(l => [p.kind, l]));            // DISEMINER: every expected link of this kind exists in M
      for (const l of want) if (!has.has(l) && check.possible) gaps.push({ where: `#${p.id} (${p.kind})`, missing: l, sst: sstOf(l) });
    }
    return { health: +health.health.toFixed(3), errors: health.signs.map(s => `${s.kind}: ${s.name} in ${s.file}`), gaps };
  }
}
