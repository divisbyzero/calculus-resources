// Trigonometric limits, using lim_{θ→0} sin θ / θ = 1.
import { Q } from './q.js';
import { qv, num, iv } from './check.js';
import { frac, limTex, cx, weighted, valueStep } from './common.js';

const sinT = (a) => (a === 1 ? '\\sin x' : `\\sin(${cx(a)})`);
const tanT = (a) => (a === 1 ? '\\tan x' : `\\tan(${cx(a)})`);
const cosT = (a) => (a === 1 ? '\\cos x' : `\\cos(${cx(a)})`);
// a/b, or just a when b is 1
const fr = (a, b) => (b === 1 ? `${a}` : frac(a, b));
const SIN_LIM = '\\lim_{\\theta \\to 0} \\frac{\\sin\\theta}{\\theta} = 1';

// Each family: { tex, code, at (LaTeX), atNum, value, rewrite, why, wrongs }
function family(r) {
  const a = r.pick([2, 3, 4, 5, 6, 7]);
  let b;
  do b = r.pick([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  while (b === a);
  const kind = weighted(r, [[25, 'sin/x'], [15, 'sin/sin'], [15, 'tan/x'], [10, 'x/sin'], [8, 'sin2'], [7, 'cot'], [8, 'quad'], [6, 'shift'], [6, 'trap']]);
  const ab = qv(Q(a, b));
  const ba = qv(Q(b, a));
  const upside = [ba.v, 'That’s upside down. Check which constant ends up in the numerator.'];
  const one = [1, `$${SIN_LIM},$ but only when the same thing is in the sine and in the denominator. Here they aren’t the same, so rewrite first.`];
  const zero = [0, 'The numerator goes to $0,$ but so does the denominator: it’s $\\frac{0}{0}.$ Rewrite it to use $\\lim_{\\theta \\to 0} \\frac{\\sin\\theta}{\\theta} = 1.$'];
  const bx = cx(b);
  switch (kind) {
    case 'sin/x':
      return {
        tex: frac(sinT(a), bx),
        code: `sin(${a}*x)/(${b}*x)`,
        value: ab,
        rewrite: `${fr(a, b)}\\cdot ${frac(sinT(a), cx(a))}`,
        limits: `${fr(a, b)}\\cdot 1`,
        how: `To use it with $${sinT(a)},$ you need $${cx(a)}$ in the denominator: multiply the numerator and the denominator by $${a}.$`,
        wrongs: [upside, one, zero],
      };
    case 'sin/sin': {
      const bb = b === 1 ? 2 : b;
      const q = qv(Q(a, bb));
      return {
        tex: frac(sinT(a), sinT(bb)),
        code: `sin(${a}*x)/sin(${bb}*x)`,
        value: q,
        rewrite: `${frac(sinT(a), cx(a))}\\cdot ${frac(cx(bb), sinT(bb))}\\cdot ${frac(cx(a), cx(bb))}`,
        limits: `1 \\cdot 1 \\cdot ${frac(a, bb)}`,
        how: `Use it for each sine: write the quotient as $${frac(sinT(a), cx(a))}\\cdot ${frac(cx(bb), sinT(bb))}$ times what’s left over.`,
        wrongs: [[bb / a, 'That’s upside down. Check which constant ends up in the numerator.'], one, zero],
      };
    }
    case 'tan/x':
      return {
        tex: frac(tanT(a), bx),
        code: `tan(${a}*x)/(${b}*x)`,
        value: ab,
        rewrite: `${frac(sinT(a), `${bx}${cosT(a)}`)} = ${fr(a, b)}\\cdot ${frac(sinT(a), cx(a))}\\cdot ${frac(1, cosT(a))}`,
        limits: `${fr(a, b)}\\cdot 1 \\cdot 1`,
        how: `Write $${tanT(a)} = ${frac(sinT(a), cosT(a))}$ first. Then you need $${cx(a)}$ under $${sinT(a)}.$`,
        wrongs: [upside, one, zero],
      };
    case 'x/sin':
      return {
        tex: frac(bx, sinT(a)),
        code: `(${b}*x)/sin(${a}*x)`,
        value: ba,
        rewrite: `${frac(b, a)}\\cdot ${frac(cx(a), sinT(a))}`,
        limits: `${frac(b, a)}\\cdot 1`,
        how: `$\\frac{\\theta}{\\sin\\theta} = \\frac{1}{\\sin\\theta / \\theta}$ goes to $1$ too. You need $${cx(a)}$ in the numerator, to go with $${sinT(a)}.$`,
        wrongs: [[ab.v, 'That’s upside down. Check which constant ends up in the numerator.'], one, [0, 'The denominator goes to $0,$ but so does the numerator: it’s $\\frac{0}{0}.$']],
      };
    case 'sin2': {
      const q = qv(Q(a * a, b));
      return {
        tex: frac(`\\sin^2(${cx(a)})`, `${b === 1 ? '' : b}x^2`),
        code: `sin(${a}*x)^2/(${b}*x^2)`,
        value: q,
        rewrite: `${fr(a * a, b)}\\left(${frac(sinT(a), cx(a))}\\right)^2`,
        limits: `${fr(a * a, b)}\\cdot 1^2`,
        how: `$\\sin^2(${cx(a)}) = \\bigl(\\sin(${cx(a)})\\bigr)^2,$ so you need $(${cx(a)})^2 = ${a * a}x^2$ in the denominator.`,
        wrongs: [[a / b, `Square the constant too: $(${cx(a)})^2 = ${a * a}x^2.$`], one, zero],
      };
    }
    case 'cot':
      return {
        tex: `x\\cot(${cx(a)})`,
        code: `x*cos(${a}*x)/sin(${a}*x)`,
        value: qv(Q(1, a)),
        rewrite: `${frac(`x${cosT(a)}`, sinT(a))} = ${frac(1, a)}\\cdot ${frac(cx(a), sinT(a))}\\cdot ${cosT(a)}`,
        limits: `${frac(1, a)}\\cdot 1 \\cdot 1`,
        how: `Write $\\cot(${cx(a)}) = ${frac(cosT(a), sinT(a))}.$ Then you need $${cx(a)}$ in the numerator, to go with $${sinT(a)}.$`,
        wrongs: [[a, 'That’s upside down. Check which constant ends up in the numerator.'], one, [0, 'It’s $0 \\cdot \\infty$ as it stands, which is indeterminate: rewrite it as a quotient.']],
      };
    case 'quad':
      return {
        tex: frac(sinT(a), `x^2 + ${bx}`),
        code: `sin(${a}*x)/(x^2 + ${b}*x)`,
        value: ab,
        rewrite: `${frac(sinT(a), `x(x + ${b})`)} = ${frac(sinT(a), cx(a))}\\cdot ${frac(a, `x + ${b}`)}`,
        limits: `1 \\cdot ${fr(a, b)}`,
        how: `Factor the denominator: $x^2 + ${bx} = x(x + ${b}).$ Then you need $${cx(a)}$ under $${sinT(a)}.$`,
        wrongs: [upside, one, zero, [a, `Don’t forget the factor $x + ${b}{:}$ it goes to $${b}.$`]],
      };
    case 'shift': {
      const c = r.pick([1, 2, 3, 4]);
      return {
        tex: frac(`\\sin(x - ${c})`, `x^2 - ${c * c}`),
        code: `sin(x - ${c})/(x^2 - ${c * c})`,
        at: `${c}`,
        atNum: c,
        value: qv(Q(1, 2 * c)),
        rewrite: `${frac(`\\sin(x - ${c})`, `x - ${c}`)}\\cdot ${frac(1, `x + ${c}`)}`,
        limits: `1 \\cdot ${frac(1, 2 * c)}`,
        how: `Factor $x^2 - ${c * c} = (x - ${c})(x + ${c}).$ As $x \\to ${c},$ $\\theta = x - ${c}$ goes to $0,$ so $\\frac{\\sin(x - ${c})}{x - ${c}} \\to 1.$`,
        wrongs: [[1, `$\\frac{\\sin(x - ${c})}{x - ${c}} \\to 1,$ but there’s another factor: $\\frac{1}{x + ${c}}.$`], [0, 'It’s $\\frac{0}{0}$ as it stands. Factor the denominator.'], [1 / c, `Check the other factor: $x + ${c} \\to ${2 * c}.$`]],
      };
    }
    default: {
      const [at, atNum, value, sinv] = r.pick([
        ['\\frac{\\pi}{2}', Math.PI / 2, num(2 / Math.PI, '\\frac{2}{\\pi}', '2/pi'), '1'],
        ['\\pi', Math.PI, iv(0), '0'],
        ['\\frac{\\pi}{6}', Math.PI / 6, num(3 / Math.PI, '\\frac{3}{\\pi}', '3/pi'), '\\frac{1}{2}'],
        ['\\frac{3\\pi}{2}', (3 * Math.PI) / 2, num(-2 / (3 * Math.PI), '-\\frac{2}{3\\pi}', '-2/(3pi)'), '-1'],
      ]);
      return {
        tex: frac('\\sin x', 'x'),
        code: 'sin(x)/x',
        at,
        atNum,
        value,
        trap: true,
        plugged: frac(sinv, at),
        how: `Here $x \\to ${at},$ not $0.$ $\\frac{\\sin x}{x}$ is continuous at $x = ${at},$ so plug in.`,
        wrongs: [[1, `$\\frac{\\sin x}{x} \\to 1$ only as $x \\to 0.$ Here $x \\to ${at},$ and the denominator isn’t $0{:}$ plug in.`]],
      };
    }
  }
}

export function genTrig(r) {
  const T = family(r);
  const at = T.at ?? '0';
  const lim = limTex(at);
  const F = `${lim} ${T.tex}`;
  const solution = T.trap
    ? `<p>${T.how}</p>$$${F} = ${T.plugged} = ${T.value.tex}$$`
    : `<p>Plugging in gives $\\frac{0}{0},$ so rewrite it to use $${SIN_LIM}{:}$</p>$$${F} = ${lim} ${T.rewrite} = ${T.limits} = ${T.value.tex}$$`;
  return {
    prompt: `Find the limit.$$${F}$$`,
    ref: 'trig',
    steps: [
      valueStep(F, T.value, { wrongs: T.wrongs, fallback: `Not quite. ${T.how}` }, [
        T.trap ? `Does $x$ go to $0$ here? $\\displaystyle ${SIN_LIM}$ is about $\\theta \\to 0.$` : `Use $\\displaystyle ${SIN_LIM}.$ ${T.how}`,
        T.trap ? T.how : `$$${T.tex} = ${T.rewrite}$$ Now find the limit of each piece.`,
      ]),
    ],
    solution,
    numeric: { code: T.code, at: T.atNum ?? 0, side: '', value: T.value },
  };
}
