// The six quadric surfaces: random parameters, equations (in several
// written forms), and parametrizations for drawing.
//
// A surface is described by a "spec":
//   { type, w, u, v, a, b, c, s }
// w is the special variable (the axis the surface opens along, or the
// variable to the first power for a paraboloid); u and v are the other two.
// a, b, c are the "denominators" in standard form:
//   ellipsoid   u^2/a^2 + v^2/b^2 + w^2/c^2 = 1
//   hyp1        u^2/a^2 + v^2/b^2 - w^2/c^2 = 1
//   hyp2        w^2/c^2 - u^2/a^2 - v^2/b^2 = 1
//   cone        u^2/a^2 + v^2/b^2 = w^2/c^2
//   ellpar      w = s (u^2/a^2 + v^2/b^2)       (s = ±1: opens toward ±w)
//   hyppar      w = s (u^2/a^2 - v^2/b^2)
import { F, Frac, lcm } from './frac.js';

export const BOX = 4; // the axes run a little past [-BOX, BOX]
export const REACH = 1.25 * BOX; // surfaces may be this wide; slicing planes are this big

export const TYPES = ['ellipsoid', 'cone', 'hyp1', 'hyp2', 'ellpar', 'hyppar'];
export const AXES = ['x', 'y', 'z'];
export const OTHERS = { x: ['y', 'z'], y: ['x', 'z'], z: ['x', 'y'] };

export const INFO = {
  ellipsoid: {
    name: 'Ellipsoid',
    article: 'an',
    looks: 'is a closed, bounded surface, shaped like an egg or a football (or a sphere).',
    algebra:
      'all three variables are squared and, with the constant on the right, all three squared terms are positive and so is the constant',
    traces: 'that are ellipses (or a point or nothing) in all three directions',
  },
  cone: {
    name: 'Cone',
    article: 'a',
    looks: 'has two halves that meet at a single sharp point, the vertex, and its sides are made of straight lines.',
    algebra:
      'all three variables are squared and there is no constant term: one squared term is on one side by itself and the other two are on the other side',
    traces: 'that are ellipses (or a point) in one direction and hyperbolas (or a pair of lines) in the other two',
  },
  hyp1: {
    name: 'Hyperboloid of one sheet',
    article: 'a',
    looks: 'is a single connected tube with a “waist”: it narrows to an ellipse and then widens again.',
    algebra:
      'all three variables are squared and, with the squared terms on the left and a positive constant on the right, exactly one squared term is negative',
    traces: 'that are ellipses in one direction and hyperbolas (or a pair of lines) in the other two',
  },
  hyp2: {
    name: 'Hyperboloid of two sheets',
    article: 'a',
    looks: 'comes in two separate pieces (sheets), like two bowls facing away from each other with a gap between them.',
    algebra:
      'all three variables are squared and, with the squared terms on the left and a positive constant on the right, exactly two squared terms are negative',
    traces: 'that are ellipses (or a point or nothing) in one direction and hyperbolas in the other two',
  },
  ellpar: {
    name: 'Elliptic paraboloid',
    article: 'an',
    looks: 'is a single bowl that opens in one direction and has no top.',
    algebra:
      'one variable appears only to the first power and the other two are squared; solved for the first-power variable, the two squared terms have the same sign',
    traces: 'that are ellipses (or a point or nothing) in one direction and parabolas in the other two',
  },
  hyppar: {
    name: 'Hyperbolic paraboloid',
    article: 'a',
    looks: 'is saddle-shaped: it curves up in one direction and down in the other.',
    algebra:
      'one variable appears only to the first power and the other two are squared; solved for the first-power variable, the two squared terms have opposite signs',
    traces: 'that are hyperbolas (or a pair of lines) in one direction and parabolas in the other two',
  },
};

export const nameOf = (type) => INFO[type].name;
export const lowerName = (type) => INFO[type].name.toLowerCase();
export const withArticle = (type) => `${INFO[type].article} ${lowerName(type)}`;

// ---------- random parameters ----------

