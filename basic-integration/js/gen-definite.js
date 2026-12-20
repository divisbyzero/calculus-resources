// Definite integrals with the Fundamental Theorem (evaluating, average value, and motion and
// other net changes).
import { Q, num } from './q.js';
import { X, xadd, xsub, xscale, xval, value, isNice, overPi, isRational, asQ, ptQ, ptPi, ptE, ptLn, ptRoot, xtex, xparen } from './exact.js';
import { power, recip, expo, base, trig, atan, asin, sumf, sumF, sumAt, atTex } from './terms.js';
import { compile } from './mathenv.js';
import { checkAnti, checkNumber, combine } from './check.js';
import { weighted, retry, row, coef, mono, poly, defTex, barTex, wrap, useRules } from './common.js';
import { rewriteItem } from './gen-anti.js';

// ---------- limits of integration that go with the terms ----------

const PI = (a, b) => [a, b].map(([p, q]) => ptPi(p, q));
const INTS = (...pairs) => pairs.map(([a, b]) => [ptQ(a), ptQ(b)]);
const SINCOS = [[[0, 1], [1, 2]], [[0, 1], [1, 1]], [[0, 1], [1, 3]], [[0, 1], [1, 6]], [[0, 1], [1, 4]], [[1, 6], [1, 2]], [[1, 2], [1, 1]], [[1, 4], [1, 2]], [[1, 3], [1, 2]], [[-1, 2], [1, 2]]].map((p) => PI(...p));
const SEC = [[[0, 1], [1, 4]], [[0, 1], [1, 3]], [[0, 1], [1, 6]], [[1, 4], [1, 3]], [[-1, 4], [1, 4]], [[-1, 3], [0, 1]]].map((p) => PI(...p));
const CSC = [[[1, 4], [1, 2]], [[1, 6], [1, 2]], [[1, 3], [1, 2]], [[1, 4], [3, 4]], [[1, 2], [3, 4]]].map((p) => PI(...p));

function limitsFor(r, terms) {
  const kinds = new Set(terms.map((t) => t.kind));
  const has = (...ks) => ks.some((k) => kinds.has(k));
  if (has('csc2', 'csccot')) return has('sec2', 'sectan') ? null : r.pick(CSC);
  if (has('sec2', 'sectan')) return r.pick(SEC);
  if (has('sin', 'cos')) return r.pick(SINCOS);
  if (has('atan')) {
    const a = terms.find((t) => t.kind === 'atan').a;
    if (a > 1) return [r.pick([ptQ(0), ptQ(-a)]), ptQ(a)];
    if (terms.length > 1) return r.pick(INTS([0, 1], [-1, 1], [-1, 0]));
    return r.pick([...INTS([0, 1], [-1, 1]), [ptQ(0), ptRoot(1, 1, 3)], [ptQ(1), ptRoot(1, 1, 3)], [ptRoot(1, 3, 3), ptQ(1)], [ptQ(0), ptRoot(1, 3, 3)]]);
  }
  if (has('asin')) {
    const a = terms.find((t) => t.kind === 'asin').a;
    if (a > 1) return [r.pick([ptQ(0), ptQ(-a, 2)]), ptQ(a, 2)];
    return r.pick([[ptQ(0), ptQ(1, 2)], [ptQ(-1, 2), ptQ(1, 2)], ...(terms.length > 1 ? [] : [[ptQ(0), ptRoot(1, 2, 2)], [ptQ(0), ptRoot(1, 2, 3)], [ptQ(1, 2), ptRoot(1, 2, 2)]])]);
  }
  if (has('base')) return r.pick(INTS([0, 1], [0, 2], [1, 2], [0, 3], [1, 3]));
  if (has('frac')) {
    const d = Math.max(...terms.map((t) => t.n?.q || 1));
    if (terms.some((t) => t.n?.q > 1 && t.n.q !== d) || d === 4) return null;
    const positive = terms.every((t) => t.n && t.n.p >= 0);
    return r.pick(d === 2 ? INTS([1, 4], [1, 9], [4, 9], ...(positive ? [[0, 1], [0, 4], [0, 9]] : [])) : INTS([1, 8], ...(positive ? [[0, 1], [0, 8]] : [])));
  }
  if (has('recip')) {
    if (has('exp')) return r.pick(INTS([1, 2], [1, 3]));
    const small = terms.every((t) => !t.n || (t.n.p >= 0 && t.n.p <= 1));
    return r.pick([...INTS([1, 2], [1, 3], [1, 4], [1, 5], [-2, -1], [-3, -1]), ...(small ? [[ptQ(1), ptE(1)], [ptQ(1), ptE(1)], [ptQ(1), ptE(2)]] : [])]);
  }
  if (has('neg')) return r.pick(INTS([1, 2], [1, 3], [1, 4], [2, 3], [-2, -1], [-3, -1]));
  if (has('exp')) {
    const alone = terms.every((t) => t.kind === 'exp' || t.kind === 'const');
    return r.pick([...INTS([0, 1], [0, 2], [1, 2], [0, 3]), ...(alone ? [[ptQ(0), ptLn(2)], [ptQ(0), ptLn(3)], [ptLn(2), ptLn(5)], [ptQ(0), ptLn(4)]] : [])]);
  }
  return r.pick(INTS([0, 1], [0, 2], [1, 2], [1, 3], [-1, 1], [-1, 2], [-2, 1], [0, 3], [-2, 0], [-1, 0], [-2, 2], [2, 4]));
}

