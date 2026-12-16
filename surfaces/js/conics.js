// Traces: slice a quadric by a plane x = k, y = k or z = k, classify the
// resulting conic, explain it, and trace it out for drawing.
import { F, Frac, fracTex, sqrtTex } from './frac.js';
import { eqCoefs, sideTex } from './surfaces.js';

// The two variables left in each plane, as (horizontal, vertical) axes.
export const PLANE_AXES = { x: ['y', 'z'], y: ['x', 'z'], z: ['x', 'y'] };

export const TRACE_KEYS = ['ellipse', 'hyperbola', 'parabola', 'lines', 'point', 'none'];
// with cylinders and planes, these can be traces too
export const ALL_TRACE_KEYS = ['ellipse', 'hyperbola', 'parabola', 'lines', 'parallel', 'line', 'point', 'none'];
export const TRACE_LABELS = {
  ellipse: 'Ellipse',
  hyperbola: 'Hyperbola',
  parabola: 'Parabola',
  lines: 'A pair of lines',
  point: 'A point',
  none: 'Nothing (no trace)',
  parallel: 'A pair of parallel lines',
  line: 'A line',
  plane: 'The whole plane',
};
export const TRACE_PHRASE = {
  ellipse: 'an ellipse',
  hyperbola: 'a hyperbola',
  parabola: 'a parabola',
  lines: 'a pair of crossing lines',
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

// The trace as segments [h0, v0, h1, v1] over [-L, L]^2. Lines q = const
// (from a single squared variable) are drawn directly, since a double line
// such as y^2 = 0 has no sign change for contour() to find.
export function traceSegments(con, L, N = 181) {
  const h2 = +con.h2, v2 = +con.v2, h1 = +con.h1, v1 = +con.v1, c = +con.c;
  if (zero(h2) !== zero(v2)) {
    const [q2, other, lo] = zero(v2) ? [h2, v1, h1] : [v2, h1, v1];
    if (zero(other)) {
      const disc = lo * lo - 4 * q2 * c;
      if (disc < -EPS) return [];
      const rt = Math.sqrt(Math.max(disc, 0));
      const roots = zero(disc) ? [-lo / (2 * q2)] : [(-lo + rt) / (2 * q2), (-lo - rt) / (2 * q2)];
      const out = [];
      for (const q of roots) {
        if (Math.abs(q) > L) continue;
        for (let i = 0; i < 60; i++) {
          const t0 = -L + (2 * L * i) / 60, t1 = -L + (2 * L * (i + 1)) / 60;
          out.push(zero(v2) ? [q, t0, q, t1] : [t0, q, t1, q]);
        }
      }
      return out;
    }
  }
  return contour(con, L, N);
}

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

const pt3 = (axis, k, h, v, hv) => {
  const p = { [axis]: k, [h]: hv[0], [v]: hv[1] };
  return `(${['x', 'y', 'z'].map((a) => fracTex(F(Math.round(p[a] * 1000), 1000))).join(', ')})`;
};

// The trace equation tidied up ("x^2/4 + y^2 = 3", "z = y^2 + 4", ...) and
// why it is the kind of curve it is.
function tidyAndWhy(con, cls, subst) {
  const { h, v, axis, k } = con;
  let { h2, v2, c } = con;
  const h1 = con.h1, v1 = con.v1;
  const noLin = h1.isZero() && v1.isZero();
  // two squared variables
  if (!h2.isZero() && !v2.isZero() && noLin) {
    let r = c.neg();
    const flip = (h2.sign < 0 && v2.sign < 0) || (h2.sign !== v2.sign && r.sign < 0);
    if (flip) [h2, v2, r] = [h2.neg(), v2.neg(), r.neg()];
    let terms = [sqT(h, h2), sqT(v, v2)];
    if (h2.sign < 0 && v2.sign > 0) terms = terms.reverse();
    const tex = `${sideTex(terms)} = ${fracTex(r)}`;
    const [P, Q] = [terms[0].v, terms[1].v];
    const why = {
      ellipse: `Both squared terms are positive and so is the right side, so the trace is an ellipse${zero(+h2 - +v2) ? ' (in fact, a circle)' : ''}.`,
      none: 'The left side can never be negative, but the right side is negative. No point satisfies this equation, so there is no trace: the plane misses the surface.',
      point: `The left side is 0 only when $${h} = 0$ and $${v} = 0,$ so the trace is a single point, $${pt3(axis, k, h, v, [0, 0])}.$`,
      hyperbola: 'The squared terms have opposite signs and the right side is not 0, so the trace is a hyperbola.',
    }[cls];
    if (cls === 'lines') {
      const m = terms[0].c.div(terms[1].c.neg());
      return {
        tex,
        why: `The squared terms have opposite signs and the right side is 0. Solving gives $${Q} = \\pm ${m.eq(1) ? '' : sqrtTex(m)}${P}{:}$ a pair of lines crossing at $${pt3(axis, k, h, v, [0, 0])}.$`,
      };
    }
    return { tex, why };
  }
  // one squared variable
  if (h2.isZero() !== v2.isZero()) {
    const [q, q2, l, l1, q1] = h2.isZero() ? [v, v2, h, h1, v1] : [h, h2, v, v1, h1];
    if (!l1.isZero()) {
      // l1 l + q2 q^2 + c = 0  =>  l = -(q2/l1) q^2 - c/l1
      const rhs = [sqT(q, q2.div(l1).neg()), cstT(c.div(l1).neg())].filter((t) => !t.c.isZero());
      return {
        tex: `${l} = ${sideTex(rhs)}`,
        why: 'One variable is squared and the other appears only to the first power, so the trace is a parabola.',
      };
    }
    if (q1.isZero()) {
      let r = c.neg().div(q2); // q^2 = r
      const tex = `${q}^2 = ${fracTex(r)}`;
      const anyL = `every value of $${l}$ works`;
      if (r.sign > 0) {
        return { tex, why: `So $${q} = \\pm ${sqrtTex(r)},$ and ${anyL}: the trace is a pair of parallel lines.` };
      }
      if (r.isZero()) return { tex, why: `So $${q} = 0,$ and ${anyL}: the trace is a single line.` };
      return { tex, why: 'A square can never be negative, so no point satisfies this equation: there is no trace.' };
    }
  }
  // no squared variables
  if (h2.isZero() && v2.isZero()) {
    const terms = [linT(h, h1), linT(v, v1)].filter((t) => !t.c.isZero());
    if (terms.length) {
      const one = terms.length === 1 ? ` (every value of $${terms[0].v === h ? v : h}$ works)` : '';
      return {
        tex: `${sideTex(terms)} = ${fracTex(c.neg())}`,
        why: `No variable is squared, so the equation is linear: the trace is a line${one}.`,
      };
    }
    if (cls === 'plane') {
      return { tex: subst, why: 'This is true for every point, so the trace is the whole plane: the surface is this plane.' };
    }
    return {
      tex: subst,
      why: 'This is never true, so no point is on both: the planes are parallel and there is no trace.',
    };
  }
  const terms = [sqT(h, h2), sqT(v, v2), linT(h, h1), linT(v, v1)].filter((t) => !t.c.isZero());
  return { tex: `${sideTex(terms)} = ${fracTex(c.neg())}`, why: `The trace is ${TRACE_PHRASE[cls]}.` };
}

// Everything needed to explain the trace of `eq` in the plane axis = k.
export function traceInfo(eq, axis, k) {
  const con = slice(eqCoefs(eq), axis, k);
  const cls = classify(con);
  const subst = substitutedTex(eq, axis, k);
  const { tex, why } = tidyAndWhy(con, cls, subst);
  return { con, cls, subst, tidy: tex, why, same: subst.replace(/\s/g, '') === tex.replace(/\s/g, '') };
}

// Which kinds of traces appear in the planes axis = k as k varies
// ("ellipses (or a point or nothing)"), from the surface's coefficients.
export function traceFamily(co, axis) {
  const seen = new Set();
  for (let i = -32; i <= 32; i++) seen.add(classify(slice(co, axis, i / 4)));
  const order = ['ellipse', 'hyperbola', 'parabola', 'parallel', 'line', 'lines', 'point', 'none', 'plane'];
  const main = order.find((k) => seen.has(k));
  const extra = order.filter((k) => seen.has(k) && k !== main);
  const plural = {
    ellipse: 'ellipses', hyperbola: 'hyperbolas', parabola: 'parabolas', parallel: 'pairs of parallel lines',
    line: 'lines', lines: 'pairs of crossing lines', point: 'points', none: 'nothing',
  };
  const single = {
    lines: 'a pair of lines', point: 'a point', none: 'nothing', line: 'a line', parallel: 'a pair of parallel lines',
    plane: 'the whole plane',
  };
  const name = plural[main];
  return { main, extra, text: extra.length ? `${name} (or ${extra.map((k) => single[k]).join(' or ')})` : name };
}
