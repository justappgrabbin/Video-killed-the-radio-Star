// feed_swarm.mjs — give the swarm's own readers new material instead of Claude reading it.
import fs from "fs"; import path from "path";
import { ProgramReader } from "./analyze_program.mjs";
const dir = process.argv[2], files = [];
const walk = d => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (/\.(m?js|html)$/.test(f)) files.push({ path: p, text: fs.readFileSync(p, "utf8") }); } };
walk(dir);
const R = new ProgramReader(); const before = R.kinds.size;
R.read(files);
console.log("files read:", files.length, "| kinds of parts learned:", R.kinds.size - before);
for (const [k, n] of [...R.kinds].sort((a, b) => b[1] - a[1]).slice(0, 8)) console.log("  ", k, n, "usual links:", R.expected(k).join(", ") || "(not enough examples yet)");
