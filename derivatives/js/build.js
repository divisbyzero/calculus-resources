// Step by step: the derivative built up as the steps are done, and the choices
// for "Choose f and g" in the product rule.
//
// buildTex(p, cur) is the display above the steps when step cur is the current
// one (cur = the number of steps once they are all done). A box marks where the
// current step's answer goes; pieces not found yet are empty squares.
//   basic     y and y' term by term, the box moving along the terms
//   product   y' = f'g + fg', then the same with f, g, f', g' filled in as found
//   quotient  the same for (f'g - fg')/g^2
//   chain     u = g(x) and f(u), then y' = f'(u) g'(x), then with u = g(x) put back
import { N, X, add, mul, pow, fn, d, tex, isNeg, neg, subst, code, hasVar } from './expr.js';
import { compile, close } from './mathenv.js';
import { samples } from './problems.js';
import { makeRng } from './rng.js';

export const BOX = (t) => `\\fcolorbox{#0f766e}{#f0fdfa}{$${t}$}`;
const ASK = BOX('\\;?\\;');
const EMPTY = '\\square';
const P = (t) => `\\left(${t}\\right)`;
const flat = (t) => t.replace(/\s+/g, '');

// The steps of each kind, in order (see buildSteps in app.js).
export const STEP_COUNT = { product: 3, quotient: 2, chain: 4 };

// { label, lines: [display LaTeX] }
export function buildTex(p, cur) {
  const done = cur >= (p.kind === 'basic' ? p.terms.length : STEP_COUNT[p.kind]);
  const label = done ? 'The derivative' : 'The derivative so far';
  const simple = tex(d(p.h));
  // a slot: filled once its step (k) is done, boxed while it is the current one
  const slot = (k, value) => (cur > k ? P(value) : cur === k ? P(ASK) : P(EMPTY));
  switch (p.kind) {
    case 'basic':
      return { label, lines: basicLines(p, cur, done, simple) };
    case 'product': {
      // while f and g are being chosen, their boxes say which is which
      const [f, g] = cur === 0 ? [BOX('\\;f\\;'), BOX('\\;g\\;')] : [tex(p.f), tex(p.g)];
      const fg = (t) => (cur === 0 ? P(t) : slot(0, t));
      const plugged = `${slot(1, tex(d(p.f)))}${fg(g)} + ${fg(f)}${slot(2, tex(d(p.g)))}`;
      const rows = [`y' &= f'(x)\\,g(x) + f(x)\\,g'(x)`, `&= ${plugged}`];
      if (done && flat(simple) !== flat(plugged)) rows.push(`&= ${simple}`);
      return { label, lines: [aligned(rows)] };
    }
    case 'quotient': {
      const [f, g] = [tex(p.f), tex(p.g)];
      const plugged = `\\frac{${slot(0, tex(d(p.f)))}${P(g)} - ${P(f)}${slot(1, tex(d(p.g)))}}{${P(g)}^2}`;
      const rows = [`y' &= \\frac{f'(x)\\,g(x) - f(x)\\,g'(x)}{\\bigl[g(x)\\bigr]^2}`, `&= ${plugged}`];
      if (done && flat(simple) !== flat(plugged)) rows.push(`&= ${simple}`);
      return { label, lines: [`f(x) = ${f}, \\qquad g(x) = ${g}`, aligned(rows)] };
    }
    case 'chain': {
      const part = (value) => (cur > 0 ? value : cur === 0 ? ASK : EMPTY);
      const parts = `u = g(x) = ${part(tex(p.g))}, \\qquad f(u) = ${part(tex(p.F))}`;
      const rows = [`y' &= f'(u)\\,g'(x)`, `&= ${slot(1, tex(d(p.F, 'u')))}${slot(2, tex(d(p.g)))}`];
      const back = `${tex(subst(d(p.F, 'u'), 'u', p.g))} \\cdot ${P(tex(d(p.g)))}`;
      rows.push(`&= ${cur > 3 ? back : cur === 3 ? ASK : EMPTY}`);
      if (done && flat(simple) !== flat(back)) rows.push(`&= ${simple}`);
      return { label, lines: [parts, aligned(rows)] };
    }
  }
  return { label, lines: [] };
}

const aligned = (rows) => `\\begin{aligned} ${rows.join(' \\\\[0.35em] ')} \\end{aligned}`;

