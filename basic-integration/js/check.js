// Reading and checking answers.
//
// Antiderivatives are compared with the right one at sample points, up to a constant, so any
// equivalent form is accepted; values are compared as numbers. The notation is checked too: an
// indefinite integral needs + C, and ln|x| needs its absolute value when x can be negative.
//
// A check returns { status, messages: [{ kind, html }], fields? }, where status is
//   'correct'  (a message, if any, is a note),
//   'wrong', with the mistake named when it's a known one,
//   'error'    unreadable, or right but with something left to add,
//   'empty'.
import { parseExpr, evalCode, compile, close } from './mathenv.js';
import { joinTex } from './terms.js';

export const msg = (kind, html) => ({ kind, html });
export const result = (status, ...messages) => ({ status, messages });
export const correct = (...notes) => result('correct', ...notes);
export const wrong = (html) => result('wrong', msg('bad', html));
const warn = (html) => result('error', msg('warn', html));
const empty = (html) => result('empty', msg('info', html));
const upper = (s) => s.replace(/^([a-z])/, (c) => c.toUpperCase());

// ---------- sample points ----------

const PTS = [-2.71, -1.93, -1.12, -0.83, -0.41, -0.17, 0.13, 0.37, 0.59, 0.88, 1.23, 1.77, 2.63];
const fnOf = (code, v) => {
  const c = compile(code);
  return (x) => c({ [v]: x });
};
// The points where every function is defined, split by sign: the antiderivative of 1/x can
// have a different constant on each side of 0.
function sides(pts, ...fns) {
  const ok = pts.filter((x) => fns.every((g) => Number.isFinite(g(x))));
  return [ok.filter((x) => x < 0), ok.filter((x) => x > 0)].filter((s) => s.length);
}
// Whether the numbers ds are all the same, for numbers of size about m.
const same = (ds, m) => ds.every((d) => Number.isFinite(d) && Math.abs(d - ds[0]) <= 1e-7 * (1 + m));
const constOn = (groups, g, h) =>
  groups.every((xs) => same(xs.map((x) => g(x) - h(x)), Math.max(...xs.map((x) => Math.abs(h(x))))));
const deriv = (g, x) => {
  const h = 1e-5 * (1 + Math.abs(x));
  return (g(x + h) - g(x - h)) / (2 * h);
};

// A number as a short fraction, e.g. 0.5 → \frac{1}{2}
export function numTex(v) {
  for (let d = 1; d <= 24; d++) {
    const n = Math.round(v * d);
    if (n && Math.abs(n / d - v) < 1e-5 * (1 + Math.abs(v))) return d === 1 ? `${n}` : `${n < 0 ? '-' : ''}\\frac{${Math.abs(n)}}{${d}}`;
  }
  return null;
}

// ---------- antiderivatives ----------

// Whether the answer is (something) + C, with C added on.
function constForm(at, usesC, xs) {
  if (!usesC) return 'missing';
  const ks = xs.map((x) => at(x, 1) - at(x, 0));
  const lin = xs.every((x, i) => close(at(x, 2) - at(x, 0), 2 * ks[i], 1e-7));
  return lin && same(ks, 1) && Math.abs(ks[0]) > 1e-9 ? 'ok' : 'inside';
}

// The known mistakes that turn the right antiderivative into this one: [{ term, why }], with as
// few as possible, or null. Any of the terms can be wrong, each in its own way.
function findMistakes(S, terms, groups, v) {
  // Everything is worked out once at the points; then each combination is only arithmetic.
  const values = (g) => groups.map((xs) => xs.map(g));
  const Fs = terms.map((t) => values(fnOf(t.F.s, v)));
  const size = groups.map((xs, a) => Math.max(...xs.map((_, b) => Fs.reduce((m, F) => m + Math.abs(F[a][b]), 0))));
  const minus = (A, B) => A.map((xs, a) => xs.map((y, b) => y - B[a][b]));
  const constant = (A) => A.every((ys, a) => same(ys, size[a]));
  const options = terms.map((t, i) => {
    const list = [...t.wrongs];
    if (terms.length > 1) {
      list.push({ s: '0', why: 'this term is missing from your answer.' });
      list.push({ s: t.f.s, why: 'this term hasn’t been integrated yet.' });
    }
    return list
      .map((w) => ({ term: t, why: w.why, off: minus(values(fnOf(w.s, v)), Fs[i]) }))
      .filter((w) => w.off.flat().every(Number.isFinite) && !constant(w.off));
  });
  // how far the answer is from the right one, to be made up by the mistakes
  const gap = Fs.reduce(minus, values(S));
  const search = (i, left, rest) => {
    if (!left) return constant(rest) ? [] : null;
    for (let j = i; j <= terms.length - left; j++) {
      for (const o of options[j]) {
        const hit = search(j + 1, left - 1, minus(rest, o.off));
        if (hit) return [o, ...hit];
      }
    }
    return null;
  };
  for (let n = 1; n <= terms.length; n++) {
    const hit = search(0, n, gap);
    if (hit) return hit;
  }
  return null;
}

