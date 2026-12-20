// Antiderivatives: indefinite integrals (one basic rule, a sum of them, or an integrand to rewrite
// first, at random, without saying which; asked as an integral or as an antiderivative: see asks.js), and initial value problems: finding the constant from an initial condition.
import { E, Q } from './q.js';
import { xadd, X, isRational, asQ, ptQ, ptPi, value, isNice } from './exact.js';
import { power, recip, expo, base, trig, atan, asin, TRIG_KINDS, RULES, sumf, sumF, sumAt } from './terms.js';
import { checkAnti, checkFn, checkNumber, checkRewrite, combine, wrong } from './check.js';
import { askFor } from './asks.js';
import { weighted, sample, retry, row, signed, antiStep, antiSolution, ruleHint, useRules, coef, mono, poly, intTex, wrap } from './common.js';

// ---------- one basic integral ----------

function ruleTerm(r, flags) {
  const c = coef(r);
  const kind = weighted(r, [
    [22, 'pow'], [5, 'const'], [10, 'frac'], [8, 'neg'], [12, 'recip'], [10, 'exp'], [10, 'sin'], [10, 'cos'], [7, 'sec2'], [5, 'csc2'], [6, 'sectan'], [5, 'csccot'],
    ...(flags.bases ? [[40, 'base']] : []),
    ...(flags.inv ? [[25, 'atan'], [25, 'asin']] : []),
  ]);
  if (kind === 'pow') return mono(r, r.int(1, 9));
  if (kind === 'const') return power(r.int(2, 9) * r.sign(), 0);
  if (kind === 'frac') return power(r.pick([1, 1, 2, 3, 5]), Q(...r.pick([[1, 2], [3, 2], [-1, 2], [1, 3], [2, 3], [-1, 3], [3, 4], [1, 4]])));
  if (kind === 'neg') return power(r.pick([1, 2, 3, 4, 6]), r.pick([-2, -3, -4, -5]));
  if (kind === 'recip') return recip(c);
  if (kind === 'exp') return expo(c);
  if (kind === 'base') return base(r.pick([1, 1, 1, 2, 3, 5]), r.pick([2, 3, 5, 7, 10]));
  if (kind === 'atan') return atan(r.pick([1, 1, 2, 3, 5]), r.pick([1, 1, 2, 3, 4, 5]));
  if (kind === 'asin') return asin(r.pick([1, 1, 2, 3, 5]), r.pick([1, 1, 2, 3, 4, 5]));
  return trig(kind, c);
}

function genRules(r, flags) {
  const t = ruleTerm(r, flags);
  const item = { f: t.f, terms: [t] };
  const times = t.c.p !== 1 || t.c.q !== 1;
  return {
    prompt: 'Find the indefinite integral.',
    ref: 'indefinite',
    item,
    steps: [antiStep(item, [ruleHint(t.rule) + (times && t.rule !== 'const' ? ' The constant multiple just stays in front.' : ''), `Use $${RULES[t.rule]}.$`])],
    solution: antiSolution(item),
  };
}

// ---------- sums ----------

function otherTerm(r, flags) {
  const c = coef(r);
  return weighted(r, [
    [20, () => recip(c)], [20, () => expo(c)], [18, () => trig('sin', c)], [18, () => trig('cos', c)], [10, () => trig('sec2', c)],
    [5, () => trig('csc2', c)], [6, () => trig('sectan', c)], [4, () => trig('csccot', c)],
    ...(flags.bases ? [[45, () => base(r.pick([1, 1, 2, 3]), r.pick([2, 3, 5]))]] : []),
    ...(flags.inv ? [[30, () => atan(r.pick([1, 2, 3]), 1)], [25, () => asin(r.pick([1, 2, 3]), 1)]] : []),
  ])();
}

export function sumTerms(r, flags) {
  if (r.next() < 0.28) return poly(r, r.pick([3, 3, 4]), 5);
  return retry(() => {
    const ts = [otherTerm(r, flags), otherTerm(r, flags)];
    if (r.next() < 0.55) ts[1] = mono(r, r.int(0, 4));
    if (r.next() < 0.45) ts.push(mono(r, r.int(0, 4)));
    const kinds = ts.map((t) => (t.n ? `p${t.n.p}` : t.kind));
    if (new Set(kinds).size < ts.length) return null;
    if (ts.every((t) => t.c.p < 0)) return null;
    if (kinds.includes('atan') && kinds.includes('asin')) return null;
    return sample(r, ts, ts.length);
  });
}

