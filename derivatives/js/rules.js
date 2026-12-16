// The rules of differentiation: what a function is built from (split), the
// basic derivatives (ruleTex), and common wrong derivatives with what went
// wrong (wrongs), which the checks use to explain a wrong answer.
import { N, U, add, mul, pow, fn, neg, sub, subst, d, tex, hasVar, parts } from './expr.js';
import { Q, qadd, qtex, qexp } from './q.js';

const V = (name) => ({ k: 'v', name });
const num = (q) => ({ k: 'n', q });
const isOne = (n) => n.k === 'n' && n.q.p === 1 && n.q.q === 1;
export const D = (v = 'x') => `\\frac{d}{d${v}}`;

// A constant factor and the rest: 3x^2 sin x -> [3, x^2 sin x].
export function peel(n) {
  if (n.k !== '*') return [N(1), n];
  const { K, top, bot } = parts(n);
  if (!K.length) return [N(1), n];
  return [mul(...K), mul(...top, ...bot)];
}

// What a function is built from, as the first rule to use on it:
//   { rule: 'const' }
//   { rule: 'basic', fn, r (power), base, c }   c·(a basic function of the variable)
//   { rule: 'sum', terms, c }
//   { rule: 'product', f, g }                   f includes any constant factor
//   { rule: 'quotient', f, g }                  f/g, with f including any constant factor
//   { rule: 'chain', F, g }                     F(u) with u = g, F including any constant factor
export function split(n) {
  if (!hasVar(n)) return { rule: 'const' };
  const [k, r] = peel(n);
  const s = splitBare(r);
  if (isOne(k)) return s;
  if (s.rule === 'product' || s.rule === 'quotient') return { ...s, f: mul(k, s.f) };
  if (s.rule === 'chain') return { ...s, F: mul(k, s.F) };
  return { ...s, c: k };
}

function splitBare(n) {
  switch (n.k) {
    case 'v':
      return { rule: 'basic', fn: 'power', r: Q(1) };
    case '+':
      return { rule: 'sum', terms: n.a };
    case '*': {
      const { top, bot } = parts(n);
      if (top.length && bot.length) return { rule: 'quotient', f: mul(...top), g: pow(mul(...bot), -1) };
      const vs = [...top, ...bot];
      return { rule: 'product', f: vs[0], g: mul(...vs.slice(1)) };
    }
    case '^':
      if (n.e.k === 'n') return n.b.k === 'v' ? { rule: 'basic', fn: 'power', r: n.e.q } : { rule: 'chain', F: pow(U, n.e), g: n.b };
      return n.e.k === 'v' ? { rule: 'basic', fn: 'expb', base: n.b.q.p } : { rule: 'chain', F: pow(n.b, U), g: n.e };
    case 'f':
      return n.a.k === 'v' ? { rule: 'basic', fn: n.f, base: n.base } : { rule: 'chain', F: fn(n.f, U, n.base), g: n.a };
  }
  throw new Error('bad node');
}

// Whether a power of the variable needs rewriting before the power rule (roots, reciprocals).
export const needsRewrite = (s) => s.rule === 'basic' && s.fn === 'power' && (s.r.q !== 1 || s.r.p < 0);

// ---------- basic derivatives ----------

// The rule for a basic function, in the variable v. For a^x and log_a x, base is a number or 'a'.
export function ruleTex(name, v = 'x', base = 'a') {
  const Dv = D(v);
  const b = base;
  switch (name) {
    case 'const':
      return `${Dv}\\,c = 0`;
    case 'power':
      return `${Dv}\\,${v}^n = n${v}^{n-1}`;
    case 'exp':
      return `${Dv}\\,e^{${v}} = e^{${v}}`;
    case 'ln':
      return `${Dv}\\ln ${v} = \\frac{1}{${v}}`;
    case 'sin':
      return `${Dv}\\sin ${v} = \\cos ${v}`;
    case 'cos':
      return `${Dv}\\cos ${v} = -\\sin ${v}`;
    case 'tan':
      return `${Dv}\\tan ${v} = \\sec^2 ${v}`;
    case 'sec':
      return `${Dv}\\sec ${v} = \\sec ${v}\\tan ${v}`;
    case 'csc':
      return `${Dv}\\csc ${v} = -\\csc ${v}\\cot ${v}`;
    case 'cot':
      return `${Dv}\\cot ${v} = -\\csc^2 ${v}`;
    case 'asin':
      return `${Dv}\\arcsin ${v} = \\frac{1}{\\sqrt{1 - ${v}^2}}`;
    case 'acos':
      return `${Dv}\\arccos ${v} = -\\frac{1}{\\sqrt{1 - ${v}^2}}`;
    case 'atan':
      return `${Dv}\\arctan ${v} = \\frac{1}{1 + ${v}^2}`;
    case 'expb':
      return `${Dv}\\,${b}^{${v}} = ${b}^{${v}}\\ln ${b}`;
    case 'log':
    case 'logb':
      return `${Dv}\\log_{${b}} ${v} = \\frac{1}{${v}\\ln ${b}}`;
  }
  throw new Error(`no rule for ${name}`);
}

