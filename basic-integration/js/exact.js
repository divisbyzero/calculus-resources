// Exact numbers: sums of rational multiples of a few basis numbers (1, √2, √3, powers of π
// and e, ln m, and 1/ln a or 1/π), so that values of definite integrals can be written exactly,
// as in \frac{\pi}{4} + 1. Also the points used as limits of integration.
import { Q, qadd, qmul } from './q.js';

// A basis number. den: a denominator (1/ln 2), written under the fraction bar.
const basis = (key, v, tex, plain, den = false) => ({ key, v, tex, plain, den });
export const ONE = basis('1', 1, '', '');
export const root = (n) => basis(`r${n}`, Math.sqrt(n), `\\sqrt{${n}}`, `sqrt(${n})`);
export const piPow = (k) => (k === 0 ? ONE : k === -1 ? basis('pi-1', 1 / Math.PI, '\\pi', 'pi', true) : basis(`pi${k}`, Math.PI ** k, k === 1 ? '\\pi' : `\\pi^{${k}}`, k === 1 ? 'pi' : `pi^${k}`));
export const ePow = (k) => (k === 0 ? ONE : basis(`e${k}`, Math.exp(k), k === 1 ? 'e' : `e^{${k}}`, k === 1 ? 'e' : `e^(${k})`));
export const lnOf = (m) => basis(`ln${m}`, Math.log(m), `\\ln ${m}`, `ln(${m})`);
export const overLn = (a) => basis(`1/ln${a}`, 1 / Math.log(a), `\\ln ${a}`, `ln(${a})`, true);

// ---------- sums ----------

// A number is a list of { q, b } with different b and no zero q.
const tidy = (list) => {
  const out = [];
  for (const { q, b } of list) {
    const at = out.findIndex((t) => t.b.key === b.key);
    if (at < 0) out.push({ q, b });
    else out[at] = { q: qadd(out[at].q, q), b };
  }
  return out.filter((t) => t.q.p !== 0);
};
export const X = (q, b = ONE) => tidy([{ q: typeof q === 'number' ? Q(q) : q, b }]);
export const xadd = (...xs) => tidy(xs.flat());
export const xscale = (x, c) => tidy(x.map((t) => ({ q: qmul(t.q, typeof c === 'number' ? Q(c) : c), b: t.b })));
export const xsub = (a, b) => xadd(a, xscale(b, -1));
export const xval = (x) => x.reduce((s, t) => s + (t.q.p / t.q.q) * t.b.v, 0);
export const isRational = (x) => x.every((t) => t.b.key === '1');
export const asQ = (x) => (x.length ? x[0].q : Q(0)); // for a rational x
// x/π, if it can be written with this basis (or null)
export function overPi(x) {
  const out = [];
  for (const t of x) {
    const b = { 1: piPow(-1), pi1: ONE, pi2: piPow(1) }[t.b.key];
    if (!b) return null;
    out.push({ q: t.q, b });
  }
  return tidy(out);
}
// Small enough numbers to be worth asking for.
export const isNice = (x, top = 200, bottom = 24) => x.every((t) => Math.abs(t.q.p) <= top && t.q.q <= bottom);

function termTex({ q, b }) {
  const p = Math.abs(q.p);
  if (b.den) return `\\frac{${p}}{${q.q === 1 ? '' : q.q}${b.tex}}`;
  const top = b.key === '1' ? `${p}` : `${p === 1 ? '' : p}${b.tex}`;
  return q.q === 1 ? top : `\\frac{${top}}{${q.q}}`;
}
function termPlain({ q, b }) {
  const p = Math.abs(q.p);
  if (b.den) return `${p}/(${q.q === 1 ? '' : q.q + '*'}${b.plain})`;
  const top = b.key === '1' ? `${p}` : p === 1 ? b.plain : `${p}*${b.plain}`;
  return q.q === 1 ? top : `${top}/${q.q}`;
}
const join = (x, one) => {
  if (!x.length) return '0';
  // a positive term first, if there is one
  const i = x[0].q.p < 0 ? Math.max(0, x.findIndex((t) => t.q.p > 0)) : 0;
  const list = [x[i], ...x.filter((_, k) => k !== i)];
  return list.map((t, k) => (t.q.p < 0 ? (k ? ' - ' : '-') : k ? ' + ' : '') + one(t)).join('');
};
export const xtex = (x) => join(x, termTex);
export const xplain = (x) => join(x, termPlain);
// In parentheses when it is negative or a sum, for subtracting.
export const xparen = (x) => (x.length > 1 || (x.length && x[0].q.p < 0) ? `\\left(${xtex(x)}\\right)` : xtex(x));

// An answer: { v, tex, plain }
export const value = (x) => ({ v: xval(x), tex: xtex(x), plain: xplain(x) });

// ---------- points (limits of integration) ----------

// { kind: 'q' | 'pi' | 'e' | 'ln' | 'root', q?, k?, m?, x: the exact number, v, tex, plain }
const point = (kind, x, more) => ({ kind, x, ...value(x), ...more });
export const ptQ = (p, q = 1) => point('q', X(Q(p, q)), { q: Q(p, q) });
export const ptPi = (p, q = 1) => (p === 0 ? ptQ(0) : point('pi', X(Q(p, q), piPow(1)), { q: Q(p, q) }));
export const ptE = (k) => (k === 0 ? ptQ(1) : point('e', X(1, ePow(k)), { k }));
export const ptLn = (m) => (m === 1 ? ptQ(0) : point('ln', X(1, lnOf(m)), { m }));
export const ptRoot = (p, q, n) => point('root', X(Q(p, q), root(n)), { q: Q(p, q), n });
