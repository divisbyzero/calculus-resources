// Checks every topic in js/problems.js, for many seeds and both settings of the
// "other indeterminate forms" switch:
//   each step's right answer, typed as a student would, is accepted (on your own and step by step);
//   empty boxes are "empty", and a decimal approximation is turned away;
//   multiple-choice steps have one right choice, and a reason for each wrong one;
//   every limit agrees with the function's values near the point (numerically), every graph's
//   limits agree with its curve, and every asymptote and IVT interval is right;
//   the known mistakes get their own messages;
//   a problem code always gives the same problem;
//   and all the LaTeX renders.
// Run from the repo:  node limits/tests/problems.test.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
globalThis.math = require('../vendor/math.js');
const katex = require('../vendor/katex/katex.min.js');

const { generate, TOPICS } = await import('../js/problems.js');
const { readValue, checkValue, readList, INF, NINF, DNE, iv } = await import('../js/check.js');
const { M } = await import('../js/mathenv.js');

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
// LaTeX inside $…$ and $$…$$ in an HTML string
const htmlTexOk = (html, where) => {
  if (typeof html !== 'string') return fail(where, `not a string: ${html}`);
  const parts = html.replace(/\$\$/g, '$').split('$');
  if (parts.length % 2 === 0) fail(where, `unbalanced $ in ${JSON.stringify(html).slice(0, 200)}`);
  for (let i = 1; i < parts.length; i += 2) texOk(parts[i], where);
  if (/undefined|NaN|\[object/.test(html.replace(/<code>undefined<\/code>|\\text\{undefined\}|is undefined|undefined there|undefined at|undefined or|be undefined|undefined\b(?=[.,;: )])/g, ''))) fail(where, `"undefined" or NaN in ${JSON.stringify(html).slice(0, 300)}`);
};
const close = (a, b, tol) => Math.abs(a - b) <= tol * (1 + Math.abs(b));

// ---------- reading answers ----------
const reads = [
  ['1/4', 0.25], ['sqrt(3)/2', Math.sqrt(3) / 2], ['e^2', Math.exp(2)], ['pi/2', Math.PI / 2], ['-3', -3], ['2/pi', 2 / Math.PI], ['ln(3)', Math.log(3)],
];
for (const [s, v] of reads) {
  const r = readValue(s);
  if (!(r.kind === 'num' && Math.abs(r.v - v) < 1e-12)) fail('read', `${s} reads as ${JSON.stringify(r)}`);
}
for (const s of ['infinity', 'inf', '∞', 'Infinity', '+infinity', 'oo', 'infty']) if (readValue(s).kind !== 'inf') fail('read', `${s} is not ∞`);
for (const s of ['-infinity', '-∞', '−∞', '-inf', '-infty']) if (readValue(s).kind !== 'ninf') fail('read', `${s} is not −∞`);
for (const s of ['DNE', 'dne', 'does not exist', 'D.N.E.']) if (readValue(s).kind !== 'dne') fail('read', `${s} is not DNE`);
if (!readValue('0/0').zz) fail('read', '0/0 not caught');
if (!readValue('5/0').divzero) fail('read', '5/0 not caught');
if (checkValue('DNE', INF).status !== 'error') fail('check', 'DNE for ∞ not "say more"');
if (checkValue('infinity', NINF).status !== 'wrong') fail('check', '∞ for −∞ accepted');
if (checkValue('infinity', DNE).status !== 'wrong') fail('check', '∞ for DNE accepted');
if (checkValue('0.333', { kind: 'num', v: 1 / 3 }).status !== 'error') fail('check', '0.333 not turned away');
if (checkValue('2', iv(2)).status !== 'correct') fail('check', '2 not 2');
for (const [s, want] of [['2, -3', [2, -3]], ['none', []], ['x = 1, x = 4', [1, 4]], ['±2', [2, -2]], ['1/2', [0.5]]]) {
  const r = readList(s);
  if (!r.values || r.values.length !== want.length || want.some((w, i) => Math.abs(r.values[i] - w) > 1e-12)) fail('list', `${s} reads as ${JSON.stringify(r)}`);
}