// The derivative table on the page, by group.
export const TABLE = [
  { group: 'core', names: ['const', 'power', 'exp', 'ln'] },
  { group: 'core', names: ['sin', 'cos', 'tan', 'sec', 'csc', 'cot'] },
  { group: 'inv', names: ['asin', 'acos', 'atan'] },
  { group: 'bases', names: ['expb', 'logb'] },
];

// The rules for combining functions, in short (for the side panel).
export const COMBINE_SHORT = {
  constMultiple: "(c\\,f)' = c\\,f'",
  sum: "(f \\pm g)' = f' \\pm g'",
  product: "(fg)' = f'g + fg'",
  quotient: "\\left(\\frac{f}{g}\\right)' = \\frac{f'g - fg'}{g^2}",
  chain: "\\Bigl(f\\bigl(g(x)\\bigr)\\Bigr)' = f'\\bigl(g(x)\\bigr)\\,g'(x)",
};

// The chain rule in words, as HTML (for the side panel, where it wraps).
export const CHAIN_WORDS = 'the derivative of the “outside” function, evaluated at the “inside” function, times the derivative of the “inside” function';

// ---------- common wrong derivatives ----------

const PRODUCT_RULE = "$(fg)' = f'g + fg'$";
const QUOTIENT_RULE = "$\\left(\\dfrac{f}{g}\\right)' = \\dfrac{f'g - fg'}{g^2}$";