const NEED_C = 'the constant of integration: an indefinite integral stands for <i>all</i> the antiderivatives, so add $+\\,C.$';

// A typed antiderivative of the sum of the terms.
//   v        the variable
//   C        'need' (an indefinite integral), 'none' (a definite one), or 'any'
//   extra    more known mistakes, for the whole integral: [{ s, why }]
//   given    LaTeX of the integrand as the student sees it
//   on       an interval the variable is kept to: [lo, hi] (then ln x is as good as ln|x|)
// C: 'need' (+ C is required), 'opt' (an antiderivative: right with or without it), 'any' (one step of
// several: not looked at) or 'none' (not allowed).
export function checkAnti(str, terms, { v = 'x', C = 'need', extra = [], given, on = null } = {}) {
  const r = parseExpr(str, C === 'none' ? [v] : [v, 'C']);
  if (r.empty) return empty(`Enter an antiderivative in terms of $${v}$${C === 'need' ? ', with $+\\,C$' : ''}.`);
  if (r.error) {
    if (r.wrongVar === 'C') return warn('You can leave out $+\\,C$ here: in a definite integral, it would cancel.');
    return warn(r.error);
  }
  const at = (x, c = 0) => evalCode(r.code, { [v]: x, C: c });
  const S = (x) => at(x);
  const f = fnOf(terms.map((t) => `(${t.f.s})`).join('+'), v);
  const F = fnOf(terms.map((t) => `(${t.F.s})`).join('+'), v);
  const pts = on ? Array.from({ length: 12 }, (_, i) => on[0] + ((on[1] - on[0]) * (i + 0.37)) / 12) : PTS;
  const groups = sides(pts, f, F);
  const all = groups.flat();
  if (!all.some((x) => Number.isFinite(S(x)))) return warn(`I couldn’t work out values of this function. Check it for a division by $0$ or a logarithm of a negative number.`);

  if (constOn(groups, S, F)) {
    if (C !== 'need' && !(C === 'opt' && r.vars.has('C'))) return correct();
    const form = constForm(at, r.vars.has('C'), all);
    if (form === 'ok') return correct();
    if (form === 'missing') return warn(`That’s the right antiderivative, but don’t forget ${NEED_C}`);
    return warn('That’s the right antiderivative, but the constant should be added on at the end: $\\ldots + C.$');
  }
  // right for x > 0, but undefined for x < 0: ln x instead of ln|x|
  const pos = groups.filter((xs) => xs[0] > 0);
  if (pos.length && pos.length < groups.length && constOn(pos, S, F) && groups[0].every((x) => !Number.isFinite(S(x)))) {
    return warn(`Almost: $\\ln ${v}$ is defined only for $${v} > 0,$ but $\\frac{1}{${v}}$ is defined for negative $${v}$ too. Use an absolute value: $\\ln|${v}|.$${C === 'need' && !r.vars.has('C') ? ' And add $+\\,C.$' : ''}`);
  }
  const bad = (html) => {
    const out = wrong(html);
    if (C === 'need' && !r.vars.has('C')) out.messages.push(msg('info', 'And remember the constant of integration, $+\\,C.$'));
    return out;
  };
  const usable = sides(pts, f, F, S); // (a wrong answer may be undefined at some points)
  for (const w of extra) {
    const W = fnOf(w.s, v);
    const g = sides(pts, f, F, S, W);
    if (g.length && !constOn(g, W, F) && constOn(g, S, W)) return bad(w.why);
  }
  const xs = usable.flat();
  if (xs.length > 3) {
    const f0 = (x) => S(x) - f(x);
    if (terms.length > 1 && xs.every((x) => close(f0(x), 0, 1e-8))) return bad('That’s the integrand itself. Find a function whose <i>derivative</i> is the integrand.');
    const hit = findMistakes(S, terms, usable, v);
    if (hit) {
      if (terms.length === 1) return bad(`<b>Not quite:</b> ${hit[0].why}`);
      return bad(hit.map((h) => `<b>The term</b> $${h.term.f.tex.replace(/^-\s*/, '')}{:}$ ${h.why}`).join('<br>'));
    }
    // the derivative of the answer is a multiple of the integrand
    const k = ratio(xs.map((x) => deriv(S, x)), xs.map(f));
    if (k !== null && close(k, -1, 1e-5)) return bad('Check the sign: the derivative of your answer is the <i>negative</i> of the integrand.');
    if (k !== null && numTex(k)) return bad(`The derivative of your answer is $${numTex(k)}$ times the integrand, so check the constant.`);
    if (xs.every((x) => close(S(x), deriv(f, x), 1e-5))) return bad('That’s the derivative of the integrand. You want to go the other way: find a function whose derivative is the integrand.');
  }
  return bad(`Not quite. Check your answer by differentiating it: you should get $${given || joinTex(terms.map((t) => t.f.tex))}$ back.`);
}

