// Algebraic limits as x → a: plug in, and if that gives 0/0, simplify (factor and cancel,
// multiply by a conjugate, combine fractions, or expand) and plug in again.
import { Q, qmul } from './q.js';
import { fromRoots, ptex, pcode, peval, pevalQ, pscale, linTex } from './poly.js';
import { checkValue, readExpr, qv, iv, msg, result, correct, wrong } from './check.js';
import { frac, limTex, row, weighted, paren } from './common.js';
import { M } from './mathenv.js';

const fnOf = (code) => {
  const c = M.compile(code);
  return (x) => {
    try {
      const v = c.evaluate({ x });
      return typeof v === 'number' ? v : NaN;
    } catch (e) {
      return NaN;
    }
  };
};
const around = (a, spread = 1) => [0.13, -0.29, 0.41, -0.57, 0.83, -0.71, 0.07, -0.11].map((d) => a + d * spread);

// A factor with an integer coefficient in front: 2(x - 3)(x + 1), -(x - 2)
const coefTex = (k) => (k === 1 ? '' : k === -1 ? '-' : `${k}`);

// ---------- the families: each gives { kind, a, tex, code, top, bottom, value, simp?, work?, pts } ----------
//   top, bottom   LaTeX for what the top and bottom are at x = a (to explain plugging in)
//   simp          the simplified function { tex, code } (0/0 only), equal to f for x ≠ a
//   work          LaTeX from f to simp

function factorFamily(r) {
  let a = r.int(-5, 5);
  if (a === 0 && r.next() < 0.6) a = r.int(1, 4);
  const pickOther = (avoid) => {
    let v;
    do v = r.int(-6, 6);
    while (avoid.includes(v));
    return v;
  };
  const b = pickOther([a]);
  const shape = weighted(r, [[45, 1], [35, 2], [20, 3]]);
  const k = shape === 1 ? r.pick([1, 1, 1, 2, 3, -1]) : 1;
  let N;
  let D;
  let Nf;
  let Df;
  let simp;
  let value;
  if (shape === 1) {
    N = fromRoots([a, b], k);
    D = fromRoots([a]);
    Nf = `${coefTex(k)}(${linTex(a)})(${linTex(b)})`;
    Df = `${linTex(a)}`;
    const s = pscale([-b, 1], k);
    simp = { tex: ptex(s), code: pcode(s) };
    value = iv(k * (a - b));
  } else {
    const c = pickOther([a, b]);
    D = fromRoots([a, c]);
    Df = `(${linTex(a)})(${linTex(c)})`;
    if (shape === 2) {
      N = fromRoots([a, b]);
      Nf = `(${linTex(a)})(${linTex(b)})`;
      simp = { tex: frac(linTex(b), linTex(c)), code: `(x - (${b}))/(x - (${c}))` };
      value = qv(Q(a - b, a - c));
    } else {
      N = fromRoots([a]);
      Nf = linTex(a);
      simp = { tex: frac(1, linTex(c)), code: `1/(x - (${c}))` };
      value = qv(Q(1, a - c));
    }
  }
  return {
    kind: 'factor',
    a,
    tex: frac(ptex(N), ptex(D)),
    code: `${pcode(N)}/${pcode(D)}`,
    top: '0',
    bottom: '0',
    simp,
    work: `${frac(Nf, Df)}`,
    value,
    pts: around(a),
  };
}

function cubesFamily(r) {
  const t = r.pick([1, 2, 3, -1, -2, -3]);
  const t3 = t ** 3;
  const N = [-t3, 0, 0, 1];
  const D = [-t, 1];
  const quad = [t * t, t, 1];
  const flip = r.next() < 0.3;
  const Nf = `(${linTex(t)})(${ptex(quad)})`;
  return {
    kind: 'cubes',
    a: t,
    tex: flip ? frac(ptex(D), ptex(N)) : frac(ptex(N), ptex(D)),
    code: flip ? `${pcode(D)}/${pcode(N)}` : `${pcode(N)}/${pcode(D)}`,
    top: '0',
    bottom: '0',
    simp: flip ? { tex: frac(1, ptex(quad)), code: `1/${pcode(quad)}` } : { tex: ptex(quad), code: pcode(quad) },
    work: flip ? frac(linTex(t), Nf) : frac(Nf, linTex(t)),
    value: flip ? qv(Q(1, 3 * t * t)) : iv(3 * t * t),
    t,
    pts: around(t),
  };
}

