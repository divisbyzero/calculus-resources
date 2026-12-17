// Piecewise functions (one-sided limits, and a constant that makes f continuous), and
// continuity (from a graph, removable discontinuities, where a function is discontinuous,
// and the intermediate value theorem).
import { Q } from './q.js';
import { ptex, pcode, peval, fromRoots, linTex, trim } from './poly.js';
import { checkValue, checkList, combine, qv, iv, DNE } from './check.js';
import { frac, limTex, row, weighted, valueStep, shuffler } from './common.js';
import { genGraphContinuity } from './gen-graph.js';
import { rationalLimit, limChain, cancelWhy } from './gen-algebra.js';

const cases = (lines) => `\\begin{cases} ${lines.map(([e, cond]) => `${e} & \\text{if } ${cond}`).join(' \\\\ ')} \\end{cases}`;

// A random polynomial piece of degree 1 or 2 with small coefficients.
function piece(r) {
  if (r.next() < 0.5) return trim([r.int(-5, 5), r.pick([1, 2, 3, -1, -2])]);
  return trim([r.int(-5, 5), r.pick([0, 0, 1, -2, 2]), r.pick([1, -1, 2])]);
}

// ---------- piecewise ----------

function piecewiseLimits(r) {
  const c = r.pick([-2, -1, 1, 2, 3, 0]);
  const Lp = piece(r);
  let Rp = piece(r);
  const joined = r.next() < 0.45;
  if (joined) Rp[0] += peval(Lp, c) - peval(Rp, c);
  else if (peval(Rp, c) === peval(Lp, c)) Rp[0] += r.pick([2, -3, 1]);
  Rp = trim(Rp);
  const Lc = peval(Lp, c);
  const Rc = peval(Rp, c);
  // where f(c) comes from
  const which = weighted(r, [[35, 'left'], [35, 'right'], [30, 'point']]);
  let v;
  if (which === 'point') {
    v = r.int(-5, 5);
    if (joined && r.next() < 0.3) v = Lc;
  }
  const fc = which === 'left' ? Lc : which === 'right' ? Rc : v;
  const lines =
    which === 'point'
      ? [[ptex(Lp), `x \\lt ${c}`], [`${v}`, `x = ${c}`], [ptex(Rp), `x > ${c}`]]
      : [[ptex(Lp), which === 'left' ? `x \\le ${c}` : `x \\lt ${c}`], [ptex(Rp), which === 'right' ? `x \\ge ${c}` : `x > ${c}`]];
  const T = { l: iv(Lc), r: iv(Rc), t: Lc === Rc ? iv(Lc) : DNE, v: iv(fc) };
  const L = { l: `${limTex(c, '-')} f(x)`, r: `${limTex(c, '+')} f(x)`, t: `${limTex(c)} f(x)`, v: `f(${c})` };
  const whereFc = which === 'point' ? `the line “if $x = ${c}$”` : which === 'left' ? `the first piece, since it’s for $x \\le ${c}$` : `the second piece, since it’s for $x \\ge ${c}$`;
  const OPTS = {
    l: { wrongs: [[Rc, `That’s the limit from the right. For $x < ${c},$ $f(x) = ${ptex(Lp)}.$`], ...(which === 'point' && v !== Lc ? [[v, `That’s $f(${c}).$ The limit is about $x$ near $${c},$ not at it: for $x < ${c},$ $f(x) = ${ptex(Lp)}.$`]] : [])], fallback: `Not quite. For $x < ${c},$ $f(x) = ${ptex(Lp)}.$ What does that approach as $x \\to ${c}^-?$` },
    r: { wrongs: [[Lc, `That’s the limit from the left. For $x > ${c},$ $f(x) = ${ptex(Rp)}.$`], ...(which === 'point' && v !== Rc ? [[v, `That’s $f(${c}).$ The limit is about $x$ near $${c},$ not at it: for $x > ${c},$ $f(x) = ${ptex(Rp)}.$`]] : [])], fallback: `Not quite. For $x > ${c},$ $f(x) = ${ptex(Rp)}.$ What does that approach as $x \\to ${c}^+?$` },
    t:
      Lc === Rc
        ? { wrongs: [['dne', 'The limits from the two sides are equal, so the limit exists, whatever $f(' + c + ')$ is.'], ...(v !== undefined && v !== Lc ? [[v, `That’s $f(${c}).$ The limit is about $x$ near $${c},$ not at it.`]] : [])], fallback: 'Not quite. Find the limits from the two sides first.' }
        : { dneWhy: 'The limits from the left and from the right aren’t the same, so the two-sided limit does not exist.', fallback: 'Not quite.' },
    v: { wrongs: [Lc, Rc].filter((y) => y !== fc).map((y) => [y, `Use the line of the definition that includes $x = ${c}{:}$ ${whereFc}.`]), defWhy: `$f(${c})$ is defined: use ${whereFc}.`, fallback: `Not quite. $f(${c})$ comes from ${whereFc}.` },
  };
  const keys = ['l', 'r', 't', 'v'];
  return {
    prompt: `Let $$f(x) = ${cases(lines)}$$ Find each limit and the value of $f.$`,
    ref: 'piecewise',
    steps: [
      {
        rows: keys.map((k) => row(`${L[k]} =`, k, undefined, k === 'v' ? 'value' : undefined)),
        check: (vals) => combine(keys.map((k) => ({ key: k, label: L[k], res: checkValue(vals[k], T[k], OPTS[k]) }))),
        answer: Object.fromEntries(keys.map((k) => [k, T[k].plain])),
        hints: [
          `For $x < ${c},$ $f(x) = ${ptex(Lp)},$ so the limit from the left is the limit of $${ptex(Lp)}{:}$ plug in $x = ${c}.$ Likewise from the right with $${ptex(Rp)}.$`,
          `The two-sided limit exists only if the two one-sided limits agree. $f(${c})$ comes from ${whereFc}.`,
        ],
      },
    ],
    solution:
      `$$${L.l} = ${limTex(c, '-')} (${ptex(Lp)}) = ${Lc} \\qquad ${L.r} = ${limTex(c, '+')} (${ptex(Rp)}) = ${Rc}$$` +
      `<p>${Lc === Rc ? `They agree, so $${L.t} = ${Lc}.$` : `They aren’t the same, so $${L.t}$ does not exist.`} $f(${c}) = ${fc},$ from ${whereFc}.${Lc === Rc && fc === Lc ? ` (So $f$ is continuous at $x = ${c}.$)` : ''}</p>`,
    numeric: { code: `(x < ${c}) ? ${pcode(Lp)} : ${pcode(Rp)}`, at: c, side: '-', value: iv(Lc) },
  };
}