// The constant k with as = k·bs, if there is one.
function ratio(as, bs) {
  let k = null;
  for (let i = 0; i < as.length; i++) {
    if (Math.abs(bs[i]) < 1e-3) continue;
    const c = as[i] / bs[i];
    if (!Number.isFinite(c) || Math.abs(c) < 1e-6) return null;
    if (k === null) k = c;
    else if (!close(c, k, 1e-5)) return null;
  }
  return k;
}

// ---------- numbers ----------

// A typed number against the right one, { v, tex }.
//   wrongs    [[value, why]]: known mistakes
//   fallback  the last word
export function checkNumber(str, target, { wrongs = [], fallback = 'Not quite. Try a hint.' } = {}) {
  const r = parseExpr(str, []);
  if (r.empty) return empty('Enter your answer.');
  if (r.error) {
    if (r.wrongVar === 'C') return warn('Leave out $+\\,C{:}$ this answer is a number.');
    return warn(r.error);
  }
  const v = evalCode(r.code);
  if (Number.isNaN(v)) return warn('I couldn’t work out a number from this. Check it for a division by $0$ or the logarithm of a negative number.');
  if (close(v, target.v, 1e-9)) return correct();
  const decimal = /^[\s()]*-?[\s(]*\d*\.\d+[\s)]*$/.test(str);
  const near = (w) => close(v, w, 1e-9) || (decimal && Math.abs(v - w) < 5e-4 * (1 + Math.abs(w)));
  if (near(target.v)) return correct(msg('info', `That rounds correctly. The exact value is $${target.tex}.$`));
  for (const [w, why] of wrongs) if (Number.isFinite(w) && !close(w, target.v, 1e-7) && near(w)) return wrong(why);
  if (target.v !== 0 && near(-target.v)) return wrong('Check the sign.');
  return wrong(fallback);
}

// ---------- functions ----------

// A typed function of v against the right one (math.js code), with no arbitrary constant.
//   wrongs    [{ s, why }]: known mistakes
//   on        sample points
export function checkFn(str, code, { v = 'x', wrongs = [], fallback, pts = PTS, noC = 'Leave out $+\\,C$ here.' } = {}) {
  const r = parseExpr(str, [v]);
  if (r.empty) return empty(`Enter a function of $${v}.$`);
  if (r.error) return warn(r.wrongVar === 'C' ? noC : r.error);
  const S = (x) => evalCode(r.code, { [v]: x });
  const F = fnOf(code, v);
  const eq = (g) => {
    const xs = pts.filter((x) => Number.isFinite(g(x)));
    return xs.length > 2 && xs.every((x) => close(S(x), g(x), 1e-7));
  };
  if (eq(F)) return correct();
  for (const w of wrongs) if (eq(fnOf(w.s, v))) return wrong(w.why);
  if (eq((x) => -F(x))) return wrong('Check the sign.');
  return wrong(typeof fallback === 'function' ? fallback(S) : fallback || 'Not quite. Try a hint.');
}

// ---------- an integrand rewritten so that the basic rules apply ----------

const bare = (n) => {
  while (n.isParenthesisNode) n = n.content;
  return n;
};
const hasVar = (n) => n.filter((m) => m.isSymbolNode && m.name === 'x').length > 0;

// The terms of a sum, as nodes.
function addends(n) {
  n = bare(n);
  if (n.isOperatorNode && n.args.length === 2 && (n.op === '+' || n.op === '-')) return n.args.flatMap(addends);
  if (n.isOperatorNode && n.args.length === 1) return addends(n.args[0]);
  return [n];
}
// The factors of a term that have x in them: [[numerator], [denominator]]
function factors(n, up = true, out = [[], []]) {
  n = bare(n);
  if (!hasVar(n)) return out;
  if (n.isOperatorNode && n.op === '*') n.args.forEach((a) => factors(a, up, out));
  else if (n.isOperatorNode && n.op === '/') {
    factors(n.args[0], up, out);
    factors(n.args[1], !up, out);
  } else if (n.isOperatorNode && n.args.length === 1) factors(n.args[0], up, out);
  else out[up ? 0 : 1].push(n);
  return out;
}
const isX = (n) => bare(n).isSymbolNode === true && bare(n).name === 'x';
function nameOf(n) {
  if (isX(n)) return 'x';
  if (n.isFunctionNode) {
    const fn = n.fn.name;
    if (['sqrt', 'cbrt', 'nthRoot'].includes(fn)) return 'root';
    if (fn === 'exp' && isX(n.args[0])) return 'a^x';
    return isX(n.args[0]) ? fn : 'other';
  }
  if (n.isOperatorNode && n.op === '^') {
    const b = bare(n.args[0]);
    const e = n.args[1];
    if (!hasVar(b)) return isX(e) ? 'a^x' : 'a^(...)';
    if (hasVar(e)) return 'other';
    if (isX(b)) return 'x^n';
    if (b.isFunctionNode && isX(b.args[0])) return `${b.fn.name}^${evalCode(e.compile())}`;
    return 'power of a sum';
  }
  return n.isOperatorNode && (n.op === '+' || n.op === '-') ? 'sum' : 'other';
}
const BASIC = new Set(['', 'x', 'x^n', 'a^x', 'sin', 'cos', 'sec^2', 'csc^2', 'sec tan', 'cot csc']);

