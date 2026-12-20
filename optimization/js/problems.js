// The problems. generate(topic, flags, seed) returns
//   { topic, ref, prompt, figure(stage), steps, solution, method?, stepwise? }
// where figure(stage) is the picture once stage steps are done (Infinity: solved), ref
// names the reference for the side panel, method lists the steps for the side panel,
// and stepwise (for a problem asked directly) is the same problem in steps, for the
// student who asks for it.
//
// A step is { title?, prompt?, rows?, check(values), answer, hints, summary?, choices? }:
//   rows      [[{ tex } | { key, kind: 'expr' | 'num' | 'points' | 'select', vars?, options?, size? }]]
//   check     values ({ key: typed text }) → { status, messages, fields? }
//   answer    { key: what to type }, for Show answer
//   choices   { options, correct, why(i), style } for a multiple-choice step
//
// Everything is exact: critical points and values are fractions, so a student types
// them exactly (3/2, not 1.5).
import { makeRng } from './rng.js';
import { rewrite, trade } from './names.js';
import { Q, ZERO, qval, qtex, qplain, qcmp, qeq, qzero, qadd, qmul, qsub } from './q.js';
import { poly, pd, pat, pnum, ptex, pplain, pOnly, padd, psub, pmul, pzero, restrict, uderiv, uat, unum, utex, uplain, rationalRoots, solve2, coef } from './poly.js';
import { checkNumber, checkNumbers, checkExpr, checkPoints, readPoints, msg, result, numTex, ptTex } from './check.js';
import { regionFigure } from './figures.js';

export const TOPICS = ['local-steps', 'local', 'classify', 'abs-steps', 'abs'];

export function generate(topic, flags = {}, seed = 1) {
  const r = makeRng((seed * 2654435761 + topic.length * 97) >>> 0);
  const p = GEN[topic](r);
  return named({ topic, figure: () => '', ...p }, seed);
}

// The function is called f, g or h, or (finding local extrema) z, as in z = x^2 + y^2, and the partial
// derivatives are written f_x or with ∂: names and notation come from the seed. The function on a
// piece of the boundary, g, trades letters with f.
function named(p, seed) {
  const r = makeRng((seed * 48271 + 11) >>> 0);
  const name = r.pick(p.topic.startsWith('local') ? ['f', 'g', 'h', 'z'] : ['f', 'g', 'h']);
  const curly = r.next() < 0.4;
  if (name === 'f' && !curly) return p;
  const swap = trade({ f: ['f', 'g', 'h'], g: ['g', 'h', 'f'], h: ['h', 'g', 'f'], z: ['f', 'g', 'h'] }[name]);
  const d = (vars) => {
    if (vars.length === 1) return `\\frac{\\partial f}{\\partial ${vars}}`;
    // (f_{xy} is differentiated by x first, then y: the other order in this notation)
    return `\\frac{\\partial^2 f}{${vars[0] === vars[1] ? `\\partial ${vars[0]}^2` : `\\partial ${vars[1]}\\,\\partial ${vars[0]}`}}`;
  };
  return rewrite(p, (tex) => {
    let t = tex;
    if (curly || name === 'z') t = t.replace(/(f_(?:[xy]|\{[xy]{2}\}))\(x, y\)/g, '$1');
    if (curly) t = t.replace(/\(f_\{xy\}\)\^2/g, `\\left(${d('xy')}\\right)^2`).replace(/f_(?:([xy])|\{([xy]{2})\})/g, (_, a, b) => d(a || b));
    if (name === 'z') return t.replace(/(?<![A-Za-z\\])f\(x, y\)/g, 'z').replace(/(?<![A-Za-z\\])f(?![A-Za-z])/g, 'z');
    return swap(t);
  });
}

// ---------- helpers ----------

const D$ = (t) => `$$${t}$$`;
const P = (x, y) => [Q(x), Q(y)];
const ptQ = ([x, y]) => `(${qtex(x)}, ${qtex(y)})`;
const ptPlain = ([x, y]) => `(${qplain(x)}, ${qplain(y)})`;
const listPlain = (pts) => (pts.length ? pts.map(ptPlain).join(', ') : 'none');
// the points in math, or the word "none" (end: punctuation, kept inside the math)
const listTex = (pts, end = '') => (pts.length ? `$${pts.map(ptQ).join(',\\ ')}${end}$` : `none${end}`);
const listWords = (pts) => (pts.length ? pts.map((p) => `$${ptQ(p)}$`).join(pts.length === 2 ? ' and ' : ', ') : 'none');
const num = ([x, y]) => ({ x: qval(x), y: qval(y) });
const sortPts = (pts) => [...pts].sort(([a, b], [c, d]) => qcmp(a, c) || qcmp(b, d));
const samePt = ([a, b], [c, d]) => qeq(a, c) && qeq(b, d);
const sign = (q) => Math.sign(q.p);
const fn = (a) => (x, y) => pnum(a, x, y);

const PART = { x: 'f_x', y: 'f_y', xx: 'f_{xx}', yy: 'f_{yy}', xy: 'f_{xy}' };

// The kinds of critical point, and what the second derivatives test says.
const KIND_NAME = { min: 'local minimum', max: 'local maximum', saddle: 'saddle point', none: 'the test is inconclusive' };
const SELECT = [
  ['min', 'local minimum'],
  ['max', 'local maximum'],
  ['saddle', 'saddle point'],
  ['none', 'test is inconclusive'],
];
function testAt(f, p) {
  const fxx = pat(pd(pd(f, 'x'), 'x'), p);
  const fyy = pat(pd(pd(f, 'y'), 'y'), p);
  const fxy = pat(pd(pd(f, 'x'), 'y'), p);
  const D = qsub(qmul(fxx, fyy), qmul(fxy, fxy));
  const kind = qzero(D) ? 'none' : sign(D) < 0 ? 'saddle' : sign(fxx) > 0 ? 'min' : 'max';
  return { fxx, fyy, fxy, D, kind };
}
// Why a chosen kind is wrong, without saying which is right.
function kindWhy(t, chosen) {
  if (qzero(t.D)) return 'When $D = 0,$ the second derivatives test doesn’t say what kind of point it is.';
  if (chosen === 'none') return 'The test is inconclusive only when $D = 0.$';
  if (sign(t.D) < 0) return 'When $D < 0,$ the point is neither a local maximum nor a local minimum.';
  if (chosen === 'saddle') return 'When $D > 0,$ the point is a local maximum or a local minimum: the sign of $f_{xx}$ says which.';
  return 'Check the sign of $f_{xx}{:}$ positive means the graph is concave up there, like a bowl; negative means concave down.';
}

const exprRow = (lead, key, vars = ['x', 'y']) => [{ tex: lead }, { key, kind: 'expr', vars }];
const numRow = (lead, key) => [{ tex: lead }, { key, kind: 'num', size: 'short' }];
// a row's lead: LaTeX (a string), or cells such as { text } for plain words
const leadCells = (lead) => (typeof lead === 'string' ? [{ tex: lead }] : [lead].flat());
const words = (text) => ({ text });
const ptsRow = (lead, key) => [...leadCells(lead), { key, kind: 'points' }];

// Several boxes checked together: each gets its own status, and the messages are labeled.
function combine(parts) {
  const fields = {};
  const messages = [];
  for (const { key, label, res } of parts) {
    fields[key] = res.status;
    // (key and bare: for checking one line of boxes at a time, where the label isn't needed)
    if (res.status !== 'correct') for (const m of res.messages) messages.push({ ...m, key, bare: m.html, html: label ? `<b>${label}:</b> ${m.html}` : m.html });
  }
  const st = parts.map((p) => p.res.status);
  if (st.every((s) => s === 'correct')) return { status: 'correct', messages: [], fields };
  if (st.every((s) => s === 'empty')) return { status: 'empty', messages: [msg('info', 'Fill in the boxes.')], fields };
  const status = st.includes('wrong') ? 'wrong' : st.includes('error') ? 'error' : 'empty';
  // one "fill in the rest" note is enough
  const out = messages.filter((m, i) => !(m.kind === 'info' && messages.findIndex((n) => n.kind === 'info') !== i));
  return { status, messages: out, fields };
}

