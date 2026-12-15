// Checks an answer and writes the feedback. Answers are compared with the right
// one at sample points, so any equivalent form is accepted: nothing needs to be
// simplified. Each check returns
//   { status: 'correct' | 'alt' | 'redo' | 'wrong' | 'error' | 'empty', messages: [{kind, html}], fields? }
// where 'alt' is a right answer in another form (with a note), 'redo' is an answer
// that works but isn't the one the steps use, and fields gives a status per box.
import { parseExpr, compile, close } from './mathenv.js';
import { d, code, tex, mul, subst } from './expr.js';
import { wrongs } from './rules.js';
import { samples } from './problems.js';

const msg = (kind, html) => ({ kind, html });
const result = (status, ...messages) => ({ status, messages });
const values = (n, v, pts) => {
  const f = compile(code(n));
  return pts.map((t) => f({ [v]: t }));
};

// Parse a box; on failure return the result to show.
function read(str, vars, emptyText) {
  const r = parseExpr(str, vars);
  if (r.empty) return { fail: result('empty', msg('info', emptyText)) };
  if (r.error) return { fail: result('error', msg('warn', r.error)) };
  const f = (scope) => {
    try {
      const v = r.code.evaluate({ ...scope });
      return typeof v === 'number' && Number.isFinite(v) ? v : NaN;
    } catch (e) {
      return NaN;
    }
  };
  return { f, parsed: r };
}

const allClose = (as, bs, tol = 1e-6) => as.every((a, i) => close(a, bs[i], tol));
// The constant c with as = c·bs, if there is one.
function ratio(as, bs) {
  let r = null;
  for (let i = 0; i < as.length; i++) {
    if (Math.abs(bs[i]) < 1e-9) {
      if (Math.abs(as[i]) > 1e-7) return null;
      continue;
    }
    const q = as[i] / bs[i];
    if (!Number.isFinite(q)) return null;
    if (r === null) r = q;
    else if (!close(q, r, 1e-6)) return null;
  }
  return r;
}
const deriv = (fn, t) => {
  const h = 1e-5 * (1 + Math.abs(t));
  return (fn(t + h) - fn(t - h)) / (2 * h);
};

// A number as a short fraction, e.g. 0.5 -> \frac{1}{2}
export function numTex(v) {
  for (let q = 1; q <= 24; q++) {
    const p = Math.round(v * q);
    if (Math.abs(p / q - v) < 1e-6 * (1 + Math.abs(v))) {
      if (q === 1) return `${p}`;
      return `${p < 0 ? '-' : ''}\\frac{${Math.abs(p)}}{${q}}`;
    }
  }
  return v.toPrecision(4);
}

// The points where a function of v is checked: x in the domain, or u = g(x) for the outside function.
export function pointsFor(p, v = 'x') {
  const xs = samples(p.domain);
  if (v === 'x') return xs;
  return values(p.g, 'x', xs);
}

// ---------- a derivative ----------

// The derivative of n with respect to v, checked at pts.
// opts.empty: what to say for an empty box; opts.fallback: the last resort.
export function checkDerivative(n, str, pts, { v = 'x', empty = 'Enter the derivative.', fallback } = {}) {
  const r = read(str, [v], empty);
  if (r.fail) return r.fail;
  const S = pts.map((t) => r.f({ [v]: t }));
  const W = values(d(n, v), v, pts);
  if (allClose(S, W)) return result('correct');
  if (S.some((s) => !Number.isFinite(s))) {
    return result('wrong', msg('bad', 'Your answer isn’t defined at some of the points where the derivative is. Check it for a missing or extra piece.'));
  }
  for (const w of wrongs(n, v)) {
    const E = values(w.e, v, pts);
    if (!E.every(Number.isFinite) || allClose(E, W)) continue; // not actually wrong here
    if (allClose(S, E)) return result('wrong', msg('bad', w.why));
  }
  const c = ratio(S, W);
  if (c !== null && close(c, -1)) return result('wrong', msg('bad', 'Check the sign: your answer is the negative of the derivative.'));
  if (c !== null && !close(c, 0)) return result('wrong', msg('bad', `Your answer is $${numTex(c)}$ times the derivative. Check the constants.`));
  const H = values(n, v, pts);
  if (allClose(S, H)) return result('wrong', msg('bad', 'That’s the function itself. Differentiate it.'));
  const dS = pts.map((t) => deriv((s) => r.f({ [v]: s }), t));
  if (allClose(dS, H, 1e-4)) return result('wrong', msg('bad', 'Differentiating your answer gives the function: that’s an antiderivative. You want the derivative.'));
  const dW = values(d(d(n, v), v), v, pts);
  if (allClose(S, dW)) return result('wrong', msg('bad', 'That’s the second derivative: you differentiated twice.'));
  return result('wrong', msg('bad', fallback || 'Not quite.'));
}

