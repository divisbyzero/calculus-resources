// The names of the functions and the notation for derivatives. The problems are written with f
// (and g, h), f(x), f'(x), …; here a finished problem is rewritten with other names, so that students
// see the same math in all the ways they might meet it: g(x) and g'(x), y and y', y and dy/dx, dh/dx.
// The choice comes from the problem's seed, so a problem code always reads the same.
// (The same file is in basic-integration/, limits/, optimization/ and trig/: change all four.)

// T applied to the LaTeX in a string of HTML with $…$ and $$…$$.
export const inMath = (html, T) => html.replace(/(\$\$?)([^$]+)\1/g, (_, d, t) => d + T(t) + d);

// A problem with T applied to all its LaTeX: the prompt, the steps, the messages, the solution, ….
export function rewrite(p, T) {
  const H = (s) => (typeof s === 'string' ? inMath(s, T) : s);
  const step = (s) => {
    const out = { ...s };
    for (const k of ['title', 'prompt', 'summary']) if (k in s) out[k] = H(s[k]);
    if (s.hints) out.hints = s.hints.map(H);
    if (s.rows) out.rows = s.rows.map((r) => r.map((c) => (c.tex !== undefined ? { ...c, tex: T(c.tex) } : c.text !== undefined ? { ...c, text: H(c.text) } : c)));
    if (s.check) {
      out.check = (...a) => {
        const res = s.check(...a);
        return { ...res, messages: (res.messages || []).map((m) => ({ ...m, html: H(m.html), ...(m.bare !== undefined ? { bare: H(m.bare) } : {}) })) };
      };
    }
    if (s.choices) out.choices = { ...s.choices, options: s.choices.options.map(H), why: (i) => H(s.choices.why(i)) };
    return out;
  };
  return {
    ...p,
    prompt: H(p.prompt),
    solution: H(p.solution),
    steps: p.steps.map(step),
    ...(p.stepwise ? { stepwise: p.stepwise.map(step) } : {}),
    ...(p.method ? { method: p.method.map((m) => m.map(H)) } : {}),
    ...(p.figure ? { figure: (...a) => H(p.figure(...a)) } : {}),
  };
}

// f, g and h (and F, G and H) traded around: naming(['g', 'f', 'h']) writes g for f and f for g.
const LETTER = /(?<![A-Za-z\\])[fghFGH](?![A-Za-z])/g;
export function trade(to) {
  const map = {};
  ['f', 'g', 'h'].forEach((c, i) => {
    map[c] = to[i];
    map[c.toUpperCase()] = to[i].toUpperCase();
  });
  return (t) => t.replace(LETTER, (c) => map[c]);
}
export const TRADES = [['f', 'g', 'h'], ['g', 'h', 'f'], ['h', 'f', 'g'], ['g', 'f', 'h'], ['h', 'g', 'f']];

// One function of x, written with f: name is 'f', 'g', 'h' or 'y', and the derivative is written
// with primes or (leibniz) as dy/dx. As y, f(x) is just y, but f(2) is y(2) (or y too: bare).
export function oneFunction({ name, leibniz = false, bare = false }) {
  const isY = name === 'y';
  const N = '\u0001'; // (the new name, until the end: it must not be renamed again)
  const ARG = '\\(([^()]*)\\)';
  const order = (n) => (n === 2 ? ['\\frac{d^2' + N + '}{dx^2}', "''"] : ['\\frac{d' + N + '}{dx}', "'"]);
  const deriv = (t, n) => {
    const [frac, primes] = order(n);
    return t
      .replace(new RegExp(`(?<![A-Za-z\\\\])f${primes}${ARG}`, 'g'), (_, x) => {
        if (x === 'x') return leibniz ? frac : isY ? N + primes : `${N}${primes}(x)`;
        return leibniz ? `\\left.${frac}\\right|_{x = ${x}}` : `${N}${primes}(${x})`;
      })
      .replace(new RegExp(`(?<![A-Za-z\\\\])f${primes}(?!')`, 'g'), leibniz ? frac : N + primes);
  };
  const swap = isY ? (t) => t : trade(name === 'f' ? ['f', 'g', 'h'] : name === 'g' ? ['g', 'f', 'h'] : ['h', 'g', 'f']);
  return (tex) => {
    let t = deriv(deriv(tex, 2), 1);
    if (isY) t = t.replace(new RegExp(`(?<![A-Za-z\\\\])f${ARG}`, 'g'), (_, x) => (x === 'x' || bare ? N : `${N}(${x})`)).replace(/(?<![A-Za-z\\])f(?![A-Za-z])/g, N);
    return swap(t).replaceAll(N, name);
  };
}
