// Step by step: the derivative built up above the basic-rules steps, the pieces
// shown in the last step of the other rules, and the choices
// for the product rule's and chain rule's first steps.
//
// buildTex(p, cur) is the display above the steps of the basic rules when step
// cur is the current one (cur = the number of terms once they are all done): y
// and y' term by term, with a box on the term being differentiated and empty
// squares for the derivatives not found yet.
import { N, X, U, add, mul, pow, fn, d, tex, isNeg, neg, subst, code, hasVar } from './expr.js';
import { compile, close } from './mathenv.js';
import { samples } from './problems.js';
import { makeRng } from './rng.js';

export const BOX = (t) => `\\fcolorbox{#0f766e}{#f0fdfa}{$${t}$}`;
const ASK = BOX('\\;?\\;');
const EMPTY = '\\square';
const flat = (t) => t.replace(/\s+/g, '');

// The steps of each kind, in order (see buildSteps in app.js).
export const STEP_COUNT = { product: 4, quotient: 3, chain: 5 };

// { label, lines: [display LaTeX] }: lines is empty for the product, quotient and
// chain rules, which show their pieces in the last step instead (pieces).
// names: how the function and its derivative are written (y and y', f(x) and f'(x), ...).
export function buildTex(p, cur, names = { y: 'y', dy: "y'" }) {
  if (p.kind !== 'basic') return { label: '', lines: [] };
  const done = cur >= p.terms.length;
  return { label: done ? 'The derivative' : 'The derivative so far', lines: basicLines(p, cur, done, tex(d(p.h)), names) };
}

// The last step of the product, quotient and chain rules: the pieces found in
// the steps before, with no formula. Putting them together is the point.
export function pieces(p) {
  const row = (a, A, b, B) => `${a} &= ${A} &\\qquad ${b} &= ${B}`;
  switch (p.kind) {
    case 'product':
    case 'quotient':
      return aligned([row('f(x)', tex(p.f), "f'(x)", tex(d(p.f))), row('g(x)', tex(p.g), "g'(x)", tex(d(p.g)))]);
    case 'chain':
      // what the steps before found: f, g, f', g' and f'(g(x)) (f is kept as F(u))
      return aligned([
        row('f(x)', tex(subst(p.F, 'u', X)), "f'(x)", tex(subst(d(p.F, 'u'), 'u', X))),
        row('g(x)', tex(p.g), "g'(x)", tex(d(p.g))),
        `f'\\bigl(g(x)\\bigr) &= ${tex(subst(d(p.F, 'u'), 'u', p.g))}`,
      ]);
  }
  return '';
}

const aligned = (rows) => `\\begin{aligned} ${rows.join(' \\\\[0.35em] ')} \\end{aligned}`;

// Basic rules: y and y' term by term, each derivative under its term.
const signed = (t, i) => (isNeg(t) ? ['-', tex(neg(t))] : [i ? '+' : '', tex(t)]);
function basicLines(p, cur, done, simple, { y, dy }) {
  const ts = p.terms;
  // The box takes a minus sign in with the term: it is part of what to differentiate.
  const top = ts.flatMap((t, i) => {
    const [sg, body] = signed(t, i);
    if (i !== cur) return [sg, body];
    return sg === '-' ? ['', BOX(`-${body}`)] : [sg, BOX(body)];
  });
  const bot = ts.flatMap((t, i) => (i < cur ? signed(d(t), i) : [i ? '+' : '', i === cur ? ASK : EMPTY]));
  const row = (cells) => cells.map((c) => (c ? `\\displaystyle ${c}` : '')).join(' & ');
  const lines = [`\\begin{array}{rc${'cc'.repeat(ts.length)}} ${y} &=& ${row(top)} \\\\[0.6em] ${dy} &=& ${row(bot)} \\end{array}`];
  if (done && flat(simple) !== flat(bot.join(''))) lines.push(`${dy} = ${simple}`);
  return lines;
}

// ---------- product rule: choose f and g; chain rule: choose the "outside" f and the "inside" g ----------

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
      return pow(n, 2);
    case '^':
      if (n.b.k === 'v' && n.e.k === 'n') return pow(n.b, N(n.e.q.p + n.e.q.q, n.e.q.q));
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

const shuffler = (r) => (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r.next() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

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
  const shuffle = shuffler(r);
  const derivs = shuffle([d(p.f), d(p.g)]);
  add1(derivs[0]);
  const others = shuffle([derivs[1], cousin(p.f), cousin(p.g), bump(p.f), bump(p.g), flipConst(p.f), flipConst(p.g)]);
  for (const n of [...others, ...shuffle(FILLERS)]) {
    if (chosen.length >= 6) break;
    add1(n);
  }
  return shuffle(chosen.map((c) => c.n));
}

// The chain rule: four "inside" functions g and four "outside" functions f, each
// list shuffled (f is kept as F(u), and shown as a function of x). Inside: g, x, g'
// and a look-alike of g. Outside: f, the whole function (which goes with g(x) = x:
// a split that does nothing), f' and a look-alike of f. No other pair composes to give h.
export function chainOptions(p, seed) {
  const r = makeRng((seed * 104729 + 31) >>> 0);
  const shuffle = shuffler(r);
  const xs = samples(p.domain);
  const at = (n, v, pts) => {
    const f = compile(code(n));
    return pts.map((t) => f({ [v]: t }));
  };
  const H = at(p.h, 'x', xs);
  const same = (as, bs) => as.every((a, i) => close(a, bs[i], 1e-7));
  const us = at(p.g, 'x', xs); // where the outside functions are compared
  const hU = subst(p.h, 'x', U);
  const inside = [{ n: p.g, v: us }];
  const outside = [{ n: p.F, v: at(p.F, 'u', us) }];
  // a pair that composes to h, other than the intended one and (x, h(u))
  const composes = (gi, Fo) => same(at(Fo.n, 'u', gi.v), H);
  const allowed = (gi, Fo) => (gi.n === p.g && Fo.n === p.F) || (gi.n === X && Fo.n === hU);
  const addTo = (list, other, n, v, pts) => {
    if (!hasVar(n)) return false;
    const vals = at(n, v, pts);
    if (!vals.every(Number.isFinite) || list.some((c) => same(c.v, vals))) return false;
    const c = { n, v: vals };
    const bad = other.some((o) => (list === inside ? composes(c, o) && !allowed(c, o) : composes(o, c) && !allowed(o, c)));
    if (bad) return false;
    list.push(c);
    return true;
  };
  const addIn = (n) => inside.length < 4 && addTo(inside, outside, n, 'x', xs);
  const addOut = (n) => outside.length < 4 && addTo(outside, inside, n, 'u', us);
  addIn(X);
  addOut(hU);
  addIn(d(p.g));
  addOut(d(p.F, 'u'));
  for (const n of shuffle([cousin(p.g), bump(p.g), flipConst(p.g), ...FILLERS])) addIn(n);
  const uFill = FILLERS.map((n) => subst(n, 'x', U));
  for (const n of shuffle([cousin(p.F), bump(p.F), flipConst(p.F), ...uFill])) addOut(n);
  return { inside: shuffle(inside.map((c) => c.n)), outside: shuffle(outside.map((c) => c.n)) };
}
