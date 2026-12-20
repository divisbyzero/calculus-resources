// Checks every problem family in js/templates.js, for many seeds, indefinite and definite:
//   each round is consistent: u · dv = I, du = u', v' = dv, uv = u · v, w = v · du;
//   the rounds chain (round 2 works on round 1's w), and the last integral is right: W' = w;
//   F' = f, and F is what the rounds give: uv − W, uv₁ − uv₂ + W, or, when the integral comes
//   back, (uv₁ − uv₂)/(1 + k);
//   the poorer choices of u and dv multiply to the integrand (up to a constant in round 2);
//   every wrong answer really is wrong;
//   the definite values agree with F, with each other, and with Simpson's rule;
//   every step's answer is accepted by the checks, and the common mistakes get their own messages;
//   a problem code always gives the same problem; and all the LaTeX renders.
// Run from the repo:  node integration-by-parts/tests/templates.test.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
globalThis.math = require('../vendor/math.js');
const katex = require('../vendor/katex/katex.min.js');

const { TEMPLATES, RULES } = await import('../js/templates.js');
const { makeRng } = await import('../js/rng.js');
const { compile } = await import('../js/mathenv.js');
const C = await import('../js/check.js');

const SEEDS = +process.env.SEEDS || 60;
let failures = 0;
let checked = 0;
const fail = (where, m) => {
  failures++;
  if (failures < 80) console.log(`FAIL ${where}: ${m}`);
};
const texOk = (t, where) => {
  try {
    katex.renderToString(t, { throwOnError: true });
  } catch (e) {
    fail(where, `LaTeX error in ${JSON.stringify(t)}: ${e.message}`);
  }
};
const htmlTexOk = (html, where) => {
  if (typeof html !== 'string') return fail(where, `not a string: ${html}`);
  const parts = html.split('$');
  if (parts.length % 2 === 0) fail(where, `unbalanced $ in ${JSON.stringify(html).slice(0, 160)}`);
  for (let i = 1; i < parts.length; i += 2) texOk(parts[i], where);
};
const ev = (e, x) => compile(e.s)({ x });
const num = (e) => compile(e.s)({});
const close = (a, b, tol = 1e-6) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol * (1 + Math.abs(a) + Math.abs(b));
const d = (e, x) => {
  const h = 1e-5 * (1 + Math.abs(x));
  return (ev(e, x + h) - ev(e, x - h)) / (2 * h);
};
const xsOf = (p) => Array.from({ length: 9 }, (_, i) => p.domain[0] + ((p.domain[1] - p.domain[0]) * (i + 0.37)) / 9);
const same = (xs, f, g, tol = 1e-6) => xs.every((x) => close(f(x), g(x), tol));
const constDiff = (xs, f, g) => {
  const ds = xs.map((x) => f(x) - g(x));
  return ds.every((v) => close(v, ds[0], 1e-6));
};
const ratioConst = (xs, f, g) => {
  const rs = xs.map((x) => f(x) / g(x)).filter(Number.isFinite);
  return rs.length > 3 && rs.every((v) => close(v, rs[0], 1e-6)) ? rs[0] : null;
};
function simpson(e, a, b, n = 2000) {
  const h = (b - a) / n;
  let s = ev(e, a) + ev(e, b);
  for (let i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * ev(e, a + i * h);
  return (s * h) / 3;
}
const plain = (e) => e.s; // the template's own code reads as typed text

RULES.forEach((r, i) => texOk(r, `rule ${i}`));

TEMPLATES.forEach((T, t) => {
  for (const definite of [false, true]) {
    for (let seed = 1; seed <= SEEDS; seed++) {
      const where = `${T.id}${definite ? ' def' : ''} seed ${seed}`;
      const mk = () => T.generate(makeRng(seed * 7919 + t * 104729 + 17), definite);
      const p = mk();
      checked++;
      if (JSON.stringify(mk()) !== JSON.stringify(p)) fail(where, 'not reproducible');
      const xs = xsOf(p);
      for (const e of [p.f, p.F]) texOk(e.tex, where);
      if (!same(xs, (x) => d(p.F, x), (x) => ev(p.f, x), 1e-5)) fail(where, 'F\' is not f');
      if (!same(xs, (x) => ev(p.rounds[0].I, x), (x) => ev(p.f, x))) fail(where, 'round 1 does not start from f');
      p.rounds.forEach((R, k) => {
        const w = `${where} round ${k + 1}`;
        for (const key of ['I', 'u', 'dv', 'du', 'v', 'uv', 'w']) {
          if (!R[key]) fail(w, `no ${key}`);
          else texOk(R[key].tex, `${w} ${key}`);
        }
        htmlTexOk(R.look, `${w} look`);
        if (!same(xs, (x) => ev(R.u, x) * ev(R.dv, x), (x) => ev(R.I, x))) fail(w, 'u dv is not I');
        if (!same(xs, (x) => d(R.u, x), (x) => ev(R.du, x), 1e-5)) fail(w, 'du is not u\'');
        if (!same(xs, (x) => d(R.v, x), (x) => ev(R.dv, x), 1e-5)) fail(w, 'v\' is not dv');
        if (!same(xs, (x) => ev(R.uv, x), (x) => ev(R.u, x) * ev(R.v, x))) fail(w, 'uv is not u v');
        if (!same(xs, (x) => ev(R.w, x), (x) => ev(R.v, x) * ev(R.du, x))) fail(w, 'w is not v du');
        if (k > 0 && !same(xs, (x) => ev(R.I, x), (x) => ev(p.rounds[k - 1].w, x))) fail(w, 'round 2 does not work on round 1’s w');
        for (const b of R.bad) {
          htmlTexOk(b.why, `${w} bad why`);
          const c = ratioConst(xs, (x) => ev(b.u, x) * ev(b.dv, x), (x) => ev(R.I, x));
          if (c === null || (k === 0 && !close(c, 1))) fail(w, `the poor choice u = ${b.u.tex}, dv = ${b.dv.tex} doesn't multiply to I`);
          if (ratioConst(xs, (x) => ev(b.u, x), (x) => ev(R.u, x)) !== null) fail(w, `the poor choice u = ${b.u.tex} is a multiple of the right u`);
        }
      });
      const last = p.rounds[p.rounds.length - 1];
      const uvs = p.rounds.map((R) => R.uv);
      if (p.boom) {
        const k = p.boom.k.p / p.boom.k.q;
        if (!same(xs, (x) => ev(last.w, x), (x) => -k * ev(p.f, x))) fail(where, 'round 2’s w is not −k f');
        if (!constDiff(xs, (x) => ev(p.F, x), (x) => (ev(uvs[0], x) - ev(uvs[1], x)) / (1 + k))) fail(where, 'F is not (uv₁ − uv₂)/(1 + k)');
      } else {
        if (!same(xs, (x) => ev(p.last.w, x), (x) => ev(last.w, x))) fail(where, 'last.w is not the last round’s w');
        if (!same(xs, (x) => d(p.last.W, x), (x) => ev(p.last.w, x), 1e-5)) fail(where, 'W\' is not w');
        const combo = p.rounds.length === 1 ? (x) => ev(uvs[0], x) - ev(p.last.W, x) : (x) => ev(uvs[0], x) - ev(uvs[1], x) + ev(p.last.W, x);
        if (!constDiff(xs, (x) => ev(p.F, x), combo)) fail(where, 'F is not what the rounds give');
        if (p.last.note) htmlTexOk(p.last.note, `${where} note`);
      }
      for (const wr of p.wrongF) {
        htmlTexOk(wr.why, `${where} wrongF why`);
        if (constDiff(xs, (x) => ev(wr.F, x), (x) => ev(p.F, x))) fail(where, `the wrong answer ${wr.F.s} is right`);
      }
      if (definite && p.def) {
        const D = p.def;
        for (const k of ['a', 'b', 'value', 'uv', 'rest']) if (D[k]) texOk(D[k].tex, `${where} def ${k}`);
        const [a, b] = [num(D.a), num(D.b)];
        const v = num(D.value);
        if (!close(v, ev(p.F, b) - ev(p.F, a))) fail(where, `value ${D.value.tex} is not F(b) − F(a) = ${ev(p.F, b) - ev(p.F, a)}`);
        if (!close(v, simpson(p.f, a, b), 1e-6)) fail(where, `value ${D.value.tex} disagrees with Simpson's rule`);
        if (D.uv) {
          if (!close(num(D.uv), ev(uvs[0], b) - ev(uvs[0], a))) fail(where, 'the boundary term is wrong');
          if (!close(num(D.rest), simpson(p.rounds[0].w, a, b), 1e-6)) fail(where, 'the rest is wrong');
          if (!close(v, num(D.uv) - num(D.rest))) fail(where, 'value ≠ boundary − rest');
        }
      }

      // ---------- the checks accept the right answers, and name the usual mistakes ----------
      const ok = (r, what) => {
        if (!r || !['correct', 'alt'].includes(r.status)) fail(where, `${what}: ${JSON.stringify(r).slice(0, 300)}`);
      };
      const not = (r, what, re) => {
        if (!r || ['correct', 'alt'].includes(r.status)) return fail(where, `${what} was accepted`);
        const text = (r.messages || []).map((m) => m.html).join(' ');
        if (re && !re.test(text)) fail(where, `${what} got “${text}”`);
        for (const m of r.messages || []) htmlTexOk(m.html, `${where} ${what} message`);
      };
      p.rounds.forEach((R, k) => {
        const ch = C.checkChoice(p, k, plain(R.u), `(${plain(R.dv)}) dx`);
        ok(ch, `round ${k + 1} choice`);
        if (ch.c !== undefined && !close(ch.c, 1)) fail(where, `the right choice gives c = ${ch.c}`);
        // 2u and dv/2: fine
        ok(C.checkChoice(p, k, `2*(${plain(R.u)})`, `(${plain(R.dv)})/2 dx`), `round ${k + 1} choice with a constant moved`);
        not(C.checkChoice(p, k, plain(R.u), plain(R.dv)), 'dv without dx', /dx/);
        for (const b of R.bad) not(C.checkChoice(p, k, plain(b.u), `(${plain(b.dv)}) dx`), `the poor choice ${b.u.s}`);
        ok(C.checkDuV(p, k, 1, `(${plain(R.du)}) dx`, plain(R.v)), `round ${k + 1} du and v`);
        ok(C.checkDuV(p, k, 2, `2*(${plain(R.du)}) dx`, `(${plain(R.v)})/2`), `round ${k + 1} du and v, with u doubled`);
        not(C.checkDuV(p, k, 1, `(${plain(R.du)}) dx`, `${plain(R.v)} + C`), 'v with + C', /constant|C/);
        not(C.checkDuV(p, k, 1, `(${plain(R.du)}) dx`, `${plain(R.v)} + 7`), 'v plus a constant');
        ok(C.checkFormula(p, k, plain(R.uv), `(${plain(R.w)}) dx`), `round ${k + 1} formula`);
        not(C.checkFormula(p, k, plain(R.uv), `-(${plain(R.w)}) dx`), 'the new integrand with its sign flipped', /minus|sign/i);
        not(C.checkFormula(p, k, plain(R.uv), `(${plain(R.I)}) dx`), 'u dv for v du', /u\\,dv|started/);
      });
      if (!p.boom) {
        ok(C.checkAnti(p, plain(p.last.W)), 'the last integral');
        ok(C.checkAnti(p, `${plain(p.last.W)} + C`), 'the last integral, with + C');
        not(C.checkAnti(p, `2*(${plain(p.last.W)})`), 'twice the last integral', /2/);
      }
      ok(C.checkFinal(p, `${plain(p.F)} + C`), 'the answer');
      not(C.checkFinal(p, plain(p.F)), 'the answer without + C', /C/);
      for (const wr of p.wrongF) not(C.checkFinal(p, `${wr.F.s} + C`), `the wrong answer ${wr.F.s}`, new RegExp(wr.why.slice(0, 12).replace(/[\\$^()[\]{}.*+?|]/g, '\\$&')));
      if (definite && p.def) {
        const D = p.def;
        ok(C.checkNumber(D.value.s, num(D.value), D.value.tex), 'the value');
        ok(C.checkNumber(num(D.value).toFixed(4), num(D.value), D.value.tex), 'the value as a decimal');
        not(C.checkNumber(String(-num(D.value) + 3.1), num(D.value), D.value.tex), 'a wrong value');
        if (D.uv) {
          ok(C.checkNumber(D.uv.s, num(D.uv), D.uv.tex), 'the boundary term');
          ok(C.checkNumber(D.rest.s, num(D.rest), D.rest.tex), 'the rest');
        }
      }
    }
  }
});

// x right before e is a product: xe^x
{
  const env = await import('../js/mathenv.js');
  for (const [str, want] of [['xe^x', 2 * Math.E ** 2], ['2xe^(-x)', 4 * Math.E ** -2], ['x e^x', 2 * Math.E ** 2], ['x^2e^x - xe', 4 * Math.E ** 2 - 2 * Math.E], ['x*exp(x)', 2 * Math.E ** 2]]) {
    const r = env.parseExpr(str, ['x']);
    if (r.error || Math.abs(r.node.evaluate({ x: 2 }) - want) > 1e-9) fail(`parse ${str}`, r.error || 'the wrong value');
  }
}

console.log(failures ? `${failures} failures (${checked} problems)` : `All ${TEMPLATES.length} families OK (${checked} problems checked).`);
process.exit(failures ? 1 : 0);