// Term by term, then together.
const termSteps = (item) => {
  const { terms } = item;
  const key = (i) => `t${i}`;
  return [
    {
      title: 'Integrate each term',
      prompt: 'The integral of a sum is the sum of the integrals. Find an antiderivative of each term. (Save the $+\\,C$ for the end.)',
      rows: terms.map((t, i) => row(`${intTex(t.f.tex)} =`, key(i))),
      check: (v) => combine(terms.map((t, i) => ({ key: key(i), label: intTex(t.f.tex), res: checkAnti(v[key(i)], [t], { C: 'any' }) }))),
      answer: Object.fromEntries(terms.map((t, i) => [key(i), t.F.s])),
      answerTex: Object.fromEntries(terms.map((t, i) => [key(i), t.F.tex])),
      hints: [terms.map((t) => `For $${t.f.tex}{:}$ ${ruleHint(t.rule)}`).join('<br>'), `Use ${useRules(terms)}`],
      summary: terms.map((t) => `$$${intTex(t.f.tex)} = ${t.F.tex}$$`).join(''),
    },
    antiStep(item, ['Add the antiderivatives, and add one constant of integration, $+\\,C,$ for the whole integral.'], {
      title: 'Put them together',
      prompt: 'Add them up. One $+\\,C$ is enough, since a sum of constants is a constant.',
    }),
  ];
};

function genSums(r, flags) {
  const terms = sumTerms(r, flags);
  const item = { f: sumf(terms), terms, sum: true };
  return {
    prompt: 'Find the indefinite integral.',
    ref: 'indefinite',
    item,
    steps: [antiStep(item, ['Integrate one term at a time. Constant multiples stay in front, and one $+\\,C$ at the end is enough.', `Use ${useRules(terms)}`])],
    stepwise: termSteps(item),
    solution: `<p>Integrate term by term, with ${useRules(terms)}</p>${antiSolution(item)}`,
  };
}

// ---------- rewriting first ----------
// Each gives { f, terms, how: what to do, why: [hint], extra: known mistakes }.

const PROD = 'the integral of a product is <b>not</b> the product of the integrals. Multiply it out first.';
const QUOT = 'the integral of a quotient is <b>not</b> the quotient of the integrals. Divide each term first.';
const lin = (a) => E(`(x+(${a}))`, a === 0 ? 'x' : `x ${signed(a)}`);

function rootsForm(r) {
  const opts = [[1, 2], [1, 3], [3, 2], [2, 3], [-1, 2], [-1, 3], [-2], [-3], [-4]];
  const ns = sample(r, opts, r.pick([1, 2, 2]));
  const cs = ns.map(() => r.pick([1, 1, 2, 3, 4, 6]));
  if (ns.length > 1 && r.next() < 0.35) cs[1] = -cs[1];
  const given = ns.map((n, i) => power(cs[i], Q(...n), { style: 'given' }));
  const terms = ns.map((n, i) => power(cs[i], Q(...n)));
  return { f: sumf(given), terms, sum: ns.length > 1, how: 'Write each root and each fraction as a power of $x{:}$ $\\sqrt[n]{x^m} = x^{m/n}$ and $\\frac{1}{x^n} = x^{-n}.$' };
}

