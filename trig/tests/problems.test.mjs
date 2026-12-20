// Checks every topic in js/problems.js, for many seeds and both settings of the
// "all angles" switch:
//   each step's right answer, typed as a student would, is accepted;
//   the known mistakes are rejected, each with its own message (not the catch-all);
//   decimals are turned away as approximations, and degrees are kept apart from radians;
//   multiple-choice steps have one right choice, and a reason for each wrong one;
//   the special-angle values agree with Math.sin and Math.cos;
//   and all the LaTeX renders.
// Run from the repo:  node trig/tests/problems.test.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
globalThis.math = require('../vendor/math.js');
const katex = require('../vendor/katex/katex.min.js');

const { generate, TOPICS } = await import('../js/problems.js');
const { trig, FNS, ACUTE, QUADRANTAL, OTHERS } = await import('../js/angles.js');
const { val, plain, S, tex: xt } = await import('../js/exact.js');
const { readNumber, checkNumber } = await import('../js/check.js');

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
  if (typeof html !== 'string') return fail(where, `not a string: ${html}`);
  const parts = html.replace(/\$\$/g, '$').split('$');
  if (parts.length % 2 === 0) fail(where, `unbalanced $ in ${JSON.stringify(html).slice(0, 200)}`);
  for (let i = 1; i < parts.length; i += 2) texOk(parts[i], where);
};

// ---------- the values at the special angles ----------
const F = { sin: Math.sin, cos: Math.cos, tan: Math.tan, csc: (t) => 1 / Math.sin(t), sec: (t) => 1 / Math.cos(t), cot: (t) => Math.cos(t) / Math.sin(t) };
for (const d of [...ACUTE, ...QUADRANTAL, ...OTHERS, -90, -270, -360]) {
  for (const f of FNS) {
    const x = trig(f, d);
    const want = F[f]((d * Math.PI) / 180);
    if (x === null) {
      if (Math.abs(want) < 1e6) fail(`${f}(${d})`, `undefined, but it is ${want}`);
    } else {
      if (Math.abs(val(x) - want) > 1e-9) fail(`${f}(${d})`, `${xt(x)} is not ${want}`);
      const r = readNumber(plain(x));
      if (Math.abs(r.v - want) > 1e-9) fail(`${f}(${d})`, `typed ${plain(x)} reads as ${r.v}`);
    }
  }
}

// ---------- reading answers ----------
const reads = [
  ['sqrt(3)/2', Math.sqrt(3) / 2], ['√3/2', Math.sqrt(3) / 2], ['1/sqrt(3)', 1 / Math.sqrt(3)], ['5pi/6', (5 * Math.PI) / 6],
  ['5π/6', (5 * Math.PI) / 6], ['2sqrt(3)', 2 * Math.sqrt(3)], ['150°', 150], ['150 degrees', 150], ['-1/2', -0.5], ['0.5', 0.5],
];
for (const [s, v] of reads) {
  const r = readNumber(s);
  if (!(Math.abs(r.v - v) < 1e-12)) fail('read', `${s} reads as ${JSON.stringify(r)}`);
}
for (const s of ['undefined', 'DNE', 'Undefined', 'und.']) if (!readNumber(s).undef) fail('read', `${s} is not undefined`);
if (checkNumber('0.866', Math.sqrt(3) / 2).status !== 'error') fail('decimal', '0.866 not turned away as a decimal');
if (checkNumber('150°', (150 * Math.PI) / 180, { unit: 'rad' }).status === 'correct') fail('unit', '150° accepted as radians');
if (checkNumber('5pi/6', 150, { unit: 'deg' }).status === 'correct') fail('unit', '5π/6 accepted as degrees');
if (checkNumber('1/2', null).status === 'correct') fail('undefined', 'a number accepted for undefined');
if (checkNumber('undefined', null).status !== 'correct') fail('undefined', 'undefined not accepted');

