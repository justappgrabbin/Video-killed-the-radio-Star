// all16.mjs — the lifecycle search with all 16 two-input Boolean functions as units,
// alongside NAND-only lifecycle.js (kept unchanged). A unit is [a, b, f]; f (0..15) is the
// truth table read as bits: output for inputs (a,b) is bit (a*2+b) of f.
export const run16 = (f, a, b) => (f >> (a * 2 + b)) & 1;
export const NAME16 = { 0:"FALSE",1:"NOR",2:"B_AND_NOT_A",3:"NOT_A",4:"A_AND_NOT_B",5:"NOT_B",6:"XOR",7:"NAND",
  8:"AND",9:"XNOR",10:"B",11:"A_IMPLIES_B",12:"A",13:"B_IMPLIES_A",14:"OR",15:"TRUE" };
// fix ordering: bit index = a*2+b, so recompute names from truth tables to be safe
for (let f = 0; f < 16; f++) { const t = [0,1,2,3].map(i => run16(f, i >> 1, i & 1)).join("");
  NAME16[f] = { "0000":"FALSE","1000":"NOR","0100":"NOT_A_AND_B","1100":"NOT_A","0010":"A_AND_NOT_B","1010":"NOT_B","0110":"XOR","1110":"NAND",
    "0001":"AND","1001":"XNOR","0101":"B","1101":"A_IMPLIES_B","0011":"A","1011":"B_IMPLIES_A","0111":"OR","1111":"TRUE" }[t]; }
const runC = (gates, ins) => { const v = [...ins]; for (const [a, b, f] of gates) v.push(run16(f, v[a], v[b])); return v[v.length - 1]; };
export function experiment16(need, maxGates = 4) {
  let tried = 0;
  for (let i = 0; i < need.arity; i++) { tried++; if (need.cases.every(c => c.args[i] === c.out)) return { gates: [], wire: i, tried }; }
  for (let g = 1; g <= maxGates; g++) { const gates = []; let found = null;
    const rec = k => { if (found) return; if (k === g) { tried++; if (need.cases.every(c => runC(gates, c.args) === c.out)) found = gates.map(x => [...x]); return; }
      const n = need.arity + k; for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) for (let f = 0; f < 16; f++) { gates.push([a, b, f]); rec(k + 1); gates.pop(); if (found) return; } };
    rec(0); if (found) return { gates: found, tried }; }
  return { gates: null, tried };
}

// clone: the arrangement written out standalone (same idea as lifecycle.js cloneModule)
export function clone16(name, arity, sol) {
  const ins = Array.from({ length: arity }, (_, i) => String.fromCharCode(97 + i)), v = [...ins], lines = [];
  if (sol.wire !== undefined) return `// grown by the swarm: ${name} = input ${ins[sol.wire]}\nexport function ${name}(${ins.join(", ")}) { return ${ins[sol.wire]} ? 1 : 0; }\n`;
  sol.gates.forEach(([a, b, f], i) => { lines.push(`  const g${i} = (${f} >> ((${v[a]} ? 2 : 0) + (${v[b]} ? 1 : 0))) & 1;   // unit ${i}: ${NAME16[f]}`); v.push(`g${i}`); });
  return `// grown by the swarm from ${sol.gates.length} unit(s) of the 16 Boolean functions; standalone\nexport function ${name}(${ins.join(", ")}) {\n${lines.join("\n")}\n  return ${v.at(-1)};\n}\n`;
}
