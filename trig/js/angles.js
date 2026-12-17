// The special angles, in degrees and radians, and the exact values of the six
// trigonometric functions at them.
import { S, ZERO, ONE, div, inv, neg, tex as xtex } from './exact.js';

const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));

// The first-quadrant angles of the reference triangles, and the four on the axes.
export const ACUTE = [30, 45, 60];
export const QUADRANTAL = [0, 90, 180, 270, 360];
// The rest of the unit circle's angles (the "all angles" switch).
export const OTHERS = [120, 135, 150, 210, 225, 240, 300, 315, 330];

// d degrees in radians, as a fraction p/q of π.
export function radFrac(d) {
  const g = gcd(d, 180);
  return { p: d / g, q: 180 / g };
}
// d degrees in radians, as LaTeX: \frac{5\pi}{6}, \pi, 2\pi, 0. Negative angles get a minus sign.
export function radTex(d) {
  if (d === 0) return '0';
  const sign = d < 0 ? '-' : '';
  const { p, q } = radFrac(Math.abs(d));
  const top = p === 1 ? '\\pi' : `${p}\\pi`;
  return sign + (q === 1 ? top : `\\frac{${top}}{${q}}`);
}
// As typed: 5pi/6, pi, 2pi
export function radPlain(d) {
  if (d === 0) return '0';
  const sign = d < 0 ? '-' : '';
  const { p, q } = radFrac(Math.abs(d));
  const top = p === 1 ? 'pi' : `${p}pi`;
  return sign + (q === 1 ? top : `${top}/${q}`);
}
export const degTex = (d) => `${d}^\\circ`;
// The angle as the problem shows it: in degrees or in radians.
export const angleTex = (d, inRad) => (inRad ? radTex(d) : degTex(d));

// cos and sin of a special angle (a multiple of 30° or 45°).
const BASE = {
  0: [ONE, ZERO],
  30: [S(1, 3, 2), S(1, 1, 2)],
  45: [S(1, 2, 2), S(1, 2, 2)],
  60: [S(1, 1, 2), S(1, 3, 2)],
  90: [ZERO, ONE],
};
// The reference angle and the signs of cos and sin, for d in [0, 360].
export function reduce(d) {
  const t = ((d % 360) + 360) % 360;
  if (t <= 90) return { ref: t, cs: 1, ss: 1, quadrant: t === 0 || t === 90 ? 0 : 1 };
  if (t <= 180) return { ref: 180 - t, cs: -1, ss: 1, quadrant: t === 180 ? 0 : 2 };
  if (t <= 270) return { ref: t - 180, cs: -1, ss: -1, quadrant: t === 270 ? 0 : 3 };
  return { ref: 360 - t, cs: 1, ss: -1, quadrant: 4 };
}
export function cosSin(d) {
  const { ref, cs, ss } = reduce(d);
  const [c, s] = BASE[ref];
  return [cs < 0 ? neg(c) : c, ss < 0 ? neg(s) : s];
}

export const FNS = ['sin', 'cos', 'tan', 'csc', 'sec', 'cot'];
export const RECIP = { sin: 'csc', cos: 'sec', tan: 'cot', csc: 'sin', sec: 'cos', cot: 'tan' };
// The exact value of fn at d degrees (null when undefined).
export function trig(fn, d) {
  const [c, s] = cosSin(d);
  switch (fn) {
    case 'sin':
      return s;
    case 'cos':
      return c;
    case 'tan':
      return div(s, c);
    case 'cot':
      return div(c, s);
    case 'sec':
      return inv(c);
    case 'csc':
      return inv(s);
  }
  throw new Error(fn);
}
export const valueTex = (fn, d) => xtex(trig(fn, d));
// \sin\left(\frac{\pi}{6}\right), \cos(30^\circ)
export const fnTex = (fn, d, inRad) => `\\${fn}\\mathopen{}\\left(${angleTex(d, inRad)}\\right)\\mathclose{}`;