// null if every term of the parsed expression is one that a basic rule integrates, or else
// what is left to do. inverse: 1/(1 + x²) and the like are allowed.
export function leftToDo(node, inverse = false) {
  for (const t of addends(node)) {
    const [up, down] = factors(t);
    const u = up.map(nameOf).sort();
    const d = down.map(nameOf).sort();
    if ([...u, ...d].includes('root')) return 'Write each root as a power of $x,$ as in $\\sqrt{x} = x^{1/2}.$';
    if (u.includes('sum') || u.includes('power of a sum')) return 'Multiply it out, so that it’s a sum of separate terms.';
    if (d.includes('x^n') && u.length === 0 && d.length === 1) return 'Write each $\\frac{1}{x^n}$ as a negative power, $x^{-n}{:}$ then the power rule applies.';
    if (inverse && !u.length && d.length === 1 && ['sum', 'root'].includes(d[0])) continue;
    if (!u.length && d.length === 1 && d[0] === 'x') continue; // 1/x
    if (!d.length && BASIC.has(u.join(' '))) continue;
    if ([...u, ...d].every((n) => n === 'x' || n === 'x^n')) return 'Combine the powers of $x$ in each term into a single power.';
    if ([...u, ...d].every((n) => n === 'a^x' || n === 'a^(...)')) return 'Use the laws of exponents, so that each exponential is a constant times $a^x.$';
    if ([...u, ...d].every((n) => /^(sin|cos|tan|sec|csc|cot)/.test(n))) {
      return 'Write each term as one of the trig functions you can integrate: $\\sin x,$ $\\cos x,$ $\\sec^2 x,$ $\\csc^2 x,$ $\\sec x\\tan x$ or $\\csc x\\cot x.$';
    }
    return 'Keep going, until it’s a sum of terms that the basic rules apply to.';
  }
  return null;
}

// A typed rewriting of the integrand (the sum of the terms).
export function checkRewrite(str, terms, { hint, wrongs = [] }) {
  const r = parseExpr(str, ['x']);
  if (r.empty) return empty('Rewrite the integrand.');
  if (r.error) return warn(r.wrongVar === 'C' ? 'Leave out $+\\,C{:}$ you haven’t integrated yet.' : r.error);
  const code = terms.map((t) => `(${t.f.s})`).join('+');
  const res = checkFn(str, code, { wrongs, fallback: `That isn’t equal to the integrand. ${hint}` });
  if (res.status !== 'correct') return res;
  const todo = leftToDo(r.node, terms.some((t) => t.kind === 'atan' || t.kind === 'asin'));
  return todo ? warn(`That’s equal to the integrand, but it isn’t ready to integrate yet. ${todo}`) : correct();
}

// ---------- several boxes at once ----------

// [{ key, label | name, res }] (label: LaTeX naming the box; name: plain words) to one result.
export function combine(parts) {
  const tag = (p) => (p.name ? `<b>${upper(p.name)}:</b>` : `$${p.label}{:}$`);
  const fields = Object.fromEntries(parts.map((p) => [p.key, p.res.status]));
  const statuses = parts.map((p) => p.res.status);
  if (statuses.every((s) => s === 'empty')) return { ...empty('Fill in the boxes.'), fields };
  const messages = [];
  for (const p of parts) {
    if (p.res.status === 'empty') messages.push(msg('info', `${tag(p)} fill this one in too.`));
    else for (const m of p.res.messages) messages.push(msg(m.kind, `${tag(p)} ${m.html}`));
  }
  if (statuses.every((s) => s === 'correct')) return { status: 'correct', messages, fields };
  const status = statuses.includes('wrong') ? 'wrong' : statuses.includes('error') ? 'error' : 'empty';
  return { status, messages, fields };
}
