// hexternary.mjs — balanced ternary (- 0 +) for Design, from the ternary logic table the user shared.
// Trits are -1, 0, +1. Every operation is a rule, no lookup table.
export const T = { NEG: -1, ZERO: 0, POS: 1 };
const sign = x => (x > 0) - (x < 0);

export const neg = a => -a;                                   // inversion
export const and = (a, b) => Math.min(a, b);                  // AND = min
export const or = (a, b) => Math.max(a, b);                   // OR = max
export const cmp = (a, b) => sign(a - b);                     // comparison: a>b +, a=b 0, a<b -
export const imp = (a, b) => Math.max(-a, b);                // implication (Kleene form: not-a OR b); the shared table's cells were not legible enough to copy
export const mul = (a, b) => a * b;                           // multiplication = conditional negation
/** half adder: sum is ternary XOR (a+b folded back into -1..+1), carry is what spills over */
export function halfAdd(a, b) { const s = a + b; return s > 1 ? { sum: s - 3, carry: 1 } : s < -1 ? { sum: s + 3, carry: -1 } : { sum: s, carry: 0 }; }

/** Balanced-ternary number <-> integer (least significant trit first). */
export function toTrits(n, width) {
  const out = [];
  for (let i = 0; i < width; i++) { let r = ((n % 3) + 3) % 3; if (r === 2) r = -1; out.push(r); n = (n - r) / 3; }
  return out;
}
export const fromTrits = t => t.reduce((s, x, i) => s + x * 3 ** i, 0);

/** Design's change: add a ternary step with carry, place by place (like a count rolling over). */
export function addTrits(a, b) {
  const out = []; let carry = 0;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const h1 = halfAdd(a[i] ?? 0, b[i] ?? 0), h2 = halfAdd(h1.sum, carry);
    out.push(h2.sum); carry = h1.carry + h2.carry;
  }
  if (carry) out.push(carry);
  return out;
}
