// Checks the problems in js/problems.js, for many seeds of each kind:
//   each type of question comes out for each kind that has it;
//   the vectors make clear questions: no borderline angles, no short projections, and every likely mistake in
//   drawing a projection ends far from the right answer;
//   every answer agrees with one worked out here from the vectors alone;
//   right answers are accepted, with some room, and wrong ones are turned away, each likely mistake with its
//   own reason;
//   typed numbers are read right; a problem code always gives the same problem; all the LaTeX renders, and
//   every picture draws.
// Run from the repo:  node projections/tests/problems.test.mjs [seeds]
import { createRequire } from 'node:module';
const katex = createRequire(import.meta.url)('../vendor/katex/katex.min.js');
const { generate, KINDS, TYPES, MODES, GROUPS, FACTORS, PROJ, ORTH, mistakes, orthMistakes, tolerance, _ } = await import('../js/problems.js');
const { checkDraw, checkSign, checkWhich, checkPick, checkChange, checkNumber, checkVector, checkLonger } = await import('../js/check.js');
const { picture } = await import('../js/draw.js');
const { parseNumber } = await import('../js/parse.js');
const { add, sub, scale, dot, len, dist, angle } = await import('../js/vec.js');

const SEEDS = +(process.argv[2] || 300);
let failures = 0;
let checked = 0;
const ok = (cond, where, m) => {
  checked++;
  if (!cond && ++failures < 60) console.log(`FAIL ${where}: ${m}`);
};
const close = (x, y, e = 1e-9) => Math.abs(x - y) <= e;

