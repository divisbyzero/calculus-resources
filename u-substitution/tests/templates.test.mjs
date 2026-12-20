// Checks every template in js/templates.js for consistency, over many seeds:
//   f(x) = g(u(x)) u'(x),  du = u'(x),  F' = f,  G' = g,  F = G(u(x)) + const,
//   the u-limits are u(a) and u(b), the exact value is G(ub) - G(ua) = F(b) - F(a),
//   every wrong answer really is wrong (and they differ from each other),
//   every poorer u is not just a rescaling of u, and all the LaTeX renders.
// Run from the repo:  node u-substitution/tests/templates.test.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
globalThis.math = require('../vendor/math.js');
const katex = require('../vendor/katex/katex.min.js');

const { TEMPLATES, RULES } = await import('../js/templates.js');
const { makeRng } = await import('../js/rng.js');
const { compile, close, parseExpr } = await import('../js/mathenv.js');
const { checkDu, checkG, checkGanti, checkF, checkValue, checkULimits, checkXLimits, checkLabeledXLimits } = await import('../js/check.js');

let failures = 0;
const fail = (where, msg) => {
  failures++;
  console.log(`FAIL ${where}: ${msg}`);
};

const texOk = (tex, where) => {
  try {
    katex.renderToString(tex, { throwOnError: true });
  } catch (e) {
    fail(where, `LaTeX error in ${JSON.stringify(tex)}: ${e.message}`);
  }
};
// LaTeX inside $…$ in an HTML string
const htmlTexOk = (html, where) => {
  const parts = html.split('$');
  if (parts.length % 2 === 0) fail(where, `unbalanced $ in ${JSON.stringify(html)}`);
  for (let i = 1; i < parts.length; i += 2) texOk(parts[i], where);
};

const samples = ([lo, hi], n = 9) => Array.from({ length: n }, (_, i) => lo + ((hi - lo) * (i + 0.5)) / n);
const d = (fn, t, h = 1e-5) => (fn(t + h) - fn(t - h)) / (2 * h);

