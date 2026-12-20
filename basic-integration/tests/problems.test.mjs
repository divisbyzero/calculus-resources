// Checks every topic in js/problems.js, for many seeds and every setting of the switches:
//   each step's right answer is accepted, in the whole problem and in its steps, both as plain
//   text and as the LaTeX a math field would hold;
//   empty boxes are "empty", and an indefinite integral without + C is sent back;
//   every antiderivative's derivative is the integrand, and every definite integral,
//   distance and area agrees with Simpson's rule, done from the integrand as the student sees it;
//   the known mistakes are wrong answers, and get their own messages;
//   a problem code always gives the same problem;
//   and all the LaTeX renders.
// Run from the repo:  node basic-integration/tests/problems.test.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
globalThis.math = require('../vendor/math.js');
const katex = require('../vendor/katex/katex.min.js');

const { generate, TOPICS, KINDS, USES_FLAGS } = await import('../js/problems.js');
const { checkAnti, checkRewrite, checkNumber } = await import('../js/check.js');
const { compile, parseExpr, close } = await import('../js/mathenv.js');
const { latexToPlain } = await import('../js/mathinput.js');
const { referenceHtml, REF_TITLE, REF_WHAT } = await import('../js/reference.js');
const T = await import('../js/terms.js');
const { Q } = await import('../js/q.js');