function conjugateFamily(r) {
  const q = r.pick([1, 2, 2, 3, 3, 4]);
  let a;
  do a = r.int(-3, 6);
  while (q * q - a < 0 || (a === 0 && r.next() < 0.5));
  const p = q * q - a;
  const inner = linTex(-p); // x + p
  const root = `\\sqrt{${inner}}`;
  const rootCode = `sqrt(x + (${p}))`;
  const den = linTex(a);
  const v = weighted(r, [[50, 'top'], [25, 'bottom'], [25, 'neg']]);
  const conj = `${root} + ${q}`;
  if (v === 'bottom') {
    return {
      kind: 'conjugate',
      a,
      tex: frac(den, `${root} - ${q}`),
      code: `(x - (${a}))/(${rootCode} - ${q})`,
      top: '0',
      bottom: `\\sqrt{${q * q}} - ${q} = 0`,
      simp: { tex: conj, code: `${rootCode} + ${q}` },
      work: `${frac(`(${den})(${conj})`, `(${root} - ${q})(${conj})`)} = ${frac(`(${den})(${conj})`, `${inner} - ${q * q}`)} = ${frac(`(${den})(${conj})`, den)}`,
      value: iv(2 * q),
      conj,
      pts: around(a, 0.6),
    };
  }
  const neg = v === 'neg';
  const topTex = neg ? `${q} - ${root}` : `${root} - ${q}`;
  const diff = neg ? `${q * q} - (${inner})` : `${inner} - ${q * q}`;
  const after = neg ? `-(${den})` : den;
  return {
    kind: 'conjugate',
    a,
    tex: frac(topTex, den),
    code: neg ? `(${q} - ${rootCode})/(x - (${a}))` : `(${rootCode} - ${q})/(x - (${a}))`,
    top: neg ? `${q} - \\sqrt{${q * q}} = 0` : `\\sqrt{${q * q}} - ${q} = 0`,
    bottom: '0',
    simp: { tex: frac(neg ? -1 : 1, conj), code: `${neg ? -1 : 1}/(${rootCode} + ${q})` },
    work: `${frac(`(${topTex})(${conj})`, `(${den})(${conj})`)} = ${frac(diff, `(${den})(${conj})`)} = ${frac(after, `(${den})(${conj})`)}`,
    value: qv(Q(neg ? -1 : 1, 2 * q)),
    conj,
    pts: around(a, 0.6),
  };
}

function fractionsFamily(r) {
  const m = r.pick([2, 3, 4, 5, 6]);
  const a = r.pick([0, 0, 1, 2, -1, 3, -2]);
  const p = m - a; // x + p is m at x = a
  const xp = linTex(-p);
  const neg = r.next() < 0.35;
  const first = `\\frac{1}{${xp}}`;
  const second = `\\frac{1}{${m}}`;
  const top = neg ? `${second} - ${first}` : `${first} - ${second}`;
  const den = linTex(a);
  const mxp = `${m}(${xp})`;
  // 1/(x+p) − 1/m = (m − (x + p))/(m(x + p)) = −(x − a)/(m(x + p))
  return {
    kind: 'fractions',
    a,
    tex: frac(top, den),
    code: neg ? `(1/${m} - 1/(x + (${p})))/(x - (${a}))` : `(1/(x + (${p})) - 1/${m})/(x - (${a}))`,
    top: `${neg ? `\\frac{1}{${m}} - \\frac{1}{${m}}` : `\\frac{1}{${m}} - \\frac{1}{${m}}`} = 0`,
    bottom: '0',
    simp: { tex: frac(neg ? 1 : -1, mxp), code: `${neg ? 1 : -1}/(${m}*(x + (${p})))` },
    work: `${frac(frac(neg ? `${xp} - ${m}` : `${m} - (${xp})`, mxp), den)} = ${frac(neg ? den : `-(${den})`, `${mxp}(${den})`)}`,
    value: qv(Q(neg ? 1 : -1, m * m)),
    m,
    pts: around(a, 0.5),
  };
}

