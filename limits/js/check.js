// Reading and checking answers.
//
// A limit's value is a number, ∞, −∞, or "does not exist"; a function's value is a
// number or "undefined". Numbers are typed exactly (1/4, sqrt(3)/2, pi/2, e^2) and
// compared by value, so any equivalent form is accepted. Some steps ask for an
// expression in x (a simplified function, a derivative), compared at sample points,
// and some for a list of numbers (asymptotes, discontinuities).
//
// A check returns { status, messages: [{ kind, html }], fields? }, where status is
// 'correct', 'wrong', 'error' (unreadable, or right but in the wrong form) or 'empty'.
import { parseExpr, evalCode, close } from './mathenv.js';
import { qtex } from './q.js';

export const msg = (kind, html) => ({ kind, html });
export const result = (status, ...messages) => ({ status, messages });
export const correct = () => result('correct');
export const wrong = (html) => result('wrong', msg('bad', html));
const warn = (html) => result('error', msg('warn', html));

// ---------- values ----------

// { kind: 'num' | 'inf' | 'ninf' | 'dne' | 'undef', v?, tex, plain, words }
//   tex    for "= …" in the math
//   plain  as a student would type it (for "Show answer")
export const INF = { kind: 'inf', v: Infinity, tex: '\\infty', plain: 'infinity' };
export const NINF = { kind: 'ninf', v: -Infinity, tex: '-\\infty', plain: '-infinity' };
export const DNE = { kind: 'dne', tex: '\\text{DNE}', plain: 'DNE' };
export const UNDEF = { kind: 'undef', tex: '\\text{undefined}', plain: 'undefined' };
export const num = (v, tex, plain = tex) => ({ kind: 'num', v, tex, plain });
// an exact fraction {p, q}
export const qv = (q) => num(q.p / q.q, qtex(q), q.q === 1 ? `${q.p}` : `${q.p}/${q.q}`);
export const iv = (n) => num(n, `${n}`);
// ∞ or −∞ with the sign of s
export const infOf = (s) => (s > 0 ? INF : NINF);
export const isInf = (x) => x.kind === 'inf' || x.kind === 'ninf';
// A number, ±Infinity, or null (undefined) as a value.
export function valueOf(x) {
  if (x === null || x === undefined) return UNDEF;
  if (x === Infinity) return INF;
  if (x === -Infinity) return NINF;
  return iv(x);
}
export const sameValue = (a, b) => (a.kind === 'num' && b.kind === 'num' ? close(a.v, b.v, 1e-9) : a.kind === b.kind);

// ---------- reading a typed answer ----------

