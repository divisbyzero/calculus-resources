// Checks one step and writes the feedback. Answers are checked numerically at sample
// points, so any equivalent form is accepted, and antiderivatives are accepted up to a
// constant. Each check returns
//   { status: 'correct' | 'alt' | 'redo' | 'form' | 'wrong' | 'error' | 'empty', messages: [{kind, html}], fields? }
// where 'alt' is a correct answer in another form (a constant moved from dv into u),
// 'redo' is an answer that works but isn't the one the steps use, and 'form' is the right
// mathematics in incomplete notation (a missing dx or + C).
//
// A constant factor can go in u or in dv: u = 2x with dv = ½eˣ dx is as good as u = x with
// dv = eˣ dx. The step that chooses u reports that factor c (u = c · the steps' u), and the
// next step expects du and v to go with it (v = the steps' v / c). Then uv and v du are the
// same either way, so the later steps don't depend on it.
//
// Notation counts: dv and du end with dx, the new integral ∫ v du ends with dx, and the answer
// to an indefinite integral needs + C. v takes no + C: any antiderivative will do, so take
// the simplest one.
import { parseExpr, compile, close } from './mathenv.js';

export const msg = (kind, html) => ({ kind, html });
export const result = (status, ...messages) => ({ status, messages });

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
      const v = r.code.evaluate({ C: 0, dx: 1, ...scope });
      return typeof v === 'number' && Number.isFinite(v) ? v : NaN;
    } catch (e) {
      return NaN;
    }
  };
  return { f, parsed: r };
}

// ---------- notation ----------

