// Expressions: a small tree, with constructors that tidy up as they build (so
// that derivatives come out readable), symbolic differentiation, and printers
// to LaTeX (tex, for display) and math.js code (code, for checking answers).
//
// Kinds of node:
//   { k: 'n', q }             a rational number, q = { p, q }
//   { k: 'v', name }          the variable: x, or u for the outside function in the chain rule
//   { k: '+', a: [terms] }
//   { k: '*', a: [factors] }  at most one number, and it comes first
//   { k: '^', b, e }          base and exponent; 1/f is f^-1
//   { k: 'f', f, a, base }    a function of a: sin cos tan sec csc cot exp ln log asin acos atan
//                             (base is the base of log)
//
// Always build with the constructors (N, add, mul, pow, fn, ...), never by hand,
// except to keep a form on purpose (see the "Which rule?" examples in problems.js).
import { Q, qmul, qadd, qtex, qexp } from './q.js';

export const N = (p, q = 1) => ({ k: 'n', q: Q(p, q) });
const num = (q) => ({ k: 'n', q });
export const X = { k: 'v', name: 'x' };
export const U = { k: 'v', name: 'u' };
const one = (q) => q.p === 1 && q.q === 1;

export const TRIG = ['sin', 'cos', 'tan', 'sec', 'csc', 'cot'];
const TRIG_SET = new Set(TRIG);

export function hasVar(n) {
  switch (n.k) {
    case 'n':
      return false;
    case 'v':
      return true;
    case '+':
    case '*':
      return n.a.some(hasVar);
    case '^':
      return hasVar(n.b) || hasVar(n.e);
    case 'f':
      return hasVar(n.a);
  }
  throw new Error(`bad node ${JSON.stringify(n)}`);
}

// ---------- math.js code ----------

export function code(n) {
  switch (n.k) {
    case 'n':
      return n.q.q === 1 ? (n.q.p < 0 ? `(${n.q.p})` : `${n.q.p}`) : `(${n.q.p}/${n.q.q})`;
    case 'v':
      return n.name;
    case '+':
      return `(${n.a.map(code).join(' + ')})`;
    case '*':
      return `(${n.a.map(code).join(' * ')})`;
    case '^':
      return `(${code(n.b)})^(${code(n.e)})`;
    case 'f':
      if (n.f === 'ln') return `log(${code(n.a)})`;
      if (n.f === 'log') return `logb(${n.base}, ${code(n.a)})`;
      return `${n.f}(${code(n.a)})`;
  }
  throw new Error(`bad node ${JSON.stringify(n)}`);
}

// ---------- constructors ----------

// Split a term into its number coefficient and the rest: 3x^2 -> [3, x^2].
function coefOf(t) {
  if (t.k === '*' && t.a[0].k === 'n') {
    const rest = t.a.slice(1);
    return [t.a[0].q, rest.length === 1 ? rest[0] : { k: '*', a: rest }];
  }
  return [Q(1), t];
}
function withCoef(c, rest) {
  if (one(c)) return rest;
  return { k: '*', a: [num(c), ...(rest.k === '*' ? rest.a : [rest])] };
}
const termKey = (rest) => (rest.k === '*' ? rest.a.map(code).sort().join('*') : code(rest));

// A sum. Like terms are combined (2x + 3x = 5x), and the numbers are added
// together where the first one was (so x^2 + 1 and 1 - x^2 both keep their order).
export function add(...xs) {
  const terms = [];
  const push = (t) => (t.k === '+' ? t.a.forEach(push) : terms.push(t));
  xs.forEach((t) => push(typeof t === 'number' ? N(t) : t));
  const out = [];
  let numSlot = null;
  for (const t of terms) {
    if (t.k === 'n') {
      if (numSlot) numSlot.c = qadd(numSlot.c, t.q);
      else out.push((numSlot = { c: t.q, rest: null }));
      continue;
    }
    const [c, rest] = coefOf(t);
    const key = termKey(rest);
    const prev = out.find((o) => o.key === key);
    if (prev) prev.c = qadd(prev.c, c);
    else out.push({ c, rest, key });
  }
  const res = out.filter((o) => o.c.p !== 0).map((o) => (o.rest ? withCoef(o.c, o.rest) : num(o.c)));
  if (!res.length) return N(0);
  return res.length === 1 ? res[0] : { k: '+', a: res };
}

