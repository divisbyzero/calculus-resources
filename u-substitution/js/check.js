// Checks one answer box and writes the feedback. Answers are checked numerically
// at sample points, so any equivalent form is accepted, and antiderivatives are
// accepted up to a constant. Each check returns
//   { status: 'correct' | 'alt' | 'redo' | 'form' | 'wrong' | 'error' | 'empty', messages: [{kind, html}] }
// where 'alt' is a correct answer in another form (step 1: an equivalent u),
// 'redo' is an answer that works but isn't the one the steps use, and 'form' is
// the right mathematics in incomplete notation (a missing dx, du or + C).
//
// Notation counts: du = u'(x) dx needs its dx, the integral in u needs its du,
// and an indefinite integral needs + C. The math is checked with dx = du = 1 and
// C = 0; the notation is checked separately, so that a student who has the
// mathematics right is told exactly what to add.
import { parseExpr, compile, close } from './mathenv.js';
import { RULES } from './templates.js';

const msg = (kind, html) => ({ kind, html });
const result = (status, ...messages) => ({ status, messages });

function samples(p) {
  const [lo, hi] = p.domain;
  const n = 9;
  return Array.from({ length: n }, (_, i) => lo + ((hi - lo) * (i + 0.37)) / n);
}

// Parse a box; on failure return the result to show.
function read(str, vars, emptyText) {
  const r = parseExpr(str, vars);
  if (r.empty) return { fail: result('empty', msg('info', emptyText)) };
  if (r.error) return { fail: result('error', msg('warn', r.error)) };
  const f = (scope) => {
    try {
      const v = r.code.evaluate({ C: 0, dx: 1, du: 1, ...scope });
      return typeof v === 'number' && Number.isFinite(v) ? v : NaN;
    } catch (e) {
      return NaN;
    }
  };
  return { f, parsed: r };
}

// ---------- notation ----------

// Whether the answer is (something)·d, with the differential d multiplying all of it.
function diffForm(r, d, scopes) {
  if (!r.parsed.vars.has(d)) return 'missing';
  let seen = 0;
  for (const s of scopes) {
    const [e0, e1, e2] = [0, 1, 2].map((t) => r.f({ ...s, [d]: t }));
    if (!Number.isFinite(e1)) continue;
    seen++;
    if (!close(e2, 2 * e1, 1e-7) || Math.abs(e0) > 1e-9 * (1 + Math.abs(e1))) return 'split';
  }
  return seen ? 'ok' : 'split';
}

// Whether the answer is (something) + C, with C added on.
function constForm(r, scopes) {
  if (!r.parsed.vars.has('C')) return 'missing';
  let k = null;
  for (const s of scopes) {
    const [e0, e1, e2] = [0, 1, 2].map((t) => r.f({ ...s, C: t }));
    if (![e0, e1, e2].every(Number.isFinite)) continue;
    const d = e1 - e0;
    if (!close(e2 - e0, 2 * d, 1e-7)) return 'inside';
    if (k === null) k = d;
    else if (!close(d, k, 1e-7)) return 'inside';
  }
  return k !== null && Math.abs(k) > 1e-9 ? 'ok' : 'inside';
}

// Combine the math result with the notation. form is null (fine) or
// { right: what to add when the math is right, also: a reminder when it isn't }.
function withForm(res, form) {
  if (!form) return res;
  if (res.status === 'correct' || res.status === 'alt') return result('form', msg('warn', form.right));
  if (res.status === 'wrong' || res.status === 'redo') return { ...res, messages: [...res.messages, msg('info', form.also)] };
  return res;
}