for (const [ti, T] of TEMPLATES.entries()) {
  for (const definite of [false, true]) {
    for (let seed = 1000; seed < 1060; seed++) {
      const where = `${T.id}${definite ? ' (definite)' : ''} seed ${seed}`;
      const p = T.generate(makeRng(seed * 7919 + ti * 104729 + 17), definite);
      const fx = (x) => compile(p.f.s)({ x });
      const ux = (x) => compile(p.u.s)({ x });
      const dux = (x) => compile(p.du.s)({ x });
      const gu = (u) => compile(p.g.s)({ u });
      const Gu = (u) => compile(p.G.s)({ u });
      const Fx = (x) => compile(p.F.s)({ x });
      const xs = samples(p.domain);
      let offset = null;
      for (const x of xs) {
        const u = ux(x);
        if (!close(fx(x), gu(u) * dux(x), 1e-7)) fail(where, `f != g(u) u' at x=${x}: ${fx(x)} vs ${gu(u) * dux(x)}`);
        if (!close(dux(x), d(ux, x), 1e-5)) fail(where, `du is not u' at x=${x}`);
        if (Math.abs(d(Fx, x) - fx(x)) > 1e-5 * (1 + Math.abs(fx(x))) + 1e-9 * Math.abs(Fx(x))) fail(where, `F' != f at x=${x}: ${d(Fx, x)} vs ${fx(x)}`);
        if (!close(d(Gu, u), gu(u), 1e-5)) fail(where, `G' != g at u=${u}`);
        const off = Fx(x) - Gu(u);
        if (offset === null) offset = off;
        else if (!close(off, offset, 1e-7)) fail(where, 'F is not G(u(x)) + const');
      }
      // wrong answers are wrong, and distinct
      const diffConst = (A, B) => {
        const ds = xs.map((x) => A(x) - B(x));
        return ds.every((v) => Number.isFinite(v) && close(v, ds[0], 1e-7));
      };
      // (the app drops a wrong answer equal to an earlier one, so count the distinct ones)
      let distinct = 0;
      p.wrongF.forEach((w, i) => {
        const W = (x) => compile(w.F.s)({ x });
        if (diffConst(W, Fx)) fail(where, `wrong answer ${i} is actually right: ${w.F.tex}`);
        if (!p.wrongF.slice(0, i).some((v) => diffConst(W, (x) => compile(v.F.s)({ x })))) distinct++;
        texOk(w.F.tex, where);
        htmlTexOk(w.why, where);
      });
      if (distinct < 3) fail(where, `only ${distinct} distinct wrong answers`);
      // poorer u's are not affine in u
      for (const b of [...p.badU, ...p.altU]) {
        const B = (x) => compile(b.u.s)({ x });
        const [x1, x2] = [xs[1], xs[6]];
        const A = (B(x2) - B(x1)) / (ux(x2) - ux(x1));
        const affine = xs.every((x) => close(B(x), B(x1) + A * (ux(x) - ux(x1)), 1e-7));
        if (affine) fail(where, `u = ${b.u.tex} is just a rescaling of u`);
        texOk(b.u.tex, where);
        htmlTexOk(b.why, where);
      }
      if (p.badU.length < 1) fail(where, 'no poorer u');
      for (const k of ['f', 'u', 'du', 'g', 'G', 'F']) texOk(p[k].tex, `${where} ${k}`);
      texOk(p.solve, where);
      htmlTexOk(p.look, where);
      if (p.ruleNote) htmlTexOk(p.ruleNote, where);
      for (const r of p.rules) if (!RULES[r]) fail(where, `unknown rule ${r}`);
      // the answers parse the way students would type them (C allowed in antiderivatives)
      for (const [k, vars] of [['F', ['x', 'C']], ['G', ['u', 'C']], ['g', ['u']], ['u', ['x']], ['du', ['x']]]) {
        const r = parseExpr(p[k].s, vars);
        if (r.error) fail(where, `${k} = ${p[k].s} doesn't parse: ${r.error}`);
      }
      // notation: the full answers are right; leaving out dx, du or + C is 'form'
      const status = (res) => res.status;
      const expect = (label, res, want) => {
        if (res.status !== want) fail(where, `${label}: got ${res.status} (${res.messages.map((m) => m.html).join(' ')}), want ${want}`);
        for (const m of res.messages) htmlTexOk(m.html, `${where} ${label}`);
      };
      expect('du with dx', checkDu(p, `(${p.du.s}) dx`), 'correct');
      expect('du without dx', checkDu(p, p.du.s), 'form');
      expect('g with du', checkG(p, `(${p.g.s}) du`), 'correct');
      expect('g without du', checkG(p, p.g.s), 'form');
      expect('g with dx', checkG(p, `(${p.g.s}) dx`), 'error');
      if (definite) {
        expect('G (definite)', checkGanti(p, p.G.s, true), 'correct');
        expect('G (definite) with C', checkGanti(p, `${p.G.s} + C`, true), 'error');
        expect('value', checkValue(p, p.def.value.s), 'correct');
        const L = p.def;
        expect('u-limits', checkULimits(p, L.ua.s, L.ub.s, 'lo', 'hi'), 'correct');
        expect('u-limits missing', checkULimits(p, '', L.ub.s, 'lo', 'hi'), 'error');
        if (!close(compile(L.ua.s)({}), compile(L.ub.s)({}), 1e-9)) expect('u-limits swapped', checkULimits(p, L.ub.s, L.ua.s, 'lo', 'hi'), 'wrong');
        const xLim = checkULimits(p, L.a.s, L.b.s, 'lo', 'hi');
        const same = (e, f) => close(compile(e.s)({}), compile(f.s)({}), 1e-9);
        if (!(same(L.a, L.ua) && same(L.b, L.ub)) && xLim.status !== 'wrong') fail(where, 'the x-limits are accepted as u-limits');
        // keeping the x-limits: F on the bar with the x-limits, no + C, then the value
        expect('x-limits', checkXLimits(p, L.a.s, L.b.s, 'lo', 'hi'), 'correct');
        if (!(same(L.a, L.ua) && same(L.b, L.ub)) && checkXLimits(p, L.ua.s, L.ub.s, 'lo', 'hi').status !== 'wrong') fail(where, 'the u-limits are accepted as x-limits');
        // limits written as x = a, x = b on the integral in u
        expect('labelled x-limits', checkLabeledXLimits(p, `x=${L.a.s}`, `x = ${L.b.s}`, 'lo', 'hi'), 'correct');
        expect('x-limits without labels', checkLabeledXLimits(p, L.a.s, L.b.s, 'lo', 'hi'), 'form');
        expect('x-limits labelled u', checkLabeledXLimits(p, `u=${L.a.s}`, `u=${L.b.s}`, 'lo', 'hi'), 'wrong');
        expect('x-limits back in x, labelled', checkXLimits(p, `x=${L.a.s}`, `x=${L.b.s}`, 'lo', 'hi'), 'correct');
        expect('u-limits labelled u', checkULimits(p, `u=${L.ua.s}`, `u=${L.ub.s}`, 'lo', 'hi'), 'correct');
        expect('u-limits labelled x', checkULimits(p, `x=${L.ua.s}`, `x=${L.ub.s}`, 'lo', 'hi'), 'form');
        expect('F (definite)', checkF(p, p.F.s, true), 'correct');
        expect('F (definite) with C', checkF(p, `${p.F.s} + C`, true), 'error');
        expect('value (x-limits)', checkValue(p, p.def.value.s, 'x'), 'correct');
      } else {
        expect('G with C', checkGanti(p, `${p.G.s} + C`), 'correct');
        expect('G without C', checkGanti(p, p.G.s), 'form');
        expect('G with du', checkGanti(p, `${p.G.s} du + C`), 'error');
        expect('F with C', checkF(p, `C + ${p.F.s}`), 'correct');
        expect('F without C', checkF(p, p.F.s), 'form');
        expect('F with C inside', checkF(p, `(${p.F.s})*(1 + C)`), 'form');
        expect('F with lowercase c', checkF(p, `${p.F.s} + c`), 'error');
        const w = p.wrongF[0];
        if (w && status(checkF(p, w.F.s)) !== 'wrong') fail(where, 'a wrong answer without C is not wrong');
      }
      if (definite) {
        const D = p.def;
        if (!D) {
          fail(where, 'no definite version');
          continue;
        }
        const num = (e) => compile(e.s)({});
        const [a, b, ua, ub, value] = [D.a, D.b, D.ua, D.ub, D.value].map(num);
        if (!close(ua, ux(a), 1e-9)) fail(where, `ua = ${ua} but u(a) = ${ux(a)}`);
        if (!close(ub, ux(b), 1e-9)) fail(where, `ub = ${ub} but u(b) = ${ux(b)}`);
        if (!close(value, Gu(ub) - Gu(ua), 1e-9)) fail(where, `value ${value} != G(ub) - G(ua) = ${Gu(ub) - Gu(ua)}`);
        if (!close(value, Fx(b) - Fx(a), 1e-9)) fail(where, `value ${value} != F(b) - F(a)`);
        // Simpson's rule on f itself
        const N = 2000;
        let sum = fx(a) + fx(b);
        for (let i = 1; i < N; i++) sum += fx(a + ((b - a) * i) / N) * (i % 2 ? 4 : 2);
        const simpson = (sum * (b - a)) / (3 * N);
        if (!close(simpson, value, 1e-6)) fail(where, `value ${value} but Simpson gives ${simpson}`);
        for (const e of [D.a, D.b, D.ua, D.ub, D.value]) texOk(e.tex, where);
      }
    }
  }
}

