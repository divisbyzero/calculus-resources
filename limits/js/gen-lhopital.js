// L'Hôpital's rule: quotients that give 0/0 or ∞/∞ (some more than once), quotients that
// aren't indeterminate at all (where the rule gives the wrong answer), and, with the switch,
// the other indeterminate forms: 0·∞, ∞ − ∞, 1^∞, 0^0 and ∞^0.
import { Q } from './q.js';
import { checkValue, readExpr, combine, qv, iv, num, INF, msg, result, correct, wrong, sameFn } from './check.js';
import { frac, limTex, row, cx, weighted, valueStep } from './common.js';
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
const expT = (a) => (a === 1 ? 'e^x' : `e^{${cx(a)}}`);
const LH = "\\overset{\\text{L’H}}{=}";
const FORM = { zz: '\\frac{0}{0}', ii: '\\frac{\\infty}{\\infty}' };
const FORM_WORDS = { zz: '$\\frac{0}{0}$', ii: '$\\frac{\\pm\\infty}{\\pm\\infty}$' };
const factorial = (n) => (n <= 1 ? 1 : n * factorial(n - 1));
const pow = (n) => (n === 1 ? 'x' : `x^{${n}}`);
const powCode = (n) => (n === 1 ? 'x' : `x^${n}`);
const coefPow = (c, n) => (n === 0 ? `${c}` : `${c === 1 ? '' : c}${pow(n)}`);