function expand(r) {
  const how = 'Multiply it out, then integrate each term.';
  const kind = r.int(0, 3);
  if (kind === 0) {
    const [a, b] = [r.int(1, 6) * r.sign(), r.int(1, 6) * r.sign()];
    if (a === b) return null;
    const terms = [power(1, 2), ...(a + b ? [power(a + b, 1)] : []), power(a * b, 0)];
    return { f: E(`${lin(a).s}*${lin(b).s}`, `(${lin(a).tex})(${lin(b).tex})`), terms, how, extra: [{ s: `(x^2/2+(${a})*x)*(x^2/2+(${b})*x)`, why: PROD }] };
  }
  if (kind === 1) {
    const [m, a] = [r.pick([1, 1, 2, 3]), r.int(1, 5) * r.sign()];
    const terms = [power(m * m, 2), power(2 * m * a, 1), power(a * a, 0)];
    const mx = m === 1 ? 'x' : `${m}x`;
    const extra = [
      { s: `${m * m}*x^3/3+${a * a}*x`, why: `$(${mx} ${signed(a)})^2$ isn’t $${m === 1 ? '' : m * m}x^2 + ${a * a}{:}$ there’s a middle term when you multiply it out.` },
    ];
    if (m > 1) extra.push({ s: `(${m}*x+(${a}))^3/3`, why: `the power rule is for powers of $x$ itself, and the inside function here has derivative $${m}.$ Multiply it out first.` });
    return { f: E(`(${m}*x+(${a}))^2`, `(${mx} ${signed(a)})^2`), terms, how, extra };
  }
  if (kind === 2) {
    const [n, p, a, c] = [r.int(1, 3), r.int(1, 3), r.int(1, 6) * r.sign(), r.pick([1, 1, 2, 3])];
    const terms = [power(c, n + p), power(a, n)];
    const inner = power(c, p).f;
    return {
      f: E(`x^${n}*(${inner.s}+(${a}))`, `${power(1, n).f.tex}(${inner.tex} ${signed(a)})`), terms, how,
      extra: [{ s: `x^${n + 1}/${n + 1}*(${c}*x^${p + 1}/${p + 1}+(${a})*x)`, why: PROD }],
    };
  }
  const [a, p] = [r.int(1, 6) * r.sign(), r.pick([1, 1, 2])];
  const terms = [power(1, Q(2 * p + 1, 2)), power(a, Q(1, 2))];
  return {
    f: E(`sqrt(x)*(x^${p}+(${a}))`, `\\sqrt{x}\\,(${power(1, p).f.tex} ${signed(a)})`), terms,
    how: 'Write $\\sqrt{x} = x^{1/2}$ and multiply it out, adding the exponents.',
    extra: [{ s: `2/3*x^(3/2)*(x^${p + 1}/${p + 1}+(${a})*x)`, why: PROD }],
  };
}

function divide(r) {
  const overRoot = r.next() < 0.35;
  const k = overRoot ? Q(1, 2) : Q(r.pick([1, 2, 2, 3]));
  const ns = sample(r, overRoot ? [0, 1, 2] : [0, 1, 2, 3, 4, 5], r.pick([2, 2, 3])).sort((a, b) => b - a);
  const top = ns.map((n, i) => power(r.int(1, 6) * (i && r.next() < 0.35 ? -1 : 1), n));
  const terms = top.map((t) => {
    const n = Q(t.n.p * k.q - k.p, k.q);
    return n.p === -1 && n.q === 1 ? recip(t.c) : power(t.c, n);
  });
  if (!overRoot && terms.every((t) => t.n && t.n.p >= 0)) return null;
  const den = overRoot ? E('sqrt(x)', '\\sqrt{x}') : power(1, k).f;
  const T = sumf(top);
  return {
    hole: 0, // the integrand isn't defined at 0, even if every exponent left is positive
    f: E(`(${T.s})/(${den.s})`, `\\frac{${T.tex}}{${den.tex}}`), terms,
    how: `Divide each term of the numerator by $${den.tex}${overRoot ? ' = x^{1/2}' : ''},$ subtracting the exponents.`,
    extra: [{ s: `(${sumF(top).s})/(${power(1, k).F.s})`, why: QUOT }],
  };
}

function cancel(r) {
  const [a, b] = [r.int(1, 6) * r.sign(), r.int(1, 6) * r.sign()];
  const mid = a + b;
  const top = `x^2${mid ? ` ${mid < 0 ? '-' : '+'} ${Math.abs(mid) === 1 ? '' : Math.abs(mid)}x` : ''} ${signed(a * b)}`;
  const terms = [power(1, 1), power(b, 0)];
  return {
    hole: -a, // where the integrand isn't defined
    f: E(`(x^2+(${mid})*x+(${a * b}))/${lin(a).s}`, `\\frac{${top}}{${lin(a).tex}}`), terms,
    how: `Factor the numerator and cancel: $${top} = (${lin(a).tex})(${lin(b).tex}).$`,
    extra: [{ s: `(x^3/3+(${mid})*x^2/2+(${a * b})*x)/(x^2/2+(${a})*x)`, why: 'the integral of a quotient is <b>not</b> the quotient of the integrals. Factor and cancel first.' }],
  };
}

