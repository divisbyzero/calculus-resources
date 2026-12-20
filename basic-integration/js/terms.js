// The basic integrals. Every integrand in this app is a sum of terms, and each term is a
// constant times one function that a basic rule integrates:
//   { kind, c, f, F, rule, at(point), wrongs }
// f and F are { s, tex }: math.js code and LaTeX for the term and its antiderivative, at(point)
// is the exact value of F there (see exact.js; null when it has no nice form), rule is a key of
// RULES, and wrongs lists common mistakes, [{ s, why }], as wrong antiderivatives of the term.
import { E, Q, qadd, qmul, qs, coefTex, scale, over, num } from './q.js';
import { X, xscale, xadd, xtex, root, piPow, ePow, lnOf, overLn } from './exact.js';

export const RULES = {
  const: '\\int k\\,dx = kx + C',
  pow: '\\int x^n\\,dx = \\frac{x^{n+1}}{n+1} + C \\;\\; (n \\ne -1)',
  recip: '\\int \\frac{1}{x}\\,dx = \\ln|x| + C',
  exp: '\\int e^x\\,dx = e^x + C',
  sin: '\\int \\sin x\\,dx = -\\cos x + C',
  cos: '\\int \\cos x\\,dx = \\sin x + C',
  sec2: '\\int \\sec^2 x\\,dx = \\tan x + C',
  csc2: '\\int \\csc^2 x\\,dx = -\\cot x + C',
  sectan: '\\int \\sec x\\tan x\\,dx = \\sec x + C',
  csccot: '\\int \\csc x\\cot x\\,dx = -\\csc x + C',
  base: '\\int a^x\\,dx = \\frac{a^x}{\\ln a} + C',
  atan: '\\int \\frac{1}{a^2 + x^2}\\,dx = \\frac{1}{a}\\arctan\\left(\\frac{x}{a}\\right) + C',
  asin: '\\int \\frac{1}{\\sqrt{a^2 - x^2}}\\,dx = \\arcsin\\left(\\frac{x}{a}\\right) + C',
};

const q = (c) => (typeof c === 'number' ? Q(c) : c);
const times = (c, s) => `(${qs(c)})*(${s})`;
// c/x^2, 3/(1 + x^2): the constant on top of a fraction
const onTop = (c, den) => (c.q === 1 ? `${c.p < 0 ? '-' : ''}\\frac{${Math.abs(c.p)}}{${den}}` : `${coefTex(c)} \\cdot \\frac{1}{${den}}`);

// ---------- values at points ----------