// A partial derivative, with the usual slips.
function checkPartial(str, f, v) {
  const right = pd(f, v);
  const other = pd(f, v === 'x' ? 'y' : 'x');
  const w = v === 'x' ? 'y' : 'x';
  const slipOnly = padd(right, pd(pOnly(f, w), w)); // differentiated the terms in the other variable alone too
  return checkExpr(str, fn(right), {
    wrongs: [
      [fn(other), `That’s $f_${w}.$ For $f_${v},$ differentiate with respect to $${v},$ holding $${w}$ fixed.`],
      [fn(slipOnly), `Hold $${w}$ fixed: a term with only $${w}$ in it is a constant, so its derivative with respect to $${v}$ is $0.$`],
      [fn(f), 'That’s $f$ itself. Differentiate it.'],
    ],
    fallback: `Not quite. Differentiate with respect to $${v},$ treating $${w}$ as a constant.`,
  });
}
function checkSecond(str, f, vv) {
  const [a, b] = vv.split('');
  const first = pd(f, a);
  const right = pd(first, b);
  const wrongs = [];
  if (vv !== 'xy') wrongs.push([fn(pd(first, a === 'x' ? 'y' : 'x')), `That’s $f_{xy}.$ For $${PART[vv]},$ differentiate $f_${a}$ with respect to $${a}$ again.`]);
  else wrongs.push([fn(pd(first, 'x')), 'That’s $f_{xx}.$ For $f_{xy},$ differentiate $f_x$ with respect to $y.$'], [fn(pd(pd(f, 'y'), 'y')), 'That’s $f_{yy}.$ For $f_{xy},$ differentiate $f_x$ with respect to $y.$']);
  wrongs.push([fn(first), `That’s $f_${a}.$ Differentiate it once more, with respect to $${b}.$`]);
  return checkExpr(str, fn(right), { wrongs, fallback: `Not quite. Differentiate $f_${a} = ${ptex(first)}$ with respect to $${b}.$` });
}

// ======================================================================
// Critical points and the second derivatives test
// ======================================================================

// Families of functions whose critical points are known. Each gives f, its critical
// points, and a hint for solving f_x = 0, f_y = 0.
const SEP_HINT = 'Here $f_x = 0$ has only $x$ in it and $f_y = 0$ has only $y{:}$ solve each one, then pair every solution for $x$ with every solution for $y.$';
const FAMILIES = [
  {
    name: 'quadratic',
    weight: 2,
    make(r) {
      for (;;) {
        const a = r.pick([1, 2, 3, -1, -2, -3]);
        const c = r.pick([1, 2, 3, -1, -2, -3]);
        const b = r.int(-4, 4);
        if (4 * a * c - b * b === 0) continue;
        const p = r.int(-3, 3);
        const q = r.int(-3, 3);
        const d = -(2 * a * p + b * q);
        const e = -(b * p + 2 * c * q);
        const f = poly([[a, 2, 0], [b, 1, 1], [c, 0, 2], [d, 1, 0], [e, 0, 1], [r.int(-5, 5), 0, 0]]);
        return { f, pts: [P(p, q)], how: `Both $f_x$ and $f_y$ are linear, so $f_x = 0,$ $f_y = 0$ is a system of two linear equations. Solve it, for example by elimination.` };
      }
    },
  },
  {
    name: 'separate',
    weight: 1.5,
    make(r) {
      const k = r.int(1, 3);
      const q = r.int(-2, 2);
      const c = r.pick([1, 2, 3, -1, -2, -3]);
      const s = r.sign();
      let f = poly([[s, 3, 0], [-3 * k * k * s, 1, 0], [c, 0, 2], [-2 * c * q, 0, 1]]);
      let pts = [P(k, q), P(-k, q)];
      if (r.next() < 0.5) {
        f = swap(f);
        pts = pts.map(([x, y]) => [y, x]);
      }
      return { f, pts, how: SEP_HINT };
    },
  },
  {
    name: 'four',
    weight: 1.5,
    make(r) {
      const a = r.int(1, 2);
      const b = r.int(1, 2);
      const s = r.sign();
      const f = poly([[1, 3, 0], [-3 * a * a, 1, 0], [s, 0, 3], [-3 * b * b * s, 0, 1]]);
      return { f, pts: [P(a, b), P(a, -b), P(-a, b), P(-a, -b)], how: SEP_HINT };
    },
  },
  {
    name: 'cubic-xy',
    weight: 1.5,
    make(r) {
      const k = r.pick([1, 2, 3, -1, -2]);
      const s = r.sign();
      const f = poly([[s, 3, 0], [s, 0, 3], [-3 * k * s, 1, 1]]);
      return {
        f,
        pts: [P(0, 0), P(k, k)],
        how: `From $f_x = 0,$ $y = ${k === 1 ? 'x^2' : k === -1 ? '-x^2' : `\\frac{x^2}{${k}}`}.$ Substitute that into $f_y = 0$ and solve for $x$ (factor out $x$), then find $y$ for each $x.$`,
      };
    },
  },
  {
    name: 'product',
    weight: 1.2,
    make(r) {
      const a = r.pick([3, 6, -3, -6]);
      const s = r.sign();
      // s·xy(a − x − y)
      const f = poly([[s * a, 1, 1], [-s, 2, 1], [-s, 1, 2]]);
      const m = s < 0 ? '-' : '';
      return {
        f,
        pts: [P(0, 0), P(a, 0), P(0, a), P(a / 3, a / 3)],
        how: `Factor: $f_x(x, y) = ${m}y(${a} - 2x - y)$ and $f_y(x, y) = ${m}x(${a} - x - 2y).$ A product is $0$ when one of its factors is: try each way of making a factor of $f_x$ and a factor of $f_y$ zero.`,
      };
    },
  },
  {
    name: 'quartic-xy',
    weight: 1.2,
    make(r) {
      const m = r.int(1, 2);
      const s = r.sign();
      const f = poly([[s, 4, 0], [s, 0, 4], [-4 * m * m * s, 1, 1]]);
      return {
        f,
        pts: [P(0, 0), P(m, m), P(-m, -m)],
        how: `From $f_x = 0,$ $y = ${m === 1 ? 'x^3' : `\\frac{x^3}{${m * m}}`}.$ Substitute that into $f_y = 0$ and solve for $x,$ then find $y$ for each $x.$`,
      };
    },
  },
  {
    // D = 0: the test doesn't say
    name: 'flat',
    weight: 0.8,
    stepsOnly: true,
    make(r) {
      const q = r.int(-2, 2);
      const c = r.pick([1, 2, 3, -1, -2]);
      const s = r.sign();
      let f = poly([[s, 4, 0], [c, 0, 2], [-2 * c * q, 0, 1]]);
      let pts = [P(0, q)];
      if (r.next() < 0.5) {
        f = swap(f);
        pts = pts.map(([x, y]) => [y, x]);
      }
      return { f, pts, how: SEP_HINT };
    },
  },
];
function swap(f) {
  return poly([...f].map(([k, c]) => {
    const [i, j] = k.split(',').map(Number);
    return [c, j, i];
  }));
}
function pickFamily(r, own) {
  const fams = FAMILIES.filter((F) => !(own && F.stepsOnly));
  let t = r.next() * fams.reduce((s, F) => s + F.weight, 0);
  for (const F of fams) {
    t -= F.weight;
    if (t <= 0) return F;
  }
  return fams[fams.length - 1];
}

const LOCAL_METHOD = [
  ['First partial derivatives', '$f_x$ and $f_y$'],
  ['Critical points', 'solve $f_x = 0$ and $f_y = 0$ together'],
  ['Second partial derivatives and $D$', '$f_{xx},$ $f_{yy},$ $f_{xy},$ then $D(x, y)$'],
  ['Classify each critical point', '$D$ and $f_{xx}$ at each one'],
];

