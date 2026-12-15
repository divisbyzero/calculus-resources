// Exact fractions and small helpers for writing expressions twice:
// as math.js code (s, for checking) and as LaTeX (tex, for display).

const gcd = (a, b) => {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a || 1;
};

// A reduced fraction p/q with q > 0.
export function Q(p, q = 1) {
  if (q < 0) {
    p = -p;
    q = -q;
  }
  const g = gcd(p, q);
  return { p: p / g, q: q / g };
}
export const qmul = (a, b) => Q(a.p * b.p, a.q * b.q);
export const qadd = (a, b) => Q(a.p * b.q + b.p * a.q, a.q * b.q);
export const qsub = (a, b) => qadd(a, Q(-b.p, b.q));

// An expression: math.js code and LaTeX.
export const E = (s, tex = s) => ({ s: String(s), tex: String(tex) });

// The number p/q itself.
export const qtex = (a) => (a.q === 1 ? `${a.p}` : `${a.p < 0 ? '-' : ''}\\frac{${Math.abs(a.p)}}{${a.q}}`);
export const qs = (a) => (a.q === 1 ? `${a.p}` : `(${a.p}/${a.q})`);
export const num = (a) => E(qs(a), qtex(a));

// The coefficient written in front of something: '' for 1, '-' for -1, '3', '\frac{1}{2}', …
export function coefTex(c) {
  if (c.q === 1) return c.p === 1 ? '' : c.p === -1 ? '-' : `${c.p}`;
  return `${c.p < 0 ? '-' : ''}\\frac{${Math.abs(c.p)}}{${c.q}}`;
}

// c · body
export function scale(c, body) {
  if (c.p === 0) return E('0');
  const s = c.p === 1 && c.q === 1 ? body.s : `${qs(c)}*(${body.s})`;
  return E(s, coefTex(c) + body.tex);
}

// c / den, written as one fraction: \frac{1}{2u^3}, -\frac{3}{(x^2 + 1)^2}
export function over(c, den) {
  const pre = c.p < 0 ? '-' : '';
  const top = Math.abs(c.p);
  const sum = isSum(den.tex);
  const bottom = c.q === 1 ? den.tex : sum ? `${c.q}(${den.tex})` : `${c.q}${den.tex}`;
  return E(`(${c.p})/(${c.q}*(${den.s}))`, `${pre}\\frac{${top}}{${bottom}}`);
}

// Whether LaTeX has a + or - outside all braces and parentheses (so 2·it needs parentheses).
function isSum(tex) {
  let depth = 0;
  for (let i = 0; i < tex.length; i++) {
    const ch = tex[i];
    if (ch === '{' || ch === '(') depth++;
    else if (ch === '}' || ch === ')') depth--;
    else if ((ch === '+' || ch === '-') && depth === 0 && i > 0) return true;
  }
  return false;
}

// " + 3" or " - 3"
export const sg = (a) => (a < 0 ? `- ${-a}` : `+ ${a}`);

// k times x^m, as written in an integrand: "x", "3x^2", "x^{3}"
export function kxm(k, m) {
  const xm = m === 0 ? '' : m === 1 ? 'x' : `x^{${m}}`;
  const kt = k === 1 && m > 0 ? '' : k === -1 && m > 0 ? '-' : `${k}`;
  return E(m === 0 ? `${k}` : `${k}*x^${m}`, kt + xm);
}

// A multiple of pi: \frac{\pi}{12}, \frac{3\pi}{8}, 2\pi
export function piTex(c) {
  const top = `${Math.abs(c.p) === 1 ? '' : Math.abs(c.p)}\\pi`;
  const t = c.q === 1 ? top : `\\frac{${top}}{${c.q}}`;
  return E(`${qs(c)}*pi`, (c.p < 0 ? '-' : '') + t);
}
