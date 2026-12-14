// decompose.mjs — take each Klein tool apart by reading its code (AST), not by guessing.
// For every tool it counts which elementary operations its code actually performs.
import * as acorn from "acorn"; import * as walk from "acorn-walk"; import fs from "fs"
const R = "/home/claude/justappgrabbin/generative-address-system/Synthia-Generative-Address-Morphology-Integrated-v0.2.1-RUNNABLE/extensions/generative-address-morphology/vendor/cynthia-original/r21.21"
const V = "/home/claude/w27/v64/lean/synthia/vendor"
const TOOLS = {
  "ATO (appositional transformation)": [V + "/klein-computer/klein_ato.js", V + "/boolean-ato.js"],
  "MESSY": [V + "/klein-computer/messy.js"],
  "AutoNovel": [V + "/klein-computer/klein-novel-writer.js", R + "/organs/legacy/automatic-novel-writer.js"],
  "AUTOLING": [R + "/runtime/autoling.js"],
  "DISEMINER": [R + "/runtime/diseminer.js", V + "/klein-js/diseminer-engine.js"],
  "Control of Style": [R + "/runtime/StyleControlEngine.js"],
  "Paraphraser": [R + "/runtime/SurfaceTransformEngine.js"],
  "Analogy": [R + "/runtime/SacralAnalogyEngine.js"],
  "Monte Carlo grammar": [R + "/organs/legacy/monte-carlo-grammar-engine.js"],
}
// operation kinds, defined by syntax only
const KINDS = ["compare", "bitwise", "accumulate", "choose", "chance", "branch", "repeat", "cut/join text", "pattern", "store", "recall", "map", "recurse"]
function scan(src) {
  const ast = acorn.parse(src, { ecmaVersion: "latest", sourceType: "module", allowHashBang: true, allowAwaitOutsideFunction: true })
  const c = Object.fromEntries(KINDS.map(k => [k, 0])), fnStack = []
  const callName = n => n.callee.type === "MemberExpression" ? (n.callee.property.name ?? "") : (n.callee.name ?? "")
  walk.fullAncestor(ast, (n, _s, anc) => {
    switch (n.type) {
      case "BinaryExpression":
        if (["===", "!==", "==", "!=", "<", ">", "<=", ">="].includes(n.operator)) c.compare++
        if (["^", "&", "|", "<<", ">>", ">>>"].includes(n.operator)) c.bitwise++
        break
      case "UnaryExpression": if (n.operator === "~") c.bitwise++; break
      case "AssignmentExpression":
        if (["+=", "-=", "*=", "/="].includes(n.operator)) c.accumulate++
        if (["^=", "&=", "|=", "<<=", ">>="].includes(n.operator)) c.bitwise++
        if (n.left.type === "MemberExpression") c.store++
        break
      case "UpdateExpression": c.accumulate++; break
      case "IfStatement": case "ConditionalExpression": case "SwitchCase": c.branch++; break
      case "LogicalExpression": c.branch++; break
      case "ForStatement": case "ForOfStatement": case "ForInStatement": case "WhileStatement": case "DoWhileStatement": c.repeat++; break
      case "Literal": if (n.regex) c.pattern++; break
      case "CallExpression": {
        const f = callName(n)
        if (f === "random") c.chance++
        else if (["max", "min", "sort", "pick", "choose", "select", "argmax", "find"].includes(f)) c.choose++
        if (["forEach", "reduce", "some", "every", "filter"].includes(f)) c.repeat++
        if (f === "reduce") c.accumulate++
        if (["map", "replace", "replaceAll", "toUpperCase", "toLowerCase", "trim"].includes(f)) c.map++
        if (["split", "join", "slice", "substring", "substr", "concat", "padStart", "padEnd", "charAt", "charCodeAt", "fromCharCode"].includes(f)) c["cut/join text"]++
        if (["match", "test", "exec", "matchAll", "search"].includes(f)) c.pattern++
        if (["set", "push", "add", "unshift", "splice"].includes(f)) c.store++
        if (["get", "has", "includes", "indexOf", "keys", "values", "entries"].includes(f)) c.recall++
        // recursion: a function calling its own name
        const own = [...anc].reverse().find(a => a.type === "FunctionDeclaration" || (a.type === "MethodDefinition"))
        const ownName = own?.id?.name ?? own?.key?.name
        if (ownName && f === ownName) c.recurse++
        break
      }
    }
  })
  return c
}
const out = {}
for (const [tool, files] of Object.entries(TOOLS)) {
  const sum = Object.fromEntries(KINDS.map(k => [k, 0])); let lines = 0, read = []
  for (const f of files) {
    if (!fs.existsSync(f)) continue
    const src = fs.readFileSync(f, "utf8"); lines += src.split("\n").length
    try { const c = scan(src); for (const k of KINDS) sum[k] += c[k]; read.push(f.split("/").slice(-2).join("/")) } catch (e) { read.push(f.split("/").pop() + " (did not parse: " + e.message.slice(0, 40) + ")") }
  }
  out[tool] = { files: read, lines, ops: sum }
}
fs.writeFileSync("decomposition.json", JSON.stringify(out, null, 1))
// print: share of each op kind per tool (so big and small tools compare)
const pad = (s, n) => String(s).padEnd(n)
console.log(pad("tool", 34) + KINDS.map(k => pad(k.slice(0, 8), 9)).join(""))
for (const [t, { ops }] of Object.entries(out)) { const tot = Object.values(ops).reduce((a, b) => a + b, 0) || 1; console.log(pad(t, 34) + KINDS.map(k => pad(ops[k] ? Math.round(100 * ops[k] / tot) + "%" : "-", 9)).join("")) }
// what every tool uses vs what only some use
const every = KINDS.filter(k => Object.values(out).every(t => t.ops[k] > 0)), some = KINDS.filter(k => !every.includes(k))
console.log("\nused by every tool:", every.join(", "))
for (const k of some) console.log("only in:", k, "->", Object.entries(out).filter(([, t]) => t.ops[k] > 0).map(([n]) => n).join(", ") || "none")
for (const [t, v] of Object.entries(out)) console.log(t, "<-", v.files.join(" | "))