function trigForm(r) {
  const c = r.pick([1, 1, 2, 3, 4, 5]);
  const k = c === 1 ? '' : `${c}`;
  const S = (kind, m = c) => trig(kind, m);
  const PYTH = 'Use a Pythagorean identity: ';
  return r.pick([
    () => ({ f: E(`${c}/cos(x)^2`, `\\frac{${c}}{\\cos^2 x}`), terms: [S('sec2')], how: 'Use $\\frac{1}{\\cos x} = \\sec x.$' }),
    () => ({ f: E(`${c}/sin(x)^2`, `\\frac{${c}}{\\sin^2 x}`), terms: [S('csc2')], how: 'Use $\\frac{1}{\\sin x} = \\csc x.$' }),
    () => ({ f: E(`${c}*sin(x)/cos(x)^2`, `\\frac{${k}\\sin x}{\\cos^2 x}`), terms: [S('sectan')], how: 'Split the fraction: $\\frac{\\sin x}{\\cos^2 x} = \\frac{1}{\\cos x} \\cdot \\frac{\\sin x}{\\cos x}.$' }),
    () => ({ f: E(`${c}*cos(x)/sin(x)^2`, `\\frac{${k}\\cos x}{\\sin^2 x}`), terms: [S('csccot')], how: 'Split the fraction: $\\frac{\\cos x}{\\sin^2 x} = \\frac{1}{\\sin x} \\cdot \\frac{\\cos x}{\\sin x}.$' }),
    () => ({ f: E('tan(x)^2', '\\tan^2 x'), terms: [S('sec2', 1), power(-1, 0)], how: `${PYTH}$\\tan^2 x = \\sec^2 x - 1.$`, extra: [{ s: 'tan(x)^3/3', why: 'the power rule only works for powers of $x$ itself. Use $\\tan^2 x = \\sec^2 x - 1.$' }] }),
    () => ({ f: E('cot(x)^2', '\\cot^2 x'), terms: [S('csc2', 1), power(-1, 0)], how: `${PYTH}$\\cot^2 x = \\csc^2 x - 1.$`, extra: [{ s: 'cot(x)^3/3', why: 'the power rule only works for powers of $x$ itself. Use $\\cot^2 x = \\csc^2 x - 1.$' }] }),
    () => ({ f: E(`(${c}+cos(x)^3)/cos(x)^2`, `\\frac{${c} + \\cos^3 x}{\\cos^2 x}`), terms: [S('sec2'), S('cos', 1)], how: 'Divide each term of the numerator by $\\cos^2 x,$ and use $\\frac{1}{\\cos x} = \\sec x.$' }),
    () => ({ f: E(`(${c}-sin(x)^3)/sin(x)^2`, `\\frac{${c} - \\sin^3 x}{\\sin^2 x}`), terms: [S('csc2'), S('sin', -1)], how: 'Divide each term of the numerator by $\\sin^2 x,$ and use $\\frac{1}{\\sin x} = \\csc x.$' }),
    () => ({ f: E(`sec(x)*(${c}*sec(x)+tan(x))`, `\\sec x\\,(${k}\\sec x + \\tan x)`), terms: [S('sec2'), S('sectan', 1)], how: 'Multiply it out.', extra: [] }),
    () => ({ f: E(`csc(x)*(csc(x)-${c}*cot(x))`, `\\csc x\\,(\\csc x - ${k}\\cot x)`), terms: [S('csc2', 1), S('csccot', -c)], how: 'Multiply it out.' }),
    () => ({ f: E(`${c}*cos(x)*tan(x)`, `${k}\\cos x\\tan x`), terms: [S('sin')], how: 'Use $\\tan x = \\frac{\\sin x}{\\cos x}$ and cancel.' }),
    () => ({ f: E(`${c}*tan(x)/cos(x)`, `\\frac{${k}\\tan x}{\\cos x}`), terms: [S('sectan')], how: 'Use $\\frac{1}{\\cos x} = \\sec x.$' }),
    () => ({ f: E('sin(2*x)/sin(x)', '\\frac{\\sin 2x}{\\sin x}'), terms: [S('cos', 2)], how: 'Use the double angle identity, $\\sin 2x = 2\\sin x\\cos x,$ and cancel.' }),
    () => ({ f: E('sin(2*x)/cos(x)', '\\frac{\\sin 2x}{\\cos x}'), terms: [S('sin', 2)], how: 'Use the double angle identity, $\\sin 2x = 2\\sin x\\cos x,$ and cancel.' }),
    () => ({ f: E('cos(x)/(1-cos(x)^2)', '\\frac{\\cos x}{1 - \\cos^2 x}'), terms: [S('csccot', 1)], how: `${PYTH}$1 - \\cos^2 x = \\sin^2 x.$ Then split the fraction.` }),
  ])();
}

