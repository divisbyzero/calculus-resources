// Polynomials with exact (fraction) coefficients.
//
//   A polynomial in x and y is a Map from "i,j" (the powers of x and y) to a fraction.
//   A polynomial in one variable t is an array of fractions, a[k] the coefficient of t^k.
//
// These give the problems exact answers: partial derivatives, critical points (as
// rational roots), the restriction of f to a piece of boundary, and the values of f.
import { Q, ZERO, ONE, qadd, qmul, qneg, qsub, qdiv, qzero, qeq, qval, qtex, qplain, qcmp } from './q.js';

// ---------- polynomials in x and y ----------

const key = (i, j) => `${i},${j}`;
const unkey = (k) => k.split(',').map(Number);

// poly([[c, i, j], ...]): the sum of c x^i y^j (c a number or a fraction)
export function poly(terms) {
  const m = new Map();
  for (const [c, i, j] of terms) {
    const q = typeof c === 'number' ? Q(c) : c;
    const k = key(i, j);
    m.set(k, qadd(m.get(k) || ZERO, q));
  }
  return clean(m);
}
function clean(m) {
  for (const [k, c] of [...m]) if (qzero(c)) m.delete(k);
  return m;
}
export const padd = (a, b) => {
  const m = new Map(a);
  for (const [k, c] of b) m.set(k, qadd(m.get(k) || ZERO, c));
  return clean(m);
};
export const pscale = (a, c) => clean(new Map([...a].map(([k, v]) => [k, qmul(v, typeof c === 'number' ? Q(c) : c)])));
export const psub = (a, b) => padd(a, pscale(b, -1));
export function pmul(a, b) {
  const m = new Map();
  for (const [k1, c1] of a)
    for (const [k2, c2] of b) {
      const [i1, j1] = unkey(k1);
      const [i2, j2] = unkey(k2);
      const k = key(i1 + i2, j1 + j2);
      m.set(k, qadd(m.get(k) || ZERO, qmul(c1, c2)));
    }
  return clean(m);
}
// the partial derivative with respect to 'x' or 'y'
export function pd(a, v) {
  const m = new Map();
  for (const [k, c] of a) {
    const [i, j] = unkey(k);
    const n = v === 'x' ? i : j;
    if (!n) continue;
    m.set(v === 'x' ? key(i - 1, j) : key(i, j - 1), qmul(c, Q(n)));
  }
  return clean(m);
}
const qpow = (q, n) => {
  let r = ONE;
  for (let i = 0; i < n; i++) r = qmul(r, q);
  return r;
};
// the value at a point with fraction coordinates
export function pat(a, [x, y]) {
  let s = ZERO;
  for (const [k, c] of a) {
    const [i, j] = unkey(k);
    s = qadd(s, qmul(c, qmul(qpow(x, i), qpow(y, j))));
  }
  return s;
}
// the value at a point with number coordinates
export function pnum(a, x, y) {
  let s = 0;
  for (const [k, c] of a) {
    const [i, j] = unkey(k);
    s += qval(c) * x ** i * y ** j;
  }
  return s;
}
export const pzero = (a) => a.size === 0;
export const pdegree = (a) => Math.max(0, ...[...a.keys()].map((k) => unkey(k).reduce((s, n) => s + n, 0)));
// the terms in v alone (no other variable): what a student who forgets to hold the other variable fixed
// differentiates wrongly
export const pOnly = (a, v) => new Map([...a].filter(([k]) => unkey(k)[v === 'x' ? 1 : 0] === 0 && unkey(k)[v === 'x' ? 0 : 1] > 0));

// Terms in order: highest total degree first, then higher powers of x first.
function order(a) {
  return [...a].map(([k, c]) => [unkey(k), c]).sort(([[i1, j1]], [[i2, j2]]) => i2 + j2 - (i1 + j1) || i2 - i1);
}
const mono = (i, j, x, y, plain) => {
  const p = (v, n) => (n === 0 ? '' : n === 1 ? v : plain ? `${v}^${n}` : `${v}^{${n}}`);
  return plain ? [p(x, i), p(y, j)].filter(Boolean).join('*') : `${p(x, i)}${p(y, j)}`;
};
function show(terms, plain) {
  if (!terms.length) return '0';
  let out = '';
  terms.forEach(([m, c], n) => {
    const neg = c.p < 0;
    const a = neg ? qneg(c) : c;
    const one = qeq(a, ONE);
    const coef = one && m ? '' : plain ? qplain(a) : qtex(a);
    const body = m ? (coef ? (plain ? `${coef}*${m}` : `${coef}${m}`) : m) : coef || '1';
    out += n === 0 ? (neg ? '-' : '') + body : neg ? ` - ${body}` : ` + ${body}`;
  });
  return out;
}
// in LaTeX, and as a student would type it
export const ptex = (a, [x, y] = ['x', 'y']) => show(order(a).map(([[i, j], c]) => [mono(i, j, x, y, false), c]), false);
export const pplain = (a, [x, y] = ['x', 'y']) => show(order(a).map(([[i, j], c]) => [mono(i, j, x, y, true), c]), true);

// ---------- polynomials in one variable ----------

