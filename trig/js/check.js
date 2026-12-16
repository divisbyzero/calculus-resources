// Reading and checking typed answers. An answer is a number, typed exactly
// (sqrt(3)/2, 5pi/6, 2sqrt(3)) or as a degree measure (150, 150°), or the word
// "undefined". Answers are compared by value, so any equivalent form is accepted.
// A check returns { status, messages: [{ kind, html }] }, where status is
// 'correct', 'wrong', 'error' (unreadable, or right but in the wrong form) or 'empty'.
import { parseExpr, evalCode, close } from './mathenv.js';

export const msg = (kind, html) => ({ kind, html });
export const result = (status, ...messages) => ({ status, messages });
export const correct = () => result('correct');
export const wrong = (html) => result('wrong', msg('bad', html));

const UNDEFINED = /^(undefined|undef|und|dne|doesnotexist|notdefined|none)$/;

// { empty } | { error } | { undef } | { v, deg, pi, decimal }
export function readNumber(str) {
  let s = (str || '').trim();
  if (!s) return { empty: true };
  if (UNDEFINED.test(s.replace(/[\s.]/g, '').toLowerCase())) return { undef: true };
  let deg = false;
  s = s.replace(/\^\s*\(\s*circ\s*\)|°|\bdegrees?\b|\bdeg\b|\bcirc\b|\bdegree\b/g, () => {
    deg = true;
    return ' ';
  });
  if (!s.trim()) return { error: 'Enter a number.' };
  const p = parseExpr(s, []);
  if (p.empty) return { empty: true };
  if (p.error) {
    if (/\bx\b|θ|theta/.test(s)) return { error: 'Enter a number, not an expression with a variable in it.' };
    return { error: p.error };
  }
  const v = evalCode(p.code);
  if (!Number.isFinite(v)) return { error: 'I couldn’t work out a number from this. Check it for a division by 0.' };
  let pi = false;
  p.node.traverse((n) => {
    if (n.isSymbolNode && n.name === 'pi') pi = true;
  });
  return { v, deg, pi, decimal: /\d?\.\d/.test(s) };
}

const EXACT = 'That’s a decimal approximation. Give the exact value: for example $\\frac{\\sqrt{3}}{2},$ not $0.866.$';

// A typed number against the right one (target: a number, or null or NaN for undefined).
//   wrongs     [[value, why]]: known mistakes, each with its message
//   undefWhy   what to say when the answer is undefined but the student typed a number
//   defWhy     what to say when the student typed "undefined" but it isn't
//   radians    true: the answer is an angle in radians (no ° sign); 'deg': in degrees (no π)
//   fallback   the last word
export function checkNumber(str, target, { wrongs = [], undefWhy, defWhy, unit = null, fallback = 'Not quite. Try a hint.' } = {}) {
  const r = readNumber(str);
  if (r.empty) return result('empty', msg('info', 'Enter your answer.'));
  if (r.error) return result('error', msg('warn', r.error));
  if (target === null || Number.isNaN(target)) {
    if (r.undef) return correct();
    return wrong(undefWhy || 'It’s undefined here. Type <code>undefined</code>.');
  }
  if (r.undef) return wrong(defWhy || 'It’s defined here: it’s a number.');
  if (unit === 'rad' && r.deg) return result('error', msg('warn', 'Radians don’t take the degree sign. Give the angle as a number of radians, such as $\\frac{\\pi}{4}.$'));
  if (unit === 'deg' && r.pi) {
    return wrong('Your answer still has $\\pi$ in it, so it’s in radians. Degrees don’t use $\\pi{:}$ a degree measure is a plain number, such as $45.$');
  }
  if (close(r.v, target, 1e-9)) return correct();
  if (r.decimal && unit !== 'deg' && Math.abs(r.v - target) < 0.006 * (1 + Math.abs(target))) return result('error', msg('warn', EXACT));
  for (const [w, why] of wrongs) {
    if (w === null || !Number.isFinite(w) || close(w, target, 1e-9)) continue;
    if (close(r.v, w, 1e-9) || (r.decimal && Math.abs(r.v - w) < 0.006 * (1 + Math.abs(w)))) return wrong(why);
  }
  if (target !== 0 && close(r.v, -target, 1e-9)) return wrong('Check the sign.');
  return wrong(fallback);
}
