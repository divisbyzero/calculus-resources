// Worked solutions, hints and the reasons behind "Which rule?", written from
// the structure of the function (see split in rules.js). All return HTML with
// $…$ for inline math (rendered by the page) or LaTeX for display math.
import { subst, d, tex, hasVar, powerForm, X, U } from './expr.js';
import { split, needsRewrite, ruleTex, D } from './rules.js';
import { Q, qmul, qadd } from './q.js';

const P = (t) => `\\left(${t}\\right)`;
// What d/dx applies to, in parentheses: none are added when it is already one
// group in parentheses raised to a power, as in (5x^2 + 4)^3.
export function grouped(t) {
  const m = /^\\left\(/.exec(t);
  if (m) {
    let depth = 0;
    for (const k of t.matchAll(/\\(left|right)\b/g)) {
      depth += k[1] === 'left' ? 1 : -1;
      if (depth === 0) {
        const rest = t.slice(k.index + '\\right)'.length);
        if (/^\^(\{[^{}]*\}|[0-9a-z])$/.test(rest)) return t;
        break;
      }
    }
  }
  return `\\left(${t}\\right)`;
}
const dd = (h, v = 'x') => `${D(v)}${grouped(tex(h))}`;
const coefQ = (s) => (s.c && s.c.k === 'n' ? s.c.q : Q(1));
// The "outside" function of a composition (kept as F(u)) written as a function of x, or of v.
const inX = (F, v = 'x') => tex(subst(F, 'u', v === 'u' ? U : X));
const FG = "f'\\bigl(g(x)\\bigr)";

export const RULE_NAMES = { basic: 'basic rules', product: 'product rule', quotient: 'quotient rule', chain: 'chain rule' };

// ---------- the rule for one basic piece ----------

// Which rule a piece needs, as a short note: ', by the chain rule'.
function viaNote(n) {
  const s = split(n);
  if (s.rule === 'chain') return `, by the chain rule (with “inside” function $${tex(s.g)}$)`;
  if (s.rule === 'product') return ', by the product rule';
  if (s.rule === 'quotient') return ', by the quotient rule';
  return '';
}

// The basic rules that a function uses: [{ name, base }], without repeats.
function basicsIn(n) {
  const s = split(n);
  const out = [];
  const addRule = (name, base) => {
    if (!out.some((o) => o.name === name && o.base === base)) out.push({ name, base });
  };
  if (s.rule === 'const') addRule('const');
  else if (s.rule === 'basic') addRule(s.fn === 'log' ? 'logb' : s.fn, s.base);
  else if (s.rule === 'sum') for (const t of s.terms) for (const b of basicsIn(t)) addRule(b.name, b.base);
  return out;
}

// A hint for differentiating n (with respect to v): which rule to use.
export function hintFor(n, v = 'x') {
  const s = split(n);
  const keep = s.c ? `, and keep the constant factor $${tex(s.c)}$` : '';
  switch (s.rule) {
    case 'const':
      return 'The derivative of a constant is $0.$';
    case 'basic':
      if (needsRewrite(s)) {
        return `Write it as a power: $${tex(n)} = ${powerForm(coefQ(s), s.r, v)}.$ Then use the power rule, $${ruleTex('power', v)}.$`;
      }
      return `Use $${ruleTex(s.fn, v, s.base)}$${keep}.`;
    case 'sum': {
      const rw = s.terms.filter((t) => needsRewrite(split(t)));
      const rules = basicsIn(n).map((b) => `$${ruleTex(b.name, v, b.base)}$`);
      return (
        `Differentiate term by term${rw.length ? `, after writing ${rw.map((t) => `$${tex(t)} = ${powerForm(coefQ(split(t)), split(t).r, v)}$`).join(' and ')}` : ''}. ` +
        `Use ${rules.join(', ')}.`
      );
    }
    case 'product':
      return `Use the product rule, with $f(${v}) = ${tex(s.f)}$ and $g(${v}) = ${tex(s.g)}.$`;
    case 'quotient':
      return `Use the quotient rule, with numerator $${tex(s.f)}$ and denominator $${tex(s.g)}.$`;
    case 'chain':
      return `Use the chain rule: it’s the “outside” function $${inX(s.F, v)}$ with the “inside” function $${tex(s.g)}$ in place of $${v}.$`;
  }
  return '';
}

// ---------- the plugged-in forms ----------

export const productPlugged = (f, g) => `${P(tex(d(f)))}${P(tex(g))} + ${P(tex(f))}${P(tex(d(g)))}`;
export const quotientPlugged = (f, g) => `\\frac{${P(tex(d(f)))}${P(tex(g))} - ${P(tex(f))}${P(tex(d(g)))}}{${P(tex(g))}^2}`;
export const chainPlugged = (F, g) => `${tex(subst(d(F, 'u'), 'u', g))} \\cdot ${P(tex(d(g)))}`;

// The last line, "= simplified", unless it is the same as the line before.
const thenEq = (prev, h) => {
  const t = tex(d(h));
  return t === prev ? '' : ` \\\\ &= ${t}`;
};

// ---------- worked solutions ----------

// One line for a term of a sum: d/dx[5/x^2] = d/dx[5x^{-2}] = -10x^{-3} = -10/x^3
function termLine(t) {
  const s = split(t);
  const dt = tex(d(t));
  if (needsRewrite(s)) {
    const c = coefQ(s);
    const form = powerForm(c, s.r);
    const dform = powerForm(qmul(c, s.r), qadd(s.r, Q(-1)));
    return `${dd(t)} &= ${D()}${grouped(form)} = ${dform}${dform === dt ? '' : ` = ${dt}`}`;
  }
  return `${dd(t)} &= ${dt}`;
}

// lhs: the derivative as the problem writes it (dy/dx, f'(x), ...); d/dx(h) by default.
export function solutionHtml(p, lhs = dd(p.h)) {
  if (p.kind === 'trick') return trickSolution(p, lhs);
  return explainNode(p.h, lhs);
}

function explainNode(h, lhs = dd(h)) {
  const s = split(h);
  const show = (lines) => `$$\\begin{aligned} ${lines} \\end{aligned}$$`;
  const dt = (n) => tex(d(n));
  switch (s.rule) {
    case 'product': {
      const { f, g } = s;
      const pl = productPlugged(f, g);
      return (
        `<p>This is a product, with $f(x) = ${tex(f)}$ and $g(x) = ${tex(g)}.$ ` +
        `Their derivatives are $f'(x) = ${dt(f)}$${viaNote(f)} and $g'(x) = ${dt(g)}$${viaNote(g)}. By the product rule,</p>` +
        show(`${lhs} &= f'(x)\\,g(x) + f(x)\\,g'(x) \\\\ &= ${pl}${thenEq(pl, h)}`)
      );
    }
    case 'quotient': {
      const { f, g } = s;
      const pl = quotientPlugged(f, g);
      return (
        `<p>This is a quotient, with numerator $f(x) = ${tex(f)}$ and denominator $g(x) = ${tex(g)}.$ ` +
        `Their derivatives are $f'(x) = ${dt(f)}$${viaNote(f)} and $g'(x) = ${dt(g)}$${viaNote(g)}. By the quotient rule,</p>` +
        show(`${lhs} &= \\frac{f'(x)\\,g(x) - f(x)\\,g'(x)}{\\bigl(g(x)\\bigr)^2} \\\\ &= ${pl}${thenEq(pl, h)}`)
      );
    }
    case 'chain': {
      const { F, g } = s;
      const pl = chainPlugged(F, g);
      return (
        `<p>This is a composition, $${tex(h)} = f\\bigl(g(x)\\bigr),$ with “outside” function $f(x) = ${inX(F)}$ and “inside” function $g(x) = ${tex(g)}.$ ` +
        `Then $f'(x) = ${inX(d(F, 'u'))},$ so $${FG} = ${tex(subst(d(F, 'u'), 'u', g))},$ and $g'(x) = ${dt(g)}$${viaNote(g)}. By the chain rule,</p>` +
        show(`${lhs} &= ${FG}\\,g'(x) \\\\ &= ${pl}${thenEq(pl, h)}`)
      );
    }
    case 'sum': {
      const rows = s.terms.map(termLine).join(' \\\\ ');
      return `<p>Differentiate term by term:</p>${show(rows)}<p>So</p>$$${lhs} = ${dt(h)}.$$`;
    }
    default:
      return `<p>${hintFor(h)}</p>$$${lhs} = ${dt(h)}.$$`;
  }
}

function trickSolution(p, lhs) {
  return `<p>${p.why}</p>$$${lhs} = ${D()}${grouped(p.simple)} = ${tex(p.dh)}.$$`;
}

// ---------- hints for "On your own" ----------

export function ownHints(p) {
  if (p.kind === 'trick') return [...p.hints, p.why];
  const h = p.h;
  const s = split(h);
  const dt = (n) => tex(d(n));
  switch (s.rule) {
    case 'product':
      return [
        `It’s a product. Use the product rule, $(fg)' = f'g + fg'$, with $f(x) = ${tex(s.f)}$ and $g(x) = ${tex(s.g)}.$`,
        `$f'(x) = ${dt(s.f)}$${viaNote(s.f)}, and $g'(x) = ${dt(s.g)}$${viaNote(s.g)}.`,
        `$f'g + fg' = ${productPlugged(s.f, s.g)}.$`,
      ];
    case 'quotient':
      return [
        `It’s a quotient. Use the quotient rule, $\\left(\\frac{f}{g}\\right)' = \\frac{f'g - fg'}{g^2},$ with $f(x) = ${tex(s.f)}$ and $g(x) = ${tex(s.g)}.$`,
        `$f'(x) = ${dt(s.f)}$${viaNote(s.f)}, and $g'(x) = ${dt(s.g)}$${viaNote(s.g)}.`,
        `$\\dfrac{f'g - fg'}{g^2} = ${quotientPlugged(s.f, s.g)}.$`,
      ];
    case 'chain':
      return [
        `It’s a composition, $f\\bigl(g(x)\\bigr),$ with “outside” function $f(x) = ${inX(s.F)}$ and “inside” function $g(x) = ${tex(s.g)}.$ Use the chain rule: $\\dfrac{d}{dx}f\\bigl(g(x)\\bigr) = ${FG}\\,g'(x).$`,
        `$f'(x) = ${inX(d(s.F, 'u'))},$ so $${FG} = ${tex(subst(d(s.F, 'u'), 'u', s.g))}.$ And $g'(x) = ${dt(s.g)}$${viaNote(s.g)}.`,
        `$${FG}\\,g'(x) = ${chainPlugged(s.F, s.g)}.$`,
      ];
    default: {
      const rw = s.rule === 'sum' ? s.terms.filter((t) => needsRewrite(split(t))) : [];
      const first = `Differentiate term by term, with the sum and constant multiple rules.${
        rw.length ? ` Write ${rw.map((t) => `$${tex(t)}$`).join(' and ')} as ${rw.length > 1 ? 'powers' : 'a power'} of $x$ first.` : ''
      }`;
      const rules = basicsIn(h).map((b) => `$${ruleTex(b.name, 'x', b.base)}$`);
      return [first, `You’ll need ${rules.join(', ')}.`];
    }
  }
}

// ---------- "Which rule?" ----------

// Where a later rule comes in: " Differentiating e^{3x} will take the chain rule too."
function laterNote(pieces) {
  const later = pieces.filter((n) => hasVar(n) && ['chain', 'product', 'quotient'].includes(split(n).rule));
  return later.map((n) => ` Differentiating $${tex(n)}$ will take the ${RULE_NAMES[split(n).rule]} too.`).join('');
}

// Why the right rule is right.
export function ruleWhy(p) {
  if (p.kind === 'trick') return p.why;
  const s = split(p.h);
  switch (p.rule) {
    case 'product':
      return `It’s a product of two functions of $x{:}$ $${tex(s.f)}$ times $${tex(s.g)}.$ So start with the product rule.${laterNote([s.f, s.g])}`;
    case 'quotient':
      return `It’s a quotient: $${tex(s.f)}$ divided by $${tex(s.g)},$ and both depend on $x.$ So start with the quotient rule.${laterNote([s.f, s.g])}`;
    case 'chain':
      return `It’s a composition, $f\\bigl(g(x)\\bigr){:}$ the “outside” function $f(x) = ${inX(s.F)}$ with the “inside” function $g(x) = ${tex(s.g)}$ in place of $x.$ So start with the chain rule.${laterNote([s.g])}`;
    default: {
      const rw = s.rule === 'sum' ? s.terms.filter((t) => needsRewrite(split(t))) : [];
      return `It’s a sum of constant multiples of basic functions, so differentiate term by term with the sum and constant multiple rules${
        rw.length ? `, after writing ${rw.map((t) => `$${tex(t)}$`).join(' and ')} as ${rw.length > 1 ? 'powers' : 'a power'} of $x$` : ''
      }.`;
    }
  }
}

// What to say about a wrong choice: { kind: 'bad' | 'warn', html }. 'warn' is a
// choice that works, but not as well.
export function pickWhy(p, picked) {
  if (p.kind === 'trick') {
    const [kind, html] = p.alt[picked];
    return { kind, html };
  }
  const s = split(p.h);
  const bad = (html) => ({ kind: 'bad', html });
  const warn = (html) => ({ kind: 'warn', html });
  switch (p.rule) {
    case 'basic': {
      if (picked === 'product') return bad('Nothing here is a product of two functions of $x.$ A constant times a function, such as $3x^4,$ needs only the constant multiple rule.');
      if (picked === 'chain') return bad('Every term is a basic function of $x$ itself, not of some other “inside” function, so the chain rule isn’t needed.');
      const recips = (s.terms || []).filter((t) => needsRewrite(split(t)) && split(t).r.p < 0);
      if (recips.length) {
        const t = recips[0];
        return warn(
          `The function is a sum, so start by differentiating term by term. For $${tex(t)},$ the quotient rule would work, ` +
            `but it’s quicker to write it as $${powerForm(coefQ(split(t)), split(t).r)}$ and use the power rule.`
        );
      }
      return bad('Nothing here is divided by a function of $x.$');
    }
    case 'product':
      if (picked === 'basic') return bad("There’s no basic rule for a product: the derivative of $f\\,g$ isn’t $f'\\,g'$.");
      if (picked === 'quotient') return bad('Nothing is divided by a function of $x{:}$ the two factors are multiplied.');
      return bad(`The last step in computing it is multiplying $${tex(s.f)}$ by $${tex(s.g)},$ so it’s a product first.${laterNote([s.f, s.g])}`);
    case 'quotient':
      if (picked === 'basic') return bad("There’s no basic rule for a quotient: the derivative of $\\frac{f}{g}$ isn’t $\\frac{f'}{g'}.$");
      if (picked === 'product') {
        return warn(`You could write it as a product, $${tex(s.f)} \\cdot ${P(tex(s.g))}^{-1},$ but then you’d need the chain rule too. The quotient rule is the direct way.`);
      }
      return bad(`The last step in computing it is dividing $${tex(s.f)}$ by $${tex(s.g)},$ so it’s a quotient first.${laterNote([s.f, s.g])}`);
    case 'chain': {
      if (picked === 'basic') {
        return bad(`It isn’t a basic function of $x$ itself: it’s $${inX(s.F)}$ with $${tex(s.g)}$ in place of $x.$ That calls for the chain rule.`);
      }
      if (picked === 'product') {
        if (split(s.g).rule === 'product') {
          return bad(`The product $${tex(s.g)}$ is the “inside” function: the whole function is $${inX(s.F)}$ with $${tex(s.g)}$ in place of $x.$ So start with the chain rule. The product rule comes in when you differentiate the “inside” function.`);
        }
        return bad(`Nothing is multiplied together: it’s a composition, $${inX(s.F)}$ with $${tex(s.g)}$ in place of $x.$`);
      }
      const { bot } = (() => {
        const F = s.F;
        const fs = F.k === '*' ? F.a : [F];
        return { bot: fs.filter((f) => f.k === '^' && f.e.k === 'n' && f.e.q.p < 0) };
      })();
      if (bot.length) {
        return warn(`The quotient rule works, but the numerator is a constant, so it’s quicker to use the chain rule, with “outside” function $${inX(s.F)}$ and “inside” function $${tex(s.g)}.$`);
      }
      return bad(`Nothing is divided by a function of $x{:}$ it’s a composition, $${inX(s.F)}$ with $${tex(s.g)}$ in place of $x.$`);
    }
  }
  return bad('Not this one.');
}

export const WHICH_HINT =
  'Think about the last step you would take to compute the value at some $x.$ Adding up terms: use the basic rules, term by term. ' +
  'Multiplying two functions of $x{:}$ the product rule. Dividing: the quotient rule. Applying a function to something other than $x$ itself: the chain rule.';
