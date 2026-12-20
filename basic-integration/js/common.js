// Helpers shared by the problem generators.
import { Q, qadd, num } from './q.js';
import { RULES, rulesTex, sumf, sumF, joinTex, powTex, power } from './terms.js';
import { checkAnti } from './check.js';

// pick with weights: [[weight, value], …]
export function weighted(r, list) {
  const total = list.reduce((s, [w]) => s + w, 0);
  let x = r.next() * total;
  for (const [w, v] of list) if ((x -= w) < 0) return v;
  return list[list.length - 1][1];
}
export function shuffle(r, arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r.next() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export const sample = (r, arr, k) => shuffle(r, arr).slice(0, k);
// Try a generator until it gives something (not null).
export function retry(fn, n = 400) {
  for (let i = 0; i < n; i++) {
    const out = fn(i);
    if (out) return out;
  }
  throw new Error('no problem found');
}

// One answer box after some math.
export const row = (lead, key = 'a', size) => [{ tex: lead }, { key, size }];
// a, b and c
export const listOf = (xs) => (xs.length < 3 ? xs.join(' and ') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
export const signed = (n) => (n < 0 ? `- ${-n}` : `+ ${n}`);

// ---------- integrals in LaTeX ----------

export const intTex = (ftex, v = 'x') => `\\int ${ftex}\\,d${v}`;
export const defTex = (ftex, a, b, v = 'x') => `\\int_{${a.tex}}^{${b.tex}} ${ftex}\\,d${v}`;
// An integrand in parentheses, when it's a sum.
export const wrap = (terms, tex) => (terms.length > 1 ? `\\left(${tex}\\right)` : tex);
// F(x) |_a^b
export const barTex = (terms, tex, a, b) => `\\left. ${wrap(terms, tex)} \\,\\right|_{${a.tex}}^{${b.tex}}`;

// The antiderivative before simplifying, with the power rule written out: 3 · x^5/5 + sin x
export function unsimplified(terms, v = 'x') {
  if (!terms.some((t) => t.rule === 'pow')) return null;
  const one = (t) => {
    if (t.rule !== 'pow') return t.F.tex;
    const m = qadd(t.n, Q(1));
    const body = `\\frac{${powTex(m, v)}}{${m.q === 1 ? m.p : `${m.p}/${m.q}`}}`;
    if (t.c.q === 1 && Math.abs(t.c.p) === 1) return `${t.c.p < 0 ? '-' : ''}${body}`;
    return `${num(t.c).tex} \\cdot ${body}`;
  };
  return joinTex(terms.map(one));
}

// ---------- words about the rules ----------

const RULE_HINT = {
  const: 'What function has a constant derivative?',
  pow: 'Use the power rule: add $1$ to the exponent, then divide by the new exponent.',
  recip: 'The power rule doesn’t work here: $\\frac{1}{x} = x^{-1},$ and adding $1$ to the exponent would mean dividing by $0.$ Which function has derivative $\\frac{1}{x}?$',
  exp: 'Which function is its own derivative?',
  sin: 'Which function has derivative $\\sin x?$ Watch the sign.',
  cos: 'Which function has derivative $\\cos x?$ Watch the sign.',
  sec2: 'Which trig function has derivative $\\sec^2 x?$',
  csc2: 'Which trig function has derivative $-\\csc^2 x?$',
  sectan: 'Which trig function has derivative $\\sec x\\tan x?$',
  csccot: 'Which trig function has derivative $-\\csc x\\cot x?$',
  base: 'The derivative of $a^x$ is $a^x \\ln a.$ How do you undo the factor of $\\ln a?$',
  atan: 'This looks like the derivative of an inverse trig function: the one with a sum of squares in the denominator.',
  asin: 'This looks like the derivative of an inverse trig function: the one with a square root in the denominator.',
};
export const ruleHint = (rule) => RULE_HINT[rule];
// The rules used, as a sentence.
export function useRules(terms) {
  const keys = rulesTex(terms);
  return `${listOf(keys.map((k) => `$${RULES[k]}$`))}.`;
}

// ---------- the parts of an indefinite-integral problem ----------

// item: { f: the integrand as given, terms, show?: the integrand rewritten (LaTeX), extra }
export const antiStep = (item, hints, opts = {}) => ({
  rows: [row(`${intTex(wrap(item.sum ? [1, 2] : [1], item.f.tex))} =`)],
  check: (v) => checkAnti(v.a, item.terms, { extra: item.extra, given: item.f.tex }),
  answer: { a: `${sumF(item.terms).s} + C` },
  answerTex: { a: `${sumF(item.terms).tex} + C` },
  hints,
  ...opts,
});

export function antiSolution(item) {
  const { terms } = item;
  const F = sumF(terms).tex;
  const lines = [];
  if (item.show) lines.push(intTex(wrap(terms, item.show)));
  const mid = unsimplified(terms);
  if (mid) lines.push(`${mid} + C`);
  lines.push(`${F} + C`);
  const lead = intTex(wrap(item.sum ? [1, 2] : [1], item.f.tex));
  return (
    `$$\\begin{aligned} ${lead} &= ${lines.join(' \\\\ &= ')} \\end{aligned}$$` +
    `<p class="check-line">Check: $\\dfrac{d}{dx}\\left( ${F} \\right) = ${sumf(terms).tex}.$</p>`
  );
}

// ---------- random terms ----------

export const coef = (r, top = 6) => r.pick([1, 1, 2, 3, 4, 5, 6].filter((c) => c <= top)) * (r.next() < 0.3 ? -1 : 1);
export const mono = (r, n) => {
  // a coefficient that often divides nicely by the new exponent
  const c = r.next() < 0.55 ? (n + 1) * r.pick([1, 1, 2]) : r.int(1, 6);
  return power(r.next() < 0.3 ? -c : c, n);
};
// A polynomial: terms with different powers, highest first.
export function poly(r, count, top = 4) {
  const ns = sample(r, Array.from({ length: top + 1 }, (_, i) => i), count).sort((a, b) => b - a);
  const ts = ns.map((n) => mono(r, n));
  return ts[0].c.p < 0 && r.next() < 0.7 ? [power(-ts[0].c.p, ts[0].n), ...ts.slice(1)] : ts;
}