for (const [k, t] of Object.entries(RULES)) texOk(t, `rule ${k}`);

// Parsing of the notation students type
const cases = [
  ['sin^2(x)', { x: 0.7 }, Math.sin(0.7) ** 2],
  ['sin^2 x', { x: 0.7 }, Math.sin(0.7) ** 2],
  ['ln|cos x|', { x: 0.7 }, Math.log(Math.cos(0.7))],
  ['ln|ln x|', { x: 3 }, Math.log(Math.log(3))],
  ['1/2 e^(x^2)', { x: 0.5 }, Math.exp(0.25) / 2],
  ['(x^2+1)^6/12 + C', { x: 0.5, C: 0 }, 1.25 ** 6 / 12],
  ['2x dx', { x: 3, dx: 1 }, 6],
  ['2xdx', { x: 3, dx: 2 }, 12],
  ['1/u du', { u: 4, du: 1 }, 0.25],
  ['1/3 du/u', { u: 4, du: 1 }, 1 / 12],
  ['sin u du', { u: 0.5, du: 1 }, Math.sin(0.5)],
  ['x^2 + 1 dx', { x: 2, dx: 0 }, 4],
  ['arctan(e^x)', { x: 0.3 }, Math.atan(Math.exp(0.3))],
  ['tan^-1(u)', { u: 0.3 }, Math.atan(0.3)],
  ['(ln x)^3/3', { x: 2 }, Math.log(2) ** 3 / 3],
  ['sqrt(u)', { u: 4 }, 2],
  ['log_2(x)', { x: 8 }, 3],
  ['(log_3 x)^2/x', { x: 9 }, 4 / 9],
  ['log10(u)', { u: 1000 }, 3],
  ['2^(x^2)/ln(2)', { x: 1 }, 2 / Math.log(2)],
  ['2e-1', {}, 2 * Math.E - 1],
];
for (const [str, scope, want] of cases) {
  const r = parseExpr(str, [...Object.keys(scope)]);
  if (r.error) fail(`parse ${str}`, r.error);
  else if (!close(r.code.evaluate(scope), want, 1e-9)) fail(`parse ${str}`, `got ${r.code.evaluate(scope)}, want ${want}`);
}
if (!parseExpr('x^2', ['u']).error) fail('parse', 'x accepted where only u is allowed');

// x right before e is a product: xe^x
{
  const env = await import('../js/mathenv.js');
  for (const [str, want] of [['xe^x', 2 * Math.E ** 2], ['2xe^(-x)', 4 * Math.E ** -2], ['x e^x', 2 * Math.E ** 2], ['x^2e^x - xe', 4 * Math.E ** 2 - 2 * Math.E], ['x*exp(x)', 2 * Math.E ** 2]]) {
    const r = env.parseExpr(str, ['x']);
    if (r.error || Math.abs(r.node.evaluate({ x: 2 }) - want) > 1e-9) fail(`parse ${str}`, r.error || 'the wrong value');
  }
}

console.log(failures ? `${failures} failure(s)` : `All ${TEMPLATES.length} templates OK (${TEMPLATES.length * 120} problems checked).`);
process.exit(failures ? 1 : 0);