// Order of factors in a product, as textbooks write them: the number, powers of the
// variable, sums, exponentials (e^x, 2^x), constants (ln 2), then other functions:
// x^2 e^x, 2^x ln 2, e^x cos x.
function category(f) {
  const b = f.k === '^' && f.e.k === 'n' ? f.b : f;
  if (!hasVar(f)) return 3;
  if (b.k === 'v') return 0;
  if (b.k === '+') return 1;
  if ((b.k === 'f' && b.f === 'exp') || (b.k === '^' && !hasVar(b.b))) return 2;
  return 4;
}

// A product. Numbers are multiplied together, and powers of the same base are
// combined (x^3 * x^-1 = x^2).
export function mul(...xs) {
  const fs = [];
  const push = (t) => (t.k === '*' ? t.a.forEach(push) : fs.push(t));
  xs.forEach((t) => push(typeof t === 'number' ? N(t) : t));
  let c = Q(1);
  const groups = [];
  for (const f of fs) {
    if (f.k === 'n') {
      c = qmul(c, f.q);
      continue;
    }
    let base = f;
    let e = Q(1);
    if (f.k === '^' && f.e.k === 'n') {
      base = f.b;
      e = f.e.q;
    }
    const key = code(base);
    const g = groups.find((gr) => gr.key === key);
    if (g) g.e = qadd(g.e, e);
    else groups.push({ base, e, key });
  }
  if (c.p === 0) return N(0);
  let factors = [];
  for (const g of groups) {
    if (g.e.p === 0) continue;
    const f = pow(g.base, num(g.e));
    for (const h of f.k === '*' ? f.a : [f]) {
      if (h.k === 'n') c = qmul(c, h.q);
      else factors.push(h);
    }
  }
  factors = factors
    .map((f, i) => ({ f, i, c: category(f) }))
    .sort((a, b) => a.c - b.c || a.i - b.i)
    .map((o) => o.f);
  if (!factors.length) return num(c);
  if (one(c) && factors.length === 1) return factors[0];
  return { k: '*', a: one(c) ? factors : [num(c), ...factors] };
}

// A power. (The variable is positive wherever these are used, so (x^a)^b = x^(ab).)
export function pow(b, e) {
  if (typeof e === 'number') e = N(e);
  if (e.k === 'n') {
    const r = e.q;
    if (r.p === 0) return N(1);
    if (one(r)) return b;
    if (b.k === 'n' && r.q === 1) {
      const n = Math.abs(r.p);
      const q = Q(b.q.p ** n, b.q.q ** n);
      return r.p > 0 ? num(q) : num(Q(q.q, q.p));
    }
    if (b.k === '^' && b.e.k === 'n') return pow(b.b, num(qmul(b.e.q, r)));
    if (b.k === '*' && r.q === 1) return mul(...b.a.map((f) => pow(f, e)));
    if (b.k === 'f' && b.f === 'exp' && r.p > 0) return fn('exp', mul(e, b.a));
  }
  return { k: '^', b, e };
}

export const fn = (f, a, base) => (f === 'log' ? { k: 'f', f, a, base } : { k: 'f', f, a });
export const neg = (a) => mul(-1, a);
export const sub = (a, b) => add(a, neg(b));
export const div = (a, b) => mul(a, pow(b, -1));

// Replace the variable name with the expression r.
export function subst(n, name, r) {
  switch (n.k) {
    case 'n':
      return n;
    case 'v':
      return n.name === name ? r : n;
    case '+':
      return add(...n.a.map((t) => subst(t, name, r)));
    case '*':
      return mul(...n.a.map((t) => subst(t, name, r)));
    case '^':
      return pow(subst(n.b, name, r), subst(n.e, name, r));
    case 'f':
      return fn(n.f, subst(n.a, name, r), n.base);
  }
  throw new Error(`bad node ${JSON.stringify(n)}`);
}

// ---------- the structure of a product ----------