function expandFamily(r) {
  const t = r.pick([1, 2, 3, 4, 5, -1, -2, -3, -4]);
  const sq = linTex(-t); // x + t
  const t2 = t * t;
  return {
    kind: 'expand',
    a: 0,
    tex: frac(`(${sq})^2 - ${t2}`, 'x'),
    code: `((x + (${t}))^2 - ${t2})/x`,
    top: `${paren(t)}^2 - ${t2} = 0`,
    bottom: '0',
    simp: { tex: linTex(-2 * t), code: `x + (${2 * t})` },
    work: `${frac(`x^2 ${t > 0 ? '+' : '-'} ${Math.abs(2 * t)}x + ${t2} - ${t2}`, 'x')} = ${frac(`x(${linTex(-2 * t)})`, 'x')}`,
    value: iv(2 * t),
    pts: around(0, 0.5),
  };
}

const ROOT_PAIRS = [[4, 9, 5], [3, 16, 5], [2, 5, 3], [1, 3, 2], [6, 13, 7], [-2, 12, 4], [-4, 9, 5], [0, 4, 2], [1, 8, 3], [-3, 7, 4]];

function directFamily(r) {
  const roll = r.next();
  if (roll < 0.55) {
    // looks like one to factor, but the bottom isn't 0 there
    const a = r.int(-4, 4);
    let b;
    let c;
    do {
      b = r.int(-5, 5);
      c = r.int(-5, 5);
    } while (b === a || c === a || b === c);
    const N = fromRoots([b, r.pick([b, -b, c + 1, 2])]);
    const D = r.next() < 0.5 ? fromRoots([c]) : fromRoots([c, r.pick([c + 2, -c, 3])]);
    if (Math.abs(peval(D, a)) < 1e-9) return directFamily(r);
    const value = qv(qmul(pevalQ(N, Q(a)), Q(1, peval(D, a))));
    return {
      kind: 'direct',
      a,
      tex: frac(ptex(N), ptex(D)),
      code: `${pcode(N)}/${pcode(D)}`,
      top: `${peval(N, a)}`,
      bottom: `${peval(D, a)}`,
      plugged: frac(ptex(N).replace(/x/g, `(${a})`), ptex(D).replace(/x/g, `(${a})`)),
      value,
      pts: around(a),
    };
  }
  if (roll < 0.75) {
    const [a, c, v] = r.pick(ROOT_PAIRS);
    return {
      kind: 'direct',
      a,
      tex: `\\sqrt{x^2 + ${c}}`,
      code: `sqrt(x^2 + ${c})`,
      plugged: `\\sqrt{${paren(a)}^2 + ${c}} = \\sqrt{${a * a + c}}`,
      value: iv(v),
      pts: around(a),
    };
  }
  const a = r.pick([-2, -1, 1, 2, 3]);
  const P = [r.int(-5, 5), r.pick([-4, -3, -2, 2, 3, 5]), r.pick([1, 2, 3, -1, -2])];
  return {
    kind: 'direct',
    a,
    tex: ptex(P),
    code: pcode(P),
    plugged: ptex(P).replace(/x/g, `(${a})`),
    value: iv(peval(P, a)),
    pts: around(a),
  };
}