// An integer's exact d-th root, or null
function exactRoot(n, d) {
  const s = Math.round(Math.abs(n) ** (1 / d));
  return s ** d === Math.abs(n) && (n >= 0 || d % 2) ? Math.sign(n) * s : null;
}
function powAt(m, pt) {
  if (pt.kind === 'pi') return m.q === 1 && (m.p === 1 || m.p === 2) ? X(Q(pt.q.p ** m.p, pt.q.q ** m.p), piPow(m.p)) : null;
  if (pt.kind === 'e') return m.q === 1 ? X(1, ePow(pt.k * m.p)) : null;
  if (pt.kind === 'ln') return m.p === 1 && m.q === 1 ? X(1, lnOf(pt.m)) : null;
  if (pt.kind === 'root') return m.p === 1 && m.q === 1 ? pt.x : null;
  const top = exactRoot(pt.q.p, m.q);
  const bottom = exactRoot(pt.q.q, m.q);
  if (top === null || bottom === null || (top === 0 && m.p <= 0)) return null;
  const k = Math.abs(m.p);
  return X(m.p > 0 ? Q(top ** k, bottom ** k) : Q(bottom ** k, top ** k));
}
const HALF = Q(1, 2);
// sin(π·k/12) for the standard angles
const SIN = { 0: X(0), 2: X(HALF), 3: X(HALF, root(2)), 4: X(HALF, root(3)), 6: X(1), 8: X(HALF, root(3)), 9: X(HALF, root(2)), 10: X(HALF), 12: X(0) };
const TAN = { 0: X(0), 2: X(Q(1, 3), root(3)), 3: X(1), 4: X(1, root(3)), 8: X(-1, root(3)), 9: X(-1), 10: X(Q(-1, 3), root(3)), 12: X(0) };
const SEC = { 0: X(1), 2: X(Q(2, 3), root(3)), 3: X(1, root(2)), 4: X(2), 8: X(-2), 9: X(-1, root(2)), 10: X(Q(-2, 3), root(3)), 12: X(-1) };
const twelfths = (pt) => {
  const t = pt.kind === 'pi' ? (12 * pt.q.p) / pt.q.q : pt.kind === 'q' && pt.q.p === 0 ? 0 : NaN;
  return Number.isInteger(t) ? ((t % 24) + 24) % 24 : null;
};
const sinAt = (t) => (t > 12 ? SIN[t - 12] && xscale(SIN[t - 12], -1) : SIN[t]) ?? null;
const cosAt = (t) => sinAt((t + 6) % 24);
const tanAt = (t) => TAN[t % 12] ?? null;
const secAt = (t) => (t > 12 ? secAt(24 - t) : SEC[t] ?? null);
const cscAt = (t) => secAt((t + 18) % 24); // csc x = sec(x − π/2)
const cotAt = (t) => {
  const v = tanAt((t + 6) % 24); // cot x = −tan(x + π/2)
  return v && xscale(v, -1);
};
const trigAt = (fn) => (pt) => {
  const t = twelfths(pt);
  return t === null ? null : fn(t);
};
function lnAt(pt) {
  if (pt.kind === 'e') return X(pt.k);
  if (pt.kind !== 'q' || pt.q.q !== 1 || pt.q.p === 0) return null;
  const n = Math.abs(pt.q.p);
  return n === 1 ? X(0) : X(1, lnOf(n));
}
function expAt(pt) {
  if (pt.kind === 'ln') return X(pt.m);
  return pt.kind === 'q' && pt.q.q === 1 ? X(1, ePow(pt.q.p)) : null;
}
// arctan(x/a)/a and arcsin(x/a), as multiples of π
const inverseAt = (table, a, c) => (pt) => {
  const t = pt.v / a;
  const hit = table.find(([v]) => Math.abs(v - Math.abs(t)) < 1e-12);
  return hit ? X(qmul(c, Q(Math.sign(t) * hit[1], hit[2])), piPow(1)) : null;
};
const ATAN = [[0, 0, 1], [1 / Math.sqrt(3), 1, 6], [1, 1, 4], [Math.sqrt(3), 1, 3]];
const ASIN = [[0, 0, 1], [0.5, 1, 6], [Math.SQRT1_2, 1, 4], [Math.sqrt(3) / 2, 1, 3], [1, 1, 2]];

const scaled = (c, at) => (pt) => {
  const v = at(pt);
  return v && xscale(v, c);
};

// ---------- the terms ----------

// The variable: every builder takes v ('x' or 't').
const expTex = (m) => (m.p === 1 && m.q === 1 ? '' : `^{${m.q === 1 ? m.p : `${m.p}/${m.q}`}}`);
export const powTex = (m, v = 'x') => (m.p === 0 ? '1' : `${v}${expTex(m)}`);

// x^n written in a style: 'pow' (x^{-2}, x^{1/2}), or 'given' (1/x^2, \sqrt{x}, 1/\sqrt{x})
function powE(c, n, v, style) {
  const s = times(c, n.p === 0 ? '1' : `${v}^(${qs(n)})`);
  if (n.p === 0) return E(s, num(c).tex);
  if (style === 'pow' || (n.p > 0 && n.q === 1)) return E(s, coefTex(c) + powTex(n, v));
  const body = (m) => {
    if (m.q === 1) return powTex(m, v);
    const inside = powTex(Q(m.p), v);
    return m.q === 2 ? `\\sqrt{${inside}}` : `\\sqrt[${m.q}]{${inside}}`;
  };
  return n.p > 0 ? E(s, coefTex(c) + body(n)) : E(s, onTop(c, body(Q(-n.p, n.q))));
}