// The factors of a product, sorted into constants (numbers, ln 3), the numerator
// (factors that depend on the variable) and the denominator (negative powers that do).
export function parts(n) {
  const K = [];
  const top = [];
  const bot = [];
  for (const f of n.k === '*' ? n.a : [n]) {
    if (!hasVar(f)) K.push(f);
    else if (f.k === '^' && f.e.k === 'n' && f.e.q.p < 0) bot.push(f);
    else top.push(f);
  }
  return { K, top, bot };
}

// ---------- derivatives ----------

// The derivative of the function f at its argument a (before the chain rule's factor a').
export function outerDeriv(n) {
  const a = n.a;
  const oneMinusSq = () => add(N(1), neg(pow(a, 2)));
  switch (n.f) {
    case 'sin':
      return fn('cos', a);
    case 'cos':
      return neg(fn('sin', a));
    case 'tan':
      return pow(fn('sec', a), 2);
    case 'sec':
      return mul(fn('sec', a), fn('tan', a));
    case 'csc':
      return mul(-1, fn('csc', a), fn('cot', a));
    case 'cot':
      return neg(pow(fn('csc', a), 2));
    case 'exp':
      return fn('exp', a);
    case 'ln':
      return pow(a, -1);
    case 'log':
      return pow(mul(a, fn('ln', N(n.base))), -1);
    case 'asin':
      return pow(oneMinusSq(), N(-1, 2));
    case 'acos':
      return neg(pow(oneMinusSq(), N(-1, 2)));
    case 'atan':
      return pow(add(N(1), pow(a, 2)), -1);
  }
  throw new Error(`no derivative for ${n.f}`);
}

// Multiply every term of a sum by the constants K (so 3(2x + 1) is written 6x + 3).
const times = (K, e) => (e.k === '+' && K.length ? add(...e.a.map((t) => mul(...K, t))) : mul(...K, e));

// The derivative with respect to v. Products use the product rule, and
// a product with a non-constant numerator and denominator uses the quotient rule.
export function d(n, v = 'x') {
  switch (n.k) {
    case 'n':
      return N(0);
    case 'v':
      return N(n.name === v ? 1 : 0);
    case '+':
      return add(...n.a.map((t) => d(t, v)));
    case '*': {
      const { K, top, bot } = parts(n);
      if (top.length && bot.length) {
        const T = mul(...K, ...top);
        const B = pow(mul(...bot), -1);
        return mul(add(mul(d(T, v), B), neg(mul(T, d(B, v)))), pow(B, -2));
      }
      const vs = [...top, ...bot];
      if (vs.length === 1) return times(K, d(vs[0], v));
      // f'g + fg': each factor's derivative takes its place, so the order stays as written.
      return add(...vs.map((_, i) => mul(...K, ...vs.map((f, j) => (j === i ? d(f, v) : f)))));
    }
    case '^': {
      if (!hasVar(n)) return N(0);
      if (n.e.k === 'n') return mul(n.e, pow(n.b, num(qadd(n.e.q, Q(-1)))), d(n.b, v));
      if (!hasVar(n.b)) return mul(n, fn('ln', n.b), d(n.e, v));
      throw new Error('a variable in both the base and the exponent');
    }
    case 'f':
      return mul(outerDeriv(n), d(n.a, v));
  }
  throw new Error(`bad node ${JSON.stringify(n)}`);
}

// ---------- LaTeX ----------

const FN_TEX = {
  sin: '\\sin', cos: '\\cos', tan: '\\tan', sec: '\\sec', csc: '\\csc', cot: '\\cot',
  ln: '\\ln', asin: '\\arcsin', acos: '\\arccos', atan: '\\arctan',
};

// Whether a function's argument is written without parentheses: sin x, ln 3.
const bareArg = (a) => a.k === 'v' || (a.k === 'n' && a.q.q === 1 && a.q.p > 0);

export const isNeg = (t) => (t.k === 'n' && t.q.p < 0) || (t.k === '*' && t.a[0].k === 'n' && t.a[0].q.p < 0);

export function tex(n) {
  switch (n.k) {
    case 'n':
      return qtex(n.q);
    case 'v':
      return n.name;
    case '+':
      return n.a.map((t, i) => (i === 0 ? tex(t) : isNeg(t) ? ` - ${tex(neg(t))}` : ` + ${tex(t)}`)).join('');
    case '*':
      return texMul(n);
    case '^':
      return texPow(n);
    case 'f':
      return texFn(n);
  }
  throw new Error(`bad node ${JSON.stringify(n)}`);
}