// ---------- numeric checks ----------
const fnOf = (code) => {
  const c = M.compile(code);
  return (x) => {
    try {
      const v = c.evaluate({ x });
      return typeof v === 'number' ? v : NaN;
    } catch (e) {
      return NaN;
    }
  };
};
// The function's values approaching `at` from one side (s = ±1), or at large ±x. Infinite
// limits are approached further, since some (like ln x as x → 0⁺) diverge slowly.
function approach(f, at, s, far = false) {
  // (dropping values that overflow, such as e^x / e^x for x = 1000)
  if (!Number.isFinite(at)) return [10, 30, 100, 300, 1e3, 1e6, 1e10].map((t) => f(Math.sign(at) * t)).filter((y) => !Number.isNaN(y)).slice(-3);
  return (far ? [1e-3, 1e-6, 1e-12] : [1e-3, 1e-4, 1e-5]).map((h) => f(at + s * h));
}
// Does the sequence of values look like it tends to the value v?
function tendsTo(vals, v) {
  const first = vals[0];
  const last = vals[vals.length - 1];
  if (v.kind === 'num') return Number.isFinite(last) && Math.abs(last - v.v) < 2e-3 * (1 + Math.abs(v.v));
  const s = v.kind === 'inf' ? 1 : -1;
  return vals.every((y) => s * y > 0) && Math.abs(last) >= 10 && Math.abs(last) >= 1.5 * Math.abs(first);
}
function checkNumeric(where, n) {
  const f = fnOf(n.code);
  const sides = n.side === '-' ? [-1] : n.side === '+' ? [1] : Number.isFinite(n.atNum ?? n.at) ? [-1, 1] : [1];
  const at = n.at;
  if (n.value.kind === 'dne') {
    if (!Number.isFinite(at)) return; // oscillation: not checked numerically
    const L = approach(f, at, -1);
    const R = approach(f, at, 1);
    const lastL = L[L.length - 1];
    const lastR = R[R.length - 1];
    if (Math.abs(lastL - lastR) < 1e-2 * (1 + Math.abs(lastL))) fail(where, `DNE, but the sides agree: ${lastL}, ${lastR}`);
    return;
  }
  for (const s of sides) {
    const vals = approach(f, at, s, n.value.kind !== 'num');
    if (!tendsTo(vals, n.value)) fail(where, `limit ${n.value.plain} from ${s < 0 ? 'the left' : 'the right'}, but the values are ${vals.map((v) => v.toPrecision(6)).join(', ')}`);
  }
}