let failures = 0;
let checked = 0;
const fail = (where, m) => {
  failures++;
  if (failures < 60) console.log(`FAIL ${where}: ${m}`);
};
const seenTex = new Set();
const texOk = (t, where) => {
  if (seenTex.has(t)) return;
  seenTex.add(t);
  try {
    katex.renderToString(t, { throwOnError: true, strict: (code) => (code === 'unicodeTextInMathMode' ? 'ignore' : 'error') });
  } catch (e) {
    fail(where, `LaTeX error in ${JSON.stringify(t)}: ${e.message}`);
  }
  if (/\+ -|- -|\+ \+|--/.test(t)) fail(where, `two signs in a row in ${t}`);
  if (/(^|[^\d.}])1(x|e\^|\\sin|\\cos|\\sec|\\csc|\\ln|\\arc|\\sqrt|\\pi)/.test(t)) fail(where, `a coefficient of 1 in ${t}`);
};
const htmlOk = (html, where) => {
  if (typeof html !== 'string') return fail(where, `not a string: ${html}`);
  const parts = html.replace(/\$\$/g, '$').split('$');
  if (parts.length % 2 === 0) fail(where, `unbalanced $ in ${JSON.stringify(html).slice(0, 200)}`);
  for (let i = 1; i < parts.length; i += 2) texOk(parts[i], where);
  if (/undefined(?! at)|NaN|\[object|null/.test(html)) fail(where, `"undefined" or NaN in ${JSON.stringify(html).slice(0, 300)}`);
};
const msgsOk = (res, where) => res.messages.forEach((m) => htmlOk(m.html, where));
const text = (res) => res.messages.map((m) => m.html).join(' ');

const fn = (code, v = 'x') => {
  const c = compile(code);
  return (x) => c({ [v]: x });
};
// Simpson's rule after a change of variable that is gentle at the ends (√x near 0).
function integrate(f, a, b, n = 600) {
  const g = (s) => {
    const w = s * s * (3 - 2 * s);
    return s === 0 || s === 1 ? 0 : f(a + (b - a) * w) * 6 * s * (1 - s) * (b - a);
  };
  let sum = 0;
  for (let i = 1; i < n; i++) sum += (i % 2 ? 4 : 2) * g(i / n);
  return sum / (3 * n);
}
const derivative = (f, x, h = 1e-5 * (1 + Math.abs(x))) => (f(x + h) - f(x - h)) / (2 * h);
const XS = [-2.3, -1.2, -0.7, -0.3, 0.2, 0.45, 0.8, 1.3, 2.4];
const derivOf = (F, f, where) => {
  let n = 0;
  for (const x of XS) {
    const [want, got] = [f(x), derivative(F, x)];
    if (!Number.isFinite(want) || !Number.isFinite(got)) continue;
    n++;
    if (!close(got, want, 2e-5)) return fail(where, `F'(${x}) = ${got}, but f(${x}) = ${want}`);
  }
  if (n < 2) fail(where, 'compared at fewer than 2 points');
};
const near = (a, b, where, what) => {
  if (!close(a, b, 1e-6)) fail(where, `${what}: ${a}, but ${b} numerically`);
};

// ---------- reading and checking typed antiderivatives ----------
const x3 = [T.power(1, 3)];
const rec = [T.recip(2)];
const cases = [
  ['x^4/4 + C', x3, 'correct'], ['1/4 x^4 + C', x3, 'correct'], ['(x^4 + 1)/4 + C', x3, 'correct'], ['C + x^4/4', x3, 'correct'], ['x^4/4 - C', x3, 'correct'],
  ['x^4/4', x3, 'error', /constant of integration/], ['x^4/4 + c', x3, 'error', /capital/], ['C x^4/4', x3, 'wrong'], ['x^4/4 + C x', x3, 'error', /added on/], ['x^4/4 + C dx', x3, 'error', /leave out/],
  ['x^4 + C', x3, 'wrong', /divide by/], ['4x^4 + C', x3, 'wrong', /instead of multiplying/], ['3x^2 + C', x3, 'wrong', /derivative/], ['x^4/3 + C', x3, 'wrong', /<i>new<\/i>/], ['x^3', x3, 'wrong', /constant of integration/],
  ['5x^4/4 + C', x3, 'wrong', /\$5\$ times/], ['t^4/4 + C', x3, 'error', /in terms of \$x/], ['x^4/', x3, 'error'],
  ['2ln|x| + C', rec, 'correct'], ['ln(x^2) + C', rec, 'correct'], ['2ln(x) + C', rec, 'error', /absolute value/], ['2 ln x', rec, 'error', /absolute value/], ['-2/x^2 + C', rec, 'wrong', /derivative/], ['ln|x| + C', rec, 'wrong', /\\frac\{1\}\{2\}/],
  ['cos(x) + C', [T.trig('sin', 1)], 'wrong', /sign/], ['-cosx + C', [T.trig('sin', 1)], 'correct'], ['sin(x)/cos(x) + C', [T.trig('sec2', 1)], 'correct'], ['1/cos(x) + C', [T.trig('sectan', 1)], 'correct'],
  ['tan^-1(x) + C', [T.atan(1, 1)], 'correct'], ['arctan(x/3) + C', [T.atan(1, 3)], 'wrong', /missing a factor/], ['arcsin(x/2) + C', [T.asin(1, 2)], 'correct'], ['-arccos(x) + C', [T.asin(1, 1)], 'correct'],
  ['2^x + C', [T.base(1, 2)], 'wrong', /divide by/], ['2^x/ln 2 + C', [T.base(1, 2)], 'correct'],
  ['x^4/4 + cos x + C', [T.power(1, 3), T.trig('sin', 1)], 'wrong', /The term/], ['x^4/4 + C', [T.power(1, 3), T.trig('sin', 1)], 'wrong', /missing/], ['x^4 + cos(x) + C', [T.power(1, 3), T.trig('sin', 1)], 'wrong', /The term.*The term/s],
];
for (const [s, terms, want, re] of cases) {
  const res = checkAnti(s, terms);
  if (res.status !== want || (re && !re.test(text(res)))) fail('checkAnti', `${s} for ∫ ${terms.map((t) => t.f.tex).join(' + ')} got ${res.status}: ${text(res)}`);
  msgsOk(res, `checkAnti ${s}`);
}
const half = Q(1, 2);
const rewrites = [
  ['x^(1/2)', [T.power(1, half)], 'correct'], ['sqrt(x)', [T.power(1, half)], 'error', /power of/], ['x^(-2)', [T.power(1, -2)], 'correct'], ['1/x^2', [T.power(1, -2)], 'error', /negative power/],
  ['x^2 + 3x + 2', [T.power(1, 2), T.power(3, 1), T.power(2, 0)], 'correct'], ['(x+1)(x+2)', [T.power(1, 2), T.power(3, 1), T.power(2, 0)], 'error', /Multiply it out/], ['x(x+3) + 2', [T.power(1, 2), T.power(3, 1), T.power(2, 0)], 'error', /Multiply it out/],
  ['x + 2x', [T.power(3, 1)], 'correct'], ['x^3/x^2 + 1/x', [T.power(1, 1), T.recip(1)], 'error', /Combine/], ['x + 1/x', [T.power(1, 1), T.recip(1)], 'correct'], ['x + x^(-1)', [T.power(1, 1), T.recip(1)], 'correct'],
  ['sec(x)^2 - 1', [T.trig('sec2', 1), T.power(-1, 0)], 'correct'], ['sec^2 x - 1', [T.trig('sec2', 1), T.power(-1, 0)], 'correct'], ['1/cos(x)^2 - 1', [T.trig('sec2', 1), T.power(-1, 0)], 'error', /trig functions/], ['tan(x)sec(x)', [T.trig('sectan', 1)], 'correct'],
  ['1 - 1/(1 + x^2)', [T.power(1, 0), T.atan(-1, 1)], 'correct'], ['x^2 + 2', [T.power(1, 2)], 'wrong'],
];
for (const [s, terms, want, re] of rewrites) {
  const res = checkRewrite(s, terms, { hint: 'Hint.' });
  if (res.status !== want || (re && !re.test(text(res)))) fail('checkRewrite', `${s} got ${res.status}: ${text(res)}`);
}
if (checkNumber('0.3333', { v: 1 / 3, tex: '\\frac{1}{3}' }).messages.length !== 1) fail('checkNumber', 'a rounded decimal gets no note');
if (checkNumber('0.3', { v: 1 / 3, tex: '\\frac{1}{3}' }).status !== 'wrong') fail('checkNumber', '0.3 accepted for 1/3');

for (const ref of Object.keys(REF_TITLE)) {
  if (!REF_WHAT[ref]) fail('reference', `no summary for ${ref}`);
  for (const flags of [{}, { inv: true, bases: true }]) htmlOk(referenceHtml(ref, flags), `reference ${ref}`);
}

// ---------- every topic ----------
const SEEDS = 250;
const stats = {};
const relations = {}; // the kinds in gen-relate.js
const asks = {}; // the ways an indefinite integral is asked for (asks.js)
const SAY = [
  'Find the indefinite integral.', 'Find an antiderivative $F$ of the function $$f(x) = .$$', 'Find the most general antiderivative of $$f(x) = .$$', 'Find all the antiderivatives of the function $$f(x) = .$$',
  'Find all the functions $y$ with $$\\frac{dy}{dx} = .$$', "Find all the functions $y$ with $$y' = .$$", "Find all the functions $f$ with $$f'(x) = .$$", 'Find all the functions $f$ with $$\\frac{df}{dx} = .$$', 'Find all the functions $f$ with $$\\frac{dg}{dx} = .$$', 'Find all the functions $f$ with $$\\frac{dh}{dx} = .$$',
];
const FLAGS = [{ inv: false, bases: false }, { inv: true, bases: false }, { inv: false, bases: true }, { inv: true, bases: true }];
for (const topic of TOPICS) {
  for (const flags of USES_FLAGS.includes(topic) ? FLAGS : FLAGS.slice(0, 1)) {
    const prompts = new Set();
    const count = ({ indefinite: 3, concepts: 3 }[topic] || 1) * SEEDS; // (they come in three styles)
    for (let seed = 1000; seed < 1000 + count; seed++) {
      checked++;
      const where = `${topic}-${flags.inv ? 'i' : ''}${flags.bases ? 'b' : ''}-${seed}`;
      let p;
      try {
        p = generate(topic, flags, seed);
      } catch (e) {
        fail(where, `generate threw ${e.stack}`);
        continue;
      }
      const again = generate(topic, flags, seed);
      if (again.prompt !== p.prompt || again.solution !== p.solution) fail(where, 'not reproducible');
      prompts.add(p.solution);
      const name = p.style ? `${p.from} (${p.style})` : p.from;
      stats[name] = (stats[name] || 0) + 1;
      // the page doesn't say which style of indefinite integral it is
      if (p.from === 'indefinite') {
        asks[p.ask.kind] = (asks[p.ask.kind] || 0) + 1;
        const say = p.prompt.replace(p.item.f.tex, '').replace(/[FGH]\b/g, 'F').replace(/\b[gh]\b/g, 'f');
        if (!SAY.includes(say) || p.ref !== 'indefinite') fail(where, `the prompt or the reference gives the style away: ${say}`);
        if (p.ask.kind !== 'integral' && /integrand/.test(p.prompt + p.solution + p.steps.map((s) => s.hints.join()).join())) fail(where, 'says “integrand”, but no integral is given');
      }
      htmlOk(p.prompt, `${where} prompt`);
      htmlOk(p.solution, `${where} solution`);
      htmlOk(p.figure(false), `${where} figure`);
      htmlOk(p.figure(true), `${where} figure, solved`);
      if (!REF_TITLE[p.ref]) fail(where, `no reference ${p.ref}`);
      if (!flags.inv && /arcsin|arctan/.test(p.solution) && p.from !== 'ftc1') fail(where, 'inverse trig with the switch off');
      if (!flags.bases && /(^|[^\d.])\d+\^\{?x/.test(p.solution)) fail(where, 'other bases with the switch off');

      // the mathematics
      if (p.item && !p.definite) {
        const F = fn(T.sumF(p.item.terms).s);
        derivOf(F, fn(p.item.f.s), where);
        derivOf(F, fn(T.sumf(p.item.terms).s), where);
        for (const t of p.item.terms) {
          for (const w of t.wrongs) {
            const res = checkAnti(`${w.s} + C`, [t]);
            if (res.status === 'correct') fail(where, `the known mistake ${w.s} is right for ${t.f.tex}`);
            msgsOk(res, `${where} mistake`);
          }
        }
        for (const w of p.item.extra || []) {
          const res = p.steps[0].check({ a: `${w.s} + C` });
          if (res.status !== 'wrong' || !text(res).includes(w.why)) fail(where, `the mistake ${w.s} isn’t named: ${res.status} ${text(res)}`);
        }
        const bare = p.steps[0].check({ a: T.sumF(p.item.terms).s });
        if (p.ask.kind === 'one') {
          if (bare.status !== 'correct' || p.steps[0].check({ a: `${T.sumF(p.item.terms).s} + C` }).status !== 'correct') fail(where, 'an antiderivative is refused, with or without + C');
          if (p.steps[0].check({ a: `${T.sumF(p.item.terms).s} + C x` }).status === 'correct') fail(where, 'C x is accepted');
        } else if (bare.status !== 'error' || !/constant of integration/.test(text(bare))) fail(where, `no + C got ${bare.status}`);
      }
      if (p.rewritten) {
        const given = latexToPlain(p.item.f.tex);
        const raw = p.stepwise[0].check({ a: given });
        if (raw.status !== 'error') fail(where, `the integrand as given, ${given}, got ${raw.status} as the rewritten one`);
      }
      if (p.initial) {
        const { f, F, at, want, second, v0 } = p.initial;
        derivOf(fn(F), fn(f), where);
        near(fn(F)(at), want, where, 'the initial value');
        if (second) {
          derivOf(fn(f), fn(second), `${where} f''`);
          near(fn(f)(0), v0, where, "f'(0)");
        }
        const off = p.steps[0].check({ a: `${F} + 1` });
        if (off.status !== 'wrong' || !/the constant isn’t/.test(text(off))) fail(where, `the wrong constant isn’t named: ${text(off)}`);
        const open = p.steps[0].check({ a: `${F} + C` });
        if (open.status !== 'error' || !/value of \$C/.test(text(open))) fail(where, `C left in: ${open.status} ${text(open)}`);
      }
      if (p.definite) {
        const { f, a, b, v } = p.definite;
        const g = fn(f);
        near(v, integrate(g, a, b), where, 'the integral');
        for (let k = 0; k <= 50; k++) if (!Number.isFinite(g(a + ((b - a) * k) / 50))) fail(where, `the integrand isn’t defined on all of [${a}, ${b}]`);
        if (p.net) near(p.net.end, p.net.start + (p.net.out ? -1 : 1) * integrate(g, a, b), where, 'the final amount');
      }
      if (p.motion) {
        const { f, a, b, z, disp, dist } = p.motion;
        const v = fn(f, 't');
        near(disp, integrate(v, a, b), where, 'the displacement');
        near(dist, Math.abs(integrate(v, a, z)) + Math.abs(integrate(v, z, b)), where, 'the distance');
        for (let k = 1; k < 60; k++) {
          const [l, r] = [a + ((z - a) * k) / 60, z + ((b - z) * k) / 60];
          if (v(l) * v((a + z) / 2) <= 0 || v(r) * v((z + b) / 2) <= 0 || v(l) * v(r) >= 0) {
            fail(where, `the velocity changes sign somewhere besides t = ${z}`);
            break;
          }
        }
        const swap = p.steps[0].check({ d: p.steps[0].answer.t, t: p.steps[0].answer.d });
        if (!/total distance/.test(text(swap)) || swap.status !== 'wrong') fail(where, 'swapped displacement and distance not named');
      }
      if (p.regions) {
        const area = (g) => g.path.slice(1).reduce((s, [x, y], i) => s + ((y + g.path[i][1]) / 2) * (x - g.path[i][0]), 0);
        for (const g of p.regions) if (Math.abs(area(g) - g.sign * g.area.v) > 0.01 * Math.abs(g.area.v)) fail(where, `area ${g.area.tex} but ${area(g)}`);
        for (const ask of p.asks) {
          const [, lo, hi, k, abs] = /^\\int_\{(-?\d+)\}\^\{(-?\d+)\} (-?\d*)(\|?)f/.exec(ask.tex);
          const [l, h] = [Math.min(lo, hi), Math.max(lo, hi)];
          const s = p.regions.filter((g) => g.x0 >= l && g.x1 <= h).reduce((t, g) => t + (abs ? 1 : g.sign) * g.area.v, 0);
          near(ask.v, s * (k === '' ? 1 : +k) * (+lo > +hi ? -1 : 1), where, ask.tex);
        }
      }
      if (p.property) {
        for (const [w] of p.property.wrongs) {
          const res = p.steps[0].check({ a: `${w}` });
          if (w !== p.property.v && res.status !== 'wrong') fail(where, `the mistake ${w} got ${res.status}`);
        }
      }
      if (p.relation) {
        const { kind, F, f, A, B, I, G: Ga, k = 1, ask } = p.relation;
        relations[kind] = (relations[kind] || 0) + 1;
        if (F) derivOf(fn(F), fn(f), where);
        const right = p.steps[0].answer.a;
        if (kind === 'values' && (I !== B - A || ![k * I, A, B].includes(ask))) fail(where, 'the values don’t fit together');
        if (kind === 'constant' && ask - B !== Ga - A) fail(where, 'the antiderivatives don’t differ by a constant');
        if (ask !== undefined && right !== `${ask}`) fail(where, `the answer is ${right}, not ${ask}`);
        if (kind === 'combine' || kind === 'undo') {
          const bare = p.steps[0].check({ a: F });
          if (bare.status !== 'error' || !/constant of integration/.test(text(bare))) fail(where, `no + C got ${bare.status}`);
          if (p.steps[0].check({ a: `${f} + C` }).status !== 'wrong') fail(where, 'the integrand is accepted');
        }
        if (kind === 'recover') {
          if (!/antiderivative of/.test(text(p.steps[0].check({ a: F })))) fail(where, 'the antiderivative given for f isn’t named');
          if (p.steps[0].check({ a: `${f} + C` }).status !== 'error') fail(where, '+ C accepted in f(x)');
        }
      }
      if (p.ftc) {
        const { g, lo, hi, ans, forgot } = p.ftc;
        const G = (x) => integrate(fn(g, 't'), fn(lo)(x), fn(hi)(x), 400);
        for (const x of [0.3, 0.7, 1.1]) {
          const want = (4 * derivative(G, x, 1e-3) - derivative(G, x, 2e-3)) / 3; // (fourth order: some integrands oscillate fast)
          if (Math.abs(want) < 1e4 && Math.abs(want - fn(ans)(x)) > 1e-2 * (1 + Math.abs(want))) fail(where, `the derivative at ${x} is ${want}, not ${fn(ans)(x)}`);
        }
        if (forgot && !/missing the derivative/.test(text(p.steps[0].check({ a: forgot })))) fail(where, 'a missing chain rule factor isn’t named');
      }

      // every step
      for (const [s, mode] of [...p.steps.map((s) => [s, '']), ...(p.stepwise || []).map((s) => [s, 'in steps, '])]) {
        const at = `${where} ${mode}${s.title || ''}`;
        if (mode && !s.title) fail(at, 'a step without a title');
        for (const h of [s.title, s.prompt, s.summary, ...s.hints].filter((h) => h !== undefined)) htmlOk(h, at);
        if (!s.hints.length) fail(at, 'no hints');
        for (const part of s.rows.flat()) if (part.tex !== undefined) texOk(part.tex, `${at} row`);
        const keys = s.rows.flat().filter((x) => x.key).map((x) => x.key);
        const all = (v) => Object.fromEntries(keys.map((k) => [k, v]));
        const res = s.check(s.answer);
        if (res.status !== 'correct' || res.messages.length) fail(at, `the answer ${JSON.stringify(s.answer)} got ${res.status}: ${text(res)}`);
        // and typed in a math field
        for (const k of keys) texOk(s.answerTex?.[k] ?? s.answer[k], `${at} answer`);
        const typed = Object.fromEntries(keys.map((k) => [k, latexToPlain(s.answerTex?.[k] ?? s.answer[k])]));
        const res2 = s.check(typed);
        if (res2.status !== 'correct') fail(at, `as LaTeX, ${JSON.stringify(s.answerTex)} → ${JSON.stringify(typed)} got ${res2.status}: ${text(res2)}`);
        if (s.check(all('')).status !== 'empty') fail(at, 'empty boxes are not "empty"');
        for (const t of ['0', '1', '-7.3', 'x', 'x + C', 'ln(x)', '1/0', 'x +', 'sin']) msgsOk(s.check(all(t)), `${at} message for ${t}`);
      }
    }
    if (prompts.size < count * 0.4) fail(topic, `only ${prompts.size} different problems in ${count}`);
  }
}

// two right answers typed the same way read the same
if (!parseExpr('x(x+1)', ['x']).node) fail('parse', 'x(x+1)');

if (Object.keys(asks).length !== 4) fail('indefinite', 'a way of asking never came up');
console.log('Ways of asking:', JSON.stringify(asks));
if (Object.keys(relations).length !== 6) fail('relations', 'a kind never came up');
console.log('Relations:', JSON.stringify(relations));
console.log('Problems by kind:', JSON.stringify(stats));
if (Object.keys(stats).length !== KINDS.length + 4) fail('topics', 'a kind never came up');
// x right before e is a product: xe^x
{
  const env = await import('../js/mathenv.js');
  for (const [str, want] of [['xe^x', 2 * Math.E ** 2], ['2xe^(-x)', 4 * Math.E ** -2], ['x e^x', 2 * Math.E ** 2], ['x^2e^x - xe', 4 * Math.E ** 2 - 2 * Math.E], ['x*exp(x)', 2 * Math.E ** 2]]) {
    const r = env.parseExpr(str, ['x']);
    if (r.error || Math.abs(r.node.evaluate({ x: 2 }) - want) > 1e-9) fail(`parse ${str}`, r.error || 'the wrong value');
  }
}

console.log(failures ? `${failures} failures (${checked} problems checked)` : `All OK: ${checked} problems checked.`);
process.exit(failures ? 1 : 0);