// Whether the answer is (something)·dx, with dx multiplying all of it.
function diffForm(r, scopes) {
  if (!r.parsed.vars.has('dx')) return 'missing';
  let seen = 0;
  for (const s of scopes) {
    const [e0, e1, e2] = [0, 1, 2].map((t) => r.f({ ...s, dx: t }));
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
  if (res.status === 'correct' || res.status === 'alt') return { ...res, status: 'form', messages: [msg('warn', form.right)] };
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
function dxForm(kind, example) {
  if (kind === 'missing') {
    return {
      right: `That’s right, but finish the notation: it should end with $dx,$ as in $${example}.$`,
      also: `Also, remember to end with $dx,$ as in $${example}.$`,
    };
  }
  const why = 'The $dx$ should multiply the whole expression, so put parentheses around a sum, as in $(x^2 + 1)\\,dx.$';
  return { right: why, also: why };
}
// Read a box that should end with dx: the result to show, or the reading and its notation.
function readDx(str, xs, emptyText, example) {
  const r = read(str, ['x', 'dx'], emptyText);
  if (r.fail) return r;
  const form = diffForm(r, xs.map((x) => ({ x })));
  if (form === 'split') return { fail: result('error', msg('warn', dxForm('split').right)) };
  return { ...r, form: form === 'ok' ? null : dxForm(form, example) };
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
const at = (e, xs) => xs.map((x) => compile(e.s)({ x }));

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

// Several boxes checked together: each gets its own status, and the messages are labeled.
const RANK = { error: 5, empty: 4, wrong: 3, redo: 2, form: 1, alt: 0, correct: 0 };
export function combine(parts) {
  const fields = {};
  const messages = [];
  let status = 'correct';
  let alt = false;
  for (const { key, label, res } of parts) {
    fields[key] = res.status;
    if (res.status === 'alt') alt = true;
    if (RANK[res.status] > RANK[status]) status = res.status;
    for (const m of res.messages) messages.push({ ...m, html: label ? `<b>${label}:</b> ${m.html}` : m.html });
  }
  // a box left empty while another is wrong: the empty one is just not done yet
  if (status === 'empty' && parts.some((x) => ['wrong', 'error', 'redo', 'form'].includes(x.res.status))) status = 'wrong';
  if (status === 'correct' && alt) status = 'alt';
  return { status, messages, fields };
}

// ---------- choosing u and dv ----------

const roundName = (k) => (k ? 'the new integral' : 'the integrand');

export function checkChoice(p, k, ustr, dvstr) {
  const R = p.rounds[k];
  const xs = samples(p);
  const ru = read(ustr, ['x'], 'Enter your choice of $u.$');
  const rdv = readDx(dvstr, xs, 'Enter $dv,$ ending with $dx.$', `${R.dv.tex}\\,dx`);
  if (ru.fail || rdv.fail) {
    return combine([
      { key: 'u', label: '$u$', res: ru.fail || result('correct') },
      { key: 'dv', label: '$dv$', res: rdv.fail || result('correct') },
    ]);
  }
  const U = xs.map((x) => ru.f({ x }));
  const P = xs.map((x, i) => U[i] * rdv.f({ x }));
  const I = at(R.I, xs);
  const both = (res) => ({ ...res, fields: { u: res.status, dv: res.status } });
  if (!allClose(P, I)) {
    const c = ratio(P, I);
    if (c !== null && Math.abs(c) > 1e-9) {
      return both(withForm(result('wrong', msg('bad', `$u$ times $dv$ is $${numTex(c)}$ times ${roundName(k)}. Together they should make all of it: $${R.I.tex}\\,dx = u\\,dv.$`)), rdv.form));
    }
    return both(withForm(result('wrong', msg('bad', `$u$ and $dv$ should split ${roundName(k)} into two factors: $u$ times $dv$ (without the $dx$) should be $${R.I.tex}.$`)), rdv.form));
  }
  // the split is right: is it the one that helps?
  const c = ratio(U, at(R.u, xs));
  if (c !== null && Math.abs(c) > 1e-9) {
    const res = close(c, 1)
      ? result('correct')
      : result('alt', msg('good', 'Fine: a constant factor can go in $u$ or in $dv.$ The next step goes with your choice.'));
    return { ...both(withForm(res, rdv.form)), c };
  }
  if (U.every((v) => close(v, U[0]))) return both(result('wrong', msg('bad', 'If $u$ is a constant, then $dv$ is the whole integral, and finding $v$ is the problem you started with.')));
  for (const b of R.bad) {
    if (ratio(U, at(b.u, xs)) !== null) return both(result('wrong', msg('bad', b.why)));
  }
  if (R.alt && ratio(U, at(R.alt.u, xs)) !== null) return both(result('redo', msg('warn', R.alt.why)));
  return both(result('wrong', msg('bad', `That splits it correctly, but it won’t lead to a simpler integral. ${R.look}`)));
}

// ---------- du and v ----------

const C_IN_V = 'Leave out the $+\\,C{:}$ any antiderivative of $dv$ will do for $v,$ so take the simplest one, with $C = 0.$';
const hasC = (s) => /(^|[^a-zA-Z])C([^a-zA-Z]|$)/.test(s || '');

export function checkDuV(p, k, c, dustr, vstr) {
  const R = p.rounds[k];
  const xs = samples(p);
  const uTex = Math.abs(c - 1) < 1e-9 ? R.u.tex : `${numTex(c)}\\left(${R.u.tex}\\right)`;
  // du = c·u'(x) dx
  let duRes;
  const rdu = readDx(dustr, xs, 'Enter $du,$ ending with $dx.$', `${R.du.tex}\\,dx`);
  if (rdu.fail) duRes = rdu.fail;
  else {
    const S = xs.map((x) => rdu.f({ x }));
    const want = at(R.du, xs).map((v) => c * v);
    let res;
    if (allClose(S, want)) res = result('correct');
    else if (allClose(S, at(R.u, xs).map((v) => c * v))) res = result('wrong', msg('bad', `That’s $u$ itself. Differentiate it: $du = u'(x)\\,dx.$`));
    else {
      const r = ratio(S, want);
      res = r !== null && Math.abs(r) > 1e-9
        ? result('wrong', msg('bad', `That’s $${numTex(r)}$ times $u'(x)\\,dx.$ Check the derivative of $u = ${uTex}.$`))
        : result('wrong', msg('bad', `Not quite: differentiate $u = ${uTex},$ then multiply by $dx.$`));
    }
    duRes = withForm(res, rdu.form);
  }
  // v = (the steps' v)/c, with no added constant
  let vRes;
  if (hasC(vstr)) vRes = result('error', msg('warn', C_IN_V));
  else {
    const rv = read(vstr, ['x'], 'Enter $v,$ an antiderivative of $dv.$');
    if (rv.fail) vRes = rv.fail;
    else {
      const S = xs.map((x) => rv.f({ x }));
      const want = at(R.v, xs).map((v) => v / c);
      const dS = xs.map((x) => deriv((t) => rv.f({ x: t }), x));
      const dv = at(R.dv, xs).map((v) => v / c);
      const dvTex = `dv = ${Math.abs(c - 1) < 1e-9 ? R.dv.tex : `\\tfrac{1}{${numTex(c)}}\\left(${R.dv.tex}\\right)`}\\,dx`;
      if (allClose(S, want)) vRes = result('correct');
      else if (allClose(dS, dv, 1e-5)) vRes = result('redo', msg('warn', 'That’s an antiderivative of $dv,$ but it has a constant added on. Any antiderivative works, so take the simplest one: leave the constant out.'));
      else if (allClose(S, xs.map((x) => deriv((t) => compile(R.dv.s)({ x: t }) / c, x)), 1e-4)) {
        vRes = result('wrong', msg('bad', `That’s the derivative of what’s in $dv.$ $v$ is an antiderivative: integrate $${dvTex}.$`));
      } else {
        const r = ratio(dS, dv);
        vRes = r !== null && close(r, -1)
          ? result('wrong', msg('bad', `Check the sign: the derivative of your $v$ is the negative of what’s in $${dvTex}.$`))
          : r !== null && Math.abs(r) > 1e-9
            ? result('wrong', msg('bad', `The derivative of your $v$ is $${numTex(r)}$ times what’s in $${dvTex}.$ Check the constant.`))
            : result('wrong', msg('bad', `Not quite. $v$ is an antiderivative of $${dvTex}{:}$ check it by differentiating.`));
      }
    }
  }
  return combine([
    { key: 'du', label: '$du$', res: duRes },
    { key: 'v', label: '$v$', res: vRes },
  ]);
}

// ---------- uv − ∫ v du ----------

export function checkFormula(p, k, uvstr, wstr) {
  const R = p.rounds[k];
  const xs = samples(p);
  let uvRes;
  const ruv = read(uvstr, ['x'], 'Enter $uv,$ the product of $u$ and $v.$');
  if (ruv.fail) uvRes = ruv.fail;
  else {
    const S = xs.map((x) => ruv.f({ x }));
    const want = at(R.uv, xs);
    if (allClose(S, want)) uvRes = result('correct');
    else if (allClose(S, want.map((v) => -v))) uvRes = result('wrong', msg('bad', 'Check the sign: the first term of $uv - \\int v\\,du$ is $uv$ itself.'));
    else if (allClose(S, at(R.I, xs))) uvRes = result('wrong', msg('bad', 'That’s $u$ times what’s in $dv.$ The first term is $u$ times $v.$'));
    else uvRes = result('wrong', msg('bad', `Multiply $u = ${R.u.tex}$ by $v = ${R.v.tex}.$`));
  }
  let wRes;
  const rw = readDx(wstr, xs, 'Enter the new integrand, $v\\,du,$ ending with $dx.$', `${R.w.tex}\\,dx`);
  if (rw.fail) wRes = rw.fail;
  else {
    const S = xs.map((x) => rw.f({ x }));
    const want = at(R.w, xs);
    let res;
    if (allClose(S, want)) res = result('correct');
    else if (allClose(S, want.map((v) => -v))) res = result('wrong', msg('bad', 'The minus sign is already in front of the integral, so write $v\\,du$ here as it is.'));
    else if (allClose(S, at(R.I, xs))) res = result('wrong', msg('bad', `That’s $u\\,dv,$ the integral you started with. The new integral is $\\int v\\,du{:}$ $v$ times $du.$`));
    else if (allClose(S, xs.map((x, i) => compile(R.u.s)({ x }) * compile(R.du.s)({ x })))) res = result('wrong', msg('bad', 'That’s $u\\,du.$ The new integral is $\\int v\\,du{:}$ $v$ times $du.$'));
    else res = result('wrong', msg('bad', `The new integrand is $v\\,du{:}$ $v = ${R.v.tex}$ times $du = ${R.du.tex}\\,dx.$`));
    wRes = withForm(res, rw.form);
  }
  return combine([
    { key: 'uv', label: '$uv$', res: uvRes },
    { key: 'w', label: '$\\int v\\,du$', res: wRes },
  ]);
}

// ---------- the integral that's left (C is optional: it goes on at the end) ----------

export function checkAnti(p, str) {
  const { w, W, note } = p.last;
  const xs = samples(p);
  const r = read(str, ['x', 'C'], 'Enter an antiderivative.');
  if (r.fail) return r.fail;
  if (r.parsed.vars.has('C') && constForm(r, xs.map((x) => ({ x }))) !== 'ok') return result('error', msg('warn', C_FORM.inside.right));
  const S = xs.map((x) => r.f({ x }));
  if (constDiff(S, at(W, xs))) return result('correct');
  const dS = xs.map((x) => deriv((t) => r.f({ x: t }), x));
  const wv = at(w, xs);
  const c = ratio(dS, wv);
  const tip = note ? ` ${note}` : '';
  if (c !== null && close(c, -1)) return result('wrong', msg('bad', `Check the sign: the derivative of your answer is $-${w.tex.startsWith('-') ? `\\left(${w.tex}\\right)` : w.tex}.$${tip}`));
  if (c !== null && Math.abs(c) > 1e-9) return result('wrong', msg('bad', `The derivative of your answer is $${numTex(c)}$ times $${w.tex}.$ Check the constant.${tip}`));
  if (allClose(S, xs.map((x) => deriv((t) => compile(w.s)({ x: t }), x)), 1e-4)) return result('wrong', msg('bad', 'That’s the derivative of the integrand. You want an antiderivative.'));
  return result('wrong', msg('bad', `Not quite.${tip} You can check an antiderivative by differentiating it: you should get $${w.tex}$ back.`));
}

// ---------- the answer ----------

export function checkFinal(p, str) {
  const xs = samples(p);
  const r = read(str, ['x', 'C'], 'Enter the antiderivative, with $+\\,C.$');
  if (r.fail) return r.fail;
  const form = constForm(r, xs.map((x) => ({ x })));
  const S = xs.map((x) => r.f({ x }));
  let res;
  if (constDiff(S, at(p.F, xs))) res = result('correct');
  else {
    const hit = p.wrongF.find((wr) => constDiff(S, at(wr.F, xs)));
    if (hit) res = result('wrong', msg('bad', hit.why));
    else {
      const dS = xs.map((x) => deriv((t) => r.f({ x: t }), x));
      const c = ratio(dS, at(p.f, xs));
      if (c !== null && close(c, -1)) res = result('wrong', msg('bad', 'The derivative of your answer is the negative of the integrand: check the signs.'));
      else if (c !== null && Math.abs(c) > 1e-9) res = result('wrong', msg('bad', `The derivative of your answer is $${numTex(c)}$ times the integrand. Check the constants.`));
      else res = result('wrong', msg('bad', 'Not quite. You can check an antiderivative by differentiating it: you should get the integrand back.'));
    }
  }
  return withForm(res, form === 'ok' ? null : C_FORM[form]);
}

// ---------- numbers (definite integrals) ----------

// wrongs: [[value, why]], known mistakes.
export function checkNumber(str, want, wantTex, wrongs = []) {
  const r = read(str, [], 'Enter a number: an exact expression such as 1/4 or pi/4 - ln(2)/2, or a decimal.');
  if (r.fail) return r.fail;
  const v = r.f({});
  if (close(v, want, 1e-9)) return result('correct');
  if (Math.abs(v - want) < 5e-4 * (1 + Math.abs(want)) && /^\s*-?\d*\.\d+\s*$/.test(str)) {
    return result('alt', msg('good', `That rounds correctly. The exact value is $${wantTex}.$`));
  }
  for (const [w, why] of wrongs) if (Number.isFinite(w) && !close(w, want) && close(v, w, 1e-9)) return result('wrong', msg('bad', why));
  if (Math.abs(want) > 1e-12 && close(v, -want, 1e-9)) return result('wrong', msg('bad', 'Check the sign, and the order: the value at the upper limit minus the value at the lower limit.'));
  return result('wrong', msg('bad', 'Not quite. Evaluate at the upper limit, then subtract the value at the lower limit.'));
}
