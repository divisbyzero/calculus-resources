// Checks every topic in js/problems.js, for many seeds:
//   each step's right answer, typed as a student would, is accepted, and so is the same
//   list of points in another order;
//   an empty step is reported as empty, not as wrong;
//   the known mistakes are rejected with their own messages (not the catch-all), and
//   decimals are turned away as approximations;
//   multiple-choice steps have one right choice, and a reason for each wrong one;
//   the math is right, checked a second way: the critical points make both partial
//   derivatives 0 (numerically), there are no others (Newton's method from many starts),
//   each is classified the way the numerical second derivatives say, and the absolute
//   maximum and minimum agree with f sampled on a fine grid over R;
//   a problem code always gives the same problem;
//   and all the LaTeX renders.
// Run from the repo:  node optimization/tests/problems.test.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
globalThis.math = require('../vendor/math.js');
const katex = require('../vendor/katex/katex.min.js');

const { generate, TOPICS } = await import('../js/problems.js');
const { readPoints, checkNumber } = await import('../js/check.js');

const SEEDS = +process.env.SEEDS || 200;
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
const msgs = (r) => (r.messages || []).map((m) => m.html).join(' ');

// ---------- reading answers ----------
for (const [s, n] of [['(1, 2), (-1/2, 3)', 2], ['(1,2) and (3,4)', 2], ['none', 0], ['(0, 0)', 1], ['[1, 2]', 1]]) {
  const r = readPoints(s);
  if (r.error || r.points.length !== n) fail(`readPoints ${s}`, JSON.stringify(r));
}
for (const s of ['(1, 2', '1, 2', '(1, 2, 3)', '(1,)']) if (!readPoints(s).error) fail(`readPoints ${s}`, 'should be an error');
if (checkNumber('0.33', 1 / 3).status !== 'error') fail('decimal', '0.33 for 1/3 should be turned away as a decimal');
if (checkNumber('1.5', 1.5).status !== 'correct') fail('decimal', '1.5 is exactly 3/2');
if (checkNumber('3/2', 1.5).status !== 'correct') fail('fraction', '3/2 should be accepted');

// ---------- the math, a second way ----------
const H = 1e-4;
const grad = (f, x, y) => [(f(x + H, y) - f(x - H, y)) / (2 * H), (f(x, y + H) - f(x, y - H)) / (2 * H)];
const hess = (f, x, y) => {
  const h = 1e-3;
  const fxx = (f(x + h, y) - 2 * f(x, y) + f(x - h, y)) / (h * h);
  const fyy = (f(x, y + h) - 2 * f(x, y) + f(x, y - h)) / (h * h);
  const fxy = (f(x + h, y + h) - f(x + h, y - h) - f(x - h, y + h) + f(x - h, y - h)) / (4 * h * h);
  return { fxx, fyy, fxy, D: fxx * fyy - fxy * fxy };
};
// zeros of the gradient, by Newton's method from a grid of starts
function zeros(f) {
  const out = [];
  for (let i = -8; i <= 8; i += 1.3) {
    for (let j = -8; j <= 8; j += 1.3) {
      let x = i;
      let y = j;
      for (let k = 0; k < 60; k++) {
        const [gx, gy] = grad(f, x, y);
        const { fxx, fyy, fxy } = hess(f, x, y);
        const det = fxx * fyy - fxy * fxy;
        if (Math.abs(det) < 1e-9) break;
        const dx = (gx * fyy - gy * fxy) / det;
        const dy = (fxx * gy - fxy * gx) / det;
        x -= dx;
        y -= dy;
        if (Math.abs(x) > 50 || Math.abs(y) > 50) break;
      }
      const [gx, gy] = grad(f, x, y);
      if (Math.hypot(gx, gy) < 1e-6 && Math.abs(x) < 50 && !out.some((p) => Math.hypot(p[0] - x, p[1] - y) < 1e-3)) out.push([x, y]);
    }
  }
  return out;
}
const kindOf = (t) => (Math.abs(t.D) < 1e-3 ? 'none' : t.D < 0 ? 'saddle' : t.fxx > 0 ? 'min' : 'max');
const pts = (s) => readPoints(s).points;