// ---------- quotients ----------
// { at, atNum, side, f: [[tex, code]], g: [[tex, code]], forms: ['zz' | 'ii' | 'none'],
//   ends: [[top, bottom]] (what they go to, LaTeX), last (the last quotient, evaluated), value,
//   lhWrong (for 'none': what the rule would give), pts }
function quotient(r) {
  const kind = weighted(r, [[14, 'exp'], [8, 'expsin'], [9, 'ln1'], [9, 'lnx'], [9, 'powers'], [10, 'cos'], [7, 'exp2'], [10, 'poly-exp'], [8, 'ln-pow'], [5, 'cubic'], [5, 'sinh'], [16, 'none']]);
  const near0 = [0.11, -0.13, 0.23, -0.27, 0.37, -0.41];
  const near1 = [1.11, 0.87, 1.23, 0.77, 1.37, 0.66];
  const big = [1.7, 2.9, 4.3, 6.1, 8.2];
  switch (kind) {
    case 'exp': {
      const a = r.pick([1, 2, 3, 4, -2, -3]);
      const b = r.pick([1, 2, 3, 5]);
      return {
        at: '0', atNum: 0, side: '',
        f: [[`${expT(a)} - 1`, `exp(${a}*x) - 1`], [`${a === 1 ? '' : a}${expT(a)}`, `${a}*exp(${a}*x)`]],
        g: [[cx(b), `${b}*x`], [`${b}`, `${b} + 0*x`]],
        forms: ['zz'], ends: [['e^0 - 1 = 0', '0']],
        last: frac(`${a === 1 ? '' : a}e^0`, b), value: qv(Q(a, b)), pts: near0,
      };
    }
    case 'expsin': {
      const a = r.pick([1, 2, 3, -2]);
      const b = r.pick([2, 3, 4, 5]);
      return {
        at: '0', atNum: 0, side: '',
        f: [[`${expT(a)} - 1`, `exp(${a}*x) - 1`], [`${a === 1 ? '' : a}${expT(a)}`, `${a}*exp(${a}*x)`]],
        g: [[`\\sin(${cx(b)})`, `sin(${b}*x)`], [`${b}\\cos(${cx(b)})`, `${b}*cos(${b}*x)`]],
        forms: ['zz'], ends: [['e^0 - 1 = 0', '\\sin 0 = 0']],
        last: frac(`${a === 1 ? '' : a}e^0`, `${b}\\cos 0`), value: qv(Q(a, b)), pts: near0,
      };
    }
    case 'ln1': {
      const a = r.pick([1, 2, 3, 4]);
      const b = r.pick([1, 2, 3, 5]);
      return {
        at: '0', atNum: 0, side: '',
        f: [[`\\ln(1 + ${cx(a)})`, `log(1 + ${a}*x)`], [frac(a, `1 + ${cx(a)}`), `${a}/(1 + ${a}*x)`]],
        g: [[cx(b), `${b}*x`], [`${b}`, `${b} + 0*x`]],
        forms: ['zz'], ends: [['\\ln 1 = 0', '0']],
        last: frac(frac(a, '1 + 0'), b), value: qv(Q(a, b)), pts: near0.map((x) => x / a),
      };
    }
    case 'lnx': {
      const n = r.pick([1, 2, 3, 4]);
      return {
        at: '1', atNum: 1, side: '',
        f: [['\\ln x', 'log(x)'], ['\\frac{1}{x}', '1/x']],
        g: [[`${pow(n)} - 1`, `${powCode(n)} - 1`], [coefPow(n, n - 1), `${n}*x^${n - 1}`]],
        forms: ['zz'], ends: [['\\ln 1 = 0', `1${n === 1 ? '' : `^${n}`} - 1 = 0`]],
        last: frac('1/1', `${n}${n > 1 ? `(1)${n > 2 ? `^${n - 1}` : ''}` : ''}`), value: qv(Q(1, n)), pts: near1,
      };
    }
    case 'powers': {
      const n = r.pick([2, 3, 4, 5, 6]);
      let m;
      do m = r.pick([2, 3, 4, 5, 7]);
      while (m === n);
      return {
        at: '1', atNum: 1, side: '',
        f: [[`${pow(n)} - 1`, `${powCode(n)} - 1`], [coefPow(n, n - 1), `${n}*x^${n - 1}`]],
        g: [[`${pow(m)} - 1`, `${powCode(m)} - 1`], [coefPow(m, m - 1), `${m}*x^${m - 1}`]],
        forms: ['zz'], ends: [['1 - 1 = 0', '1 - 1 = 0']],
        last: frac(`${n}(1)`, `${m}(1)`), value: qv(Q(n, m)), pts: near1,
      };
    }
    case 'cos': {
      const a = r.pick([1, 2, 3, 4]);
      const c = (k) => (a === 1 ? '' : k);
      return {
        at: '0', atNum: 0, side: '',
        f: [[`1 - \\cos ${a === 1 ? 'x' : `(${cx(a)})`}`, `1 - cos(${a}*x)`], [`${c(a)}\\sin${a === 1 ? ' x' : `(${cx(a)})`}`, `${a}*sin(${a}*x)`], [`${c(a * a)}\\cos${a === 1 ? ' x' : `(${cx(a)})`}`, `${a * a}*cos(${a}*x)`]],
        g: [['x^2', 'x^2'], ['2x', '2*x'], ['2', '2 + 0*x']],
        forms: ['zz', 'zz'], ends: [['1 - \\cos 0 = 0', '0'], [`${c(a)}\\sin 0 = 0`, '0']],
        last: frac(`${c(a * a)}\\cos 0`, 2), value: qv(Q(a * a, 2)), pts: near0,
      };
    }
    case 'exp2': {
      const a = r.pick([1, 2, 3]);
      const c = (k) => (a === 1 ? '' : k);
      return {
        at: '0', atNum: 0, side: '',
        f: [[`${expT(a)} - 1 - ${cx(a)}`, `exp(${a}*x) - 1 - ${a}*x`], [`${c(a)}${expT(a)} - ${a}`, `${a}*exp(${a}*x) - ${a}`], [`${c(a * a)}${expT(a)}`, `${a * a}*exp(${a}*x)`]],
        g: [['x^2', 'x^2'], ['2x', '2*x'], ['2', '2 + 0*x']],
        forms: ['zz', 'zz'], ends: [['e^0 - 1 - 0 = 0', '0'], [`${c(a)}e^0 - ${a} = 0`, '0']],
        last: frac(`${c(a * a)}e^0`, 2), value: qv(Q(a * a, 2)), pts: near0,
      };
    }
    case 'poly-exp': {
      const n = r.pick([1, 2, 3]);
      const flip = r.next() < 0.3;
      const f = [];
      const g = [];
      for (let k = 0; k <= n; k++) {
        const c = factorial(n) / factorial(n - k);
        f.push([coefPow(c, n - k), n - k === 0 ? `${c} + 0*x` : `${c}*x^${n - k}`]);
        g.push(['e^x', 'exp(x)']);
      }
      const forms = Array(n).fill('ii');
      const ends = Array(n).fill(['\\infty', '\\infty']);
      if (flip) {
        return {
          at: '\\infty', atNum: Infinity, side: '',
          f: g, g: f, forms, ends,
          last: `${frac('e^x', factorial(n))} \\to \\infty`, value: INF, pts: big,
          lastWords: `The denominator is the constant $${factorial(n)}$ and the numerator grows without bound.`,
        };
      }
      return {
        at: '\\infty', atNum: Infinity, side: '',
        f, g, forms, ends,
        last: `${frac(factorial(n), 'e^x')} \\to 0`, value: iv(0), pts: big,
        lastWords: `The numerator is the constant $${factorial(n)}$ and the denominator grows without bound.`,
      };
    }
    case 'ln-pow': {
      const p = r.pick([1, 2, 3, 'half']);
      if (p === 'half') {
        return {
          at: '\\infty', atNum: Infinity, side: '',
          f: [['\\ln x', 'log(x)'], ['\\frac{1}{x}', '1/x']],
          g: [['\\sqrt{x}', 'sqrt(x)'], ['\\frac{1}{2\\sqrt{x}}', '1/(2*sqrt(x))']],
          forms: ['ii'], ends: [['\\infty', '\\infty']],
          last: `${frac('2\\sqrt{x}', 'x')} = ${frac(2, '\\sqrt{x}')} \\to 0`, value: iv(0), pts: big,
          lastWords: 'Simplify the quotient first.',
        };
      }
      return {
        at: '\\infty', atNum: Infinity, side: '',
        f: [['\\ln x', 'log(x)'], ['\\frac{1}{x}', '1/x']],
        g: [[pow(p), powCode(p)], [coefPow(p, p - 1), p === 1 ? '1 + 0*x' : `${p}*x^${p - 1}`]],
        forms: ['ii'], ends: [['\\infty', '\\infty']],
        last: `${p === 1 ? '\\frac{1}{x}' : frac(1, `${p}x^{${p}}`)} \\to 0`, value: iv(0), pts: big,
        lastWords: 'Simplify the quotient first.',
      };
    }
    case 'cubic':
      return {
        at: '0', atNum: 0, side: '',
        f: [['x - \\sin x', 'x - sin(x)'], ['1 - \\cos x', '1 - cos(x)'], ['\\sin x', 'sin(x)'], ['\\cos x', 'cos(x)']],
        g: [['x^3', 'x^3'], ['3x^2', '3*x^2'], ['6x', '6*x'], ['6', '6 + 0*x']],
        forms: ['zz', 'zz', 'zz'], ends: [['0 - \\sin 0 = 0', '0'], ['1 - \\cos 0 = 0', '0'], ['\\sin 0 = 0', '0']],
        last: frac('\\cos 0', 6), value: qv(Q(1, 6)), pts: near0.map((x) => x * 3),
      };
    case 'sinh':
      return {
        at: '0', atNum: 0, side: '',
        f: [['e^x - e^{-x}', 'exp(x) - exp(-x)'], ['e^x + e^{-x}', 'exp(x) + exp(-x)']],
        g: [['\\sin x', 'sin(x)'], ['\\cos x', 'cos(x)']],
        forms: ['zz'], ends: [['e^0 - e^0 = 0', '\\sin 0 = 0']],
        last: frac('e^0 + e^0', '\\cos 0'), value: iv(2), pts: near0,
      };
    default: {
      // not indeterminate: plug in (the rule would give the wrong answer)
      const a = r.pick([2, 3]);
      const [f, g, ends, last, value, lhWrong, lhTex] = r.pick([
        [[`\\cos(${cx(a)})`, `cos(${a}*x)`], ['x + 1', 'x + 1'], ['\\cos 0 = 1', '0 + 1 = 1'], frac('\\cos 0', '0 + 1'), iv(1), 0, frac(`-${a}\\sin 0`, 1)],
        [['e^x + 1', 'exp(x) + 1'], ['x + 1', 'x + 1'], ['e^0 + 1 = 2', '0 + 1 = 1'], frac('e^0 + 1', '0 + 1'), iv(2), 1, frac('e^0', 1)],
        [['\\sin x', 'sin(x)'], ['x + 1', 'x + 1'], ['\\sin 0 = 0', '0 + 1 = 1'], frac('\\sin 0', '0 + 1'), iv(0), 1, frac('\\cos 0', 1)],
        [['x^2 + 3', 'x^2 + 3'], ['x - 1', 'x - 1'], ['0 + 3 = 3', '0 - 1 = -1'], frac('0 + 3', '0 - 1'), iv(-3), 0, frac('2(0)', 1)],
        [[`e^{${a}x}`, `exp(${a}*x)`], ['x + 2', 'x + 2'], ['e^0 = 1', '0 + 2 = 2'], frac('e^0', '0 + 2'), qv(Q(1, 2)), a, frac(`${a}e^0`, 1)],
      ]);
      return {
        at: '0', atNum: 0, side: '',
        f: [f], g: [g], forms: ['none'], ends: [ends],
        last, value, lhWrong, lhTex, pts: near0,
      };
    }
  }
}

