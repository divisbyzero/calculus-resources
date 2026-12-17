// Polynomials with integer coefficients, as arrays [c0, c1, c2, …] (c0 the constant term).
import { Q, qadd, qmul } from './q.js';

export const trim = (c) => {
  const a = [...c];
  while (a.length > 1 && a[a.length - 1] === 0) a.pop();
  return a;
};
export const deg = (c) => trim(c).length - 1;
export const lead = (c) => trim(c)[deg(c)];
export function pmul(a, b) {
  const out = Array(a.length + b.length - 1).fill(0);
  a.forEach((x, i) => b.forEach((y, j) => (out[i + j] += x * y)));
  return trim(out);
}
export const pscale = (a, k) => trim(a.map((x) => x * k));
export function padd(a, b) {
  const out = Array(Math.max(a.length, b.length)).fill(0);
  a.forEach((x, i) => (out[i] += x));
  b.forEach((x, i) => (out[i] += x));
  return trim(out);
}
// k(x − r1)(x − r2)…
export const fromRoots = (roots, k = 1) => roots.reduce((p, r) => pmul(p, [-r, 1]), [k]);
export const peval = (c, x) => c.reduce((s, a, i) => s + a * x ** i, 0);
// at an exact fraction
export const pevalQ = (c, x) => c.reduce((s, a, i) => qadd(s, qmul(Q(a), Q(x.p ** i, x.q ** i))), Q(0));

// LaTeX, highest power first: 3x^2 - 5x + 6. order 'up' puts the constant first (4 - 3x^2).
export function ptex(c, v = 'x', order = 'down') {
  const terms = [];
  trim(c).forEach((a, i) => {
    if (a) terms.push([a, i]);
  });
  if (!terms.length) return '0';
  if (order === 'down') terms.reverse();
  return terms
    .map(([a, i], k) => {
      const mag = Math.abs(a);
      const coef = i === 0 ? `${mag}` : mag === 1 ? '' : `${mag}`;
      const pow = i === 0 ? '' : i === 1 ? v : `${v}^{${i}}`;
      const sign = a < 0 ? (k === 0 ? '-' : ' - ') : k === 0 ? '' : ' + ';
      return `${sign}${coef}${pow}`;
    })
    .join('');
}
// math.js code
export function pcode(c, v = 'x') {
  const terms = trim(c)
    .map((a, i) => (a ? `${a < 0 ? '-' : '+'}${Math.abs(a)}${i === 0 ? '' : `*${v}${i > 1 ? `^${i}` : ''}`}` : ''))
    .filter(Boolean);
  if (!terms.length) return '0';
  return `(${terms.join('').replace(/^\+/, '')})`;
}
// as typed: x^2 - 5x + 6
export const pplain = (c, v = 'x') => ptex(c, v).replace(/\{(\d+)\}/g, '$1');

// The factor x − r, in LaTeX: x - 3, x + 2, x.
export const linTex = (r, v = 'x') => (r === 0 ? v : `${v} ${r > 0 ? '-' : '+'} ${Math.abs(r)}`);
export const linPlain = linTex;
