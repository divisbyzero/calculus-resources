// The bank of problem families. Each template's generate(r, definite) uses the seeded
// random generator r (r.int, r.pick, r.sign) and returns a problem:
//
//   f        the integrand, in x                                ∫ f dx
//   F        an antiderivative of f, without + C
//   rounds   one entry for each use of integration by parts: [{
//              I      the integrand this round works on (f, then the new integral w of round 1)
//              u, dv  the choice: I = u · dv (dv without its dx)
//              du, v  u'(x), and the simplest antiderivative of dv (no constant)
//              uv, w  u · v, and the new integrand v · du, so ∫ I dx = uv − ∫ w dx
//              look   a hint for choosing u
//              bad    poorer choices [{ u, dv, why }]; undo: true marks round 2's choice that undoes round 1
//            }]
//   last     (not boomerang) { w, W, note }: the integral left at the end and its antiderivative
//   boom     (e^{ax} sin bx and the like) { k }: after round 2 the original integral comes back,
//            ∫ f dx = uv₁ − uv₂ − k ∫ f dx
//   wrongF   common wrong antiderivatives, with why
//   domain   an x-interval where everything is defined (for checking answers)
//   def      (definite only) limits a, b; uv (the boundary term [uv]_a^b), rest (∫_a^b w dx, one round
//            only), value
//
// A family with needs: 'inv' (inverse trig) or 'bases' (exponentials and logarithms with bases
// other than e) is used for new problems only when that toggle is on. New families go at the
// end, so the problem codes of the others ("<mode>-<family#>-<seed>") still work.
//
// Every expression is E(mathjs_code, latex). Use log for ln and exp(x) for e^x in code.
// tests/templates.test.mjs checks every template for consistency: run it after any change.
import { Q, E, qtex, qs, qmul, qadd } from './q.js';

// ---------- writing expressions ----------

const x = E('x');
const one = E('1');
const xpow = (n) => (n === 0 ? one : n === 1 ? x : E(`x^(${n})`, `x^{${n}}`));
const ex = (a) => E(`exp(${a}*x)`, a === 1 ? 'e^{x}' : a === -1 ? 'e^{-x}' : `e^{${a}x}`);
const eNum = (a) => E(`exp(${a})`, a === 1 ? 'e' : `e^{${a}}`);
const trig = (fn, a) => E(`${fn}(${a}*x)`, a === 1 ? `\\${fn} x` : `\\${fn}(${a}x)`);
const kx = (a) => (a === 1 ? 'x' : `${a}x`);
// a · b, written side by side
const mul = (...fs) => E(fs.map((f) => `(${f.s})`).join('*'), fs.map((f) => f.tex).join(''));
// c · body, as a term: \frac{1}{2}x^{2}, -3e^{x}, 1 (body null: just the number)
function term(c, body = null) {
  if (body === null || body.s === '1') return E(qs(c), qtex(c));
  const t = c.q === 1 ? (c.p === 1 ? '' : c.p === -1 ? '-' : `${c.p}`) : `${c.p < 0 ? '-' : ''}\\frac{${Math.abs(c.p)}}{${c.q}}`;
  return E(c.p === 1 && c.q === 1 ? body.s : `${qs(c)}*(${body.s})`, t + body.tex);
}
// A sum of terms [[c, body], …], leaving out zeros: x^{2}e^{x} - 2xe^{x} + 2e^{x}
function lin(terms) {
  const ts = terms.filter(([c]) => c.p !== 0).map(([c, b]) => term(c, b));
  if (!ts.length) return E('0');
  return E(ts.map((t) => `(${t.s})`).join(' + '), ts.map((t, i) => (i === 0 ? t.tex : t.tex.startsWith('-') ? ` - ${t.tex.slice(1)}` : ` + ${t.tex}`)).join(''));
}
const neg = (c) => Q(-c.p, c.q);
// " + 3" or " - 3", for (x + 3)
const sg = (a) => (a < 0 ? `- ${-a}` : `+ ${a}`);
const lnTex = (inner) => `\\ln(${inner})`;

// Explanations used by several templates.
const constU = 'If $u$ is a constant, then $dv$ is the whole integrand, and finding $v$ is the problem you started with.';
const LIATE =
  'A good rule of thumb (LIATE): choose $u$ from the first kind of factor in this list that appears: <b>L</b>ogarithms, <b>I</b>nverse trigonometric functions, <b>A</b>lgebraic (powers of $x$), <b>T</b>rigonometric, <b>E</b>xponential. What’s left is $dv$.';
const raisesPower = (p) => `Then $v = \\int ${p}\\,dx$ has a higher power of $x$, and the new integral $\\int v\\,du$ is harder than the one you started with.`;
const wholeAsU = 'With $dv = dx$, $v = x$, and $v\\,du$ is $x$ times the derivative of the whole integrand: more complicated, not less.';

// Fill in uv and w for a round, and the default wrong answers.
function round(rd) {
  return { ...rd, uv: rd.uv || mul(rd.u, rd.v), bad: rd.bad || [] };
}
function problem(p) {
  p.rounds = p.rounds.map(round);
  p.wrongF = (p.wrongF || []).filter(Boolean);
  return p;
}
// The usual slips in putting it together, for one round (∫ f = uv − W: the terms of uv and
// of −W) or two (uv₁ − uv₂ + W).
function oneRoundWrong(uvTerms, minusWTerms) {
  return [
    { F: lin([...uvTerms, ...minusWTerms.map(([c, b]) => [neg(c), b])]), why: 'Check the sign: the formula is $\\int u\\,dv = uv - \\int v\\,du$, so subtract the second integral.' },
    { F: lin(minusWTerms), why: 'Don’t forget the $uv$ term: $\\int u\\,dv = uv - \\int v\\,du$.' },
  ];
}
function twoRoundWrong(uv1, uv2, W) {
  const n = (ts) => ts.map(([c, b]) => [neg(c), b]);
  return [
    {
      F: lin([...uv1, ...n(uv2), ...n(W)]),
      why: 'Distribute the minus sign: $uv - \\left(u_2v_2 - \\int v_2\\,du_2\\right) = uv - u_2v_2 + \\int v_2\\,du_2$.',
    },
    { F: lin([...uv1, ...uv2, ...W]), why: 'Check the signs: the second round is subtracted, $uv - \\left(u_2v_2 - \\int v_2\\,du_2\\right)$.' },
  ];
}

