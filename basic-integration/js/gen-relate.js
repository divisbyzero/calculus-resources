// How a function, its antiderivatives, its indefinite integral and its definite integrals are
// related, without a formula to integrate. The third style of "Understanding integrals"
// (see gen-concepts.js). Each problem carries relation, the facts behind it, for the tests.
import { E } from './q.js';
import { checkNumber, checkFn, checkAnti } from './check.js';
import { weighted, retry, row, sample, intTex } from './common.js';

const PRODUCT = 'Use the product rule: the derivative of a product isn’t the product of the derivatives.';
const CHAIN = 'Use the chain rule: multiply by the derivative of the inside function.';
// Functions and their derivatives, with a common mistake in the derivative:
// [F, f, mistake, why, whether it needs x > 0]
const PAIRS = [
  [E('x^2*sin(x)', 'x^2\\sin x'), E('2*x*sin(x)+x^2*cos(x)', '2x\\sin x + x^2\\cos x'), '2*x*cos(x)', PRODUCT],
  [E('x*cos(x)', 'x\\cos x'), E('cos(x)-x*sin(x)', '\\cos x - x\\sin x'), '-sin(x)', PRODUCT],
  [E('x*e^x', 'xe^x'), E('e^x+x*e^x', 'e^x + xe^x'), 'e^x', PRODUCT],
  [E('x^2*e^x', 'x^2e^x'), E('2*x*e^x+x^2*e^x', '2xe^x + x^2e^x'), '2*x*e^x', PRODUCT],
  [E('e^x*sin(x)', 'e^x\\sin x'), E('e^x*sin(x)+e^x*cos(x)', 'e^x\\sin x + e^x\\cos x'), 'e^x*cos(x)', PRODUCT],
  [E('x^3*log(x)', 'x^3\\ln x'), E('3*x^2*log(x)+x^2', '3x^2\\ln x + x^2'), '3*x', PRODUCT, true],
  [E('sin(x^2)', '\\sin(x^2)'), E('2*x*cos(x^2)', '2x\\cos(x^2)'), 'cos(x^2)', CHAIN],
  [E('cos(x^3)', '\\cos(x^3)'), E('-3*x^2*sin(x^3)', '-3x^2\\sin(x^3)'), '-sin(x^3)', CHAIN],
  [E('e^(sin(x))', 'e^{\\sin x}'), E('cos(x)*e^(sin(x))', '\\cos x \\, e^{\\sin x}'), 'e^(cos(x))', CHAIN],
  [E('log(x^2+1)', '\\ln(x^2 + 1)'), E('2*x/(x^2+1)', '\\frac{2x}{x^2 + 1}'), '1/(x^2+1)', CHAIN],
  [E('sqrt(x^2+1)', '\\sqrt{x^2 + 1}'), E('x/sqrt(x^2+1)', '\\frac{x}{\\sqrt{x^2 + 1}}'), '1/(2*sqrt(x^2+1))', CHAIN],
];
const EVERYWHERE = PAIRS.filter((p) => !p[4]);
// Functions with no nice antiderivative, and none is needed.
const NO_FORMULA = [E('e^(x^2)', 'e^{x^2}'), E('sin(x^2)', '\\sin(x^2)'), E('cos(x^3)', '\\cos(x^3)'), E('sqrt(x^4+1)', '\\sqrt{x^4 + 1}'), E('log(x^2+3)', '\\ln(x^2 + 3)'), E('cos(x)/(x^2+1)', '\\frac{\\cos x}{x^2 + 1}')];

const int = (a, b, f = 'f(x)') => `\\int_{${a}}^{${b}} ${f}\\,dx`;
const kf = (k, f) => `${k === 1 ? '' : k === -1 ? '-' : k}${f}`;
const p = (n) => (n < 0 ? `(${n})` : `${n}`);
const nz = (r, top) => r.int(1, top) * r.sign();
const MEANS = '$F$ is an antiderivative of $f$ when $F\'(x) = f(x).$';
const FTC = '$\\displaystyle\\int_a^b f(x)\\,dx = F(b) - F(a),$ for any antiderivative $F$ of $f.$';