const INF_WORDS = '(?:∞|inf|infinity|infinite|infty|oo)';
const POS_INF = new RegExp(`^\\+?${INF_WORDS}$`);
const NEG_INF = new RegExp(`^-${INF_WORDS}$`);
const DNE_RE = /^(dne|doesnotexist|doesn'texist|doesntexist|nolimit|noexist)$/;
const UNDEF_RE = /^(undefined|undef|und|notdefined)$/;

// { empty } | { error } | { zz } (0/0) | { divzero } | { kind, v?, decimal? }
export function readValue(str) {
  const s = (str || '').trim();
  if (!s) return { empty: true };
  const t = s.replace(/[\s.]/g, '').replace(/[−–]/g, '-').replace(/’/g, "'").toLowerCase();
  if (DNE_RE.test(t)) return { kind: 'dne' };
  if (UNDEF_RE.test(t)) return { kind: 'undef' };
  if (POS_INF.test(t)) return { kind: 'inf', v: Infinity };
  if (NEG_INF.test(t)) return { kind: 'ninf', v: -Infinity };
  if (/∞|infin|infty/.test(t)) return { error: 'Type ∞ on its own (or <code>infinity</code>), or <code>-infinity</code>.' };
  const p = parseExpr(s, []);
  if (p.empty) return { empty: true };
  if (p.error) {
    if (/\bx\b/.test(s)) return { error: 'Enter a number, not an expression with $x$ in it: the limit is a number (or $\\infty,$ $-\\infty,$ or DNE).' };
    return { error: p.error };
  }
  let raw;
  try {
    raw = p.code.evaluate({});
  } catch (e) {
    raw = NaN;
  }
  if (raw === Infinity || raw === -Infinity) return { divzero: true };
  if (typeof raw !== 'number' || Number.isNaN(raw)) {
    if (/(^|[^\d.])0\s*\)?\s*\/\s*\(?\s*0(?![\d.])/.test(s.replace(/\\frac\{0\}\{0\}/, '0/0'))) return { zz: true };
    return { error: 'I couldn’t work out a number from this. Check it for a division by $0$ or the square root of a negative number.' };
  }
  return { kind: 'num', v: raw, decimal: /\d?\.\d/.test(s) };
}

const EXACT = 'That’s a decimal approximation. Give the exact value: for example $\\frac{1}{3},$ $\\frac{\\sqrt{2}}{2}$ or $e^2,$ not $0.333,$ $0.707$ or $7.389.$';
export const ZERO_ZERO =
  '$\\frac{0}{0}$ isn’t a value: it’s an <i>indeterminate form</i>. It says that plugging in doesn’t settle the limit, so there’s more work to do.';
const DIV_ZERO =
  'You can’t divide by $0.$ When the values grow without bound, the answer is $\\infty$ or $-\\infty$; when they don’t settle down (or go different ways on the two sides), the limit does not exist: type <code>DNE</code>.';
const SAY_MORE =
  'True, but you can say more. The values grow without bound, all in the same direction, so the limit is $\\infty$ or $-\\infty.$ Which is it?';
const NOT_UNDEF = 'For a limit, write <code>DNE</code> (does not exist). “Undefined” is for the value of a function at a point.';

// A typed value against the right one.
//   wrongs     [[value, why]]: known mistakes, each with its message. A value is a number,
//              or a kind: 'inf', 'ninf', 'dne', 'undef'.
//   signWhy    for ∞ when it's −∞ (or the other way)
//   dneWhy     for a number or ±∞ when the limit does not exist
//   undefWhy   for a number when the value is undefined
//   defWhy     for "undefined" when the value is a number
//   fallback   the last word
export function checkValue(str, target, { wrongs = [], signWhy, dneWhy, undefWhy, defWhy, fallback = 'Not quite. Try a hint.' } = {}) {
  const r = readValue(str);
  if (r.empty) return result('empty', msg('info', 'Enter your answer.'));
  if (r.error) return warn(r.error);
  if (r.zz) return wrong(ZERO_ZERO);
  if (r.divzero) return wrong(DIV_ZERO);
  const k = r.kind;
  if (target.kind === 'num' && k === 'num' && close(r.v, target.v, 1e-9)) return correct();
  if (target.kind !== 'num' && k === target.kind) return correct();
  // "DNE" for a value of f that is undefined: fine, that's what it means here
  if (target.kind === 'undef' && k === 'dne') return correct();
  if (target.kind === 'num' && k === 'num' && r.decimal && Math.abs(r.v - target.v) < 0.006 * (1 + Math.abs(target.v))) return warn(EXACT);
  // DNE for an infinite limit isn't wrong, just not all there is to say
  if (isInf(target) && k === 'dne') return warn(SAY_MORE);
  for (const [w, why] of wrongs) {
    if (typeof w === 'number') {
      if (!Number.isFinite(w) || (target.kind === 'num' && close(w, target.v, 1e-9))) continue;
      if (k === 'num' && (close(r.v, w, 1e-9) || (r.decimal && Math.abs(r.v - w) < 0.006 * (1 + Math.abs(w))))) return wrong(why);
    } else if (w === k && w !== target.kind) return wrong(why);
  }
  if (isInf(target)) {
    if (isInf(r)) return wrong(signWhy || 'Check the sign: do the values become large and positive, or large and negative?');
  }
  if (target.kind === 'dne') {
    if (k === 'undef') return warn(NOT_UNDEF);
    return wrong(dneWhy || fallback);
  }
  if (target.kind === 'undef') return wrong(undefWhy || 'There is no point of the graph at this $x{:}$ the value is undefined.');
  if (k === 'undef') return wrong(defWhy || 'A limit can exist even where the function isn’t defined: it’s about the values <i>near</i> the point, not at it.');
  if (target.kind === 'num' && k === 'num' && target.v !== 0 && close(r.v, -target.v, 1e-9)) return wrong('Check the sign.');
  return wrong(fallback);
}

// Several boxes at once: [{ key, label | name, res }] (label: LaTeX naming the box; name: plain words) to one result.
export function combine(parts) {
  const tag = (p) => (p.name ? `${p.name}:` : `\$${p.label}{:}\$`);
  const fields = Object.fromEntries(parts.map((p) => [p.key, p.res.status]));
  const statuses = parts.map((p) => p.res.status);
  if (statuses.every((s) => s === 'correct')) return { ...correct(), fields };
  if (statuses.every((s) => s === 'empty')) return { ...result('empty', msg('info', 'Fill in the boxes.')), fields };
  const messages = [];
  for (const p of parts) {
    if (p.res.status === 'correct') continue;
    if (p.res.status === 'empty') {
      messages.push(msg('info', `${tag(p)} fill this one in too.`));
      continue;
    }
    for (const m of p.res.messages) messages.push(msg(m.kind, `${tag(p)} ${m.html}`));
  }
  const status = statuses.includes('wrong') ? 'wrong' : statuses.includes('error') ? 'error' : 'empty';
  return { status, messages, fields };
}

// ---------- expressions in x ----------

// A typed expression in x against fn (a JS function of x), at the points pts.
//   { empty } | { error } | { ok: true, at(x) } | { ok: false, at(x) }
export function readExpr(str, fn, pts) {
  const p = parseExpr(str, ['x']);
  if (p.empty) return { empty: true };
  if (p.error) return { error: p.error };
  const at = (x) => evalCode(p.code, { x });
  let ok = true;
  let compared = 0;
  for (const x of pts) {
    const want = fn(x);
    if (!Number.isFinite(want)) continue;
    compared++;
    if (!close(at(x), want, 1e-6)) {
      ok = false;
      break;
    }
  }
  return { ok: ok && compared > 0, at };
}
export const sameFn = (f, g, pts) => {
  let compared = 0;
  for (const x of pts) {
    const a = f(x);
    const b = g(x);
    if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
    compared++;
    if (!close(a, b, 1e-6)) return false;
  }
  return compared > 0;
};

// ---------- lists of numbers (asymptotes, discontinuities) ----------

const NONE_RE = /^(none|no|nothing|noasymptotes?|∅|\{\}|empty|dne|na|n\/a)$/;

// { empty } | { error } | { values: [number], decimal }
export function readList(str) {
  const s = (str || '').trim();
  if (!s) return { empty: true };
  if (NONE_RE.test(s.replace(/[\s.]/g, '').toLowerCase())) return { values: [] };
  const parts = s
    .replace(/\band\b/g, ',')
    .replace(/[;]/g, ',')
    .split(',')
    .map((x) => x.trim().replace(/^[xy]\s*=\s*/, ''))
    .filter(Boolean);
  const values = [];
  let decimal = false;
  for (const part of parts) {
    if (/^±|^\+-|^\+\/-/.test(part)) {
      const r = readValue(part.replace(/^(±|\+-|\+\/-)/, ''));
      if (r.kind !== 'num') return { error: `I couldn’t read <code>${part}</code> as a number.` };
      values.push(r.v, -r.v);
      decimal ||= r.decimal;
      continue;
    }
    if (/=/.test(part)) return { error: 'Type just the numbers, separated by commas: for example <code>2, -3</code>.' };
    const r = readValue(part);
    if (r.kind !== 'num') {
      if (r.kind === 'inf' || r.kind === 'ninf') return { error: 'An asymptote is a line at a number, such as $x = 2$ or $y = 0{:}$ type the numbers.' };
      return { error: r.error || `I couldn’t read <code>${part}</code> as a number. Separate the numbers with commas, or type <code>none</code>.` };
    }
    values.push(r.v);
    decimal ||= r.decimal;
  }
  return { values, decimal };
}

// A typed list against the right set of numbers.
//   extraWhy(v)   a message for a number that shouldn't be there (or null for the generic one)
//   missingWhy    what to say when one is missing
export function checkList(str, target, { extraWhy = () => null, missingWhy = 'There’s at least one more.', noneWhy, fallback } = {}) {
  const r = readList(str);
  if (r.empty) return result('empty', msg('info', 'Enter the numbers, separated by commas, or type <code>none</code>.'));
  if (r.error) return warn(r.error);
  const has = (list, v) => list.some((w) => close(w, v, 1e-9));
  const uniq = r.values.filter((v, i) => !r.values.slice(0, i).some((w) => close(w, v, 1e-9)));
  const extra = uniq.filter((v) => !has(target, v));
  const missing = target.filter((v) => !has(uniq, v));
  if (!extra.length && !missing.length) return correct();
  if (r.decimal && extra.length && extra.every((v) => target.some((w) => Math.abs(v - w) < 0.006 * (1 + Math.abs(w))))) return warn(EXACT);
  for (const v of extra) {
    const why = extraWhy(v);
    if (why) return wrong(why);
  }
  if (!uniq.length) return wrong(noneWhy || 'There is at least one.');
  if (!target.length) return wrong(fallback || 'There aren’t any.');
  if (!extra.length) return wrong(missingWhy);
  return wrong(fallback || 'Not quite. Try a hint.');
}
