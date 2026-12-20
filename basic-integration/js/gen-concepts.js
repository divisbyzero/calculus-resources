// What a definite integral means: signed areas from a graph, the properties of integrals, and
// the derivative of an integral (the other half of the Fundamental Theorem).
import { E, Q } from './q.js';
import { X, xadd, xscale, xval, xtex, value, piPow } from './exact.js';
import { checkNumber, checkFn, combine } from './check.js';
import { compile } from './mathenv.js';
import { weighted, retry, row, signed, listOf } from './common.js';
import { regionGraph } from './figures.js';
import { genRelate } from './gen-relate.js';

const int = (a, b, f = 'f(x)', v = 'x') => `\\int_{${a}}^{${b}} ${f}\\,d${v}`;

// ---------- areas from a graph ----------
// The graph is made of regions, each between two zeros at integers, alternately above and below
// the x-axis: triangles, trapezoids and semicircles, so every area comes from geometry.

function region(r, x0, sign, semi) {
  const kind = semi ? 'semi' : r.pick(['tri', 'tri', 'trap']);
  if (kind === 'semi') {
    const R = r.pick([1, 2]);
    const path = Array.from({ length: 41 }, (_, i) => {
      const a = Math.PI * (1 - i / 40);
      return [x0 + R + R * Math.cos(a), sign * R * Math.sin(a)];
    });
    return { x0, x1: x0 + 2 * R, sign, path, x: X(Q(R * R, 2), piPow(1)), cx: x0 + R, cy: sign * R * 0.45, how: `a semicircle of radius $${R}{:}$ $\\frac{1}{2}\\pi \\cdot ${R}^2$`, words: `a semicircle of radius ${R} ${sign > 0 ? 'above' : 'below'} the x-axis` };
  }
  const h = r.int(1, 3);
  if (kind === 'tri') {
    const w = r.int(2, 4);
    const peak = r.int(1, w - 1);
    return { x0, x1: x0 + w, sign, path: [[x0, 0], [x0 + peak, sign * h], [x0 + w, 0]], x: X(Q(w * h, 2)), cx: x0 + (w + peak) / 3, cy: (sign * h) / 3, how: `a triangle: $\\frac{1}{2} \\cdot ${w} \\cdot ${h}$`, words: `a triangle with its vertex at (${x0 + peak}, ${sign * h})` };
  }
  const top = r.int(1, 2);
  const w = top + 2;
  return { x0, x1: x0 + w, sign, path: [[x0, 0], [x0 + 1, sign * h], [x0 + 1 + top, sign * h], [x0 + w, 0]], x: X(Q((w + top) * h, 2)), cx: x0 + w / 2, cy: (sign * h) / 2.2, how: `a trapezoid: $\\frac{1}{2}(${w} + ${top}) \\cdot ${h}$`, words: `a trapezoid with its top from (${x0 + 1}, ${sign * h}) to (${x0 + 1 + top}, ${sign * h})` };
}