export function randomSpec(r, type = r.pick(TYPES), w = r.pick(AXES)) {
  const [u, v] = OTHERS[w];
  const pick = (arr) => r.pick(arr);
  let a, b, c;
  let s = 1;
  switch (type) {
    case 'ellipsoid':
      [a, b, c] = [pick([1, 2, 3]), pick([1, 2, 3]), pick([1, 2, 3])];
      break;
    case 'hyp1':
      [a, b, c] = [pick([1, 2]), pick([1, 2]), pick([1, 2, 3])];
      break;
    case 'hyp2':
      [a, b, c] = [pick([1, 2]), pick([1, 2]), pick([1, 2])];
      break;
    case 'cone':
      [a, b, c] = [pick([1, 2, 3]), pick([1, 2, 3]), pick([1, 2, 3])];
      break;
    case 'ellpar':
    case 'hyppar':
      [a, b, c] = [pick([1, 2, 3]), pick([1, 2, 3]), 1];
      s = r.sign();
      break;
  }
  return { type, w, u, v, a, b, c, s };
}

// ---------- equations ----------
// A term is { c: Frac, v: 'x' | 'y' | 'z' | null, p: 0 | 1 | 2 }.

const sq = (v, c) => ({ v, p: 2, c });
const lin = (v, c) => ({ v, p: 1, c });
const cst = (c) => ({ v: null, p: 0, c: Frac.of(c) });
const negT = (t) => ({ ...t, c: t.c.neg() });
const byVar = (s, t) => (s.v ?? '~').localeCompare(t.v ?? '~');
const posFirst = (s, t) => t.c.sign - s.c.sign || byVar(s, t);

function standardParts(spec) {
  const { type, u, v, w, a, b, c, s } = spec;
  const U = sq(u, F(1, a * a));
  const V = sq(v, F(1, b * b));
  const W = sq(w, F(1, c * c));
  switch (type) {
    case 'ellipsoid':
      return { lhs: [U, V, W], rhs: [cst(1)] };
    case 'hyp1':
      return { lhs: [U, V, negT(W)], rhs: [cst(1)] };
    case 'hyp2':
      return { lhs: [negT(U), negT(V), W], rhs: [cst(1)] };
    case 'cone':
      return { lhs: [U, V], rhs: [W] };
    case 'ellpar':
      return { lhs: [lin(w, F(1))], rhs: s > 0 ? [U, V] : [negT(U), negT(V)] };
    case 'hyppar':
      return { lhs: [lin(w, F(1))], rhs: s > 0 ? [U, negT(V)] : [negT(U), V] };
  }
}

// The standard form from the notes: positive terms first, then alphabetical.
export function standardEquation(spec) {
  const { lhs, rhs } = standardParts(spec);
  return { lhs: [...lhs].sort(posFirst), rhs: [...rhs].sort(posFirst) };
}

