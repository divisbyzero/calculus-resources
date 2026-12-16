// Exact fractions.

const gcd = (a, b) => {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a || 1;
};

// A reduced fraction p/q with q > 0.
export function Q(p, q = 1) {
  if (q === 0) throw new Error('division by zero');
  if (q < 0) {
    p = -p;
    q = -q;
  }
  const g = gcd(p, q);
  return { p: p / g, q: q / g };
}
export const ZERO = Q(0);
export const ONE = Q(1);
export const qmul = (a, b) => Q(a.p * b.p, a.q * b.q);
export const qadd = (a, b) => Q(a.p * b.q + b.p * a.q, a.q * b.q);
export const qneg = (a) => Q(-a.p, a.q);
export const qsub = (a, b) => qadd(a, qneg(b));
export const qdiv = (a, b) => Q(a.p * b.q, a.q * b.p);
export const qeq = (a, b) => a.p === b.p && a.q === b.q;
export const qval = (a) => a.p / a.q;
export const qcmp = (a, b) => a.p * b.q - b.p * a.q; // < 0, 0, > 0
export const qzero = (a) => a.p === 0;
export const qint = (n) => Q(n);

// The number p/q in LaTeX.
export const qtex = (a) => (a.q === 1 ? `${a.p}` : `${a.p < 0 ? '-' : ''}\\frac{${Math.abs(a.p)}}{${a.q}}`);
// As a student would type it: 3, -2, 1/2, -3/2.
export const qplain = (a) => (a.q === 1 ? `${a.p}` : `${a.p}/${a.q}`);