// c·x^n, for any fraction n ≠ −1
export function power(c, n, { v = 'x', style = 'pow' } = {}) {
  c = q(c);
  n = q(n);
  const m = qadd(n, Q(1));
  const k = qmul(c, Q(m.q, m.p));
  const f = powE(c, n, v, style);
  const xm = `${v}^(${qs(m)})`;
  const F = m.p < 0 && m.q === 1 ? over(k, E(`${v}^(${-m.p})`, powTex(Q(-m.p), v))) : scale(k, E(xm, powTex(m, v)));
  const mt = num(m).tex;
  const wrongs = [];
  if (n.p !== 0) {
    wrongs.push({ s: times(qmul(c, n), `${v}^(${qs(qadd(n, Q(-1)))})`), why: `that’s the derivative. To integrate a power, <i>add</i> $1$ to the exponent, then divide by the new exponent.` });
    wrongs.push({ s: times(c, xm), why: `the exponent is right, but you also need to divide by it: divide by $${mt}.$` });
    if (Math.abs(m.p) !== m.q) wrongs.push({ s: times(qmul(c, m), xm), why: `<i>divide</i> by the new exponent, $${mt},$ instead of multiplying by it.` });
    wrongs.push({ s: times(qmul(c, Q(n.q, n.p)), xm), why: `divide by the <i>new</i> exponent, $${mt},$ not the old one.` });
    wrongs.push({ s: times(qmul(k, Q(-1)), xm), why: 'check the sign.' });
  }
  if (n.p < 0) {
    const lower = qadd(n, Q(-1));
    const lowerWhy = `adding $1$ to the exponent $${num(n).tex}$ gives $${mt},$ not $${num(lower).tex}.$`;
    wrongs.push({ s: times(qmul(c, Q(lower.q, lower.p)), `${v}^(${qs(lower)})`), why: lowerWhy });
    const lnWhy = `the logarithm is only for $\\frac{1}{${v}}.$ For any other power, such as $${powTex(n, v)},$ use the power rule.`;
    wrongs.push({ s: times(c, `log(abs(${v}))`), why: lnWhy });
    wrongs.push({ s: times(qmul(c, Q(-n.p, n.q)), `log(abs(${v}))`), why: lnWhy }); // c ln|x^k|
  }
  return { kind: n.q !== 1 ? 'frac' : n.p < 0 ? 'neg' : n.p === 0 ? 'const' : 'pow', c, n, f, F, rule: n.p === 0 ? 'const' : 'pow', at: scaled(k, (pt) => powAt(m, pt)), wrongs };
}

export function recip(c, { v = 'x' } = {}) {
  c = q(c);
  return {
    kind: 'recip', c, rule: 'recip',
    f: E(times(c, `1/${v}`), onTop(c, v)),
    F: scale(c, E(`log(abs(${v}))`, `\\ln|${v}|`)),
    at: scaled(c, lnAt),
    wrongs: [
      { s: times(qmul(c, Q(-1)), `1/${v}^2`), why: `that’s the derivative of $\\frac{1}{${v}}.$ You want a function whose derivative is $\\frac{1}{${v}}.$` },
      { s: times(c, `1/${v}^2`), why: `the power rule doesn’t work for $\\frac{1}{${v}} = ${v}^{-1},$ since the new exponent would be $0.$ Which function has derivative $\\frac{1}{${v}}?$` },
      { s: times(qmul(c, Q(-1)), `log(abs(${v}))`), why: `check the sign: the derivative of $\\ln|${v}|$ is $\\frac{1}{${v}}.$` },
    ],
  };
}