// ---------- every topic ----------
const SEEDS = 150;
const stats = {};
for (const topic of TOPICS) {
  for (const flags of [{ other: false }, { other: true }]) {
    for (let seed = 1000; seed < 1000 + SEEDS; seed++) {
      checked++;
      const where = `${topic}${flags.other ? '-o' : ''}-${seed}`;
      let p;
      try {
        p = generate(topic, flags, seed);
      } catch (e) {
        fail(where, `generate threw ${e.stack}`);
        continue;
      }
      const again = generate(topic, flags, seed);
      if (again.prompt !== p.prompt || again.solution !== p.solution) fail(where, 'not reproducible');
      htmlTexOk(p.prompt, `${where} prompt`);
      htmlTexOk(p.solution, `${where} solution`);
      htmlTexOk(p.figure(0), `${where} figure`);
      if (p.numeric) checkNumeric(where, p.numeric);
      stats[p.from || topic] = (stats[p.from || topic] || 0) + 1;

      // a graph's limits and values agree with its curve
      if (p.graph) {
        const G = p.graph;
        for (const b of G.breaks) {
          const f = (x) => G.pieces.find((pc) => x > pc.x0 && x < pc.x1).f(x);
          for (const [s, want] of [[-1, b.L], [1, b.R]]) {
            const vals = [1e-3, 1e-5, 1e-7].map((h) => f(b.c + s * h));
            const v = want === Infinity ? INF : want === -Infinity ? NINF : iv(want);
            if (!tendsTo(vals, v)) fail(where, `graph at ${b.c} from ${s}: want ${want}, got ${vals}`);
          }
        }
      }
      // asymptotes
      if (p.asym) {
        const A = p.asym;
        const f = fnOf(A.code);
        for (const a of A.va) {
          const near = Math.max(...[f(a + 1e-12), f(a - 1e-12)].filter((y) => !Number.isNaN(y)).map(Math.abs));
          if (!(near > 20)) fail(where, `vertical asymptote x = ${a}, but f is ${near} there`);
        }
        // far out on each side (dropping overflow, and a side where f isn't defined, as for ln)
        for (const s of [1, -1]) {
          const ys = [50, 1e3, 1e6, 1e12].map((t) => f(s * t)).filter((y) => !Number.isNaN(y));
          if (!ys.length) continue;
          const y = ys[ys.length - 1];
          const ok = A.ha.length ? A.ha.some((h) => Math.abs(h.v - y) < 1e-3) : Math.abs(y) > 1e3 || Math.abs(y) > Math.abs(ys[0]) + 5;
          if (!ok) fail(where, `horizontal asymptotes ${A.ha.map((h) => h.plain)}, but f(${s} · 10^k) = ${ys}`);
        }
      }
      // "find k": f is continuous at c with that k
      if (p.findK) {
        const K = p.findK;
        const k = K.k.p / K.k.q;
        const f = fnOf(K.code(k));
        if (Math.abs(f(K.c - 1e-9) - f(K.c + 1e-9)) > 1e-6) fail(where, `k = ${k} doesn't make f continuous: ${f(K.c - 1e-9)} vs ${f(K.c + 1e-9)}`);
      }
      if (p.ivt) {
        const { P, right } = p.ivt;
        const ev = (x) => P.reduce((s, a, i) => s + a * x ** i, 0);
        if (ev(right) * ev(right + 1) >= 0) fail(where, 'the IVT interval has no change of sign');
      }

      const all = [...p.steps.map((s) => [s, '']), ...(p.stepwise || []).map((s) => [s, 'step by step, '])];
      all.forEach(([s, mode], j) => {
        const at = `${where} ${mode}step ${j + 1}`;
        if (s.title) htmlTexOk(s.title, at);
        if (s.prompt) htmlTexOk(s.prompt, at);
        if (s.summary) htmlTexOk(s.summary, `${at} summary`);
        if (!s.hints || !s.hints.length) fail(at, 'no hints');
        for (const h of s.hints || []) htmlTexOk(h, `${at} hint`);
        if (s.choices) {
          const c = s.choices;
          if (!(c.correct >= 0 && c.correct < c.options.length)) fail(at, `correct choice ${c.correct}`);
          const seen = new Set();
          c.options.forEach((o, k) => {
            htmlTexOk(o, `${at} option`);
            if (seen.has(o)) fail(at, `repeated option ${o}`);
            seen.add(o);
            if (k !== c.correct) htmlTexOk(c.why(k), `${at} why`);
          });
          return;
        }
        if (!s.rows || !s.check) return fail(at, 'neither choices nor boxes');
        for (const rw of s.rows) for (const part of rw) if (part.tex !== undefined) texOk(part.tex, `${at} row`);
        const keys = s.rows.flat().filter((x) => x.key).map((x) => x.key);
        for (const k of keys) if (s.answer?.[k] === undefined) fail(at, `no answer for ${k}`);
        const res = s.check(s.answer);
        if (res.status !== 'correct') fail(at, `the answer ${JSON.stringify(s.answer)} got ${res.status}: ${res.messages.map((m) => m.html).join(' ')}`);
        const empty = Object.fromEntries(keys.map((k) => [k, '']));
        if (s.check(empty).status !== 'empty') fail(at, 'empty boxes not "empty"');
        // a decimal approximation of a non-integer number is turned away
        if (keys.length === 1) {
          const r = readValue(s.answer[keys[0]]);
          if (r.kind === 'num' && Math.abs(r.v - Math.round(r.v)) > 0.01 && Math.abs(+r.v.toFixed(3) - r.v) > 1e-12) {
            const dec = s.check({ [keys[0]]: r.v.toFixed(3) });
            if (dec.status !== 'error') fail(at, `decimal ${r.v.toFixed(3)} got ${dec.status}`);
          }
          // DNE for an infinite limit: "say more"
          if (r.kind === 'inf' || r.kind === 'ninf') {
            const d = s.check({ [keys[0]]: 'DNE' });
            if (d.status !== 'error') fail(at, `DNE for ${r.kind} got ${d.status}`);
          }
        }
        // every message renders
        for (const tryVal of ['0', '1', '-1', 'DNE', 'infinity', '-infinity', 'undefined', '0/0', '2', 'x', 'none']) {
          const v = Object.fromEntries(keys.map((k) => [k, tryVal]));
          const out = s.check(v);
          for (const m of out.messages) htmlTexOk(m.html, `${at} message for ${tryVal}`);
        }
      });

      // the known mistakes
      if (p.quotient && p.quotient.forms[0] === 'none') {
        const res = p.steps[0].check({ a: `${p.quotient.lhWrong}` });
        if (res.status !== 'wrong' || !/applies only/.test(res.messages[0].html)) fail(where, `the l’Hôpital trap not named: ${res.messages[0]?.html}`);
      }
      if (p.quotient && p.stepwise) {
        const d = p.stepwise.find((s) => s.rows && s.rows.length === 2);
        if (d) {
          const res = d.check({ f: d.answer.g, g: d.answer.f });
          if (res.status !== 'wrong' || !/derivative of the/.test(res.messages.map((m) => m.html).join(' '))) fail(where, `swapped derivatives not named: ${JSON.stringify(res)}`);
        }
        // the rewrite step: the student writes the new limit; upside down is caught
        const rw = p.stepwise.filter((s) => s.rows?.[0]?.some((c) => c.key === 'q'));
        if (rw.length !== p.quotient.forms.filter((x) => x !== 'none').length) fail(where, `expected one rewrite step per use of the rule, got ${rw.length}`);
        for (const s of rw) {
          const [num, den] = s.answer.q.match(/^\((.*)\)\/\((.*)\)$/).slice(1);
          const res = s.check({ q: `(${den})/(${num})` });
          if (res.status !== 'wrong' || !/upside down/.test(res.messages.map((m) => m.html).join(' '))) fail(where, `upside-down rewrite not named: ${JSON.stringify(res)}`);
        }
      }
      if (topic === 'graph') {
        const b = p.graph.asked;
        if (b.fc !== null && b.fc !== b.L && b.fc !== b.R && Number.isFinite(b.L)) {
          const res = p.steps[0].check({ ...p.steps[0].answer, l: `${b.fc}` });
          if (res.status !== 'wrong' || !/filled dot/.test(res.messages[0].html)) fail(where, `f(c) for the limit not named: ${res.messages[0]?.html}`);
        }
        if (b.fc === null && Number.isFinite(b.L)) {
          const res = p.steps[0].check({ ...p.steps[0].answer, v: `${b.L}` });
          if (res.status !== 'wrong' || !/open circle/.test(res.messages[0].html)) fail(where, `the open circle for f(c) not named: ${res.messages[0]?.html}`);
        }
      }
      if (p.notation) {
        // one line breaks the notation, and it is the right answer; the rest keep it
        const { lines, bad } = p.notation;
        if (p.steps[0].choices.correct !== bad) fail(where, 'notation: the wrong line is marked right');
        const plugAt = lines.findIndex((ln) => ln.kind === 'plug' || ln.kind === 'value');
        lines.forEach((ln, k) => {
          const hasLim = ln.tex.includes('\\lim');
          if (k === bad) {
            if (ln.kind === 'dropped' ? hasLim || !/x/.test(ln.tex) : ln.tex !== '\\frac{0}{0}') fail(where, `notation: line ${k + 1} isn’t a mistake`);
          } else if (k < plugAt ? !hasLim : hasLim) fail(where, `notation: line ${k + 1} is wrong too`);
        });
      }
      if (topic === 'algebra' && p.stepwise?.length === 3 && p.numeric.value.v !== 0) {
        const res = p.steps[0].check({ a: '0' });
        if (res.status !== 'wrong' || !/isn’t \$0/.test(res.messages[0].html)) fail(where, `0/0 = 0 not named: ${res.messages[0]?.html}`);
        // the simplifying step: the unsimplified function is turned away as still 0/0
        const simp = p.stepwise[1];
        const raw = p.numeric.code;
        const r2 = simp.check({ a: raw });
        if (r2.status !== 'error') fail(where, `the unsimplified function got ${r2.status}`);
      }
    }
  }
}

console.log('Problems by topic:', JSON.stringify(stats));
// x right before e is a product: xe^x
{
  const env = await import('../js/mathenv.js');
  for (const [str, want] of [['xe^x', 2 * Math.E ** 2], ['2xe^(-x)', 4 * Math.E ** -2], ['x e^x', 2 * Math.E ** 2], ['x^2e^x - xe', 4 * Math.E ** 2 - 2 * Math.E], ['x*exp(x)', 2 * Math.E ** 2]]) {
    const r = env.parseExpr(str, ['x']);
    if (r.error || Math.abs(r.node.evaluate({ x: 2 }) - want) > 1e-9) fail(`parse ${str}`, r.error || 'the wrong value');
  }
}

console.log(failures ? `${failures} failures (${checked} problems checked)` : `All OK: ${checked} problems checked (${TOPICS.length} topics × 2 settings × ${SEEDS} seeds).`);
process.exit(failures ? 1 : 0);