function genGraph(r) {
  const regions = retry(() => {
    const n = r.pick([2, 3, 3]);
    let x = r.pick([0, 0, 0, -2, -3]);
    let sign = r.sign();
    const semiAt = r.next() < 0.55 ? r.int(0, n - 1) : -1;
    const out = [];
    for (let i = 0; i < n; i++) {
      const g = region(r, x, sign, i === semiAt);
      out.push(g);
      x = g.x1;
      sign = -sign;
    }
    return x - out[0].x0 <= 10 ? out : null;
  });
  for (const g of regions) {
    g.area = value(g.x);
    g.signed = xscale(g.x, g.sign);
  }
  const n = regions.length;
  const sumOver = (gs, part) => xadd(...gs.map((g) => g[part]));
  const span = (gs) => [gs[0].x0, gs[gs.length - 1].x1];
  const SIGN = 'Area below the $x$-axis counts as negative.';
  const areaList = (gs) => gs.map((g) => `${g.sign < 0 ? '-' : ''}${g.area.tex}`);
  const chain = (gs) => areaList(gs).join(' + ').replace(/\+ -/g, '- ');

  // one region below the axis
  const down = r.pick(regions.filter((g) => g.sign < 0));
  const q1 = { key: 'a', tex: int(...span([down])), x: down.signed, wrongs: [[down.area.v, `The area is right, but the region is below the $x$-axis, so the integral is negative.`]], why: `$${down.area.tex},$ with a minus sign: the region is below the $x$-axis.` };
  // two or three regions
  const gs = n === 3 && r.next() < 0.4 ? regions.slice(...r.pick([[0, 2], [1, 3]])) : regions;
  const q2 = {
    key: 'b', tex: int(...span(gs)), x: sumOver(gs, 'signed'),
    wrongs: [[xval(sumOver(gs, 'x')), `That’s the total area. ${SIGN}`], [-xval(sumOver(gs, 'signed')), `Check the signs. ${SIGN}`]],
    why: `add the signed areas: $${chain(gs)}.$`,
  };
  const [lo, hi] = span(regions);
  const total = sumOver(regions, 'x');
  const net = sumOver(regions, 'signed');
  const g0 = r.pick(regions);
  const k = r.pick([2, 3, -2]);
  const q3 = r.pick([
    () => ({
      key: 'c', tex: int(lo, hi, '|f(x)|'), x: total,
      wrongs: [[xval(net), 'That’s $\\int f(x)\\,dx.$ The absolute value makes the parts below the axis count as positive.']],
      why: `$|f(x)|$ is never negative, so every area counts as positive: $${regions.map((g) => g.area.tex).join(' + ')}.$`,
    }),
    () => ({
      key: 'c', tex: int(g0.x1, g0.x0), x: xscale(g0.signed, -1),
      wrongs: [[xval(g0.signed), `Look at the limits: this one goes from right to left, from $${g0.x1}$ to $${g0.x0},$ which changes the sign.`]],
      why: `reversing the limits changes the sign: it’s $-${int(g0.x0, g0.x1)} = -(${xtex(g0.signed)}).$`,
    }),
    () => ({
      key: 'c', tex: int(g0.x0, g0.x1, `${k}f(x)`), x: xscale(g0.signed, k),
      wrongs: [[xval(g0.signed), `Remember to multiply by $${k}.$`], [-k * xval(g0.signed), `Check the sign. ${SIGN}`]],
      why: `the constant comes out in front: $${k} \\cdot ${g0.sign < 0 ? `\\left(-${g0.area.tex}\\right)` : g0.area.tex}.$`,
    }),
  ])();
  const qs = [q1, q2, q3];
  const answers = Object.fromEntries(qs.map((q) => [q.key, value(q.x)]));
  return {
    prompt: 'Use geometry to find each integral from the graph of $f.$ (The curved parts, if there are any, are semicircles.)',
    ref: 'concepts',
    figure: (solved) => regionGraph(regions, { shade: solved }),
    regions,
    asks: qs.map((q) => ({ v: answers[q.key].v, tex: q.tex })),
    steps: [
      {
        rows: qs.map((q) => row(`${q.tex} =`, q.key, 'short')),
        check: (v) => combine(qs.map((q) => ({ key: q.key, label: q.tex, res: checkNumber(v[q.key], answers[q.key], { wrongs: q.wrongs, fallback: 'Not quite. Split the region into pieces, find the area of each, and watch the signs.' }) }))),
        answer: Object.fromEntries(qs.map((q) => [q.key, answers[q.key].plain])),
        answerTex: Object.fromEntries(qs.map((q) => [q.key, answers[q.key].tex])),
        hints: [
          'The integral is the <i>signed</i> area between the graph and the $x$-axis: area above the axis counts as positive, and area below it as negative.',
          `The regions, from left to right:${regions.map((g) => `<br>${g.sign < 0 ? 'below' : 'above'} the axis, ${g.how}`).join('')}`,
        ],
      },
    ],
    solution: `<p>Find the area of each region: ${listOf(regions.map((g) => `$${g.area.tex}$ from $x = ${g.x0}$ to $x = ${g.x1}$ (${g.how})`))}.</p>${qs.map((q) => `$$${q.tex} = ${answers[q.key].tex}$$<p class="check-line">(${q.why})</p>`).join('')}`,
  };
}