export function rationalLimit(r, { direct = true } = {}) {
  const fam = weighted(r, [
    [direct ? 20 : 0, directFamily],
    [32, factorFamily],
    [10, cubesFamily],
    [20, conjugateFamily],
    [11, fractionsFamily],
    [7, expandFamily],
  ]);
  const L = fam(r);
  L.fn = fnOf(L.code);
  if (L.simp) L.simp.fn = fnOf(L.simp.code);
  return L;
}

// ---------- the problem ----------

const HOW = {
  factor: 'Factor the top and the bottom: they have a factor in common.',
  cubes: 'Factor with $a^3 - b^3 = (a - b)(a^2 + ab + b^2)$ (or $a^3 + b^3 = (a + b)(a^2 - ab + b^2)$).',
  conjugate: 'Multiply the top and the bottom by the conjugate of the expression with the square root.',
  fractions: 'Combine the two fractions on top into one fraction, over a common denominator.',
  expand: 'Expand the square on top.',
};
const TECH_TITLE = {
  factor: 'Factor and cancel',
  cubes: 'Factor and cancel',
  conjugate: 'Multiply by the conjugate',
  fractions: 'Combine the fractions',
  expand: 'Expand and cancel',
};
export const ALGEBRA_STEPS = {
  zero: ['Plug in', 'See what form you get'],
  simp: ['Simplify', 'Cancel the factor that makes it $\\frac{0}{0}$'],
  again: ['Plug in again', 'The limit'],
};

const zzWrongs = (a) => [
  ['dne', `Plugging in $x = ${a}$ gives $\\frac{0}{0},$ but that doesn’t mean the limit doesn’t exist. It means you have more work to do: simplify first.`],
  ['undef', `$f(${a})$ is undefined, but a limit can still exist: it’s about the values <i>near</i> $x = ${a}.$ Simplify first, then plug in.`],
  [0, `$\\frac{0}{0}$ isn’t $0.$ It’s an indeterminate form: simplify first, then plug in.`],
  [1, `$\\frac{0}{0}$ isn’t $1.$ It’s an indeterminate form: simplify first, then plug in.`],
];

// What plugging in gives, in words.
function plugWords(L) {
  if (L.kind === 'direct') return `Plugging in $x = ${L.a}$ gives $${L.plugged},$ a number.`;
  return `Plugging in $x = ${L.a}{:}$ the top is $${L.top}$ and the bottom is $${L.bottom},$ so it’s $\\frac{0}{0}.$`;
}