// ---------- product rule, step 1: choose the two factors ----------

// picked: the functions chosen (expressions), in the order they were chosen.
// fields gives each one's status, by its position in picked.
export function checkProductPick(p, picked) {
  if (picked.length < 2) {
    return { status: 'empty', messages: [msg('info', picked.length ? 'Choose one more function.' : 'Choose two of the functions.')], fields: {} };
  }
  const xs = samples(p.domain);
  const [A, B] = picked.map((n) => values(n, 'x', xs));
  const [F0, G0, H, dF, dG] = [p.f, p.g, p.h, d(p.f), d(p.g)].map((e) => values(e, 'x', xs));
  const isF = (V) => allClose(V, F0);
  const isG = (V) => allClose(V, G0);
  // either order: the product rule doesn't care which is f
  if ((isF(A) && isG(B)) || (isG(A) && isF(B)) || allClose(A.map((a, i) => a * B[i]), H)) {
    return { status: 'correct', messages: [], fields: { 0: 'correct', 1: 'correct' } };
  }
  const fields = { 0: isF(A) || isG(A) ? 'correct' : 'wrong', 1: isF(B) || isG(B) ? 'correct' : 'wrong' };
  const prod = tex(mul(picked[0], picked[1]));
  const messages = [msg('bad', `Multiplied together, these give $${prod}$, not $${tex(p.h)}$.`)];
  picked.forEach((n, i) => {
    const V = i ? B : A;
    const of = allClose(V, dF) ? p.f : allClose(V, dG) ? p.g : null;
    if (of && fields[i] === 'wrong') {
      messages.push(msg('info', `$${tex(n)}$ is the derivative of $${tex(of)}$. You’ll need it soon, but first choose the functions themselves: the two that multiply to give $${tex(p.h)}$.`));
    }
  });
  return { status: 'wrong', messages, fields };
}

// ---------- product rule, last step: put the pieces together ----------

// y' from f, g, f' and g', all shown above. Instead of the rule itself, the
// feedback names the mistake: the point is to remember how the pieces fit.
export function checkProductRule(p, str) {
  const r = read(str, ['x'], "Enter the derivative, using $f$, $g$, $f'$ and $g'$ from above.");
  if (r.fail) return r.fail;
  const xs = samples(p.domain);
  const S = xs.map((t) => r.f({ x: t }));
  const [F, G, A, B] = [p.f, p.g, d(p.f), d(p.g)].map((e) => values(e, 'x', xs));
  const W = xs.map((_, i) => A[i] * G[i] + F[i] * B[i]);
  if (allClose(S, W)) return result('correct');
  const at = (fn) => xs.map((_, i) => fn(F[i], G[i], A[i], B[i]));
  const swap = 'Each term has one function differentiated and the other left alone.';
  const MISTAKES = [
    [(f, g, a, b) => a * b, "That’s $f'(x)\\,g'(x)$, the product of the derivatives. The derivative of a product isn’t the product of the derivatives."],
    [(f, g, a, b) => a + b, "That’s $f'(x) + g'(x)$. Adding the derivatives works for a sum, but this is a product."],
    [(f, g, a, b) => a * g - f * b, 'Check the sign between the two terms: the product rule adds them. (It’s the quotient rule that subtracts.)'],
    [(f, g, a, b) => f * b - a * g, 'Check the sign between the two terms: the product rule adds them. (It’s the quotient rule that subtracts.)'],
    [(f, g, a, b) => a * g, `You have $f'(x)\\,g(x)$, which is one of the two terms. ${swap} You’ve done that for $f$; now do it for $g$ too.`],
    [(f, g, a, b) => f * b, `You have $f(x)\\,g'(x)$, which is one of the two terms. ${swap} You’ve done that for $g$; now do it for $f$ too.`],
    [(f, g, a, b) => f * g + a * b, `${swap} In your answer, one term has no derivatives and the other has two.`],
    [(f, g, a, b) => f * g, 'That’s the function itself, $f(x)\\,g(x)$. Differentiate it.'],
  ];
  if (S.some((s) => !Number.isFinite(s))) {
    return result('wrong', msg('bad', 'Your answer isn’t defined at some of the points where the derivative is. Check it for a missing or extra piece.'));
  }
  for (const [fn, why] of MISTAKES) {
    const E = at(fn);
    if (!E.every(Number.isFinite) || allClose(E, W)) continue; // not actually wrong here
    if (allClose(S, E)) return result('wrong', msg('bad', why));
  }
  const c = ratio(S, W);
  if (c !== null && close(c, -1)) return result('wrong', msg('bad', 'Check the signs: your answer is the negative of the derivative.'));
  if (c !== null && !close(c, 0)) return result('wrong', msg('bad', `Your answer is $${numTex(c)}$ times the derivative. Check the constants.`));
  return result('wrong', msg('bad', 'Not quite. Check that you’ve copied $f$, $g$, $f\'$ and $g\'$ correctly from above, and how they combine. The hint has a reminder of the product rule.'));
}

