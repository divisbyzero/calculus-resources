// Exact fractions, so equations are written with exact coefficients
// (x^2/4, not 0.25x^2) and traces are found without rounding.
export const gcd = (a, b) => {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a || 1;
};
export const lcm = (a, b) => (a / gcd(a, b)) * b;

export class Frac {
  constructor(n, d = 1) {
    if (d < 0) {
      n = -n;
      d = -d;
    }
    const g = gcd(n, d);
    this.n = n / g;
    this.d = d / g;
  }
  static of(x) {
    return x instanceof Frac ? x : new Frac(x, 1);
  }
  add(o) {
    o = Frac.of(o);
    return new Frac(this.n * o.d + o.n * this.d, this.d * o.d);
  }
  sub(o) {
    return this.add(Frac.of(o).neg());
  }
  mul(o) {
    o = Frac.of(o);
    return new Frac(this.n * o.n, this.d * o.d);
  }
  div(o) {
    o = Frac.of(o);
    return new Frac(this.n * o.d, this.d * o.n);
  }
  neg() {
    return new Frac(-this.n, this.d);
  }
  abs() {
    return new Frac(Math.abs(this.n), this.d);
  }
  get sign() {
    return Math.sign(this.n);
  }
  isZero() {
    return this.n === 0;
  }
  eq(o) {
    o = Frac.of(o);
    return this.n === o.n && this.d === o.d;
  }
  valueOf() {
    return this.n / this.d;
  }
}

export const F = (n, d = 1) => new Frac(n, d);

// LaTeX for a fraction: 3, -2, \frac{1}{4}, -\frac{9}{2}
export function fracTex(f) {
  f = Frac.of(f);
  if (f.d === 1) return String(f.n);
  return `${f.n < 0 ? '-' : ''}\\frac{${Math.abs(f.n)}}{${f.d}}`;
}

// LaTeX for sqrt(f), simplified when f is a ratio of perfect squares
export function sqrtTex(f) {
  const rn = Math.round(Math.sqrt(f.n));
  const rd = Math.round(Math.sqrt(f.d));
  if (rn * rn === f.n && rd * rd === f.d) return fracTex(new Frac(rn, rd));
  if (f.d === 1) return `\\sqrt{${f.n}}`;
  if (rd * rd === f.d) return `\\frac{\\sqrt{${f.n}}}{${rd}}`;
  return `\\sqrt{${fracTex(f)}}`;
}