export function genAlgebra(r) {
  const L = rationalLimit(r);
  const lim = limTex(L.a);
  const F = `${lim} ${L.tex}`;
  const zz = L.kind !== 'direct';
  const extraWrongs = [];
  if (L.kind === 'fractions') extraWrongs.push([-1 / L.m, `Check the denominator after canceling: it’s $${L.m}(${linTex(L.a - L.m)}),$ and both factors are $${L.m}$ at $x = ${L.a}.$`]);
  if (L.kind === 'cubes') extraWrongs.push([3 * L.t, 'Check the factoring: the quadratic factor is $a^2 + ab + b^2$ (for $a^3 - b^3$).']);
  const opts = zz
    ? { wrongs: [...zzWrongs(L.a), ...extraWrongs], fallback: `Not quite. ${HOW[L.kind]} Then plug in.` }
    : {
        wrongs: [
          ['dne', `Plugging in $x = ${L.a}$ works here: the bottom isn’t $0.$`],
          ['undef', `Plugging in $x = ${L.a}$ works here: the bottom isn’t $0.$`],
        ],
        fallback: `Not quite. Plug in $x = ${L.a}.$`,
      };
  const hints = zz
    ? [
        `Plugging in $x = ${L.a}$ gives $\\frac{0}{0},$ which is indeterminate, so simplify first. ${HOW[L.kind]}`,
        `$$${L.tex} = ${L.work} = ${L.simp.tex}$$ for $x \\ne ${L.a}.$ Now plug in $x = ${L.a}.$`,
      ]
    : [
        'Try plugging in first. If that gives a number, that number is the limit.',
        `${plugWords(L)}`,
      ];
  const solution = zz
    ? `<p>${plugWords(L)} Simplify:</p>$$${L.tex} = ${L.work} = ${L.simp.tex} \\quad (x \\ne ${L.a})$$<p>The two agree except at $x = ${L.a},$ so they have the same limit there:</p>$$${F} = ${lim} ${L.simp.tex} = ${L.value.tex}$$`
    : `<p>${L.tex.includes('frac') ? 'The bottom isn’t $0$ at $x = ' + L.a + '$, so' : 'This function is continuous, so'} plug in:</p>$$${F} = ${L.plugged} = ${L.value.tex}$$`;

  // ---------- step by step ----------
  const formChoices = ['$\\frac{0}{0}$', 'A number', 'A nonzero number over $0$'];
  const right = zz ? 0 : 1;
  const plugStep = {
    title: 'Plug in',
    prompt: `What do you get when you plug $x = ${L.a}$ into $${L.tex}?$`,
    choices: {
      options: formChoices,
      correct: right,
      why: () => plugWords(L),
      style: 'text',
    },
    hints: [`Put $${L.a}$ in for $x$ in the top and in the bottom.`],
    summary: zz ? `Plugging in $x = ${L.a}$ gives $\\frac{0}{0}{:}$ more work is needed.` : `Plugging in $x = ${L.a}$ gives a number, so that’s the limit.`,
  };
  const limitStep = (title, lhs, rhsTex) => ({
    title,
    rows: [row(`${lhs} =`)],
    check: (v) => checkValue(v.a, L.value, opts),
    answer: { a: L.value.plain },
    hints: zz ? [`Plug $x = ${L.a}$ into $${L.simp.tex}.$`] : [plugWords(L)],
    summary: `$$${lhs} = ${rhsTex}${rhsTex === L.value.tex ? '' : ` = ${L.value.tex}`}$$`,
  });
  let stepwise;
  if (zz) {
    const simpStep = {
      title: TECH_TITLE[L.kind],
      prompt: `${HOW[L.kind]} Then cancel, and type what’s left.`,
      rows: [row(`${L.tex} =`)],
      check: (v) => {
        const e = readExpr(v.a, L.fn, L.pts);
        if (e.empty) return result('empty', msg('info', 'Enter the simplified expression.'));
        if (e.error) return result('error', msg('warn', e.error));
        if (!e.ok) return wrong(`That isn’t equal to $${L.tex}.$ ${HOW[L.kind]}`);
        const at = e.at(L.a);
        if (!Number.isFinite(at)) return result('error', msg('warn', `That’s equal to it, but it still gives $\\frac{0}{0}$ (or divides by $0$) at $x = ${L.a}.$ Cancel the factor that is $0$ there.`));
        return correct();
      },
      answer: { a: L.simp.code.replace(/\*/g, '') },
      hints: [HOW[L.kind], `$$${L.tex} = ${L.work}$$ Cancel the common factor.`],
      summary: `$$${L.tex} = ${L.work} = ${L.simp.tex} \\quad (x \\ne ${L.a})$$`,
    };
    stepwise = [plugStep, simpStep, limitStep('Plug in again', `${lim} ${L.simp.tex}`, L.value.tex)];
  } else {
    stepwise = [plugStep, limitStep('The limit', F, `${L.plugged}`)];
  }

  return {
    prompt: `Find the limit, if it exists.$$${F}$$`,
    ref: 'algebra',
    steps: [
      {
        rows: [row(`${F} =`)],
        check: (v) => checkValue(v.a, L.value, opts),
        answer: { a: L.value.plain },
        hints,
      },
    ],
    stepwise,
    method: stepwise.map((s) => [s.title, '']),
    solution,
    numeric: { code: L.code, at: L.a, side: '', value: L.value },
  };
}

