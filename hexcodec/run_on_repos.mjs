import fs from "fs"; import path from "path";
import { ProgramReader, partsOfAst as partsOf, sstOf } from "./analyze_program.mjs";
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.name === "node_modules" || e.name.startsWith(".") ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const pages = [];
for (const repo of fs.readdirSync("/tmp/gh")) for (const f of walk("/tmp/gh/" + repo).filter(f => /\.html?$/.test(f))) {
  const text = fs.readFileSync(f, "utf8"); if (text.length > 2_000_000) continue;
  // the page plus the local scripts it loads (<script src>) and the local modules those import, one level deep each
  const files = [{ path: path.basename(f), text }], seen = new Set();
  const addJs = (p, depth) => { if (seen.has(p) || !fs.existsSync(p) || !/\.m?js$/.test(p) || depth > 3) return; seen.add(p);
    const t = fs.readFileSync(p, "utf8"); if (t.length > 1_500_000) return; files.push({ path: path.basename(p), text: t });
    for (const m of t.matchAll(/(?:import\s[^'"]*from\s*|import\s*\(\s*|import\s+)['"](\.{1,2}\/[^'"]+)['"]/g)) addJs(path.resolve(path.dirname(p), m[1]), depth + 1); };
  for (const m of text.matchAll(/<script[^>]*\bsrc=["']([^"':]+)["']/gi)) { const src = m[1].split("?")[0];
    addJs(src.startsWith("/") ? path.join(path.dirname(f), src) : path.resolve(path.dirname(f), src), 0); }   // "/app.mjs" = served from the page's folder
  pages.push({ repo, file: f.replace("/tmp/gh/", ""), files });
}
const R = new ProgramReader(); pages.forEach(p => R.read(p.files));
console.log(`read ${pages.length} pages; what parts normally have:`);
for (const k of ["button", "form", "input-text", "select", "canvas", "div", "ul"]) console.log(`   ${k} -> ${R.expected(k).join(", ") || "(not seen)"}`);
let total = 0;
for (const p of pages) {
  const parts = partsOf(p.files).parts.length, r = R.analyze(p.files.map(f => ({ ...f, path: f.path })));
  if (!r.gaps.length) continue; total += r.gaps.length;
  console.log(`\n${p.file}  (${parts} named parts, ${r.gaps.length} gaps)`);
  const byWhere = new Map(); r.gaps.forEach(g => byWhere.set(g.where, [...(byWhere.get(g.where) ?? []), g.missing]));
  [...byWhere].slice(0, 12).forEach(([w, m]) => console.log(`   ${w}: missing ${m.join(", ")}`));
  if (byWhere.size > 12) console.log(`   ... and ${byWhere.size - 12} more parts`);
}
console.log(`\ntotal gaps found: ${total}`);

// honesty check: for every flagged part, does its id appear ANYWHERE in the page or its scripts besides its own tag?
let certain = 0, maybe = 0; const maybes = [];
for (const p of pages) { const r = R.analyze(p.files); const all = p.files.map(f => f.text).join("\n");
  for (const id of new Set(r.gaps.map(g => g.where.match(/^#(\S+)/)[1]))) {
    const hits = all.split(id).length - 1;
    if (hits <= 1) certain++; else { maybe++; if (maybes.length < 6) maybes.push(p.file + " #" + id); } } }
console.log(`\nflagged parts whose id appears nowhere else (certainly unwired): ${certain}; mentioned elsewhere (may be wired in a way not followed yet): ${maybe}`);
maybes.forEach(m => console.log("   check:", m));

// the trustworthy list: parts that nothing anywhere refers to, copies of the same page counted once
const lines = new Set();
for (const p of pages) { const r = R.analyze(p.files); const all = p.files.map(f => f.text).join("\n");
  for (const g of r.gaps) { const id = g.where.match(/^#(\S+)/)[1]; if (all.split(id).length - 1 > 1) continue;
    lines.add(`${p.file.split("/").slice(-2).join("/")} | ${g.where} | missing ${sstOf(g.missing)}`); } }
fs.writeFileSync("open_areas_certain.txt", [...lines].sort().join("\n") + "\n");
console.log("certain open areas (copies merged):", lines.size);

// AUTOLING pass: the swarm reads all the code, learns wiring patterns from elements already proven wired, then
// re-checks the "maybe" parts in each codebase's own dialect
import { WiringGrammar } from "./autoling_wiring.mjs";
import { partsOfAst as pAst } from "./analyze_program.mjs";
const G = new WiringGrammar();
const jsOf = p => p.files.filter(f => /\.m?js$/.test(f.path)).map(f => f.text).concat(p.files.filter(f => /\.html?$/.test(f.path)).flatMap(f => [...f.text.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]))).join("\n");
for (const p of pages) G.read(jsOf(p));
for (const p of pages) { const { links } = pAst(p.files), by = {};
  for (const l of links) if (l.part.id.length > 3) (by[l.link] ??= new Set()).add(l.part.id);
  G.seed(jsOf(p), by); }
console.log(`\nAUTOLING: link kinds with learned patterns: ${[...G.wiring.keys()].length}`);
let resolved = 0, still = 0; const examples = [];
for (const p of pages) { const r = R.analyze(p.files), all = p.files.map(f => f.text).join("\n"), js = jsOf(p);
  for (const g of r.gaps) { const id = g.where.match(/^#(\S+)/)[1]; if (all.split(id).length - 1 <= 1) continue;
    const w = G.wires(js, id, g.missing); if (w.yes) { resolved++; if (examples.length < 6) examples.push(`#${id} ${g.missing}: ${w.line}`); } else still++; } }
console.log(`"maybe" parts the swarm recognized as wired in that code's own style: ${resolved}; still unexplained: ${still}`);
examples.forEach(e => console.log("   " + e));
const failed = pages.filter(p => pAst(p.files).parseErrors.length).length;
console.log(`pages whose code the AST parser could not read (AUTOLING still reads them): ${failed} of ${pages.length}`);