// The exact value, or null if it isn't nice.
function evaluate(terms, a, b) {
  const [Fa, Fb] = [sumAt(terms, a), sumAt(terms, b)];
  if (!Fa || !Fb) return null;
  const x = xsub(Fb, Fa);
  return isNice(Fa) && isNice(Fb) && isNice(x) && x.length <= 3 ? { Fa, Fb, x } : null;
}

// The integrand and limits: { f, terms, show?, how?, a, b, Fa, Fb, x }
function definiteItem(r, flags) {
  return retry(() => {
    const item = weighted(r, [
      [24, () => ({ terms: poly(r, r.pick([2, 3]), 4) })],
      [8, () => ({ terms: [expo(coef(r, 4)), ...(r.next() < 0.5 ? [mono(r, r.int(0, 2))] : [])] })],
      [11, () => ({ terms: [recip(coef(r, 5)), ...(r.next() < 0.5 ? [mono(r, r.int(0, 2))] : [])] })],
      [20, () => ({ terms: [trig(r.pick(['sin', 'cos']), coef(r, 4)), ...(r.next() < 0.35 ? [power(r.pick([1, 2, 3]), r.int(0, 1))] : [])] })],
      [11, () => ({ terms: [trig(r.pick(['sec2', 'sec2', 'csc2', 'sectan', 'csccot']), coef(r, 4))] })],
      [8, () => {
        const [c, n] = [r.pick([1, 2, 3, 4, 6]), r.pick([-2, -3])];
        const extra = r.next() < 0.4 ? [mono(r, r.int(0, 2))] : [];
        return { terms: [power(c, n), ...extra], f: sumf([power(c, n, { style: 'given' }), ...extra]) };
      }],
      [22, () => rewriteItem(r, {}, ['rootsForm', 'expand', 'divide', 'cancel'])],
      ...(flags.bases ? [[45, () => ({ terms: [base(r.pick([1, 1, 2, 3]), r.pick([2, 3, 5])), ...(r.next() < 0.3 ? [mono(r, r.int(0, 1))] : [])] })]] : []),
      ...(flags.inv ? [[25, () => ({ terms: [atan(r.pick([1, 2, 4]), r.pick([1, 1, 2, 3]))] })], [8, () => ({ terms: [atan(r.pick([1, 2, 4]), 1), power(r.pick([1, 2]), r.int(0, 2))] })], [25, () => ({ terms: [asin(r.pick([1, 2, 3]), r.pick([1, 1, 2, 3]))] })]] : []),
    ])();
    if (item.terms[0].c.p < 0 && r.next() < 0.6) return null;
    const lim = limitsFor(r, item.terms);
    if (lim && item.hole >= lim[0].v && item.hole <= lim[1].v) return null;
    const v = lim && evaluate(item.terms, ...lim);
    if (!v) return null;
    const f = item.f || sumf(item.terms);
    const show = item.f && f.tex !== sumf(item.terms).tex ? sumf(item.terms).tex : null;
    return { ...item, f, show, a: lim[0], b: lim[1], ...v };
  });
}

// ---------- known mistakes in the value ----------