// the text and its math, as the page renders it
function texts(html, where) {
  ok(typeof html === 'string' && html.length > 0, where, 'no text');
  ok(!/undefined|NaN|null|\[object/.test(html), where, `bad text: ${html}`);
  ok(html.split('$').length % 2 === 1, where, `unbalanced $: ${html}`);
  for (const m of html.matchAll(/\$\$([^$]+)\$\$|\$([^$]+)\$/g)) {
    try {
      katex.renderToString(m[1] ?? m[2], { throwOnError: true });
    } catch (e) {
      ok(false, where, `KaTeX: ${e.message} in ${m[0]}`);
    }
  }
}
const at = (v, t, r) => add(v, [r * Math.cos(t), r * Math.sin(t)]);
const turn = (v, deg) => {
  const t = (deg * Math.PI) / 180;
  return [v[0] * Math.cos(t) - v[1] * Math.sin(t), v[0] * Math.sin(t) + v[1] * Math.cos(t)];
};

// ---------- typed numbers ----------
for (const [text, want] of [
  ['2.24', 2.24], ['-1.5', -1.5], ['−1.5', -1.5], ['7/sqrt(5)', 7 / Math.sqrt(5)], ['7/√5', 7 / Math.sqrt(5)], ['-3/sqrt(10)', -3 / Math.sqrt(10)],
  ['2sqrt(5)/5', (2 * Math.sqrt(5)) / 5], ['2√5/5', (2 * Math.sqrt(5)) / 5], ['7/(2*sqrt(2))', 7 / (2 * Math.sqrt(2))], ['sqrt(20)', Math.sqrt(20)],
  ['(1+2)/3', 1], ['1.5^2', 2.25], ['.5', 0.5], [' 3 ', 3], ['-√2', -Math.sqrt(2)], ['7 / sqrt 5', 7 / Math.sqrt(5)],
]) ok(close(parseNumber(text), want, 1e-12), `parse ${text}`, `${parseNumber(text)} ≠ ${want}`);
for (const text of ['', 'abc', '2+', '(3', 'sqrt()', '1/0', '2..5', 'x']) ok(parseNumber(text) === null, `parse ${text}`, `read as ${parseNumber(text)}`);

// ---------- the problems ----------
ok(Object.values(GROUPS).flat().sort().join() === [...new Set(Object.values(TYPES).flat())].sort().join(), 'groups', 'each type is in one group');
for (const { kind, types } of Object.values(MODES)) ok(types.length && types.every((t) => TYPES[kind].includes(t)), 'modes', types.join());
const seen = { sign: new Set(), which: new Set(), change: new Set(), pick: new Set(), draw: new Set() };
for (const kind of KINDS) for (const type of TYPES[kind]) {
  for (let seed = 1000; seed < 1000 + SEEDS; seed++) {
    const w = `${kind}-${type}-${seed}`;
    const p = generate(kind, type, seed);
    ok(JSON.stringify(p) === JSON.stringify(generate(kind, type, seed)), w, 'not the same problem twice');
    const { a, b, part } = p;
    ok(part.type === type, w, `type ${part.type}`);
    texts(p.intro, w);
    // the vectors
    const all = type === 'which' ? [a, ...part.cands.map((c) => c.tip)] : [a, b];
    for (const v of all) ok(len(v) >= 2.2 && len(v) <= 5.6 && Math.abs(v[0]) <= 6.3 && Math.abs(v[1]) <= 4.6, w, `vector ${v}`);
    if (kind === 'grid') ok(all.flat().every(Number.isInteger), w, 'not whole numbers');
    if (b) {
      const t = angle(a, b);
      ok((t >= 22 && t <= 68) || (t >= 112 && t <= 158) || (type === 'sign' && close(t, 90, 1e-6)), w, `angle ${t}`);
    } else ok(type === 'which', w, 'no b');
    if (!part.steps) texts(part.ask, w);
    for (const q of part.steps ?? [part]) {
      for (const h of [q.ask, q.solution, ...q.hints]) texts(h, w);
      ok(q.hints.length >= 1, w, 'no hints');
    }
    for (const opts of [{}, { done: true }, { hinted: true, mine: { tail: [1, 1], tip: [1.2, -0.7] } }, { big: true, done: true }, { big: true, mine: { tail: [-2, 1], hover: [0, 0], cursor: [0, 0] } }, { mine: { cursor: [3, 2] } }, ...(part.steps ? [{ step: 1, hinted: true }] : [])]) {
      const svg = picture(p, part, opts);
      ok(!/NaN|undefined|Infinity/.test(svg), w, `picture ${JSON.stringify(opts)}`);
      ok(svg.lastIndexOf('class="origin"') > svg.lastIndexOf('class="vec'), w, 'O is under a vector');
    }
    const reply = (res, good, why) => {
      ok(res && res.ok === good, w, `${why}: ${res?.ok} ${res?.html}`);
      if (res) texts(res.html, `${w} ${why}`);
      return res?.html ?? '';
    };

    const [onto, of] = part.steps?.[0].ask === `Draw $${PROJ('a', 'b')}.$` ? [a, b] : [b, a];
    if (type === 'draw') {
      ok(part.steps.map((q) => q.want).join() === 'proj,orth', w, 'the steps');
      seen.draw.add(onto === a);
    }
    if (type === 'vector') {
      const [n, m] = part.steps[0].names;
      const [u, v] = n === 'b' ? [b, a] : [a, b];
      const shadow = scale(u, dot(u, v) / dot(u, u));
      const left = sub(v, shadow);
      ok(part.steps.map((q) => q.want).join() === 'proj,orth', w, 'the steps');
      const other = scale(v, dot(u, v) / dot(v, v));
      const wrong = [
        [[other, 'multiple of'], [scale(shadow, -1), 'wrong sign'], [left, 'left over'], [scale(u, dot(u, v)), 'still need'], [scale(u, dot(u, v) / len(u)), 'You divided by'], [scale(u, dot(u, v) / dot(v, v)), 'You divided by'], [scale(shadow, 1.3), 'not the right one'], [[shadow[0], shadow[1] + 0.5], 'first'], [[shadow[0] + 0.5, shadow[1]], 'second']],
        [[scale(left, -1), 'other way around'], [add(v, shadow), 'Subtract instead'], [shadow, 'again'], [sub(u, shadow), 'Start with'], [[left[0], left[1] + 0.5], 'first']],
      ];
      part.steps.forEach((q, i) => {
        const right = i ? left : shadow;
        ok(dist(q.vec, right) < 1e-9 && q.ask.includes(i ? ORTH(n, m) : PROJ(n, m)), w, 'the answer');
        reply(checkVector(q, right), true, 'exact');
        reply(checkVector(q, right.map((x) => +x.toFixed(2))), true, 'two places');
        reply(checkVector(q, [right[0], null]), false, 'not a number');
        reply(checkVector(q, [right[0] + 0.02, right[1] - 0.02]), false, 'off by 0.02');
        // (two mistakes, or a mistake and a coordinate that is right by chance, may come to the same thing)
        for (const [v2, says] of wrong[i]) if (dist(v2, right) > 0.02) {
          const same = wrong[i].some(([x, s]) => s !== says && dist(x, v2) < 0.02);
          const html = reply(checkVector(q, v2), false, says);
          ok(same || html.includes(says) || (says === 'not the right one' && html.includes('coordinate')), w, `${says}: says ${html}`);
        }
        // the coordinates in the solution, read back
        const last = [...q.solution.matchAll(/\\langle (-?[\d.]+), (-?[\d.]+) \\rangle/g)].pop();
        ok(last && dist([+last[1], +last[2]], right) < 0.01, w, `the solution: ${q.solution}`);
      });
    }

    if (type === 'draw') for (const step of part.steps) {
      const shadow = scale(onto, dot(of, onto) / dot(onto, onto));
      const want = step.want === 'orth' ? sub(of, shadow) : shadow;
      ok(dist(want, step.vec) < 1e-9, w, 'the answer');
      if (step.want === 'orth') ok(close(dot(step.vec, onto), 0, 1e-9) && dist(step.tail, shadow) < 1e-9, w, 'orth: not perpendicular, or not from the tip of proj');
      else ok(dist(step.tail, [0, 0]) < 1e-9, w, 'proj: not from O');
      ok(close(step.tol, Math.max(0.4, 0.15 * len(step.of))), w, 'tolerance');
      ok(!/onto/.test(step.ask), w, `redundant: ${step.ask}`);
      // the student's vector, from a tail to a tip
      const draw = (v, tail = step.tail) => checkDraw(step, tail, add(tail, v));
      reply(draw(step.vec), true, 'the answer');
      for (let k = 0; k < 8; k++) {
        reply(draw(at(step.vec, (k * Math.PI) / 4, 0.95 * step.tol)), true, 'near the answer');
        reply(draw(at(step.vec, (k * Math.PI) / 4, 1.08 * step.tol)), false, 'just too far');
        // (the tail a little off, too)
        reply(draw(step.vec, at(step.tail, (k * Math.PI) / 4, 0.9 * step.tol)), true, 'tail near');
      }
      reply(draw([0, 0]), false, 'no vector');
      // the right vector from the wrong place
      const elsewhere = step.want === 'orth' ? [0, 0] : [2.5, -1.5];
      if (dist(elsewhere, step.tail) > 2 * step.tol) ok(reply(draw(step.vec, elsewhere), false, 'wrong tail').includes(step.want === 'orth' ? 'tip of' : 'starts at'), w, 'wrong tail');
      const list = step.want === 'proj' ? mistakes(step.onto, step.of) : orthMistakes(step.onto, step.of);
      const said = step.want === 'proj'
        ? { reversed: 'wrong way', swapped: 'lies along', perpendicular: 'left over', itself: 'itself', turned: 'as long as' }
        : { reversed: 'wrong way', again: 'again', back: 'proj' };
      for (const m of list) {
        ok(dist(m.tip, step.vec) >= 2 * step.tol - 1e-9, w, `${m.why} is too close to the answer`);
        for (const n of list) if (n.why !== m.why) ok(dist(m.tip, n.tip) >= 2 * step.tol - 1e-9, w, `${m.why} is too close to ${n.why}`);
        for (const r of [0, 0.6 * step.tol]) {
          const res = reply(draw(at(m.tip, 1, r)), false, m.why);
          ok(res.includes(said[m.why]), w, `${m.why}: says ${res}`);
          ok(!/projection of/.test(res), w, `redundant: ${res}`);
        }
      }
      // along the line (or for orth, perpendicular to b), too long or too short; off it
      const u = scale(step.vec, 1 / len(step.vec));
      const clear = (l) => list.every((m) => dist(m.tip, scale(u, l)) > step.tol);
      const longer = [2, 2.5, 3, 4, 5].map((k) => len(step.vec) + k * step.tol).find(clear);
      const shorter = [2, 2.5, 3, 4].map((k) => len(step.vec) - k * step.tol).find((l) => l > 0.3 && clear(l));
      if (longer) ok(reply(draw(scale(u, longer)), false, 'too long').includes('too long'), w, 'too long');
      if (shorter) ok(reply(draw(scale(u, shorter)), false, 'too short').includes('too short'), w, 'too short');
      ok(reply(draw(turn(step.vec, 30)), false, 'off the line').length > 0, w, 'off the line');
    }

    if (part.type === 'sign') {
      const want = Math.abs(dot(a, b)) < 1e-9 ? 'zero' : dot(a, b) > 0 ? 'positive' : 'negative';
      // (a right angle is marked in the picture, before and after the answer)
      for (const done of [false, true]) ok(picture(p, part, { done }).includes('class="marked"') === (want === 'zero'), w, 'the right angle mark');
      ok(part.answer === want, w, `answer ${part.answer}, not ${want}`);
      seen.sign.add(want);
      for (const s of ['positive', 'negative', 'zero']) reply(checkSign(part, s), s === want, s);
    }

    if (part.type === 'which') {
      const signs = part.cands.map(({ tip }) => (Math.abs(dot(a, tip)) < 1e-9 ? 'zero' : dot(a, tip) > 0 ? 'positive' : 'negative'));
      ok(new Set(signs).size === 3, w, `signs ${signs}`);
      seen.which.add(part.want);
      part.cands.forEach((c, i) => reply(checkWhich(part, c.name), signs[i] === part.want, c.name));
    }

    if (part.type === 'pick') {
      const right = part.cands.find((c) => c.name === part.answer);
      const [n, m] = part.names;
      const [u, v] = n === 'b' ? [b, a] : [a, b];
      const shadow = scale(u, dot(u, v) / dot(u, u));
      ok(part.ask.includes(part.target === 'proj' ? PROJ(n, m) : ORTH(n, m)), w, 'asks for something else');
      ok(dist(right.tip, part.target === 'proj' ? shadow : sub(v, shadow)) < 1e-9, w, 'the wrong answer');
      ok(part.cands.length === 3 && new Set(part.cands.map((c) => c.why)).size === 3, w, 'candidates');
      for (const c of part.cands) reply(checkPick(part, c.name), c === right, c.why);
      seen.pick.add(`${part.target} ${n}`);
    }

    if (part.type === 'change') {
      const v = part.which === 'a' ? [scale(a, part.k), b] : [a, scale(b, part.k)];
      const [before, after] = part.target === 'proj'
        ? [scale(b, dot(a, b) / dot(b, b)), scale(v[1], dot(v[0], v[1]) / dot(v[1], v[1]))]
        : [[dot(a, b) / len(b), 0], [dot(v[0], v[1]) / len(v[1]), 0]];
      const f = FACTORS.find((x) => dist(after, scale(before, +x)) < 1e-9);
      ok(part.answer === f, w, `answer ${part.answer}, not ${f}`);
      seen.change.add(`${part.target} ${part.which} ${part.answer}`);
      const shown = scale(part.which === 'a' ? a : b, part.k);
      ok(Math.abs(shown[0]) <= 7.2 && Math.abs(shown[1]) <= 4.9, w, `the replaced vector ${shown} is off the picture`);
      for (const x of FACTORS) reply(checkChange(part, x), x === f, x);
    }

    if (part.type === 'number') {
      const [u, v] = part.onto === 'b' ? [b, a] : [a, b];
      const want = dot(u, v) / len(u);
      ok(close(part.value, want), w, 'the value');
      reply(checkNumber(part, +want.toFixed(2)), true, 'two places');
      reply(checkNumber(part, want), true, 'exact');
      const ex = part.solution.match(/= (-?)\\frac\{(\d+)\}\{(\d*)\\sqrt\{(\d+)\}\}/);
      if (ex) ok(close(parseNumber(`${ex[1]}${ex[2]}/(${ex[3] || 1}*sqrt(${ex[4]}))`), want, 1e-9), w, `the exact value in the solution: ${ex[0]}`);
      reply(checkNumber(part, null), false, 'not a number');
      reply(checkNumber(part, want + 0.02), false, 'off by 0.02');
      if (!close(dot(u, v), want, 0.02)) ok(reply(checkNumber(part, dot(u, v)), false, 'the dot product').includes('Divide'), w, 'the dot product');
      if (!close(-want, want, 0.02)) ok(reply(checkNumber(part, -want), false, 'the sign').includes('sign'), w, 'the sign');
    }

    if (part.type === 'longer') {
      const want = len(a) > len(b) ? 'ontob' : 'ontoa';
      ok(part.answer === want, w, 'the answer');
      ok(Math.abs(Math.abs(dot(a, b)) / len(b) - Math.abs(dot(a, b)) / len(a)) >= 1, w, 'projections too close to tell');
      ok(Math.max(len(a), len(b)) >= 1.5 * Math.min(len(a), len(b)), w, 'lengths too close to tell');
      for (const x of ['ontob', 'ontoa']) reply(checkLonger(part, x), x === want, x);
    }
  }
}
// (every kind of answer comes up)
ok(seen.sign.size === 3 && seen.which.size === 3 && seen.pick.size === 4 && seen.draw.size === 2, 'variety', JSON.stringify(Object.entries(seen).map(([k, v]) => [k, [...v]])));
ok(seen.change.size >= 8, 'variety', `changes: ${[...seen.change]}`);
ok(tolerance([1, 0]) === 0.4, 'tolerance', 'at least 0.4');

console.log(`${checked} checks, ${failures} failures`);
process.exit(failures ? 1 : 0);