// Whether a factor's LaTeX ends with a bare argument (sin x), so that the next
// factor needs a little space: sin x \, e^x rather than "sin xe^x".
const endsBare = (f) =>
  (f.k === 'f' && f.f !== 'exp' && bareArg(f.a)) ||
  (f.k === '^' && f.b.k === 'f' && TRIG_SET.has(f.b.f) && f.e.k === 'n' && f.e.q.q === 1 && f.e.q.p > 0 && bareArg(f.b.a));

// Factors written side by side. A sum gets parentheses unless it stands alone.
function joinFactors(lead, fs) {
  const alone = !lead && fs.length === 1;
  let s = lead;
  fs.forEach((f, i) => {
    const t = f.k === '+' && !alone ? `\\left(${tex(f)}\\right)` : tex(f);
    if (s && /^\d/.test(t)) s += ' \\cdot ';
    else if (i > 0 && endsBare(fs[i - 1])) s += '\\,';
    s += t;
  });
  return s;
}

function texMul(n) {
  let c = Q(1);
  const top = [];
  const bot = [];
  for (const f of n.a) {
    if (f.k === 'n') c = f.q;
    else if (f.k === '^' && f.e.k === 'n' && f.e.q.p < 0) bot.push(pow(f.b, num(Q(-f.e.q.p, f.e.q.q))));
    else top.push(f);
  }
  const sign = c.p < 0 ? '-' : '';
  const p = Math.abs(c.p);
  if (!bot.length) {
    if (c.q === 1) return sign + joinFactors(p === 1 && top.length ? '' : `${p}`, top);
    return `${sign}\\frac{${p}}{${c.q}}${joinFactors(' ', top).trimStart()}`;
  }
  const numer = top.length ? joinFactors(p === 1 ? '' : `${p}`, top) : `${p}`;
  const denom = joinFactors(c.q === 1 ? '' : `${c.q}`, bot);
  return `${sign}\\frac{${numer}}{${denom}}`;
}

const baseTex = (b) =>
  b.k === 'v' || (b.k === 'n' && b.q.q === 1 && b.q.p > 0) ? tex(b) : `\\left(${tex(b)}\\right)`;

function texPow(n) {
  const { b, e } = n;
  if (e.k === 'n') {
    const r = e.q;
    if (r.p < 0) return `\\frac{1}{${tex(pow(b, num(Q(-r.p, r.q))))}}`;
    if (r.p === 1 && r.q === 2) return `\\sqrt{${tex(b)}}`;
    if (r.p === 1 && r.q === 3) return `\\sqrt[3]{${tex(b)}}`;
    if (b.k === 'f' && TRIG_SET.has(b.f) && r.q === 1) return texFn(b, `${r.p}`);
    return `${baseTex(b)}^{${qexp(r)}}`;
  }
  return `${baseTex(b)}^{${tex(e)}}`;
}

function texFn(n, power) {
  if (n.f === 'exp') return `e^{${tex(n.a)}}`;
  const name = n.f === 'log' ? `\\log_{${n.base}}` : FN_TEX[n.f];
  const arg = bareArg(n.a) ? ` ${tex(n.a)}` : `\\left(${tex(n.a)}\\right)`;
  return power ? `${name}^{${power}}${arg}` : name + arg;
}

// c·v^r written as a power, for "rewrite it first" hints: 5x^{-2}, \frac{1}{2}x^{1/2}.
export function powerForm(c, r, v = 'x') {
  const ct = one(c) ? '' : c.p === -c.q ? '-' : qtex(c);
  return `${ct}${v}^{${qexp(r)}}`;
}

// The outside function of a composition, F(u), written with a box where the
// inside goes: (□)^{3}, \sin(□), e^{□}, \sqrt{□}. A box filling a whole brace
// group needs no parentheses; anywhere else it gets them.
export function boxTex(F) {
  const B = '\\square';
  return tex(subst(F, 'u', { k: 'v', name: '@' }))
    .replace(/\{@\}/g, `{${B}}`)
    .replace(/ ?@/g, `\\left(${B}\\right)`);
}
