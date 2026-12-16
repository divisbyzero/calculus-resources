// Exact numbers of the form a·√r / b (a, b integers, b > 0, r square-free), the
// values of the trigonometric functions at the special angles and the side
// lengths of the reference triangles. null stands for "undefined" (as in tan 90°).

const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));

export function S(a, r = 1, b = 1) {
  if (b < 0) [a, b] = [-a, -b];
  for (let k = 2; k * k <= r; k++) {
    while (r % (k * k) === 0) {
      r /= k * k;
      a *= k;
    }
  }
  if (a === 0) return { a: 0, r: 1, b: 1 };
  const g = gcd(a, b);
  return { a: a / g, r, b: b / g };
}

export const ZERO = S(0);
export const ONE = S(1);
export const val = (x) => (x === null ? NaN : (x.a * Math.sqrt(x.r)) / x.b);
export const mul = (x, y) => (x === null || y === null ? null : S(x.a * y.a, x.r * y.r, x.b * y.b));
// 1/(a√r/b) = b√r/(a·r)
export const inv = (x) => (x === null || x.a === 0 ? null : S(x.b, x.r, x.a * x.r));
export const div = (x, y) => mul(x, inv(y));
export const neg = (x) => (x === null ? null : S(-x.a, x.r, x.b));
export const same = (x, y) => (x === null || y === null ? x === y : x.a === y.a && x.r === y.r && x.b === y.b);
export const isInt = (x) => x !== null && x.r === 1 && x.b === 1;

// LaTeX: \frac{\sqrt{3}}{2}, -\frac{1}{2}, 2\sqrt{3}, \text{undefined}
export function tex(x) {
  if (x === null) return '\\text{undefined}';
  const sign = x.a < 0 ? '-' : '';
  const a = Math.abs(x.a);
  const root = x.r === 1 ? '' : `\\sqrt{${x.r}}`;
  const top = x.r === 1 ? `${a}` : a === 1 ? root : `${a}${root}`;
  return x.b === 1 ? sign + top : `${sign}\\frac{${top}}{${x.b}}`;
}

// As a student would type it: sqrt(3)/2, -1/2, 2sqrt(3), undefined
export function plain(x) {
  if (x === null) return 'undefined';
  const sign = x.a < 0 ? '-' : '';
  const a = Math.abs(x.a);
  const root = x.r === 1 ? '' : `sqrt(${x.r})`;
  const top = x.r === 1 ? `${a}` : a === 1 ? root : `${a}${root}`;
  return x.b === 1 ? sign + top : `${sign}${x.r === 1 || a === 1 ? top : `(${top})`}/${x.b}`;
}