function expForm(r) {
  const [a, k] = [r.int(1, 6), r.int(1, 3)];
  return r.pick([
    () => ({
      f: E(`(e^(2*x)+${a}*e^x)/e^x`, `\\frac{e^{2x} + ${a === 1 ? '' : a}e^{x}}{e^{x}}`), terms: [expo(1), power(a, 0)], how: 'Divide each term by $e^x,$ subtracting the exponents.',
      extra: [{ s: `(e^(2*x)/2+${a}*e^x)/e^x`, why: QUOT }],
    }),
    () => {
      const t = { ...expo(1), f: E(`e^${k}*e^x`, `e^{${k}}e^{x}`), F: E(`e^${k}*e^x`, `e^{${k}}e^{x}`), wrongs: [{ s: `e^(x+${k + 1})/(x+${k + 1})`, why: 'the power rule is for a variable base and a constant exponent.' }], at: () => null };
      return { f: E(`e^(x+${k})`, `e^{x + ${k}}`), terms: [t], how: `Use $e^{x + ${k}} = e^{${k}}e^x.$ Here $e^{${k}}$ is just a constant.` };
    },
    () => ({ f: E(`e^x*(${a}-e^(-x))`, `e^{x}\\left(${a} - e^{-x}\\right)`), terms: [expo(a), power(-1, 0)], how: 'Multiply it out: $e^x e^{-x} = e^0 = 1.$' }),
  ])();
}

function baseForm(r) {
  const [a, b] = r.pick([[2, 3], [2, 5], [3, 5], [2, 7]]);
  const k = r.int(1, 3);
  return r.pick([
    () => ({
      f: E(`${a}^x*${b}^x`, `${a}^{x} \\cdot ${b}^{x}`), terms: [base(1, a * b)], how: `Use $a^x b^x = (ab)^x.$`,
      extra: [{ s: `${a}^x/log(${a})*${b}^x/log(${b})`, why: 'the integral of a product is <b>not</b> the product of the integrals. Combine them into one exponential first.' }],
    }),
    () => ({ f: E(`${a}^(x+${k})`, `${a}^{x + ${k}}`), terms: [base(a ** k, a)], how: `Use $${a}^{x + ${k}} = ${a}^{${k}} \\cdot ${a}^x.$` }),
    () => ({ f: E(`(${a * b}^x+${a}^x)/${a}^x`, `\\frac{${a * b}^{x} + ${a}^{x}}{${a}^{x}}`), terms: [base(1, b), power(1, 0)], how: `Divide each term by $${a}^x,$ using $\\frac{a^x}{b^x} = \\left(\\frac{a}{b}\\right)^x.$` }),
  ])();
}

function inverseForm(r) {
  const c = r.pick([1, 2, 3, 4]);
  return r.pick([
    () => ({ f: E('x^2/(1+x^2)', '\\frac{x^2}{1 + x^2}'), terms: [power(1, 0), atan(-1, 1)], how: 'Add and subtract $1$ in the numerator: $x^2 = (1 + x^2) - 1.$ Then split the fraction.', extra: [{ s: '(x^3/3)/(x+x^3/3)', why: QUOT.replace('Divide each term first', 'Rewrite it first') }] }),
    () => ({ f: E(`(x^2+${c + 1})/(x^2+1)`, `\\frac{x^2 + ${c + 1}}{x^2 + 1}`), terms: [power(1, 0), atan(c, 1)], how: `Write the numerator as $(x^2 + 1) + ${c},$ and split the fraction.`, extra: [{ s: `(x^3/3+${c + 1}*x)/(x^3/3+x)`, why: QUOT.replace('Divide each term first', 'Rewrite it first') }] }),
  ])();
}