const utrim = (u) => {
  const a = [...u];
  while (a.length && qzero(a[a.length - 1])) a.pop();
  return a;
};
export const uconst = (c) => utrim([typeof c === 'number' ? Q(c) : c]);
export const ulin = (c0, c1) => utrim([c0, c1].map((c) => (typeof c === 'number' ? Q(c) : c)));
export function uadd(a, b) {
  const n = Math.max(a.length, b.length);
  return utrim(Array.from({ length: n }, (_, k) => qadd(a[k] || ZERO, b[k] || ZERO)));
}
export function umul(a, b) {
  if (!a.length || !b.length) return [];
  const r = Array.from({ length: a.length + b.length - 1 }, () => ZERO);
  a.forEach((c1, i) => b.forEach((c2, j) => (r[i + j] = qadd(r[i + j], qmul(c1, c2)))));
  return utrim(r);
}
const upow = (a, n) => {
  let r = [ONE];
  for (let i = 0; i < n; i++) r = umul(r, a);
  return r;
};
export const uderiv = (a) => utrim(a.slice(1).map((c, k) => qmul(c, Q(k + 1))));
export function uat(a, t) {
  let s = ZERO;
  for (let k = a.length - 1; k >= 0; k--) s = qadd(qmul(s, t), a[k]);
  return s;
}
export const unum = (a, t) => a.reduce((s, c, k) => s + qval(c) * t ** k, 0);
// f(X(t), Y(t)): f restricted to a curve
export function restrict(f, X, Y) {
  let r = [];
  for (const [k, c] of f) {
    const [i, j] = unkey(k);
    r = uadd(r, umul([c], umul(upow(X, i), upow(Y, j))));
  }
  return r;
}
export const utex = (a, t = 'x') => show(utrim(a).map((c, k) => [k, c]).filter(([, c]) => !qzero(c)).reverse().map(([k, c]) => [k === 0 ? '' : k === 1 ? t : `${t}^{${k}}`, c]), false);
export const uplain = (a, t = 'x') => show(utrim(a).map((c, k) => [k, c]).filter(([, c]) => !qzero(c)).reverse().map(([k, c]) => [k === 0 ? '' : k === 1 ? t : `${t}^${k}`, c]), true);

// The rational roots of a (each once), in increasing order, and whether those are all its real roots
// in the closed interval [lo, hi] (lo, hi fractions).
export function rationalRoots(a, lo, hi) {
  let u = utrim(a);
  if (u.length <= 1) return { roots: [], complete: u.length === 1 || false, constant: true };
  // integer coefficients
  const L = u.reduce((l, c) => lcm(l, c.q), 1);
  let ints = u.map((c) => (c.p * L) / c.q);
  const roots = [];
  // t = 0
  while (ints.length > 1 && ints[0] === 0) {
    ints = ints.slice(1);
    if (!roots.some((r) => qzero(r))) roots.push(ZERO);
  }
  const lead = Math.abs(ints[ints.length - 1]);
  const last = Math.abs(ints[0]);
  const cands = [];
  for (const p of divisors(last)) for (const q of divisors(lead)) cands.push(Q(p, q), Q(-p, q));
  let rest = ints.map((n) => Q(n));
  for (const c of cands) {
    if (roots.some((r) => qeq(r, c))) continue;
    if (qzero(uat(rest, c))) {
      roots.push(c);
      while (rest.length > 1 && qzero(uat(rest, c))) rest = synth(rest, c);
    }
  }
  roots.sort(qcmp);
  // what's left has no rational roots: does it have real roots in [lo, hi]?
  let complete = true;
  if (rest.length === 3) {
    const [c, b, A] = rest.map(qval);
    const disc = b * b - 4 * A * c;
    if (disc >= 0) {
      for (const r of [(-b - Math.sqrt(disc)) / (2 * A), (-b + Math.sqrt(disc)) / (2 * A)]) if (r >= qval(lo) - 1e-9 && r <= qval(hi) + 1e-9) complete = false;
    }
  } else if (rest.length > 3) {
    const f = (t) => unum(rest, t);
    const N = 2000;
    let prev = f(qval(lo));
    for (let k = 1; k <= N; k++) {
      const t = qval(lo) + ((qval(hi) - qval(lo)) * k) / N;
      const v = f(t);
      if (prev === 0 || v === 0 || prev * v < 0 || Math.abs(v) < 1e-7) complete = false;
      prev = v;
    }
  }
  return { roots, complete };
}
function lcm(a, b) {
  const g = (x, y) => (y ? g(y, x % y) : x);
  return (a / g(a, b)) * b;
}
function divisors(n) {
  n = Math.abs(n);
  if (n === 0) return [0];
  const d = [];
  for (let i = 1; i <= n; i++) if (n % i === 0) d.push(i);
  return d;
}
// divide by (t - r), r a root
function synth(a, r) {
  const n = a.length - 1;
  const out = Array.from({ length: n }, () => ZERO);
  let carry = ZERO;
  for (let k = n; k >= 1; k--) {
    carry = qadd(qmul(carry, r), a[k]);
    out[k - 1] = carry;
  }
  return out;
}

// Solve a x + b y = c, d x + e y = f exactly; null if there isn't exactly one solution.
export function solve2(a, b, c, d, e, f) {
  const det = qsub(qmul(a, e), qmul(b, d));
  if (qzero(det)) return null;
  return [qdiv(qsub(qmul(c, e), qmul(b, f)), det), qdiv(qsub(qmul(a, f), qmul(c, d)), det)];
}
// the coefficient of x^i y^j
export const coef = (a, i, j) => a.get(key(i, j)) || ZERO;