// ---------- properties ----------

const nz = (r, top) => r.int(1, top) * r.sign();
const kf = (k, f) => `${k === 1 ? '' : k === -1 ? '-' : k}${f}`;
const p = (n) => (n < 0 ? `(${n})` : `${n}`);

const PROPS = {
  // ∫_a^b and ∫_a^c given: find ∫_b^c, and the like
  split(r) {
    const a = r.int(-3, 2);
    const b = a + r.int(1, 4);
    const c = b + r.int(1, 4);
    const [u, v] = [nz(r, 9), nz(r, 9)];
    const total = u + v;
    if (!total || u === v) return null;
    const ADD = `${int(a, c)} = ${int(a, b)} + ${int(b, c)}`;
    return r.pick([
      { given: [`${int(a, b)} = ${u}`, `${int(b, c)} = ${v}`], ask: int(a, c), v: total, wrongs: [[u - v, 'The two intervals fit together end to end, so <i>add</i> the integrals.']], hint: 'The two intervals fit together into one.', work: `${ADD} = ${u} + ${p(v)} = ${total}` },
      { given: [`${int(a, c)} = ${total}`, `${int(a, b)} = ${u}`], ask: int(b, c), v, wrongs: [[total + u, `$[${a}, ${c}]$ is the whole interval and $[${a}, ${b}]$ is part of it, so subtract.`], [-v, 'Check the order of the subtraction: the whole minus the part.']], hint: `$[${b}, ${c}]$ is what’s left of $[${a}, ${c}]$ when you take away $[${a}, ${b}].$`, work: `${int(b, c)} = ${int(a, c)} - ${int(a, b)} = ${total} - ${p(u)} = ${v}` },
      { given: [`${int(a, c)} = ${total}`, `${int(b, c)} = ${v}`], ask: int(b, a), v: -u, wrongs: [[u, `That’s $${int(a, b)}.$ The limits here are in the other order, which changes the sign.`], [total + v, `$[${a}, ${c}]$ is the whole interval and $[${b}, ${c}]$ is part of it, so subtract.`]], hint: `First find $${int(a, b)}.$ Then reverse the limits.`, work: `${int(b, a)} = -${int(a, b)} = -\\left(${int(a, c)} - ${int(b, c)}\\right) = -(${total} - ${p(v)}) = ${-u}` },
    ]);
  },
  linear(r) {
    const a = r.int(-3, 3);
    const b = a + r.int(1, 6);
    const [u, v] = [nz(r, 9), nz(r, 9)];
    const [k, m] = [r.pick([1, 2, 3, 4, 5]), r.pick([-4, -3, -2, -1, 2, 3, 4])];
    if (k === 1 && Math.abs(m) === 1) return null;
    const out = k * u + m * v;
    const mt = `${m < 0 ? '-' : '+'} ${kf(Math.abs(m), 'g(x)')}`;
    const ask = int(a, b, `\\left(${kf(k, 'f(x)')} ${mt}\\right)`);
    return {
      given: [`${int(a, b)} = ${u}`, `${int(a, b, 'g(x)')} = ${v}`], ask, v: out,
      wrongs: [[u + v, 'Multiply each integral by its constant.'], [k * u - m * v, 'Check the signs.'], [u + m * v, `Multiply the first integral by $${k}.$`], [k * u + Math.sign(m) * v, `Multiply the second integral by $${Math.abs(m)}.$`]],
      hint: 'The integral of a sum is the sum of the integrals, and constants come out in front.',
      work: `${ask} &= ${kf(k, int(a, b))} ${m < 0 ? '-' : '+'} ${kf(Math.abs(m), int(a, b, 'g(x)'))} \\\\ &= ${k === 1 ? u : `${k} \\cdot ${p(u)}`} ${m < 0 ? '-' : '+'} ${Math.abs(m) === 1 ? p(v) : `${Math.abs(m)} \\cdot ${p(v)}`} = ${out}`,
    };
  },
  constant(r) {
    const a = r.int(-3, 3);
    const w = r.int(2, 6);
    const b = a + w;
    const u = nz(r, 9);
    const [k, c] = [r.pick([1, 2, 3, 4, -2]), nz(r, 5)];
    const out = k * u + c * w;
    const ask = int(a, b, `\\left(${kf(k, 'f(x)')} ${signed(c)}\\right)`);
    return {
      given: [`${int(a, b)} = ${u}`], ask, v: out,
      wrongs: [[k * u + c, `The constant has to be integrated too: $${int(a, b, `${c}`)} = ${c} \\cdot (${b} - ${p(a)}) = ${c * w}.$`], [k * u, `Don’t forget $${int(a, b, `${c}`)}.$`], [(k * u + c) * w, 'Only the constant is multiplied by the length of the interval.'], [u + c * w, `Multiply the integral of $f$ by $${k}.$`], [k * u + c * b, `The length of the interval is $${b} - ${p(a)} = ${w}.$`]],
      hint: `Split it into two integrals. What is the integral of the constant $${c}$ over an interval of length $${w}?$`,
      work: `${ask} &= ${kf(k, int(a, b))} ${c < 0 ? '-' : '+'} ${int(a, b, `${Math.abs(c)}`)} \\\\ &= ${k === 1 ? u : `${k} \\cdot ${p(u)}`} ${c < 0 ? '-' : '+'} ${Math.abs(c)} \\cdot ${w} = ${out}`,
    };
  },
  reverse(r) {
    const a = r.int(-3, 3);
    const b = a + r.int(1, 6);
    const u = nz(r, 12);
    const k = r.pick([2, 3, 4, 5, -2, -3]);
    const ask = int(b, a, kf(k, 'f(x)'));
    return {
      given: [`${int(a, b)} = ${u}`], ask, v: -k * u,
      wrongs: [[k * u, 'Look at the limits: they’re in the other order, which changes the sign.'], [-u, `Remember to multiply by $${k}.$`], [u, `Multiply by $${k},$ and look at the order of the limits.`]],
      hint: 'Constants come out in front, and reversing the limits changes the sign.',
      work: `${ask} = -${int(a, b, kf(k, 'f(x)'))} = ${-k} ${int(a, b)} = ${-k} \\cdot ${p(u)} = ${-k * u}`,
    };
  },
  same(r) {
    const a = r.int(-4, 4);
    const b = a + r.int(1, 6);
    const u = nz(r, 12);
    const at = r.pick([a, b]);
    return {
      given: [`${int(a, b)} = ${u}`], ask: int(at, at), v: 0,
      wrongs: [[u, `That’s the integral from $${a}$ to $${b}.$ Look at the limits again.`]],
      hint: 'How wide is the interval?',
      work: `${int(at, at)} = 0`, note: 'The interval has no width, so there is no area.',
    };
  },
};

