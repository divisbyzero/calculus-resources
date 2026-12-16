// Reading and checking typed answers: numbers (typed exactly: 7/4, -3, 2/3), expressions in
// x and y (compared by value at sample points), and lists of points such as (1, 2), (-1, 2)
// (compared as sets). A check returns { status, messages: [{ kind, html }] }, where status is
// 'correct', 'wrong', 'error' (unreadable, or right but in the wrong form) or 'empty'.
import { parseExpr, evalCode, close } from './mathenv.js';

export const msg = (kind, html) => ({ kind, html });
export const result = (status, ...messages) => ({ status, messages });
export const correct = () => result('correct');
export const wrong = (html) => result('wrong', msg('bad', html));

// ---------- numbers ----------

// { empty } | { error } | { v, decimal }
export function readNumber(str) {
  const s = (str || '').trim();
  if (!s) return { empty: true };
  const p = parseExpr(s, []);
  if (p.empty) return { empty: true };
  if (p.error) {
    if (/\b[xy]\b/.test(s)) return { error: 'Enter a number, not an expression with a variable in it.' };
    return { error: p.error };
  }
  const v = evalCode(p.code);
  if (!Number.isFinite(v)) return { error: 'I couldn’t work out a number from this. Check it for a division by 0.' };
  return { v, decimal: /\d?\.\d/.test(s) };
}

const EXACT = 'That’s a decimal approximation. Give the exact value: for example $\\frac{7}{3},$ not $2.33.$';

// A typed number against the right one. wrongs: [[value, why]], known mistakes with their messages.
export function checkNumber(str, target, { wrongs = [], fallback = 'Not quite. Try a hint.', empty = 'Enter your answer.' } = {}) {
  const r = readNumber(str);
  if (r.empty) return result('empty', msg('info', empty));
  if (r.error) return result('error', msg('warn', r.error));
  if (close(r.v, target, 1e-9)) return correct();
  if (r.decimal && Math.abs(r.v - target) < 0.006 * (1 + Math.abs(target))) return result('error', msg('warn', EXACT));
  for (const [w, why] of wrongs) {
    if (w === null || !Number.isFinite(w) || close(w, target, 1e-9)) continue;
    if (close(r.v, w, 1e-9)) return wrong(why);
  }
  if (target !== 0 && close(r.v, -target, 1e-9)) return wrong('Check the sign.');
  return wrong(fallback);
}

// ---------- expressions in x and y ----------

// sample points, away from anything special
const SAMPLES = [[0.7, -1.3], [1.9, 0.4], [-2.2, 1.7], [0.3, 2.6], [-1.1, -0.8], [2.7, -2.1], [-0.4, 0.9]];

// truth: (x, y) => number. vars: the variables allowed (['x', 'y'], or one of them for a
// function on a piece of boundary). wrongs: [[(x, y) => number, why]].
export function checkExpr(str, truth, { vars = ['x', 'y'], wrongs = [], fallback = 'Not quite. Try a hint.', empty = 'Enter your answer.' } = {}) {
  const p = parseExpr(str, vars);
  if (p.empty) return result('empty', msg('info', empty));
  if (p.error) return result('error', msg('warn', p.error));
  const at = (x, y) => evalCode(p.code, { x, y });
  const same = (f) => SAMPLES.every(([x, y]) => close(at(x, y), f(x, y), 1e-7));
  if (same(truth)) return correct();
  for (const [f, why] of wrongs) {
    if (SAMPLES.every(([x, y]) => close(f(x, y), truth(x, y), 1e-7))) continue; // a "mistake" that is right here
    if (same(f)) return wrong(why);
  }
  return wrong(fallback);
}

// ---------- lists of points ----------

const NONE = /^(none|no|nothing|empty|dne|no points?|there are none|∅|\\emptyset|\{\s*\})$/i;
const SEP = /^[\s,;]*(and[\s,;]*)?$/i;

// { empty } | { error } | { points: [[x, y]] }
export function readPoints(str) {
  let s = (str || '').trim().replace(/\[/g, '(').replace(/\]/g, ')');
  if (!s) return { empty: true };
  if (NONE.test(s.replace(/\.$/, '').trim())) return { points: [] };
  const groups = [];
  let depth = 0;
  let start = -1;
  let outside = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '(') {
      if (depth === 0) start = i;
      depth++;
    } else if (ch === ')') {
      depth--;
      if (depth < 0) return { error: 'There’s a “)” without its “(”.' };
      if (depth === 0) groups.push(s.slice(start + 1, i));
    } else if (depth === 0) outside += ch;
  }
  if (depth !== 0) return { error: 'There’s a “(” without its “)”.' };
  if (!groups.length || !SEP.test(outside.replace(/\band\b/gi, ','))) {
    return { error: 'Write each point in parentheses, such as $(1, -2),$ and separate the points with commas. If there are none, type <code>none</code>.' };
  }
  const points = [];
  for (const g of groups) {
    const parts = splitTop(g);
    if (parts.length !== 2) return { error: `A point has two coordinates, as in $(1, -2){:}$ check “(${escape(g)})”.` };
    const xy = [];
    for (const part of parts) {
      const r = readNumber(part);
      if (r.empty) return { error: `A coordinate is missing in “(${escape(g)})”.` };
      if (r.error) return { error: `In “(${escape(g)})”: ${r.error}` };
      xy.push(r);
    }
    points.push({ x: xy[0].v, y: xy[1].v, decimal: xy[0].decimal || xy[1].decimal, parts });
  }
  return { points };
}
// ---------- lists of numbers ----------