function localProblem(r, own) {
  const F = pickFamily(r, own);
  const { f, pts: raw, how } = F.make(r);
  const pts = sortPts(raw);
  const fx = pd(f, 'x');
  const fy = pd(f, 'y');
  // (the families promise these are the critical points)
  for (const p of pts) if (!qzero(pat(fx, p)) || !qzero(pat(fy, p))) throw new Error(`not critical: ${F.name}`);
  const fxx = pd(fx, 'x');
  const fyy = pd(fy, 'y');
  const fxy = pd(fx, 'y');
  const Dpoly = psub(pmul(fxx, fyy), pmul(fxy, fxy));
  const tests = pts.map((p) => testAt(f, p));
  const ftex = ptex(f);
  const notCritical = (p) => {
    const vx = pnum(fx, p.x, p.y);
    const vy = pnum(fy, p.x, p.y);
    if (Math.abs(vx) > 1e-9) return `$${ptTex(p)}$ isn’t a critical point: $f_x${ptTex(p)} = ${numTex(vx)},$ not $0.$`;
    if (Math.abs(vy) > 1e-9) return `$${ptTex(p)}$ isn’t a critical point: $f_y${ptTex(p)} = ${numTex(vy)},$ not $0.$`;
    return null;
  };
  const target = pts.map(num);
  const firstHints = [
    `Differentiate with respect to $x,$ treating $y$ as a constant, for $f_x;$ then with respect to $y,$ treating $x$ as a constant, for $f_y.$`,
  ];
  const D_DEF = 'D = f_{xx}f_{yy} - (f_{xy})^2';
  const testWords = (t) =>
    t.kind === 'none' ? 'so the test is inconclusive' : t.kind === 'saddle' ? '$D < 0,$ so it’s a saddle point' : `$D > 0$ and $f_{xx} ${sign(t.fxx) > 0 ? '>' : '<'} 0,$ so it’s a ${KIND_NAME[t.kind]}`;

  // ---- the steps
  const steps = [
    {
      title: 'Find the first partial derivatives',
      rows: [exprRow('f_x(x, y) =', 'fx'), exprRow('f_y(x, y) =', 'fy')],
      check: (v) => combine([
        { key: 'fx', label: '$f_x$', res: checkPartial(v.fx, f, 'x') },
        { key: 'fy', label: '$f_y$', res: checkPartial(v.fy, f, 'y') },
      ]),
      answer: { fx: pplain(fx), fy: pplain(fy) },
      hints: [...firstHints, `$f_x(x, y) = ${ptex(fx)}.$ Now find $f_y$ the same way, with respect to $y.$`],
      summary: `$f_x(x, y) = ${ptex(fx)}, \\qquad f_y(x, y) = ${ptex(fy)}$`,
    },
    {
      title: 'Find the critical points',
      prompt: `The critical points are where $f_x = 0$ and $f_y = 0$ at the same time: solve $${ptex(fx)} = 0$ and $${ptex(fy)} = 0$ together. Give each point as $(x, y),$ separated by commas.`,
      rows: [ptsRow(words('Critical points:'), 'pts')],
      check: (v) => checkPoints(v.pts, target, {
        why: notCritical,
        missing: (n) => `${n === 1 ? 'There’s one more critical point' : `There are ${n} more critical points`}. Check every case when you solve the equations.`,
      }),
      answer: { pts: listPlain(pts) },
      hints: [how, `There ${pts.length === 1 ? 'is one critical point' : `are ${pts.length} critical points`}.`],
      summary: `${pts.length === 1 ? 'Critical point' : 'Critical points'}: ${listTex(pts)}`,
    },
    {
      title: 'Find the second partial derivatives and $D$',
      prompt: 'Find the three second partial derivatives, then $D(x, y)$ for the second derivatives test. There’s no need to simplify $D.$',
      rows: [exprRow('f_{xx}(x, y) =', 'xx'), exprRow('f_{yy}(x, y) =', 'yy'), exprRow('f_{xy}(x, y) =', 'xy'), exprRow('D(x, y) =', 'D')],
      check: (v) => combine([
        { key: 'xx', label: '$f_{xx}$', res: checkSecond(v.xx, f, 'xx') },
        { key: 'yy', label: '$f_{yy}$', res: checkSecond(v.yy, f, 'yy') },
        { key: 'xy', label: '$f_{xy}$', res: checkSecond(v.xy, f, 'xy') },
        { key: 'D', label: '$D$', res: checkExpr(v.D, fn(Dpoly), {
          wrongs: [
            [fn(padd(pmul(fxx, fyy), pmul(fxy, fxy))), 'Subtract $(f_{xy})^2;$ don’t add it.'],
            [fn(pmul(fxx, fyy)), 'Don’t forget to subtract $(f_{xy})^2.$'],
            [fn(psub(pmul(fxx, fyy), fxy)), 'Square $f_{xy}$ before you subtract it.'],
            [fn(psub(pmul(fxy, fxy), pmul(fxx, fyy))), 'That’s the negative of $D{:}$ it’s $f_{xx}f_{yy}$ minus $(f_{xy})^2,$ in that order.'],
          ],
          fallback: `Not quite. Use $${D_DEF},$ with the second partial derivatives above.`,
          empty: 'Enter $D(x, y).$',
        }) },
      ]),
      answer: { xx: pplain(fxx), yy: pplain(fyy), xy: pplain(fxy), D: pplain(Dpoly) },
      hints: [
        `$f_{xx}{:}$ differentiate $f_x$ with respect to $x.$ $f_{yy}{:}$ differentiate $f_y$ with respect to $y.$ $f_{xy}{:}$ differentiate $f_x$ with respect to $y.$`,
        `$${D_DEF}.$ Put in the three second partial derivatives.`,
      ],
      // one per line, lined up at the equals signs
      summary: `$$\\begin{aligned} f_{xx}(x, y) &= ${ptex(fxx)} \\\\ f_{yy}(x, y) &= ${ptex(fyy)} \\\\ f_{xy}(x, y) &= ${ptex(fxy)} \\\\ D(x, y) &= f_{xx}f_{yy} - (f_{xy})^2 = ${ptex(Dpoly)} \\end{aligned}$$`,
    },
    {
      title: 'Classify each critical point',
      prompt: `At each critical point, find $D$ and $f_{xx},$ then use the second derivatives test.`,
      rows: pts.map((p, i) => [
        { tex: `${ptQ(p)}:\\quad D =` },
        { key: `D${i}`, kind: 'num', size: 'short' },
        { tex: '\\quad f_{xx} =' },
        { key: `A${i}`, kind: 'num', size: 'short' },
        { key: `K${i}`, kind: 'select', options: SELECT },
      ]),
      check: (v) => combine(pts.flatMap((p, i) => {
        const t = tests[i];
        const label = pts.length > 1 ? `$${ptQ(p)}$` : '';
        return [
          { key: `D${i}`, label, res: checkNumber(v[`D${i}`], qval(t.D), {
            wrongs: [
              [qval(qadd(qmul(t.fxx, t.fyy), qmul(t.fxy, t.fxy))), 'Subtract $(f_{xy})^2;$ don’t add it.'],
              [qval(qmul(t.fxx, t.fyy)), 'Don’t forget to subtract $(f_{xy})^2.$'],
              [qval(qsub(qmul(t.fxx, t.fyy), t.fxy)), 'Square $f_{xy}$ before you subtract it.'],
            ],
            fallback: `Not quite. At $${ptQ(p)},$ $f_{xx} = ${qtex(t.fxx)},$ $f_{yy} = ${qtex(t.fyy)}$ and $f_{xy} = ${qtex(t.fxy)}.$`,
            empty: 'Enter $D.$',
          }) },
          { key: `A${i}`, label, res: checkNumber(v[`A${i}`], qval(t.fxx), { fallback: `Not quite: substitute $${ptQ(p)}$ into $f_{xx}(x, y) = ${ptex(fxx)}.$`, empty: 'Enter $f_{xx}.$' }) },
          { key: `K${i}`, label, res: !v[`K${i}`] ? result('empty', msg('info', 'Choose what the test says.')) : v[`K${i}`] === t.kind ? result('correct') : result('wrong', msg('bad', kindWhy(t, v[`K${i}`]))) },
        ];
      })),
      answer: Object.fromEntries(pts.flatMap((p, i) => [[`D${i}`, qplain(tests[i].D)], [`A${i}`, qplain(tests[i].fxx)], [`K${i}`, tests[i].kind]])),
      hints: [
        `Substitute each point into $D(x, y) = ${ptex(Dpoly)}$ and into $f_{xx}(x, y) = ${ptex(fxx)}.$ Then: $D > 0$ and $f_{xx} > 0{:}$ local minimum. $D > 0$ and $f_{xx} < 0{:}$ local maximum. $D < 0{:}$ saddle point. $D = 0{:}$ the test doesn’t say.`,
      ],
      summary: pts.map((p, i) => `$${ptQ(p)}{:}$ $D = ${qtex(tests[i].D)},$ $f_{xx} = ${qtex(tests[i].fxx)}{:}$ ${tests[i].kind === 'none' ? 'the test is inconclusive' : `a ${KIND_NAME[tests[i].kind]}`}.`).join('<br>'),
    },
  ];

  const solution =
    `<ol class="sol-steps">` +
    `<li>$f_x(x, y) = ${ptex(fx)}$ and $f_y(x, y) = ${ptex(fy)}.$</li>` +
    `<li>Solving $f_x = 0$ and $f_y = 0$ together gives the critical ${pts.length === 1 ? 'point' : 'points'} ${listWords(pts)}.</li>` +
    `<li>$f_{xx}(x, y) = ${ptex(fxx)},$ $f_{yy}(x, y) = ${ptex(fyy)}$ and $f_{xy}(x, y) = ${ptex(fxy)},$ so $D(x, y) = ${ptex(Dpoly)}.$</li>` +
    `<li>${pts.map((p, i) => `At $${ptQ(p)}{:}$ $D = ${qtex(tests[i].D)}$${qzero(tests[i].D) || sign(tests[i].D) < 0 ? '' : ` and $f_{xx} = ${qtex(tests[i].fxx)}$`}; ${testWords(tests[i])}.`).join(' ')}</li>` +
    `</ol>` +
    (tests.some((t) => t.kind === 'none') ? `<p class="sol-note">When $D = 0$ the test can’t decide. (Here, looking at $f$ itself near the point would.)</p>` : '');

  const prompt = `Find the critical points of $f(x, y) = ${ftex}$ and classify each one.`;
  const test = { f: (x, y) => pnum(f, x, y) };
  if (!own) return { prompt, ref: 'local', steps, solution, method: LOCAL_METHOD, test };

  // ---- on your own: the three lists
  const of = (kind) => pts.filter((_, i) => tests[i].kind === kind);
  const cats = [['max', 'local maxima', 'local maximum'], ['min', 'local minima', 'local minimum'], ['saddle', 'saddle points', 'saddle point']];
  const direct = {
    prompt: `Find all the critical points of $f(x, y) = ${ftex},$ and use the second derivatives test to sort them. Type <code>none</code> for a list with nothing in it.`,
    rows: cats.map(([k, plural]) => ptsRow(words(`${plural[0].toUpperCase()}${plural.slice(1)}:`), k)),
    check: (v) => combine(cats.map(([k, plural, one]) => ({
      key: k,
      label: plural[0].toUpperCase() + plural.slice(1),
      res: checkPoints(v[k], of(k).map(num), {
        why: (p) => {
          const nc = notCritical(p);
          if (nc) return nc;
          const t = testAt(f, [Q(Math.round(p.x * 60), 60), Q(Math.round(p.y * 60), 60)]);
          return `$${ptTex(p)}$ is a critical point, but not a ${one}: there, $D = ${qtex(t.D)}$${sign(t.D) > 0 ? ` and $f_{xx} = ${qtex(t.fxx)}$` : ''}.`;
        },
        missing: (n) => `${n === 1 ? 'There’s another' : `There are ${n} more`}. Check that you have every critical point.`,
        noneWhy: `There ${of(k).length === 1 ? 'is one' : `are ${of(k).length}`}.`,
        empty: 'Enter the points, or <code>none</code>.',
      }),
    }))),
    answer: Object.fromEntries(cats.map(([k]) => [k, listPlain(of(k))])),
    hints: [
      `Find $f_x$ and $f_y$ and solve $f_x = 0$ and $f_y = 0$ together for the critical points. Then at each one find $${D_DEF}{:}$ $D > 0$ and $f_{xx} > 0$ means a local minimum; $D > 0$ and $f_{xx} < 0,$ a local maximum; $D < 0,$ a saddle point.`,
      `$f_x(x, y) = ${ptex(fx)}$ and $f_y(x, y) = ${ptex(fy)}.$ ${how}`,
      `The critical points are ${listWords(pts)}, and $D(x, y) = ${ptex(Dpoly)}.$ Find $D$ (and $f_{xx}(x, y) = ${ptex(fxx)}$) at each one.`,
    ],
  };
  return { prompt, ref: 'local', steps: [direct], stepwise: steps, solution, method: LOCAL_METHOD, test };
}