// A randomly written equation for the surface: fractions or integers,
// terms in some order, sometimes with a term moved to the other side.
export function randomEquation(spec, r) {
  let { lhs, rhs } = standardParts(spec);
  const order = (ts) => {
    const k = r.next();
    if (k < 0.5) return [...ts].sort(byVar);
    if (k < 0.8) return [...ts].sort(posFirst);
    const out = [...ts];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(r.next() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  const { type } = spec;
  if (type === 'cone') {
    if (r.next() < 0.3) {
      // everything on one side: x^2 + y^2 - z^2 = 0
      lhs = [...lhs, negT(rhs[0])];
      rhs = [];
    }
  } else if (type === 'ellpar' || type === 'hyppar') {
    if (r.next() < 0.2) {
      // x^2 + y^2 - z = 0
      lhs = [...rhs, negT(lhs[0])];
      rhs = [];
    }
  } else if (r.next() < 0.2) {
    // move one squared term across: x^2 + y^2 = 1 + z^2
    const i = Math.floor(r.next() * lhs.length);
    rhs = [...rhs, negT(lhs[i])];
    lhs = lhs.filter((_, j) => j !== i);
  }
  lhs = order(lhs);
  if (rhs.length > 1) rhs = order(rhs);
  if (r.next() < 0.25) [lhs, rhs] = [rhs, lhs];
  if (!lhs.length) [lhs, rhs] = [rhs, lhs];
  if (r.next() < 0.45) {
    // clear the fractions: 9x^2 + 4y^2 + 36z^2 = 36
    const m = [...lhs, ...rhs].reduce((acc, t) => lcm(acc, t.c.d), 1);
    const scale = (t) => ({ ...t, c: t.c.mul(m) });
    lhs = lhs.map(scale);
    rhs = rhs.map(scale);
  }
  return { lhs, rhs };
}

export function termTex(t, first) {
  const neg = t.c.sign < 0;
  const a = t.c.abs();
  const vp = t.v ? (t.p === 2 ? `${t.v}^2` : t.v) : null;
  let body;
  if (!vp) body = a.d === 1 ? String(a.n) : `\\frac{${a.n}}{${a.d}}`;
  else if (a.d === 1) body = (a.n === 1 ? '' : a.n) + vp;
  else body = `\\frac{${a.n === 1 ? '' : a.n}${vp}}{${a.d}}`;
  if (first) return (neg ? '-' : '') + body;
  return (neg ? ' - ' : ' + ') + body;
}
export const sideTex = (ts) => (ts.length ? ts.map((t, i) => termTex(t, i === 0)).join('') : '0');
export const eqTex = (eq) => `${sideTex(eq.lhs)} = ${sideTex(eq.rhs)}`;

// Coefficients of lhs - rhs: { x2, y2, z2, x1, y1, z1, c }
export function eqCoefs(eq) {
  const m = { x2: F(0), y2: F(0), z2: F(0), x1: F(0), y1: F(0), z1: F(0), c: F(0) };
  const key = (t) => (t.v ? t.v + t.p : 'c');
  for (const t of eq.lhs) m[key(t)] = m[key(t)].add(t.c);
  for (const t of eq.rhs) m[key(t)] = m[key(t)].sub(t.c);
  return m;
}
export const numCoefs = (m) => Object.fromEntries(Object.entries(m).map(([k, f]) => [k, +f]));
export const specCoefs = (spec) => numCoefs(eqCoefs(standardEquation(spec)));

// ---------- words ----------

// e.g. "a cone that opens along the x-axis"
export function describe(spec) {
  const { type, w, s } = spec;
  switch (type) {
    case 'ellipsoid':
      return spec.a === spec.b && spec.b === spec.c ? 'an ellipsoid (in fact, a sphere)' : 'an ellipsoid';
    case 'cone':
    case 'hyp1':
    case 'hyp2':
      return `${withArticle(type)} that opens along the $${w}$-axis`;
    case 'ellpar':
      return `an elliptic paraboloid that opens in the ${s > 0 ? 'positive' : 'negative'} $${w}$ direction`;
    case 'hyppar':
      return `a hyperbolic paraboloid (a saddle) whose parabolic traces open along the $${w}$-axis`;
  }
}

// Why the equation gives this surface.
export function explainName(spec) {
  const { type, w, s } = spec;
  switch (type) {
    case 'ellipsoid':
      return (
        'All three variables are squared, and in standard form all three squared terms are positive and equal 1: an <b>ellipsoid</b>.' +
        (spec.a === spec.b && spec.b === spec.c ? ' All three denominators are equal, so it is in fact a sphere.' : '')
      );
    case 'cone':
      return `All three variables are squared and there is no constant term, with $${w}^2$ on one side by itself: a <b>cone</b>. It opens along the $${w}$-axis.`;
    case 'hyp1':
      return `All three variables are squared, and in standard form (equal to 1) exactly one squared term, $${w}^2$, is negative: a <b>hyperboloid of one sheet</b>. It opens along the $${w}$-axis, the axis of the variable with the negative sign.`;
    case 'hyp2':
      return `All three variables are squared, and in standard form (equal to 1) exactly two squared terms are negative: a <b>hyperboloid of two sheets</b>. It opens along the $${w}$-axis, the axis of the variable whose term is positive.`;
    case 'ellpar':
      return `Only $${w}$ appears to the first power, and solved for $${w}$ the two squared terms have the same sign: an <b>elliptic paraboloid</b>. It opens in the ${s > 0 ? 'positive' : 'negative'} $${w}$ direction.`;
    case 'hyppar':
      return `Only $${w}$ appears to the first power, and solved for $${w}$ the two squared terms have opposite signs: a <b>hyperbolic paraboloid</b>.`;
  }
}

// ---------- drawing ----------

const place = (spec, U, V, W) => {
  const p = {};
  p[spec.u] = U;
  p[spec.v] = V;
  p[spec.w] = W;
  return [p.x, p.y, p.z];
};

// How much of each (unbounded) surface we draw: it is trimmed along a
// natural curve (an ellipse or a rectangle in the uv-plane, or a level of w)
// so it fits in the box [-L, L]^3 with rounded rims, as in a textbook.
export function extents(spec, L) {
  const { type, a, b, c } = spec;
  const m = Math.max(a, b) / 1.2; // allow a width of 1.2 L
  switch (type) {
    case 'hyp1':
      return { W: Math.min(L, c * Math.sqrt(Math.max((L / m) ** 2 - 1, 0.5))) };
    case 'hyp2':
      return { R: Math.min(Math.sqrt((L / c) ** 2 - 1), L / m) };
    case 'cone':
      return { T: Math.min(L, (L * c) / m) };
    case 'ellpar':
      return { R2: Math.min(L, (L / m) ** 2) };
    case 'hyppar':
      return { U: Math.min(L, a * Math.sqrt(L)), V: Math.min(L, b * Math.sqrt(L)) };
    default:
      return {};
  }
}

// Is the point (x, y, z) of the surface in the part we draw?
export function inDrawn(spec, L, x, y, z) {
  const p = { x, y, z };
  const U = p[spec.u], V = p[spec.v], W = p[spec.w];
  const e = extents(spec, L);
  const tol = 1e-6;
  const ell = (U / spec.a) ** 2 + (V / spec.b) ** 2;
  switch (spec.type) {
    case 'hyp1':
      return Math.abs(W) <= e.W + tol;
    case 'hyp2':
      return ell <= e.R * e.R + tol;
    case 'cone':
      return Math.abs(W) <= e.T + tol;
    case 'ellpar':
      return ell <= e.R2 + tol;
    case 'hyppar':
      return Math.abs(U) <= e.U + tol && Math.abs(V) <= e.V + tol;
    default:
      return true;
  }
}

// Pieces of the surface, each a map (s, t) -> [x, y, z] on a rectangle.
// ls and lt: how many mesh lines to draw in each direction.
export function patches(spec, L) {
  const { type, a, b, c, s } = spec;
  const P = (U, V, W) => place(spec, U, V, W);
  const TAU = 2 * Math.PI;
  const { cos, sin, sqrt } = Math;
  const e = extents(spec, L);
  const ring = { t0: 0, t1: TAU, nt: 96, lt: 12, closed: true };
  switch (type) {
    case 'ellipsoid':
      return [
        { ...ring, s0: 0, s1: Math.PI, ns: 48, ls: 8,
          fn: (ph, th) => P(a * sin(ph) * cos(th), b * sin(ph) * sin(th), c * cos(ph)) },
      ];
    case 'hyp1': {
      const rad = (W) => sqrt(1 + (W * W) / (c * c));
      return [
        { ...ring, s0: -e.W, s1: e.W, ns: 64, ls: 6,
          fn: (W, th) => P(a * rad(W) * cos(th), b * rad(W) * sin(th), W) },
      ];
    }
    case 'hyp2':
      return [1, -1].map((sg) => ({
        ...ring, s0: 0, s1: e.R, ns: 48, ls: 4,
        fn: (rho, th) => P(a * rho * cos(th), b * rho * sin(th), sg * c * sqrt(1 + rho * rho)),
      }));
    case 'cone':
      return [1, -1].map((sg) => ({
        ...ring, s0: 0, s1: e.T, ns: 48, ls: 4,
        fn: (t, th) => P((a * t * cos(th)) / c, (b * t * sin(th)) / c, sg * t),
      }));
    case 'ellpar':
      return [
        { ...ring, s0: 0, s1: e.R2, ns: 64, ls: 4,
          fn: (r2, th) => P(a * sqrt(r2) * cos(th), b * sqrt(r2) * sin(th), s * r2) },
      ];
    case 'hyppar':
      return [
        { s0: -e.U, s1: e.U, ns: 64, ls: 8, t0: -e.V, t1: e.V, nt: 64, lt: 8,
          fn: (U, V) => P(U, V, s * ((U * U) / (a * a) - (V * V) / (b * b))) },
      ];
  }
}

// Gradient of (lhs - rhs) of the standard equation: the surface normal.
export function gradientFn(spec) {
  const m = specCoefs(spec);
  return (x, y, z) => [2 * m.x2 * x + m.x1, 2 * m.y2 * y + m.y1, 2 * m.z2 * z + m.z1];
}

export const sameShape = (p, q) => p.type === q.type && (p.type === 'ellipsoid' || p.w === q.w);