// A + Bk, written out: 3 + 2k, 4 - k, -k, 5
function linK(A, B) {
  const kt = B === 0 ? '' : `${Math.abs(B) === 1 ? '' : Math.abs(B)}k`;
  if (!kt) return `${A}`;
  if (A === 0) return `${B < 0 ? '-' : ''}${kt}`;
  return `${A} ${B < 0 ? '-' : '+'} ${kt}`;
}

// left = α + kβ and right = γ + kδ (polynomials), continuous at c
const K_LEFT = [
  [(m) => `kx ${m < 0 ? '-' : '+'} ${Math.abs(m)}`, (m) => [m], [0, 1]],
  [(m) => `kx^2 ${m < 0 ? '-' : '+'} ${Math.abs(m)}`, (m) => [m], [0, 0, 1]],
  [() => 'x^2 + k', () => [0, 0, 1], [1]],
  [(m) => `${m === 1 ? '' : m === -1 ? '-' : m}x + k`, (m) => [0, m], [1]],
];
const K_RIGHT = [
  [(P) => ptex(P), (P) => P, [0]],
  [() => 'k - x', () => [0, -1], [1]],
  [(m) => `${m === 1 ? '' : m}x - k`, (m) => [0, m], [-1]],
  [() => 'kx', () => [0], [0, 1]],
];