// Basic rules: y and y' term by term, each derivative under its term.
const signed = (t, i) => (isNeg(t) ? ['-', tex(neg(t))] : [i ? '+' : '', tex(t)]);
function basicLines(p, cur, done, simple) {
  const ts = p.terms;
  // The box takes a minus sign in with the term: it is part of what to differentiate.
  const top = ts.flatMap((t, i) => {
    const [sg, body] = signed(t, i);
    if (i !== cur) return [sg, body];
    return sg === '-' ? ['', BOX(`-${body}`)] : [sg, BOX(body)];
  });
  const bot = ts.flatMap((t, i) => (i < cur ? signed(d(t), i) : [i ? '+' : '', i === cur ? ASK : EMPTY]));
  const row = (cells) => cells.map((c) => (c ? `\\displaystyle ${c}` : '')).join(' & ');
  const lines = [`\\begin{array}{rc${'cc'.repeat(ts.length)}} y &=& ${row(top)} \\\\[0.6em] y' &=& ${row(bot)} \\end{array}`];
  if (done && flat(simple) !== flat(bot.join(''))) lines.push(`y' = ${simple}`);
  return lines;
}

// ---------- product rule: choose f and g ----------

// Look-alikes for a factor: another function of the same kind, or another power.
const SWAP = { sin: 'cos', cos: 'sin', tan: 'sec', sec: 'tan', csc: 'cot', cot: 'csc', exp: 'ln', ln: 'exp', asin: 'acos', acos: 'asin', atan: 'asin' };
function cousin(n) {
  switch (n.k) {
    case 'f':
      return n.f === 'log' ? pow(N(n.base), n.a) : fn(SWAP[n.f], n.a);
    case '^':
      return n.b.k === 'n' && n.b.q.q === 1 ? fn('log', n.e, n.b.q.p) : n;
    case '*':
      return mul(...n.a.map(cousin));
    case '+':
      return add(...n.a.map(cousin));
  }
  return n;
}
function bump(n) {
  switch (n.k) {
    case 'v':
      return pow(X, 2);
    case '^':
      if (n.b.k === 'v' && n.e.k === 'n') return pow(X, N(n.e.q.p + n.e.q.q, n.e.q.q));
      return n;
    case '*':
      return mul(...n.a.map(bump));
    case '+':
      return add(...n.a.map(bump));
  }
  return n;
}
const flipConst = (n) => (n.k === '+' ? add(...n.a.map((t) => (t.k === 'n' ? neg(t) : t))) : n);
const FILLERS = [X, pow(X, 2), fn('sin', X), fn('cos', X), fn('exp', X), fn('ln', X)];

// Six functions (five if look-alikes run short), shuffled: f and g, and others
// chosen so that no other two of them multiply to give h. One of the others is
// the derivative of f or g whenever that is a function of x, since mixing up a
// factor and its derivative is the mistake to catch.
export function productOptions(p, seed) {
  const r = makeRng((seed * 7919 + 17) >>> 0);
  const xs = samples(p.domain);
  const vals = (n) => {
    const f = compile(code(n));
    return xs.map((x) => f({ x }));
  };
  const H = vals(p.h);
  const same = (as, bs) => as.every((a, i) => close(a, bs[i], 1e-7));
  const chosen = [p.f, p.g].map((n) => ({ n, v: vals(n) }));
  const add1 = (n) => {
    if (!hasVar(n)) return false;
    const v = vals(n);
    if (!v.every(Number.isFinite)) return false;
    if (chosen.some((c) => same(c.v, v))) return false;
    if (same(v.map((a) => a * a), H)) return false;
    if (chosen.some((c) => same(c.v.map((a, i) => a * v[i]), H))) return false;
    chosen.push({ n, v });
    return true;
  };
  const shuffle = (arr) => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(r.next() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const derivs = shuffle([d(p.f), d(p.g)]);
  add1(derivs[0]);
  const others = shuffle([derivs[1], cousin(p.f), cousin(p.g), bump(p.f), bump(p.g), flipConst(p.f), flipConst(p.g)]);
  for (const n of [...others, ...shuffle(FILLERS)]) {
    if (chosen.length >= 6) break;
    add1(n);
  }
  return shuffle(chosen.map((c) => c.n));
}