// ---------- chain rule, step 1: inside and outside ----------

// g and F: the inside function and the outside function chosen (expressions),
// or null if none is chosen yet. fields gives each one's status.
export function checkChainPick(p, g, F) {
  if (!g || !F) {
    const which = !g && !F ? 'an inside function and an outside function' : !g ? 'an inside function' : 'an outside function';
    return { status: 'empty', messages: [msg('info', `Choose ${which}.`)], fields: {} };
  }
  const xs = samples(p.domain);
  const [G, G0, H, dG] = [g, p.g, p.h, d(p.g)].map((e) => values(e, 'x', xs));
  const insideOk = allClose(G, G0);
  const outsideOk = allClose(values(F, 'u', G0), values(p.F, 'u', G0));
  if (insideOk && outsideOk) return { status: 'correct', messages: [], fields: { g: 'correct', F: 'correct' } };
  const FofG = values(F, 'u', G);
  const fields = { g: insideOk ? 'correct' : 'wrong', F: outsideOk ? 'correct' : 'wrong' };
  if (allClose(FofG, H) && allClose(G, xs)) {
    return {
      status: 'wrong',
      messages: [msg('bad', 'With $u = x$, nothing changes: $f$ is the whole function, and the chain rule has nothing to do. Choose the inside function: what the outside function is applied to.')],
      fields: { g: 'wrong', F: 'wrong' },
    };
  }
  const messages = [];
  if (insideOk) messages.push(msg('bad', `The inside function is right. Now choose $f$ so that $f\\bigl(${tex(p.g)}\\bigr)$ is the function: it is what you get by replacing $${tex(p.g)}$ with $u$.`));
  else if (outsideOk) messages.push(msg('bad', `The outside function is right. Now choose the inside function: what $${tex(p.F)}$ is applied to, with $u$ in its place.`));
  else messages.push(msg('bad', `Putting $u = ${tex(g)}$ into $f(u) = ${tex(F)}$ gives $${tex(subst(F, 'u', g))}$, not $${tex(p.h)}$.`));
  if (!insideOk && allClose(G, dG)) messages.push(msg('info', `$${tex(g)}$ is the derivative of the inside function. You’ll need it soon, but first choose the inside function itself.`));
  if (!outsideOk && allClose(values(F, 'u', G0), values(d(p.F, 'u'), 'u', G0))) {
    messages.push(msg('info', `$${tex(F)}$ is the derivative of the outside function. You’ll need it soon, but first choose the outside function itself.`));
  }
  return { status: 'wrong', messages, fields };
}

// The last step of the quotient and chain rules is checked the same way: against
// the derivative, then against the usual ways of misremembering the rule, each
// with a message that names the mistake without stating the rule.
// at(x, i) gives, at the i-th point, W (the derivative) and the value of each mistake by name.
function checkAssembled(r, xs, at, MISTAKES, fallback) {
  const S = xs.map((t) => r.f({ x: t }));
  const vals = xs.map(at);
  const W = vals.map((v) => v.W);
  if (allClose(S, W)) return result('correct');
  if (S.some((s) => !Number.isFinite(s))) {
    return result('wrong', msg('bad', 'Your answer isn’t defined at some of the points where the derivative is. Check it for a missing or extra piece.'));
  }
  for (const [key, why] of MISTAKES) {
    const E = vals.map((v) => v[key]);
    if (!E.every(Number.isFinite) || allClose(E, W)) continue; // not actually wrong here
    if (allClose(S, E)) return result('wrong', msg('bad', why));
  }
  const c = ratio(S, W);
  if (c !== null && close(c, -1)) return result('wrong', msg('bad', 'Check the signs: your answer is the negative of the derivative.'));
  if (c !== null && !close(c, 0)) return result('wrong', msg('bad', `Your answer is $${numTex(c)}$ times the derivative. Check the constants.`));
  return result('wrong', msg('bad', fallback));
}

// ---------- quotient rule, last step ----------