export function expo(c, { v = 'x' } = {}) {
  c = q(c);
  return {
    kind: 'exp', c, rule: 'exp',
    f: E(times(c, `e^${v}`), `${coefTex(c)}e^{${v}}`),
    F: scale(c, E(`e^${v}`, `e^{${v}}`)),
    at: scaled(c, expAt),
    wrongs: [
      { s: times(c, `e^(${v}+1)/(${v}+1)`), why: `the power rule is for a variable base and a constant exponent. In $e^${v},$ the variable is in the exponent, and $e^${v}$ is its own derivative.` },
      { s: times(c, `${v}*e^(${v}-1)`), why: `that uses the power rule for derivatives, but the variable is in the exponent. $e^${v}$ is its own derivative.` },
      { s: times(c, `e^(${v}+1)`), why: `the exponent doesn’t change: $e^${v}$ is its own antiderivative.` },
    ],
  };
}

// a^x
export function base(c, a, { v = 'x' } = {}) {
  c = q(c);
  const ax = `${a}^{${v}}`;
  const F = c.q === 1 ? E(times(c, `${a}^${v}/log(${a})`), `${c.p < 0 ? '-' : ''}\\frac{${Math.abs(c.p) === 1 ? '' : `${Math.abs(c.p)} \\cdot `}${ax}}{\\ln ${a}}`) : scale(c, E(`${a}^${v}/log(${a})`, `\\frac{${ax}}{\\ln ${a}}`));
  return {
    kind: 'base', c, a, rule: 'base',
    f: E(times(c, `${a}^${v}`), c.p === 1 && c.q === 1 ? ax : `${num(c).tex} \\cdot ${ax}`),
    F,
    at: (pt) => (pt.kind === 'q' && pt.q.q === 1 && pt.q.p >= 0 ? X(qmul(c, Q(a ** pt.q.p)), overLn(a)) : null),
    wrongs: [
      { s: times(c, `${a}^${v}*log(${a})`), why: `that’s the derivative. The derivative of $${ax}$ is $${ax} \\ln ${a},$ so to go backwards, <i>divide</i> by $\\ln ${a}.$` },
      { s: times(c, `${a}^${v}`), why: `the derivative of $${ax}$ is $${ax} \\ln ${a},$ so you need to divide by $\\ln ${a}.$ Only $e^${v}$ is its own antiderivative.` },
      { s: times(c, `${a}^(${v}+1)/(${v}+1)`), why: `the power rule is for a variable base and a constant exponent. In $${ax},$ the variable is in the exponent.` },
    ],
  };
}