const quoTex = (P, k) => frac(P.f[k][0], P.g[k][0]);

function quotientProblem(r) {
  const P = quotient(r);
  P.fF = P.f.map((x) => fnOf(x[1]));
  P.gF = P.g.map((x) => fnOf(x[1]));
  const lim = limTex(P.at, P.side);
  const F = `${lim} ${quoTex(P, 0)}`;
  const n = P.forms.filter((x) => x !== 'none').length; // how many times the rule is used
  const trap = P.forms[0] === 'none';
  const endsWords = (k) => `As $x \\to ${P.at},$ the numerator goes to $${P.ends[k][0]}$ and the denominator goes to $${P.ends[k][1]}.$`;
  const chain = [F];
  for (let k = 1; k <= n; k++) chain.push(`${LH} ${lim} ${quoTex(P, k)}`);
  const lastLine = P.value.kind === 'num' && !/\\to/.test(P.last) ? `= ${P.last} = ${P.value.tex}` : `= ${P.value.tex}`;
  const trapWhy = trap ? `That’s what l’Hôpital’s rule gives, but the rule applies only to $\\frac{0}{0}$ and $\\frac{\\pm\\infty}{\\pm\\infty}.$ ${endsWords(0)} It isn’t indeterminate: plug in.` : '';
  const opts = {
    wrongs: [
      ...(trap ? [[P.lhWrong, trapWhy]] : []),
      ...(n > 1 ? [['dne', `If the rule gives ${FORM_WORDS[P.forms[1]]} again, use it again.`]] : []),
      ['dne', 'It’s indeterminate, not undefined: use l’Hôpital’s rule.'],
      ['undef', 'It’s indeterminate, not undefined: use l’Hôpital’s rule.'],
    ],
    fallback: trap ? `Not quite. ${endsWords(0)}` : 'Not quite. Try a hint.',
  };
  const hints = trap
    ? [`Before using l’Hôpital’s rule, check the form. ${endsWords(0)}`, `It isn’t indeterminate, so l’Hôpital’s rule doesn’t apply. Plug in: $${quoTex(P, 0)} \\to ${P.last}.$`]
    : [
        `${endsWords(0)} That’s ${FORM_WORDS[P.forms[0]]}, so l’Hôpital’s rule applies: the limit of $\\frac{f}{g}$ is the limit of $\\frac{f'}{g'}$ (differentiate the numerator and the denominator separately).`,
        `$$${chain.join(' ')}$$ ${n > 1 ? 'Each time it was still indeterminate, so the rule was used again. ' : ''}${P.lastWords || 'Now plug in.'}`,
      ];
  const solution = trap
    ? `<p>${endsWords(0)} That isn’t indeterminate, so l’Hôpital’s rule doesn’t apply. Plug in:</p>$$${F} = ${P.last} = ${P.value.tex}$$<p>(Using the rule anyway would give $${P.lhTex} = ${P.lhWrong},$ which is wrong.)</p>`
    : `<p>${endsWords(0)} That’s ${FORM_WORDS[P.forms[0]]}, so use l’Hôpital’s rule${n > 1 ? `, and again each time the result is still indeterminate` : ''}:</p>$$${chain.join(' ')} ${lastLine}$$${P.lastWords ? `<p>${P.lastWords.replace('Simplify the quotient first.', `Simplified: $${P.last}.$`)}</p>` : ''}`;

  // ---------- step by step ----------
  const stepwise = [];
  const formStep = (k) => {
    const right = P.forms[k] === 'none' ? 2 : P.forms[k] === 'zz' ? 0 : 1;
    return {
      title: k ? 'Check the form again' : 'Check the form',
      prompt: `As $x \\to ${P.at},$ what form is $${quoTex(P, k)}?$`,
      choices: {
        options: [FORM_WORDS.zz, FORM_WORDS.ii, 'Neither: it isn’t indeterminate'],
        correct: right,
        why: () => endsWords(k),
        style: 'text',
      },
      hints: ['Find what the numerator and the denominator each go to.'],
      summary: P.forms[k] === 'none' ? `${endsWords(k)} Not indeterminate.` : `${endsWords(k)} It’s ${FORM_WORDS[P.forms[k]]}.`,
    };
  };
  const derivStep = (k) => {
    const top = P.f[k][0];
    const bot = P.g[k][0];
    const L1 = `\\frac{d}{dx}\\left(${top}\\right)`;
    const L2 = `\\frac{d}{dx}\\left(${bot}\\right)`;
    const one = (str, want, other, self, which) => {
      const e = readExpr(str, want, P.pts);
      if (e.empty) return result('empty', msg('info', 'Enter the derivative.'));
      if (e.error) return result('error', msg('warn', e.error));
      if (e.ok) return correct();
      if (sameFn(e.at, other, P.pts)) return wrong(`That’s the derivative of the ${which === 'numerator' ? 'denominator' : 'numerator'}.`);
      if (sameFn(e.at, self, P.pts)) return wrong('That’s the function itself: differentiate it.');
      return wrong(`That isn’t the derivative of the ${which}.`);
    };
    return {
      title: k ? 'Use the rule again' : 'Differentiate the numerator and the denominator',
      prompt: k ? 'Still indeterminate: differentiate the numerator and the denominator again.' : 'Differentiate the numerator and the denominator.',
      rows: [row(`${L1} =`, 'f'), row(`${L2} =`, 'g')],
      check: (v) =>
        combine([
          { key: 'f', label: '\\text{Numerator}', res: one(v.f, P.fF[k + 1], P.gF[k + 1], P.fF[k], 'numerator') },
          { key: 'g', label: '\\text{Denominator}', res: one(v.g, P.gF[k + 1], P.fF[k + 1], P.gF[k], 'denominator') },
        ]),
      answer: { f: plainOf(P.f[k + 1][1]), g: plainOf(P.g[k + 1][1]) },
      hints: [`Differentiate $${top}$ and $${bot}$ separately.`],
      summary: `$$${L1} = ${P.f[k + 1][0]} \\qquad ${L2} = ${P.g[k + 1][0]}$$`,
    };
  };
  // the student writes the new limit: the derivatives' quotient, still inside the limit
  const rewriteStep = (k) => {
    const [f0, g0, f1, g1] = [P.fF[k], P.gF[k], P.fF[k + 1], P.gF[k + 1]];
    const done = `$$${lim} ${quoTex(P, k)} ${LH} ${lim} ${quoTex(P, k + 1)}$$`;
    return {
      title: k ? 'Rewrite the limit again' : 'Rewrite the limit',
      prompt: `By l’Hôpital’s rule, the limit equals the limit of the derivative of the numerator over the derivative of the denominator. (This is not the quotient rule.) Write the new limit. We’re keeping the limit notation in front since the two quotients aren’t equal, only their limits are.`,
      rows: [row(`${lim} ${quoTex(P, k)} ${LH} ${lim}`, 'q', undefined, 'expr')],
      check: (v) => {
        const e = readExpr(v.q, (x) => f1(x) / g1(x), P.pts);
        if (e.empty) return result('empty', msg('info', 'Enter the new quotient.'));
        if (e.error) return result('error', msg('warn', e.error));
        if (e.ok) return correct();
        if (sameFn(e.at, (x) => g1(x) / f1(x), P.pts)) return wrong('That’s upside down: the derivative of the numerator goes in the numerator.');
        if (sameFn(e.at, (x) => (f1(x) * g0(x) - f0(x) * g1(x)) / (g0(x) * g0(x)), P.pts)) return wrong('That’s the quotient rule. L’Hôpital’s rule uses the two derivatives separately, as a new quotient.');
        if (sameFn(e.at, (x) => f0(x) / g0(x), P.pts)) return wrong('That’s the quotient you started with. Use the derivatives from the last step.');
        return wrong('Not quite. Put the derivative of the numerator over the derivative of the denominator.');
      },
      answer: { q: `(${plainOf(P.f[k + 1][1])})/(${plainOf(P.g[k + 1][1])})` },
      hints: [`The new numerator is $${P.f[k + 1][0]},$ and the new denominator is $${P.g[k + 1][0]}.$`, done],
      summary: k ? done : `${done}<p>The “L’H” over the equals sign says which rule justifies it.</p>`,
    };
  };
  for (let k = 0; k < P.forms.length; k++) {
    stepwise.push(formStep(k));
    if (P.forms[k] === 'none') break;
    stepwise.push(derivStep(k));
    stepwise.push(rewriteStep(k));
  }
  if (trap) {
    stepwise.push({
      ...valueStep(`${lim} ${quoTex(P, 0)}`, P.value, opts, [`Plug in $x = ${P.at}.$`]),
      title: 'Plug in',
      summary: `$$${F} = ${P.last} = ${P.value.tex}$$`,
    });
  } else {
    stepwise.push({
      ...valueStep(`${lim} ${quoTex(P, n)}`, P.value, opts, [P.lastWords || `Plug in $x = ${P.at}.$`]),
      title: 'Find the limit',
      prompt: P.lastWords ? P.lastWords.replace('Simplify the quotient first.', 'Simplify the quotient first, then find its limit.') : '',
      summary: `$$${lim} ${quoTex(P, n)} ${lastLine}$$`,
    });
  }

  return {
    prompt: `Find the limit. Use l’Hôpital’s rule where it applies.$$${F}$$`,
    ref: 'lhopital',
    steps: [valueStep(F, P.value, opts, hints)],
    stepwise,
    solution,
    numeric: { code: `(${P.f[0][1]})/(${P.g[0][1]})`, at: P.atNum, side: P.side, value: P.value },
    quotient: P,
  };
}