export function rewriteItem(r, flags, only = null) {
  const item = retry(() =>
    weighted(
      r,
      [
        [26, rootsForm], [26, expand], [22, divide], [7, cancel], [24, trigForm], [8, expForm],
        ...(flags.bases ? [[40, baseForm]] : []),
        ...(flags.inv ? [[30, inverseForm]] : []),
      ].filter(([, f]) => !only || only.includes(f.name))
    )(r)
  );
  return { extra: [], ...item, show: sumf(item.terms).tex };
}

function genRewrite(r, flags) {
  const item = rewriteItem(r, flags);
  const { terms } = item;
  item.extra = item.extra.map((w) => ({ ...w, why: `<b>Careful:</b> ${w.why}` }));
  const intro = 'None of the basic rules applies to this as it is written. Rewrite the integrand first, as a sum of terms that they do apply to.';
  const { f } = item;
  return {
    prompt: 'Find the indefinite integral.',
    ref: 'indefinite',
    item,
    rewritten: true,
    steps: [antiStep(item, [`${intro} ${item.how}`, `The integrand is $${item.show}.$`])],
    stepwise: [
      {
        title: 'Rewrite the integrand',
        prompt: 'Rewrite it as a term, or a sum of terms, that the basic rules apply to.',
        rows: [row(`${f.tex} =`)],
        check: (v) => checkRewrite(v.a, terms, { hint: item.how }),
        answer: { a: sumf(terms).s.replace(/1\/\(1 \+ x\^2\)/g, '1/(1+x^2)') },
        answerTex: { a: item.show },
        hints: [item.how],
        summary: `$$${f.tex} = ${item.show}$$`,
      },
      {
        title: 'Integrate',
        rows: [row(`${intTex(wrap(terms, item.show))} =`)],
        check: (v) => checkAnti(v.a, terms, { given: item.show }),
        answer: { a: `${sumF(terms).s} + C` },
        answerTex: { a: `${sumF(terms).tex} + C` },
        hints: [terms.map((t) => `For $${t.f.tex}{:}$ ${ruleHint(t.rule)}`).join('<br>'), `Use ${useRules(terms)}`],
      },
    ],
    solution: `<p>${item.how}</p>${antiSolution(item)}`,
  };
}

// ---------- indefinite integrals ----------

// style: which of the three it is, for the tests
export function genIndefinite(r, flags) {
  const [style, gen] = weighted(r, [[30, ['rule', genRules]], [32, ['sum', genSums]], [38, ['rewrite', genRewrite]]]);
  return askFor(r, { style, ...gen(r, flags) });
}

// ---------- finding C ----------

// A typed f(x) with its constant found: the sum of the terms' antiderivatives, plus C.
function checkSolved(str, terms, C, at, want, name, on) {
  const code = `${sumF(terms).s} + (${C.p}/${C.q})`;
  const pts = on ? Array.from({ length: 12 }, (_, i) => on[0] + ((on[1] - on[0]) * (i + 0.37)) / 12) : undefined;
  const res = checkFn(str, code, { pts, noC: `You’re almost there: use $${name}(${at.tex}) = ${want}$ to find the value of $C.$` });
  if (res.status !== 'wrong') return res;
  const anti = checkAnti(str, terms, { C: 'any', on });
  if (anti.status !== 'correct') return anti;
  return wrong(`The antiderivative is right, but the constant isn’t. Plug in $x = ${at.tex}{:}$ you should get $${name}(${at.tex}) = ${want}.$`);
}