export const QUOTIENT_SLIPS = [
  ['swap', 'Your numerator has its two terms in the opposite order, which makes your answer the negative of the derivative. Check which term comes first.'],
  ['plus', 'Check the sign between the two terms in the numerator: the quotient rule subtracts them. (It’s the product rule that adds.)'],
  ['unsquared', 'Check the denominator. In the quotient rule, $g(x)$ is squared.'],
  ['ratio', "That’s $\\dfrac{f'(x)}{g'(x)}$, the quotient of the derivatives. The derivative of a quotient isn’t the quotient of the derivatives."],
  ['top', 'That’s the numerator of the quotient rule, but there’s a denominator too.'],
  ['product', 'That’s the product rule for $f(x)\\,g(x)$. This function is a quotient.'],
  ['same', 'That’s the function itself. Differentiate it.'],
];

export function checkQuotientRule(p, str) {
  const r = read(str, ['x'], "Enter the derivative, using $f$, $g$, $f'$ and $g'$.");
  if (r.fail) return r.fail;
  const xs = samples(p.domain);
  const [F, G, A, B] = [p.f, p.g, d(p.f), d(p.g)].map((e) => values(e, 'x', xs));
  const at = (_, i) => {
    const [f, g, a, b] = [F[i], G[i], A[i], B[i]];
    const top = a * g - f * b;
    return { W: top / (g * g), swap: -top / (g * g), plus: (a * g + f * b) / (g * g), unsquared: top / g, ratio: a / b, top, product: a * g + f * b, same: f / g };
  };
  return checkAssembled(r, xs, at, QUOTIENT_SLIPS, 'Not quite. Check that you’ve copied $f$, $g$, $f\'$ and $g\'$ correctly, and how they combine. The hint has a reminder of the quotient rule.');
}

// ---------- chain rule, last step ----------

export const CHAIN_SLIPS = [
  ['outer', "You have $f'\\bigl(g(x)\\bigr)$, which is one of the two factors. The inside function changes too: account for how fast."],
  ['atX', "You put $x$ into $f'(u)$. Put in $u = g(x)$ instead."],
  ['atDg', "You put $g'(x)$ into $f'(u)$. Put in $u = g(x)$ instead."],
  ['undiff', 'The outside function hasn’t been differentiated: your answer has $f$ where it needs $f\'$.'],
  ['sum', 'You added the two derivatives. In the chain rule they’re multiplied.'],
  ['timesG', "You multiplied by $g(x)$. Check that factor: it should be a derivative."],
  ['same', 'That’s the function itself. Differentiate it.'],
];

export function checkChainRule(p, str) {
  const r = read(str, ['x'], "Enter the derivative in terms of $x$, using the four pieces.");
  if (r.fail) {
    // still has u in it: f'(u) g'(x) with u not yet replaced
    const withU = parseExpr(str, ['x', 'u']);
    if (r.fail.status === 'error' && !withU.error && !withU.empty) {
      return result('error', msg('warn', `Your answer still has $u$ in it. Write it in terms of $x$: put $u = ${tex(p.g)}$ back in.`));
    }
    return r.fail;
  }
  const xs = samples(p.domain);
  const dF = d(p.F, 'u');
  const [G, B] = [p.g, d(p.g)].map((e) => values(e, 'x', xs));
  const Fu = (n, pts) => values(n, 'u', pts);
  const [Fp, FpX, FpB, FG] = [Fu(dF, G), Fu(dF, xs), Fu(dF, B), Fu(p.F, G)];
  const at = (_, i) => ({
    W: Fp[i] * B[i],
    outer: Fp[i],
    atX: FpX[i] * B[i],
    atDg: FpB[i] * B[i],
    undiff: FG[i] * B[i],
    sum: Fp[i] + B[i],
    timesG: Fp[i] * G[i],
    same: FG[i],
  });
  return checkAssembled(r, xs, at, CHAIN_SLIPS, 'Not quite. Check that you’ve copied the pieces correctly, and how they combine. The hint has a reminder of the chain rule.');
}

// ---------- chain rule, step 2; and the whole derivative ----------

// The derivative of the outside function, in u (step 2 of the chain rule).
export function checkOuter(p, str) {
  const res = checkDerivative(p.F, str, pointsFor(p, 'u'), {
    v: 'u',
    empty: "Enter $f'(u)$, in terms of $u$.",
    fallback: 'Not quite. Differentiate $f(u)$ with respect to $u$, treating $u$ as the variable.',
  });
  // Written in x? Probably f'(g(x)) already.
  if (res.status === 'error' && /in terms of \$u\$/.test(res.messages[0].html)) {
    return result('error', msg('warn', `Write $f'(u)$ in terms of $u$. You’ll put $u = ${tex(p.g)}$ in during the last step.`));
  }
  return res;
}

// The whole derivative (the last step, or a whole problem).
export function checkFinal(p, str) {
  return checkDerivative(p.h, str, samples(p.domain), {
    empty: 'Enter the derivative.',
    fallback: 'Not quite. Use the hint to see the rule with these functions put in.',
  });
}