// math.js code as a student might type it
const plainOf = (code) => code.replace(/\s*\+\s*0\*x$/, '').replace(/(\d)\*(?=[a-z(])/g, '$1').replace(/exp\(([^()]*)\)/g, 'e^($1)').replace(/log\(/g, 'ln(');

// ---------- the other indeterminate forms ----------

function otherForm(r) {
  const kind = weighted(r, [[12, 'xlnx'], [8, 'xexp'], [10, 'xsin'], [9, 'diff-exp'], [7, 'diff-ln'], [14, 'one-inf'], [8, 'one-inf0'], [7, 'xx'], [6, 'x1x']]);
  switch (kind) {
    case 'xlnx': {
      const n = r.pick([1, 2]);
      const xn = pow(n);
      return {
        tex: `${xn}\\ln x`, code: `${powCode(n)}*log(x)`, at: '0', atNum: 0, side: '+', form: '0 \\cdot (-\\infty)',
        plan: `Write it as a quotient: $${xn}\\ln x = ${frac('\\ln x', n === 1 ? '1/x' : `1/x^{${n}}`)},$ which is $\\frac{-\\infty}{\\infty}.$`,
        work: `${frac('\\ln x', n === 1 ? '1/x' : `1/x^{${n}}`)} ${LH} ${limTex('0', '+')} ${frac('1/x', n === 1 ? '-1/x^2' : `-${n}/x^{${n + 1}}`)} = ${limTex('0', '+')} \\left(${n === 1 ? '-x' : `-\\frac{x^{${n}}}{${n}}`}\\right) = 0`,
        value: iv(0),
      };
    }
    case 'xexp': {
      const a = r.pick([1, 2, 3]);
      return {
        tex: `x${a === 1 ? 'e^{-x}' : `e^{-${a}x}`}`, code: `x*exp(-${a}*x)`, at: '\\infty', atNum: Infinity, side: '', form: '\\infty \\cdot 0',
        plan: `Write it as a quotient: $${frac('x', expT(a))},$ which is $\\frac{\\infty}{\\infty}.$`,
        work: `${frac('x', expT(a))} ${LH} ${limTex('\\infty')} ${frac(1, `${a === 1 ? '' : a}${expT(a)}`)} = 0`,
        value: iv(0),
      };
    }
    case 'xsin': {
      const a = r.pick([1, 2, 3, 5]);
      const ax = frac(a, 'x');
      return {
        tex: `x\\sin\\left(${ax}\\right)`, code: `x*sin(${a}/x)`, at: '\\infty', atNum: Infinity, side: '', form: '\\infty \\cdot 0',
        plan: `Write it as a quotient: $${frac(`\\sin(${a}/x)`, '1/x')},$ which is $\\frac{0}{0}.$`,
        work: `${frac(`\\sin(${a}/x)`, '1/x')} ${LH} ${limTex('\\infty')} ${frac(`\\cos(${a}/x)\\cdot(-${a}/x^2)`, '-1/x^2')} = ${limTex('\\infty')} ${a === 1 ? '' : a}\\cos\\left(${ax}\\right) = ${a === 1 ? '' : a}\\cos 0 = ${a}`,
        value: iv(a),
      };
    }
    case 'diff-exp':
      return {
        tex: '\\frac{1}{x} - \\frac{1}{e^x - 1}', code: '1/x - 1/(exp(x) - 1)', at: '0', atNum: 0, side: '+', form: '\\infty - \\infty',
        plan: 'Combine the fractions into one: $\\frac{e^x - 1 - x}{x(e^x - 1)},$ which is $\\frac{0}{0}.$',
        work: `\\frac{e^x - 1 - x}{x(e^x - 1)} = ${limTex('0', '+')} \\frac{e^x - 1 - x}{xe^x - x} ${LH} ${limTex('0', '+')} \\frac{e^x - 1}{xe^x + e^x - 1} ${LH} ${limTex('0', '+')} \\frac{e^x}{xe^x + 2e^x} = \\frac{1}{2}`,
        value: qv(Q(1, 2)),
      };
    case 'diff-ln':
      return {
        tex: '\\frac{1}{\\ln x} - \\frac{1}{x - 1}', code: '1/log(x) - 1/(x - 1)', at: '1', atNum: 1, side: '+', form: '\\infty - \\infty',
        plan: 'Combine the fractions into one: $\\frac{x - 1 - \\ln x}{(x - 1)\\ln x},$ which is $\\frac{0}{0}.$',
        work: `\\frac{x - 1 - \\ln x}{(x - 1)\\ln x} ${LH} ${limTex('1', '+')} \\frac{1 - \\frac{1}{x}}{\\ln x + \\frac{x - 1}{x}} = ${limTex('1', '+')} \\frac{x - 1}{x\\ln x + x - 1} ${LH} ${limTex('1', '+')} \\frac{1}{\\ln x + 2} = \\frac{1}{2}`,
        value: qv(Q(1, 2)),
      };
    case 'one-inf': {
      const a = r.pick([1, 2, 3, -1, -2, 5]);
      const e = expValue(a);
      const ax = frac(a < 0 ? -a : a, 'x');
      const base = `1 ${a < 0 ? '-' : '+'} ${ax}`;
      return {
        tex: `\\left(${base}\\right)^x`, code: `(1 + ${a}/x)^x`, at: '\\infty', atNum: Infinity, side: '', form: '1^\\infty',
        plan: `Take the natural log: if $y = \\left(${base}\\right)^x,$ then $\\ln y = x\\ln\\left(${base}\\right) = ${frac(`\\ln\\left(${base}\\right)`, '1/x')},$ which is $\\frac{0}{0}.$ Find its limit, then $y = e^{\\ln y}.$`,
        work: `\\ln y = ${frac(`\\ln(1 + ${a}/x)`, '1/x')} ${LH} ${limTex('\\infty')} ${frac(`\\frac{-${a}/x^2}{1 + ${a}/x}`, '-1/x^2')} = ${limTex('\\infty')} ${frac(a, `1 + ${a}/x`)} = ${a}`.replace(/\+ -/g, '- ').replace(/--/g, ''),
        after: `So $\\ln y \\to ${a},$ and $y \\to ${e.tex}.$`,
        value: e,
      };
    }
    case 'one-inf0': {
      const a = r.pick([1, 2, 3, 4]);
      const e = expValue(a);
      return {
        tex: `(1 + ${cx(a)})^{1/x}`, code: `(1 + ${a}*x)^(1/x)`, at: '0', atNum: 0, side: '+', form: '1^\\infty',
        plan: `Take the natural log: if $y = (1 + ${cx(a)})^{1/x},$ then $\\ln y = ${frac(`\\ln(1 + ${cx(a)})`, 'x')},$ which is $\\frac{0}{0}.$ Find its limit, then $y = e^{\\ln y}.$`,
        work: `\\ln y = ${frac(`\\ln(1 + ${cx(a)})`, 'x')} ${LH} ${limTex('0', '+')} ${frac(a, `1 + ${cx(a)}`)} = ${a}`,
        after: `So $\\ln y \\to ${a},$ and $y \\to ${e.tex}.$`,
        value: e,
      };
    }
    case 'xx':
      return {
        tex: 'x^x', code: 'x^x', at: '0', atNum: 0, side: '+', form: '0^0',
        plan: 'Take the natural log: if $y = x^x,$ then $\\ln y = x\\ln x = \\frac{\\ln x}{1/x},$ which is $\\frac{-\\infty}{\\infty}.$ Find its limit, then $y = e^{\\ln y}.$',
        work: `\\ln y = \\frac{\\ln x}{1/x} ${LH} ${limTex('0', '+')} \\frac{1/x}{-1/x^2} = ${limTex('0', '+')} (-x) = 0`,
        after: 'So $\\ln y \\to 0,$ and $y \\to e^0 = 1.$',
        value: iv(1),
      };
    default:
      return {
        tex: 'x^{1/x}', code: 'x^(1/x)', at: '\\infty', atNum: Infinity, side: '', form: '\\infty^0',
        plan: 'Take the natural log: if $y = x^{1/x},$ then $\\ln y = \\frac{\\ln x}{x},$ which is $\\frac{\\infty}{\\infty}.$ Find its limit, then $y = e^{\\ln y}.$',
        work: `\\ln y = \\frac{\\ln x}{x} ${LH} ${limTex('\\infty')} \\frac{1/x}{1} = 0`,
        after: 'So $\\ln y \\to 0,$ and $y \\to e^0 = 1.$',
        value: iv(1),
      };
  }
}
const expValue = (a) => (a === 1 ? num(Math.E, 'e', 'e') : num(Math.exp(a), `e^{${a}}`, `e^(${a})`));

function otherProblem(r) {
  const P = otherForm(r);
  const lim = limTex(P.at, P.side);
  const F = `${lim} ${P.tex}`;
  const isExp = !!P.after;
  const wrongs = [
    ['dne', `It’s the indeterminate form $${P.form}{:}$ rewrite it, then use l’Hôpital’s rule.`],
    ['undef', `It’s the indeterminate form $${P.form}{:}$ rewrite it, then use l’Hôpital’s rule.`],
  ];
  if (isExp) {
    const lnLimit = Math.log(P.value.v);
    if (Math.abs(lnLimit) > 1e-9) wrongs.push([lnLimit, `That’s the limit of $\\ln y.$ The limit of $y$ is $e$ to that power.`]);
    if (P.form === '1^\\infty') wrongs.push([1, '$1^\\infty$ is indeterminate: it isn’t $1.$ Take the natural log first.']);
    if (P.form === '0^0') wrongs.push([0, '$0^0$ is indeterminate. Take the natural log first.']);
  }
  if (P.form === '0 \\cdot (-\\infty)' || P.form === '\\infty \\cdot 0') wrongs.push(['inf', `$${P.form}$ is indeterminate. Write it as a quotient first.`], ['ninf', `$${P.form}$ is indeterminate. Write it as a quotient first.`]);
  if (P.form === '\\infty - \\infty') wrongs.push([0, '$\\infty - \\infty$ isn’t $0{:}$ it’s indeterminate. Combine the fractions first.']);
  return {
    prompt: `Find the limit.$$${F}$$`,
    ref: 'lhopital',
    steps: [
      valueStep(F, P.value, { wrongs, fallback: 'Not quite. Try a hint.' }, [
        `As it stands, this is the indeterminate form $${P.form}.$ ${P.plan}`,
        `$$${P.work}$$${P.after ? `<p>${P.after}</p>` : ''}`,
      ]),
    ],
    solution: `<p>This is the indeterminate form $${P.form}.$ ${P.plan}</p>$$${isExp ? P.work : `${F} = ${lim} ${P.work}`}$$${P.after ? `<p>${P.after} So $${F} = ${P.value.tex}.$</p>` : ''}`,
    numeric: { code: P.code, at: P.atNum, side: P.side, value: P.value },
  };
}

export function genLhopital(r, flags = {}) {
  if (flags.other && r.next() < 0.45) return otherProblem(r);
  return quotientProblem(r);
}
