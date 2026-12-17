// The problems. generate(kind, flags, seed) always gives the same problem for the
// same arguments, so a problem code in the URL reproduces it. flags.inv adds the
// inverse trig functions, and flags.bases adds a^x and log_a x, for bases other than e.
//
// A problem:
//   kind     basic | product | quotient | chain | mixed | trick
//   h        the function to differentiate (an expression in x; see expr.js)
//   dh       its derivative
//   domain   an x-interval where h and dh are defined (answers are checked there)
//   terms    (basic) the terms of the sum
//   f, g     (product, quotient) the two factors, or the numerator and denominator
//   F, g     (chain) the "outside" function, kept as F(u) and shown as f(x), and the "inside" function g(x)
// "Which rule?" problems also have rule (the first rule to use) and from (the kind
// they were made as). The trick examples (kind 'trick') also carry their own
// explanations: see TRICKS below.
//
// tests/problems.test.mjs checks every kind for many seeds: run it after any change.
import { makeRng } from './rng.js';
import { N, X, U, add, mul, pow, fn, neg, div, subst, d, code, tex, parts, powerForm, hasVar } from './expr.js';
import { split } from './rules.js';
import { compile } from './mathenv.js';
import { Q } from './q.js';

export const KINDS = ['basic', 'product', 'quotient', 'chain', 'mixed', 'which'];
export const flagsCode = (f) => (f.inv ? 'i' : '') + (f.bases ? 'b' : '');
export const parseFlags = (s = '') => ({ inv: s.includes('i'), bases: s.includes('b') });

const BASES = [2, 3, 5, 10];

// Sample points in the domain, for checking answers.
export function samples([lo, hi], n = 9) {
  return Array.from({ length: n }, (_, i) => lo + ((hi - lo) * (i + 0.37)) / n);
}
const DOMAINS = [[0.3, 1.3], [0.2, 0.9], [1.2, 2.4], [0.1, 0.45], [0.05, 0.25], [2.2, 3.4]];

// The expressions that must stay away from 0 for n to be defined and smooth:
// denominators, the insides of roots and logs, cos under tan and sec, and so on.
function dangers(n, out = []) {
  switch (n.k) {
    case '+':
    case '*':
      n.a.forEach((t) => dangers(t, out));
      break;
    case '^':
      if (n.e.k === 'n' && (n.e.q.p < 0 || n.e.q.q !== 1) && hasVar(n.b)) out.push(n.b);
      dangers(n.b, out);
      dangers(n.e, out);
      break;
    case 'f':
      if (n.f === 'ln' || n.f === 'log') out.push(n.a);
      if (n.f === 'tan' || n.f === 'sec') out.push(fn('cos', n.a));
      if (n.f === 'csc' || n.f === 'cot') out.push(fn('sin', n.a));
      if (n.f === 'asin' || n.f === 'acos') out.push(add(N(1), neg(pow(n.a, 2))));
      dangers(n.a, out);
      break;
  }
  return out;
}

// Add the derivative and a domain; null if there is no good domain. On a good
// domain, everything is defined, with nothing near a singularity, and the function
// doesn't change too fast to read (as sin(e^{7x}) would).
function finish(p) {
  p.dh = d(p.h);
  const [h, dh] = [p.h, p.dh].map((e) => compile(code(e)));
  const risky = dangers(p.h).map((e) => compile(code(e)));
  const ok = (dom) => {
    const grid = samples(dom, 120);
    if (!grid.every((x) => Math.abs(h({ x })) < 1e4 && Math.abs(dh({ x })) < 1e3)) return false;
    return risky.every((f) => {
      const vs = grid.map((x) => f({ x }));
      return vs.every((v) => Number.isFinite(v) && Math.abs(v) > 0.02 && Math.sign(v) === Math.sign(vs[0]));
    });
  };
  const fs = [h, dh];
  const dom = DOMAINS.find(ok);
  if (!dom) return null;
  if (samples(dom).every((x) => Math.abs(fs[1]({ x })) < 1e-6)) return null; // a constant in disguise
  p.domain = dom;
  return p;
}