function checkLocal(p, where, lists) {
  const f = p.test.f;
  const all = Object.values(lists).flat();
  for (const q of all) {
    const g = grad(f, q.x, q.y);
    if (Math.hypot(...g) > 1e-5) fail(where, `(${q.x}, ${q.y}) is listed but the gradient there is ${g}`);
  }
  for (const [x, y] of zeros(f)) {
    if (!all.some((q) => Math.hypot(q.x - x, q.y - y) < 1e-4)) fail(where, `missing the critical point (${x.toFixed(4)}, ${y.toFixed(4)})`);
  }
  for (const [kind, list] of Object.entries(lists)) {
    for (const q of list) {
      const k = kindOf(hess(f, q.x, q.y));
      if (kind !== 'all' && k !== kind) fail(where, `(${q.x}, ${q.y}) is listed as ${kind} but the second derivatives say ${k}`);
    }
  }
}

function checkAbs(p, where, max, min) {
  const { f, inside } = p.test;
  let hi = -Infinity;
  let lo = Infinity;
  const N = 240;
  for (let i = 0; i <= N; i++) {
    for (let j = 0; j <= N; j++) {
      const x = -10 + (20 * i) / N;
      const y = -10 + (20 * j) / N;
      if (!inside(x, y)) continue;
      const v = f(x, y);
      hi = Math.max(hi, v);
      lo = Math.min(lo, v);
    }
  }
  if (hi > max + 1e-9) fail(where, `f reaches ${hi} inside R, above the maximum ${max}`);
  if (lo < min - 1e-9) fail(where, `f reaches ${lo} inside R, below the minimum ${min}`);
}
// f comes as close as we like to v at points of R near q
function approached(p, q, v, where, what) {
  const { f, inside } = p.test;
  let best = Infinity;
  for (let k = 0; k < 64; k++) {
    const a = (2 * Math.PI * k) / 64;
    const x = q.x + 0.004 * Math.cos(a);
    const y = q.y + 0.004 * Math.sin(a);
    if (inside(x, y)) best = Math.min(best, Math.abs(f(x, y) - v));
  }
  if (!(best < 0.5)) fail(where, `the ${what} ${v} at (${q.x}, ${q.y}) isn't approached from inside R (closest ${best})`);
}

// the search itself finds critical points: x^3 - 3x + y^2 has two, (1, 0) and (-1, 0)
if (zeros((x, y) => x ** 3 - 3 * x + y * y).length !== 2) fail('zeros', 'Newton’s method misses a critical point');

// ---------- every topic ----------
const shuffle = (s) => {
  const r = readPoints(s);
  if (r.error || r.points.length < 2) return null;
  return s.match(/\([^()]*\)/g).reverse().join(' and ');
};

