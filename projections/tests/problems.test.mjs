// Checks the problems in js/problems.js, for many seeds of each kind:
//   each has the nine questions, with the ones that show an answer after the ones that ask for it;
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
const { generate, KINDS, GROUPS, FACTORS, mistakes, orthMistakes, tolerance, _ } = await import('../js/problems.js');
const { checkDraw, checkU, checkSign, checkPick, checkChange, checkNumber, checkLonger, ZERO_TOLERANCE } = await import('../js/check.js');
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
const ids = Object.values(GROUPS).flat();
const seen = { sign: new Set(), drawU: new Set(), change: new Set(), acute: new Set(), pick: new Set() };
for (const kind of KINDS) {
  for (let seed = 1000; seed < 1000 + SEEDS; seed++) {
    const where = `${kind}-${seed}`;
    const p = generate(kind, seed);
    ok(JSON.stringify(p) === JSON.stringify(generate(kind, seed)), where, 'not the same problem twice');
    const { a, b, parts } = p;
    ok(parts.length === 9 && new Set(parts.map((q) => q.id)).size === 9 && parts.every((q) => ids.includes(q.id)), where, `questions: ${parts.map((q) => q.id)}`);
    ok(_.inOrder(parts.map((q) => q.id)), where, `order: ${parts.map((q) => q.id)}`);
    texts(p.intro, where);
    // the vectors
    const t = angle(a, b);
    seen.acute.add(t < 90);
    ok((t >= 22 && t <= 68) || (t >= 112 && t <= 158), where, `angle ${t}`);
    for (const v of [a, b]) ok(len(v) >= 2.2 && len(v) <= 5.6 && Math.abs(v[0]) <= 6.3 && Math.abs(v[1]) <= 4.6, where, `vector ${v}`);
    if (kind === 'grid') ok([...a, ...b].every(Number.isInteger), where, 'not whole numbers');
    // the subject: one question of each id, and each also alone
    const one = generate(kind, seed, ['pick']);
    ok(one.parts.length === 1 && one.parts[0].id === 'pick', where, 'questions=pick');

    for (const part of parts) {
      const w = `${where} ${part.id}`;
      for (const h of [part.ask, part.solution, ...part.hints]) texts(h, w);
      ok(part.hints.length >= 1, w, 'no hints');
      for (const opts of [{}, { done: true }, { hinted: true, mine: { tail: [1, 1], tip: [1.2, -0.7] } }, { big: true, done: true }, { big: true, mine: { tail: [-2, 1], hover: [0, 0], cursor: [0, 0] } }, { mine: { cursor: [3, 2] } }]) {
        const svg = picture(p, part, opts);
        ok(!/NaN|undefined|Infinity/.test(svg), w, `picture ${JSON.stringify(opts)}`);
      }
      const reply = (res, good, why) => {
        ok(res && res.ok === good, w, `${why}: ${res?.ok} ${res?.html}`);
        if (res) texts(res.html, `${w} ${why}`);
        return res?.html ?? '';
      };

      if (part.type === 'draw') {
        const want = part.want === 'orth' ? sub(a, part.tail) : (() => {
          const [onto, of] = part.id === 'swap' ? [a, b] : [b, a];
          return scale(onto, dot(of, onto) / dot(onto, onto));
        })();
        ok(dist(want, part.vec) < 1e-9, w, 'the answer');
        if (part.want === 'orth') ok(close(dot(part.vec, b), 0, 1e-9) && dist(part.tail, scale(b, dot(a, b) / dot(b, b))) < 1e-9, w, 'orth: not perpendicular, or not from the tip of proj');
        else ok(dist(part.tail, [0, 0]) < 1e-9, w, 'proj: not from O');
        ok(close(part.tol, Math.max(0.4, 0.15 * len(part.of))), w, 'tolerance');
        ok(!/onto/.test(part.ask), w, `redundant: ${part.ask}`);
        // the student's vector, from a tail to a tip
        const draw = (v, tail = part.tail) => checkDraw(part, tail, add(tail, v));
        reply(draw(part.vec), true, 'the answer');
        for (let k = 0; k < 8; k++) {
          reply(draw(at(part.vec, (k * Math.PI) / 4, 0.95 * part.tol)), true, 'near the answer');
          reply(draw(at(part.vec, (k * Math.PI) / 4, 1.08 * part.tol)), false, 'just too far');
          // (the tail a little off, too)
          reply(draw(part.vec, at(part.tail, (k * Math.PI) / 4, 0.9 * part.tol)), true, 'tail near');
        }
        reply(draw([0, 0]), false, 'no vector');
        // the right vector from the wrong place
        const elsewhere = part.want === 'orth' ? [0, 0] : [2.5, -1.5];
        if (dist(elsewhere, part.tail) > 2 * part.tol) ok(reply(draw(part.vec, elsewhere), false, 'wrong tail').includes(part.want === 'orth' ? 'tip of' : 'starts at'), w, 'wrong tail');
        const list = part.want === 'proj' ? mistakes(part.onto, part.of) : orthMistakes(part.onto, part.of);
        const said = part.want === 'proj'
          ? { reversed: 'wrong way', swapped: 'lies along', perpendicular: 'left over', itself: 'itself', turned: 'as long as' }
          : { reversed: 'wrong way', again: 'again', back: 'proj' };
        for (const m of list) {
          ok(dist(m.tip, part.vec) >= 2 * part.tol - 1e-9, w, `${m.why} is too close to the answer`);
          for (const n of list) if (n.why !== m.why) ok(dist(m.tip, n.tip) >= 2 * part.tol - 1e-9, w, `${m.why} is too close to ${n.why}`);
          for (const r of [0, 0.6 * part.tol]) {
            const res = reply(draw(at(m.tip, 1, r)), false, m.why);
            ok(res.includes(said[m.why]), w, `${m.why}: says ${res}`);
            ok(!/projection of/.test(res), w, `redundant: ${res}`);
          }
        }
        // along the line (or for orth, perpendicular to b), too long or too short; off it
        const u = scale(part.vec, 1 / len(part.vec));
        const clear = (l) => list.every((m) => dist(m.tip, scale(u, l)) > part.tol);
        const longer = [2, 2.5, 3, 4, 5].map((k) => len(part.vec) + k * part.tol).find(clear);
        const shorter = [2, 2.5, 3, 4].map((k) => len(part.vec) - k * part.tol).find((l) => l > 0.3 && clear(l));
        if (longer) ok(reply(draw(scale(u, longer)), false, 'too long').includes('too long'), w, 'too long');
        if (shorter) ok(reply(draw(scale(u, shorter)), false, 'too short').includes('too short'), w, 'too short');
        ok(reply(draw(turn(part.vec, 30)), false, 'off the line').length > 0, w, 'off the line');
      }

      if (part.type === 'drawU') {
        seen.drawU.add(part.want);
        ok(!/starting at/.test(part.ask), w, part.ask);
        const deg = { negative: 135, zero: 90, positive: 45 }[part.want];
        // (u may start anywhere)
        const U = (v, tail = [-1.5, 2]) => checkU(part, a, tail, add(tail, v));
        reply(U(scale(turn(a, deg), 0.7)), true, 'the answer');
        reply(U(scale(turn(a, -deg), 1.3), [3, -2]), true, 'the answer, the other way');
        reply(U(scale(turn(a, deg), 0.7), [0, 0]), true, 'the answer from O');
        if (part.want === 'zero') {
          reply(U(turn(a, 90 + ZERO_TOLERANCE - 1)), true, 'nearly perpendicular');
          reply(U(turn(a, 90 + ZERO_TOLERANCE + 1)), false, 'not perpendicular enough');
          reply(U(a), false, 'along a');
        } else {
          const good = part.want === 'negative' ? 1 : -1;
          reply(U(turn(a, 90 + good * (ZERO_TOLERANCE + 1))), true, 'just enough');
          ok(reply(U(turn(a, 90 + good * (ZERO_TOLERANCE - 2))), false, 'nearly zero').includes('almost perpendicular'), w, 'nearly zero');
          reply(U(turn(a, 90 - good * 40)), false, 'the wrong sign');
        }
        reply(U([0.1, 0.1]), false, 'too short');
      }

      if (part.type === 'sign') {
        const d = dot(a, part.u);
        const want = Math.abs(d) < 1e-9 ? 'zero' : d > 0 ? 'positive' : 'negative';
        ok(part.answer === want, w, `answer ${part.answer}, not ${want}`);
        // (a right angle is marked in the picture, before and after the answer)
        for (const done of [false, true]) ok(picture(p, part, { done }).includes('class="marked"') === (want === 'zero'), w, 'the right angle mark');
        const th = angle(a, part.u);
        ok(want === 'zero' ? close(th, 90, 1e-6) : th <= 65 || th >= 115, w, `angle ${th}`);
        ok(angle(part.u, b) >= 15 && angle(part.u, b) <= 165, w, 'along b');
        seen.sign.add(want);
        for (const s of ['positive', 'negative', 'zero']) reply(checkSign(part, s), s === want, s);
      }

      if (part.type === 'pick') {
        const right = part.cands.find((c) => c.name === part.answer);
        ok(dist(right.tip, scale(b, dot(a, b) / dot(b, b))) < 1e-9, w, 'the answer is not proj_b a');
        ok(part.cands.length === 3 && new Set(part.cands.map((c) => c.why)).size === 3, w, 'candidates');
        for (const c of part.cands) reply(checkPick(part, c.name), c === right, c.why);
        seen.pick.add(part.answer);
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
        ok(Math.abs(Math.abs(dot(a, b)) / len(b) - Math.abs(dot(a, b)) / len(a)) > 0.3, w, 'too close to tell');
        for (const x of ['ontob', 'ontoa']) reply(checkLonger(part, x), x === want, x);
      }
    }
  }
}
// (every kind of answer comes up)
ok(seen.sign.size === 3 && seen.drawU.size === 3 && seen.acute.size === 2 && seen.pick.size === 3, 'variety', JSON.stringify({ sign: [...seen.sign], drawU: [...seen.drawU], acute: [...seen.acute], pick: [...seen.pick] }));
ok(seen.change.size >= 8, 'variety', `changes: ${[...seen.change]}`);
ok(tolerance([1, 0]) === 0.4, 'tolerance', 'at least 0.4');

console.log(`${checked} checks, ${failures} failures`);
process.exit(failures ? 1 : 0);