// Wrong derivatives of n (with respect to v), each { e, why }. Some may turn
// out to equal the right one for a particular n; the checks skip those.
export function wrongs(n, v = 'x', depth = 0) {
  if (!hasVar(n)) return [];
  const [k, r] = peel(n);
  if (!isOne(k)) {
    const out = wrongs(r, v, depth).map((w) => ({ e: mul(k, w.e), why: w.why }));
    if (k.k === 'n' && Math.abs(k.q.p) !== k.q.q) {
      out.push({ e: d(r, v), why: `Keep the constant factor $${tex(k)}{:}$ $${D(v)}\\bigl(c\\,f\\bigr) = c\\,f'$.` });
    }
    return out;
  }
  const s = splitBare(r);
  const Dv = (e) => d(e, v);
  const out = [];
  switch (s.rule) {
    case 'basic':
      return basicWrongs(s, v);
    case 'sum': {
      const ds = s.terms.map(Dv);
      s.terms.forEach((t, i) => {
        if (!hasVar(t)) {
          out.push({ e: add(...ds, t), why: `The derivative of a constant is $0,$ so the $${tex(t)}$ drops out.` });
          return;
        }
        for (const w of wrongs(t, v, depth + 1)) {
          out.push({ e: add(...ds.map((dt, j) => (j === i ? w.e : dt))), why: `Check the term $${tex(t)}.$ ${w.why}` });
        }
      });
      return out;
    }
    case 'product': {
      const { f, g } = s;
      const [fp, gp] = [Dv(f), Dv(g)];
      out.push(
        { e: mul(fp, gp), why: `The derivative of a product isn’t the product of the derivatives. Use the product rule, ${PRODUCT_RULE}.` },
        { e: sub(mul(fp, g), mul(f, gp)), why: `The product rule has a plus sign: ${PRODUCT_RULE}.` },
        { e: mul(fp, g), why: `The product rule has two terms, ${PRODUCT_RULE}, and you have only one of them.` },
        { e: mul(f, gp), why: `The product rule has two terms, ${PRODUCT_RULE}, and you have only one of them.` }
      );
      if (depth < 1) {
        for (const w of wrongs(f, v, depth + 1)) out.push({ e: add(mul(w.e, g), mul(f, gp)), why: `Check the derivative of $${tex(f)}.$ ${w.why}` });
        for (const w of wrongs(g, v, depth + 1)) out.push({ e: add(mul(fp, g), mul(f, w.e)), why: `Check the derivative of $${tex(g)}.$ ${w.why}` });
      }
      return out;
    }
    case 'quotient': {
      const { f, g } = s;
      const [fp, gp] = [Dv(f), Dv(g)];
      const over = (top, p = 2) => mul(top, pow(g, -p));
      out.push(
        { e: over(sub(mul(f, gp), mul(fp, g))), why: `The order in the numerator matters: it’s $f'g - fg'$, starting with the derivative of the numerator. ${QUOTIENT_RULE}` },
        { e: over(sub(mul(fp, g), mul(f, gp)), 1), why: `The denominator should be squared: ${QUOTIENT_RULE}.` },
        { e: mul(fp, pow(gp, -1)), why: `The derivative of a quotient isn’t the quotient of the derivatives. Use the quotient rule, ${QUOTIENT_RULE}.` },
        { e: over(add(mul(fp, g), mul(f, gp))), why: `The quotient rule has a minus sign: ${QUOTIENT_RULE}.` }
      );
      if (depth < 1) {
        for (const w of wrongs(f, v, depth + 1)) out.push({ e: over(sub(mul(w.e, g), mul(f, gp))), why: `Check the derivative of the numerator, $${tex(f)}.$ ${w.why}` });
        for (const w of wrongs(g, v, depth + 1)) out.push({ e: over(sub(mul(fp, g), mul(f, w.e))), why: `Check the derivative of the denominator, $${tex(g)}.$ ${w.why}` });
      }
      return out;
    }
    case 'chain': {
      const { F, g } = s;
      const dF = d(F, 'u');
      const Fp = subst(dF, 'u', g);
      const gp = Dv(g);
      // the "outside" function and its derivative, as functions of v
      const [Fv, dFv] = [F, dF].map((e) => tex(subst(e, 'u', V(v))));
      out.push(
        { e: Fp, why: `Chain rule: multiply by the derivative of the “inside” function, $${tex(g)}.$` },
        {
          e: mul(subst(dF, 'u', V(v)), gp),
          why: `Evaluate the derivative of the “outside” function at the “inside” function: the derivative of $${Fv}$ is $${dFv},$ and with $${tex(g)}$ in place of $${v}$ that’s $${tex(Fp)}.$`,
        },
        {
          e: mul(subst(F, 'u', g), gp),
          why: `Differentiate the “outside” function too: you have $${tex(subst(F, 'u', g))}$ where $${tex(Fp)}$ belongs (the derivative of $${Fv},$ with $${tex(g)}$ in place of $${v}$).`,
        }
      );
      if (depth < 1) {
        // worked out as functions of v, so the messages read like the basic rules
        for (const w of wrongs(subst(F, 'u', V(v)), v, depth + 1)) {
          out.push({ e: mul(subst(w.e, v, g), gp), why: `Check the derivative of the “outside” function, $${Fv}.$ ${w.why}` });
        }
        for (const w of wrongs(g, v, depth + 1)) out.push({ e: mul(Fp, w.e), why: `Check the derivative of the “inside” function, $${tex(g)}.$ ${w.why}` });
      }
      return out;
    }
  }
  return out;
}