const withC = (terms, C) => `${sumF(terms).tex}${C.p === 0 ? '' : ` ${C.p < 0 ? '-' : '+'} ${xtexQ(C)}`}`;
const xtexQ = (c) => (c.q === 1 ? `${Math.abs(c.p)}` : `\\frac{${Math.abs(c.p)}}{${c.q}}`);
const qt = (c) => (c.p < 0 ? '-' : '') + xtexQ(c);

function firstOrder(r, flags) {
  const pick = retry(() => {
    const terms = weighted(r, [
      [30, () => poly(r, r.pick([2, 3]), 3)],
      [60, () => sumTerms(r, flags)],
      [12, () => [power(r.pick([1, 2, 3, 6]), Q(1, 2)), ...(r.next() < 0.5 ? [mono(r, r.int(0, 2))] : [])]],
      [10, () => [power(r.pick([1, 2, 4]), -2), mono(r, r.int(0, 2))]],
    ])();
    const kinds = terms.map((t) => t.kind);
    const trigs = kinds.some((k) => TRIG_KINDS.includes(k));
    if (kinds.some((k) => ['csc2', 'csccot', 'base'].includes(k))) return null;
    const oneSided = kinds.some((k) => ['recip', 'neg', 'frac'].includes(k));
    if (oneSided && kinds.some((k) => ['exp', 'atan', 'asin'].includes(k) || TRIG_KINDS.includes(k))) return null;
    const at = kinds.includes('frac') ? ptQ(r.pick([1, 4, 9])) : oneSided ? ptQ(1) : trigs ? r.pick([ptQ(0), ptQ(0), ptPi(1), ptPi(1, 2), ptPi(1, 4)]) : kinds.some((k) => ['exp', 'atan', 'asin'].includes(k)) ? ptQ(0) : ptQ(r.int(-2, 3));
    if ((kinds.includes('sec2') || kinds.includes('sectan')) && at.v > 1.5) return null;
    const Fa = sumAt(terms, at);
    if (!Fa || !isRational(Fa) || !isNice(Fa, 40, 4)) return null;
    const C = r.pick([-5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6]);
    const want = xadd(Fa, X(C));
    if (asQ(want).q > 1 && r.next() < 0.8) return null;
    return { terms, at, Fa, want: value(want), C: Q(C), oneSided };
  });
  return pick;
}

export function genInitial(r, flags) {
  if (r.next() < 0.2) return secondOrder(r);
  const { terms, at, Fa, want, C, oneSided } = firstOrder(r, flags);
  const on = oneSided ? [0.2, 4] : null;
  const f = sumf(terms);
  const Fx = sumF(terms);
  const ans = withC(terms, C);
  const eq = `${qt(asQ(Fa))} + C = ${want.tex}`;
  const check = (v) => checkSolved(v.a, terms, C, at, want.tex, 'f', on);
  const answer = { a: `${Fx.s} + (${C.p})` };
  return {
    prompt: `Find $f(x)$ if $$f'(x) = ${f.tex}${oneSided ? '\\;\\; (x > 0)' : ''}$$ and $f(${at.tex}) = ${want.tex}.$`,
    ref: 'initial',
    initial: { f: f.s, F: `${Fx.s} + (${C.p})`, at: at.v, want: want.v },
    steps: [
      {
        rows: [row('f(x) =')],
        check,
        answer,
        answerTex: { a: ans },
        hints: ['First find all the functions with this derivative: integrate $f\'(x),$ and don’t forget $+\\,C.$ Then use the given value to find $C.$', `$f(x) = ${Fx.tex} + C.$ Plug in $x = ${at.tex}$ and set the result equal to $${want.tex}.$`],
      },
    ],
    stepwise: [
      {
        title: 'Find the general antiderivative',
        prompt: `Integrate $f'(x) = ${f.tex},$ with $+\\,C.$`,
        rows: [row('f(x) =')],
        check: (v) => checkAnti(v.a, terms, { on }),
        answer: { a: `${Fx.s} + C` },
        answerTex: { a: `${Fx.tex} + C` },
        hints: [`Use ${useRules(terms)}`],
        summary: `$$f(x) = ${Fx.tex} + C$$`,
      },
      {
        title: 'Find $C$',
        prompt: `Use $f(${at.tex}) = ${want.tex}.$`,
        rows: [row('C =', 'a', 'short')],
        check: (v) => checkNumber(v.a, { v: C.p, tex: `${C.p}` }, { wrongs: [[want.v, `$C$ isn’t just $f(${at.tex}).$ Plug $x = ${at.tex}$ into $${Fx.tex} + C$ and set it equal to $${want.tex}.$`]], fallback: `Not quite. Solve $${eq}$ for $C.$` }),
        answer: { a: `${C.p}` },
        hints: [`Plug in $x = ${at.tex}{:}$ $${eq}.$`],
        summary: `$$${eq}, \\quad\\text{so}\\quad C = ${C.p}$$`,
      },
      { title: 'Write $f(x)$', rows: [row('f(x) =')], check, answer, answerTex: { a: ans }, hints: [`Replace $C$ with $${C.p}$ in $${Fx.tex} + C.$`], summary: `$$f(x) = ${ans}$$` },
    ],
    solution:
      `<p>Integrate: $$f(x) = ${intTex(wrap(terms, f.tex))} = ${Fx.tex} + C.$$ Then use $f(${at.tex}) = ${want.tex}{:}$ $$${eq}, \\quad\\text{so}\\quad C = ${C.p}.$$ The function is $$f(x) = ${ans}.$$</p>`,
  };
}