// A list of numbers such as 1/2, -3 (or x = 1/2, x = -3), or none: { empty } | { error } | { nums: [{ v, decimal, t }] }
export function readNumbers(str) {
  const s = (str || '').trim();
  if (!s) return { empty: true };
  if (NONE.test(s.replace(/\.$/, '').trim())) return { nums: [] };
  const parts = splitTop(s.replace(/\band\b/gi, ',').replace(/;/g, ',')).filter((t) => t !== '');
  const nums = [];
  for (const part of parts) {
    const t = part.replace(/^[xy]\s*=\s*/, '');
    const r = readNumber(t);
    if (r.empty) return { error: 'A number is missing: separate the numbers with commas.' };
    if (r.error) return { error: parts.length > 1 ? `In “${escape(part)}”: ${r.error}` : r.error };
    nums.push({ ...r, t });
  }
  return { nums };
}

// The typed numbers as TeX, for the preview: null if they can't be read.
export function numbersTex(str) {
  const r = readNumbers(str);
  if (r.empty) return '\\square';
  if (r.error) return null;
  if (!r.nums.length) return '\\text{none}';
  return r.nums.map((n) => parseExpr(n.t, []).tex).join(',\\ ');
}

// The typed list against the right set of numbers (target: [number]), with messages as for points:
// why(v) about a number that shouldn't be there, missing(n), noneWhy.
export function checkNumbers(str, target, { why = () => null, missing, noneWhy, empty = 'Enter the numbers, or type <code>none</code>.' } = {}) {
  const r = readNumbers(str);
  if (r.empty) return result('empty', msg('info', empty));
  if (r.error) return result('error', msg('warn', r.error));
  const got = r.nums;
  if (!got.length) {
    if (!target.length) return correct();
    return wrong(noneWhy || `There ${target.length === 1 ? 'is one' : `are ${target.length}`}.`);
  }
  for (let i = 0; i < got.length; i++) for (let j = 0; j < i; j++) if (close(got[i].v, got[j].v, 1e-9)) return result('error', msg('warn', `You listed $${numTex(got[i].v)}$ more than once.`));
  const extra = got.filter((n) => !target.some((t) => close(n.v, t, 1e-9)));
  if (extra.length) {
    const n = extra[0];
    if (n.decimal && target.some((t) => Math.abs(t - n.v) < 0.006 * (1 + Math.abs(t)))) return result('error', msg('warn', EXACT));
    if (!target.length) return wrong(why(n.v) || 'There aren’t any: type <code>none</code>.');
    return wrong(why(n.v) || `$${numTex(n.v)}$ isn’t one of them.`);
  }
  const k = target.length - got.length;
  if (k > 0) return wrong(missing ? missing(k) : `${k === 1 ? 'There’s one more.' : `There are ${k} more.`}`);
  return correct();
}

// The typed points as TeX, for the preview: null if they can't be read.
export function pointsTex(str) {
  const r = readPoints(str);
  if (r.empty) return '\\square';
  if (r.error) return null;
  if (!r.points.length) return '\\text{none}';
  return r.points.map((p) => `(${p.parts.map((t) => parseExpr(t, []).tex).join(', ')})`).join(',\\ ');
}
const escape = (s) => s.replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' })[c]);
function splitTop(s) {
  const out = [];
  let depth = 0;
  let cur = '';
  for (const ch of s) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out.map((t) => t.trim());
}

const near = (a, b) => close(a.x, b.x, 1e-9) && close(a.y, b.y, 1e-9);

// A number as a short fraction, for messages about a typed point.
export function numTex(v) {
  for (let q = 1; q <= 60; q++) {
    const p = Math.round(v * q);
    if (Math.abs(p / q - v) < 1e-9) return q === 1 ? `${p}` : `${p < 0 ? '-' : ''}\\frac{${Math.abs(p)}}{${q}}`;
  }
  return `${+v.toFixed(3)}`;
}
export const ptTex = (p) => `(${numTex(p.x)}, ${numTex(p.y)})`;

// The typed list against the right set of points (target: [{ x, y }]).
//   why(p)       a message about a point that shouldn't be there (or null for the default)
//   missing(n)   what to say when the list is right but n points are missing
//   noneWhy      what to say when the student typed none but there are some
//   optional     points that may be listed or left out (on a piece of the boundary: its ends, the corners)
export function checkPoints(str, target, { why = () => null, missing, noneWhy, optional = [], empty = 'Enter the points, or type <code>none</code>.' } = {}) {
  const r = readPoints(str);
  if (r.empty) return result('empty', msg('info', empty));
  if (r.error) return result('error', msg('warn', r.error));
  const pts = r.points;
  if (!pts.length) {
    if (!target.length) return correct();
    return wrong(noneWhy || `There ${target.length === 1 ? 'is one' : `are ${target.length}`}.`);
  }
  for (let i = 0; i < pts.length; i++) for (let j = 0; j < i; j++) if (near(pts[i], pts[j])) return result('error', msg('warn', `You listed $${ptTex(pts[i])}$ more than once.`));
  const extra = pts.filter((p) => !target.some((t) => near(p, t)) && !optional.some((t) => near(p, t)));
  if (extra.length) {
    const p = extra[0];
    const close2 = target.find((t) => Math.abs(t.x - p.x) < 0.006 * (1 + Math.abs(t.x)) && Math.abs(t.y - p.y) < 0.006 * (1 + Math.abs(t.y)));
    if (p.decimal && close2) return result('error', msg('warn', EXACT));
    if (!target.length) return wrong(why(p) || 'There aren’t any here: type <code>none</code>.');
    return wrong(why(p) || `$${ptTex(p)}$ isn’t one of them.`);
  }
  const n = target.filter((t) => !pts.some((p) => near(p, t))).length;
  if (n > 0) return wrong(missing ? missing(n) : `${n === 1 ? 'There’s one more.' : `There are ${n} more.`}`);
  return correct();
}