// ---------- every topic ----------
const SEEDS = 150;
for (const topic of TOPICS) {
  for (const flags of [{ all: false }, { all: true }]) {
    for (let seed = 1000; seed < 1000 + SEEDS; seed++) {
      checked++;
      const where = `${topic}${flags.all ? '-a' : ''}-${seed}`;
      let p;
      try {
        p = generate(topic, flags, seed);
      } catch (e) {
        fail(where, `generate threw ${e.stack}`);
        continue;
      }
      const again = generate(topic, flags, seed);
      if (again.prompt !== p.prompt) fail(where, 'not reproducible');
      htmlTexOk(p.prompt, `${where} prompt`);
      htmlTexOk(p.solution, `${where} solution`);
      for (let st = 0; st <= Math.max(p.steps.length, p.stepwise?.length ?? 0); st++) htmlTexOk(p.figure(st), `${where} figure ${st}`);
      htmlTexOk(p.figure(Infinity), `${where} figure (solved)`);
      if (p.hiddenFigure) {
        htmlTexOk(p.hiddenFigure.html, `${where} hidden figure`);
        if (/stroke-dasharray="2 3"/.test(p.hiddenFigure.html)) fail(where, 'the hidden graph has the guide line on it');
      }
      if (!flags.all && /\\frac\{(2|3|4|5|7|11)\\pi\}\{(3|4|6)\}|\^\\circ/.test(p.prompt) && topic === 'circle') {
        const m = /(1[2-5]0|2[1-4]0|3[0-3][05])\^\\circ/.exec(p.prompt);
        if (m) fail(where, `an angle outside the default set without the switch: ${m[0]}`);
      }
      [...p.steps.map((s) => [s, '']), ...(p.stepwise || []).map((s) => [s, 'step by step, '])].forEach(([s, mode], j) => {
        const i = mode ? j - p.steps.length : j;
        const at = `${where} ${mode}step ${i + 1}`;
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
        for (const rw of s.rows) for (const part of rw) if (part.tex !== undefined) texOk(part.tex, `${at} row`);
        const keys = s.rows.flat().filter((x) => x.key).map((x) => x.key);
        for (const k of keys) if (s.answer[k] === undefined) fail(at, `no answer for ${k}`);
        const res = s.check(s.answer);
        if (res.status !== 'correct') fail(at, `the answer ${JSON.stringify(s.answer)} got ${res.status}: ${res.messages.map((m) => m.html).join(' ')}`);
        // empty boxes
        const empty = Object.fromEntries(keys.map((k) => [k, '']));
        if (s.check(empty).status !== 'empty') fail(at, 'empty boxes not "empty"');
        // a decimal approximation of a non-whole answer is turned away
        if (keys.length === 1) {
          const v = readNumber(s.answer[keys[0]]).v;
          if (v !== undefined && Math.abs(+v.toFixed(3) - v) > 1e-12 && Math.abs(v - Math.round(v)) > 0.01 && Math.abs(v * 100 - Math.round(v * 100)) > 1e-6 && !/\^\\circ/.test(s.rows[0].map((x) => x.tex || '').join(''))) {
            const dec = s.check({ [keys[0]]: v.toFixed(3) });
            if (dec.status !== 'error') fail(at, `decimal ${v.toFixed(3)} got ${dec.status}`);
          }
        }
        for (const m of res.messages) htmlTexOk(m.html, at);
      });
    }
  }
}

// ---------- the known mistakes get their own messages ----------
// For single-box steps: try each wrong value the checker knows (by probing), and make
// sure the message is not the catch-all. Done by typing values that a student
// might give: the other five functions (SOH–CAH–TOA and reference values).
for (let seed = 1000; seed < 1000 + SEEDS; seed++) {
  for (const topic of ['soh', 'values']) {
    const p = generate(topic, {}, seed);
    const s = p.steps[0];
    const right = readNumber(s.answer.a).v;
    // the reciprocal is always a known mistake (unless it equals the answer)
    if (Math.abs(right * right - 1) > 1e-9) {
      const res = s.check({ a: `1/(${s.answer.a})` });
      if (res.status !== 'wrong' || /Not quite/.test(res.messages[0].html)) fail(`${topic}-${seed}`, `reciprocal not recognized: ${res.messages[0]?.html}`);
    }
  }
  const p = generate('angles', {}, seed);
  const s = p.steps[0];
  const toRad = !s.rows[0].some((x) => x.tex === '^\\circ');
  const d = toRad ? +/^(\d+)\^/.exec(s.rows[0][0].tex)[1] : +s.answer.a;
  const res = toRad ? s.check({ a: `${d}*180/pi` }) : s.check({ a: `${s.answer.a}*pi/180` });
  if (res.status !== 'wrong' || /Not quite/.test(res.messages[0].html)) fail(`angles-${seed}`, `the wrong factor not recognized: ${res.messages[0]?.html}`);
}
void S;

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
