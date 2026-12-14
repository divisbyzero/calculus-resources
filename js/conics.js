// Traces: slice a quadric by a plane x = k, y = k or z = k, classify the
// resulting conic, explain it, and trace it out for drawing.
import { F, Frac, fracTex, sqrtTex } from './frac.js';
import { eqCoefs, sideTex } from './surfaces.js';

// The two variables left in each plane, as (horizontal, vertical) axes.
export const PLANE_AXES = { x: ['y', 'z'], y: ['x', 'z'], z: ['x', 'y'] };

export const TRACE_KEYS = ['ellipse', 'hyperbola', 'parabola', 'lines', 'point', 'none'];
export const TRACE_LABELS = {
  ellipse: 'Ellipse',
  hyperbola: 'Hyperbola',
  parabola: 'Parabola',
  lines: 'A pair of lines',
  point: 'A point',
  none: 'Nothing (no trace)',
  // never the trace of one of our six surfaces, but classified for safety
  parallel: 'A pair of parallel lines',
  line: 'A line',
  plane: 'The whole plane',
};
export const TRACE_PHRASE = {
  ellipse: 'an ellipse',
  hyperbola: 'a hyperbola',
  parabola: 'a parabola',
  lines: 'a pair of lines',
  point: 'a single point',
  none: 'nothing (the plane misses the surface)',
  parallel: 'a pair of parallel lines',
  line: 'a line',
  plane: 'the whole plane',
};

// Coefficients (Frac or number) { x2, x1, ... , c } sliced by axis = k.
// The result is a conic h2 h^2 + v2 v^2 + h1 h + v1 v + c = 0.
export function slice(co, axis, k) {
  const [h, v] = PLANE_AXES[axis];
  const exact = co.c instanceof Frac;
  const c = exact
    ? co.c.add(co[axis + '2'].mul(Frac.of(k).mul(k))).add(co[axis + '1'].mul(k))
    : co.c + co[axis + '2'] * k * k + co[axis + '1'] * k;
  return { axis, k, h, v, h2: co[h + '2'], v2: co[v + '2'], h1: co[h + '1'], v1: co[v + '1'], c };
}

const EPS = 1e-9;
const zero = (t) => Math.abs(+t) < EPS;

export function classify(con) {
  const h2 = +con.h2, v2 = +con.v2, h1 = +con.h1, v1 = +con.v1, c = +con.c;
  if (!zero(h2) && !zero(v2)) {
    const r = -(c - (h1 * h1) / (4 * h2) - (v1 * v1) / (4 * v2));
    if (zero(r)) return h2 * v2 > 0 ? 'point' : 'lines';
    if (h2 * v2 < 0) return 'hyperbola';
    return Math.sign(h2) === Math.sign(r) ? 'ellipse' : 'none';
  }
  if (zero(h2) && zero(v2)) {
    if (zero(h1) && zero(v1)) return zero(c) ? 'plane' : 'none';
    return 'line';
  }
  const [q, other, lo] = zero(v2) ? [h2, v1, h1] : [v2, h1, v1];
  if (!zero(other)) return 'parabola';
  const disc = lo * lo - 4 * q * c;
  if (zero(disc)) return 'line';
  return disc > 0 ? 'parallel' : 'none';
}

export const isCircle = (con) => classify(con) === 'ellipse' && zero(+con.h2 - +con.v2);

// Where the single point of a 'point' trace is, in (h, v).
export const pointOf = (con) => [-(+con.h1) / (2 * +con.h2), -(+con.v1) / (2 * +con.v2)];

// Contour of the conic over [-L, L]^2 by marching squares: a list of
// segments [h0, v0, h1, v1].
export function contour(con, L, N = 181) {
  const h2 = +con.h2, v2 = +con.v2, h1 = +con.h1, v1 = +con.v1, c = +con.c;
  const g = (h, v) => h2 * h * h + v2 * v * v + h1 * h + v1 * v + c;
  const step = (2 * L) / N;
  const off = step * 0.0137; // keeps grid points off the lines of symmetry
  const at = (i) => -L + off + i * step;
  const M = N + 1;
  const val = new Float64Array(M * M);
  for (let i = 0; i < M; i++) for (let j = 0; j < M; j++) val[i * M + j] = g(at(i), at(j));
  const segs = [];
  const cross = (ha, va, fa, hb, vb, fb) => {
    const t = fa / (fa - fb);
    return [ha + t * (hb - ha), va + t * (vb - va)];
  };
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const h0 = at(i), h1_ = at(i + 1), v0 = at(j), v1_ = at(j + 1);
      const f0 = val[i * M + j], f1 = val[(i + 1) * M + j], f2 = val[(i + 1) * M + j + 1], f3 = val[i * M + j + 1];
      const s0 = f0 >= 0, s1 = f1 >= 0, s2 = f2 >= 0, s3 = f3 >= 0;
      if (s0 === s1 && s1 === s2 && s2 === s3) continue;
      const e = [];
      if (s0 !== s1) e[0] = cross(h0, v0, f0, h1_, v0, f1);
      if (s1 !== s2) e[1] = cross(h1_, v0, f1, h1_, v1_, f2);
      if (s2 !== s3) e[2] = cross(h1_, v1_, f2, h0, v1_, f3);
      if (s3 !== s0) e[3] = cross(h0, v1_, f3, h0, v0, f0);
      const have = [0, 1, 2, 3].filter((k) => e[k]);
      if (have.length === 2) {
        segs.push([...e[have[0]], ...e[have[1]]]);
      } else if (have.length === 4) {
        const center = g((h0 + h1_) / 2, (v0 + v1_) / 2) >= 0;
        if (center === s0) {
          segs.push([...e[0], ...e[1]], [...e[2], ...e[3]]);
        } else {
          segs.push([...e[0], ...e[3]], [...e[1], ...e[2]]);
        }
      }
    }
  }
  return segs;
}