const numAt = (code, pt, v = 'x') => compile(code)({ [v]: pt.v });
function valueMistakes({ terms, a, b, Fa, Fb }, v = 'x') {
  const [fa, fb] = [numAt(sumf(terms).s, a, v), numAt(sumf(terms).s, b, v)];
  const [A, B] = [xval(Fa), xval(Fb)];
  const order = `Check the order: it’s the value at the upper limit <i>minus</i> the value at the lower limit, $F(${b.tex}) - F(${a.tex}).$`;
  const out = [
    [A - B, order],
    [B, `Remember to subtract the value at the lower limit, $${v} = ${a.tex}.$${a.v === 0 ? ' (It isn’t $0$ here.)' : ''}`],
    [A + B, `<i>Subtract</i> the value at the lower limit. Watch the signs: $F(${a.tex}) = ${xtex(Fa)}.$`],
    [fb - fa, 'It looks like you plugged the limits into the integrand itself. Find an antiderivative first.'],
  ];
  terms.forEach((t) => {
    for (const w of t.wrongs) out.push([B - A + (numAt(w.s, b, v) - numAt(w.s, a, v)) - (numAt(t.F.s, b, v) - numAt(t.F.s, a, v)), `Check your antiderivative${terms.length > 1 ? ` of $${t.f.tex.replace(/^-\s*/, '')}$` : ''}: ${w.why}`]);
  });
  return out;
}

const approx = (x) => (x.every((t) => t.b.key === '1') ? '' : ` \\approx ${xval(x).toFixed(4)}`);
// F(b) - F(a), with parentheses only where they're needed
const minus = (terms, b, a) => {
  const [B, A] = [atTex(terms, b), atTex(terms, a)];
  const isSum = (t) => / [+-] /.test(t);
  return `${isSum(B) ? `\\left(${B}\\right)` : B} - ${isSum(A) || A.startsWith('-') ? `\\left(${A}\\right)` : A}`;
};

// The chain of equalities for a definite integral.
export function defChain(item, v = 'x') {
  const { terms, f, show, a, b, x } = item;
  const lead = defTex(wrap(item.sum || (!item.show && terms.length > 1) ? [1, 2] : [1], f.tex), a, b, v);
  const lines = [];
  if (show) lines.push(defTex(wrap(terms, show), a, b, v));
  lines.push(barTex(terms, sumF(terms).tex, a, b));
  lines.push(minus(terms, b, a));
  lines.push(xtex(x) + approx(x));
  return `\\begin{aligned} ${lead} &= ${lines.join(' \\\\ &= ')} \\end{aligned}`;
}

// ---------- evaluating ----------

// The last steps: the values of F at the limits, and their difference.
const valuesStep = (item, v = 'x') => {
  const { terms, a, b, Fa, Fb } = item;
  const F = sumF(terms);
  const at = (pt, other) => ({ wrongs: [[xval(other), `That’s the value at the other limit. Plug in $${v} = ${pt.tex}.$`], [numAt(sumf(terms).s, pt, v), `That’s the value of the integrand. Plug $${v} = ${pt.tex}$ into the antiderivative, $${F.tex}.$`]], fallback: `Not quite. Plug $${v} = ${pt.tex}$ into $${F.tex}.$` });
  return {
    title: 'Plug in the limits',
    prompt: `Let $F(${v}) = ${F.tex}.$ Find its value at each limit.`,
    rows: [row(`F${parenTex(b)} =`, 'b', 'short'), row(`F${parenTex(a)} =`, 'a', 'short')],
    check: (u) => combine([{ key: 'b', label: `F${parenTex(b)}`, res: checkNumber(u.b, value(Fb), at(b, Fa)) }, { key: 'a', label: `F${parenTex(a)}`, res: checkNumber(u.a, value(Fa), at(a, Fb)) }]),
    answer: { b: value(Fb).plain, a: value(Fa).plain },
    answerTex: { b: xtex(Fb), a: xtex(Fa) },
    hints: [`Replace $${v}$ with $${b.tex}$ in $${F.tex},$ and then with $${a.tex}.$`, `$F${parenTex(b)} = ${atTex(terms, b)}$ and $F${parenTex(a)} = ${atTex(terms, a)}.$`],
    summary: `$$F${parenTex(b)} = ${xtex(Fb)}, \\qquad F${parenTex(a)} = ${xtex(Fa)}$$`,
  };
};
const parenTex = (pt) => (/frac/.test(pt.tex) ? `\\left(${pt.tex}\\right)` : `(${pt.tex})`);

const antiDefStep = (item, title = 'Find an antiderivative', v = 'x') => ({
  title,
  prompt: 'Any antiderivative will do, so leave out $+\\,C.$',
  rows: [row(`F(${v}) =`)],
  check: (u) => checkAnti(u.a, item.terms, { v, C: 'none', extra: item.extra || [], given: item.f.tex, on: item.terms.some((t) => t.kind === 'recip' || t.kind === 'neg') ? [item.a.v, item.b.v] : null }),
  answer: { a: sumF(item.terms).s },
  answerTex: { a: sumF(item.terms).tex },
  hints: [...(item.how ? [`${item.how} The integrand is $${sumf(item.terms).tex}.$`] : []), `Use ${useRules(item.terms)}`],
  summary: `$$F(${v}) = ${sumF(item.terms).tex}$$`,
});