// The test on its own: given the second partials at a critical point.
function classifyProblem(r) {
  const want = r.pick(['min', 'max', 'saddle', 'saddle', 'min', 'max', 'none']);
  let fxx, fyy, fxy;
  for (;;) {
    fxx = r.int(-6, 6);
    fyy = r.int(-6, 6);
    fxy = r.int(-5, 5);
    const D = fxx * fyy - fxy * fxy;
    const kind = D === 0 ? 'none' : D < 0 ? 'saddle' : fxx > 0 ? 'min' : 'max';
    if (kind === want && !(kind === 'none' && fxx === 0 && fyy === 0 && fxy === 0)) break;
  }
  const p = P(r.int(-3, 3), r.int(-3, 3));
  const D = fxx * fyy - fxy * fxy;
  const t = { fxx: Q(fxx), fyy: Q(fyy), fxy: Q(fxy), D: Q(D), kind: want };
  const at = ptQ(p);
  const opts = ['min', 'max', 'saddle', 'none'];
  const sq = fxy < 0 ? `(${fxy})^2` : `${fxy}^2`;
  const calc = `D = f_{xx}f_{yy} - (f_{xy})^2 = (${fxx})(${fyy}) - ${sq} = ${D}`;
  return {
    prompt: `A function $f$ has a critical point at $${at},$ where $$\\begin{aligned} f_{xx}${at} &= ${fxx}, \\\\ f_{yy}${at} &= ${fyy}, \\\\ f_{xy}${at} &= ${fxy}. \\end{aligned}$$ What does the second derivatives test say about $f$ at $${at}?$`,
    ref: 'local',
    steps: [{
      choices: {
        options: ['A local minimum', 'A local maximum', 'A saddle point', 'Nothing: the test is inconclusive'],
        correct: opts.indexOf(want),
        why: (i) => kindWhy(t, opts[i]),
        style: 'text',
      },
      hints: ['Find $D = f_{xx}f_{yy} - (f_{xy})^2$ at the point. Its sign, and then the sign of $f_{xx},$ decide.', `$${calc}.$`],
    }],
    solution: `$$${calc}.$$ <p>${want === 'none' ? 'Since $D = 0,$ the test is inconclusive: it doesn’t say what kind of point this is.' : want === 'saddle' ? 'Since $D < 0,$ it’s a saddle point.' : `Since $D > 0$ and $f_{xx} ${fxx > 0 ? '>' : '<'} 0,$ it’s a ${KIND_NAME[want]}.`}</p>`,
  };
}

// ======================================================================
// Absolute extrema on a closed and bounded region
// ======================================================================

// A region: its pieces of boundary, going around it counterclockwise, each
// { X, Y, lo, hi, v, eq, range, name } (the curve (X(t), Y(t)), lo ≤ t ≤ hi, with t
// standing for x or y; reverse: the piece runs from hi to lo going around R), its corners,
// and a test for a point strictly inside.
const lin = (c0, c1) => (qzero(c1) ? (qzero(c0) ? [] : [c0]) : [c0, c1]);
const T_ = [ZERO, Q(1)]; // t itself

function rectangle(r) {
  const x0 = r.int(-2, 1);
  const x1 = x0 + r.int(2, 4);
  const y0 = r.int(-2, 1);
  const y1 = y0 + r.int(2, 4);
  const [X0, X1, Y0, Y1] = [x0, x1, y0, y1].map((n) => Q(n));
  return {
    describe: `the rectangle $R$ with $${x0} \\le x \\le ${x1}$ and $${y0} \\le y \\le ${y1}$`,
    pieces: [
      { X: T_, Y: lin(Y0, ZERO), lo: X0, hi: X1, v: 'x', eq: `y = ${y0}`, name: 'the bottom edge' },
      { X: lin(X1, ZERO), Y: T_, lo: Y0, hi: Y1, v: 'y', eq: `x = ${x1}`, name: 'the right edge' },
      { X: T_, Y: lin(Y1, ZERO), lo: X0, hi: X1, v: 'x', eq: `y = ${y1}`, name: 'the top edge', reverse: true },
      { X: lin(X0, ZERO), Y: T_, lo: Y0, hi: Y1, v: 'y', eq: `x = ${x0}`, name: 'the left edge', reverse: true },
    ],
    corners: [P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)],
    inside: ([x, y]) => qcmp(x, X0) > 0 && qcmp(x, X1) < 0 && qcmp(y, Y0) > 0 && qcmp(y, Y1) < 0,
  };
}

