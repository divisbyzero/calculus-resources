// Exact fractions.

const gcd = (a, b) => {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a || 1;
};

// A reduced fraction p/q with q > 0.
export function Q(p, q = 1) {
  if (q < 0) {
    p = -p;
    q = -q;
  }
  const g = gcd(p, q);
  return { p: p / g, q: q / g };
}
export const qmul = (a, b) => Q(a.p * b.p, a.q * b.q);
export const qadd = (a, b) => Q(a.p * b.q + b.p * a.q, a.q * b.q);
export const qneg = (a) => Q(-a.p, a.q);
export const qeq = (a, b) => a.p === b.p && a.q === b.q;
export const qval = (a) => a.p / a.q;

// The number p/q in LaTeX.
export const qtex = (a) => (a.q === 1 ? `${a.p}` : `${a.p < 0 ? '-' : ''}\\frac{${Math.abs(a.p)}}{${a.q}}`);
// An exponent: 3, -2, 1/2, -3/2 (a slash reads better than \frac up there).
export const qexp = (a) => (a.q === 1 ? `${a.p}` : `${a.p}/${a.q}`);
