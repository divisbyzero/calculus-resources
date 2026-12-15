// Checks an answer and writes the feedback. Answers are compared with the right
// one at sample points, so any equivalent form is accepted: nothing needs to be
// simplified. Each check returns
//   { status: 'correct' | 'alt' | 'redo' | 'wrong' | 'error' | 'empty', messages: [{kind, html}], fields? }
// where 'alt' is a right answer in another form (with a note), 'redo' is an answer
// that works but isn't the one the steps use, and fields gives a status per box.
import { parseExpr, compile, close } from './mathenv.js';
import { d, code, tex, mul } from './expr.js';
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
  if (isF(A) && isG(B)) return { status: 'correct', messages: [], fields: { 0: 'correct', 1: 'correct' } };
  if (allClose(A.map((a, i) => a * B[i]), H)) {
    const note = `That works: the order doesn’t matter. To match the steps, we’ll call $f(x) = ${tex(p.f)}$ and $g(x) = ${tex(p.g)}$.`;
    return { status: 'alt', messages: [msg('good', note)], fields: { 0: 'correct', 1: 'correct' } };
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

// ---------- chain rule, step 1: inside and outside ----------

export function checkChainParts(p, gStr, FStr) {
  const xs = samples(p.domain);
  const rg = read(gStr, ['x'], 'Enter the inside function, $u = g(x)$.');
  const rF = read(FStr, ['u'], 'Enter the outside function, $f(u)$, in terms of $u$.');
  if (rg.fail || rF.fail) {
    const fails = [rg.fail, rF.fail].filter(Boolean);
    const status = fails.some((f) => f.status === 'error') ? 'error' : 'empty';
    return {
      status,
      messages: fails.flatMap((f) => f.messages),
      fields: { g: rg.fail ? rg.fail.status : 'correct', F: rF.fail ? rF.fail.status : 'correct' },
    };
  }
  const G = xs.map((x) => rg.f({ x }));
  const FofG = G.map((u) => rF.f({ u }));
  const [G0, H] = [p.g, p.h].map((e) => values(e, 'x', xs));
  const F0 = values(p.F, 'u', G0);
  const Fstudent = G0.map((u) => rF.f({ u }));
  const both = (status, kind, html) => ({ status, messages: [msg(kind, html)], fields: { g: status, F: status } });
  if (allClose(G, G0) && allClose(Fstudent, F0)) return both('correct', 'good', '');
  if (!allClose(FofG, H)) {
    // swapped: the student's g applied to the student's f?
    const swapped = xs.map((x) => rg.f({ x: rF.f({ u: x }) }));
    if (allClose(swapped, H)) {
      return both('wrong', 'bad', 'Those are the other way around: $g$ is the inside function, applied first, and $f$ is the outside function, applied to the result.');
    }
    if (allClose(G, G0)) {
      return { status: 'wrong', messages: [msg('bad', `The inside function is right. Now find $f$ so that $f\\bigl(${tex(p.g)}\\bigr)$ is the function: replace $${tex(p.g)}$ with $u$.`)], fields: { g: 'correct', F: 'wrong' } };
    }
    return both('wrong', 'bad', `$f\\bigl(g(x)\\bigr)$ should give back the function, $${tex(p.h)}$. Put $u = g(x)$ into $f(u)$ and check.`);
  }
  if (allClose(G, xs)) {
    return both('wrong', 'bad', 'With $u = x$, nothing changes: $f$ is the whole function. Choose an inside function other than $x$.');
  }
  if (allClose(FofG, G)) {
    return both('wrong', 'bad', 'With $f(u) = u$, the inside function is the whole function. Choose $f$ to be the last operation you would do when computing the value.');
  }
  // u that differs from the intended one by a constant or a constant factor
  const [i, j] = [1, 6];
  const A = (G[j] - G[i]) / (G0[j] - G0[i]);
  if (Number.isFinite(A) && Math.abs(A) > 1e-9 && G.every((g, k) => close(g, G[i] + A * (G0[k] - G0[i]), 1e-7))) {
    return both('alt', 'good', `That works too. To match the steps, we’ll use $u = ${tex(p.g)}$ and $f(u) = ${tex(p.F)}$.`);
  }
  return both(
    'redo',
    'warn',
    'That composition works, but it splits the function in a different place than these steps use. Make $f$ the last operation you would do when computing the value, and $g$ everything it is applied to.'
  );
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