// The trig integrals: [f, F, sign of F, the value of F, mistakes]
const TRIG = {
  sin: { f: ['sin(V)', '\\sin V'], F: ['cos(V)', '\\cos V'], sign: -1, at: cosAt, wrongs: [[1, 'cos(V)', 'check the sign. The derivative of $\\cos V$ is $-\\sin V,$ so an antiderivative of $\\sin V$ is $-\\cos V.$']] },
  cos: { f: ['cos(V)', '\\cos V'], F: ['sin(V)', '\\sin V'], sign: 1, at: sinAt, wrongs: [[-1, 'sin(V)', 'check the sign. The derivative of $\\sin V$ is $\\cos V.$ (It’s the derivative of $\\cos V$ that has the minus sign.)']] },
  sec2: {
    f: ['sec(V)^2', '\\sec^2 V'], F: ['tan(V)', '\\tan V'], sign: 1, at: tanAt,
    wrongs: [
      [-1, 'tan(V)', 'check the sign. The derivative of $\\tan V$ is $\\sec^2 V.$'],
      [1, 'sec(V)^3/3', 'the power rule only works for powers of $V$ itself. Which function has derivative $\\sec^2 V?$'],
      [2, 'sec(V)^2*tan(V)', 'that’s the derivative of $\\sec^2 V.$ Which function has $\\sec^2 V$ as its derivative?'],
      [1, 'sec(V)', 'the derivative of $\\sec V$ is $\\sec V\\tan V.$ Which function has derivative $\\sec^2 V?$'],
    ],
  },
  csc2: {
    f: ['csc(V)^2', '\\csc^2 V'], F: ['cot(V)', '\\cot V'], sign: -1, at: cotAt,
    wrongs: [
      [1, 'cot(V)', 'check the sign. The derivative of $\\cot V$ is $-\\csc^2 V.$'],
      [1, 'csc(V)^3/3', 'the power rule only works for powers of $V$ itself. Which function has derivative $-\\csc^2 V?$'],
      [-2, 'csc(V)^2*cot(V)', 'that’s the derivative of $\\csc^2 V.$ Which function has $\\csc^2 V$ as its derivative?'],
      [1, 'tan(V)', '$\\tan V$ has derivative $\\sec^2 V.$ For $\\csc^2 V,$ think of $\\cot V.$'],
    ],
  },
  sectan: {
    f: ['sec(V)*tan(V)', '\\sec V\\tan V'], F: ['sec(V)', '\\sec V'], sign: 1, at: secAt,
    wrongs: [
      [-1, 'sec(V)', 'check the sign. The derivative of $\\sec V$ is $\\sec V\\tan V.$'],
      [1, 'tan(V)', 'the derivative of $\\tan V$ is $\\sec^2 V.$ Which function has derivative $\\sec V\\tan V?$'],
    ],
  },
  csccot: {
    f: ['csc(V)*cot(V)', '\\csc V\\cot V'], F: ['csc(V)', '\\csc V'], sign: -1, at: cscAt,
    wrongs: [
      [1, 'csc(V)', 'check the sign. The derivative of $\\csc V$ is $-\\csc V\\cot V.$'],
      [1, 'cot(V)', 'the derivative of $\\cot V$ is $-\\csc^2 V.$ Which function has derivative $-\\csc V\\cot V?$'],
      [-1, 'cot(V)', 'the derivative of $-\\cot V$ is $\\csc^2 V.$ Which function has derivative $-\\csc V\\cot V?$'],
    ],
  },
};
export const TRIG_KINDS = Object.keys(TRIG);
export function trig(kind, c, { v = 'x' } = {}) {
  c = q(c);
  const T = TRIG[kind];
  const sub = (s) => s.replace(/V/g, v);
  const k = qmul(c, Q(T.sign));
  return {
    kind, c, rule: kind,
    f: E(times(c, sub(T.f[0])), coefTex(c) + sub(T.f[1])),
    F: scale(k, E(sub(T.F[0]), sub(T.F[1]))),
    at: scaled(k, trigAt(T.at)),
    wrongs: T.wrongs.map(([m, s, why]) => ({ s: times(qmul(c, Q(m)), sub(s)), why: sub(why) })),
  };
}

// c/(a² + x²)
export function atan(c, a) {
  c = q(c);
  const k = qmul(c, Q(1, a));
  const inner = a === 1 ? 'x' : `\\left(\\frac{x}{${a}}\\right)`;
  const den = `${a === 1 ? 1 : a * a} + x^2`;
  const wrongs = [
    { s: times(c, `log(${a * a} + x^2)`), why: `the derivative of $\\ln(${den})$ is $\\frac{2x}{${den}},$ with an $x$ on top. This one is an inverse trig function.` },
    { s: times(c, `asin(x/${a})`), why: 'the arcsine goes with $\\frac{1}{\\sqrt{a^2 - x^2}}.$ This one has a plus sign and no square root.' },
  ];
  if (a !== 1) {
    wrongs.push({ s: times(c, `atan(x/${a})`), why: `you’re missing a factor of $\\frac{1}{${a}}{:}$ $\\int \\frac{1}{a^2 + x^2}\\,dx = \\frac{1}{a}\\arctan\\left(\\frac{x}{a}\\right) + C.$` });
    wrongs.push({ s: times(Q(c.p, c.q * a * a), `atan(x/${a * a})`), why: `here $a^2 = ${a * a},$ so $a = ${a}.$` });
    wrongs.push({ s: times(Q(c.p, c.q * a * a), `atan(x/${a})`), why: `here $a^2 = ${a * a},$ so the factor in front, $\\frac{1}{a},$ is $\\frac{1}{${a}}.$` });
    wrongs.push({ s: times(c, 'atan(x)'), why: `that would be right for $\\frac{1}{1 + x^2}.$ Here the constant is $${a * a}.$` });
  }
  return { kind: 'atan', c, a, rule: 'atan', f: E(times(c, `1/(${a * a} + x^2)`), onTop(c, den)), F: scale(k, E(`atan(x/${a})`, `\\arctan ${inner}`)), at: inverseAt(ATAN, a, k), wrongs };
}