function genProperties(r) {
  const q = retry(() => PROPS[weighted(r, [[38, 'split'], [28, 'linear'], [18, 'constant'], [12, 'reverse'], [4, 'same']])](r));
  const target = { v: q.v, tex: `${q.v}` };
  return {
    prompt: `Suppose that $$${q.given.join(' \\quad\\text{and}\\quad ')}.$$ Find the integral below.`,
    ref: 'concepts',
    property: q,
    steps: [
      {
        rows: [row(`${q.ask} =`, 'a', 'short')],
        check: (v) => checkNumber(v.a, target, { wrongs: q.wrongs, fallback: 'Not quite. Write the integral in terms of the ones you’re given.' }),
        answer: { a: `${q.v}` },
        hints: ['You can’t find a formula for $f,$ and you don’t need one: use the properties of definite integrals.', q.hint],
      },
    ],
    solution: `${q.note ? `<p>${q.note}</p>` : `<p>${q.hint}</p>`}$$\\begin{aligned} ${q.work.includes('&=') ? q.work : q.work.replace(' =', ' &=')} \\end{aligned}$$`,
  };
}

// One activity: what integrals mean and how they're related, with nothing to integrate.
export function genConcepts(r) {
  const [style, gen] = r.pick([['graph', genGraph], ['properties', genProperties], ['antiderivatives', genRelate]]);
  return { style, ...gen(r) };
}