function triangle(r) {
  const a = r.pick([2, 3, 4, 6]);
  const b = r.pick([2, 3, 4, 6]);
  const hyp = [Q(b), Q(-b, a)]; // y = b − (b/a) x
  return {
    describe: `the triangle $R$ with vertices $(0, 0),$ $(${a}, 0)$ and $(0, ${b}),$ including its edges`,
    pieces: [
      { X: T_, Y: [], lo: ZERO, hi: Q(a), v: 'x', eq: 'y = 0', name: 'the edge on the $x$-axis' },
      { X: T_, Y: hyp, lo: ZERO, hi: Q(a), v: 'x', eq: `y = ${utex(hyp, 'x')}`, name: 'the slanted edge', reverse: true },
      { X: [], Y: T_, lo: ZERO, hi: Q(b), v: 'y', eq: 'x = 0', name: 'the edge on the $y$-axis', reverse: true },
    ],
    corners: [P(0, 0), P(a, 0), P(0, b)],
    inside: ([x, y]) => sign(x) > 0 && sign(y) > 0 && qcmp(y, uat(hyp, x)) < 0,
  };
}

function parabola(r) {
  const m = r.int(1, 2);
  const h = m * m;
  if (r.next() < 0.5) {
    // between y = x^2 (below) and y = h (above)
    return {
      describe: `the region $R$ bounded by the parabola $y = x^2$ and the line $y = ${h},$ including its boundary`,
      pieces: [
        { X: T_, Y: [ZERO, ZERO, Q(1)], lo: Q(-m), hi: Q(m), v: 'x', eq: 'y = x^2', name: 'the parabola' },
        { X: T_, Y: [Q(h)], lo: Q(-m), hi: Q(m), v: 'x', eq: `y = ${h}`, name: 'the line', reverse: true },
      ],
      corners: [P(-m, h), P(m, h)],
      inside: ([x, y]) => qcmp(y, qmul(x, x)) > 0 && qcmp(y, Q(h)) < 0,
    };
  }
  // between y = 0 (below) and y = h − x^2 (above)
  const top = [Q(h), ZERO, Q(-1)];
  return {
    describe: `the region $R$ bounded by the parabola $y = ${h} - x^2$ and the $x$-axis, including its boundary`,
    pieces: [
      { X: T_, Y: [], lo: Q(-m), hi: Q(m), v: 'x', eq: 'y = 0', name: 'the edge on the $x$-axis' },
      { X: T_, Y: top, lo: Q(-m), hi: Q(m), v: 'x', eq: `y = ${h} - x^2`, name: 'the parabola', reverse: true },
    ],
    corners: [P(-m, 0), P(m, 0)],
    inside: ([x, y]) => sign(y) > 0 && qcmp(y, uat(top, x)) < 0,
  };
}

// f and all its candidates on R, exactly; null if the numbers aren't nice. crit: the
// critical points of f, if known (a cubic's); for a quadratic they are found here.
function analyze(R, f, crit) {
  const fx = pd(f, 'x');
  const fy = pd(f, 'y');
  if (!crit) {
    const s = solve2(coef(fx, 1, 0), coef(fx, 0, 1), qsub(ZERO, coef(fx, 0, 0)), coef(fy, 1, 0), coef(fy, 0, 1), qsub(ZERO, coef(fy, 0, 0)));
    if (!s) return null;
    crit = [s];
  }
  crit = sortPts(crit);
  const onBoundary = (p) => R.pieces.some((pc) => {
    // p on this piece?
    const t = pc.v === 'x' ? p[0] : p[1];
    if (qcmp(t, pc.lo) < 0 || qcmp(t, pc.hi) > 0) return false;
    return qeq(uat(pc.X, t), p[0]) && qeq(uat(pc.Y, t), p[1]);
  });
  // At least one critical point must be in R: inside it, or on its boundary (where it
  // turns up again as a candidate on a piece of the boundary, or as a corner). Others
  // may be outside R.
  const at = crit.map((p) => (R.inside(p) ? 'inside' : !onBoundary(p) ? 'outside' : R.corners.some((c) => samePt(c, p)) ? 'corner' : 'boundary'));
  if (at.every((w) => w === 'outside')) return null;
  const interior = crit.filter((_, i) => at[i] === 'inside');
  const pieces = [];
  for (const pc of R.pieces) {
    const g = restrict(f, pc.X, pc.Y);
    const dg = uderiv(g);
    if (!dg.length) return null; // f constant along the piece
    const { roots, complete } = rationalRoots(dg, pc.lo, pc.hi);
    if (!complete) return null;
    // the student lists every solution of g' = 0, so they must all be rational, and small
    if (!rationalRoots(dg, Q(-1000), Q(1000)).complete) return null;
    if (roots.some((t) => t.q > 6 || Math.abs(qval(t)) > 20)) return null;
    const inOpen = roots.filter((t) => qcmp(t, pc.lo) > 0 && qcmp(t, pc.hi) < 0);
    const outside = roots.filter((t) => !(qcmp(t, pc.lo) > 0 && qcmp(t, pc.hi) < 0));
    const at = (t) => [uat(pc.X, t), uat(pc.Y, t)];
    pieces.push({ pc, g, dg, roots, inOpen, outside, pts: inOpen.map(at) });
  }
  const cands = [];
  const add = (p, from) => {
    if (!cands.some((c) => samePt(c.p, p))) cands.push({ p, from });
  };
  interior.forEach((p) => add(p, 'inside'));
  pieces.forEach((pi, i) => pi.pts.forEach((p) => add(p, i)));
  R.corners.forEach((p) => add(p, 'corner'));
  for (const c of cands) c.v = pat(f, c.p);
  // nice: few candidates, small values with small denominators, and something to find besides the corners
  if (cands.length > 10) return null;
  if (cands.some((c) => c.v.q > 16 || Math.abs(qval(c.v)) > 80)) return null;
  if (cands.some((c) => c.p[0].q > 6 || c.p[1].q > 6)) return null;
  if (cands.length === R.corners.length) return null;
  const vals = cands.map((c) => c.v);
  const max = vals.reduce((a, b) => (qcmp(b, a) > 0 ? b : a));
  const min = vals.reduce((a, b) => (qcmp(b, a) < 0 ? b : a));
  if (qeq(max, min)) return null;
  return { fx, fy, crit, at, interior, pieces, cands, max, min };
}

function makeF(r, kind) {
  const a = r.pick([1, 1, 2, -1]);
  const c = r.pick([1, 1, 2, -1, -2]);
  const b = r.next() < 0.5 ? 0 : r.pick([1, -1, 2, -2]);
  const d = kind === 'parabola' && r.next() < 0.7 ? 0 : r.int(-8, 8);
  const e = r.int(-8, 8);
  const g = r.int(-3, 6);
  return poly([[a, 2, 0], [b, 1, 1], [c, 0, 2], [d, 1, 0], [e, 0, 1], [g, 0, 0]]);
}

// A cubic with two critical points, known exactly: { f, crit, how }.
function makeCubic(r) {
  if (r.next() < 0.65) {
    // s((x − h)^3 − 3k^2(x − h)) + c(y − q)^2 + const, expanded: critical points (h ± k, q)
    const h = r.int(-1, 2);
    const k = r.int(1, 2);
    const q = r.int(-1, 2);
    const s = r.sign();
    const c = r.pick([1, 2, -1, -2]);
    let f = poly([[s, 3, 0], [-3 * h * s, 2, 0], [3 * (h * h - k * k) * s, 1, 0], [c, 0, 2], [-2 * c * q, 0, 1], [r.int(-3, 5), 0, 0]]);
    let crit = [P(h - k, q), P(h + k, q)];
    if (r.next() < 0.5) {
      f = swap(f);
      crit = crit.map(([x, y]) => [y, x]);
    }
    return { f, crit, how: SEP_HINT };
  }
  // s(x^3 + y^3) − 3ks·xy: critical points (0, 0) and (k, k). (Shifted, it gets
  // messy, so it is left at the origin; it comes up less often, since (0, 0) is a
  // corner or on an edge of the triangles and parabolic regions.)
  const k = r.pick([1, 2, -1, -2]);
  const s = r.sign();
  const f = poly([[s, 3, 0], [s, 0, 3], [-3 * k * s, 1, 1], [r.int(-3, 5), 0, 0]]);
  return {
    f,
    crit: [P(0, 0), P(k, k)],
    how: `From $f_x = 0,$ $y = ${k === 1 ? 'x^2' : k === -1 ? '-x^2' : `\\frac{x^2}{${k}}`}.$ Substitute that into $f_y = 0$ and solve for $x$ (factor out $x$), then find $y$ for each $x.$`,
  };
}
const QUAD_HOW = 'Both $f_x$ and $f_y$ are linear here, so solve the two linear equations $f_x = 0,$ $f_y = 0$ together.';