export function genEvaluate(r, flags) {
  const item = definiteItem(r, flags);
  const { terms, f, a, b, Fa, Fb, x } = item;
  const lead = defTex(wrap(!item.show && terms.length > 1 ? [1, 2] : [1], f.tex), a, b);
  const target = value(x);
  const check = (v) => checkNumber(v.a, target, { wrongs: valueMistakes(item), fallback: `Not quite. An antiderivative is $F(x) = ${sumF(terms).tex}.$ Find $F${parenTex(b)} - F${parenTex(a)}.$` });
  const answer = { a: target.plain };
  return {
    prompt: 'Evaluate the definite integral. Give an exact answer if you can.',
    ref: 'evaluate',
    definite: { f: f.s, a: a.v, b: b.v, v: target.v },
    item,
    steps: [
      {
        rows: [row(`${lead} =`, 'a', 'mid')],
        check, answer, answerTex: { a: target.tex },
        hints: [`Find an antiderivative $F$ of the integrand, then compute $F${parenTex(b)} - F${parenTex(a)}.$${item.show && item.how ? ` ${item.how}` : ''}`, `$F(x) = ${sumF(terms).tex}.$`],
      },
    ],
    stepwise: [
      antiDefStep(item),
      valuesStep(item),
      {
        title: 'Subtract',
        prompt: `The integral is $F${parenTex(b)} - F${parenTex(a)}.$`,
        rows: [row(`${lead} =`, 'a', 'short')],
        check, answer, answerTex: { a: target.tex },
        hints: [`$${xparen(Fb)} - ${xparen(Fa)}$`],
        summary: `$$${lead} = ${target.tex}$$`,
      },
    ],
    solution: `${item.show && item.how ? `<p>${item.how}</p>` : ''}$$${defChain(item)}$$`,
  };
}

// ---------- average value ----------