function basicWrongs(s, v) {
  const x = V(v);
  const Dv = D(v);
  const f = (name, a = x) => fn(name, a);
  const one_minus_sq = add(N(1), neg(pow(x, 2)));
  const one_plus_sq = add(N(1), pow(x, 2));
  const rule = (name, base) => `$${ruleTex(name, v, base)}$`;
  switch (s.fn) {
    case 'power': {
      const r = s.r;
      if (r.p === r.q) return [];
      const rm1 = qadd(r, Q(-1));
      const rewrite = r.q !== 1 || r.p < 0 ? `Write it as $${v}^{${qexp(r)}}.$ ` : '';
      return [
        { e: mul(num(r), pow(x, num(qadd(r, Q(1))))), why: `${rewrite}The power rule lowers the exponent by 1: $${qtex(r)} - 1 = ${qtex(rm1)}.$` },
        { e: pow(x, num(rm1)), why: `${rewrite}The exponent also comes down in front, as a factor: ${rule('power')}.` },
        { e: mul(num(r), pow(x, num(r))), why: `${rewrite}Remember to lower the exponent by 1: ${rule('power')}.` },
      ];
    }
    case 'sin':
      return [{ e: neg(f('cos')), why: `${rule('sin')}, with no minus sign. (It’s the derivative of $\\cos ${v}$ that has one.)` }];
    case 'cos':
      return [{ e: f('sin'), why: `Check the sign: ${rule('cos')}.` }];
    case 'tan':
      return [
        { e: mul(f('sec'), f('tan')), why: `That’s the derivative of $\\sec ${v}.$ ${rule('tan')}.` },
        { e: neg(pow(f('csc'), 2)), why: `That’s the derivative of $\\cot ${v}.$ ${rule('tan')}.` },
      ];
    case 'sec':
      return [
        { e: pow(f('sec'), 2), why: `That’s the derivative of $\\tan ${v}.$ ${rule('sec')}.` },
        { e: neg(mul(f('sec'), f('tan'))), why: `Check the sign: ${rule('sec')}.` },
      ];
    case 'csc':
      return [
        { e: mul(f('csc'), f('cot')), why: `Check the sign: ${rule('csc')}.` },
        { e: neg(pow(f('csc'), 2)), why: `That’s the derivative of $\\cot ${v}.$ ${rule('csc')}.` },
      ];
    case 'cot':
      return [
        { e: pow(f('csc'), 2), why: `Check the sign: ${rule('cot')}.` },
        { e: mul(-1, f('csc'), f('cot')), why: `That’s the derivative of $\\csc ${v}.$ ${rule('cot')}.` },
        { e: pow(f('sec'), 2), why: `That’s the derivative of $\\tan ${v}.$ ${rule('cot')}.` },
      ];
    case 'exp':
      return [
        {
          e: mul(x, f('exp', add(x, N(-1)))),
          why: `The power rule is for $${v}^n,$ where the exponent is a constant. Here the variable is in the exponent: ${rule('exp')}.`,
        },
      ];
    case 'ln':
      return [{ e: pow(f('ln'), -1), why: `${rule('ln')}.` }];
    case 'asin':
      return [
        { e: neg(pow(one_minus_sq, N(-1, 2))), why: `That’s the derivative of $\\arccos ${v}.$ ${rule('asin')}.` },
        { e: pow(one_plus_sq, -1), why: `That’s the derivative of $\\arctan ${v}.$ ${rule('asin')}.` },
      ];
    case 'acos':
      return [
        { e: pow(one_minus_sq, N(-1, 2)), why: `Check the sign: ${rule('acos')}.` },
        { e: neg(pow(one_plus_sq, -1)), why: `${rule('acos')}.` },
      ];
    case 'atan':
      return [
        { e: pow(one_minus_sq, N(-1, 2)), why: `That’s the derivative of $\\arcsin ${v}.$ ${rule('atan')}.` },
        { e: pow(one_minus_sq, -1), why: `Check the denominator: ${rule('atan')}.` },
      ];
    case 'log': {
      const b = s.base;
      const lnb = fn('ln', N(b));
      return [
        { e: pow(x, -1), why: `$\\frac{1}{${v}}$ is the derivative of $\\ln ${v}.$ With base $${b},$ also divide by $\\ln ${b}{:}$ ${rule('log', b)}.` },
        { e: mul(lnb, pow(x, -1)), why: `Divide by $\\ln ${b};$ don’t multiply: ${rule('log', b)}.` },
      ];
    }
    case 'expb': {
      const b = s.base;
      const bx = pow(N(b), x);
      const lnb = fn('ln', N(b));
      return [
        { e: bx, why: `Only $e^{${v}}$ is its own derivative. ${rule('expb', b)}.` },
        { e: mul(x, pow(N(b), add(x, N(-1)))), why: `The power rule is for $${v}^n,$ where the exponent is a constant. Here the variable is in the exponent: ${rule('expb', b)}.` },
        { e: mul(bx, pow(lnb, -1)), why: `Multiply by $\\ln ${b};$ don’t divide: ${rule('expb', b)}.` },
      ];
    }
  }
  return [];
}