// f'' given, with f'(0) and f(0)
function secondOrder(r) {
  const n = r.int(0, 2);
  const two = r.next() < 0.6 && n > 0;
  const top = power((n + 1) * (n + 2) * r.pick([1, 1, 2, -1]), n);
  const second = [top, ...(two ? [power(2 * r.int(1, 4) * r.sign(), n - 1)] : [])];
  const [v0, y0] = [r.int(1, 6) * r.sign(), r.int(1, 6) * r.sign()];
  const firstTerms = second.map((t) => power(Q(t.c.p, t.n.p + 1), t.n.p + 1)); // f', without its constant
  const first = [...firstTerms, power(v0, 0)];
  const dTex = sumf(first).tex;
  const ans = withC(first, Q(y0));
  const zero = ptQ(0);
  const checkLast = (v) => checkSolved(v.a, first, Q(y0), zero, y0, 'f');
  const answer = { a: `${sumF(first).s} + (${y0})` };
  return {
    prompt: `Find $f(x)$ if $$f''(x) = ${sumf(second).tex},$$ $f'(0) = ${v0}$ and $f(0) = ${y0}.$`,
    ref: 'initial',
    initial: { f: sumf(first).s, F: `${sumF(first).s} + (${y0})`, at: 0, want: y0, second: sumf(second).s, v0 },
    steps: [{ rows: [row('f(x) =')], check: checkLast, answer, answerTex: { a: ans }, hints: ['Integrate twice. Find each constant as soon as it appears: the first one from $f\'(0),$ the second from $f(0).$', `$f'(x) = ${dTex}.$`] }],
    stepwise: [
      {
        title: "Find $f'(x)$",
        prompt: `Integrate $f''(x) = ${sumf(second).tex},$ and use $f'(0) = ${v0}$ to find the constant.`,
        rows: [row("f'(x) =")],
        check: (v) => checkSolved(v.a, second, Q(v0), zero, v0, "f'"),
        answer: { a: `${sumF(second).s} + (${v0})` },
        answerTex: { a: dTex },
        hints: [`$f'(x) = ${sumF(second).tex} + C.$ Now plug in $x = 0.$`],
        summary: `$$f'(x) = ${dTex}$$`,
      },
      { title: 'Find $f(x)$', prompt: `Integrate again, and use $f(0) = ${y0}.$`, rows: [row('f(x) =')], check: checkLast, answer, answerTex: { a: ans }, hints: [`$f(x) = ${sumF(first).tex} + C.$ Now plug in $x = 0.$`], summary: `$$f(x) = ${ans}$$` },
    ],
    solution: `<p>Integrate once: $f'(x) = ${sumF(second).tex} + C,$ and $f'(0) = ${v0}$ gives $C = ${v0},$ so $$f'(x) = ${dTex}.$$ Integrate again: $f(x) = ${sumF(first).tex} + D,$ and $f(0) = ${y0}$ gives $D = ${y0},$ so $$f(x) = ${ans}.$$</p>`,
  };
}