const ABS_METHOD = [
  ['Critical points inside $R$', 'solve $f_x = 0,$ $f_y = 0;$ keep the points inside $R$'],
  ['Each piece of the boundary', "$g,$ then $g',$ then where $g' = 0;$ the candidates on the piece"],
  ['The corners', 'where the pieces of the boundary meet'],
  ['Evaluate $f$ at every candidate', ''],
  ['Largest and smallest', 'the absolute maximum and minimum values'],
];

function absProblem(r, own) {
  const kinds = ['rectangle', 'triangle', 'parabola'];
  const kind = r.pick(kinds);
  // a quadratic (one critical point) or a cubic with two
  const cubic = r.next() < 0.45;
  let R, f, A, how;
  for (let tries = 0; tries < 6000; tries++) {
    R = kind === 'rectangle' ? rectangle(r) : kind === 'triangle' ? triangle(r) : parabola(r);
    let crit = null;
    if (cubic) ({ f, crit, how } = makeCubic(r));
    else {
      f = makeF(r, kind);
      how = QUAD_HOW;
    }
    A = analyze(R, f, crit);
    // with two critical points, at least one is strictly inside R
    if (A && cubic && !A.interior.length) A = null;
    // a critical point on the boundary comes up often by chance; keep only some of those,
    // so that usually they are strictly inside R or outside it
    if (A && A.at.some((w) => w === 'boundary' || w === 'corner') && r.next() < 0.75) A = null;
    if (A) break;
  }
  if (!A) {
    // (not reached in practice: a fixed problem to fall back on)
    R = triangle({ pick: () => 4, int: () => 1, next: () => 0 });
    f = poly([[1, 2, 0], [1, 0, 2], [-2, 1, 0], [-2, 0, 1], [3, 0, 0]]);
    A = analyze(R, f);
    how = QUAD_HOW;
  }
  const { fx, fy, crit, at, interior, pieces, cands, max, min } = A;
  const ftex = ptex(f);
  const where = (v) => cands.filter((c) => qeq(c.v, v)).map((c) => c.p);
  const maxAt = sortPts(where(max));
  const minAt = sortPts(where(min));
  const prompt = `Find the absolute maximum and minimum values of $f(x, y) = ${ftex}$ on ${R.describe}.`;
  const kindOf = (p) => (maxAt.some((q) => samePt(q, p)) ? 'max' : minAt.some((q) => samePt(q, p)) ? 'min' : 'other');
  const figure = (stage) => regionFigure(
    { pieces: R.pieces, corners: R.corners },
    { points: stage === Infinity ? cands.map((c) => ({ ...num(c.p), kind: kindOf(c.p) })) : [], avoid: cands.map((c) => num(c.p)) },
  );

  const inR = (p) => R.inside([Q(Math.round(p.x * 60), 60), Q(Math.round(p.y * 60), 60)]);
  // where each critical point is: inside R, on its boundary (then it's a candidate there
  // instead) or outside R (not a candidate)
  const onB = crit.filter((_, i) => at[i] === 'boundary' || at[i] === 'corner');
  const status = (i, long) => ({
    inside: 'inside $R$',
    outside: long ? 'outside $R,$ so it isn’t a candidate' : 'outside $R,$ so not a candidate',
    boundary: long ? 'on the boundary of $R,$ not inside it: you can list it here or leave it out, since it turns up again on the boundary' : 'on the boundary of $R,$ so it’s a candidate there',
    corner: long ? 'a corner of $R,$ not inside it: you can list it here or leave it out, since it turns up again with the corners' : 'a corner of $R,$ so it’s a candidate there',
  })[at[i]];
  const critWords = (long) => crit.map((p, i) => `$${ptQ(p)}$ (${status(i, long)})`).join(' and ');
  const critIntro = crit.length === 1 ? 'The critical point of $f$ is' : 'The critical points of $f$ are';
  const interiorWhy = (p) => {
    const vx = pnum(fx, p.x, p.y);
    const vy = pnum(fy, p.x, p.y);
    if (Math.abs(vx) > 1e-9 || Math.abs(vy) > 1e-9) return `$${ptTex(p)}$ isn’t a critical point of $f{:}$ there, $f_x = ${numTex(vx)}$ and $f_y = ${numTex(vy)}.$`;
    return `$${ptTex(p)}$ is a critical point of $f,$ but it isn’t inside $R,$ so it isn’t a candidate.`;
  };

  // the function on each piece, in the piece's own variable
  const pieceStep = (pi, i) => {
    const { pc, g, dg, roots, inOpen, outside } = pi;
    const v = pc.v;
    const w = v === 'x' ? 'y' : 'x';
    const other = v === 'x' ? pc.Y : pc.X;
    const sub = `${w} = ${utex(other, v) || '0'}`;
    const lo = qtex(pc.lo);
    const hi = qtex(pc.hi);
    const ends = [P(0, 0), P(0, 0)].map((_, k) => [uat(pc.X, k ? pc.hi : pc.lo), uat(pc.Y, k ? pc.hi : pc.lo)]);
    const onPiece = (p) => {
      const t = v === 'x' ? p.x : p.y;
      if (t < qval(pc.lo) - 1e-9 || t > qval(pc.hi) + 1e-9) return false;
      return Math.abs(unum(pc.X, t) - p.x) < 1e-9 && Math.abs(unum(pc.Y, t) - p.y) < 1e-9;
    };
    const why = (p) => {
      if (!onPiece(p)) return `$${ptTex(p)}$ isn’t on this piece of the boundary: on it, $${pc.eq}$ with $${lo} \\le ${v} \\le ${hi}.$`;
      if (ends.some((e) => Math.abs(qval(e[0]) - p.x) < 1e-9 && Math.abs(qval(e[1]) - p.y) < 1e-9)) return `$${ptTex(p)}$ is an end of this piece: a corner of $R.$ The corners come in their own step.`;
      return `$g'$ isn’t $0$ at $${ptTex(p)}.$`;
    };
    const rootsWords = roots.length
      ? `$g'(${v}) = 0$ at $${v} = ${roots.map(qtex).join(', ')}$${outside.length ? `; ${outside.length === roots.length ? 'none of these is' : `only ${inOpen.map(qtex).join(', ')} ${inOpen.length === 1 ? 'is' : 'are'}`} strictly between $${lo}$ and $${hi}$` : ''}.`
      : `$g'(${v}) = ${utex(dg, v)}$ is never $0.$`;
    const ptOf = `(${v === 'x' ? `x, ${utex(other, 'x') || '0'}` : `${utex(other, 'y') || '0'}, y`})`;
    const rootsList = roots.length ? `$${v} = ${roots.map(qtex).join(', ')}$` : '';
    return {
      title: `Boundary piece ${i + 1}: ${pc.name}`,
      prompt: `On this piece, $${pc.eq}$ for $${lo} \\le ${v} \\le ${hi}.$ So $f$ is a function of $${v}$ alone: $g(${v}) = f${ptOf}.$ Find $g(${v})$ and $g'(${v}),$ then every $${v}$ where $g'(${v}) = 0.$ The candidates on this piece are the points $${ptOf}$ for the solutions between $${lo}$ and $${hi}.$ (The ends of the piece are corners of $R,$ which are checked again later: you can list them here or leave them out.) Type <code>none</code> for a list with nothing in it.`,
      rows: [
        exprRow(`g(${v}) =`, 'g', [v]),
        exprRow(`g'(${v}) =`, 'dg', [v]),
        [{ tex: `g'(${v}) = 0` }, words('when'), { tex: `${v} =` }, { key: 'roots', kind: 'nums' }],
        ptsRow(words('Candidates on this piece:'), 'pts'),
      ],
      check: (vals) => combine([
        { key: 'g', label: `$g(${v})$`, res: checkExpr(vals.g, (x, y) => unum(g, v === 'x' ? x : y), { vars: [v], fallback: `Not quite. Substitute $${sub}$ into $f$ and simplify.`, empty: `Enter $g(${v}).$` }) },
        {
          key: 'dg',
          label: `$g'(${v})$`,
          res: checkExpr(vals.dg, (x, y) => unum(dg, v === 'x' ? x : y), {
            vars: [v],
            wrongs: [[(x, y) => unum(g, v === 'x' ? x : y), `That’s $g(${v})$ itself: differentiate it.`]],
            fallback: `Not quite. Differentiate $g(${v})$ with respect to $${v}.$`,
            empty: `Enter $g'(${v}).$`,
          }),
        },
        {
          key: 'roots',
          label: `$g'(${v}) = 0$`,
          res: checkNumbers(vals.roots, roots.map(qval), {
            why: (t) => `$g'(${v})$ isn’t $0$ at $${v} = ${numTex(t)}.$`,
            missing: (n) => `${n === 1 ? 'There’s one more solution' : `There are ${n} more solutions`} of $g'(${v}) = 0.$`,
            noneWhy: `$g'(${v}) = 0$ has ${roots.length === 1 ? 'a solution' : 'solutions'}.`,
            empty: 'Enter the solutions, or type <code>none</code>.',
          }),
        },
        {
          key: 'pts',
          label: 'Candidates',
          // the ends of the piece are corners: listing them here is fine too (they're checked again with the corners)
          res: checkPoints(vals.pts, pi.pts.map(num), {
            why,
            optional: ends.map((e) => ({ x: qval(e[0]), y: qval(e[1]) })),
            missing: (n) => `${n === 1 ? 'There’s one more' : `There are ${n} more`} on this piece.`,
            noneWhy: `$g'(${v}) = 0$ somewhere strictly between $${lo}$ and $${hi}.$`,
          }),
        },
      ]),
      answer: { g: uplain(g, v) || '0', dg: uplain(dg, v) || '0', roots: roots.length ? roots.map(qplain).join(', ') : 'none', pts: listPlain(pi.pts) },
      hints: [
        `Substitute $${sub}$ into $f(x, y)$ and simplify: that’s $g(${v}).$ Differentiate it, and solve $g'(${v}) = 0.$ For each solution strictly between $${lo}$ and $${hi},$ the candidate is the point $${ptOf}.$`,
        `$g(${v}) = ${utex(g, v)},$ so $g'(${v}) = ${utex(dg, v)}.$ ${rootsWords}`,
      ],
      summary: `$g(${v}) = ${utex(g, v)},$ $g'(${v}) = ${utex(dg, v)}.$ ${roots.length ? `$g'(${v}) = 0$ at ${rootsList}.` : `$g'(${v})$ is never $0.$`} ${pi.pts.length ? `${pi.pts.length === 1 ? 'Candidate' : 'Candidates'}: ${listWords(pi.pts)}.` : 'No candidates strictly inside this piece.'}`,
    };
  };

  const candTex = cands.map((c) => ptQ(c.p));
  const steps = [
    {
      title: 'Critical points inside $R$',
      prompt: 'Find $f_x$ and $f_y,$ then the critical points of $f$ that are inside $R$ (not on its boundary). Type <code>none</code> if there aren’t any.',
      rows: [exprRow('f_x(x, y) =', 'fx'), exprRow('f_y(x, y) =', 'fy'), ptsRow([words('Inside'), { tex: 'R{:}' }], 'pts')],
      check: (v) => combine([
        { key: 'fx', label: '$f_x$', res: checkPartial(v.fx, f, 'x') },
        { key: 'fy', label: '$f_y$', res: checkPartial(v.fy, f, 'y') },
        // a critical point on the boundary may be listed here too: it is a candidate either way
        {
          key: 'pts',
          label: 'Points',
          res: checkPoints(v.pts, interior.map(num), {
            why: interiorWhy,
            optional: onB.map(num),
            missing: (n) => `${n === 1 ? 'There’s one more critical point' : `There are ${n} more critical points`} inside $R.$`,
            noneWhy: `There ${interior.length === 1 ? 'is a critical point' : 'are critical points'} of $f$ inside $R.$`,
          }),
        },
      ]),
      answer: { fx: pplain(fx), fy: pplain(fy), pts: listPlain(interior) },
      hints: [
        `${how} Then check which of the solutions are inside $R,$ using the picture.`,
        `$f_x(x, y) = ${ptex(fx)}$ and $f_y(x, y) = ${ptex(fy)}.$ ${critIntro} ${critWords(true)}.`,
      ],
      summary: `$f_x(x, y) = ${ptex(fx)},$ $f_y(x, y) = ${ptex(fy)}.$ ${critIntro} ${critWords(false)}.`,
    },
    ...pieces.map(pieceStep),
    {
      title: 'The corners',
      prompt: 'List the corners of $R{:}$ the points where the pieces of its boundary meet.',
      rows: [ptsRow(words('Corners:'), 'pts')],
      check: (v) => checkPoints(v.pts, R.corners.map(num), { why: (p) => `$${ptTex(p)}$ isn’t a corner of $R.$`, missing: (n) => `${n === 1 ? 'There’s one more corner' : `There are ${n} more corners`}.` }),
      answer: { pts: listPlain(R.corners) },
      hints: [`The corners are the ends of the pieces of the boundary. ${R.pieces.length === 2 ? 'Here, where the two curves meet.' : 'Here, the vertices.'}`],
      summary: `Corners: ${listTex(R.corners, '.')}`,
    },
    {
      title: 'Evaluate $f$ at every candidate',
      prompt: `These are all the candidates: the critical ${interior.length === 1 ? 'point' : 'points'} of $f$ inside $R$${interior.length ? '' : ' (there aren’t any here)'}, the critical points on the boundary, and the corners. Find $f$ at each.`,
      rows: cands.map((c, i) => numRow(`f${candTex[i]} =`, `v${i}`)),
      check: (v) => combine(cands.map((c, i) => ({
        key: `v${i}`,
        label: cands.length > 1 ? `$f${candTex[i]}$` : '',
        res: checkNumber(v[`v${i}`], qval(c.v), { fallback: `Not quite. Substitute $x = ${qtex(c.p[0])}$ and $y = ${qtex(c.p[1])}$ into $f(x, y) = ${ftex}.$`, empty: 'Enter the value.' }),
      }))),
      answer: Object.fromEntries(cands.map((c, i) => [`v${i}`, qplain(c.v)])),
      hints: [`Substitute each point into $f(x, y) = ${ftex}.$`],
      summary: cands.map((c, i) => `$f${candTex[i]} = ${qtex(c.v)}$`).join(', '),
    },
    {
      title: 'The absolute maximum and minimum',
      prompt: 'The largest of these values is the absolute maximum, and the smallest is the absolute minimum. Where does each happen?',
      rows: [
        [words('Absolute maximum value'), { tex: '=' }, { key: 'max', kind: 'num', size: 'short' }, words('at'), { key: 'maxAt', kind: 'points' }],
        [words('Absolute minimum value'), { tex: '=' }, { key: 'min', kind: 'num', size: 'short' }, words('at'), { key: 'minAt', kind: 'points' }],
      ],
      check: (v) => conclusionCheck(v, cands, max, min, maxAt, minAt),
      answer: { max: qplain(max), maxAt: listPlain(maxAt), min: qplain(min), minAt: listPlain(minAt) },
      hints: [`Compare the values: ${cands.map((c, i) => `$f${candTex[i]} = ${qtex(c.v)}$`).join(', ')}.`],
      summary: `Absolute maximum $${qtex(max)}$ at ${listWords(maxAt)}; absolute minimum $${qtex(min)}$ at ${listWords(minAt)}.`,
    },
  ];

  // which entry of ABS_METHOD each step is (one step per piece of the boundary)
  steps.forEach((st, k) => (st.phase = k === 0 ? 0 : k <= pieces.length ? 1 : k - pieces.length + 1));

  const solution =
    `<ol class="sol-steps">` +
    `<li>$f_x(x, y) = ${ptex(fx)}$ and $f_y(x, y) = ${ptex(fy)}$ are both $0$ at ${critWords(false)}.</li>` +
    pieces.map((pi, i) => `<li>On piece ${i + 1} ($${pi.pc.eq},$ $${qtex(pi.pc.lo)} \\le ${pi.pc.v} \\le ${qtex(pi.pc.hi)}$): $g(${pi.pc.v}) = ${utex(pi.g, pi.pc.v)}$ and $g'(${pi.pc.v}) = ${utex(pi.dg, pi.pc.v)}.$ ${pi.pts.length ? `Critical ${pi.pts.length === 1 ? 'point' : 'points'}: ${listWords(pi.pts)}.` : 'No critical points strictly inside this piece.'}</li>`).join('') +
    `<li>The corners: ${listWords(R.corners)}.</li>` +
    `<li>The values: ${cands.map((c, i) => `$f${candTex[i]} = ${qtex(c.v)}$`).join(', ')}.</li>` +
    `<li>So the absolute maximum is $${qtex(max)},$ at ${listWords(maxAt)}, and the absolute minimum is $${qtex(min)},$ at ${listWords(minAt)}.</li>` +
    `</ol>`;

  // for the tests: f, and whether a point (numbers) is strictly inside R
  const test = { f: (x, y) => pnum(f, x, y), inside: (x, y) => R.inside([Q(Math.round(x * 1000), 1000), Q(Math.round(y * 1000), 1000)]) };
  if (!own) return { prompt, ref: 'abs', figure, steps, solution, method: ABS_METHOD, test };

  // ---- on your own: the candidates, then the answer
  const candNum = cands.map((c) => num(c.p));
  const candWhy = (p) => {
    const vx = pnum(fx, p.x, p.y);
    const vy = pnum(fy, p.x, p.y);
    const crit = Math.abs(vx) < 1e-9 && Math.abs(vy) < 1e-9;
    if (crit && !inR(p)) return `$${ptTex(p)}$ is a critical point of $f,$ but it isn’t in $R.$`;
    if (inR(p)) return `$${ptTex(p)}$ is inside $R,$ but it isn’t a critical point of $f.$`;
    const pi = pieces.find((x) => {
      const t = x.pc.v === 'x' ? p.x : p.y;
      return t >= qval(x.pc.lo) - 1e-9 && t <= qval(x.pc.hi) + 1e-9 && Math.abs(unum(x.pc.X, t) - p.x) < 1e-9 && Math.abs(unum(x.pc.Y, t) - p.y) < 1e-9;
    });
    if (pi) return `$${ptTex(p)}$ is on the boundary ($${pi.pc.eq}$), but $f$ restricted to that piece doesn’t have a critical point there, and it isn’t a corner.`;
    return `$${ptTex(p)}$ isn’t in $R.$`;
  };
  const missingWhy = (v) => {
    const typed = (checkPointsList(v) || []);
    const missingC = cands.filter((c) => !typed.some((p) => Math.abs(p.x - qval(c.p[0])) < 1e-9 && Math.abs(p.y - qval(c.p[1])) < 1e-9));
    const c = missingC[0];
    if (!c) return 'There’s another candidate.';
    const where = c.from === 'inside' ? 'the critical points of $f$ inside $R$' : c.from === 'corner' ? 'the corners of $R$' : `the piece of the boundary where $${pieces[c.from].pc.eq}$`;
    return `${missingC.length === 1 ? 'There’s one more candidate' : `There are ${missingC.length} more candidates`}. Look again at ${where}.`;
  };
  const direct = {
    prompt: 'List every candidate (the critical points of $f$ inside $R,$ the critical points on each piece of the boundary, and the corners), then give the absolute maximum and minimum values and where they happen.',
    rows: [
      ptsRow(words('All candidates:'), 'cands'),
      [words('Absolute maximum value'), { tex: '=' }, { key: 'max', kind: 'num', size: 'short' }, words('at'), { key: 'maxAt', kind: 'points' }],
      [words('Absolute minimum value'), { tex: '=' }, { key: 'min', kind: 'num', size: 'short' }, words('at'), { key: 'minAt', kind: 'points' }],
    ],
    check: (v) => {
      const c = checkPoints(v.cands, candNum, { why: candWhy, missing: () => missingWhy(v.cands), noneWhy: 'The corners, at least, are candidates.' });
      const rest = conclusionCheck(v, cands, max, min, maxAt, minAt);
      return combine([{ key: 'cands', label: 'Candidates', res: c }, ...['max', 'maxAt', 'min', 'minAt'].map((k) => ({ key: k, label: k.startsWith('max') ? 'Maximum' : 'Minimum', res: rest.parts[k] }))]);
    },
    answer: { cands: listPlain(cands.map((c) => c.p)), max: qplain(max), maxAt: listPlain(maxAt), min: qplain(min), minAt: listPlain(minAt) },
    hints: [
      'The absolute maximum and minimum happen at a candidate, and there are three kinds: the critical points of $f$ inside $R;$ on each piece of the boundary, the points where $f,$ as a function of one variable, has a critical point; and the corners. Find them all, evaluate $f$ at each, and compare.',
      `$f_x(x, y) = ${ptex(fx)}$ and $f_y(x, y) = ${ptex(fy)},$ which are $0$ at ${critWords(false)}. On the boundary: ${pieces.map((pi) => `on $${pi.pc.eq},$ $g(${pi.pc.v}) = ${utex(pi.g, pi.pc.v)}$`).join('; ')}.`,
      `The candidates are ${cands.map((c) => `$${ptQ(c.p)}$`).join(', ')}. Evaluate $f$ at each one.`,
    ],
  };
  return { prompt, ref: 'abs', figure, steps: [direct], stepwise: steps, solution, method: ABS_METHOD, test };
}