// ---------- explaining a trace ----------

const sqT = (v, c) => ({ v, p: 2, c });
const linT = (v, c) => ({ v, p: 1, c });
const cstT = (c) => ({ v: null, p: 0, c });

// The equation after substituting axis = k, constants evaluated in place.
export function substitutedTex(eq, axis, k) {
  const sub = (ts) =>
    ts.map((t) => (t.v === axis ? cstT(t.c.mul(t.p === 2 ? F(k * k) : F(k))) : t)).filter((t) => !t.c.isZero());
  return `${sideTex(sub(eq.lhs))} = ${sideTex(sub(eq.rhs))}`;
}

// The trace equation, tidied: "x^2/4 + y^2 = 3", "z = y^2 + 4", ...
function tidyTex(con) {
  const { h, v } = con;
  let { h2, v2, c } = con;
  const h1 = con.h1, v1 = con.v1;
  if (!h2.isZero() && !v2.isZero() && h1.isZero() && v1.isZero()) {
    let r = c.neg();
    const flip = (h2.sign < 0 && v2.sign < 0) || (h2.sign !== v2.sign && r.sign < 0);
    if (flip) [h2, v2, r] = [h2.neg(), v2.neg(), r.neg()];
    let terms = [sqT(h, h2), sqT(v, v2)];
    if (h2.sign < 0 && v2.sign > 0) terms = terms.reverse();
    return { tex: `${sideTex(terms)} = ${fracTex(r)}`, A: terms[0].c, B: terms[1].c, P: terms[0].v, Q: terms[1].v, r };
  }
  if (!h2.isZero() !== !v2.isZero()) {
    const [q, q2, l, l1] = h2.isZero() ? [v, v2, h, h1] : [h, h2, v, v1];
    if (!l1.isZero()) {
      // l1 l + q2 q^2 + c = 0  =>  l = -(q2/l1) q^2 - c/l1
      const rhs = [sqT(q, q2.div(l1).neg()), cstT(c.div(l1).neg())].filter((t) => !t.c.isZero());
      return { tex: `${l} = ${sideTex(rhs)}` };
    }
  }
  const terms = [sqT(h, h2), sqT(v, v2), linT(h, h1), linT(v, v1)].filter((t) => !t.c.isZero());
  return { tex: `${sideTex(terms)} = ${fracTex(c.neg())}` };
}

const pt3 = (axis, k, h, v, hv) => {
  const p = { [axis]: k, [h]: hv[0], [v]: hv[1] };
  return `(${['x', 'y', 'z'].map((a) => fracTex(F(Math.round(p[a] * 1000), 1000))).join(', ')})`;
};

// Everything needed to explain the trace of `eq` in the plane axis = k.
export function traceInfo(eq, axis, k) {
  const con = slice(eqCoefs(eq), axis, k);
  const cls = classify(con);
  const subst = substitutedTex(eq, axis, k);
  const tidy = tidyTex(con);
  const { h, v } = con;
  let why = '';
  switch (cls) {
    case 'ellipse':
      why = `Both squared terms are positive and so is the right side, so the trace is an ellipse${isCircle(con) ? ' (in fact, a circle)' : ''}.`;
      break;
    case 'none':
      why = `The left side can never be negative, but the right side is negative. No point satisfies this equation, so there is no trace: the plane misses the surface.`;
      break;
    case 'point':
      why = `The left side is 0 only when $${h} = 0$ and $${v} = 0$, so the trace is a single point, $${pt3(axis, k, h, v, pointOf(con))}$.`;
      break;
    case 'lines': {
      const m = tidy.A.div(tidy.B.neg());
      why = `The squared terms have opposite signs and the right side is 0. Solving gives $${tidy.Q} = \\pm ${m.eq(1) ? '' : sqrtTex(m)}${tidy.P}$: a pair of lines crossing at $${pt3(axis, k, h, v, [0, 0])}$.`;
      break;
    }
    case 'hyperbola':
      why = 'The squared terms have opposite signs and the right side is not 0, so the trace is a hyperbola.';
      break;
    case 'parabola':
      why = 'One variable is squared and the other appears only to the first power, so the trace is a parabola.';
      break;
    default:
      why = `The trace is ${TRACE_PHRASE[cls]}.`;
  }
  return { con, cls, subst, tidy: tidy.tex, why, same: subst.replace(/\s/g, '') === tidy.tex.replace(/\s/g, '') };
}

// Which kinds of traces appear in the planes axis = k as k varies
// ("ellipse (or a point or nothing)"), from the surface's coefficients.
export function traceFamily(co, axis) {
  const seen = new Set();
  for (let i = -32; i <= 32; i++) seen.add(classify(slice(co, axis, i / 4)));
  const main = ['ellipse', 'hyperbola', 'parabola'].find((k) => seen.has(k));
  const extra = ['lines', 'point', 'none'].filter((k) => seen.has(k) && k !== main);
  const words = { lines: 'a pair of lines', point: 'a point', none: 'nothing' };
  const name = { ellipse: 'ellipses', hyperbola: 'hyperbolas', parabola: 'parabolas' }[main];
  return { main, extra, text: extra.length ? `${name} (or ${extra.map((k) => words[k]).join(' or ')})` : name };
}