// ---------- the derivative of an integral ----------

// g(t), as functions of the LaTeX and code of what is plugged in
const G = [
  [(u) => `\\sqrt{1 + ${u}^4}`, (u) => `sqrt(1+(${u})^4)`],
  [(u) => `\\sin(${u}^2)`, (u) => `sin((${u})^2)`],
  [(u) => `\\cos(${u}^3)`, (u) => `cos((${u})^3)`],
  [(u) => `e^{${u}^2}`, (u) => `e^((${u})^2)`],
  [(u) => `e^{-${u}^2}`, (u) => `e^(-(${u})^2)`],
  [(u) => `\\ln(${u}^2 + 1)`, (u) => `log((${u})^2+1)`],
  [(u) => `\\frac{1}{1 + ${u}^4}`, (u) => `1/(1+(${u})^4)`],
  [(u) => `\\frac{\\cos ${u}}{${u}^2 + 1}`, (u) => `cos(${u})/((${u})^2+1)`],
  [(u) => `\\sqrt{${u}^2 + 5}`, (u) => `sqrt((${u})^2+5)`],
  [(u) => `\\arctan(${u}^2)`, (u) => `atan((${u})^2)`],
];
// the upper limit: [LaTeX, code, derivative as LaTeX and code]
const INNER = [
  ['x^2', 'x^2', '2x', '2*x'], ['x^3', 'x^3', '3x^2', '3*x^2'], ['3x', '3*x', '3', '3'], ['5x', '5*x', '5', '5'], ['\\sin x', 'sin(x)', '\\cos x', 'cos(x)'], ['2x + 1', '2*x+1', '2', '2'], ['e^x', 'e^x', 'e^x', 'e^x'],
];

// Asked as d/dx of the integral, or with a name for it: F(x) = ∫ … (or y = ∫ …), find F'(x), dF/dx,
// y' or dy/dx.
export function genFtc1(r) {
  const p = ftc1Problem(r);
  if (!p.whole || r.next() < 0.4) return p;
  const [y, dy] = r.pick([['F(x)', "F'(x)"], ['F(x)', '\\frac{dF}{dx}'], ['y', "y'"], ['y', '\\frac{dy}{dx}']]);
  const { D, I } = p.whole;
  const lead = (s) => ({ ...s, rows: [[{ tex: `${dy} =` }, ...s.rows[0].slice(1)]] });
  return {
    ...p,
    prompt: `Let $$${y} = ${I}.$$ Find $${dy}.$`,
    steps: p.steps.map(lead),
    ...(p.stepwise ? { stepwise: p.stepwise.map((s, i) => (i === p.stepwise.length - 1 ? lead(s) : s)) } : {}),
    solution: p.solution.replace(`$$${D}`, () => `$$${dy} = ${D}`),
  };
}

