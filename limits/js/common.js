// Helpers shared by the problem generators.
import { checkValue } from './check.js';

export const frac = (a, b) => `\\frac{${a}}{${b}}`;
export const dfrac = (a, b) => `\\dfrac{${a}}{${b}}`;

export const shuffler = (r) => (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r.next() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
// k distinct items from arr
export const sample = (r, arr, k) => shuffler(r)(arr).slice(0, k);
// pick with weights: [[weight, value], …]
export function weighted(r, list) {
  const total = list.reduce((s, [w]) => s + w, 0);
  let x = r.next() * total;
  for (const [w, v] of list) {
    if ((x -= w) < 0) return v;
  }
  return list[list.length - 1][1];
}

// One answer box, with what comes before and after it.
// kind: 'limit' (buttons for ∞, −∞ and DNE; the default when the lead has \lim) or 'value'
// (a button for undefined).
export const row = (lead, key = 'a', trail, kind) => [{ tex: lead }, { key, kind }, ...(trail ? [{ tex: trail }] : [])];

// Where x goes: a number (LaTeX), with a side: '-' (from the left), '+' (from the right) or ''.
export const toTex = (at, side = '') => `${at}${side ? `^${side}` : ''}`;
// \lim_{x \to 3^-}
export const limTex = (at, side = '') => `\\lim_{x \\to ${toTex(at, side)}}`;
export const SIDE_WORDS = { '-': 'from the left', '+': 'from the right', '': '' };

// A step with one answer box for a value: "lhs = [ ]".
export function valueStep(lhs, target, opts, hints, extra = {}) {
  return {
    rows: [row(`${lhs} =`)],
    check: (v) => checkValue(v.a, target, opts),
    answer: { a: target.plain },
    hints,
    ...extra,
  };
}

// Number formatting for LaTeX: −3 in parentheses where it's plugged in.
export const paren = (n) => (n < 0 ? `(${n})` : `${n}`);
// a·x with a coefficient: 3x, x, -x
export const cx = (a, v = 'x') => (a === 1 ? v : a === -1 ? `-${v}` : `${a}${v}`);
export const cxCode = (a, v = 'x') => `(${a}*${v})`;

// Tidy factored forms built from roots, where a root of 0 gives the factor (x):
// (x + 2)(x) → x(x + 2), 2(x) → 2x, -(x) → -x. Leaves f(x), \ln(x), e^(x) alone.
export const tidyTex = (s) =>
  s
    .replace(/((?:\([^()]*\))+)\(x\)/g, 'x$1')
    .replace(/(?<![A-Za-z\\^_])\(x\)/g, 'x');
