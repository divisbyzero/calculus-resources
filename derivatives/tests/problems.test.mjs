// Checks every kind of problem in js/problems.js, for many seeds and every
// setting of the two toggles:
//   the derivative is right (against a numerical derivative), and so are the
//   parts (f·g, f/g or f(g(x)) gives the function back, and their derivatives);
//   the toggles are respected (no arcsin or log_2 unless they are on);
//   the right answer, typed as a student would, is accepted, and every wrong
//   answer the feedback knows about is rejected with its own message;
//   "Which rule?" has the right rule; and all the LaTeX renders.
// Run from the repo:  node derivatives/tests/problems.test.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
globalThis.math = require('../vendor/math.js');
const katex = require('../vendor/katex/katex.min.js');

const { generate, KINDS, samples, ruleOf } = await import('../js/problems.js');
const { d, code, tex, subst, add, mul, pow, N, X } = await import('../js/expr.js');
const { compile, close, parseExpr } = await import('../js/mathenv.js');
const { wrongs, split, ruleTex, TABLE, COMBINE_SHORT } = await import('../js/rules.js');
const { checkDerivative, checkFinal, checkOuter, checkOuterAt, checkProductPick, checkProductRule, checkQuotientRule, checkChainPick, checkChainRule, pointsFor } = await import('../js/check.js');
const { buildTex, productOptions, pieces, chainOptions, STEP_COUNT } = await import('../js/build.js');
const { solutionHtml, ownHints, hintFor, ruleWhy, pickWhy, WHICH_HINT } = await import('../js/explain.js');

// Each usual slip in putting the pieces together is rejected with its own message
// (not the catch-all), unless it happens to equal the derivative for this problem.
function slipsCaught(p, check, slips, where) {
  const xs = samples(p.domain);
  const W = val(d(p.h), 'x', xs);
  for (const [name, e] of Object.entries(slips)) {
    const E = val(e, 'x', xs);
    if (!E.every(Number.isFinite) || allClose(E, W)) continue;
    const res = check(p, typed(e));
    expect(`slip ${name}`, res, 'wrong', where);
    if (/Not quite/.test(res.messages[0]?.html || '')) fail(where, `slip ${name} not recognized: ${tex(e)}`);
    for (const m of res.messages) htmlTexOk(m.html, `${where} slip ${name}`);
  }
}

let failures = 0;
let checked = 0;
const fail = (where, m) => {
  failures++;
  if (failures < 60) console.log(`FAIL ${where}: ${m}`);
};

const texOk = (t, where) => {
  try {
    katex.renderToString(t, { throwOnError: true });
  } catch (e) {
    fail(where, `LaTeX error in ${JSON.stringify(t)}: ${e.message}`);
  }
};
// LaTeX inside $…$ and $$…$$ in an HTML string
const htmlTexOk = (html, where) => {
  const parts = html.replace(/\$\$/g, '$').split('$');
  if (parts.length % 2 === 0) fail(where, `unbalanced $ in ${JSON.stringify(html)}`);
  for (let i = 1; i < parts.length; i += 2) texOk(parts[i], where);
};

