// The bank of problem families. Each template's generate(r, definite) uses the
// seeded random generator r (r.int, r.pick, r.sign) and returns a problem:
//
//   f       the integrand, in x                       ∫ f dx
//   u, du   the substitution u(x) and u'(x)           du = u'(x) dx
//   solve   LaTeX for the piece of f dx that becomes du (e.g. x\,dx = \frac12\,du)
//   g       the integrand in u                        ∫ f dx = ∫ g du
//   G, F    antiderivatives of g (in u) and f (in x), without + C
//   rules   keys into RULES (the basic integral used), ruleNote (optional HTML)
//   look    HTML hint for choosing u
//   domain  an x-interval where everything is defined (for checking answers)
//   badU    poorer choices of u, with why (for "Choose u")
//   altU    other choices of u that also work (accepted in step 1, with a note)
//   wrongF  common wrong antiderivatives, with why (for multiple choice);
//           why: 'const' marks a wrong constant factor, explained from du
//   def     (definite only) limits a, b; u-limits ua, ub; the exact value
//
// A template with needs: 'inv' (inverse trig) or 'bases' (exponentials and logarithms with
// bases other than e) is used for new problems only when that toggle is on. New templates
// go at the end, so the problem codes of the others ("<mode>-<template#>-<seed>") still work.
//
// Every expression is E(mathjs_code, latex). Use log for ln and exp(x) for e^x in code.
// tests/templates.test.mjs checks every template for consistency: run it after any change.
import { Q, E, num, scale, over, sg, kxm, coefTex, piTex, qmul, qs } from './q.js';

const uN = (n) => (n === 1 ? E('u') : E(`u^${n}`, `u^{${n}}`));
const P = (base, n) => E(`(${base.s})^(${n})`, `(${base.tex})^{${n}}`);
const ln = (inner, abs = false) =>
  abs ? E(`log(abs(${inner.s}))`, `\\ln|${inner.tex}|`) : E(`log(${inner.s})`, `\\ln(${inner.tex})`);
const kt = (k) => (k === 1 ? '' : `${k}`);
const fracPi = (n, d) => E(`${n === 1 ? '' : n + '*'}pi/${d}`, `\\frac{${n === 1 ? '' : n}\\pi}{${d}}`);

// Choices of u that don't help, used in several templates.
const ux = () => ({ u: E('x'), why: 'With $u = x$ nothing changes: $du = dx$, and the integral is the same as before.' });
const wholeU = (f) => ({
  u: f,
  why: 'Making $u$ the whole integrand doesn’t help: $du$ is even more complicated than the integral you started with.',
});
const powerU = (inner, n) => ({
  u: P(inner, n),
  why:
    `That makes it harder: $du$ would contain $(${inner.tex})^{${n - 1}}$, which you would then have to rewrite in terms of $u$. ` +
    'Use the expression inside the power instead.',
});

// The explanation for a wrong constant factor.
const constWhy = (p) =>
  `Check the constant. Since $du = ${p.du.tex}\\,dx$, we have $${p.solve}$, so the integral becomes $\\int ${p.g.tex}\\,du$.`;
const powerWhy = (n) =>
  `The power rule also divides by the new exponent: $\\int u^{${n}}\\,du = \\frac{u^{${n + 1}}}{${n + 1}} + C$.`;
const lowerWhy =
  'That lowers the exponent, which is what differentiating does. Integrating raises it: $\\int u^n\\,du = \\frac{u^{n+1}}{n+1} + C$.';
const partOfDu = (t) => `The $${t}$ is part of $du$: it is used up in the substitution, so it doesn’t stay in the answer.`;

// A finished problem, with its wrong answers' constants explained.
// (null in badU stands for "the whole integrand"; false in wrongF is left out.)
function problem(p) {
  p.wrongF = p.wrongF.filter(Boolean).map((w) => (w.why === 'const' ? { ...w, why: constWhy(p), scaled: true } : w));
  p.badU = p.badU.map((b) => b || wholeU(p.f));
  p.altU = p.altU || [];
  return p;
}

export const RULES = {
  power: '\\int u^n\\,du = \\frac{u^{n+1}}{n+1} + C \\quad (n \\ne -1)',
  log: '\\int \\frac{1}{u}\\,du = \\ln|u| + C',
  exp: '\\int e^u\\,du = e^u + C',
  sin: '\\int \\sin u\\,du = -\\cos u + C',
  cos: '\\int \\cos u\\,du = \\sin u + C',
  sec2: '\\int \\sec^2 u\\,du = \\tan u + C',
  atan: '\\int \\frac{1}{1 + u^2}\\,du = \\arctan u + C',
  asin: '\\int \\frac{1}{\\sqrt{1 - u^2}}\\,du = \\arcsin u + C',
  aexp: '\\int a^u\\,du = \\frac{a^u}{\\ln a} + C',
  dlog: '\\frac{d}{dx}\\log_a x = \\frac{1}{x\\ln a}', // (for du; no template integrates with it)
};
// The rules that belong to a toggle: shown only when it is on.
export const RULE_NEEDS = { atan: 'inv', asin: 'inv', aexp: 'bases', dlog: 'bases' };