function ftc1Problem(r) {
  const [gt, gs] = r.pick(G);
  const a = r.pick([0, 1, 2, 3, -1, -2]);
  const kind = weighted(r, [[40, 'plain'], [16, 'lower'], [34, 'chain'], [10, 'value']]);
  const g = gt('t');
  const gx = E(gs('x'), gt('x'));
  const at = (s) => compile(gs(s))({});
  const STATE = 'The Fundamental Theorem says $\\dfrac{d}{dx}\\displaystyle\\int_a^x g(t)\\,dt = g(x){:}$ differentiating undoes integrating.';
  const noFormula = 'There’s no need to find an antiderivative (and here there isn’t a nice one).';
  const deriv = (lo, hi) => `\\frac{d}{dx} ${int(lo, hi, g, 't')}`;
  const common = [
    { s: `${gs('x')}-(${gs(`(${a})`)})`, why: `The lower limit is a constant, so it doesn’t matter for the derivative: there’s no $g(${a})$ to subtract.` },
  ];
  const base = { ref: 'ftc1' };
  const fnStep = (lead, code, tex, wrongs, hints, fallback) => ({
    rows: [row(`${lead} =`)],
    check: (v) => checkFn(v.a, code, { wrongs, fallback, noC: 'Leave out $+\\,C{:}$ this answer is a derivative.' }),
    answer: { a: code }, answerTex: { a: tex }, hints,
  });

  if (kind === 'plain') {
    return {
      ...base,
      prompt: 'Find the derivative.',
      whole: { D: deriv(a, 'x'), I: int(a, 'x', g, 't') },
      ftc: { g: gs('t'), lo: `${a}`, hi: 'x', ans: gx.s },
      steps: [fnStep(deriv(a, 'x'), gx.s, gx.tex, [...common, { s: `-(${gx.s})`, why: 'Check the sign: the variable $x$ is the <i>upper</i> limit.' }], [STATE, `${noFormula} Just replace $t$ with $x$ in $${g}.$`], 'Not quite. Replace $t$ with $x$ in the integrand.')],
      solution: `<p>${STATE}</p>$$${deriv(a, 'x')} = ${gx.tex}$$<p class="check-line">The lower limit, $${a},$ doesn’t matter: changing it only adds a constant.</p>`,
    };
  }
  if (kind === 'lower') {
    const ans = E(`-(${gx.s})`, `-${gx.tex}`);
    return {
      ...base,
      prompt: 'Find the derivative.',
      whole: { D: deriv('x', a), I: int('x', a, g, 't') },
      ftc: { g: gs('t'), lo: 'x', hi: `${a}`, ans: ans.s },
      steps: [fnStep(deriv('x', a), ans.s, ans.tex, [{ s: gx.s, why: 'Look at the limits: $x$ is the <i>lower</i> limit here. Reverse the limits first, which changes the sign.' }], [`${STATE} But here $x$ is the lower limit.`, `$${int('x', a, g, 't')} = -${int(a, 'x', g, 't')}$`], 'Not quite. Reverse the limits first, then replace $t$ with $x.$')],
      solution: `<p>Reverse the limits, so that $x$ is the upper one:</p>$$${deriv('x', a)} = -${deriv(a, 'x')} = ${ans.tex}$$`,
    };
  }
  if (kind === 'value') {
    // F'(c) and F(a)
    const c = r.pick([0, 1, 2].filter((k) => k !== a));
    const gv = at(`${c}`);
    const tex = gt(`(${c})`);
    const ga = at(`(${a})`);
    const plainG = gs(`${c}`);
    return {
      ...base,
      prompt: `Let $$F(x) = ${int(a, 'x', g, 't')}.$$ Find each value exactly.`,
      ftc: { g: gs('t'), lo: `${a}`, hi: 'x', ans: gx.s },
      steps: [
        {
          rows: [row(`F(${a}) =`, 'p', 'mid'), row(`F'(${c}) =`, 'q', 'mid')],
          check: (v) =>
            combine([
              { key: 'p', label: `F(${a})`, res: checkNumber(v.p, { v: 0, tex: '0' }, { wrongs: [[ga, `That’s the value of the integrand. $F(${a})$ is the integral from $${a}$ to $${a}.$`]], fallback: `Not quite. $F(${a})$ is the integral from $${a}$ to $${a}{:}$ how wide is that interval?` }) },
              { key: 'q', label: `F'(${c})`, res: checkNumber(v.q, { v: gv, tex }, { wrongs: [[gv - ga, `The lower limit doesn’t matter for the derivative: there’s nothing to subtract.`]], fallback: `Not quite. First find $F'(x),$ with the Fundamental Theorem. Then plug in $x = ${c}.$` }) },
            ]),
          answer: { p: '0', q: plainG }, answerTex: { p: '0', q: tex },
          hints: [`For $F(${a}),$ look at the limits. For $F'(x){:}$ ${STATE}`, `$F'(x) = ${gx.tex}$`],
        },
      ],
      solution: `<p>$F(${a})$ is the integral from $${a}$ to $${a},$ an interval with no width, so $F(${a}) = 0.$</p><p>By the Fundamental Theorem, $F'(x) = ${gx.tex},$ so</p>$$F'(${c}) = ${tex}${Math.abs(gv - Math.round(gv)) < 1e-12 && tex !== `${gv}` ? ` = ${Math.round(gv)}` : ''}$$`,
    };
  }
  // the chain rule
  const [ut, us, dt, ds] = r.pick(INNER);
  const gu = E(gs(us), gt(`(${ut})`));
  const ans = E(`(${gu.s})*(${ds})`, `${gu.tex} \\cdot ${dt}`);
  const forgot = { s: gu.s, why: `You’re missing the derivative of the upper limit. By the chain rule, multiply by $\\frac{d}{dx}(${ut}) = ${dt}.$` };
  const last = fnStep(deriv(a, ut), ans.s, ans.tex, [forgot, { s: gx.s, why: `The upper limit is $${ut},$ not $x{:}$ replace $t$ with $${ut},$ and use the chain rule.` }, { s: `(${gx.s})*(${ds})`, why: `The chain rule factor is right, but replace $t$ with the upper limit, $${ut},$ not with $x.$` }, ...(us === 'x^2' ? [{ s: `(${gu.s})*x`, why: 'Check the derivative of $x^2.$' }] : [])], [`The upper limit is a function of $x,$ so use the chain rule: $\\dfrac{d}{dx}\\displaystyle\\int_a^{u(x)} g(t)\\,dt = g(u(x)) \\cdot u'(x).$`, `Here $u(x) = ${ut},$ and $u'(x) = ${dt}.$`], `Not quite. Replace $t$ with $${ut},$ then multiply by the derivative of $${ut}.$`);
  return {
    ...base,
    prompt: 'Find the derivative.',
    whole: { D: deriv(a, ut), I: int(a, ut, g, 't') },
    ftc: { g: gs('t'), lo: `${a}`, hi: us, ans: ans.s, forgot: forgot.s },
    steps: [last],
    stepwise: [
      {
        title: 'Differentiate the upper limit',
        prompt: `The upper limit is $u = ${ut},$ a function of $x,$ so this needs the chain rule.`,
        rows: [row('\\frac{du}{dx} =')],
        check: (v) => checkFn(v.a, ds, { fallback: `Not quite. Find the derivative of $${ut}.$` }),
        answer: { a: ds }, answerTex: { a: dt }, hints: [`What is the derivative of $${ut}?$`],
        summary: `$$u = ${ut}, \\qquad \\frac{du}{dx} = ${dt}$$`,
      },
      {
        title: 'Plug the upper limit into the integrand',
        prompt: `Replace $t$ with $${ut}$ in $${g}.$`,
        rows: [row(`g(${ut}) =`)],
        check: (v) => checkFn(v.a, gu.s, { wrongs: [{ s: gx.s, why: `Replace $t$ with the upper limit, $${ut},$ not with $x.$` }], fallback: `Not quite. Wherever there’s a $t$ in $${g},$ write $${ut}$ instead, in parentheses.` }),
        answer: { a: gu.s }, answerTex: { a: gu.tex }, hints: [`Wherever there’s a $t$ in $${g},$ write $(${ut})$ instead.`],
        summary: `$$g(${ut}) = ${gu.tex}$$`,
      },
      { title: 'Multiply', prompt: 'By the chain rule, the derivative is the product of the two.', ...last, hints: [`Multiply $${gu.tex}$ by $${dt}.$`], summary: `$$${deriv(a, ut)} = ${ans.tex}$$` },
    ],
    solution: `<p>The upper limit is $u = ${ut},$ a function of $x,$ so use the Fundamental Theorem with the chain rule:</p>$$${deriv(a, ut)} = ${gu.tex} \\cdot \\frac{d}{dx}(${ut}) = ${ans.tex}$$`,
  };
}