function retry(make) {
  for (let i = 0; i < 200; i++) {
    const p = make();
    if (p) return p;
  }
  throw new Error('no problem found');
}

const rngFor = (kind, flags, seed) =>
  makeRng(seed * 7919 + KINDS.indexOf(kind) * 104729 + ((flags.inv ? 1 : 0) + (flags.bases ? 2 : 0)) * 1299709 + 17);

export function generate(kind, flags, seed) {
  const r = rngFor(kind, flags, seed);
  if (kind === 'which') return genWhich(r, flags, seed);
  return GEN[kind](r, flags);
}

// The first rule to use on h, as a choice in "Which rule?".
export function ruleOf(h) {
  const s = split(h);
  return s.rule === 'product' || s.rule === 'quotient' || s.rule === 'chain' ? s.rule : 'basic';
}

// ---------- building blocks ----------

function shuffle(r, arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r.next() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// A basic function's name. With a toggle on, its functions come up about 30% of the time.
// allow limits the choice (falling back to sin, cos, exp, ln); exclude rules some out.
function pickFn(r, flags, { allow, exclude = [] } = {}) {
  const roll = r.next();
  let pool;
  if (flags.inv && roll < 0.3) pool = ['asin', 'acos', 'atan'];
  else if (flags.bases && roll > 0.7) pool = ['expb', 'logb'];
  else pool = ['sin', 'sin', 'cos', 'cos', 'tan', 'sec', 'csc', 'cot', 'exp', 'exp', 'ln', 'ln'];
  const fits = (n) => (!allow || allow.includes(n)) && !exclude.includes(n);
  let list = pool.filter(fits);
  if (!list.length) list = ['sin', 'cos', 'exp', 'ln'].filter(fits);
  return r.pick(list);
}
function basicOf(name, a, r) {
  if (name === 'expb') return pow(N(r.pick(BASES)), a);
  if (name === 'logb') return fn('log', a, r.pick(BASES));
  return fn(name, a);
}

// Polynomials and powers of x.
const mono = (r) => mul(r.pick([1, 1, 2, 3, 4, 5]), pow(X, r.int(2, 5)));
function binom(r) {
  const b = N(r.sign() * r.int(1, 9));
  switch (r.int(0, 3)) {
    case 0:
      return add(mul(r.int(1, 5), X), b);
    case 1:
      return add(pow(X, 2), b);
    case 2:
      return add(mul(r.int(2, 5), pow(X, 2)), b);
    default:
      return add(pow(X, 3), b);
  }
}
function alg(r) {
  switch (r.pick(['mono', 'mono', 'binom', 'sqrt'])) {
    case 'mono':
      return mono(r);
    case 'binom':
      return binom(r);
    default:
      return mul(r.pick([1, 2, 3]), pow(X, N(1, 2)));
  }
}

// ---------- basic: a sum of basic functions ----------

function genBasic(r, flags) {
  return retry(() => {
    const sign = () => r.sign();
    const terms = [mul(r.int(1, 9), pow(X, r.int(2, 7)))];
    const c = sign() * r.int(1, 8);
    const root = r.pick(['sqrt', 'cbrt', 'recip', 'recip', 'rsqrt', 'frac']);
    const rootTerm = {
      sqrt: () => pow(X, N(1, 2)),
      cbrt: () => pow(X, N(1, 3)),
      recip: () => pow(X, -r.int(1, 4)),
      rsqrt: () => pow(X, N(-1, 2)),
      frac: () => pow(X, r.pick([N(3, 2), N(2, 3), N(5, 2), N(4, 3)])),
    }[root]();
    terms.push(mul(c, rootTerm));
    const f1 = pickFn(r, flags);
    terms.push(mul(r.pick([1, 1, 2, 3, 4, 5, -1, -2, -3]), basicOf(f1, X, r)));
    let order = shuffle(r, terms);
    const extra = r.next();
    if (extra < 0.45) order.push(N(sign() * r.int(1, 12)));
    else if (extra < 0.7) {
      const f2 = pickFn(r, flags, { exclude: [f1] });
      order = shuffle(r, [...order, mul(r.pick([1, 2, 3, -1, -2, -4]), basicOf(f2, X, r))]);
    }
    const h = add(...order);
    return finish({ kind: 'basic', h, terms: h.k === '+' ? h.a : [h] });
  });
}

// ---------- product: two factors ----------

// Products that simplify (tan x cos x = sin x) or are trivial.
const BAD_PAIRS = ['sec cos', 'csc sin', 'csc cos', 'sec sin', 'tan cot', 'tan cos', 'cot sin', 'sec cot', 'csc tan', 'expb expb', 'logb logb'];
const badPair = (a, b) => BAD_PAIRS.includes(`${a} ${b}`) || BAD_PAIRS.includes(`${b} ${a}`) || a === b;

function genProduct(r, flags) {
  return retry(() => {
    const style = r.pick(['alg', 'alg', 'alg', 'x', 'trans', 'trans', 'binom']);
    let f;
    let g;
    if (style === 'binom') {
      f = binom(r);
      g = binom(r);
    } else if (style === 'trans') {
      const a = pickFn(r, flags);
      const b = pickFn(r, flags, { exclude: [a] });
      if (badPair(a, b)) return null;
      f = basicOf(a, X, r);
      g = basicOf(b, X, r);
    } else {
      f = style === 'x' ? X : alg(r);
      g = basicOf(pickFn(r, flags), X, r);
    }
    const h = mul(f, g);
    const { top, bot } = parts(h);
    if (top.length + bot.length !== 2) return null;
    const s = split(h);
    if (s.rule !== 'product') return null;
    return finish({ kind: 'product', h, f: s.f, g: s.g });
  });
}

// ---------- quotient: numerator and denominator ----------

function genQuotient(r, flags) {
  return retry(() => {
    const style = r.pick(['alg/alg', 'alg/alg', 'trans/alg', 'trans/alg', 'alg/trans', 'trans/sum', 'trans/sum']);
    let f;
    let g;
    if (style === 'alg/alg') {
      f = r.pick([() => X, () => mul(r.int(2, 5), X), () => pow(X, 2), () => binom(r)])();
      g = binom(r);
    } else if (style === 'trans/alg') {
      f = basicOf(pickFn(r, flags), X, r);
      g = r.next() < 0.4 ? pow(X, r.int(1, 3)) : binom(r);
    } else if (style === 'alg/trans') {
      f = r.pick([() => X, () => pow(X, 2), () => binom(r)])();
      g = basicOf(pickFn(r, flags, { allow: ['sin', 'cos', 'tan', 'exp', 'ln', 'atan', 'expb', 'logb'] }), X, r);
    } else {
      const a = pickFn(r, flags, { allow: ['sin', 'cos', 'exp', 'ln', 'atan', 'expb'] });
      const b = r.pick(['sin', 'cos', 'exp', 'ln'].filter((n) => n !== a || n === 'exp'));
      f = r.next() < 0.25 ? X : basicOf(a, X, r);
      g = add(N(r.int(1, 3)), mul(r.pick([1, 1, -1]), basicOf(b, X, r)));
    }
    const h = div(f, g);
    const s = split(h);
    if (s.rule !== 'quotient') return null;
    return finish({ kind: 'quotient', h, f: s.f, g: s.g });
  });
}

// ---------- chain: an "outside" function of an "inside" function ----------

const INNER = {
  kx: (r) => mul(r.int(2, 7), X),
  negkx: (r) => mul(-r.int(1, 5), X),
  ax_b: (r) => add(mul(r.int(2, 6), X), N(r.sign() * r.int(1, 9))),
  quad: (r) => add(mul(r.int(1, 5), pow(X, 2)), N(r.sign() * r.int(1, 9))),
  quadPos: (r) => add(mul(r.int(1, 4), pow(X, 2)), N(r.int(1, 9))),
  cubic: (r) => add(pow(X, 3), mul(r.sign() * r.int(1, 5), X)),
  cubicPos: (r) => add(pow(X, 3), N(r.int(1, 8))),
  xn: (r) => mul(r.pick([1, 1, 2, 3]), pow(X, r.int(2, 4))),
  negxn: (r) => mul(r.pick([-1, -1, -2]), pow(X, r.int(2, 3))),
  sqrt: () => pow(X, N(1, 2)),
  sin: () => fn('sin', X),
  cos: () => fn('cos', X),
  tan: () => fn('tan', X),
  exp: () => fn('exp', X),
  ln: () => fn('ln', X),
  expPlus: (r) => add(N(r.int(1, 5)), fn('exp', X)),
};

// Outside functions, with the inside functions that go with them (avoiding ones that
// simplify away, such as ln(e^x), or powers of kx, which expand to a constant times x^n).
const OUTER = [
  { id: 'pow', w: 4, make: (r) => pow(U, r.int(2, 9)), inner: ['ax_b', 'quad', 'cubic', 'sin', 'cos', 'tan', 'ln', 'expPlus'] },
  { id: 'sqrt', w: 2, make: () => pow(U, N(1, 2)), inner: ['ax_b', 'quadPos', 'cubicPos', 'expPlus', 'sin'] },
  { id: 'recip', w: 1, make: (r) => mul(r.pick([1, 1, 2, 3, 4]), pow(U, -r.int(1, 3))), inner: ['ax_b', 'quadPos', 'expPlus'] },
  { id: 'sin', w: 2, make: () => fn('sin', U), inner: ['kx', 'xn', 'quad', 'sqrt', 'exp', 'ln'] },
  { id: 'cos', w: 2, make: () => fn('cos', U), inner: ['kx', 'xn', 'quad', 'sqrt', 'exp', 'ln'] },
  { id: 'tan', w: 1, make: () => fn('tan', U), inner: ['kx', 'xn', 'sqrt'] },
  { id: 'sec', w: 1, make: () => fn('sec', U), inner: ['kx', 'xn'] },
  { id: 'exp', w: 3, make: () => fn('exp', U), inner: ['kx', 'negkx', 'xn', 'negxn', 'quad', 'sin', 'cos', 'tan', 'sqrt'] },
  { id: 'ln', w: 2, make: () => fn('ln', U), inner: ['quadPos', 'cubicPos', 'sin', 'cos', 'expPlus', 'ax_b'] },
  { id: 'asin', w: 1, set: 'inv', make: () => fn('asin', U), inner: ['kx', 'xn'] },
  { id: 'acos', w: 1, set: 'inv', make: () => fn('acos', U), inner: ['kx', 'xn'] },
  { id: 'atan', w: 2, set: 'inv', make: () => fn('atan', U), inner: ['kx', 'xn', 'exp', 'sqrt', 'ax_b'] },
  { id: 'expb', w: 1, set: 'bases', make: (r) => pow(N(r.pick(BASES)), U), inner: ['kx', 'negkx', 'xn', 'negxn', 'sin', 'quad'] },
  { id: 'logb', w: 1, set: 'bases', make: (r) => fn('log', U, r.pick(BASES)), inner: ['quadPos', 'ax_b', 'cubicPos'] },
];

function weighted(r, list) {
  const total = list.reduce((s, o) => s + o.w, 0);
  let t = r.next() * total;
  for (const o of list) if ((t -= o.w) < 0) return o;
  return list[list.length - 1];
}

// A chain: F(u) and g(x). ids limits the outside functions, inners the inside ones.
function chainParts(r, flags, ids, inners) {
  const roll = r.next();
  const set = flags.inv && roll < 0.3 ? 'inv' : flags.bases && roll > 0.7 ? 'bases' : 'core';
  let outers = OUTER.filter((o) => (o.set || 'core') === set && (!ids || ids.includes(o.id)));
  if (!outers.length) outers = OUTER.filter((o) => !o.set && (!ids || ids.includes(o.id)));
  const o = weighted(r, outers);
  const ins = o.inner.filter((k) => !inners || inners.includes(k));
  const g = INNER[r.pick(ins.length ? ins : o.inner)](r);
  return { F: o.make(r), g, outer: o.id };
}

function genChain(r, flags) {
  return retry(() => {
    const { F, g } = chainParts(r, flags);
    const h = subst(F, 'u', g);
    const s = split(h);
    if (s.rule !== 'chain' || code(s.g) !== code(g)) return null;
    return finish({ kind: 'chain', h, F: s.F, g: s.g });
  });
}

// ---------- mixed: more than one rule ----------

function genMixed(r, flags) {
  return retry(() => {
    const style = r.pick(['alg*chain', 'alg*chain', 'trans*chain', 'chain/alg', 'alg/chain', 'chain(chain)', 'chain(chain)', 'chain(product)']);
    const chain = (ids, inners) => {
      const { F, g } = chainParts(r, flags, ids, inners);
      return subst(F, 'u', g);
    };
    let h;
    switch (style) {
      case 'alg*chain':
        h = mul(r.pick([() => X, () => pow(X, r.int(2, 4)), () => mul(r.int(2, 4), X)])(), chain(['exp', 'sin', 'cos', 'ln', 'sqrt', 'pow', 'atan', 'expb']));
        break;
      case 'trans*chain':
        h = mul(basicOf(pickFn(r, flags, { allow: ['sin', 'cos', 'exp', 'ln'] }), X, r), chain(['exp', 'sin', 'cos', 'sqrt'], ['kx', 'xn', 'quad', 'quadPos', 'ax_b']));
        break;
      case 'chain/alg':
        h = div(chain(['exp', 'sin', 'cos', 'ln'], ['kx', 'xn', 'quadPos']), r.pick([() => X, () => pow(X, 2), () => binom(r)])());
        break;
      case 'alg/chain':
        h = div(r.pick([X, pow(X, 2)]), chain(['sqrt', 'exp', 'pow'], ['kx', 'xn', 'ax_b', 'quadPos', 'sin']));
        break;
      case 'chain(chain)': {
        const inner = chain(['sin', 'cos', 'tan', 'exp', 'sqrt'], ['kx', 'xn', 'ax_b']);
        const innerTop = split(inner);
        const k = r.pick(['pow', 'exp', 'sqrt', 'ln', 'sin', 'cos']);
        const innerOuter = innerTop.F.k === 'f' ? innerTop.F.f : innerTop.F.k === '^' ? 'pow' : '';
        // Nothing that simplifies away or merges: no ln(e^...), roots of roots, sin(sin ...).
        if ((k === 'ln' && innerOuter === 'exp') || ((k === 'pow' || k === 'sqrt') && innerOuter === 'pow') || k === innerOuter) return null;
        const F = { pow: () => pow(U, r.int(2, 5)), exp: () => fn('exp', U), sqrt: () => pow(U, N(1, 2)), ln: () => fn('ln', U), sin: () => fn('sin', U), cos: () => fn('cos', U) }[k]();
        h = subst(F, 'u', inner);
        break;
      }
      default: {
        const inner = mul(r.pick([X, pow(X, 2)]), basicOf(pickFn(r, flags, { allow: ['sin', 'cos', 'exp', 'ln'] }), X, r));
        const F = r.pick([() => fn('exp', U), () => fn('sin', U), () => fn('cos', U), () => pow(U, N(1, 2))])();
        h = subst(F, 'u', inner);
      }
    }
    // It must really take two rules (sqrt(e^{2x}) is just e^x), with the factors still apart.
    const s = split(h);
    const needsRule = (n) => ['product', 'quotient', 'chain'].includes(split(n).rule);
    if (s.rule === 'product' || s.rule === 'quotient') {
      const { top, bot } = parts(h);
      if (top.length + bot.length !== 2 || !(needsRule(s.f) || needsRule(s.g))) return null;
    } else if (s.rule !== 'chain' || !needsRule(s.g)) return null;
    return finish({ kind: 'mixed', h });
  });
}

// ---------- which rule? ----------

// A node kept exactly as written (the constructors would tidy it up):
const raw = (k, a) => ({ k, a });
const rawPow = (b, e) => ({ k: '^', b, e });

// Functions where a little algebra first beats the obvious rule. Each gives
// h, simple (the tidier form, as LaTeX), why (why the basic rules are the way to go),
// alt (what to say about each other choice: [kind, html]), and hints.
const TRICKS = [
  // (x^3 + 1)/4: dividing by a constant
  (r) => {
    const n = r.int(2, 5);
    const k = r.pick([2, 3, 4, 5, 6]);
    const top = add(pow(X, n), N(r.sign() * r.int(1, 9)));
    const h = raw('*', [top, rawPow(N(k), N(-1))]);
    const simple = `\\frac{1}{${k}}\\left(${tex(top)}\\right)`;
    return {
      h,
      simple,
      why: `The denominator is a constant, so this is $${simple}{:}$ a constant times a polynomial. The constant multiple and power rules do it.`,
      alt: {
        quotient: ['warn', `The quotient rule works, but the denominator is just the constant $${k}.$ It’s quicker to write the function as $${simple}.$`],
        product: ['bad', `The only thing multiplying the polynomial is the constant $\\frac{1}{${k}},$ so the constant multiple rule is enough.`],
        chain: ['bad', 'Nothing here is a function of another function: it’s a polynomial divided by a constant.'],
      },
      hints: [`Dividing by $${k}$ is multiplying by $\\frac{1}{${k}}{:}$ $${tex(h)} = ${simple}.$`],
    };
  },
  // sin x / 5
  (r) => {
    const name = r.pick(['sin', 'cos', 'tan', 'ln']); // not e^x: it would be its own derivative
    const k = r.pick([2, 3, 4, 5, 6, 8]);
    const top = fn(name, X);
    const h = raw('*', [top, rawPow(N(k), N(-1))]);
    const simple = `\\frac{1}{${k}}${tex(top)}`;
    return {
      h,
      simple,
      why: `The denominator is a constant: this is $${simple},$ so the constant multiple rule and the derivative of $${tex(top)}$ do it.`,
      alt: {
        quotient: ['warn', `The quotient rule works, but the denominator is just the constant $${k}.$ It’s quicker to write the function as $${simple}.$`],
        product: ['bad', `The only thing multiplying $${tex(top)}$ is the constant $\\frac{1}{${k}},$ so the constant multiple rule is enough.`],
        chain: ['bad', `The function is applied to $x$ itself, so no chain rule is needed.`],
      },
      hints: [`Dividing by $${k}$ is multiplying by $\\frac{1}{${k}}.$`],
    };
  },
  // 5/x^2, 3/sqrt(x): rewrite as a power
  (r) => {
    const c = r.int(1, 9);
    const e = r.pick([Q(-1), Q(-2), Q(-3), Q(-4), Q(-1, 2), Q(-1, 3), Q(-3, 2)]);
    const h = mul(c, pow(X, { k: 'n', q: e }));
    const simple = powerForm(Q(c), e);
    return {
      h,
      simple,
      why: `Write it as a power: $${tex(h)} = ${simple}.$ Then the power rule does it in one step.`,
      alt: {
        quotient: ['warn', `The quotient rule works, but it’s quicker to write the function as $${simple}$ and use the power rule.`],
        product: ['bad', `Nothing is multiplied except a constant. Write it as $${simple}$ and use the power rule.`],
        chain: ['warn', `The chain rule can be made to work, but it’s quicker to write the function as $${simple}$ and use the power rule.`],
      },
      hints: [`Write it as a power of $x{:}$ $${tex(h)} = ${simple}.$`],
    };
  },
  // x^2 sqrt(x), x^3 / sqrt(x): combine the powers
  (r) => {
    const n = r.int(1, 4);
    const e = r.pick([Q(1, 2), Q(1, 3), Q(-1, 2)]);
    const root = e.p < 0 ? rawPow(X, { k: 'n', q: e }) : pow(X, { k: 'n', q: e });
    const h = raw('*', [pow(X, n), root]);
    const total = Q(n * e.q + e.p, e.q);
    const simple = powerForm(Q(1), total);
    const quotient = e.p < 0;
    return {
      h,
      simple,
      why: `Combine the powers first: $${tex(h)} = ${simple}.$ Then use the power rule.`,
      alt: {
        quotient: quotient
          ? ['warn', `The quotient rule works, but it’s quicker to combine the powers first: $${tex(h)} = ${simple}.$`]
          : ['bad', 'Nothing is divided by a function of $x$ here.'],
        product: quotient
          ? ['bad', `It’s written as a quotient, not a product. Either way, it’s quicker to combine the powers first: $${tex(h)} = ${simple}.$`]
          : ['warn', `The product rule works, but it’s quicker to combine the powers first: $${tex(h)} = ${simple}.$`],
        chain: ['bad', 'Both powers are powers of $x$ itself, so no chain rule is needed.'],
      },
      hints: [`Write both as powers of $x,$ then add the exponents (or subtract them, for a quotient).`],
    };
  },
  // (x^3 + 2x)/x: simplify first
  (r) => {
    const a = r.int(2, 4);
    const b = r.int(1, 9);
    const top = add(pow(X, a), mul(b, X));
    const h = div(top, X);
    const simple = tex(add(pow(X, a - 1), N(b)));
    return {
      h,
      simple,
      why: `Simplify first: dividing each term by $x$ gives $${simple}.$ Then use the power rule, term by term.`,
      alt: {
        quotient: ['warn', `The quotient rule works, but it’s quicker to simplify first: $${tex(h)} = ${simple}.$`],
        product: ['bad', `It’s written as a quotient, not a product. Either way, it’s quicker to simplify first: $${tex(h)} = ${simple}.$`],
        chain: ['bad', 'Nothing here is a function of another function. Try simplifying the fraction.'],
      },
      hints: ['Divide each term of the numerator by $x.$'],
    };
  },
  // (x^2 - 9)/(x - 3): factor and cancel
  (r) => {
    const a = r.int(1, 6);
    const h = div(add(pow(X, 2), N(-a * a)), add(X, N(-a)));
    const simple = `x + ${a}`;
    return {
      h,
      simple,
      why: `Factor and cancel: $${tex(h)} = \\frac{(x - ${a})(x + ${a})}{x - ${a}} = ${simple}$ (for $x \\ne ${a}$). Its derivative is $1.$`,
      alt: {
        quotient: ['warn', `The quotient rule works, but it’s quicker to factor the numerator and cancel: $${tex(h)} = ${simple}.$`],
        product: ['bad', `It’s written as a quotient, not a product. Either way, it’s quicker to factor and cancel: $${tex(h)} = ${simple}.$`],
        chain: ['bad', 'Nothing here is a function of another function. Try factoring the numerator.'],
      },
      hints: ['Factor the numerator: it’s a difference of squares.'],
    };
  },
];

function genWhich(r, flags, seed) {
  const from = r.pick(['basic', 'basic', 'product', 'product', 'quotient', 'quotient', 'chain', 'chain', 'chain', 'mixed', 'mixed', 'trick', 'trick', 'trick']);
  if (from === 'trick') {
    const t = r.pick(TRICKS)(r);
    const p = finish({ kind: 'trick', ...t, rule: 'basic', from });
    if (p) return p;
    return { ...generate('chain', flags, seed), rule: 'chain', from: 'chain' };
  }
  // The same problem as in that mode, so its steps (after choosing the rule) match it.
  const p = generate(from, flags, seed);
  return { ...p, rule: ruleOf(p.h), from };
}

const GEN = { basic: genBasic, product: genProduct, quotient: genQuotient, chain: genChain, mixed: genMixed };