function findK(r) {
  for (let tries = 0; tries < 50; tries++) {
    const c = r.pick([1, 2, 3, -1, -2]);
    const m = r.pick([1, 2, 3, 4, -1, -3]);
    const [lt, la, lb] = r.pick(K_LEFT);
    const [rt, ra, rb] = r.pick(K_RIGHT);
    const P = piece(r);
    const alpha = la(m);
    const gamma = rt === K_RIGHT[0][0] ? ra(P) : ra(r.pick([2, 3, 1]));
    const beta = lb;
    const delta = rb;
    const den = peval(beta, c) - peval(delta, c);
    if (den === 0) continue;
    const k = Q(peval(gamma, c) - peval(alpha, c), den);
    if (Math.abs(k.p) > 40 || k.q > 6) continue;
    const ltex = lt(m);
    const rtex = rt === K_RIGHT[0][0] ? rt(P) : rt(gamma[1] ?? 1);
    const leftAt = `${ltex.replace(/x/g, `(${c})`)}`;
    const rightAt = `${rtex.replace(/x/g, `(${c})`)}`;
    const closedLeft = r.next() < 0.5;
    const kfn = (K) => (x) => (x < c || (closedLeft && x === c) ? peval(alpha, x) + K * peval(beta, x) : peval(gamma, x) + K * peval(delta, x));
    return {
      c, k, ltex, rtex, leftAt, rightAt, closedLeft,
      eq: `${linK(peval(alpha, c), peval(beta, c))} = ${linK(peval(gamma, c), peval(delta, c))}`,
      kfn,
      code: (K) => `(x < ${c}) ? (${pcode(alpha)} + ${K}*${pcode(beta)}) : (${pcode(gamma)} + ${K}*${pcode(delta)})`,
    };
  }
  return null;
}

function findKProblem(r) {
  const K = findK(r) || findK(r);
  const { c, k } = K;
  const kv = qv(k);
  const lines = [[K.ltex, K.closedLeft ? `x \\le ${c}` : `x \\lt ${c}`], [K.rtex, K.closedLeft ? `x > ${c}` : `x \\ge ${c}`]];
  return {
    prompt: `Find the value of $k$ that makes $f$ continuous everywhere. $$f(x) = ${cases(lines)}$$`,
    ref: 'piecewise',
    steps: [
      valueStep('k', kv, { fallback: `Not quite. Set the two pieces equal at $x = ${c}$ and solve for $k.$`, wrongs: [[-kv.v, 'Check the sign when you solve for $k.$']] }, [
        `Each piece is a polynomial, so $f$ is continuous everywhere except perhaps at $x = ${c}.$ It’s continuous there when the limits from the two sides are equal (and equal $f(${c})$): the two pieces have to meet at $x = ${c}.$`,
        `Plug $x = ${c}$ into each piece and set them equal: $${K.eq}.$ Solve for $k.$`,
      ]),
    ],
    solution: `<p>Both pieces are polynomials, so the only place $f$ might be discontinuous is $x = ${c}.$ There, the limit from the left is $${K.leftAt}$ and the limit from the right is $${K.rightAt},$ and one of them is $f(${c}).$ They have to be equal:</p>$$${K.eq}$$<p>so $k = ${kv.tex}.$</p>`,
    findK: K,
  };
}

const ABS = [
  // [tex, code, left, right]
  (a) => [frac(`\\left|${linTex(a)}\\right|`, linTex(a)), `abs(x - (${a}))/(x - (${a}))`, -1, 1],
  (a) => [frac(linTex(a), `\\left|${linTex(a)}\\right|`), `(x - (${a}))/abs(x - (${a}))`, -1, 1],
  (a) => [frac(`\\left|${ptex([-2 * a, 2])}\\right|`, linTex(a)), `abs(2*x - ${2 * a})/(x - (${a}))`, -2, 2],
  (a) => [frac(`x^2 - ${a * a}`, `\\left|${linTex(a)}\\right|`), `(x^2 - ${a * a})/abs(x - (${a}))`, -2 * a, 2 * a],
];