for (const topic of TOPICS) {
  for (let seed = 1; seed <= SEEDS; seed++) {
    const where = `${topic}-${seed}`;
    let p;
    try {
      p = generate(topic, {}, seed);
    } catch (e) {
      fail(where, `generate threw ${e.stack}`);
      continue;
    }
    const again = generate(topic, {}, seed);
    if (again.prompt !== p.prompt || again.solution !== p.solution) fail(where, 'not reproducible');
    htmlTexOk(p.prompt, `${where} prompt`);
    htmlTexOk(p.solution, `${where} solution`);
    if (p.figure) {
      p.figure(0);
      p.figure(Infinity);
    }
    (p.method || []).forEach(([t, d], i) => (htmlTexOk(t, `${where} method ${i}`), htmlTexOk(d, `${where} method ${i}`)));
    const all = [...p.steps.map((s) => [s, 'step']), ...(p.stepwise || []).map((s) => [s, 'stepwise'])];
    for (const [i, [s, kind]] of all.entries()) {
      const w = `${where} ${kind} ${i}`;
      checked++;
      if (s.title) htmlTexOk(s.title, `${w} title`);
      if (s.prompt) htmlTexOk(s.prompt, `${w} prompt`);
      if (!s.hints?.length) fail(w, 'no hints');
      (s.hints || []).forEach((h) => htmlTexOk(h, `${w} hint`));
      if (s.summary) htmlTexOk(s.summary, `${w} summary`);
      if (p.method && kind === 'stepwise' || (p.method && p.steps.length > 1)) {
        if (s.phase !== undefined && !(s.phase >= 0 && s.phase < p.method.length)) fail(w, `phase ${s.phase} is out of range`);
      }
      if (s.choices) {
        const c = s.choices;
        if (!(c.correct >= 0 && c.correct < c.options.length)) fail(w, 'no right choice');
        c.options.forEach((o, k) => {
          htmlTexOk(o, `${w} option`);
          if (k !== c.correct) htmlTexOk(c.why(k) || fail(w, `no reason for choice ${k}`) || '', `${w} why`);
        });
        continue;
      }
      for (const row of s.rows) for (const x of row) if (x.tex !== undefined) texOk(x.tex, `${w} row`);
      const keys = s.rows.flat().filter((x) => x.key).map((x) => x.key);
      for (const k of keys) if (!(k in s.answer)) fail(w, `no answer for ${k}`);
      const r = s.check(s.answer);
      if (r.status !== 'correct') fail(w, `the answer ${JSON.stringify(s.answer)} is not accepted: ${msgs(r)}`);
      // the same points, in another order
      const v2 = { ...s.answer };
      let changed = false;
      for (const x of s.rows.flat()) {
        if (x.kind === 'points') {
          const sh = shuffle(s.answer[x.key]);
          if (sh) {
            v2[x.key] = sh;
            changed = true;
          }
        }
      }
      if (changed && s.check(v2).status !== 'correct') fail(w, `the points in another order are not accepted: ${JSON.stringify(v2)}`);
      // empty boxes
      const e = s.check(Object.fromEntries(keys.map((k) => [k, ''])));
      if (e.status !== 'empty') fail(w, `empty boxes give ${e.status}`);
      for (const m of e.messages || []) htmlTexOk(m.html, `${w} empty message`);
      // a missing point is caught, with a message
      for (const x of s.rows.flat()) {
        if (x.kind !== 'points') continue;
        const list = s.answer[x.key].match(/\([^()]*\)/g) || [];
        if (list.length < 2) continue;
        const r2 = s.check({ ...s.answer, [x.key]: list.slice(1).join(', ') });
        if (r2.status !== 'wrong') fail(w, `leaving out a point gives ${r2.status}`);
        for (const m of r2.messages) htmlTexOk(m.html, `${w} missing message`);
      }
      // a fraction rounded to a decimal is turned away (an exact decimal, like 0.125, is fine)
      for (const x of s.rows.flat()) {
        if (x.kind !== 'num' || !/^-?\d+\/\d+$/.test(s.answer[x.key])) continue;
        const [a, b] = s.answer[x.key].split('/').map(Number);
        const dec = (a / b).toFixed(2);
        if (Number(dec) === a / b) continue;
        const r3 = s.check({ ...s.answer, [x.key]: dec });
        if (r3.status === 'correct' || !/exact|decimal/i.test(msgs(r3))) fail(w, `the decimal ${dec} for ${s.answer[x.key]} isn't turned away: ${msgs(r3)}`);
      }
      // the partial derivatives: f_y typed for f_x is a known mistake, with its own message
      if (s.answer.fx && s.answer.fy && s.answer.fx !== s.answer.fy) {
        const r4 = s.check({ ...s.answer, fx: s.answer.fy });
        if (r4.status !== 'wrong') fail(w, 'f_y for f_x is accepted');
        if (!/([fghz]_y|partial y\}).*For \$/.test(msgs(r4))) fail(w, `f_y for f_x gets the catch-all: ${msgs(r4)}`);
      }
    }

    // the math, a second way
    if (topic === 'local-steps') checkLocal(p, where, { all: pts(p.steps[1].answer.pts) });
    if (topic === 'local') {
      const a = p.steps[0].answer;
      checkLocal(p, where, { max: pts(a.max), min: pts(a.min), saddle: pts(a.saddle) });
      const kinds = p.stepwise[3].answer;
      if (!Object.keys(kinds).some((k) => k.startsWith('K'))) fail(where, 'no classification in the steps');
    }
    // the boundary pieces: g, g', every solution of g' = 0, then the candidates (those strictly inside the piece)
    if (topic === 'abs-steps') {
      // the critical points inside R are the ones Newton's method finds there
      {
        const { f, inside } = p.test;
        const found = zeros(f).filter(([x, y]) => inside(x, y));
        const listed = pts(p.steps[0].answer.pts);
        if (found.length !== listed.length || !found.every(([x, y]) => listed.some((q) => Math.hypot(q.x - x, q.y - y) < 1e-4))) {
          fail(where, `critical points inside R: listed ${p.steps[0].answer.pts}, found ${found.map((q) => q.map((t) => t.toFixed(3)).join(',')).join('; ')}`);
        }
      }
      for (const s of p.steps.filter((st) => st.answer && 'roots' in st.answer)) {
        const w = `${where}: ${s.title}`;
        const A = s.answer;
        const v = /[fgh]\(y\)/.test(s.rows[0][0].tex) ? 'y' : 'x';
        // g' really is the derivative of g, and is 0 at the roots
        const G = (t) => math.evaluate(A.g, { [v]: t });
        const dG = (t) => math.evaluate(A.dg, { [v]: t });
        for (const t of [-1.3, 0.4, 2.2]) if (Math.abs((G(t + 1e-5) - G(t - 1e-5)) / 2e-5 - dG(t)) > 1e-4 * (1 + Math.abs(dG(t)))) fail(w, `g' is not the derivative of g at ${t}`);
        const roots = A.roots === 'none' ? [] : A.roots.split(',').map((t) => math.evaluate(t));
        for (const t of roots) if (Math.abs(dG(t)) > 1e-9) fail(w, `g' is not 0 at ${t}`);
        // the candidates come from the roots
        const cands = pts(A.pts);
        if (cands.length > roots.length) fail(w, 'more candidates than solutions of g\' = 0');
        for (const q of cands) if (!roots.some((t) => Math.abs((v === 'x' ? q.x : q.y) - t) < 1e-9)) fail(w, `candidate (${q.x}, ${q.y}) is not from a solution of g' = 0`);
        // the ends of the piece (corners of R) may be listed too, or left out
        const corners = p.steps.find((st) => st.title === 'The corners').answer.pts;
        const endPts = (corners.match(/\([^()]*\)/g) || []).filter((c) => {
          const [cx, cy] = c.slice(1, -1).split(',').map((t) => math.evaluate(t));
          return s.check({ ...A, pts: A.pts === 'none' ? c : `${A.pts}, ${c}` }).status === 'correct' && (cx !== undefined && cy !== undefined);
        });
        if (endPts.length < 2) fail(w, `listing the piece's ends (corners) is not accepted: only ${endPts.join(' ')}`);
        if (A.pts !== 'none') {
          const one = s.check({ ...A, pts: endPts.join(', ') });
          if (one.status === 'correct') fail(w, 'the ends alone are accepted when there are other candidates');
          else if (!/more/.test(msgs(one))) fail(w, `the ends alone got “${msgs(one)}”`);
        }
        // mistakes in the new boxes get their own messages
        const not = (vals, re, what) => {
          const r = s.check({ ...A, ...vals });
          if (r.status === 'correct') fail(w, `${what} was accepted`);
          else if (re && !re.test(msgs(r))) fail(w, `${what} got “${msgs(r)}”`);
        };
        if (A.dg !== A.g) not({ dg: A.g }, /itself/, 'g for g\'');
        if (roots.length) {
          not({ roots: 'none' }, /solution/, 'none for the roots');
          not({ roots: [...roots, roots[0] + 7].map(String).join(', ') }, /isn’t \$0\$/, 'an extra root');
          if (roots.length > 1) not({ roots: String(roots[0]) }, /more solution/, 'a missing root');
        }
      }
    }
    if (topic === 'abs-steps' || topic === 'abs') {
      const last = topic === 'abs' ? p.steps[0].answer : p.steps[p.steps.length - 1].answer;
      const val = (t) => math.evaluate(t);
      checkAbs(p, where, val(last.max), val(last.min));
      // f at the points named really is the max and the min
      for (const q of pts(last.maxAt)) approached(p, q, val(last.max), where, 'maximum');
      for (const q of pts(last.minAt)) approached(p, q, val(last.min), where, 'minimum');
      for (const q of pts(last.maxAt)) if (Math.abs(p.test.f(q.x, q.y) - val(last.max)) > 1e-9) fail(where, `f(${q.x}, ${q.y}) isn't the maximum`);
      for (const q of pts(last.minAt)) if (Math.abs(p.test.f(q.x, q.y) - val(last.min)) > 1e-9) fail(where, `f(${q.x}, ${q.y}) isn't the minimum`);
    }
  }
}

// x right before e is a product: xe^x
{
  const env = await import('../js/mathenv.js');
  for (const [str, want] of [['xe^x', 2 * Math.E ** 2], ['2xe^(-x)', 4 * Math.E ** -2], ['x e^x', 2 * Math.E ** 2], ['x^2e^x - xe', 4 * Math.E ** 2 - 2 * Math.E], ['x*exp(x)', 2 * Math.E ** 2], ['xye^x', 6 * Math.E ** 2]]) {
    const r = env.parseExpr(str, ['x', 'y']);
    if (r.error || Math.abs(r.node.evaluate({ x: 2, y: 3 }) - want) > 1e-9) fail(`parse ${str}`, r.error || 'the wrong value');
  }
}

console.log(failures ? `${failures} failures (${checked} steps checked)` : `All OK: ${TOPICS.length} topics × ${SEEDS} seeds, ${checked} steps checked.`);
process.exit(failures ? 1 : 0);