const C_FORM = {
  missing: {
    right: 'That’s the right antiderivative, but an indefinite integral needs the constant of integration: add $+\\,C.$',
    also: 'And remember the constant of integration, $+\\,C.$',
  },
  inside: {
    right: 'That’s the right antiderivative, but the constant of integration should be added on at the end: $\\ldots + C.$',
    also: 'Also, the constant of integration should be added on at the end: $\\ldots + C.$',
  },
};
function diffFormMsg(kind, d, example) {
  if (kind === 'missing') {
    return {
      right: `That’s right, but finish the notation: it should end with $${d},$ as in $${example}.$`,
      also: `Also, remember to end with $${d},$ as in $${example}.$`,
    };
  }
  const why = `The $${d}$ should multiply the whole expression, so put parentheses around a sum, as in $(${d[1]}^2 + 1)\\,${d}.$`;
  return { right: why, also: why };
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
// Whether as - bs is constant.
function constDiff(as, bs) {
  const ds = as.map((a, i) => a - bs[i]);
  return ds.every((d) => Number.isFinite(d) && close(d, ds[0], 1e-7));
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

function constMsg(p, r) {
  if (close(r, -1)) return `Check the sign. Since $du = ${p.du.tex}\\,dx,$ we have $${p.solve}.$`;
  return (
    `Your answer is $${numTex(r)}$ times the right one, so check the constant. ` +
    `Since $du = ${p.du.tex}\\,dx,$ we have $${p.solve}.$`
  );
}

// Why a common wrong antiderivative is wrong. For a wrong constant factor, say how far off it is.
export function whyWrong(p, w) {
  if (!w.scaled) return w.why;
  const x = samples(p)[4];
  const c = compile(w.F.s)({ x }) / compile(p.F.s)({ x });
  return `This is $${numTex(c)}$ times the right answer. ${w.why}`;
}

// ---------- step 1: u ----------

export function checkU(p, str) {
  const r = read(str, ['x'], 'Enter your choice of $u.$');
  if (r.fail) return r.fail;
  const xs = samples(p);
  const S = xs.map((x) => r.f({ x }));
  const U = xs.map((x) => compile(p.u.s)({ x }));
  if (allClose(S, U)) return result('correct');
  // a + b·u: works just as well
  const [i, j] = [1, 6];
  const A = (S[j] - S[i]) / (U[j] - U[i]);
  if (Number.isFinite(A) && Math.abs(A) > 1e-9 && S.every((s, k) => close(s, S[i] + A * (U[k] - U[i]), 1e-7))) {
    const how = close(A, 1) ? 'only by a constant' : 'only by a constant factor' + (close(S[i], A * U[i], 1e-7) ? '' : ' and a constant');
    return result(
      'alt',
      msg('good', `That works: it differs from $u = ${p.u.tex}$ ${how}. To keep the numbers simple, we’ll use $u = ${p.u.tex}.$`)
    );
  }
  const matches = (e) => allClose(S, xs.map((x) => compile(e.s)({ x })), 1e-7);
  for (const a of p.altU) if (matches(a.u)) return result('redo', msg('warn', a.why));
  for (const b of p.badU) if (matches(b.u)) return result('wrong', msg('bad', b.why));
  const D = xs.map((x) => compile(p.du.s)({ x }));
  if (ratio(S, D) !== null) {
    return result(
      'wrong',
      msg(
        'bad',
        `That’s ${close(ratio(S, D), 1) ? '' : 'a multiple of '}the derivative of the function we want, so it’s the part that should become $du.$ ` +
          'Choose $u$ to be the function whose derivative you see.'
      )
    );
  }
  if (S.every((s) => close(s, S[0]))) return result('wrong', msg('bad', '$u$ should be a function of $x,$ not a constant.'));
  return result(
    'wrong',
    msg('bad', 'That substitution doesn’t turn this into a simpler integral. Look for a function whose derivative also appears in the integrand, up to a constant factor.')
  );
}

// ---------- step 2: du ----------

export function checkDu(p, str) {
  const r = read(str, ['x', 'dx'], "Enter $du$ in terms of $x$ and $dx{:}$ $du = u'(x)\\,dx.$");
  if (r.fail) return r.fail;
  const xs = samples(p);
  const form = diffForm(r, 'dx', xs.map((x) => ({ x })));
  const note = form === 'ok' ? null : diffFormMsg(form, 'dx', "du = u'(x)\\,dx");
  if (form === 'split') return result('error', msg('warn', note.right));
  return withForm(duMath(p, r, xs), note);
}

function duMath(p, r, xs) {
  const S = xs.map((x) => r.f({ x }));
  const D = xs.map((x) => compile(p.du.s)({ x }));
  if (allClose(S, D)) return result('correct');
  const U = xs.map((x) => compile(p.u.s)({ x }));
  if (allClose(S, U)) return result('wrong', msg('bad', `That’s $u$ itself. Differentiate it: $du = u'(x)\\,dx.$`));
  const c = ratio(S, D);
  if (c !== null) {
    if (close(c, -1)) return result('wrong', msg('bad', 'Check the sign of your derivative.'));
    return result('wrong', msg('bad', `Close: your answer is $${numTex(c)}$ times the derivative. Check the constant.`));
  }
  return result('wrong', msg('bad', `Not quite. Differentiate $u = ${p.u.tex}$ with respect to $x$ (with the chain rule, if $u$ has an inside function).`));
}

// ---------- definite: the u-limits ----------

export function checkLimit(p, which, str) {
  const r = read(str, [], `Enter the value of $u$ when $x = ${p.def[which].tex}.$`);
  if (r.fail) return r.fail;
  const v = r.f({});
  const want = compile(p.def[which === 'a' ? 'ua' : 'ub'].s)({});
  if (close(v, want, 1e-9)) return result('correct');
  const xval = compile(p.def[which].s)({});
  const otherU = compile(p.def[which === 'a' ? 'ub' : 'ua'].s)({});
  if (close(v, xval, 1e-9)) {
    return result('wrong', msg('bad', `That’s the $x$-value. Plug it into $u = ${p.u.tex}$ to find the matching value of $u.$`));
  }
  if (close(v, otherU, 1e-9)) return result('wrong', msg('bad', 'That’s the value of $u$ at the other limit.'));
  return result('wrong', msg('bad', `Not quite. Plug $x = ${p.def[which].tex}$ into $u = ${p.u.tex}.$`));
}

// ---------- definite: the limits written on an integral or an evaluation bar ----------

// lo and hi are what the student wrote; loKey and hiKey name their boxes. A limit may
// carry a label, as in "x = 0". The kinds of limits:
//   'u'   u-values (changing the limits): a label, if any, must be u
//   'xl'  x-values on an integral in u (keeping the x-limits): the label x = is required
//   'x'   x-values once the antiderivative is back in x: a label, if any, must be x
export const checkULimits = (p, lo, hi, loKey, hiKey) => checkLimitsOn(p, lo, hi, loKey, hiKey, 'u');
export const checkLabeledXLimits = (p, lo, hi, loKey, hiKey) => checkLimitsOn(p, lo, hi, loKey, hiKey, 'xl');
export const checkXLimits = (p, lo, hi, loKey, hiKey) => checkLimitsOn(p, lo, hi, loKey, hiKey, 'x');

function splitLabel(str) {
  const m = /^\s*([a-zA-Z]+)\s*=(.*)$/.exec(str || '');
  return m ? { label: m[1], rest: m[2] } : { label: null, rest: str || '' };
}

function checkLimitsOn(p, lo, hi, loKey, hiKey, kind) {
  const D = p.def;
  const n = (e) => compile(e.s)({});
  const [a, b, ua, ub] = [n(D.a), n(D.b), n(D.ua), n(D.ub)];
  const inU = kind === 'u';
  const [wantLo, wantHi, otherLo, otherHi] = inU ? [ua, ub, a, b] : [a, b, ua, ub];
  const xa = `x = ${D.a.tex}`;
  const xb = `x = ${D.b.tex}`;
  const fields = {};
  const parsed = {};
  const labels = {};
  for (const [k, str] of [[loKey, lo], [hiKey, hi]]) {
    const { label, rest } = splitLabel(str);
    labels[k] = label;
    if (label && label !== 'x' && label !== 'u') {
      fields[k] = 'error';
      return { status: 'error', messages: [msg('warn', `<b>Limits:</b> label a limit with $x =$ or $u =,$ as in $${xa}.$`)], fields };
    }
    const r = parseExpr(rest, []);
    if (r.empty) fields[k] = 'empty';
    else if (r.error) {
      fields[k] = 'error';
      return { status: 'error', messages: [msg('warn', `<b>Limits:</b> ${r.error}`)], fields };
    } else {
      try {
        parsed[k] = r.code.evaluate({});
      } catch (e) {
        parsed[k] = NaN;
      }
    }
  }
  if (fields[loKey] === 'empty' || fields[hiKey] === 'empty') {
    for (const k of [loKey, hiKey]) fields[k] = fields[k] === 'empty' ? 'error' : 'empty';
    const which = {
      u: 'a definite integral in $u$ needs its $u$-limits, the values you found in step 3.',
      xl: `keep the original limits, written as $${xa}$ and $${xb}.$`,
      x: `the answer is back in terms of $x,$ so these are the original limits, $${D.a.tex}$ and $${D.b.tex}.$`,
    }[kind];
    return { status: 'error', messages: [msg('warn', `Write the limits too: ${which}`)], fields };
  }
  const [vlo, vhi] = [parsed[loKey], parsed[hiKey]];
  const is = (s, t) => close(s, t, 1e-9);
  const both = (status, html) => ({
    status,
    messages: [msg(status === 'wrong' ? 'bad' : 'warn', `<b>Limits:</b> ${html}`)],
    fields: { [loKey]: status, [hiKey]: status },
  });
  const anyLabel = (l) => labels[loKey] === l || labels[hiKey] === l;
  const sameLimits = is(a, ua) && is(b, ub); // when u-values equal the x-values, only the label tells them apart

  if (is(vlo, wantLo) && is(vhi, wantHi)) {
    if (kind === 'xl' && anyLabel('u')) {
      return both('wrong', `these are values of $x,$ not $u{:}$ write $${xa}$ and $${xb}.$`);
    }
    if (kind === 'xl' && (!labels[loKey] || !labels[hiKey])) {
      return both('form', `right values. Since the integral is now in terms of $u,$ write them as $${xa}$ and $${xb},$ to show they are still values of $x.$`);
    }
    if (inU && anyLabel('x')) return both('form', `these are values of $u,$ so label them $u =,$ or leave the label off.`);
    if (kind === 'x' && anyLabel('u')) return both('form', `these are values of $x,$ so label them $x =,$ or leave the label off.`);
    return { status: 'correct', messages: [], fields: { [loKey]: 'correct', [hiKey]: 'correct' } };
  }
  if (is(vlo, wantHi) && is(vhi, wantLo) && !sameLimits) {
    return both(
      'wrong',
      inU
        ? `these are the right values in the wrong places. The lower limit comes from the lower $x$-limit: $${xa}$ gives $u = ${D.ua.tex}$${ub < ua ? ', even though it is the larger number' : ''}.`
        : `these are the right values in the wrong places. The lower limit is $${xa},$ as in the original integral.`
    );
  }
  if (is(vlo, otherLo) && is(vhi, otherHi)) {
    return both(
      'wrong',
      {
        u: `those are the $x$-limits. After substituting, the limits must be values of $u{:}$ $u = ${D.ua.tex}$ and $u = ${D.ub.tex}.$`,
        xl: `those are the $u$-limits. With this method the limits stay the same: write $${xa}$ and $${xb}.$`,
        x: `those are the $u$-limits. Now that the antiderivative is back in terms of $x,$ use the original limits, $${D.a.tex}$ and $${D.b.tex}.$`,
      }[kind]
    );
  }
  const messages = [];
  const out = {};
  for (const [k, val, want, x, which] of [[loKey, vlo, wantLo, D.a, 'lower'], [hiKey, vhi, wantHi, D.b, 'upper']]) {
    out[k] = is(val, want) ? 'correct' : 'wrong';
    if (out[k] === 'wrong') {
      messages.push(
        msg('bad', inU ? `<b>The ${which} limit</b> should be the value of $u$ when $x = ${x.tex}.$` : `<b>The ${which} limit</b> should be $x = ${x.tex},$ from the original integral.`)
      );
    }
  }
  return { status: 'wrong', messages, fields: out };
}

// Combine the check of the main box (key) with the check of its limits.
export function withLimits(main, key, lim) {
  const ok = (s) => s === 'correct' || s === 'alt';
  const fields = { [key]: main.status, ...lim.fields };
  if (ok(main.status) && lim.status === 'correct') return { status: main.status, messages: main.messages, fields };
  // Anything wrong makes it wrong; otherwise only notation (or a missing limit) is left to fix.
  const status = [main.status, lim.status].some((st) => st === 'wrong' || st === 'redo') ? 'wrong' : 'form';
  const mainMsgs = ok(main.status) ? [] : main.messages;
  return { status, messages: [...mainMsgs, ...lim.messages], fields };
}

// ---------- the integral in u ----------

export function checkG(p, str) {
  const r = read(str, ['u', 'du'], 'Enter the integrand in terms of $u,$ followed by $du.$');
  if (r.fail) return r.fail;
  const xs = samples(p);
  const form = diffForm(r, 'du', xs.map((x) => ({ u: compile(p.u.s)({ x }) })));
  const note = form === 'ok' ? null : diffFormMsg(form, 'du', '\\int \\cos u\\,du');
  if (form === 'split') return result('error', msg('warn', note.right));
  return withForm(gMath(p, r, xs), note);
}

function gMath(p, r, xs) {
  const S = xs.map((x) => r.f({ u: compile(p.u.s)({ x }) }));
  const W = xs.map((x) => compile(p.f.s)({ x }) / compile(p.du.s)({ x }));
  if (allClose(S, W)) return result('correct');
  const c = ratio(S, W);
  if (c !== null) return result('wrong', msg('bad', constMsg(p, c)));
  return result(
    'wrong',
    msg('bad', `Not quite. Use $${p.solve},$ and write the rest of the integrand in terms of $u = ${p.u.tex}.$`)
  );
}

// ---------- the antiderivative in u ----------

export function checkGanti(p, str, definite = false) {
  const r = read(str, definite ? ['u'] : ['u', 'C'], `Enter an antiderivative in terms of $u$${definite ? '' : ', with $+\\,C$'}.`);
  if (r.fail) return r.fail;
  const us = samples(p).map((x) => compile(p.u.s)({ x }));
  if (definite) return gAntiMath(p, r, us);
  const form = constForm(r, us.map((u) => ({ u })));
  return withForm(gAntiMath(p, r, us), form === 'ok' ? null : C_FORM[form]);
}

function gAntiMath(p, r, us) {
  const S = us.map((u) => r.f({ u }));
  const Gs = us.map((u) => compile(p.G.s)({ u }));
  if (constDiff(S, Gs)) return result('correct');
  const dS = us.map((u) => deriv((t) => r.f({ u: t }), u));
  const g = us.map((u) => compile(p.g.s)({ u }));
  const c = ratio(dS, g);
  const rule = p.rules.map((k) => `$${RULES[k]}$`).join(' and ');
  if (c !== null && close(c, -1)) return result('wrong', msg('bad', `Check the sign. Use ${rule}.`));
  if (c !== null) return result('wrong', msg('bad', `The derivative of your answer is $${numTex(c)}$ times $${p.g.tex}.$ Check the constant: use ${rule}.`));
  const dg = us.map((u) => deriv((t) => compile(p.g.s)({ u: t }), u));
  if (allClose(S, dg, 1e-4)) return result('wrong', msg('bad', 'That’s the derivative of the integrand. You want an antiderivative.'));
  return result('wrong', msg('bad', `Not quite. Use ${rule}. You can check your answer by differentiating it: you should get $${p.g.tex}$ back.`));
}

// ---------- the answer in x ----------

export function checkF(p, str, definite = false) {
  const r = read(str, ['x', 'C'], `Enter the antiderivative in terms of $x$${definite ? '' : ', with $+\\,C$'}.`);
  if (r.fail) {
    if (r.fail.status === 'error' && /in terms of \$x\$/.test(r.fail.messages[0].html)) {
      return result('wrong', msg('bad', `Write the answer in terms of $x{:}$ replace $u$ with $${p.u.tex}.$`));
    }
    return r.fail;
  }
  const xs = samples(p);
  if (definite) {
    if (r.parsed.vars.has('C')) return result('error', msg('warn', 'Leave out $+\\,C$ here: in a definite integral it would cancel.'));
    return fMath(p, r, xs);
  }
  const form = constForm(r, xs.map((x) => ({ x })));
  return withForm(fMath(p, r, xs), form === 'ok' ? null : C_FORM[form]);
}

function fMath(p, r, xs) {
  const S = xs.map((x) => r.f({ x }));
  const Fs = xs.map((x) => compile(p.F.s)({ x }));
  if (constDiff(S, Fs)) return result('correct');
  // G with u replaced by x?
  const Gx = xs.map((x) => compile(p.G.s)({ u: x }));
  if (Gx.every(Number.isFinite) && constDiff(S, Gx)) {
    return result('wrong', msg('bad', `It looks like you replaced $u$ with $x.$ Replace it with $${p.u.tex}$ instead.`));
  }
  for (const w of p.wrongF) {
    const Ws = xs.map((x) => compile(w.F.s)({ x }));
    if (constDiff(S, Ws)) return result('wrong', msg('bad', whyWrong(p, w)));
  }
  const dS = xs.map((x) => deriv((t) => r.f({ x: t }), x));
  const f = xs.map((x) => compile(p.f.s)({ x }));
  const c = ratio(dS, f);
  if (c !== null) return result('wrong', msg('bad', `The derivative of your answer is $${numTex(c)}$ times the integrand. ${constMsg(p, c)}`));
  return result('wrong', msg('bad', 'Not quite. You can check an answer by differentiating it: you should get the integrand back.'));
}

// ---------- the value of a definite integral ----------

// limits: 'u' when evaluating at the u-limits, 'x' when evaluating the antiderivative in x
// at the x-limits, or null (quick practice: either method).
export function checkValue(p, str, limits = null) {
  const r = read(str, [], 'Enter the value of the integral (an exact expression such as 7/3 or ln(2)/2, or a decimal).');
  if (r.fail) return r.fail;
  const v = r.f({});
  const D = p.def;
  const n = (e) => compile(e.s)({});
  const want = n(D.value);
  if (close(v, want, 1e-9)) return result('correct');
  // a decimal, rounded
  if (Math.abs(v - want) < 5e-4 * (1 + Math.abs(want)) && /^\s*-?\d*\.\d+\s*$/.test(str)) {
    return result('alt', msg('good', `That rounds correctly. The exact value is $${D.value.tex}.$`));
  }
  const G = (u) => compile(p.G.s)({ u });
  const F = (x) => compile(p.F.s)({ x });
  const [a, b, ua, ub] = [n(D.a), n(D.b), n(D.ua), n(D.ub)];
  const xLimits = G(b) - G(a);
  if (Number.isFinite(xLimits) && !close(xLimits, want) && close(v, xLimits, 1e-9)) {
    const fix = {
      u: `Use the $u$-limits, $u = ${D.ua.tex}$ and $u = ${D.ub.tex}.$`,
      x: `Use the antiderivative in $x,$ $${p.F.tex}.$`,
    }[limits] || `Use the $u$-limits, $u = ${D.ua.tex}$ and $u = ${D.ub.tex},$ or first write the antiderivative in terms of $x.$`;
    return result('wrong', msg('bad', `It looks like you put the original $x$-limits into the antiderivative in $u.$ ${fix}`));
  }
  const uLimitsInF = F(ub) - F(ua);
  if (Number.isFinite(uLimitsInF) && !close(uLimitsInF, want) && close(v, uLimitsInF, 1e-9)) {
    return result('wrong', msg('bad', `It looks like you put the $u$-limits into the antiderivative in $x.$ Since it is in terms of $x,$ use the $x$-limits, $x = ${D.a.tex}$ and $x = ${D.b.tex}.$`));
  }
  if (close(v, -want, 1e-9)) {
    return result(
      'wrong',
      msg(
        'bad',
        limits === 'x'
          ? `Check the order: it is (value at the upper limit) $-$ (value at the lower limit), here the value at $x = ${D.b.tex}$ minus the value at $x = ${D.a.tex}.$`
          : `Check the order: it is (value at the upper limit) $-$ (value at the lower limit). The upper limit in $u$ is $u = ${D.ub.tex},$ the one that comes from $x = ${D.b.tex}$${ub < ua ? ', even though it is the smaller number' : ''}.`
      )
    );
  }
  if (close(v, F(b), 1e-9) || close(v, G(ub), 1e-9)) {
    return result('wrong', msg('bad', 'Remember to subtract the value at the lower limit.'));
  }
  for (const w of p.wrongF) {
    const W = (x) => compile(w.F.s)({ x });
    if (close(v, W(b) - W(a), 1e-9)) return result('wrong', msg('bad', whyWrong(p, w)));
  }
  const c = Math.abs(want) > 1e-12 ? v / want : NaN;
  // Off by a small constant factor, as from the constant in du (but not, say, 91 times).
  const small = Number.isFinite(c) && Math.abs(c) <= 12 && Math.abs(c) >= 1 / 12;
  if (small && Math.abs(c - Math.round(c * 12) / 12) < 1e-9 && !close(c, 1)) {
    return result('wrong', msg('bad', constMsg(p, c)));
  }
  if (limits === 'x') {
    return result('wrong', msg('bad', `Not quite. Evaluate $${p.F.tex}$ at $x = ${D.b.tex},$ then subtract its value at $x = ${D.a.tex}.$`));
  }
  if (limits === 'u') {
    return result('wrong', msg('bad', `Not quite. Evaluate $${p.G.tex}$ at $u = ${D.ub.tex},$ then subtract its value at $u = ${D.ua.tex}.$`));
  }
  return result(
    'wrong',
    msg('bad', `Not quite. Substitute $u = ${p.u.tex},$ and either change the limits to $u = ${D.ua.tex}$ and $u = ${D.ub.tex},$ or find the antiderivative in $x$ and use the $x$-limits.`)
  );
}