// the points typed in a box, as numbers (or null)
const checkPointsList = (s) => {
  const r = readPoints(s);
  return r.points || null;
};

// The answer: the two values and where they happen.
function conclusionCheck(v, cands, max, min, maxAt, minAt) {
  const valueWhy = (target, other, word) => {
    const ws = [[qval(other), `That’s the absolute ${word === 'maximum' ? 'minimum' : 'maximum'}.`]];
    for (const c of cands) if (!qeq(c.v, target) && !qeq(c.v, other)) ws.push([qval(c.v), `That’s $f${ptQ(c.p)},$ but another candidate has a ${word === 'maximum' ? 'larger' : 'smaller'} value.`]);
    return ws;
  };
  const whereWhy = (target, word) => (p) => {
    const c = cands.find((c) => Math.abs(qval(c.p[0]) - p.x) < 1e-9 && Math.abs(qval(c.p[1]) - p.y) < 1e-9);
    if (!c) return `$${ptTex(p)}$ isn’t one of the candidates.`;
    return `$f${ptTex(p)} = ${qtex(c.v)},$ which isn’t the ${word} value.`;
  };
  const parts = {
    max: checkNumber(v.max, qval(max), { wrongs: valueWhy(max, min, 'maximum'), fallback: 'Not quite. It’s the largest value of $f$ at the candidates.', empty: 'Enter the maximum value.' }),
    maxAt: checkPoints(v.maxAt, maxAt.map(num), { why: whereWhy(max, 'maximum'), missing: () => 'The maximum happens at more than one candidate here.', empty: 'Enter where it happens.' }),
    min: checkNumber(v.min, qval(min), { wrongs: valueWhy(min, max, 'minimum'), fallback: 'Not quite. It’s the smallest value of $f$ at the candidates.', empty: 'Enter the minimum value.' }),
    minAt: checkPoints(v.minAt, minAt.map(num), { why: whereWhy(min, 'minimum'), missing: () => 'The minimum happens at more than one candidate here.', empty: 'Enter where it happens.' }),
  };
  const res = combine([
    { key: 'max', label: 'Maximum', res: parts.max },
    { key: 'maxAt', label: 'Maximum', res: parts.maxAt },
    { key: 'min', label: 'Minimum', res: parts.min },
    { key: 'minAt', label: 'Minimum', res: parts.minAt },
  ]);
  return { ...res, parts };
}

const GEN = {
  'local-steps': (r) => localProblem(r, false),
  local: (r) => localProblem(r, true),
  classify: classifyProblem,
  'abs-steps': (r) => absProblem(r, false),
  abs: (r) => absProblem(r, true),
};

export { KIND_NAME, SELECT };