const problem = (relation, prompt, step, solution) => ({ ref: 'concepts', relation, prompt, steps: [step], solution });
const numberStep = (lead, v, wrongs, hints, fallback) => ({
  rows: [row(`${lead} =`, 'a', 'short')],
  check: (u) => checkNumber(u.a, { v, tex: `${v}` }, { wrongs, fallback }),
  answer: { a: `${v}` },
  hints,
});

const KINDS = {
  // an antiderivative is given: find the function
  recover(r) {
    const [F, f, bad, why, positive] = r.pick(PAIRS);
    const given = r.pick([`Suppose that $$\\int f(x)\\,dx = ${F.tex} + C`, `An antiderivative of $f$ is $$F(x) = ${F.tex}`]);
    return problem(
      { kind: 'recover', F: F.s, f: f.s },
      `${given}${positive ? ', \\quad x > 0' : ''}.$$ Find $f(x).$`,
      {
        rows: [row('f(x) =')],
        check: (v) => checkFn(v.a, f.s, { wrongs: [{ s: F.s, why: 'That’s an antiderivative of $f.$ How do you get from an antiderivative back to $f?$' }, { s: bad, why }], fallback: `Not quite. $f(x)$ is the derivative of $${F.tex}.$`, noC: 'Leave out $+\\,C{:}$ $f(x)$ is the derivative, and the derivative of a constant is $0.$' }),
        answer: { a: f.s }, answerTex: { a: f.tex },
        hints: [`${MEANS} There’s nothing to integrate here.`, `Differentiate $${F.tex}.$`],
      },
      `<p>The derivative of an antiderivative of $f$ is $f,$ so differentiate:</p>$$f(x) = \\frac{d}{dx}\\left( ${F.tex} \\right) = ${f.tex}$$`,
    );
  },

  // values of an antiderivative: find a definite integral, or the other way around
  values(r) {
    const a = r.int(-2, 3);
    const b = a + r.int(1, 5);
    const [A, B] = [nz(r, 9), nz(r, 12)];
    const I = B - A;
    if (!I || I === B || A === -B) return null;
    const [Fa, Fb] = [`F(${a})`, `F(${b})`];
    const ask = r.pick(['integral', 'integral', 'multiple', 'end', 'start']);
    const rel = { kind: 'values', A, B, I };
    const LET = 'Let $F$ be an antiderivative of $f,$ and suppose that';
    if (ask === 'integral' || ask === 'multiple') {
      const k = ask === 'multiple' ? r.pick([2, 3, 4, -2]) : 1;
      const lead = int(a, b, kf(k, 'f(x)'));
      return problem(
        { ...rel, ask: k * I, k },
        `${LET} $$${Fa} = ${A} \\quad\\text{and}\\quad ${Fb} = ${B}.$$ Find the integral below.`,
        numberStep(lead, k * I, [[-k * I, 'Check the order: upper limit minus lower limit.'], ...(k === 1 ? [] : [[I, `Remember to multiply by $${k}.$`]]), [k * (A + B), `<i>Subtract</i> the values: $${Fb} - ${Fa}.$`], [k * B, `Subtract the value at the lower limit too: $${Fb} - ${Fa}.$`]], ['You don’t need a formula for $f{:}$ you have values of an antiderivative.', FTC], `Not quite. Use $${Fb} - ${Fa}.$`),
        `<p>By the Fundamental Theorem of Calculus,</p>$$\\begin{aligned} ${lead} &= ${k === 1 ? `${Fb} - ${Fa}` : `${k}\\left(${Fb} - ${Fa}\\right)`} \\\\ &= ${k === 1 ? `${B} - ${p(A)}` : `${k}\\left(${B} - ${p(A)}\\right)`} = ${k * I} \\end{aligned}$$`,
      );
    }
    const end = ask === 'end';
    const [known, K, want, W] = end ? [Fa, A, Fb, B] : [Fb, B, Fa, A];
    return problem(
      { ...rel, ask: W },
      `${LET} $$${known} = ${K}$$ and $$${int(a, b)} = ${I}.$$ Find $${want}.$`,
      numberStep(want, W, [[I, `That’s the integral, which is the <i>change</i> in $F{:}$ $${Fb} - ${Fa}.$`], [end ? I - A : B + I, `The integral is $${Fb} - ${Fa}.$ Solve for $${want}.$`], [-W, 'Check the signs.']], [FTC, `So $${end ? `${want} - ${p(A)}` : `${B} - ${want}`} = ${I}.$`], `Not quite. The integral is $${Fb} - ${Fa}.$`),
      `<p>By the Fundamental Theorem of Calculus,</p>$$${int(a, b)} = ${Fb} - ${Fa},$$<p>so</p>$$${I} = ${end ? `${Fb} - ${p(A)}` : `${B} - ${Fa}`}.$$<p>Solve for $${want}{:}$</p>$$${want} = ${end ? `${I} + ${p(A)}` : `${B} - ${p(I)}`} = ${W}$$`,
    );
  },

  // two antiderivatives of the same function differ by a constant
  constant(r) {
    const a = r.int(-2, 3);
    const b = a + r.int(1, 5);
    const [A, B, c] = [nz(r, 9), nz(r, 9), nz(r, 6)];
    const G = A + c;
    const W = B + c;
    if (A === B || !G || !W) return null;
    return problem(
      { kind: 'constant', A, B, G, ask: W },
      `Let $F$ and $G$ both be antiderivatives of $f$ on the whole real line, and suppose that $$\\begin{gathered} F(${a}) = ${A}, \\quad F(${b}) = ${B}, \\\\ G(${a}) = ${G}. \\end{gathered}$$ Find $G(${b}).$`,
      numberStep(`G(${b})`, W, [[B, 'That’s $F$ there. $F$ and $G$ have the same derivative, but they aren’t the same function.'], [B - c, `Check the sign: $G(${a}) - F(${a}) = ${G} - ${p(A)} = ${c}.$`], [c, `That’s the constant that $F$ and $G$ differ by. Add it to $F(${b}).$`], [B - A, `That’s the change in $G$ from $${a}$ to $${b}.$ Add it to $G(${a}).$`]], ['Two antiderivatives of the same function (on an interval) differ by a constant: $G(x) = F(x) + C.$', `Use the values at $x = ${a}$ to find $C.$`], `Not quite. First find the constant $C$ with $G(x) = F(x) + C.$`),
      `<p>$F$ and $G$ have the same derivative, so they differ by a constant: $G(x) = F(x) + C.$ At $x = ${a},$</p>$$${G} = ${A} + C, \\quad\\text{so}\\quad C = ${c}.$$<p>Then</p>$$\\begin{aligned} G(${b}) &= F(${b}) + C \\\\ &= ${B} + ${p(c)} = ${W} \\end{aligned}$$`,
    );
  },

  // two indefinite integrals are given: find the integral of a combination
  combine(r) {
    const [P, R] = sample(r, EVERYWHERE, 2);
    const [k, m] = [r.pick([1, 2, 3, 4, 5]), r.pick([-4, -3, -2, -1, 2, 3, 4])];
    const term = (c, [F, f], name) => ({
      f: E(`${c}*(${f.s})`, kf(c, `${name}(x)`)),
      F: E(`${c}*(${F.s})`, kf(c, F.tex)),
      wrongs: [{ s: `-(${c})*(${F.s})`, why: 'check the sign.' }, ...(Math.abs(c) === 1 ? [] : [{ s: `${Math.sign(c)}*(${F.s})`, why: `multiply the integral by $${Math.abs(c)}.$` }])],
    });
    const terms = [term(k, P, 'f'), term(m, R, 'g')];
    const join = (a, b) => `${a} ${m < 0 ? '-' : '+'} ${kf(Math.abs(m), b)}`;
    const inside = join(kf(k, 'f(x)'), 'g(x)');
    const out = join(kf(k, P[0].tex), R[0].tex);
    const lead = intTex(`\\left(${inside}\\right)`);
    return problem(
      { kind: 'combine', F: terms.map((t) => `(${t.F.s})`).join('+'), f: terms.map((t) => `(${t.f.s})`).join('+') },
      `Suppose that $$\\int f(x)\\,dx = ${P[0].tex} + C$$ and $$\\int g(x)\\,dx = ${R[0].tex} + C.$$ Find the indefinite integral below.`,
      {
        rows: [row(`${lead} =`)],
        check: (v) => checkAnti(v.a, terms, { given: inside }),
        answer: { a: `${terms.map((t) => t.F.s).join(' + ')} + C` }, answerTex: { a: `${out} + C` },
        hints: ['There’s no need to find $f$ and $g.$ The integral of a sum is the sum of the integrals, and constants come out in front.', `$\\displaystyle ${join(kf(k, '\\int f(x)\\,dx'), '\\int g(x)\\,dx')}$`],
      },
      `<p>Integrate term by term, with the constants in front:</p>$$\\begin{aligned} &${lead} \\\\ &\\quad = ${join(kf(k, '\\int f(x)\\,dx'), '\\int g(x)\\,dx')} \\\\ &\\quad = ${out} + C \\end{aligned}$$<p class="check-line">One $C$ is enough: a combination of constants is another constant.</p>`,
    );
  },

  // the integral of a derivative
  undo(r) {
    const [F, f] = r.pick(EVERYWHERE);
    return problem(
      { kind: 'undo', F: F.s, f: f.s },
      `Let $$f(x) = ${F.tex}.$$ Find the indefinite integral below.`,
      {
        rows: [row("\\int f'(x)\\,dx =")],
        check: (v) => checkAnti(v.a, [{ f: E(f.s, "f'(x)"), F, wrongs: [{ s: f.s, why: "that’s $f'(x).$ The integral asks for a function whose derivative is $f'(x).$" }] }], { given: "f'(x)" }),
        answer: { a: `${F.s} + C` }, answerTex: { a: `${F.tex} + C` },
        hints: ["You don’t need to find $f'(x).$ Which functions have derivative $f'(x)?$", "One of them is $f(x)$ itself. What are the others?"],
      },
      `<p>$f$ is an antiderivative of $f',$ so</p>$$\\begin{aligned} \\int f'(x)\\,dx &= f(x) + C \\\\ &= ${F.tex} + C \\end{aligned}$$`,
    );
  },

  // the derivative of an indefinite integral
  derivative(r) {
    const f = r.pick(NO_FORMULA);
    const lead = `\\frac{d}{dx}\\left( ${intTex(f.tex)} \\right)`;
    return problem(
      { kind: 'derivative', f: f.s },
      'Find the derivative.',
      {
        rows: [row(`${lead} =`)],
        check: (v) => checkFn(v.a, f.s, { fallback: 'Not quite. Differentiating undoes integrating, so what is left?', noC: 'Leave out $+\\,C{:}$ the derivative of a constant is $0.$' }),
        answer: { a: f.s }, answerTex: { a: f.tex },
        hints: ['Don’t try to find the integral. What does it mean to be an antiderivative?', `The integral stands for all the functions whose derivative is $${f.tex}.$`],
      },
      `<p>The indefinite integral stands for all the functions whose derivative is $${f.tex}.$ So its derivative is</p>$$${lead} = ${f.tex}$$`,
    );
  },
};

export const genRelate = (r) => retry(() => KINDS[weighted(r, [[22, 'recover'], [26, 'values'], [14, 'constant'], [20, 'combine'], [10, 'undo'], [8, 'derivative']])](r));