export function genAverage(r) {
  const item = retry(() => {
    const terms = weighted(r, [
      [50, () => poly(r, r.pick([1, 2, 2, 3]), 3)],
      [25, () => [trig(r.pick(['sin', 'cos']), r.pick([1, 2, 3, 4])), ...(r.next() < 0.25 ? [power(r.int(1, 4), 0)] : [])]],
      [12, () => [power(r.pick([1, 2, 3, 6]), Q(1, 2))]],
      [13, () => [expo(r.pick([1, 2, 3]))]],
    ])();
    if (terms[0].c.p < 0 || (terms.length === 1 && terms[0].kind === 'const')) return null;
    const lim = limitsFor(r, terms);
    if (!lim || lim.some((p) => p.kind === 'ln')) return null;
    const v = evaluate(terms, ...lim);
    if (!v) return null;
    const [a, b] = lim;
    const width = xsub(b.x, a.x);
    let avg;
    if (isRational(width)) avg = xscale(v.x, Q(asQ(width).q, asQ(width).p));
    else {
      avg = overPi(v.x); // the interval is a multiple of π
      if (avg) avg = xscale(avg, Q(width[0].q.q, width[0].q.p));
    }
    if (!avg || !isNice(avg, 60, 12)) return null;
    return { terms, f: sumf(terms), a, b, ...v, width, avg };
  });
  const { terms, f, a, b, x, width, avg } = item;
  const target = value(avg);
  const [W, total] = [value(width), value(x)];
  const ends = (numAt(f.s, a) + numAt(f.s, b)) / 2;
  const lead = defTex(wrap(terms, f.tex), a, b);
  const overW = W.v === 1 ? '' : `\\frac{1}{${W.tex}}`;
  const one = /frac/.test(W.tex) ? `\\frac{1}{\\;${W.tex}\\;}` : `\\frac{1}{${W.tex}}`;
  const wrongs = [
    ...(W.v === 1 ? [] : [[total.v, `That’s the integral. Now divide by the length of the interval, $${W.tex}.$`]]),
    [total.v * W.v, `<i>Divide</i> the integral by the length of the interval, $${W.tex}.$`],
    [ends, `That’s the average of $f(${a.tex})$ and $f(${b.tex}),$ just the two ends. The average value uses all of the values in between too: integrate.`],
    ...(b.v !== 0 ? [[total.v / b.v, `Divide by the length of the interval, $${b.tex} - ${a.v < 0 ? `(${a.tex})` : a.tex} = ${W.tex}.$`]] : []),
    [(numAt(f.s, b) - numAt(f.s, a)) / W.v, 'That’s the average <i>rate of change</i> of $f.$ The average <i>value</i> is an integral divided by the length of the interval.'],
    ...valueMistakes(item).map(([v, why]) => [v / W.v, why]),
  ];
  const check = (v) => checkNumber(v.a, target, { wrongs, fallback: `Not quite. The average value is $${one} ${lead}.$` });
  const answer = { a: target.plain };
  return {
    prompt: `Find the average value of $f(x) = ${f.tex}$ on the interval $[${a.tex}, ${b.tex}].$`,
    ref: 'average',
    definite: { f: f.s, a: a.v, b: b.v, v: total.v },
    average: { v: target.v, width: W.v },
    item,
    steps: [{ rows: [row('f_{\\text{avg}} =', 'a', 'mid')], check, answer, answerTex: { a: target.tex }, hints: ['The average value of $f$ on $[a, b]$ is $\\frac{1}{b - a}\\int_a^b f(x)\\,dx.$', `Here that’s $${one} ${lead}.$ An antiderivative is $${sumF(terms).tex}.$`] }],
    stepwise: [
      {
        title: 'Find the length of the interval',
        rows: [row('b - a =', 'a', 'short')],
        check: (v) => checkNumber(v.a, W, { fallback: `Not quite. The interval goes from $a = ${a.tex}$ to $b = ${b.tex}.$` }),
        answer: { a: W.plain }, answerTex: { a: W.tex },
        hints: [`The interval is $[${a.tex}, ${b.tex}].$`],
        summary: `$$b - a = ${b.tex} - ${a.v < 0 ? `(${a.tex})` : a.tex} = ${W.tex}$$`,
      },
      {
        title: 'Integrate over the interval',
        rows: [row(`${lead} =`, 'a', 'short')],
        check: (v) => checkNumber(v.a, total, { wrongs: valueMistakes(item), fallback: `Not quite. An antiderivative is $${sumF(terms).tex}.$` }),
        answer: { a: total.plain }, answerTex: { a: total.tex },
        hints: [`An antiderivative is $F(x) = ${sumF(terms).tex}.$`],
        summary: `$$${defChain(item)}$$`,
      },
      {
        title: 'Divide by the length',
        rows: [row('f_{\\text{avg}} =', 'a', 'short')],
        check, answer, answerTex: { a: target.tex },
        hints: [`Divide $${total.tex}$ by $${W.tex}.$`],
        summary: `$$f_{\\text{avg}} = ${target.tex}$$`,
      },
    ],
    solution: `<p>The average value is $\\displaystyle\\frac{1}{b - a}\\int_a^b f(x)\\,dx,$ and the interval has length $${W.tex}.$ The integral is</p>$$${defChain(item)}$$<p>so</p>$$f_{\\text{avg}} = ${overW ? `${one} \\cdot ${xparen(x)} = ` : ''}${target.tex}${approx(avg)}$$`,
  };
}

// ---------- motion and net change ----------

const T = { v: 't' };
// Velocities that change sign once in [0, T], at a nice time.
function velocity(r) {
  return weighted(r, [
    [45, () => {
      const [k, z] = [2 * r.int(1, 4) * r.sign(), r.int(1, 4)];
      return { terms: [power(k, 1, T), power(-k * z, 0, T)], zeros: [ptQ(z)], b: ptQ(z + r.int(1, 4)) };
    }],
    [40, () => {
      // k(t − z)(t − w), with w > T or w < 0, or 3t² − 3z²
      const [k, z] = [r.pick([1, 3, 3, -1, -3]), r.int(1, 3)];
      const w = r.pick([-z, z + 2, z + 3, -1, -2]);
      const top = w > 0 ? w - z : r.int(1, 3);
      const mid = -k * (z + w);
      return { terms: [power(k, 2, T), ...(mid ? [power(mid, 1, T)] : []), power(k * z * w, 0, T)], zeros: [ptQ(z)], b: ptQ(z + r.int(1, Math.min(3, top))) };
    }],
    [15, () => {
      const [k, isCos] = [r.int(1, 5), r.next() < 0.5];
      return isCos
        ? { terms: [trig('cos', k, T)], zeros: [ptPi(1, 2)], b: r.pick([ptPi(1), ptPi(2, 3), ptPi(5, 6), ptPi(3, 2)]) }
        : { terms: [trig('sin', k, T)], zeros: [ptPi(1)], b: r.pick([ptPi(3, 2), ptPi(2), ptPi(4, 3)]) };
    }],
  ])();
}