function absProblem(r) {
  const a = r.pick([1, 2, 3, -1, -2, 4]);
  const [tex, code, Lv, Rv] = r.pick(ABS)(a);
  const L = { l: `${limTex(a, '-')} ${tex}`, r: `${limTex(a, '+')} ${tex}`, t: `${limTex(a)} ${tex}` };
  const T = { l: iv(Lv), r: iv(Rv), t: DNE };
  const OPTS = {
    l: { wrongs: [[Rv, `For $x < ${a},$ $${linTex(a)}$ is negative, so $\\left|${linTex(a)}\\right| = -(${linTex(a)}).$`]], fallback: `Not quite. For $x < ${a},$ $\\left|${linTex(a)}\\right| = -(${linTex(a)}).$` },
    r: { wrongs: [[Lv, `For $x > ${a},$ $${linTex(a)}$ is positive, so $\\left|${linTex(a)}\\right| = ${linTex(a)}.$`]], fallback: `Not quite. For $x > ${a},$ $\\left|${linTex(a)}\\right| = ${linTex(a)}.$` },
    t: { dneWhy: 'The limits from the left and from the right aren’t the same, so the two-sided limit does not exist.' },
  };
  const keys = ['l', 'r', 't'];
  return {
    prompt: `Find each limit.`,
    ref: 'piecewise',
    steps: [
      {
        rows: keys.map((k) => row(`${L[k]} =`, k, undefined, k === 'v' ? 'value' : undefined)),
        check: (vals) => combine(keys.map((k) => ({ key: k, label: L[k].replace(tex, '').trim() || L[k], res: checkValue(vals[k], T[k], OPTS[k]) }))),
        answer: Object.fromEntries(keys.map((k) => [k, T[k].plain])),
        hints: [
          `Write the absolute value without bars, one side at a time: $\\left|${linTex(a)}\\right| = ${linTex(a)}$ when $x > ${a},$ and $-(${linTex(a)})$ when $x < ${a}.$`,
          'Then simplify on each side, and take the limit.',
        ],
      },
    ],
    solution: `<p>For $x > ${a},$ $\\left|${linTex(a)}\\right| = ${linTex(a)},$ and for $x < ${a},$ $\\left|${linTex(a)}\\right| = -(${linTex(a)}).$ Simplifying on each side, the limit from the left is $${Lv}$ and the limit from the right is $${Rv}.$ They aren’t the same, so the two-sided limit does not exist.</p>`,
    numeric: { code, at: a, side: '-', value: iv(Lv) },
  };
}

// ---------- continuity ----------

function removable(r) {
  const L = rationalLimit(r, { direct: false });
  return {
    prompt: `The function $$f(x) = ${L.tex}$$ is undefined at $x = ${L.a}.$ What value should $f(${L.a})$ have for $f$ to be continuous at $x = ${L.a}?$`,
    ref: 'continuity',
    steps: [
      valueStep(`f(${L.a})`, L.value, { wrongs: [[0, `Plugging in gives $\\frac{0}{0},$ not $0.$ $f$ is continuous at $${L.a}$ when $f(${L.a})$ equals the limit there: find $${limTex(L.a)} f(x).$`], ['undef', 'Find the number that fills the hole.'], ['dne', 'The limit exists here: simplify, then plug in.']], fallback: `Not quite. $f$ is continuous at $x = ${L.a}$ when $f(${L.a}) = ${limTex(L.a)} f(x).$ Find that limit.` }, [
        `$f$ is continuous at $x = ${L.a}$ when $f(${L.a}) = ${limTex(L.a)} f(x).$ So find the limit.`,
        `$$${limChain(limTex(L.a), 'f(x)', [L.tex, ...L.work, L.simp.tex])}$$ ${cancelWhy(L)} Now plug in $x = ${L.a}.$`,
      ]),
    ],
    solution: `<p>Find the limit, keeping the limit sign on every line until you plug in:</p>$$${limChain(limTex(L.a), 'f(x)', [L.tex, ...L.work, L.simp.tex], L.ends)}$$<p>${cancelWhy(L)} So $${limTex(L.a)} f(x) = ${L.value.tex}.$ Defining $f(${L.a}) = ${L.value.tex}$ fills the hole and makes $f$ continuous there.</p>`,
    numeric: { code: L.code, at: L.a, side: '', value: L.value },
  };
}