// An expression typed as a student would (math.js code, but with ln for the natural log).
const typed = (e) => code(e).replace(/(?<![a-z])log\(/g, 'ln(');
const val = (e, v, pts) => pts.map((t) => compile(code(e))({ [v]: t }));
// A numerical derivative (Richardson extrapolation of central differences).
const numDeriv = (e, v, pts) =>
  pts.map((t) => {
    const f = (s) => compile(code(e))({ [v]: s });
    const h = 1e-4 * (1 + Math.abs(t));
    return (8 * (f(t + h) - f(t - h)) - (f(t + 2 * h) - f(t - 2 * h))) / (12 * h);
  });
const allClose = (a, b, tol = 1e-6) => a.every((x, i) => close(x, b[i], tol));
const usesFn = (e, names) => JSON.stringify(e).match(new RegExp(`"f":"(${names.join('|')})"`)) !== null;
const usesBase = (e) => /"k":"\^","b":\{"k":"n","q":\{"p":(2|3|5|10),"q":1\}\},"e":\{"k":"(v|\+|\*|\^|f)"/.test(JSON.stringify(e)) || usesFn(e, ['log']);

// A derivative check, typed as the given string: want is the expected status.
const expect = (label, res, want, where) => {
  if (res.status !== want) fail(where, `${label}: got ${res.status} (${res.messages.map((m) => m.html).join(' ')}), want ${want}`);
  for (const m of res.messages) htmlTexOk(m.html, `${where} ${label}`);
};

const FLAGS = [{ inv: false, bases: false }, { inv: true, bases: false }, { inv: false, bases: true }, { inv: true, bases: true }];
const SEEDS = 120;

for (const flags of FLAGS) {
  for (const kind of KINDS) {
    for (let seed = 1000; seed < 1000 + SEEDS; seed++) {
      const where = `${kind}${flags.inv ? '+inv' : ''}${flags.bases ? '+bases' : ''} seed ${seed}`;
      let p;
      try {
        p = generate(kind, flags, seed);
      } catch (e) {
        fail(where, `generate threw ${e.stack}`);
        continue;
      }
      checked++;
      const again = generate(kind, flags, seed);
      if (code(again.h) !== code(p.h)) fail(where, 'not reproducible');
      const xs = samples(p.domain);
      // the derivative
      if (!allClose(val(p.dh, 'x', xs), numDeriv(p.h, 'x', xs), 1e-5)) fail(where, `dh is wrong for ${tex(p.h)}: ${tex(p.dh)}`);
      if (code(p.dh) !== code(d(p.h))) fail(where, 'dh is not d(h)');
      // the toggles
      if (!flags.inv && usesFn(p.h, ['asin', 'acos', 'atan'])) fail(where, `inverse trig with the toggle off: ${tex(p.h)}`);
      if (!flags.bases && usesBase(p.h)) fail(where, `another base with the toggle off: ${tex(p.h)}`);
      // LaTeX
      for (const e of [p.h, p.dh]) texOk(tex(e), where);
      htmlTexOk(solutionHtml(p), `${where} solution`);
      for (const h of ownHints(p)) htmlTexOk(h, `${where} hint`);
      // the parts
      if (p.kind === 'basic') {
        const sum = p.terms.reduce((acc, t) => acc.map((a, i) => a + val(t, 'x', xs)[i]), xs.map(() => 0));
        if (!allClose(sum, val(p.h, 'x', xs))) fail(where, 'terms do not add up to h');
        for (const t of p.terms) {
          texOk(tex(t), where);
          htmlTexOk(hintFor(t), `${where} term hint`);
          expect(`term ${tex(t)}`, checkDerivative(t, typed(d(t)), xs), 'correct', where);
        }
      }
      if (p.kind === 'product' || p.kind === 'quotient') {
        const [F, G, H] = [p.f, p.g, p.h].map((e) => val(e, 'x', xs));
        const back = F.map((f, i) => (p.kind === 'product' ? f * G[i] : f / G[i]));
        if (!allClose(back, H)) fail(where, `${p.kind} parts do not give back h`);
        for (const e of [p.f, p.g]) {
          texOk(tex(e), where);
          htmlTexOk(hintFor(e), `${where} part hint`);
          expect(`part ${tex(e)}`, checkDerivative(e, typed(d(e)), xs), 'correct', where);
        }
        if (p.kind === 'product') {
          // "Choose f and g": f and g are among the choices, and no other two multiply to give h
          const opts = productOptions(p, seed);
          const again2 = productOptions(p, seed);
          if (opts.map(tex).join('|') !== again2.map(tex).join('|')) fail(where, 'choices not reproducible');
          if (opts.length < 5) fail(where, `only ${opts.length} choices`);
          const has = (e) => opts.some((o) => allClose(val(o, 'x', xs), val(e, 'x', xs)));
          if (!has(p.f) || !has(p.g)) fail(where, 'f or g missing from the choices');
          const V = opts.map((o) => val(o, 'x', xs));
          const H = val(p.h, 'x', xs);
          let pairs = 0;
          for (let a = 0; a < opts.length; a++) {
            texOk(tex(opts[a]), `${where} choice`);
            for (let b = a + 1; b < opts.length; b++) {
              if (allClose(V[a].map((v, i) => v * V[b][i]), H)) pairs++;
              const res = checkProductPick(p, [opts[a], opts[b]]);
              for (const m of res.messages) htmlTexOk(m.html, `${where} pick`);
            }
          }
          if (pairs !== 1) fail(where, `${pairs} pairs of choices multiply to h: ${opts.map(tex).join(', ')}`);
          expect('pick', checkProductPick(p, [p.f, p.g]), 'correct', where);
          expect('pick swapped', checkProductPick(p, [p.g, p.f]), 'correct', where);
          expect('pick one', checkProductPick(p, [p.f]), 'empty', where);
          // (unless f' is g, as in sin x cos x)
          if (!allClose(val(d(p.f), 'x', xs), val(p.g, 'x', xs))) expect("pick f and f'", checkProductPick(p, [p.f, d(p.f)]), 'wrong', where);
          // the last step: y' from the pieces; each usual mistake is caught with its own message
          const [f, g, fp, gp] = [p.f, p.g, d(p.f), d(p.g)];
          expect('product rule', checkProductRule(p, typed(add(mul(fp, g), mul(f, gp)))), 'correct', where);
          expect('product rule, other order', checkProductRule(p, typed(add(mul(g, fp), mul(gp, f)))), 'correct', where);
          expect('product rule, empty', checkProductRule(p, ''), 'empty', where);
          slipsCaught(p, checkProductRule, {
            "f'g'": mul(fp, gp),
            "f'+g'": add(fp, gp),
            "f'g-fg'": add(mul(fp, g), mul(N(-1), f, gp)),
            "f'g": mul(fp, g),
            "fg'": mul(f, gp),
            "fg+f'g'": add(mul(f, g), mul(fp, gp)),
          }, where);
        }
      }
      if (p.kind === 'quotient') {
        const [f, g, fp, gp] = [p.f, p.g, d(p.f), d(p.g)];
        const top = add(mul(fp, g), mul(N(-1), f, gp));
        expect('quotient rule', checkQuotientRule(p, typed(mul(top, pow(g, -2)))), 'correct', where);
        expect('quotient rule, empty', checkQuotientRule(p, ''), 'empty', where);
        slipsCaught(p, checkQuotientRule, {
          swap: mul(N(-1), top, pow(g, -2)),
          plus: mul(add(mul(fp, g), mul(f, gp)), pow(g, -2)),
          unsquared: mul(top, pow(g, -1)),
          ratio: mul(fp, pow(gp, -1)),
          top,
          product: add(mul(fp, g), mul(f, gp)),
        }, where);
      }
      if (STEP_COUNT[p.kind]) texOk(pieces(p), `${where} pieces`);
      // the derivative built up, at every step
      if (STEP_COUNT[p.kind] || p.kind === 'basic') {
        const n = p.kind === 'basic' ? p.terms.length : STEP_COUNT[p.kind];
        for (let cur = 0; cur <= n; cur++) for (const t of buildTex(p, cur).lines) texOk(t, `${where} build ${cur}`);
      }
      if (p.kind === 'chain') {
        const back = val(subst(p.F, 'u', p.g), 'x', xs);
        if (!allClose(back, val(p.h, 'x', xs))) fail(where, 'F(g(x)) is not h');
        texOk(tex(p.F), where);
        texOk(tex(d(p.F, 'u')), where);
        htmlTexOk(hintFor(p.F, 'u'), `${where} outer hint`);
        htmlTexOk(hintFor(p.g), `${where} inner hint`);
        // choosing the inside and outside functions: g and F are there, and the only other
        // pair that composes to h is u = x with f(u) the whole function (which is marked wrong)
        const co = chainOptions(p, seed);
        if (co.inside.map(tex).join('|') !== chainOptions(p, seed).inside.map(tex).join('|')) fail(where, 'chain choices not reproducible');
        if (co.inside.length < 3 || co.outside.length < 3) fail(where, `only ${co.inside.length} + ${co.outside.length} chain choices`);
        const H = val(p.h, 'x', xs);
        const G0 = val(p.g, 'x', xs);
        let right = 0;
        for (const g of co.inside) {
          texOk(tex(g), `${where} inside choice`);
          for (const F of co.outside) {
            const res = checkChainPick(p, g, F);
            for (const m of res.messages) htmlTexOk(m.html, `${where} chain pick`);
            if (res.status === 'correct') right++;
            const G = val(g, 'x', xs);
            const comp = G.map((u) => compile(code(F))({ u }));
            const isX = allClose(G, xs);
            if (allClose(comp, H) && !isX && !(allClose(G, G0) && res.status === 'correct')) fail(where, `another split composes to h: u = ${tex(g)}, f(u) = ${tex(F)}`);
          }
        }
        for (const F of co.outside) texOk(tex(F), `${where} outside choice`);
        if (right !== 1) fail(where, `${right} correct chain pairs`);
        expect('chain pick', checkChainPick(p, p.g, p.F), 'correct', where);
        expect('chain pick u = x', checkChainPick(p, co.inside.find((g) => tex(g) === 'x'), subst(p.h, 'x', { k: 'v', name: 'u' })), 'wrong', where);
        expect('chain pick none', checkChainPick(p, p.g, null), 'empty', where);
        // the last step: y' from the pieces
        const dF = d(p.F, 'u');
        const at = (e) => subst(dF, 'u', e);
        const gp = d(p.g);
        for (const F of co.outside) texOk(tex(subst(F, 'u', X)), `${where} outside choice as f(x)`);
        // step 2: f'(x)
        const fpx = subst(dF, 'u', X);
        expect("f'(x)", checkOuter(p, typed(fpx)), 'correct', where);
        expect("f'(x), empty", checkOuter(p, ''), 'empty', where);
        expect("f'(x) in u", checkOuter(p, typed(dF)), 'error', where);
        for (const [name, e] of Object.entries({ "f'(g(x))": at(p.g), whole: mul(at(p.g), gp) })) {
          const res = checkOuter(p, typed(e));
          expect(`f'(x) slip ${name}`, res, 'wrong', where);
          if (/Not quite/.test(res.messages[0]?.html || '')) fail(where, `f'(x) slip ${name} not recognized: ${tex(e)}`);
          for (const m of res.messages) htmlTexOk(m.html, `${where} f'(x) slip ${name}`);
        }
        // step 3: f'(g(x))
        expect("f'(g(x))", checkOuterAt(p, typed(at(p.g))), 'correct', where);
        expect("f'(g(x)), empty", checkOuterAt(p, ''), 'empty', where);
        expect("f'(g(x)) in u", checkOuterAt(p, typed(dF)), 'error', where);
        {
          const W2 = val(at(p.g), 'x', xs);
          const slips2 = { whole: mul(at(p.g), gp), changed: at(gp), atX: at(X), same: p.h };
          for (const [name, e] of Object.entries(slips2)) {
            const E = val(e, 'x', xs);
            if (!E.every(Number.isFinite) || allClose(E, W2)) continue;
            const res = checkOuterAt(p, typed(e));
            expect(`outside slip ${name}`, res, 'wrong', where);
            if (/Not quite/.test(res.messages[0]?.html || '')) fail(where, `outside slip ${name} not recognized: ${tex(e)}`);
            for (const m of res.messages) htmlTexOk(m.html, `${where} outside slip ${name}`);
          }
        }
        // step 5: f'(g(x)) g'(x)
        expect('chain rule', checkChainRule(p, typed(mul(at(p.g), gp))), 'correct', where);
        expect('chain rule, empty', checkChainRule(p, ''), 'empty', where);
        slipsCaught(p, checkChainRule, {
          outer: at(p.g),
          atX: mul(at(X), gp),
          atDg: mul(at(gp), gp),
          undiff: mul(p.h, gp),
          sum: add(at(p.g), gp),
          timesG: mul(at(p.g), p.g),
        }, where);
        expect('inner', checkDerivative(p.g, typed(d(p.g)), xs), 'correct', where);
        const us = pointsFor(p, 'u');
        if (!us.every(Number.isFinite)) fail(where, 'u-values not finite');
      }
      // the whole derivative, typed back in (and with a sign error)
      expect('final', checkFinal(p, typed(p.dh)), 'correct', where);
      expect('final negated', checkFinal(p, `-(${typed(p.dh)})`), 'wrong', where);
      expect('final is h', checkFinal(p, typed(p.h)), 'wrong', where);
      // every known wrong answer is caught with its own message (when it is really wrong here)
      const W = val(p.dh, 'x', xs);
      for (const w of wrongs(p.h)) {
        const E = val(w.e, 'x', xs);
        htmlTexOk(w.why, `${where} wrong why`);
        texOk(tex(w.e), `${where} wrong tex`);
        if (!E.every(Number.isFinite) || allClose(E, W)) continue;
        const res = checkFinal(p, typed(w.e));
        if (res.status !== 'wrong') fail(where, `wrong answer ${tex(w.e)} got ${res.status}`);
      }
      // "Which rule?"
      if (kind === 'which') {
        if (!['basic', 'product', 'quotient', 'chain'].includes(p.rule)) fail(where, `bad rule ${p.rule}`);
        if (p.kind !== 'trick' && p.rule !== ruleOf(p.h)) fail(where, 'rule is not ruleOf(h)');
        htmlTexOk(ruleWhy(p), `${where} ruleWhy`);
        for (const other of ['basic', 'product', 'quotient', 'chain']) {
          if (other === p.rule) continue;
          const w = pickWhy(p, other);
          if (!['bad', 'warn'].includes(w.kind)) fail(where, `pickWhy kind ${w.kind}`);
          htmlTexOk(w.html, `${where} pickWhy ${other}`);
        }
        if (p.from !== 'trick' && p.from !== 'mixed') {
          const same = generate(p.from, flags, seed);
          if (code(same.h) !== code(p.h)) fail(where, `not the same problem as ${p.from}-${seed}`);
        }
      }
      // the right kind of structure for the steps
      const s = split(p.h);
      if (['product', 'quotient', 'chain'].includes(kind) && s.rule !== kind) fail(where, `split says ${s.rule}`);
      if (kind === 'basic' && s.rule !== 'sum') fail(where, `split says ${s.rule}`);
      if (kind === 'chain' && ['product', 'quotient', 'chain'].includes(split(p.g).rule)) fail(where, `inside function needs a rule: ${tex(p.g)}`);
    }
  }
}

htmlTexOk(WHICH_HINT, 'which hint');
for (const row of TABLE) for (const n of row.names) texOk(ruleTex(n), `rule ${n}`);
for (const t of Object.values(COMBINE_SHORT)) texOk(t, 'combine');

// Parsing of the notation students type
const cases = [
  ['sin^2(x)', { x: 0.7 }, Math.sin(0.7) ** 2],
  ['sin^2 x', { x: 0.7 }, Math.sin(0.7) ** 2],
  ['2x(x+1)', { x: 2 }, 12],
  ['x(x+1)^2', { x: 2 }, 18],
  ['3x^2 sin x + x^3 cos x', { x: 0.5 }, 3 * 0.25 * Math.sin(0.5) + 0.125 * Math.cos(0.5)],
  ['e^(x^2)', { x: 0.5 }, Math.exp(0.25)],
  ['e^x(x+1)', { x: 0.5 }, Math.exp(0.5) * 1.5],
  ['1/(2 sqrt(x))', { x: 4 }, 0.25],
  ['log_2(x)', { x: 8 }, 3],
  ['log_2 x', { x: 8 }, 3],
  ['log_{10}(x^2)', { x: 10 }, 2],
  ['log10(x)', { x: 100 }, 2],
  ['1/(x ln 3)', { x: 2 }, 1 / (2 * Math.log(3))],
  ['2^x ln 2', { x: 3 }, 8 * Math.log(2)],
  ['arctan(2x)', { x: 0.3 }, Math.atan(0.6)],
  ['tan^-1(x)', { x: 0.3 }, Math.atan(0.3)],
  ['sin^(-1)(x)', { x: 0.3 }, Math.asin(0.3)],
  ['1/sqrt(1-x^2)', { x: 0.6 }, 1.25],
  ['sec x tan x', { x: 0.4 }, Math.tan(0.4) / Math.cos(0.4)],
  ['-csc^2 x', { x: 0.4 }, -1 / Math.sin(0.4) ** 2],
  ['5u^4', { u: 2 }, 80],
  ['cos(u)', { u: 0.5 }, Math.cos(0.5)],
];
for (const [str, scope, want] of cases) {
  const r = parseExpr(str, Object.keys(scope));
  if (r.error) fail(`parse ${str}`, r.error);
  else if (!close(r.code.evaluate(scope), want, 1e-9)) fail(`parse ${str}`, `got ${r.code.evaluate(scope)}, want ${want}`);
  else if (r.tex) texOk(r.tex, `parse tex ${str}`);
}
if (!parseExpr('log(x)', ['x']).error) fail('parse', 'a bare log is accepted');

// What the Math keyboard (MathLive) writes, converted to plain text
const { latexToPlain } = await import('../js/mathinput.js');
const latexCases = [
  ['\\log_{2}\\left(x\\right)', { x: 8 }, 3],
  ['\\frac{1}{x\\ln\\left(3\\right)}', { x: 2 }, 1 / (2 * Math.log(3))],
  ['2x\\cos\\left(x^2\\right)', { x: 0.5 }, Math.cos(0.25)],
  ['\\arctan\\left(2x\\right)', { x: 0.3 }, Math.atan(0.6)],
  ['\\sec^2\\left(x\\right)', { x: 0.3 }, 1 / Math.cos(0.3) ** 2],
  ['5u^4', { u: 2 }, 80],
];
for (const [lt, scope, want] of latexCases) {
  const plain = latexToPlain(lt);
  const r = parseExpr(plain, Object.keys(scope));
  if (r.error) fail(`latex ${lt}`, `${plain}: ${r.error}`);
  else if (!close(r.code.evaluate(scope), want, 1e-9)) fail(`latex ${lt}`, `${plain} gives ${r.code.evaluate(scope)}, want ${want}`);
}
if (!parseExpr('x^2', ['u']).error) fail('parse', 'x accepted where only u is allowed');

console.log(failures ? `${failures} failure(s)` : `All OK: ${checked} problems checked (${KINDS.length} kinds × ${FLAGS.length} settings × ${SEEDS} seeds).`);
process.exit(failures ? 1 : 0);