export function genMotion(r) {
  if (r.next() < 0.35) return genNetChange(r);
  const M = retry(() => {
    const m = velocity(r);
    const a = ptQ(0);
    const whole = evaluate(m.terms, a, m.b);
    const one = evaluate(m.terms, a, m.zeros[0]);
    const two = evaluate(m.terms, m.zeros[0], m.b);
    if (!whole || !one || !two || ![whole, one, two].every((w) => isNice(w.x, 150, 6))) return null;
    return { ...m, a, whole, one, two };
  });
  const { terms, a, b, zeros, whole, one, two } = M;
  const z = zeros[0];
  const f = sumf(terms);
  const [disp, d1, d2] = [value(whole.x), value(one.x), value(two.x)];
  const abs = (x) => (xval(x) < 0 ? xscale(x, -1) : x);
  const distX = xadd(abs(one.x), abs(two.x));
  const dist = value(distX);
  const I = (p, q2) => defTex(wrap(terms, f.tex), p, q2, 't');
  const absI = `\\int_{${a.tex}}^{${b.tex}} \\left|${f.tex}\\right|\\,dt`;
  const first = d1.v > 0 ? ['right', 'left'] : ['left', 'right'];
  const at = (item) => ({ terms, f, ...item });
  const wholeItem = at({ ...whole, a, b });
  const cD = (s) => checkNumber(s, disp, { wrongs: [[dist.v, 'That’s the total distance. The displacement counts motion to the left as negative: integrate $v(t)$ itself.'], ...valueMistakes(wholeItem, 't')], fallback: `Not quite. The displacement is $${I(a, b)}.$` });
  const cT = (s) =>
    checkNumber(s, dist, {
      wrongs: [
        [disp.v, 'That’s the displacement. The particle turns around, so the total distance is more than that: integrate $|v(t)|.$'],
        [Math.abs(disp.v), 'That’s the size of the displacement. The particle turns around, so the total distance is more than that: integrate $|v(t)|.$'],
        [Math.abs(d1.v), `That’s the distance up to time $t = ${z.tex}.$ Add the distance after that.`],
        [Math.abs(d2.v), `That’s the distance after time $t = ${z.tex}.$ Add the distance before that.`],
      ],
      fallback: `Not quite. The velocity changes sign at $t = ${z.tex},$ so integrate on $[${a.tex}, ${z.tex}]$ and on $[${z.tex}, ${b.tex}]$ separately, and add the distances.`,
    });
  const answers = { d: disp.plain, t: dist.plain };
  const signLine = `<p>The velocity is $0$ at $t = ${z.tex}.$ The particle moves to the ${first[0]} until then, and to the ${first[1]} afterwards, so split the integral there:</p>`;
  return {
    prompt: `A particle moves along a line with velocity $v(t) = ${f.tex}$ meters per second. Find its displacement, and the total distance it travels, from $t = ${a.tex}$ to $t = ${b.tex}$ seconds.`,
    ref: 'motion',
    motion: { f: f.s, a: a.v, b: b.v, z: z.v, disp: disp.v, dist: dist.v },
    steps: [
      {
        rows: [[{ text: 'Displacement (m):' }, { key: 'd', size: 'mid' }], [{ text: 'Total distance (m):' }, { key: 't', size: 'mid' }]],
        check: (v) => combine([{ key: 'd', name: 'displacement', res: cD(v.d) }, { key: 't', name: 'total distance', res: cT(v.t) }]),
        answer: answers, answerTex: { d: disp.tex, t: dist.tex },
        hints: [`The displacement is $\\int_a^b v(t)\\,dt,$ where motion to the left counts as negative. The total distance is $\\int_a^b |v(t)|\\,dt.$`, `The velocity changes sign at $t = ${z.tex}.$ For the distance, integrate on $[${a.tex}, ${z.tex}]$ and $[${z.tex}, ${b.tex}]$ separately, and add the absolute values.`],
      },
    ],
    stepwise: [
      {
        title: 'Find the displacement',
        prompt: 'The displacement is the integral of the velocity.',
        rows: [row(`${I(a, b)} =`, 'a', 'short')],
        check: (v) => cD(v.a), answer: { a: disp.plain }, answerTex: { a: disp.tex },
        hints: [`An antiderivative is $${sumF(terms).tex}.$`],
        summary: `$$${I(a, b)} = ${disp.tex}$$`,
      },
      {
        title: 'Find when the particle turns around',
        prompt: `When is $v(t) = 0,$ for $${a.tex} \\lt t \\lt ${b.tex}?$`,
        rows: [row('t =', 'a', 'short')],
        check: (v) => checkNumber(v.a, z, { wrongs: [[0, `That’s the starting time. Look between $${a.tex}$ and $${b.tex}.$`]], fallback: `Not quite. Solve $${f.tex} = 0.$` }),
        answer: { a: z.plain }, answerTex: { a: z.tex },
        hints: [`Solve $${f.tex} = 0$ for $t,$ between $${a.tex}$ and $${b.tex}.$`],
        summary: `$$v(t) = 0 \\quad\\text{at}\\quad t = ${z.tex}$$`,
      },
      {
        title: 'Integrate on each side of that time',
        prompt: 'Find each integral, with its sign.',
        rows: [row(`${I(a, z)} =`, 'p', 'short'), row(`${I(z, b)} =`, 'q', 'short')],
        check: (v) =>
          combine([
            { key: 'p', label: `\\int_{${a.tex}}^{${z.tex}}`, res: checkNumber(v.p, d1, { wrongs: [[-d1.v, 'Check the sign: the velocity is ' + (d1.v < 0 ? 'negative' : 'positive') + ' here, so the integral is too.'], ...valueMistakes(at({ ...one, a, b: z }), 't')], fallback: `Not quite. Use $${sumF(terms).tex}.$` }) },
            { key: 'q', label: `\\int_{${z.tex}}^{${b.tex}}`, res: checkNumber(v.q, d2, { wrongs: [[-d2.v, 'Check the sign: the velocity is ' + (d2.v < 0 ? 'negative' : 'positive') + ' here, so the integral is too.'], ...valueMistakes(at({ ...two, a: z, b }), 't')], fallback: `Not quite. Use $${sumF(terms).tex}.$` }) },
          ]),
        answer: { p: d1.plain, q: d2.plain }, answerTex: { p: d1.tex, q: d2.tex },
        hints: [`Use the same antiderivative, $${sumF(terms).tex}.$ The two integrals add up to the displacement, $${disp.tex}.$`],
        summary: `$$${I(a, z)} = ${d1.tex}, \\qquad ${I(z, b)} = ${d2.tex}$$`,
      },
      {
        title: 'Find the total distance',
        prompt: 'Distances are positive, so add the absolute values.',
        rows: [[{ text: 'Total distance (m):' }, { key: 'a', size: 'short' }]],
        check: (v) => cT(v.a), answer: { a: dist.plain }, answerTex: { a: dist.tex },
        hints: [`Add $\\left|${d1.tex}\\right|$ and $\\left|${d2.tex}\\right|.$`],
        summary: `$$\\left|${d1.tex}\\right| + \\left|${d2.tex}\\right| = ${dist.tex}$$`,
      },
    ],
    solution:
      `<p>The displacement is the integral of the velocity:</p>$$${defChain(wholeItem, 't')}$$` +
      `${signLine}$$\\begin{aligned} ${absI} &= \\left|${I(a, z)}\\right| + \\left|${I(z, b)}\\right| \\\\ &= \\left|${d1.tex}\\right| + \\left|${d2.tex}\\right| = ${dist.tex}${approx(distX)} \\end{aligned}$$` +
      `<p>The displacement is $${disp.tex}$ meters, and the total distance is $${dist.tex}$ meters.</p>`,
  };
}