// c/√(a² − x²)
export function asin(c, a) {
  c = q(c);
  const inner = a === 1 ? 'x' : `\\left(\\frac{x}{${a}}\\right)`;
  const den = `\\sqrt{${a * a} - x^2}`;
  const wrongs = [
    { s: times(c, `sqrt(${a * a} - x^2)`), why: `the derivative of $${den}$ has an $x$ on top. This one is an inverse trig function.` },
    { s: times(qmul(c, Q(-1)), `asin(x/${a})`), why: 'check the sign: the derivative of $\\arcsin x$ is $\\frac{1}{\\sqrt{1 - x^2}}.$' },
  ];
  if (a !== 1) {
    wrongs.push({ s: times(qmul(c, Q(1, a)), `asin(x/${a})`), why: `there’s no $\\frac{1}{a}$ in front of the arcsine: that’s for the arctangent.` });
    wrongs.push({ s: times(c, `asin(x/${a * a})`), why: `here $a^2 = ${a * a},$ so $a = ${a}.$` });
    wrongs.push({ s: times(c, 'asin(x)'), why: `that would be right for $\\frac{1}{\\sqrt{1 - x^2}}.$ Here the constant is $${a * a}.$` });
  }
  wrongs.push({ s: times(c, `atan(x/${a})`), why: 'the arctangent goes with $\\frac{1}{a^2 + x^2}.$ This one has a minus sign and a square root.' });
  return { kind: 'asin', c, a, rule: 'asin', f: E(times(c, `1/sqrt(${a * a} - x^2)`), onTop(c, den)), F: scale(c, E(`asin(x/${a})`, `\\arcsin ${inner}`)), at: inverseAt(ASIN, a, c), wrongs };
}

// ---------- sums of terms ----------

// Join LaTeX terms, each with its own sign.
export const joinTex = (list) => list.map((t, i) => (i === 0 ? t : t.startsWith('-') ? ` - ${t.slice(1).trim()}` : ` + ${t}`)).join('');
const sumOf = (terms, part) => E(terms.map((t) => `(${t[part].s})`).join(' + '), joinTex(terms.map((t) => t[part].tex)));
export const sumf = (terms) => sumOf(terms, 'f');
export const sumF = (terms) => sumOf(terms, 'F');
// The exact value of the antiderivative at a point, or null.
export function sumAt(terms, pt) {
  const vs = terms.map((t) => t.at(pt));
  return vs.some((v) => v === null || v === undefined) ? null : xadd(...vs);
}
// The same, as "8 - 4 + 1": each term's value written out.
export const atTex = (terms, pt) => {
  const vs = terms.map((t) => t.at(pt)).filter((v) => v.length);
  return vs.length ? joinTex(vs.map(xtex)) : '0';
};
export const rulesTex = (terms) => [...new Set(terms.map((t) => t.rule))];
export const paren = (terms, tex) => (terms.length > 1 ? `\\left(${tex}\\right)` : tex);