export const TEMPLATES = [
  {
    id: 'poly-exp',
    name: 'A linear function times an exponential',
    generate(r, def) {
      const a = def ? r.pick([1, 1, 2, -1]) : r.pick([1, 2, 3, -1, -2]);
      const c = def ? r.pick([0, 1, 2]) : r.pick([0, 0, 1, 2, 3, -1, -2]);
      const lin1 = c === 0 ? x : E(`x + (${c})`, `x ${sg(c)}`);
      const lin1P = c === 0 ? x : E(lin1.s, `(${lin1.tex})`);
      const e = ex(a);
      const ia = Q(1, a);
      const uvT = [[ia, mul(lin1P, e)]];
      const WT = [[Q(-1, a * a), e]];
      return problem({
        f: mul(lin1P, e),
        F: lin([...uvT, ...WT]),
        rounds: [
          {
            I: mul(lin1P, e),
            u: lin1,
            dv: e,
            du: one,
            v: term(ia, e),
            uv: term(ia, mul(lin1P, e)),
            w: term(ia, e),
            look: `The factor $${lin1.tex}$ gets simpler when you differentiate it, and $${e.tex}$ is just as easy to integrate. ${LIATE}`,
            bad: [
              { u: e, dv: lin1, why: raisesPower(lin1P.tex) },
              { u: mul(lin1P, e), dv: one, why: wholeAsU },
            ],
          },
        ],
        last: { w: term(ia, e), W: term(Q(1, a * a), e) },
        wrongF: oneRoundWrong(uvT, WT),
        domain: [-1, 1],
        // ∫_0^1: [uv]_0^1 = (1 + c)e^a/a − c/a, ∫_0^1 e^{ax}/a dx = (e^a − 1)/a²
        def: def && {
          a: E('0'),
          b: E('1'),
          uv: lin([[Q(1 + c, a), eNum(a)], [Q(-c, a)]]),
          rest: lin([[Q(1, a * a), eNum(a)], [Q(-1, a * a)]]),
          value: lin([[qadd(Q(1 + c, a), Q(-1, a * a)), eNum(a)], [qadd(Q(-c, a), Q(1, a * a))]]),
        },
      });
    },
  },

  {
    id: 'poly-trig',
    name: 'x times a sine or cosine',
    generate(r, def) {
      const a = def ? r.pick([1, 1, 2]) : r.pick([1, 2, 3, 4]);
      const fn = r.pick(['sin', 'cos']);
      const s = trig('sin', a);
      const co = trig('cos', a);
      const ia = Q(1, a);
      const ia2 = Q(1, a * a);
      // sin: v = −cos(ax)/a; cos: v = sin(ax)/a
      const isSin = fn === 'sin';
      const vT = isSin ? [neg(ia), co] : [ia, s];
      const uvT = [[vT[0], mul(x, vT[1])]];
      const WT = isSin ? [[ia2, s]] : [[ia2, co]]; // −W: −(−sin/a²) = sin/a²; −(−cos/a²)
      const W = isSin ? term(neg(ia2), s) : term(neg(ia2), co);
      const other = isSin ? 'cos' : 'sin';
      const dvFn = trig(fn, a);
      return problem({
        f: mul(x, dvFn),
        F: lin([...uvT, ...WT]),
        rounds: [
          {
            I: mul(x, dvFn),
            u: x,
            dv: dvFn,
            du: one,
            v: term(vT[0], vT[1]),
            uv: term(vT[0], mul(x, vT[1])),
            w: term(vT[0], vT[1]),
            look: `Differentiating $x$ gives $1$, and $${dvFn.tex}$ is easy to integrate. ${LIATE}`,
            bad: [
              { u: dvFn, dv: x, why: `Then $v = \\frac{1}{2}x^2$, and the new integral has $x^2$ times $\\${other}$: harder than the one you started with.` },
              { u: mul(x, dvFn), dv: one, why: wholeAsU },
            ],
          },
        ],
        last: { w: term(vT[0], vT[1]), W },
        wrongF: oneRoundWrong(uvT, WT),
        domain: [-1, 1],
        // sin: ∫_0^{π/a} = π/a² (the boundary term), rest 0; cos: ∫_0^{π/(2a)} = π/(2a²) − 1/a²
        def: def && (isSin
          ? { a: E('0'), b: E(`pi/${a}`, a === 1 ? '\\pi' : `\\frac{\\pi}{${a}}`), uv: term(ia2, E('pi', '\\pi')), rest: E('0'), value: term(ia2, E('pi', '\\pi')) }
          : {
              a: E('0'),
              b: E(`pi/${2 * a}`, `\\frac{\\pi}{${2 * a}}`),
              uv: term(Q(1, 2 * a * a), E('pi', '\\pi')),
              rest: E(qs(ia2), qtex(ia2)),
              value: lin([[Q(1, 2 * a * a), E('pi', '\\pi')], [neg(ia2)]]),
            }),
      });
    },
  },

  {
    id: 'power-log',
    name: 'A power of x times ln x',
    generate(r, def) {
      const n = r.pick([0, 1, 1, 2, 3, -2]);
      const m = n + 1;
      const lnx = E('log(x)', '\\ln x');
      const f = n === 0 ? lnx : n === -2 ? E('log(x)/x^2', '\\frac{\\ln x}{x^{2}}') : mul(xpow(n), lnx);
      // v = x^m/m, uv = x^m ln x/m, w = x^n/m, W = x^m/m²
      const v = n === -2 ? E('-1/x', '-\\frac{1}{x}') : term(Q(1, m), xpow(m));
      const uv = n === -2 ? E('-log(x)/x', '-\\frac{\\ln x}{x}') : n === 0 ? E('x*log(x)', 'x\\ln x') : term(Q(1, m), mul(xpow(m), lnx));
      const w = n === -2 ? E('-1/x^2', '-\\frac{1}{x^{2}}') : term(Q(1, m), xpow(n));
      const W = n === -2 ? E('1/x', '\\frac{1}{x}') : term(Q(1, m * m), xpow(m));
      const F = E(`(${uv.s}) - (${W.s})`, `${uv.tex} - ${W.tex}`);
      const em = eNum(m);
      const bad =
        n === 0
          ? [
              { u: one, dv: lnx, why: `${constU} Here $v = \\int \\ln x\\,dx$.` },
              { u: x, dv: E('log(x)/x', '\\frac{\\ln x}{x}'), why: 'That does give $u\\,dv = \\ln x\\,dx$, but $v = \\frac{1}{2}(\\ln x)^2$, and the new integral $\\int \\frac{1}{2}(\\ln x)^2\\,dx$ is harder.' },
            ]
          : [
              { u: n === -2 ? E('x^(-2)', 'x^{-2}') : xpow(n), dv: lnx, why: 'Then you need $v = \\int \\ln x\\,dx$, which takes integration by parts itself. Choose $u = \\ln x$: its derivative, $\\frac{1}{x}$, is simple.' },
              { u: f, dv: one, why: wholeAsU },
            ];
      return problem({
        f,
        F,
        rounds: [
          {
            I: f,
            u: lnx,
            dv: n === -2 ? E('x^(-2)', '\\frac{1}{x^{2}}') : xpow(n),
            du: E('1/x', '\\frac{1}{x}'),
            v,
            uv,
            w,
            look: n === 0
              ? 'There’s only one factor, $\\ln x$, so let $u = \\ln x$ and $dv = dx$. Differentiating $\\ln x$ gives $\\frac{1}{x}$, which is simple.'
              : `$\\ln x$ is hard to integrate but easy to differentiate. ${LIATE}`,
            bad,
          },
        ],
        last: { w, W },
        wrongF: [
          { F: E(`(${uv.s}) + (${W.s})`), why: 'Check the sign: the formula is $\\int u\\,dv = uv - \\int v\\,du$, so subtract the second integral.' },
          n !== -2 && n !== 0 && { F: E(`x^(${m})/${m}*(log(x) - 1)`), why: `Check $\\int v\\,du$: here it is $\\int ${w.tex}\\,dx = ${W.tex}$.` },
        ],
        domain: [0.5, 3],
        // ∫_1^e: [uv]_1^e = e^m/m, rest = (e^m − 1)/m², value = (n/m²)e^m + 1/m²
        def: def && {
          a: E('1'),
          b: E('e', 'e'),
          uv: term(Q(1, m), em),
          rest: lin([[Q(1, m * m), em], [Q(-1, m * m)]]),
          value: lin([[Q(n, m * m), em], [Q(1, m * m)]]),
        },
      });
    },
  },

  {
    id: 'inverse-trig',
    name: 'An inverse trigonometric function',
    needs: 'inv',
    generate(r, def) {
      const kind = r.pick(['atan', 'atan', 'asin']);
      if (kind === 'asin') {
        const u = E('asin(x)', '\\arcsin x');
        const sq = E('sqrt(1 - x^2)', '\\sqrt{1 - x^{2}}');
        const w = E('x/sqrt(1 - x^2)', '\\frac{x}{\\sqrt{1 - x^{2}}}');
        const W = E(`-(${sq.s})`, `-${sq.tex}`);
        return problem({
          f: u,
          F: E(`x*asin(x) + ${sq.s}`, `x\\arcsin x + ${sq.tex}`),
          rounds: [
            {
              I: u,
              u,
              dv: one,
              du: E('1/sqrt(1 - x^2)', '\\frac{1}{\\sqrt{1 - x^{2}}}'),
              v: x,
              uv: E('x*asin(x)', 'x\\arcsin x'),
              w,
              look: 'There’s only one factor, so let $u = \\arcsin x$ and $dv = dx$: the derivative of $\\arcsin x$ is an algebraic function.',
              bad: [
                { u: one, dv: u, why: `${constU} Here $v = \\int \\arcsin x\\,dx$.` },
                { u: x, dv: E('asin(x)/x', '\\frac{\\arcsin x}{x}'), why: 'That does give $u\\,dv = \\arcsin x\\,dx$, but there is no simple antiderivative of $\\frac{\\arcsin x}{x}$ to use as $v$.' },
              ],
            },
          ],
          last: { w, W, note: 'Substitute $t = 1 - x^2$, so $dt = -2x\\,dx$.' },
          wrongF: [{ F: E(`x*asin(x) - ${sq.s}`), why: 'Check $\\int \\frac{x}{\\sqrt{1 - x^2}}\\,dx$: with $t = 1 - x^2$ it is $-\\sqrt{1 - x^2}$, and that is subtracted.' }],
          domain: [-0.8, 0.8],
          // ∫_0^{1/2}: [x arcsin x] = π/12, rest = 1 − √3/2
          def: def && {
            a: E('0'),
            b: E('1/2', '\\frac{1}{2}'),
            uv: E('pi/12', '\\frac{\\pi}{12}'),
            rest: E('1 - sqrt(3)/2', '1 - \\frac{\\sqrt{3}}{2}'),
            value: E('pi/12 + sqrt(3)/2 - 1', '\\frac{\\pi}{12} + \\frac{\\sqrt{3}}{2} - 1'),
          },
        });
      }
      const a = r.pick([1, 1, 2, 3]);
      const a2 = a * a;
      const inner = E(`1 + ${a2}*x^2`, a2 === 1 ? '1 + x^{2}' : `1 + ${a2}x^{2}`);
      const u = E(`atan(${a}*x)`, a === 1 ? '\\arctan x' : `\\arctan(${a}x)`);
      const w = E(`${a}*x/(${inner.s})`, `\\frac{${kx(a)}}{${inner.tex}}`);
      const W = term(Q(1, 2 * a), E(`log(${inner.s})`, lnTex(inner.tex)));
      const uv = mul(x, u);
      return problem({
        f: u,
        F: E(`(${uv.s}) - (${W.s})`, `${uv.tex} - ${W.tex}`),
        rounds: [
          {
            I: u,
            u,
            dv: one,
            du: E(`${a}/(${inner.s})`, `\\frac{${a}}{${inner.tex}}`),
            v: x,
            uv,
            w,
            look: `There’s only one factor, so let $u = ${u.tex}$ and $dv = dx$: the derivative of $${u.tex}$ is a simple fraction.`,
            bad: [
              { u: one, dv: u, why: `${constU} Here $v = \\int ${u.tex}\\,dx$.` },
              { u: x, dv: E(`atan(${a}*x)/x`, `\\frac{${u.tex}}{x}`), why: `That does give $u\\,dv = ${u.tex}\\,dx$, but there is no simple antiderivative of $\\frac{${u.tex}}{x}$ to use as $v$.` },
            ],
          },
        ],
        last: { w, W, note: `Substitute $t = ${inner.tex}$, so $dt = ${2 * a2}x\\,dx$.` },
        wrongF: [
          { F: E(`(${uv.s}) + (${W.s})`), why: 'Check the sign: the formula is $\\int u\\,dv = uv - \\int v\\,du$, so subtract the second integral.' },
          { F: E(`(${uv.s}) - ${a}*log(${inner.s})`), why: `Check $\\int ${w.tex}\\,dx$: with $t = ${inner.tex}$, $dt = ${2 * a2}x\\,dx$, so it is $${W.tex}$.` },
        ],
        domain: [-1, 1],
        // ∫_0^{1/a}: [x arctan(ax)] = π/(4a), rest = ln 2/(2a)
        def: def && {
          a: E('0'),
          b: E(`1/${a}`, a === 1 ? '1' : `\\frac{1}{${a}}`),
          uv: E(`pi/${4 * a}`, `\\frac{\\pi}{${4 * a}}`),
          rest: E(`log(2)/${2 * a}`, `\\frac{\\ln 2}{${2 * a}}`),
          value: E(`pi/${4 * a} - log(2)/${2 * a}`, `\\frac{\\pi}{${4 * a}} - \\frac{\\ln 2}{${2 * a}}`),
        },
      });
    },
  },

  {
    id: 'x-sec2',
    name: 'x times sec²',
    generate(r, def) {
      const a = r.pick([1, 1, 2]);
      const ia = Q(1, a);
      const sec2 = E(`sec(${a}*x)^2`, a === 1 ? '\\sec^2 x' : `\\sec^2(${a}x)`);
      const tan = trig('tan', a);
      const lncos = E(`log(abs(cos(${a}*x)))`, a === 1 ? '\\ln|\\cos x|' : `\\ln|\\cos(${a}x)|`);
      const uv = term(ia, mul(x, tan));
      const W = term(Q(-1, a * a), lncos);
      return problem({
        f: mul(x, sec2),
        F: lin([[ia, mul(x, tan)], [Q(1, a * a), lncos]]),
        rounds: [
          {
            I: mul(x, sec2),
            u: x,
            dv: sec2,
            du: one,
            v: term(ia, tan),
            uv,
            w: term(ia, tan),
            look: `Differentiating $x$ gives $1$, and $${sec2.tex}$ has a simple antiderivative. ${LIATE}`,
            bad: [
              { u: sec2, dv: x, why: 'Then $v = \\frac{1}{2}x^2$, and $du$ involves $\\sec^2$ times $\\tan$: the new integral is harder.' },
              { u: mul(x, sec2), dv: one, why: wholeAsU },
            ],
          },
        ],
        last: { w: term(ia, tan), W, note: `$\\int \\tan t\\,dt = -\\ln|\\cos t| + C$.` },
        wrongF: [
          { F: lin([[ia, mul(x, tan)], [Q(-1, a * a), lncos]]), why: `Check the sign: $\\int \\tan t\\,dt = -\\ln|\\cos t| + C$, and that integral is subtracted.` },
          { F: lin([[ia, mul(x, tan)], [Q(-1, a * a), E(`sec(${a}*x)^2`)]]), why: 'That subtracts the derivative of $\\tan$, not its integral: $\\int \\tan t\\,dt = -\\ln|\\cos t| + C$.' },
        ],
        domain: [-0.6 / a, 0.6 / a],
        // ∫_0^{π/(4a)}: [uv] = π/(4a²), rest = ln 2/(2a²)
        def: def && {
          a: E('0'),
          b: E(`pi/${4 * a}`, `\\frac{\\pi}{${4 * a}}`),
          uv: E(`pi/${4 * a * a}`, `\\frac{\\pi}{${4 * a * a}}`),
          rest: E(`log(2)/${2 * a * a}`, `\\frac{\\ln 2}{${2 * a * a}}`),
          value: E(`pi/${4 * a * a} - log(2)/${2 * a * a}`, `\\frac{\\pi}{${4 * a * a}} - \\frac{\\ln 2}{${2 * a * a}}`),
        },
      });
    },
  },

  {
    id: 'x-power',
    name: 'x times a power of a linear function',
    generate(r, def) {
      const c = def ? r.pick([1, 2, -1]) : r.pick([1, 2, 3, -1, -2, -3]);
      const n = def ? r.int(2, 4) : r.int(3, 6);
      const lin1 = E(`x + (${c})`, `x ${sg(c)}`);
      const P = (k) => E(`(${lin1.s})^(${k})`, `(${lin1.tex})^{${k}}`);
      const m = n + 1;
      const uv = term(Q(1, m), mul(x, P(m)));
      const W = term(Q(1, m * (m + 1)), P(m + 1));
      return problem({
        f: mul(x, P(n)),
        F: lin([[Q(1, m), mul(x, P(m))], [Q(-1, m * (m + 1)), P(m + 1)]]),
        rounds: [
          {
            I: mul(x, P(n)),
            u: x,
            dv: P(n),
            du: one,
            v: term(Q(1, m), P(m)),
            uv,
            w: term(Q(1, m), P(m)),
            look: `Differentiating $x$ gives $1$, and $${P(n).tex}$ is easy to integrate. ${LIATE}`,
            bad: [
              { u: P(n), dv: x, why: `Then $v = \\frac{1}{2}x^2$ and $du = ${n}(${lin1.tex})^{${n - 1}}\\,dx$: the new integral has a higher power of $x$, so it is no simpler.` },
              { u: mul(x, P(n)), dv: one, why: wholeAsU },
            ],
          },
        ],
        last: { w: term(Q(1, m), P(m)), W, note: `This one can also be done by substitution, with $t = ${lin1.tex}$.` },
        wrongF: oneRoundWrong([[Q(1, m), mul(x, P(m))]], [[Q(-1, m * (m + 1)), P(m + 1)]]),
        domain: [-1, 1],
        // ∫_0^1: [uv] = (1 + c)^m/m, rest = ((1 + c)^{m+1} − c^{m+1})/(m(m + 1))
        def: def && (() => {
          const B = Q((1 + c) ** m, m);
          const R = Q((1 + c) ** (m + 1) - c ** (m + 1), m * (m + 1));
          const V = qadd(B, neg(R));
          return { a: E('0'), b: E('1'), uv: E(qs(B), qtex(B)), rest: E(qs(R), qtex(R)), value: E(qs(V), qtex(V)) };
        })(),
      });
    },
  },

  {
    id: 'poly2-exp',
    name: 'x² times an exponential (twice)',
    generate(r, def) {
      const a = def ? r.pick([1, -1]) : r.pick([1, 2, -1, 3]);
      const e = ex(a);
      const x2 = xpow(2);
      const ia = Q(1, a);
      const uv1 = [[ia, mul(x2, e)]];
      const uv2 = [[Q(2, a * a), mul(x, e)]];
      const Wt = [[Q(2, a * a * a), e]];
      return problem({
        f: mul(x2, e),
        F: lin([...uv1, [Q(-2, a * a), mul(x, e)], ...Wt]),
        rounds: [
          {
            I: mul(x2, e),
            u: x2,
            dv: e,
            du: E('2*x', '2x'),
            v: term(ia, e),
            uv: term(ia, mul(x2, e)),
            w: term(Q(2, a), mul(x, e)),
            look: `Differentiating $x^2$ lowers the power, and $${e.tex}$ is just as easy to integrate. ${LIATE}`,
            bad: [
              { u: e, dv: x2, why: raisesPower('x^2') },
              { u: mul(x2, e), dv: one, why: wholeAsU },
            ],
          },
          {
            I: term(Q(2, a), mul(x, e)),
            u: x,
            dv: term(Q(2, a), e),
            du: one,
            v: term(Q(2, a * a), e),
            uv: term(Q(2, a * a), mul(x, e)),
            w: term(Q(2, a * a), e),
            look: `The new integral has $x$ times $${e.tex}$: use parts again, with $u = x$, the power of $x$ that’s left.`,
            bad: [{ u: e, dv: x, undo: true, why: `That undoes the first round: you would get back $\\int x^2${e.tex}\\,dx$. Choose the same kind of $u$ as before: the power of $x$.` }],
          },
        ],
        last: { w: term(Q(2, a * a), e), W: term(Q(2, a * a * a), e) },
        wrongF: twoRoundWrong(uv1, uv2, Wt),
        domain: [-1, 1],
        // ∫_0^1 (on your own only): e^a(1/a − 2/a² + 2/a³) − 2/a³
        def: def && {
          a: E('0'),
          b: E('1'),
          value: lin([[qadd(qadd(ia, Q(-2, a * a)), Q(2, a * a * a)), eNum(a)], [Q(-2, a * a * a)]]),
        },
      });
    },
  },

  {
    id: 'poly2-trig',
    name: 'x² times a sine or cosine (twice)',
    generate(r, def) {
      const a = def ? 1 : r.pick([1, 1, 2, 3]);
      const fn = r.pick(['sin', 'cos']);
      const isSin = fn === 'sin';
      const s = trig('sin', a);
      const co = trig('cos', a);
      const x2 = xpow(2);
      const ia = Q(1, a);
      const c2 = Q(2, a); // 2/a
      const c3 = Q(2, a * a); // 2/a²
      const c4 = Q(2, a * a * a); // 2/a³
      const dvFn = isSin ? s : co;
      // sin: v = −cos/a, w₁ = −(2/a) x cos; round 2: dv = −(2/a)cos, v = −(2/a²) sin, w₂ = −(2/a²) sin, W = (2/a³) cos
      // cos: v = sin/a, w₁ = (2/a) x sin; round 2: dv = (2/a) sin, v = −(2/a²) cos, w₂ = −(2/a²) cos, W = −(2/a³) sin
      const r1 = isSin
        ? { v: term(neg(ia), co), uv: term(neg(ia), mul(x2, co)), w: term(neg(c2), mul(x, co)) }
        : { v: term(ia, s), uv: term(ia, mul(x2, s)), w: term(c2, mul(x, s)) };
      const r2 = isSin
        ? { dv: term(neg(c2), co), v: term(neg(c3), s), uv: term(neg(c3), mul(x, s)), w: term(neg(c3), s), W: term(c4, co) }
        : { dv: term(c2, s), v: term(neg(c3), co), uv: term(neg(c3), mul(x, co)), w: term(neg(c3), co), W: term(neg(c4), s) };
      const uv1 = isSin ? [[neg(ia), mul(x2, co)]] : [[ia, mul(x2, s)]];
      const uv2 = isSin ? [[neg(c3), mul(x, s)]] : [[neg(c3), mul(x, co)]];
      const Wt = isSin ? [[c4, co]] : [[neg(c4), s]];
      const n = (ts) => ts.map(([c, b]) => [neg(c), b]);
      return problem({
        f: mul(x2, dvFn),
        F: lin([...uv1, ...n(uv2), ...Wt]),
        rounds: [
          {
            I: mul(x2, dvFn),
            u: x2,
            dv: dvFn,
            du: E('2*x', '2x'),
            ...r1,
            look: `Differentiating $x^2$ lowers the power, and $${dvFn.tex}$ is easy to integrate. ${LIATE}`,
            bad: [
              { u: dvFn, dv: x2, why: raisesPower('x^2') },
              { u: mul(x2, dvFn), dv: one, why: wholeAsU },
            ],
          },
          {
            I: r1.w,
            u: x,
            du: one,
            ...r2,
            look: 'The new integral has $x$ times a sine or cosine: use parts again, with $u = x$, the power of $x$ that’s left.',
            bad: [{ u: isSin ? co : s, dv: x, undo: true, why: 'That undoes the first round: you would get back the integral you started with. Choose the same kind of $u$ as before: the power of $x$.' }],
          },
        ],
        last: { w: r2.w, W: r2.W },
        wrongF: twoRoundWrong(uv1, uv2, Wt),
        domain: [-1, 1],
        // a = 1 (on your own only). sin: ∫_0^π = π² − 4; cos: ∫_0^{π/2} = π²/4 − 2
        def: def && (isSin
          ? { a: E('0'), b: E('pi', '\\pi'), value: E('pi^2 - 4', '\\pi^2 - 4') }
          : { a: E('0'), b: E('pi/2', '\\frac{\\pi}{2}'), value: E('pi^2/4 - 2', '\\frac{\\pi^2}{4} - 2') }),
      });
    },
  },

  {
    id: 'exp-trig',
    name: 'An exponential times a sine or cosine (the integral comes back)',
    generate(r) {
      const a = r.pick([1, 1, 2, -1, 3]);
      const b = r.pick([1, 2, 3].filter((t) => t !== a));
      const fn = r.pick(['sin', 'cos']);
      const isSin = fn === 'sin';
      const e = ex(a);
      const s = trig('sin', b);
      const co = trig('cos', b);
      const ba = Q(b, a);
      const ba2 = Q(b, a * a);
      const k = Q(b * b, a * a);
      const den = a * a + b * b;
      const dvFn = isSin ? s : co;
      const ia = Q(1, a);
      // sin: u = sin, du = b cos, v = e/a, w₁ = (b/a) e cos; round 2: u = cos, du = −b sin, dv = (b/a)e, v = (b/a²)e, w₂ = −(b²/a²) e sin
      // cos: u = cos, du = −b sin, v = e/a, w₁ = −(b/a) e sin; round 2: u = sin, du = b cos, dv = −(b/a)e, v = −(b/a²)e, w₂ = −(b²/a²) e cos
      const r1 = isSin
        ? { u: s, du: term(Q(b), co), v: term(ia, e), uv: term(ia, mul(e, s)), w: term(ba, mul(e, co)) }
        : { u: co, du: term(Q(-b), s), v: term(ia, e), uv: term(ia, mul(e, co)), w: term(neg(ba), mul(e, s)) };
      const r2 = isSin
        ? { u: co, du: term(Q(-b), s), dv: term(ba, e), v: term(ba2, e), uv: term(ba2, mul(e, co)), w: term(neg(k), mul(e, s)) }
        : { u: s, du: term(Q(b), co), dv: term(neg(ba), e), v: term(neg(ba2), e), uv: term(neg(ba2), mul(e, s)), w: term(neg(k), mul(e, co)) };
      // ∫ f = uv₁ − uv₂ − k ∫ f, so ∫ f = (uv₁ − uv₂)/(1 + k) = e^{ax}(a sin − b cos)/(a² + b²) or e^{ax}(a cos + b sin)/(a² + b²)
      const F = isSin
        ? lin([[Q(a, den), mul(e, s)], [Q(-b, den), mul(e, co)]])
        : lin([[Q(a, den), mul(e, co)], [Q(b, den), mul(e, s)]]);
      const notSolved = isSin
        ? lin([[ia, mul(e, s)], [neg(ba2), mul(e, co)]])
        : lin([[ia, mul(e, co)], [ba2, mul(e, s)]]);
      const wrongDen = a * a - b * b;
      return problem({
        f: mul(e, dvFn),
        F,
        rounds: [
          {
            I: mul(e, dvFn),
            dv: e,
            ...r1,
            look: `Either choice works here, as long as you make the same kind of choice both times. These steps use $u = ${dvFn.tex}$ and $dv = ${e.tex}\\,dx$.`,
            alt: { u: e, why: `That works too, as long as you choose $u$ the same way in both rounds. These steps use $u = ${dvFn.tex}$, so enter that.` },
            bad: [{ u: mul(e, dvFn), dv: one, why: wholeAsU }],
          },
          {
            I: r1.w,
            ...r2,
            look: `The new integral has $${e.tex}$ times a ${isSin ? 'cosine' : 'sine'}. Use parts again, choosing $u$ the same way as in round 1: the trigonometric factor.`,
            bad: [{ u: e, dv: isSin ? co : s, undo: true, why: 'That undoes the first round: you would get back $\\int f\\,dx = \\int f\\,dx$, which is true but no help. Choose the same kind of $u$ as in round 1: the trigonometric factor.' }],
          },
        ],
        boom: { k },
        wrongF: [
          { F: notSolved, why: 'The integral you started with is still on the right side. Move it to the left side, then divide.' },
          wrongDen !== 0 && {
            F: isSin
              ? lin([[Q(a, wrongDen), mul(e, s)], [Q(-b, wrongDen), mul(e, co)]])
              : lin([[Q(a, wrongDen), mul(e, co)], [Q(b, wrongDen), mul(e, s)]]),
            why: `Check the sign when you move the integral over: $\\int f\\,dx + ${qtex(k)}\\int f\\,dx = \\left(1 + ${qtex(k)}\\right)\\int f\\,dx$.`,
          },
        ],
        domain: [-1, 1],
      });
    },
  },

  // ---------- other bases (the "Other bases" toggle) ----------

  {
    id: 'x-base-exp',
    name: 'A linear function times an exponential with another base',
    needs: 'bases',
    generate(r, def) {
      const a = def ? r.pick([2, 3]) : r.pick([2, 3, 5, 10]);
      const c = def ? r.pick([0, 1, 2]) : r.pick([0, 0, 1, 2, 3, -1, -2]);
      const lnA = `\\ln ${a}`;
      const lin1 = c === 0 ? x : E(`x + (${c})`, `x ${sg(c)}`);
      const lin1P = c === 0 ? x : E(lin1.s, `(${lin1.tex})`);
      const ax = E(`${a}^x`, `${a}^{x}`);
      const f = E(`(${lin1.s})*${a}^x`, `${lin1P.tex}\\cdot ${a}^{x}`);
      const v = E(`${a}^x/log(${a})`, `\\frac{${a}^{x}}{${lnA}}`);
      const uv = E(`(${lin1.s})*${a}^x/log(${a})`, `\\frac{${lin1P.tex}\\cdot ${a}^{x}}{${lnA}}`);
      const W = E(`${a}^x/log(${a})^2`, `\\frac{${a}^{x}}{(${lnA})^{2}}`);
      const F = E(`(${uv.s}) - (${W.s})`, `${uv.tex} - ${W.tex}`);
      const sign = 'Check the sign: the formula is $\\int u\\,dv = uv - \\int v\\,du$, so subtract the second integral.';
      // ∫_0^1: [uv]_0^1 = ((1 + c)a − c)/ln a, ∫_0^1 a^x/ln a dx = (a − 1)/(ln a)²
      const B = (1 + c) * a - c;
      const uvD = E(`${B}/log(${a})`, `\\frac{${B}}{${lnA}}`);
      const rest = E(`${a - 1}/log(${a})^2`, `\\frac{${a - 1}}{(${lnA})^{2}}`);
      return problem({
        f,
        F,
        rounds: [
          {
            I: f,
            u: lin1,
            dv: ax,
            du: one,
            v,
            uv,
            w: v,
            look: `The factor $${lin1.tex}$ gets simpler when you differentiate it, and $${a}^x$ is easy to integrate: $\\int ${a}^x\\,dx = \\frac{${a}^x}{${lnA}} + C$. ${LIATE}`,
            bad: [
              { u: ax, dv: lin1, why: raisesPower(lin1P.tex) },
              { u: f, dv: one, why: wholeAsU },
            ],
          },
        ],
        last: { w: v, W, note: `$\\int ${a}^x\\,dx = \\frac{${a}^x}{${lnA}}$, and $\\frac{1}{${lnA}}$ is a constant.` },
        wrongF: [
          { F: E(`(${uv.s}) + (${W.s})`), why: sign },
          { F: E(`-(${W.s})`), why: 'Don’t forget the $uv$ term: $\\int u\\,dv = uv - \\int v\\,du$.' },
          {
            F: E(`(${uv.s}) - (${v.s})`),
            why: `Check $\\int v\\,du$: integrating $\\frac{${a}^x}{${lnA}}$ divides by $${lnA}$ again, so it is $\\frac{${a}^x}{(${lnA})^2}$.`,
          },
          {
            F: E(`(${lin1.s})*${a}^x - ${a}^x`),
            why: `Check $v$: $\\int ${a}^x\\,dx = \\frac{${a}^x}{${lnA}}$, not $${a}^x$. Only $e^x$ is its own antiderivative.`,
          },
        ],
        domain: [-1, 1],
        def: def && {
          a: E('0'),
          b: E('1'),
          uv: uvD,
          rest,
          value: E(`(${uvD.s}) - (${rest.s})`, `${uvD.tex} - ${rest.tex}`),
        },
      });
    },
  },

  {
    id: 'power-base-log',
    name: 'A power of x times a logarithm with another base',
    needs: 'bases',
    generate(r, def) {
      const a = def ? r.pick([2, 3]) : r.pick([2, 3, 5, 10]);
      const n = r.pick([0, 1, 1, 2, 3]);
      const m = n + 1;
      const lnA = `\\ln ${a}`;
      const L = E(`logb(${a}, x)`, `\\log_{${a}} x`);
      const f = n === 0 ? L : E(`x^(${n})*logb(${a}, x)`, `${xpow(n).tex}\\log_{${a}} x`);
      const v = term(Q(1, m), xpow(m));
      const uv = n === 0 ? E(`x*logb(${a}, x)`, `x\\log_{${a}} x`) : term(Q(1, m), E(`x^(${m})*logb(${a}, x)`, `x^{${m}}\\log_{${a}} x`));
      // w = x^n/(m ln a), W = x^m/(m² ln a)
      const den = (k) => `${k === 1 ? '' : k}${lnA}`;
      const w = E(`x^(${n})/(${m}*log(${a}))`, `\\frac{${n === 0 ? 1 : xpow(n).tex}}{${den(m)}}`);
      const W = E(`x^(${m})/(${m * m}*log(${a}))`, `\\frac{${xpow(m).tex}}{${den(m * m)}}`);
      const F = E(`(${uv.s}) - (${W.s})`, `${uv.tex} - ${W.tex}`);
      const bad =
        n === 0
          ? [
              { u: one, dv: L, why: `${constU} Here $v = \\int \\log_{${a}} x\\,dx$.` },
              {
                u: x,
                dv: E(`logb(${a}, x)/x`, `\\frac{\\log_{${a}} x}{x}`),
                why: `That does give $u\\,dv = \\log_{${a}} x\\,dx$, but $v = \\frac{${lnA}}{2}(\\log_{${a}} x)^2$, and the new integral is harder.`,
              },
            ]
          : [
              {
                u: xpow(n),
                dv: L,
                why: `Then you need $v = \\int \\log_{${a}} x\\,dx$, which takes integration by parts itself. Choose $u = \\log_{${a}} x$: its derivative, $\\frac{1}{x ${lnA}}$, is simple.`,
              },
              { u: f, dv: one, why: wholeAsU },
            ];
      // ∫_1^a: log_a a = 1 and log_a 1 = 0, so [uv]_1^a = a^m/m, rest = (a^m − 1)/(m² ln a)
      const uvD = term(Q(a ** m, m));
      const rc = Q(a ** m - 1, m * m);
      const rest = E(`${a ** m - 1}/(${m * m}*log(${a}))`, `\\frac{${rc.p}}{${den(rc.q)}}`);
      return problem({
        f,
        F,
        rounds: [
          {
            I: f,
            u: L,
            dv: xpow(n),
            du: E(`1/(x*log(${a}))`, `\\frac{1}{x ${lnA}}`),
            v,
            uv,
            w,
            look:
              n === 0
                ? `There’s only one factor, $\\log_{${a}} x$, so let $u = \\log_{${a}} x$ and $dv = dx$. Its derivative, $\\frac{1}{x ${lnA}}$, is simple.`
                : `$\\log_{${a}} x$ is hard to integrate but easy to differentiate. ${LIATE}`,
            bad,
          },
        ],
        last: { w, W, note: `$\\frac{1}{${den(m)}}$ is a constant.` },
        wrongF: [
          { F: E(`(${uv.s}) + (${W.s})`), why: 'Check the sign: the formula is $\\int u\\,dv = uv - \\int v\\,du$, so subtract the second integral.' },
          {
            F: E(`(${uv.s}) - x^(${m})/${m * m}`),
            why: `Check $du$: the derivative of $\\log_{${a}} x$ is $\\frac{1}{x ${lnA}}$, so $\\int v\\,du$ has a factor of $\\frac{1}{${lnA}}$.`,
          },
          { F: E(`-(${W.s})`), why: 'Don’t forget the $uv$ term: $\\int u\\,dv = uv - \\int v\\,du$.' },
        ],
        domain: [0.5, 3],
        def: def && {
          a: E('1'),
          b: E(`${a}`),
          uv: uvD,
          rest,
          value: E(`(${uvD.s}) - (${rest.s})`, `${uvD.tex} - ${rest.tex}`),
        },
      });
    },
  },
];

export const RULES = [
  '\\int u\\,dv = uv - \\int v\\,du',
  '\\int x^n\\,dx = \\frac{x^{n+1}}{n+1} + C \\quad (n \\ne -1)',
  '\\int e^{ax}\\,dx = \\frac{1}{a}e^{ax} + C',
  '\\int \\sin(ax)\\,dx = -\\frac{1}{a}\\cos(ax) + C',
  '\\int \\cos(ax)\\,dx = \\frac{1}{a}\\sin(ax) + C',
  '\\int \\sec^2(ax)\\,dx = \\frac{1}{a}\\tan(ax) + C',
  '\\int \\frac{1}{x}\\,dx = \\ln|x| + C',
];
// Shown with the basic integrals only when their toggle is on.
export const RULE_GROUPS = {
  inv: ['\\frac{d}{dx}\\arctan x = \\frac{1}{1 + x^2}', '\\frac{d}{dx}\\arcsin x = \\frac{1}{\\sqrt{1 - x^2}}'],
  bases: ['\\int a^x\\,dx = \\frac{a^x}{\\ln a} + C', '\\frac{d}{dx}\\log_a x = \\frac{1}{x\\ln a}'],
};