function whereDiscontinuous(r) {
  const roots = [];
  while (roots.length < 2) {
    const v = r.int(-5, 5);
    if (!roots.includes(v)) roots.push(v);
  }
  const hole = r.next() < 0.45 ? roots[0] : null;
  let z;
  do z = r.int(-5, 5);
  while (roots.includes(z));
  const N = hole !== null ? fromRoots([hole, z]) : fromRoots([z], r.pick([1, 2, 3, -1]));
  const D = fromRoots(roots);
  const target = [...roots].sort((a, b) => a - b);
  const fact = `${frac(hole !== null ? `(${linTex(hole)})(${linTex(z)})` : ptex(N), roots.map((t) => `(${linTex(t)})`).join(''))}`;
  return {
    prompt: `At which values of $x$ is $$f(x) = ${frac(ptex(N), ptex(D))}$$ discontinuous? Type them separated by commas, or <code>none</code>.`,
    ref: 'continuity',
    steps: [
      {
        rows: [row('x =')],
        check: (v) =>
          checkList(v.a, target, {
            extraWhy: (x) => (x === z ? `At $x = ${z}$ the numerator is $0,$ so $f(${z}) = 0.$ That’s fine: $f$ is continuous there.` : null),
            missingWhy: hole !== null ? 'There’s at least one more. $f$ is undefined wherever the denominator is $0$, even where a factor cancels (that’s a removable discontinuity, a hole).' : 'There’s at least one more: where else is the denominator $0?$',
            noneWhy: 'A rational function is continuous wherever it’s defined. Where isn’t it defined?',
          }),
        answer: { a: target.join(', ') },
        hints: ['A rational function is continuous everywhere it’s defined. Where is the denominator $0?$', `$$f(x) = ${fact}$$`],
      },
    ],
    solution: `<p>A rational function is continuous everywhere it’s defined, so $f$ is discontinuous only where the denominator is $0{:}$</p>$$f(x) = ${fact}$$<p>So $f$ is discontinuous at $${target.map((t) => `x = ${t}`).join('$ and $')}.$${hole !== null ? ` (At $x = ${hole}$ the factor cancels, so that’s a removable discontinuity, a hole; but $f(${hole})$ is still undefined.)` : ''}</p>`,
  };
}

function ivt(r) {
  const shuffle = shuffler(r);
  for (let tries = 0; tries < 100; tries++) {
    const P = trim([r.int(-6, 6), r.int(-6, 6), r.pick([0, 0, 1, -1, 2, -2]), 1]);
    const ns = [-3, -2, -1, 0, 1, 2];
    const vals = (n) => [peval(P, n), peval(P, n + 1)];
    const yes = ns.filter((n) => {
      const [a, b] = vals(n);
      return a * b < 0;
    });
    const no = ns.filter((n) => {
      const [a, b] = vals(n);
      return a * b > 0;
    });
    if (!yes.length || no.length < 3) continue;
    const right = r.pick(yes);
    const opts = shuffle([right, ...shuffle(no).slice(0, 3)]);
    const [A, B] = vals(right);
    const fTex = ptex(P);
    return {
      prompt: `Let $f(x) = ${fTex}.$ By the intermediate value theorem, which interval must contain a solution of $f(x) = 0?$`,
      ref: 'continuity',
      steps: [
        {
          choices: {
            options: opts.map((n) => `$[${n}, ${n + 1}]$`),
            correct: opts.indexOf(right),
            why: (i) => {
              const n = opts[i];
              const [a, b] = vals(n);
              return `$f(${n}) = ${a}$ and $f(${n + 1}) = ${b}$ have the same sign, so the intermediate value theorem doesn’t guarantee a solution in $[${n}, ${n + 1}].$`;
            },
            style: 'text',
          },
          hints: [
            'If $f$ is continuous on $[a, b]$ and $f(a)$ and $f(b)$ have opposite signs, then $f(c) = 0$ for some $c$ between $a$ and $b.$',
            'Evaluate $f$ at the ends of each interval, and look for a change of sign.',
          ],
        },
      ],
      solution: `<p>$f$ is a polynomial, so it’s continuous on $[${right}, ${right + 1}].$ And $f(${right}) = ${A}$ and $f(${right + 1}) = ${B}$ have opposite signs, so $0$ is between them. By the intermediate value theorem, $f(c) = 0$ for some $c$ in $(${right}, ${right + 1}).$</p>`,
      ivt: { P, right, opts },
    };
  }
  return null;
}

// All of continuity: piecewise functions (one-sided limits, making the pieces meet, |x - a|/(x - a)),
// continuity from a graph, removable discontinuities, where a function is discontinuous, and the IVT.
export function genContinuity(r) {
  const kind = weighted(r, [[18, 'pieces'], [13, 'findK'], [9, 'abs'], [24, 'graph'], [12, 'removable'], [12, 'where'], [12, 'ivt']]);
  if (kind === 'pieces') return piecewiseLimits(r);
  if (kind === 'findK') return findKProblem(r);
  if (kind === 'abs') return absProblem(r);
  if (kind === 'graph') return genGraphContinuity(r);
  if (kind === 'removable') return removable(r);
  if (kind === 'where') return whereDiscontinuous(r);
  return ivt(r) || whereDiscontinuous(r);
}