export const TEMPLATES = [
  {
    id: 'linear-power',
    name: 'Power of a linear function',
    generate(r, def) {
      const a = def ? r.int(2, 3) : r.int(2, 5);
      const b = def ? r.int(1, 3) : r.sign() * r.int(1, 7);
      const n = def ? r.int(2, 3) : r.int(3, 8);
      const inner = E(`${a}*x + (${b})`, `${a}x ${sg(b)}`);
      return problem({
        f: P(inner, n),
        u: inner,
        du: E(`${a}`),
        solve: `dx = \\frac{1}{${a}}\\,du`,
        g: scale(Q(1, a), uN(n)),
        G: scale(Q(1, a * (n + 1)), uN(n + 1)),
        F: scale(Q(1, a * (n + 1)), P(inner, n + 1)),
        rules: ['power'],
        look: 'Look at the expression inside the parentheses.',
        domain: [-2, 2],
        badU: [powerU(inner, n)],
        wrongF: [
          { F: scale(Q(1, n + 1), P(inner, n + 1)), why: 'const' },
          { F: scale(Q(a, n + 1), P(inner, n + 1)), why: 'const' },
          { F: scale(Q(1, a), P(inner, n + 1)), why: powerWhy(n) },
          { F: scale(Q(n), P(inner, n - 1)), why: lowerWhy },
        ],
        def: def && {
          a: E('0'),
          b: E('1'),
          ua: E(`${b}`),
          ub: E(`${a + b}`),
          value: num(Q((a + b) ** (n + 1) - b ** (n + 1), a * (n + 1))),
        },
      });
    },
  },

  {
    id: 'linear-basic',
    name: 'A basic function of ax',
    generate(r, def) {
      const a = r.int(2, 6);
      const k = def ? r.pick([1, 2, 3]) : r.pick([1, 1, 2, 3, 4, 6]);
      const h = r.pick(['cos', 'sin', 'exp', 'sec2']);
      const ax = E(`${a}*x`, `${a}x`);
      const fn = {
        cos: (v) => E(`cos(${v.s})`, `\\cos(${v.tex})`),
        sin: (v) => E(`sin(${v.s})`, `\\sin(${v.tex})`),
        exp: (v) => E(`exp(${v.s})`, `e^{${v.tex}}`),
        sec2: (v) => E(`sec(${v.s})^2`, `\\sec^2(${v.tex})`),
      };
      const anti = { cos: ['sin', 1], sin: ['cos', -1], exp: ['exp', 1], sec2: ['tan', 1] }[h];
      const H = (v) => (anti[0] === 'tan' ? E(`tan(${v.s})`, `\\tan(${v.tex})`) : fn[anti[0]](v));
      const uv = E('u');
      const fu = { cos: E('cos(u)', '\\cos u'), sin: E('sin(u)', '\\sin u'), exp: E('exp(u)', 'e^u'), sec2: E('sec(u)^2', '\\sec^2 u') }[h];
      const Hu = { cos: E('sin(u)', '\\sin u'), sin: E('cos(u)', '\\cos u'), exp: E('exp(u)', 'e^u'), sec2: E('tan(u)', '\\tan u') }[h];
      const c = Q(anti[1] * k, a);
      const deriv = {
        cos: `-${a}\\sin(${a}x)`,
        sin: `${a}\\cos(${a}x)`,
        sec2: `${2 * a}\\sec^2(${a}x)\\tan(${a}x)`,
      }[h];
      const third = {
        cos: { F: scale(qmul(c, Q(-1)), H(ax)), why: 'Check the sign: $\\int \\cos u\\,du = \\sin u + C$.' },
        sin: { F: scale(qmul(c, Q(-1)), H(ax)), why: 'Check the sign: $\\int \\sin u\\,du = -\\cos u + C$, because the derivative of $\\cos u$ is $-\\sin u$.' },
        exp: {
          F: scale(Q(k, a), E(`exp(${a}*x + 1)/(${a}*x + 1)`, `\\frac{e^{${a}x + 1}}{${a}x + 1}`)),
          why: '$e^u$ is not a power of $u$, so the power rule doesn’t apply: $\\int e^u\\,du = e^u + C$.',
        },
        sec2: {
          F: scale(Q(k, 3 * a), E(`sec(${a}*x)^3`, `\\sec^3(${a}x)`)),
          why: '$\\sec^2 u$ is not a power of $u$, so the power rule doesn’t apply: $\\int \\sec^2 u\\,du = \\tan u + C$.',
        },
      }[h];
      const defs = {
        cos: { b: fracPi(1, 2 * a), ub: fracPi(1, 2), value: num(Q(k, a)) },
        sin: { b: fracPi(1, a), ub: E('pi', '\\pi'), value: num(Q(2 * k, a)) },
        sec2: { b: fracPi(1, 4 * a), ub: fracPi(1, 4), value: num(Q(k, a)) },
        exp: { b: E('1'), ub: E(`${a}`), value: scale(Q(k, a), E(`(e^${a} - 1)`, `(e^{${a}} - 1)`)) },
      }[h];
      return problem({
        f: scale(Q(k), fn[h](ax)),
        u: ax,
        du: E(`${a}`),
        solve: `dx = \\frac{1}{${a}}\\,du`,
        g: scale(Q(k, a), fu),
        G: scale(c, Hu),
        F: scale(c, H(ax)),
        rules: [h],
        look: h === 'exp' ? 'Look at the exponent.' : `Look at what’s inside the ${h === 'sec2' ? 'secant' : h === 'sin' ? 'sine' : 'cosine'}.`,
        domain: h === 'sec2' ? [-0.2, 0.2] : [-1, 1],
        badU:
          h === 'exp'
            ? [{ u: E('exp(x)', 'e^x'), why: 'Then $du = e^x\\,dx$, which isn’t in the integral.' }]
            : [{ u: fn[h](ax), why: `Then $du = ${deriv}\\,dx$, which isn’t in the integral.` }],
        altU:
          h === 'exp'
            ? [
                {
                  u: fn.exp(ax),
                  why: `That works too: $du = ${a}e^{${a}x}\\,dx$, so the integral becomes $\\int ${coefTex(Q(k, a))}\\,du$. These steps use $u = ${a}x$, so enter that.`,
                },
              ]
            : [],
        wrongF: [{ F: scale(Q(anti[1] * k), H(ax)), why: 'const' }, { F: scale(Q(anti[1] * k * a), H(ax)), why: 'const' }, third],
        def: def && { a: E('0'), b: defs.b, ua: E('0'), ub: defs.ub, value: defs.value },
      });
    },
  },

  {
    id: 'poly-power',
    name: 'Power of a polynomial, times its derivative',
    generate(r, def) {
      const m = def ? 2 : r.pick([2, 2, 3]);
      const a = def ? r.int(1, 3) : r.int(1, 9);
      const k = def ? r.pick([1, 2, 3, 4]) : r.pick([1, 1, 2, 3, 4, 6]);
      const n = def ? r.int(2, 4) : r.int(2, 6);
      const inner = E(`x^${m} + ${a}`, `x^{${m}} + ${a}`);
      const kx = kxm(k, m - 1);
      const g = scale(Q(k, m), uN(n));
      return problem({
        f: E(`${kx.s}*(${inner.s})^${n}`, `${kx.tex}(${inner.tex})^{${n}}`),
        u: inner,
        du: kxm(m, m - 1),
        solve: `${kx.tex}\\,dx = ${coefTex(Q(k, m))}\\,du`,
        g,
        G: scale(Q(k, m * (n + 1)), uN(n + 1)),
        F: scale(Q(k, m * (n + 1)), P(inner, n + 1)),
        rules: ['power'],
        look: `Look inside the parentheses: what is the derivative of $${inner.tex}$, and is it in the integral?`,
        domain: [-1.5, 1.5],
        badU: [
          m === 2 ? ux() : { u: E('x^2', 'x^2'), why: 'Then $du = 2x\\,dx$, but the factor in front is $x^2$, not $x$.' },
          powerU(inner, n),
        ],
        wrongF: [
          { F: scale(Q(k, n + 1), P(inner, n + 1)), why: 'const' },
          { F: scale(Q(k * m, n + 1), P(inner, n + 1)), why: 'const' },
          { F: scale(Q(k, m), P(inner, n + 1)), why: powerWhy(n) },
          {
            F: scale(Q(k, m * (n + 1)), E(`x^${m - 1}*(${inner.s})^${n + 1}`, `${m === 2 ? 'x' : `x^{${m - 1}}`}(${inner.tex})^{${n + 1}}`)),
            why: partOfDu(m === 2 ? 'x' : `x^{${m - 1}}`),
          },
        ],
        def: def && {
          a: E('0'),
          b: E('1'),
          ua: E(`${a}`),
          ub: E(`${a + 1}`),
          value: num(Q(k * ((a + 1) ** (n + 1) - a ** (n + 1)), m * (n + 1))),
        },
      });
    },
  },

  {
    id: 'quad-power',
    name: 'Power of a quadratic',
    generate(r, def) {
      const b = def ? r.int(1, 2) : r.sign() * r.int(1, 3);
      let c = def ? r.int(1, 3) : r.int(1, 8);
      if (c === b * b) c++;
      const n = def ? r.int(2, 3) : r.int(2, 5);
      const inner = E(`x^2 + ${2 * b}*x + ${c}`, `x^2 ${sg(2 * b)}x ${sg(c)}`);
      const lin = E(`x + (${b})`, `x ${sg(b)}`);
      return problem({
        f: E(`(${lin.s})*(${inner.s})^${n}`, `(${lin.tex})(${inner.tex})^{${n}}`),
        u: inner,
        du: E(`2*x + ${2 * b}`, `2x ${sg(2 * b)}`),
        solve: `(${lin.tex})\\,dx = \\frac{1}{2}\\,du`,
        g: scale(Q(1, 2), uN(n)),
        G: scale(Q(1, 2 * (n + 1)), uN(n + 1)),
        F: scale(Q(1, 2 * (n + 1)), P(inner, n + 1)),
        rules: ['power'],
        look: `Look inside the parentheses. The derivative of $${inner.tex}$ is $2x ${sg(2 * b)} = 2(${lin.tex})$.`,
        domain: [-1.5, 1.5],
        badU: [
          {
            u: lin,
            why: `Then $${inner.tex} = u^2 ${sg(c - b * b)}$, so the integral becomes $\\int u(u^2 ${sg(c - b * b)})^{${n}}\\,du$, which still needs another substitution.`,
          },
          powerU(inner, n),
          ux(),
        ],
        wrongF: [
          { F: scale(Q(1, n + 1), P(inner, n + 1)), why: 'const' },
          { F: scale(Q(2, n + 1), P(inner, n + 1)), why: 'const' },
          { F: scale(Q(1, 2), P(inner, n + 1)), why: powerWhy(n) },
          {
            F: scale(Q(1, 2 * (n + 1)), E(`(${lin.s})*(${inner.s})^${n + 1}`, `(${lin.tex})(${inner.tex})^{${n + 1}}`)),
            why: partOfDu(`(${lin.tex})`),
          },
        ],
        def: def && {
          a: E('0'),
          b: E('1'),
          ua: E(`${c}`),
          ub: E(`${1 + 2 * b + c}`),
          value: num(Q((1 + 2 * b + c) ** (n + 1) - c ** (n + 1), 2 * (n + 1))),
        },
      });
    },
  },

  {
    id: 'sqrt',
    name: 'Square root of a quadratic',
    generate(r, def) {
      const k = r.pick([1, 2, 3, 6]);
      const pair = r.pick([
        [9, 4, 27],
        [16, 3, 64],
      ]);
      const a = def ? pair[0] : r.int(1, 9);
      const inner = E(`x^2 + ${a}`, `x^2 + ${a}`);
      const kx = kxm(k, 1);
      const g = scale(Q(k, 2), E('sqrt(u)', '\\sqrt{u}'));
      const Fb = E(`(${inner.s})^(3/2)`, `(${inner.tex})^{3/2}`);
      return problem({
        f: E(`${k}*x*sqrt(${inner.s})`, `${kx.tex}\\sqrt{${inner.tex}}`),
        u: inner,
        du: E('2*x', '2x'),
        solve: `${kx.tex}\\,dx = ${coefTex(Q(k, 2))}\\,du`,
        g,
        G: scale(Q(k, 3), E('u^(3/2)', 'u^{3/2}')),
        F: scale(Q(k, 3), Fb),
        rules: ['power'],
        ruleNote: 'Write $\\sqrt{u} = u^{1/2}$ and use the power rule.',
        look: 'Look at the expression under the square root.',
        domain: [-2, 2],
        badU: [ux(), null],
        altU: [
          {
            u: E(`sqrt(${inner.s})`, `\\sqrt{${inner.tex}}`),
            why: `That works too (then $u^2 = ${inner.tex}$, so $2u\\,du = 2x\\,dx$), but these steps use $u = ${inner.tex}$. Enter that.`,
            redo: true,
          },
        ],
        wrongF: [
          { F: scale(Q(2 * k, 3), Fb), why: 'const' },
          { F: scale(Q(4 * k, 3), Fb), why: 'const' },
          {
            F: scale(Q(3 * k, 4), Fb),
            why: 'Dividing by $\\frac{3}{2}$ means multiplying by $\\frac{2}{3}$: $\\int u^{1/2}\\,du = \\frac{u^{3/2}}{3/2} = \\frac{2}{3}u^{3/2} + C$.',
          },
        ],
        def: def && {
          a: E('0'),
          b: E(`${pair[1]}`),
          ua: E(`${a}`),
          ub: E('25'),
          value: num(Q(k * (125 - pair[2]), 3)),
        },
      });
    },
  },

  {
    id: 'inv-sqrt',
    name: 'Over a square root',
    generate(r, def) {
      const k = r.pick([1, 2, 3, 4]);
      const pair = r.pick([
        [9, 4, 3],
        [16, 3, 4],
      ]);
      const a = def ? pair[0] : r.int(1, 9);
      const inner = E(`x^2 + ${a}`, `x^2 + ${a}`);
      const kx = kxm(k, 1);
      const sq = E(`sqrt(${inner.s})`, `\\sqrt{${inner.tex}}`);
      return problem({
        f: E(`${k}*x/sqrt(${inner.s})`, `\\frac{${kx.tex}}{\\sqrt{${inner.tex}}}`),
        u: inner,
        du: E('2*x', '2x'),
        solve: `${kx.tex}\\,dx = ${coefTex(Q(k, 2))}\\,du`,
        g: over(Q(k, 2), E('sqrt(u)', '\\sqrt{u}')),
        G: scale(Q(k), E('sqrt(u)', '\\sqrt{u}')),
        F: scale(Q(k), sq),
        rules: ['power'],
        ruleNote: 'Write $\\frac{1}{\\sqrt{u}} = u^{-1/2}$ and use the power rule.',
        look: 'Look at the expression under the square root.',
        domain: [-2, 2],
        badU: [ux(), null],
        altU: [
          {
            u: sq,
            why: `That works too (then $du = \\frac{x}{${sq.tex}}\\,dx$), but these steps use $u = ${inner.tex}$. Enter that.`,
            redo: true,
          },
        ],
        wrongF: [
          { F: scale(Q(2 * k), sq), why: 'const' },
          {
            F: scale(Q(k, 4), sq),
            why: 'Dividing by $\\frac{1}{2}$ means multiplying by 2: $\\int u^{-1/2}\\,du = \\frac{u^{1/2}}{1/2} = 2\\sqrt{u} + C$.',
          },
          {
            F: scale(Q(k, 2), ln(inner)),
            why: `That would be the answer for $\\int \\frac{${kx.tex}}{${inner.tex}}\\,dx$. Here the denominator is a square root, so use the power rule with $n = -\\frac{1}{2}$.`,
          },
        ],
        def: def && {
          a: E('0'),
          b: E(`${pair[1]}`),
          ua: E(`${a}`),
          ub: E('25'),
          value: num(Q(k * (5 - pair[2]))),
        },
      });
    },
  },

  {
    id: 'inv-power',
    name: 'Over a power of a quadratic',
    generate(r, def) {
      const n = r.int(2, 3);
      const a = def ? r.int(1, 3) : r.int(1, 9);
      const k = def ? r.pick([1, 2, 4]) : r.pick([1, 2, 3, 4, 6]);
      const inner = E(`x^2 + ${a}`, `x^2 + ${a}`);
      const kx = kxm(k, 1);
      const pw = (base, p) => (p === 1 ? E(`(${base.s})`, `(${base.tex})`) : P(base, p));
      const c = Q(-k, 2 * (n - 1));
      return problem({
        f: E(`${k}*x/(${inner.s})^${n}`, `\\frac{${kx.tex}}{(${inner.tex})^{${n}}}`),
        u: inner,
        du: E('2*x', '2x'),
        solve: `${kx.tex}\\,dx = ${coefTex(Q(k, 2))}\\,du`,
        g: over(Q(k, 2), uN(n)),
        G: over(c, uN(n - 1)),
        F: over(c, pw(inner, n - 1)),
        rules: ['power'],
        ruleNote: `Write $\\frac{1}{u^{${n}}} = u^{-${n}}$ and use the power rule.`,
        look: 'Look at the expression inside the parentheses in the denominator.',
        domain: [-2, 2],
        badU: [ux(), powerU(inner, n)],
        wrongF: [
          {
            F: over(Q(k, 2 * (n - 1)), pw(inner, n - 1)),
            why: `Check the sign: $\\int u^{-${n}}\\,du = \\frac{u^{${1 - n}}}{${1 - n}} + C$, and dividing by the negative exponent makes it negative.`,
          },
          {
            F: scale(Q(k, 2), ln(inner)),
            why: `That would be the answer for $\\int \\frac{${kx.tex}}{${inner.tex}}\\,dx$, with no power on the denominator. Here, write $\\frac{1}{u^{${n}}} = u^{-${n}}$ and use the power rule.`,
          },
          {
            F: over(Q(-k, 2 * (n + 1)), pw(inner, n + 1)),
            why: `The power rule raises the exponent by 1: $u^{-${n}}$ becomes $u^{${1 - n}}$, not $u^{${-n - 1}}$.`,
          },
        ],
        def: def && {
          a: E('0'),
          b: E('1'),
          ua: E(`${a}`),
          ub: E(`${a + 1}`),
          value: num(Q(k * ((a + 1) ** (n - 1) - a ** (n - 1)), 2 * (n - 1) * a ** (n - 1) * (a + 1) ** (n - 1))),
        },
      });
    },
  },

  {
    id: 'poly-trig',
    name: 'Trig function of a power',
    generate(r, def) {
      const m = def ? 2 : r.pick([2, 2, 3]);
      const trig = r.pick(['sin', 'cos']);
      const k = def ? r.pick([1, 2, 4]) : r.pick([1, 1, 2, 3, 4, 6]);
      const xm = E(`x^${m}`, `x^{${m}}`);
      const kx = kxm(k, m - 1);
      const T = (fn, v, paren = true) => E(`${fn}(${v.s})`, paren ? `\\${fn}(${v.tex})` : `\\${fn} ${v.tex}`);
      const sgn = trig === 'sin' ? -1 : 1;
      const anti = trig === 'sin' ? 'cos' : 'sin';
      const c = Q(sgn * k, m);
      const xm1 = m === 2 ? 'x' : `x^{${m - 1}}`;
      const deriv = trig === 'sin' ? `${m}${xm1}\\cos(x^{${m}})` : `-${m}${xm1}\\sin(x^{${m}})`;
      let defs = null;
      if (def) {
        const U = trig === 'cos' ? 'half' : r.pick(['half', 'pi']);
        defs =
          U === 'half'
            ? { b: E('sqrt(pi/2)', '\\sqrt{\\frac{\\pi}{2}}'), ub: fracPi(1, 2), value: num(Q(k, 2)) }
            : { b: E('sqrt(pi)', '\\sqrt{\\pi}'), ub: E('pi', '\\pi'), value: num(Q(k)) };
      }
      return problem({
        f: E(`${kx.s}*${trig}(x^${m})`, `${kx.tex}\\${trig}(x^{${m}})`),
        u: xm,
        du: kxm(m, m - 1),
        solve: `${kx.tex}\\,dx = ${coefTex(Q(k, m))}\\,du`,
        g: scale(Q(k, m), T(trig, E('u'), false)),
        G: scale(c, T(anti, E('u'), false)),
        F: scale(c, T(anti, xm)),
        rules: [trig],
        look: `Look at what’s inside the ${trig === 'sin' ? 'sine' : 'cosine'}.`,
        domain: [-1.3, 1.3],
        badU: [
          m === 2 ? ux() : { u: E('x^2'), why: 'Then $du = 2x\\,dx$, but the factor in front is $x^2$, not $x$.' },
          { u: T(trig, xm), why: `Then $du = ${deriv}\\,dx$, which isn’t in the integral.` },
        ],
        wrongF: [
          {
            F: scale(Q(-sgn * k, m), T(anti, xm)),
            why: trig === 'sin' ? 'Check the sign: $\\int \\sin u\\,du = -\\cos u + C$, because the derivative of $\\cos u$ is $-\\sin u$.' : 'Check the sign: $\\int \\cos u\\,du = \\sin u + C$.',
          },
          { F: scale(Q(sgn * k), T(anti, xm)), why: 'const' },
          { F: scale(Q(sgn * k * m), T(anti, xm)), why: 'const' },
        ],
        def: def && { a: E('0'), b: defs.b, ua: E('0'), ub: defs.ub, value: defs.value },
      });
    },
  },

  {
    id: 'trig-power',
    name: 'Power of sine or cosine',
    generate(r, def) {
      const base = r.pick(['sin', 'cos']);
      const oth = base === 'sin' ? 'cos' : 'sin';
      const n = def ? r.int(2, 5) : r.int(2, 6);
      const k = r.pick([1, 1, 1, 2, 3]);
      const sgn = base === 'sin' ? 1 : -1;
      const pw = (fn, p) => E(p === 1 ? `${fn}(x)` : `${fn}(x)^${p}`, p === 1 ? `\\${fn} x` : `\\${fn}^{${p}} x`);
      return problem({
        f: E(`${k}*${base}(x)^${n}*${oth}(x)`, `${kt(k)}\\${base}^{${n}} x \\${oth} x`),
        u: E(`${base}(x)`, `\\${base} x`),
        du: base === 'sin' ? E('cos(x)', '\\cos x') : E('-sin(x)', '-\\sin x'),
        solve: base === 'sin' ? '\\cos x\\,dx = du' : '\\sin x\\,dx = -du',
        g: scale(Q(sgn * k), uN(n)),
        G: scale(Q(sgn * k, n + 1), uN(n + 1)),
        F: scale(Q(sgn * k, n + 1), pw(base, n + 1)),
        rules: ['power'],
        look: `Notice that the derivative of $\\${base} x$ is $${base === 'sin' ? '\\cos x' : '-\\sin x'}$.`,
        domain: [0.2, 1.4],
        badU: [
          {
            u: E(`${oth}(x)`, `\\${oth} x`),
            why: `Then $du = ${oth === 'cos' ? '-\\sin x' : '\\cos x'}\\,dx$, which isn’t in the integral (it has $\\${oth} x\\,dx$).`,
          },
          {
            u: pw(base, n),
            why: `Then $du = ${n}\\${base}^{${n - 1}} x\\,${base === 'sin' ? '\\cos x' : '(-\\sin x)'}\\,dx$, which leaves an extra $\\${base} x$ to rewrite in terms of $u$.`,
          },
          ux(),
        ],
        wrongF: [
          {
            F: scale(Q(-sgn * k, n + 1), pw(base, n + 1)),
            why: base === 'sin' ? 'Check the sign: $du = \\cos x\\,dx$ exactly, so there is no minus sign.' : 'Check the sign: $du = -\\sin x\\,dx$, so $\\sin x\\,dx = -du$.',
          },
          { F: scale(Q(sgn * k), pw(base, n + 1)), why: powerWhy(n) },
          {
            F: scale(Q(sgn * k, n + 1), pw(base, n + 2)),
            why: `You can’t integrate each factor separately and multiply the results. Use $u = \\${base} x$ instead.`,
          },
        ],
        def: def && {
          a: E('0'),
          b: fracPi(1, 2),
          ua: E(base === 'sin' ? '0' : '1'),
          ub: E(base === 'sin' ? '1' : '0'),
          value: num(Q(k, n + 1)),
        },
      });
    },
  },

  {
    id: 'tan-sec',
    name: 'Power of tangent, times secant squared',
    generate(r, def) {
      const n = def ? r.int(1, 4) : r.int(1, 5);
      const k = r.pick([1, 1, 2, 3]);
      const pw = (p) => E(p === 1 ? 'tan(x)' : `tan(x)^${p}`, p === 1 ? '\\tan x' : `\\tan^{${p}} x`);
      const badU = [ux()];
      if (n >= 2) {
        badU.push({
          u: E('sec(x)^2', '\\sec^2 x'),
          why: 'Then $du = 2\\sec^2 x\\tan x\\,dx$, and the leftover powers of $\\tan x$ would still have to be written in terms of $u$.',
        });
      }
      return problem({
        f: E(`${k}*tan(x)^${n}*sec(x)^2`, `${kt(k)}${pw(n).tex}\\,\\sec^2 x`),
        u: E('tan(x)', '\\tan x'),
        du: E('sec(x)^2', '\\sec^2 x'),
        solve: '\\sec^2 x\\,dx = du',
        g: scale(Q(k), uN(n)),
        G: scale(Q(k, n + 1), uN(n + 1)),
        F: scale(Q(k, n + 1), pw(n + 1)),
        rules: ['power'],
        look: 'Notice that the derivative of $\\tan x$ is $\\sec^2 x$.',
        domain: [-1, 1],
        badU,
        wrongF: [
          { F: scale(Q(k), pw(n + 1)), why: powerWhy(n) },
          {
            F: scale(Q(k, n + 1), pw(n + 2)),
            why: 'You can’t integrate each factor separately and multiply the results. Use $u = \\tan x$ instead.',
          },
          n >= 2 && {
            F: scale(Q(k, n + 1), E(`sec(x)^${n + 1}`, `\\sec^{${n + 1}} x`)),
            why: 'With $u = \\tan x$, the answer is a power of $\\tan x$, not of $\\sec x$.',
          },
          { F: scale(Q(-k, n + 1), pw(n + 1)), why: 'Check the sign: $du = \\sec^2 x\\,dx$ exactly, so there is no minus sign.' },
        ],
        def: def && { a: E('0'), b: fracPi(1, 4), ua: E('0'), ub: E('1'), value: num(Q(k, n + 1)) },
      });
    },
  },

  {
    id: 'poly-exp',
    name: 'Exponential of a power',
    generate(r, def) {
      const m = r.pick([2, 2, 3]);
      const k = def ? r.pick([1, 2, 3]) : r.pick([1, 1, 2, 3, 4, 6]);
      const kx = kxm(k, m - 1);
      const ex = E(`exp(x^${m})`, `e^{x^{${m}}}`);
      return problem({
        f: E(`${kx.s}*exp(x^${m})`, `${kx.tex}e^{x^{${m}}}`),
        u: E(`x^${m}`, `x^{${m}}`),
        du: kxm(m, m - 1),
        solve: `${kx.tex}\\,dx = ${coefTex(Q(k, m))}\\,du`,
        g: scale(Q(k, m), E('exp(u)', 'e^u')),
        G: scale(Q(k, m), E('exp(u)', 'e^u')),
        F: scale(Q(k, m), ex),
        rules: ['exp'],
        look: 'Look at the exponent.',
        domain: [-1.2, 1.2],
        badU: [
          m === 2 ? ux() : { u: E('x^2'), why: 'Then $du = 2x\\,dx$, but the factor in front is $x^2$, not $x$.' },
          { u: E('exp(x)', 'e^x'), why: 'Then $du = e^x\\,dx$, which isn’t in the integral.' },
        ],
        altU: [
          {
            u: ex,
            why: `That works too: $du = ${kxm(m, m - 1).tex}e^{x^{${m}}}\\,dx$, so the integral becomes $\\int ${coefTex(Q(k, m)) || '1'}\\,du$. These steps use $u = x^{${m}}$, so enter that.`,
            redo: true,
          },
        ],
        wrongF: [
          { F: scale(Q(k), ex), why: 'const' },
          { F: scale(Q(k * m), ex), why: 'const' },
          {
            F: scale(Q(k, m), E(`exp(x^${m} + 1)/(x^${m} + 1)`, `\\frac{e^{x^{${m}} + 1}}{x^{${m}} + 1}`)),
            why: '$e^u$ is not a power of $u$, so the power rule doesn’t apply: $\\int e^u\\,du = e^u + C$.',
          },
        ],
        def: def && { a: E('0'), b: E('1'), ua: E('0'), ub: E('1'), value: scale(Q(k, m), E('(e - 1)', '(e - 1)')) },
      });
    },
  },

  {
    id: 'exp-power',
    name: 'Power of an exponential expression',
    generate(r, def) {
      const a = def ? r.int(1, 2) : r.int(1, 5);
      const n = def ? r.int(2, 3) : r.int(2, 5);
      const inner = E(`exp(x) + ${a}`, `e^x + ${a}`);
      return problem({
        f: E(`exp(x)*(${inner.s})^${n}`, `e^x(${inner.tex})^{${n}}`),
        u: inner,
        du: E('exp(x)', 'e^x'),
        solve: 'e^x\\,dx = du',
        g: uN(n),
        G: scale(Q(1, n + 1), uN(n + 1)),
        F: scale(Q(1, n + 1), P(inner, n + 1)),
        rules: ['power'],
        look: 'Look inside the parentheses: what is the derivative of $e^x + ' + a + '$?',
        domain: [-1, 1],
        badU: [ux(), powerU(inner, n)],
        wrongF: [
          {
            F: scale(Q(1, n + 1), E(`exp(x)*(${inner.s})^${n + 1}`, `e^x(${inner.tex})^{${n + 1}}`)),
            why: partOfDu('e^x'),
          },
          { F: P(inner, n + 1), why: powerWhy(n) },
          {
            F: E(`${n}*exp(x)*(${inner.s})^${n - 1}`, `${n}e^x(${inner.tex})^{${n - 1}}`),
            why: lowerWhy,
          },
        ],
        def: def && {
          a: E('0'),
          b: E('log(2)', '\\ln 2'),
          ua: E(`${1 + a}`),
          ub: E(`${2 + a}`),
          value: num(Q((2 + a) ** (n + 1) - (1 + a) ** (n + 1), n + 1)),
        },
      });
    },
  },

  {
    id: 'exp-log',
    name: 'Exponential over exponential plus a constant',
    generate(r, def) {
      const a = r.int(1, 6);
      const k = r.pick([1, 1, 2, 3]);
      const inner = E(`exp(x) + ${a}`, `e^x + ${a}`);
      return problem({
        f: E(`${k}*exp(x)/(${inner.s})`, `\\frac{${kt(k)}e^x}{${inner.tex}}`),
        u: inner,
        du: E('exp(x)', 'e^x'),
        solve: 'e^x\\,dx = du',
        g: over(Q(k), E('u')),
        G: scale(Q(k), ln(E('u'), true)),
        F: scale(Q(k), ln(inner)),
        rules: ['log'],
        look: 'Look at the denominator: what is its derivative?',
        domain: [-1, 1],
        badU: [ux(), null],
        wrongF: [
          { F: scale(Q(k), E(`exp(x)*log(${inner.s})`, `e^x\\ln(${inner.tex})`)), why: partOfDu('e^x') },
          {
            F: over(Q(-k), E(`(${inner.s})`, `(${inner.tex})`)),
            why: 'That’s the answer for $\\int \\frac{1}{u^2}\\,du$. Here it is $\\int \\frac{1}{u}\\,du = \\ln|u| + C$.',
          },
          { F: scale(Q(k, 2), ln(inner)), why: 'There is no factor of $\\frac{1}{2}$ here: $du = e^x\\,dx$ exactly.' },
        ],
        def: def && {
          a: E('0'),
          b: E('log(2)', '\\ln 2'),
          ua: E(`${1 + a}`),
          ub: E(`${2 + a}`),
          value: E(`${k}*log(${2 + a}/${1 + a})`, `${kt(k)}\\ln\\frac{${2 + a}}{${1 + a}}`),
        },
      });
    },
  },

  {
    id: 'poly-log',
    name: 'Polynomial over polynomial (a logarithm)',
    generate(r, def) {
      const m = r.pick([2, 2, 3]);
      const a = r.int(1, 9);
      const k = def ? r.pick([1, 2, 3]) : r.pick([1, 1, 2, 3, 4, 6]);
      const inner = E(`x^${m} + ${a}`, `x^{${m}} + ${a}`);
      const kx = kxm(k, m - 1);
      const lnF = ln(inner, m === 3);
      const xm1 = m === 2 ? 'x' : `x^{${m - 1}}`;
      return problem({
        f: E(`${kx.s}/(${inner.s})`, `\\frac{${kx.tex}}{${inner.tex}}`),
        u: inner,
        du: kxm(m, m - 1),
        solve: `${kx.tex}\\,dx = ${coefTex(Q(k, m))}\\,du`,
        g: over(Q(k, m), E('u')),
        G: scale(Q(k, m), ln(E('u'), true)),
        F: scale(Q(k, m), lnF),
        rules: ['log'],
        look: 'Look at the denominator: what is its derivative?',
        domain: [0, 2],
        badU: [
          m === 2 ? ux() : { u: E('x^2'), why: 'Then $du = 2x\\,dx$, but the numerator has $x^2$, not $x$.' },
          null,
        ],
        wrongF: [
          { F: scale(Q(k), lnF), why: 'const' },
          { F: scale(Q(k * m), lnF), why: 'const' },
          {
            F: scale(Q(k, m), E(`x^${m - 1}*${lnF.s}`, `${xm1}${lnF.tex}`)),
            why: partOfDu(xm1),
          },
        ],
        def: def && {
          a: E('0'),
          b: E('1'),
          ua: E(`${a}`),
          ub: E(`${a + 1}`),
          value:
            a === 1
              ? E(`(${k}/${m})*log(2)`, `${coefTex(Q(k, m))}\\ln 2`)
              : E(`(${k}/${m})*log(${a + 1}/${a})`, `${coefTex(Q(k, m))}\\ln\\frac{${a + 1}}{${a}}`),
        },
      });
    },
  },

  {
    id: 'trig-log',
    name: 'Trig function over a trig expression',
    generate(r, def) {
      const base = r.pick(['sin', 'cos']);
      const top = base === 'sin' ? 'cos' : 'sin';
      const a = r.int(2, 6);
      const k = r.pick([1, 1, 2, 3]);
      const sgn = base === 'sin' ? 1 : -1;
      const inner = E(`${a} + ${base}(x)`, `${a} + \\${base} x`);
      const lnF = ln(inner);
      return problem({
        f: E(`${k}*${top}(x)/(${inner.s})`, `\\frac{${kt(k)}\\${top} x}{${inner.tex}}`),
        u: inner,
        du: base === 'sin' ? E('cos(x)', '\\cos x') : E('-sin(x)', '-\\sin x'),
        solve: base === 'sin' ? '\\cos x\\,dx = du' : '\\sin x\\,dx = -du',
        g: over(Q(sgn * k), E('u')),
        G: scale(Q(sgn * k), ln(E('u'), true)),
        F: scale(Q(sgn * k), lnF),
        rules: ['log'],
        look: 'Look at the denominator: what is its derivative?',
        domain: [0.2, 1.4],
        badU: [
          { u: E(`${top}(x)`, `\\${top} x`), why: `Then $du = ${top === 'cos' ? '-\\sin x' : '\\cos x'}\\,dx$, which isn’t in the integral.` },
          null,
        ],
        wrongF: [
          {
            F: scale(Q(-sgn * k), lnF),
            why: base === 'sin' ? 'Check the sign: $du = \\cos x\\,dx$ exactly, so there is no minus sign.' : 'Check the sign: $du = -\\sin x\\,dx$, so $\\sin x\\,dx = -du$.',
          },
          {
            F: scale(Q(sgn * k), ln(E(`${base}(x)`, `\\${base} x`), true)),
            why: `Keep the whole denominator: $u = ${inner.tex}$, so the answer contains $\\ln(${inner.tex})$.`,
          },
          {
            F: scale(Q(sgn * k), E(`${top}(x)*${lnF.s}`, `\\${top} x\\,${lnF.tex}`)),
            why: partOfDu(`\\${top} x`),
          },
        ],
        def: def && {
          a: E('0'),
          b: fracPi(1, 2),
          ua: E(base === 'sin' ? `${a}` : `${a + 1}`),
          ub: E(base === 'sin' ? `${a + 1}` : `${a}`),
          value: E(`${k}*log(${a + 1}/${a})`, `${kt(k)}\\ln\\frac{${a + 1}}{${a}}`),
        },
      });
    },
  },

  {
    id: 'log-power',
    name: 'Power of ln x, over x',
    generate(r, def) {
      const n = def ? r.int(1, 3) : r.int(1, 5);
      const k = r.pick([1, 1, 2, 3]);
      const lnp = (p) => (p === 1 ? E('log(x)', '\\ln x') : E(`log(x)^${p}`, `(\\ln x)^{${p}}`));
      const badU = [ux(), { u: E('1/x', '\\frac{1}{x}'), why: 'Then $du = -\\frac{1}{x^2}\\,dx$, which isn’t in the integral.' }];
      if (n >= 2) badU.push({ u: lnp(n), why: `That makes it harder: $du$ would contain $(\\ln x)^{${n - 1}}$, which you would then have to rewrite in terms of $u$.` });
      let defs = null;
      if (def) {
        defs = r.pick([1, 2]) === 1
          ? { b: E('e'), ub: E('1'), value: num(Q(k, n + 1)) }
          : { b: E('e^2', 'e^2'), ub: E('2'), value: num(Q(k * 2 ** (n + 1), n + 1)) };
      }
      return problem({
        f: E(`${k}*log(x)^${n}/x`, `\\frac{${kt(k)}${lnp(n).tex}}{x}`),
        u: E('log(x)', '\\ln x'),
        du: E('1/x', '\\frac{1}{x}'),
        solve: '\\frac{1}{x}\\,dx = du',
        g: scale(Q(k), uN(n)),
        G: scale(Q(k, n + 1), uN(n + 1)),
        F: scale(Q(k, n + 1), lnp(n + 1)),
        rules: ['power'],
        look: 'Notice that the derivative of $\\ln x$ is $\\frac{1}{x}$.',
        domain: [1.2, 5],
        badU,
        wrongF: [
          { F: scale(Q(k), lnp(n + 1)), why: powerWhy(n) },
          {
            F: scale(Q(k, n + 1), E(`log(x)^${n + 1}/x`, `\\frac{${lnp(n + 1).tex}}{x}`)),
            why: partOfDu('\\frac{1}{x}'),
          },
          { F: scale(Q(k * (n + 1)), lnp(n + 1)), why: `The power rule divides by the new exponent, ${n + 1}; it doesn’t multiply by it.` },
        ],
        def: def && { a: E('1'), b: defs.b, ua: E('0'), ub: defs.ub, value: defs.value },
      });
    },
  },

  {
    id: 'ln-ln',
    name: 'One over x ln x',
    generate(r, def) {
      const k = r.pick([1, 1, 2, 3]);
      return problem({
        f: E(`${k}/(x*log(x))`, `\\frac{${k}}{x\\ln x}`),
        u: E('log(x)', '\\ln x'),
        du: E('1/x', '\\frac{1}{x}'),
        solve: '\\frac{1}{x}\\,dx = du',
        g: over(Q(k), E('u')),
        G: scale(Q(k), ln(E('u'), true)),
        F: scale(Q(k), E('log(abs(log(x)))', '\\ln|\\ln x|')),
        rules: ['log'],
        look: 'Write the integrand as $\\frac{1}{\\ln x}\\cdot\\frac{1}{x}$. What is the derivative of $\\ln x$?',
        domain: [1.5, 6],
        badU: [
          { u: E('x*log(x)', 'x\\ln x'), why: 'Then $du = (\\ln x + 1)\\,dx$, which isn’t in the integral.' },
          { u: E('1/x', '\\frac{1}{x}'), why: 'Then $du = -\\frac{1}{x^2}\\,dx$, which isn’t in the integral.' },
          ux(),
        ],
        wrongF: [
          {
            F: scale(Q(k), E('log(abs(x))', '\\ln|x|')),
            why: 'That would be right for $\\int \\frac{1}{x}\\,dx$. After the substitution you get $\\int \\frac{1}{u}\\,du = \\ln|u| + C$, with $u = \\ln x$.',
          },
          {
            F: scale(Q(k, 2), E('log(x)^2', '(\\ln x)^2')),
            why: 'That’s the answer for $\\int \\frac{\\ln x}{x}\\,dx$. Here $\\ln x$ is in the denominator: $\\int \\frac{1}{u}\\,du = \\ln|u| + C$.',
          },
          {
            F: over(Q(-k), E('log(x)', '\\ln x')),
            why: 'That’s the answer for $\\int \\frac{1}{u^2}\\,du$. Here it is $\\int \\frac{1}{u}\\,du = \\ln|u| + C$.',
          },
        ],
        def: def && { a: E('e'), b: E('e^2', 'e^2'), ua: E('1'), ub: E('2'), value: E(`${k}*log(2)`, `${kt(k)}\\ln 2`) },
      });
    },
  },

  {
    id: 'tan',
    name: 'Tangent',
    generate(r, def) {
      const k = r.pick([1, 1, 2, 3]);
      const lncos = E('log(abs(cos(x)))', '\\ln|\\cos x|');
      let defs = null;
      if (def) {
        defs = r.pick([3, 4]) === 4
          ? { b: fracPi(1, 4), ub: E('sqrt(2)/2', '\\frac{\\sqrt{2}}{2}'), value: E(`(${k}/2)*log(2)`, `${coefTex(Q(k, 2))}\\ln 2`) }
          : { b: fracPi(1, 3), ub: E('1/2', '\\frac{1}{2}'), value: E(`${k}*log(2)`, `${kt(k)}\\ln 2`) };
      }
      return problem({
        f: E(`${k}*tan(x)`, `${kt(k)}\\tan x`),
        u: E('cos(x)', '\\cos x'),
        du: E('-sin(x)', '-\\sin x'),
        solve: '\\sin x\\,dx = -du',
        g: over(Q(-k), E('u')),
        G: scale(Q(-k), ln(E('u'), true)),
        F: scale(Q(-k), lncos),
        rules: ['log'],
        look: 'First write $\\tan x = \\frac{\\sin x}{\\cos x}$. Then look at the denominator.',
        domain: [-1.2, 1.2],
        badU: [
          { u: E('tan(x)', '\\tan x'), why: 'Then $du = \\sec^2 x\\,dx$, which isn’t in the integral.' },
          { u: E('sin(x)', '\\sin x'), why: 'Then $du = \\cos x\\,dx$, but in $\\frac{\\sin x}{\\cos x}$ the $\\cos x$ is in the denominator, not the numerator.' },
          ux(),
        ],
        wrongF: [
          { F: scale(Q(k), E('sec(x)^2', '\\sec^2 x')), why: 'That’s the derivative of $\\tan x$, not an antiderivative.' },
          {
            F: scale(Q(k), lncos),
            why: 'Check the sign: $du = -\\sin x\\,dx$, so the answer is $-\\ln|\\cos x| + C$ (which also equals $\\ln|\\sec x| + C$).',
          },
          {
            F: scale(Q(k, 2), E('tan(x)^2', '\\tan^2 x')),
            why: 'With $u = \\tan x$ you would need $du = \\sec^2 x\\,dx$ in the integral, and it isn’t there. Write $\\tan x = \\frac{\\sin x}{\\cos x}$ and use $u = \\cos x$.',
          },
        ],
        def: def && { a: E('0'), b: defs.b, ua: E('1'), ub: defs.ub, value: defs.value },
      });
    },
  },

  {
    id: 'sqrt-inner',
    name: 'A function of the square root of x',
    generate(r, def) {
      const h = r.pick(['exp', 'sin', 'cos']);
      const k = r.pick([1, 1, 2, 3]);
      const sx = E('sqrt(x)', '\\sqrt{x}');
      const fx = { exp: E('exp(sqrt(x))', 'e^{\\sqrt{x}}'), sin: E('sin(sqrt(x))', '\\sin\\sqrt{x}'), cos: E('cos(sqrt(x))', '\\cos\\sqrt{x}') }[h];
      const fu = { exp: E('exp(u)', 'e^u'), sin: E('sin(u)', '\\sin u'), cos: E('cos(u)', '\\cos u') }[h];
      const [Hx, Hu, sgn] = {
        exp: [fx, fu, 1],
        sin: [E('cos(sqrt(x))', '\\cos\\sqrt{x}'), E('cos(u)', '\\cos u'), -1],
        cos: [E('sin(sqrt(x))', '\\sin\\sqrt{x}'), E('sin(u)', '\\sin u'), 1],
      }[h];
      const c = Q(2 * sgn * k);
      const third =
        h === 'exp'
          ? { F: scale(c, E('exp(sqrt(x))/sqrt(x)', '\\frac{e^{\\sqrt{x}}}{\\sqrt{x}}')), why: partOfDu('\\frac{1}{\\sqrt{x}}') }
          : {
              F: scale(Q(-2 * sgn * k), Hx),
              why: h === 'sin' ? 'Check the sign: $\\int \\sin u\\,du = -\\cos u + C$.' : 'Check the sign: $\\int \\cos u\\,du = \\sin u + C$.',
            };
      const defs = {
        exp: { a: E('1'), b: E('4'), ua: E('1'), ub: E('2'), value: E(`${2 * k}*(e^2 - e)`, `${2 * k}(e^2 - e)`) },
        sin: { a: E('pi^2/9', '\\frac{\\pi^2}{9}'), b: E('pi^2/4', '\\frac{\\pi^2}{4}'), ua: fracPi(1, 3), ub: fracPi(1, 2), value: num(Q(k)) },
        cos: { a: E('pi^2/36', '\\frac{\\pi^2}{36}'), b: E('pi^2/4', '\\frac{\\pi^2}{4}'), ua: fracPi(1, 6), ub: fracPi(1, 2), value: num(Q(k)) },
      }[h];
      return problem({
        f: E(`${k}*${fx.s}/sqrt(x)`, `\\frac{${kt(k)}${fx.tex}}{\\sqrt{x}}`),
        u: sx,
        du: E('1/(2*sqrt(x))', '\\frac{1}{2\\sqrt{x}}'),
        solve: '\\frac{1}{\\sqrt{x}}\\,dx = 2\\,du',
        g: scale(Q(2 * k), fu),
        G: scale(c, Hu),
        F: scale(c, Hx),
        rules: [h],
        look: `Look ${h === 'exp' ? 'at the exponent' : 'inside the ' + (h === 'sin' ? 'sine' : 'cosine')}. The derivative of $\\sqrt{x}$ is $\\frac{1}{2\\sqrt{x}}$.`,
        domain: [0.3, 6],
        badU: [
          { u: E('1/sqrt(x)', '\\frac{1}{\\sqrt{x}}'), why: 'Then $du = -\\frac{1}{2x^{3/2}}\\,dx$, which isn’t in the integral.' },
          ux(),
        ],
        altU:
          h === 'exp'
            ? [
                {
                  u: fx,
                  why: 'That works too: $du = \\frac{e^{\\sqrt{x}}}{2\\sqrt{x}}\\,dx$. These steps use $u = \\sqrt{x}$, so enter that.',
                  redo: true,
                },
              ]
            : [],
        wrongF: [{ F: scale(Q(sgn * k), Hx), why: 'const' }, { F: scale(Q(sgn * k, 2), Hx), why: 'const' }, third],
        def: def && defs,
      });
    },
  },

  {
    id: 'arctan',
    name: 'An arctangent',
    needs: 'inv',
    generate(r, def) {
      const kind = r.pick(['exp', 2, 3]);
      const k = r.pick([1, 1, 2, 3]);
      const one = (v) => E(`(1 + ${v})`, `1 + ${v === 'u^2' ? 'u^2' : v}`);
      if (kind === 'exp') {
        return problem({
          f: E(`${k}*exp(x)/(1 + exp(2*x))`, `\\frac{${kt(k)}e^x}{1 + e^{2x}}`),
          u: E('exp(x)', 'e^x'),
          du: E('exp(x)', 'e^x'),
          solve: 'e^x\\,dx = du',
          g: over(Q(k), one('u^2')),
          G: scale(Q(k), E('atan(u)', '\\arctan u')),
          F: scale(Q(k), E('atan(exp(x))', '\\arctan(e^x)')),
          rules: ['atan'],
          look: 'Notice that $e^{2x} = (e^x)^2$.',
          domain: [-1.5, 1.5],
          badU: [
            { u: E('1 + exp(2*x)', '1 + e^{2x}'), why: 'Then $du = 2e^{2x}\\,dx$, which isn’t in the integral (it has $e^x$, not $e^{2x}$).' },
            { u: E('exp(2*x)', 'e^{2x}'), why: 'Then $du = 2e^{2x}\\,dx$, which isn’t in the integral (it has $e^x$, not $e^{2x}$).' },
            ux(),
          ],
          wrongF: [
            {
              F: scale(Q(k, 2), E('log(1 + exp(2*x))', '\\ln(1 + e^{2x})')),
              why: 'That would come from $u = 1 + e^{2x}$, but then $du = 2e^{2x}\\,dx$, which isn’t in the integral.',
            },
            {
              F: scale(Q(k), E('atan(exp(2*x))', '\\arctan(e^{2x})')),
              why: 'With $u = e^x$, $1 + e^{2x} = 1 + u^2$, so the answer is $\\arctan(e^x)$, not $\\arctan(e^{2x})$.',
            },
            { F: scale(Q(k), E('exp(x)*atan(exp(x))', 'e^x\\arctan(e^x)')), why: partOfDu('e^x') },
          ],
          def: def && {
            a: E('0'),
            b: E('log(3)/2', '\\frac{1}{2}\\ln 3'),
            ua: E('1'),
            ub: E('sqrt(3)', '\\sqrt{3}'),
            value: piTex(Q(k, 12)),
          },
        });
      }
      const m = kind;
      const kx = kxm(k, m - 1);
      const xm = E(`x^${m}`, `x^{${m}}`);
      return problem({
        f: E(`${kx.s}/(1 + x^${2 * m})`, `\\frac{${kx.tex}}{1 + x^{${2 * m}}}`),
        u: xm,
        du: kxm(m, m - 1),
        solve: `${kx.tex}\\,dx = ${coefTex(Q(k, m))}\\,du`,
        g: over(Q(k, m), one('u^2')),
        G: scale(Q(k, m), E('atan(u)', '\\arctan u')),
        F: scale(Q(k, m), E(`atan(x^${m})`, `\\arctan(x^{${m}})`)),
        rules: ['atan'],
        look: `Notice that $x^{${2 * m}} = (x^{${m}})^2$.`,
        domain: [-1.2, 1.2],
        badU: [
          {
            u: E(`1 + x^${2 * m}`, `1 + x^{${2 * m}}`),
            why: `Then $du = ${2 * m}x^{${2 * m - 1}}\\,dx$, which isn’t in the integral.`,
          },
          { u: E(`x^${2 * m}`, `x^{${2 * m}}`), why: `Then $du = ${2 * m}x^{${2 * m - 1}}\\,dx$, which isn’t in the integral.` },
        ],
        wrongF: [
          {
            F: scale(Q(k, 2 * m), E(`log(1 + x^${2 * m})`, `\\ln(1 + x^{${2 * m}})`)),
            why: `That would come from $u = 1 + x^{${2 * m}}$, but then $du = ${2 * m}x^{${2 * m - 1}}\\,dx$, which isn’t in the integral.`,
          },
          { F: scale(Q(k), E(`atan(x^${m})`, `\\arctan(x^{${m}})`)), why: 'const' },
          {
            F: scale(Q(k, m), E(`atan(x^${2 * m})`, `\\arctan(x^{${2 * m}})`)),
            why: `With $u = x^{${m}}$, $1 + x^{${2 * m}} = 1 + u^2$, so the answer is $\\arctan(x^{${m}})$, not $\\arctan(x^{${2 * m}})$.`,
          },
        ],
        def: def && { a: E('0'), b: E('1'), ua: E('0'), ub: E('1'), value: piTex(Q(k, 4 * m)) },
      });
    },
  },

  // ---------- inverse trig (the "Inverse trig" toggle) ----------

  {
    id: 'arcsin',
    name: 'An arcsine',
    needs: 'inv',
    generate(r, def) {
      const kind = def ? 2 : r.pick([2, 2, 3, 'exp']);
      const k = r.pick([1, 1, 2, 3]);
      const root = E('sqrt(1 - u^2)', '\\sqrt{1 - u^2}');
      if (kind === 'exp') {
        return problem({
          f: E(`${k}*exp(x)/sqrt(1 - exp(2*x))`, `\\frac{${kt(k)}e^x}{\\sqrt{1 - e^{2x}}}`),
          u: E('exp(x)', 'e^x'),
          du: E('exp(x)', 'e^x'),
          solve: 'e^x\\,dx = du',
          g: over(Q(k), root),
          G: scale(Q(k), E('asin(u)', '\\arcsin u')),
          F: scale(Q(k), E('asin(exp(x))', '\\arcsin(e^x)')),
          rules: ['asin'],
          look: 'Notice that $e^{2x} = (e^x)^2$.',
          domain: [-2, -0.3],
          badU: [
            { u: E('1 - exp(2*x)', '1 - e^{2x}'), why: 'Then $du = -2e^{2x}\\,dx$, which isn’t in the integral (it has $e^x$, not $e^{2x}$).' },
            { u: E('exp(2*x)', 'e^{2x}'), why: 'Then $du = 2e^{2x}\\,dx$, which isn’t in the integral (it has $e^x$, not $e^{2x}$).' },
            ux(),
          ],
          wrongF: [
            {
              F: scale(Q(k), E('asin(exp(2*x))', '\\arcsin(e^{2x})')),
              why: 'With $u = e^x$, $1 - e^{2x} = 1 - u^2$, so the answer is $\\arcsin(e^x)$, not $\\arcsin(e^{2x})$.',
            },
            {
              F: scale(Q(k), E('atan(exp(x))', '\\arctan(e^x)')),
              why: 'That’s the answer for $\\int \\frac{1}{1 + u^2}\\,du$. Here it is $\\int \\frac{1}{\\sqrt{1 - u^2}}\\,du = \\arcsin u + C$.',
            },
            { F: scale(Q(k), E('exp(x)*asin(exp(x))', 'e^x\\arcsin(e^x)')), why: partOfDu('e^x') },
          ],
        });
      }
      const m = kind;
      const kx = kxm(k, m - 1);
      const c = Q(k, m);
      return problem({
        f: E(`${kx.s}/sqrt(1 - x^${2 * m})`, `\\frac{${kx.tex}}{\\sqrt{1 - x^{${2 * m}}}}`),
        u: E(`x^${m}`, `x^{${m}}`),
        du: kxm(m, m - 1),
        solve: `${kx.tex}\\,dx = ${coefTex(c)}\\,du`,
        g: over(c, root),
        G: scale(c, E('asin(u)', '\\arcsin u')),
        F: scale(c, E(`asin(x^${m})`, `\\arcsin(x^{${m}})`)),
        rules: ['asin'],
        look: `Notice that $x^{${2 * m}} = (x^{${m}})^2$.`,
        domain: [-0.8, 0.8],
        badU: [
          {
            u: E(`1 - x^${2 * m}`, `1 - x^{${2 * m}}`),
            why: `Then $du = -${2 * m}x^{${2 * m - 1}}\\,dx$, which isn’t in the integral.`,
          },
          { u: E(`x^${2 * m}`, `x^{${2 * m}}`), why: `Then $du = ${2 * m}x^{${2 * m - 1}}\\,dx$, which isn’t in the integral.` },
        ],
        wrongF: [
          { F: scale(Q(k), E(`asin(x^${m})`, `\\arcsin(x^{${m}})`)), why: 'const' },
          {
            F: scale(c, E(`asin(x^${2 * m})`, `\\arcsin(x^{${2 * m}})`)),
            why: `With $u = x^{${m}}$, $1 - x^{${2 * m}} = 1 - u^2$, so the answer is $\\arcsin(x^{${m}})$, not $\\arcsin(x^{${2 * m}})$.`,
          },
          {
            F: scale(c, E(`atan(x^${m})`, `\\arctan(x^{${m}})`)),
            why: 'That’s the answer for $\\int \\frac{1}{1 + u^2}\\,du$. Here it is $\\int \\frac{1}{\\sqrt{1 - u^2}}\\,du = \\arcsin u + C$.',
          },
        ],
        // ∫_0^{√2/2}: u goes from 0 to 1/2, and arcsin(1/2) = π/6
        def: def && {
          a: E('0'),
          b: E('sqrt(2)/2', '\\frac{\\sqrt{2}}{2}'),
          ua: E('0'),
          ub: E('1/2', '\\frac{1}{2}'),
          value: piTex(qmul(c, Q(1, 6))),
        },
      });
    },
  },

  {
    id: 'invtrig-power',
    name: 'A power of arctan or arcsin, times its derivative',
    needs: 'inv',
    generate(r, def) {
      const asin = r.pick([false, false, true]);
      const n = def ? r.int(1, 2) : r.int(1, 4);
      const k = r.pick([1, 1, 2, 3]);
      const fn = asin ? 'asin' : 'atan';
      const A = asin ? E('asin(x)', '\\arcsin x') : E('atan(x)', '\\arctan x');
      const Apow = (j) => (j === 1 ? A : E(`${fn}(x)^${j}`, `(${A.tex})^{${j}}`));
      const den = asin ? E('sqrt(1 - x^2)', '\\sqrt{1 - x^2}') : E('(1 + x^2)', '1 + x^2');
      const c = Q(k, n + 1);
      // the value at the upper limit: arctan 1 = π/4, arcsin(1/2) = π/6
      const top = asin ? 6 : 4;
      const vc = Q(k, (n + 1) * top ** (n + 1));
      return problem({
        f: E(`${k}*${fn}(x)^${n}/${den.s}`, `\\frac{${kt(k)}${Apow(n).tex}}{${den.tex}}`),
        u: A,
        du: E(`1/${den.s}`, `\\frac{1}{${den.tex}}`),
        solve: `\\frac{1}{${den.tex}}\\,dx = du`,
        g: scale(Q(k), uN(n)),
        G: scale(c, uN(n + 1)),
        F: scale(c, Apow(n + 1)),
        rules: ['power'],
        look: `What is the derivative of $${A.tex}$?`,
        domain: asin ? [-0.8, 0.8] : [-1, 1.5],
        badU: [
          asin
            ? { u: E('1 - x^2', '1 - x^2'), why: 'Then $du = -2x\\,dx$, which isn’t in the integral.' }
            : { u: E('1 + x^2', '1 + x^2'), why: 'Then $du = 2x\\,dx$, which isn’t in the integral.' },
          n > 1 ? powerU(A, n) : ux(),
        ],
        wrongF: [
          { F: scale(Q(k), Apow(n + 1)), why: powerWhy(n) },
          { F: scale(c, E(`${Apow(n + 1).s}/${den.s}`, `\\frac{${Apow(n + 1).tex}}{${den.tex}}`)), why: partOfDu(`\\frac{1}{${den.tex}}`) },
          {
            F: scale(c, E(`${fn}(x^${n + 1})`, `${asin ? '\\arcsin' : '\\arctan'}(x^{${n + 1}})`)),
            why: `The power is on $${A.tex}$, not on $x$: the answer is $\\frac{u^{${n + 1}}}{${n + 1}}$ with $u = ${A.tex}$, which is $(${A.tex})^{${n + 1}}$.`,
          },
        ],
        def: def && {
          a: E('0'),
          b: asin ? E('1/2', '\\frac{1}{2}') : E('1'),
          ua: E('0'),
          ub: E(`pi/${top}`, `\\frac{\\pi}{${top}}`),
          value: E(`${qs(vc)}*pi^${n + 1}`, `\\frac{${vc.p === 1 ? '' : vc.p}\\pi^{${n + 1}}}{${vc.q}}`),
        },
      });
    },
  },

  // ---------- other bases (the "Other bases" toggle) ----------

  {
    id: 'base-exp',
    name: 'An exponential with another base',
    needs: 'bases',
    generate(r, def) {
      const a = def ? r.pick([2, 3]) : r.pick([2, 3, 5, 10]);
      const lnA = `\\ln ${a}`;
      if (r.pick(['poly', 'poly', 'over']) === 'over') {
        const c = r.int(1, 6);
        const k = r.pick([1, 1, 2, 3]);
        const inner = E(`${a}^x + ${c}`, `${a}^x + ${c}`);
        const top = k === 1 ? `${a}^x` : `${k}\\cdot ${a}^x`;
        const fr = Q(a + c, 1 + c);
        return problem({
          f: E(`${k}*${a}^x/(${inner.s})`, `\\frac{${top}}{${inner.tex}}`),
          u: inner,
          du: E(`${a}^x*log(${a})`, `${a}^x ${lnA}`),
          solve: `${a}^x\\,dx = \\frac{1}{${lnA}}\\,du`,
          g: E(`${k}/(log(${a})*u)`, `\\frac{${k}}{u ${lnA}}`),
          G: E(`${k}*log(abs(u))/log(${a})`, `\\frac{${kt(k)}\\ln|u|}{${lnA}}`),
          F: E(`${k}*log(${inner.s})/log(${a})`, `\\frac{${kt(k)}\\ln(${inner.tex})}{${lnA}}`),
          rules: ['log'],
          ruleNote: `Here $du = ${a}^x ${lnA}\\,dx$: the derivative of $${a}^x$ is $${a}^x ${lnA}$.`,
          look: 'Look at the denominator: what is its derivative?',
          domain: [-1, 1],
          badU: [ux(), null],
          wrongF: [
            {
              F: E(`${k}*log(${inner.s})`, `${kt(k)}\\ln(${inner.tex})`),
              why: `Check $du$: $du = ${a}^x ${lnA}\\,dx$, so $${a}^x\\,dx = \\frac{du}{${lnA}}$, and the answer is divided by $${lnA}$.`,
            },
            {
              F: E(`${k}*log(${a})*log(${inner.s})`, `${kt(k)}${lnA}\\,\\ln(${inner.tex})`),
              why: `Since $du = ${a}^x ${lnA}\\,dx$, $${a}^x\\,dx = \\frac{du}{${lnA}}$: divide by $${lnA}$, don’t multiply.`,
            },
            {
              F: E(`${k}*${a}^x*log(${inner.s})/log(${a})`, `\\frac{${top}\\ln(${inner.tex})}{${lnA}}`),
              why: partOfDu(`${a}^x`),
            },
          ],
          def: def && {
            a: E('0'),
            b: E('1'),
            ua: E(`${1 + c}`),
            ub: E(`${a + c}`),
            value: E(`${k}*log(${a + c}/${1 + c})/log(${a})`, `\\frac{${kt(k)}\\ln ${fr.q === 1 ? fr.p : `\\frac{${fr.p}}{${fr.q}}`}}{${lnA}}`),
          },
        });
      }
      const m = r.pick([2, 2, 3]);
      const k = def ? r.pick([1, 2, 3]) : r.pick([1, 1, 2, 3, 4, 6]);
      const kx = kxm(k, m - 1);
      const c = Q(k, m);
      const ax = E(`${a}^(x^${m})`, `${a}^{x^{${m}}}`);
      // c · body / ln a, as one fraction
      const overLn = (c, body) =>
        E(`${qs(c)}*${body.s}/log(${a})`, `${c.p < 0 ? '-' : ''}\\frac{${Math.abs(c.p) === 1 ? '' : `${Math.abs(c.p)}\\cdot `}${body.tex}}{${c.q === 1 ? '' : c.q}${lnA}}`);
      const vc = Q(k * (a - 1), m);
      // c · body, with a dot after a number: 2 · 5^u, not 25^u
      const dot = (c, body) => {
        const ct = coefTex(c);
        return E(`${qs(c)}*${body.s}`, ct === '' || ct === '-' ? ct + body.tex : `${ct}\\cdot ${body.tex}`);
      };
      return problem({
        f: E(`${kx.s}*${ax.s}`, `${kx.tex}\\cdot ${ax.tex}`),
        u: E(`x^${m}`, `x^{${m}}`),
        du: kxm(m, m - 1),
        solve: `${kx.tex}\\,dx = ${coefTex(c)}\\,du`,
        g: dot(c, E(`${a}^u`, `${a}^u`)),
        G: overLn(c, E(`${a}^u`, `${a}^u`)),
        F: overLn(c, ax),
        rules: ['aexp'],
        look: 'Look at the exponent.',
        domain: [-1.2, 1.2],
        badU: [
          m === 2 ? ux() : { u: E('x^2'), why: 'Then $du = 2x\\,dx$, but the factor in front is $x^2$, not $x$.' },
          { u: E(`${a}^x`), why: `Then $du = ${a}^x ${lnA}\\,dx$, which isn’t in the integral.` },
        ],
        wrongF: [
          {
            F: dot(c, ax),
            why: `Check $\\int ${a}^u\\,du$: it is $\\frac{${a}^u}{${lnA}}$, not $${a}^u$. Only $e^u$ is its own antiderivative.`,
          },
          {
            F: dot(c, E(`${ax.s}*log(${a})`, `${ax.tex}${lnA}`)),
            why: `Multiplying by $${lnA}$ is what differentiating does: $\\frac{d}{du}${a}^u = ${a}^u ${lnA}$. Integrating divides by $${lnA}$.`,
          },
          { F: overLn(Q(k), ax), why: 'const' },
        ],
        def: def && {
          a: E('0'),
          b: E('1'),
          ua: E('0'),
          ub: E('1'),
          value: E(`${qs(vc)}/log(${a})`, `\\frac{${vc.p}}{${vc.q === 1 ? '' : vc.q}${lnA}}`),
        },
      });
    },
  },

  {
    id: 'base-log',
    name: 'A power of a logarithm with another base, over x',
    needs: 'bases',
    generate(r, def) {
      const a = r.pick([2, 3, 5, 10]);
      const n = def ? r.int(1, 2) : r.int(1, 4);
      const k = r.pick([1, 1, 2, 3]);
      const lnA = `\\ln ${a}`;
      const L = E(`logb(${a}, x)`, `\\log_{${a}} x`);
      const Lpow = (j) => (j === 1 ? L : E(`logb(${a}, x)^${j}`, `(\\log_{${a}} x)^{${j}}`));
      // (k ln a / j) · body
      const kLn = (j) => {
        const c = Q(k, j);
        return c.q === 1 ? `${kt(c.p)}${lnA}` : `\\frac{${kt(c.p)}${lnA}}{${c.q}}`;
      };
      const lnCoef = (j, body) => E(`${k}*log(${a})/${j}*${body.s}`, `${kLn(j)}\\,${body.tex}`);
      const cw = Q(k, n + 1);
      return problem({
        f: E(`${k}*${Lpow(n).s}/x`, `\\frac{${kt(k)}${Lpow(n).tex}}{x}`),
        u: L,
        du: E(`1/(x*log(${a}))`, `\\frac{1}{x ${lnA}}`),
        solve: `\\frac{1}{x}\\,dx = ${lnA}\\,du`,
        g: E(`${k}*log(${a})*${uN(n).s}`, `${kt(k)}${lnA}\\,${uN(n).tex}`),
        G: lnCoef(n + 1, uN(n + 1)),
        F: lnCoef(n + 1, Lpow(n + 1)),
        rules: ['power'],
        ruleNote: `The derivative of $\\log_{${a}} x$ is $\\frac{1}{x ${lnA}}$.`,
        look: `What is the derivative of $\\log_{${a}} x$?`,
        domain: [0.5, 4],
        badU: [ux(), { u: E('1/x', '\\frac{1}{x}'), why: 'Then $du = -\\frac{1}{x^2}\\,dx$, which isn’t in the integral.' }, ...(n > 1 ? [powerU(L, n)] : [])],
        wrongF: [
          {
            F: scale(Q(k, n + 1), Lpow(n + 1)),
            why: `Check $du$: $du = \\frac{1}{x ${lnA}}\\,dx$, so $\\frac{1}{x}\\,dx = ${lnA}\\,du$. The answer has a factor of $${lnA}$.`,
          },
          {
            F: E(`${k}/(${n + 1}*log(${a}))*${Lpow(n + 1).s}`, `\\frac{${cw.p}}{${cw.q === 1 ? '' : cw.q}${lnA}}${Lpow(n + 1).tex}`),
            why: `Since $du = \\frac{1}{x ${lnA}}\\,dx$, $\\frac{1}{x}\\,dx = ${lnA}\\,du$: multiply by $${lnA}$, don’t divide.`,
          },
          { F: E(`${k}*log(${a})*${Lpow(n + 1).s}`, `${kt(k)}${lnA}\\,${Lpow(n + 1).tex}`), why: powerWhy(n) },
        ],
        // ∫_1^a: u goes from 0 to 1
        def: def && {
          a: E('1'),
          b: E(`${a}`),
          ua: E('0'),
          ub: E('1'),
          value: E(`${k}*log(${a})/${n + 1}`, kLn(n + 1)),
        },
      });
    },
  },
];