// The amount at the end is the amount at the start plus the integral of the rate.
const STORIES = [
  { rate: 'Water flows into a tank at a rate of $r(t) = RATE$ liters per minute.', start: 'The tank holds $START$ liters at time $t = 0.$', ask: 'How many liters does it hold at time $t = END$ minutes?', name: 'V', unit: 'liters', up: true },
  { rate: 'A particle moves along a line with velocity $v(t) = RATE$ meters per second.', start: 'Its position at time $t = 0$ is $s(0) = START$ meters.', ask: 'Find its position at time $t = END$ seconds.', name: 's', unit: 'meters', up: false },
  { rate: 'A population of bacteria grows at a rate of $r(t) = RATE$ thousand per hour.', start: 'There are $START$ thousand at time $t = 0.$', ask: 'How many thousand are there at time $t = END$ hours?', name: 'P', unit: 'thousand', up: true },
  { rate: 'Oil leaks out of a tank at a rate of $r(t) = RATE$ liters per hour.', start: 'The tank holds $START$ liters at time $t = 0.$', ask: 'How many liters are left at time $t = END$ hours?', name: 'V', unit: 'liters', up: true, out: true },
];
function genNetChange(r) {
  const S = r.pick(STORIES);
  const N = retry(() => {
    const terms = weighted(r, [
      [40, () => [power(2 * r.int(1, 4) * (S.up ? 1 : r.sign()), 1, T), power(r.int(1, 9), 0, T)]],
      [35, () => [power(3 * r.int(1, 2) * (S.up ? 1 : r.sign()), 2, T), power(r.int(1, 8), r.int(0, 1), T)]],
      [25, () => [power(r.pick([3, 6]), Q(1, 2), T), ...(r.next() < 0.5 ? [power(r.int(1, 5), 0, T)] : [])]],
    ])();
    const given = terms.map((t) => (t.kind === 'frac' ? power(t.c, t.n, { v: 't', style: 'given' }) : t));
    const b = ptQ(terms[0].kind === 'frac' ? r.pick([4, 9]) : r.int(2, 5));
    const v = evaluate(terms, ptQ(0), b);
    if (!v || xval(v.x) === 0 || Math.abs(xval(v.x)) > 150) return null;
    const start = S.out ? Math.ceil((xval(v.x) + r.int(10, 60)) / 10) * 10 : S.up ? 5 * r.int(1, 12) : r.int(1, 9) * r.sign();
    return { terms, sum: terms.length > 1, f: sumf(given), show: terms.some((t) => t.kind === 'frac') ? sumf(terms).tex : null, a: ptQ(0), b, ...v, start };
  });
  const { terms, f, b, x, start } = N;
  const change = value(x);
  const end = S.out ? start - change.v : start + change.v;
  const target = { v: end, tex: num(asQ(S.out ? xsub(X(start), x) : xadd(X(start), x))).tex };
  const plain = value(S.out ? xsub(X(start), x) : xadd(X(start), x)).plain;
  const fill = (s) => s.replace('RATE', () => f.tex).replace('START', `${start}`).replace('END', b.tex);
  const I = defTex(wrap(terms, f.tex), ptQ(0), b, 't');
  const op = S.out ? '-' : '+';
  const check = (v) =>
    checkNumber(v.a, target, {
      wrongs: [
        [change.v, `That’s the <i>change</i> from $t = 0$ to $t = ${b.tex}.$ Now use the starting amount, $${start}.$`],
        [S.out ? start + change.v : start - change.v, S.out ? 'The oil is leaking <i>out</i>, so subtract the change.' : '<i>Add</i> the change to the starting amount.'],
        [S.out ? start - numAt(f.s, b, 't') : start + numAt(f.s, b, 't'), 'You used the rate at the end. The change is the <i>integral</i> of the rate.'],
        ...valueMistakes(N, 't').map(([v2, why]) => [S.out ? start - v2 : start + v2, why]),
      ],
      fallback: `Not quite. It’s $${start} ${op} ${I}.$`,
    });
  return {
    prompt: `${fill(S.rate)} ${fill(S.start)} ${fill(S.ask)}`,
    ref: 'motion',
    definite: { f: f.s.replace(/\bt\b/g, 'x'), a: 0, b: b.v, v: change.v },
    net: { start, out: !!S.out, end },
    steps: [{ rows: [row(`${S.name}(${b.tex}) =`, 'a', 'mid')], check, answer: { a: plain }, answerTex: { a: target.tex }, hints: ['The integral of a rate of change is the net change: how much the quantity changes over the interval.', `Find $${start} ${op} ${I}.$`] }],
    stepwise: [
      {
        title: 'Find the net change',
        prompt: `Integrate the rate from $t = 0$ to $t = ${b.tex}.$`,
        rows: [row(`${I} =`, 'a', 'short')],
        check: (v) => checkNumber(v.a, change, { wrongs: valueMistakes(N, 't'), fallback: `Not quite. An antiderivative is $${sumF(terms).tex}.$` }),
        answer: { a: change.plain }, answerTex: { a: change.tex },
        hints: [`An antiderivative is $${sumF(terms).tex}.$`],
        summary: `$$${I} = ${change.tex}$$`,
      },
      {
        title: S.out ? 'Subtract it from the starting amount' : 'Add it to the starting amount',
        rows: [row(`${S.name}(${b.tex}) =`, 'a', 'short')],
        check, answer: { a: plain }, answerTex: { a: target.tex },
        hints: [`Find $${start} ${op} ${xparen(x)}.$`],
        summary: `$$${S.name}(${b.tex}) = ${target.tex}$$`,
      },
    ],
    solution: `<p>The net change is the integral of the rate:</p>$$${defChain(N, 't')}$$<p>so</p>$$${S.name}(${b.tex}) = ${start} ${op} ${xparen(x)} = ${target.tex} \\text{ ${S.unit}}.$$`,
  };
}
