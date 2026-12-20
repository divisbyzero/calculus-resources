// Checks the problems in js/problems.js on every kind of map, for many seeds:
//   each has the same 11 questions, in an order that varies;
//   every answer agrees with the temperature or height itself, worked out from its values alone
//   (not from the derivatives that the generator uses), and is clear: no borderline cases;
//   the contours and their numbers are right, at both label sizes, and the numbers don't overlap
//   each other, the named points or the vectors;
//   right answers are accepted, wrong ones are turned away with a reason, and a click near a
//   maximum, minimum or saddle point counts;
//   on a topographic map with lakes, the water is level and the ground under it is lower, the lines under it
//   are the blue ones, and one of the points is under it;
//   (a saddle may go unmarked next to a top or a bottom that pokes less than 0.1 past the next contour: a speck)
//   a problem code always gives the same problem, and all the LaTeX renders.
// Run from the repo:  node gradients/tests/problems.test.mjs
import { createRequire } from 'node:module';
const katex = createRequire(import.meta.url)('../vendor/katex/katex.min.js');
const { generate, LOOKS, MAP_KINDS, SIZES, ARROW } = await import('../js/problems.js');
const { checkArrow, checkSteeper, checkSign, checkPoint } = await import('../js/check.js');
const { baseMap, mark, solutionMarks, answers } = await import('../js/draw.js');
const { W, H, inside } = await import('../js/field.js');

const SEEDS = +(process.argv[2] || 200);
const ONLY = process.argv[3]?.split(','); // (some kinds only, such as: node tests/problems.test.mjs 200 lake,coast)
let failures = 0;
let checked = 0;
const ok = (cond, where, m) => {
  checked++;
  if (!cond && ++failures < 60) console.log(`FAIL ${where}: ${m}`);
};
function texts(html, where) {
  ok(!/undefined|NaN|\[object/.test(html), where, `bad text: ${html}`);
  ok((html.match(/\$/g) || []).length % 2 === 0, where, `unpaired $: ${html}`);
  for (const [, t] of html.matchAll(/\$([^$]+)\$/g)) {
    try {
      katex.renderToString(t, { throwOnError: true, strict: 'error' });
    } catch (e) {
      ok(false, where, `${t}: ${e.message}`);
    }
  }
}

// from values only
const slope = (F, m, [dx, dy], h = 0.5) => (F.value(m.x + h * dx, m.y + h * dy) - F.value(m.x - h * dx, m.y - h * dy)) / (2 * h);
function steepest(F, m) {
  let best = [-Infinity, 0];
  for (let a = 0; a < 360; a += 0.5) {
    const s = slope(F, m, [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)]);
    if (s > best[0]) best = [s, a];
  }
  return { rate: best[0], angle: best[1] };
}
// how the values on a small circle compare with the center: the number of changes between up and down
function around(F, c) {
  const s = Array.from({ length: 72 }, (_, i) => Math.sign(F.value(c.x + 5 * Math.cos((i * Math.PI) / 36), c.y + 5 * Math.sin((i * Math.PI) / 36)) - F.value(c.x, c.y)));
  const changes = s.filter((v, i) => v !== s[(i + 1) % 72]).length;
  return changes === 0 ? (s[0] > 0 ? 'min' : 'max') : changes === 4 ? 'saddle' : 'none';
}

const counts = {};
const count = (k) => (counts[k] = (counts[k] || 0) + 1);

const firsts = {};
const looks = {};
for (const kind of MAP_KINDS.filter((k) => !ONLY || ONLY.includes(k))) {
  for (let seed = 1000; seed < 1000 + SEEDS; seed++) {
    const at = `${kind}-${seed}`;
    const p = generate(kind, seed);
    const { F, map, words } = p;
    if (seed < 1006) {
      const q = generate(kind, seed);
      ok(JSON.stringify([p.marks, p.map, p.parts, p.intro]) === JSON.stringify([q.marks, q.map, q.parts, q.intro]), at, 'not the same twice');
    }
    texts(p.intro, at);
    (looks[kind] ??= new Set()).add(p.look);

    // the map
    if (F.depth) {
      ok(map.levels[0].level === 0, at, 'no shoreline');
      for (const m of p.marks) ok(F.value(m.x, m.y) > 5, at, `${m.id} is on land`);
      for (const c of map.crit) ok(F.value(c.x, c.y) > 0, at, 'a critical point on land');
      const land = Array.from({ length: 3010 }, (_, k) => [(k % 70) * 10 + 5, Math.floor(k / 70) * 10 + 5]).filter(([x, y]) => F.value(x, y) < 0);
      ok(land.length > 100, at, 'no land');
      for (const want of ['max', 'min', 'saddle']) for (const [x, y] of land) if (map.crit.every((c) => Math.hypot(c.x - x, c.y - y) > 27)) ok(checkPoint({ type: 'point', want, solution: '' }, F, map.crit, { x, y }, 26, words).html.includes('on land'), at, 'a click on land');
    }
    if (kind === 'topolake') {
      const { lakes, shore, lakeAt, gap } = p.water;
      ok(lakes.length > 0 && shore.lines.length > 0, at, 'no lake');
      ok(p.marks.some((m) => lakeAt(m.x, m.y) > F.value(m.x, m.y)), at, 'no point under the water');
      for (const m of p.marks) ok(gap(m.x, m.y) > 13, at, `${m.id} is at a shore`);
      for (const l of shore.lines) for (const [x, y] of l.pts) ok(lakes.some((q) => Math.abs(F.value(x, y) - q.level) < 1.2), at, `a shore at ${F.value(x, y)}`);
      for (let x = 2.5; x < W; x += 12.5) for (let y = 2.5; y < H; y += 12.5) if (lakeAt(x, y) > 0) ok(F.value(x, y) < lakeAt(x, y) + 0.01, at, 'ground above the water');
      for (const l of map.levels) for (const line of l.lines) {
        const wet = line.pts.filter(([x, y]) => lakeAt(x, y) > l.level).length / line.pts.length;
        ok(line.under ? wet > 0.9 : wet < 0.1, at, `contour ${l.level} is ${wet} under water`);
      }
      ok(!('rivers' in p.water), at, 'there are rivers');
    } else ok(!p.water && map.levels.every((l) => l.lines.every((n) => !n.under)), at, 'water');
    for (const l of map.levels) for (const line of l.lines) for (const [x, y] of line.pts) ok(Math.abs(F.value(x, y) - l.level) < 0.12 * F.step, at, `contour ${l.level} passes through ${F.value(x, y)}`);
    for (const [size, fs] of Object.entries(SIZES)) {
      const ls = map.labels[size];
      ls.forEach((l, i) => {
        ok(Math.abs(F.value(l.x, l.y) - l.level) < 0.2 * F.step, at, `label ${l.level} at ${F.value(l.x, l.y)}`);
        ok(Math.abs(l.angle) <= 90.5, at, `label upside down: ${l.angle}`);
        for (const o of ls.slice(0, i)) ok(Math.hypot(l.x - o.x, l.y - o.y) > fs * 1.4, at, `${size} labels overlap`);
        for (const m of p.marks) ok(Math.hypot(l.x - m.x, l.y - m.y) > 14, at, `${size} label on ${m.id}`);
      });
    }
    for (const big of [true, false]) ok(!/NaN|undefined/.test(baseMap(p, big) + p.marks.map((m) => mark(m, big)).join('') + p.parts.map((q) => solutionMarks(p, q, big)).join('')), at, 'bad drawing');

    ok(new Set(p.marks.map((m) => m.id)).size === p.marks.length, at, 'two points with one name');
    for (const m of p.marks) ok(!m.name || m.name[0] === m.id, at, `${m.name} is called ${m.id}`);
    const what = (q) => (q.zero ? 'draw zero' : q.type === 'arrow' ? 'draw gradient' : q.type === 'sign' ? (q.vec ? `D_${q.answer === 'zero' ? 'zero' : 'sign'}` : q.dir[0] ? 'd/dx' : 'd/dy') : q.want || 'compare');
    ok(p.parts.map(what).sort().join() === ['draw gradient', 'draw gradient', 'compare', 'draw zero', 'd/dx', 'd/dy', 'D_sign', 'D_zero', 'max', 'min', 'saddle'].sort().join(), at, `questions: ${p.parts.map(what)}`);
    firsts[what(p.parts[0])] = (firsts[what(p.parts[0])] || 0) + 1;

    for (const part of p.parts) {
      count(`${part.type} ${part.zero ? 'zero' : part.type === 'steeper' ? (part.less ? 'smaller' : 'greater') : ''}${part.type === 'sign' ? part.answer : part.want || ''}`);
      for (const t of [part.ask, part.solution, part.print ?? part.ask, part.key, ...part.hints]) texts(t, at);
      ok(!/drag|[Cc]lick|button/.test(part.print ?? part.ask), at, `on paper: ${part.print ?? part.ask}`);
      ok(part.hints.length === 2, at, 'hints');
      const right = (res) => ok(res.ok, at, `${part.type}: right answer turned away`);
      const wrong = (res, what) => {
        ok(!res.ok, at, `${part.type}: ${what} accepted`);
        texts(res.html, at);
      };
      if (part.type === 'arrow') {
        const level = Math.round(F.value(part.at.x, part.at.y) / F.step) * F.step;
        ok(Math.abs(F.value(part.at.x, part.at.y) - level) < 0.001, at, `${part.at.id} isn't on a contour`);
        // a vector with its tip back on the contour through the point, as it's drawn on the map
        if (part.zero) for (const l of map.levels.find((q) => q.level === level).lines) {
          if (!l.pts.some(([x, y]) => Math.hypot(x - part.at.x, y - part.at.y) < 6)) continue;
          for (const [x, y] of l.pts) {
            const d = Math.hypot(x - part.at.x, y - part.at.y);
            if (d > 0.85 * ARROW && d < 1.2 * ARROW) wrong(checkArrow(part, Math.atan2(y - part.at.y, x - part.at.x), words), `tip back on the curve, ${d} away`);
          }
        }
      }
      if (part.zero) {
        // the directions in which the values don't change, from the values alone
        const { rate } = steepest(F, part.at);
        for (let a = 0; a < 360; a += 5) {
          const t = (a * Math.PI) / 180;
          const share = Math.abs(slope(F, part.at, [Math.cos(t), Math.sin(t)])) / rate;
          if (share < 0.22) right(checkArrow(part, t, words));
          if (share > 0.3) wrong(checkArrow(part, t, words), `a rate of change of ${share}`);
        }
      } else if (part.type === 'arrow') {
        // aiming at a maximum is never right, even by a hand that's off by 12°
        for (const c of map.crit) if (c.type === 'max') for (const d of [0, -12, 12]) wrong(checkArrow(part, Math.atan2(c.y - part.at.y, c.x - part.at.x) + (d * Math.PI) / 180, words), 'aiming at a maximum');
        const s = steepest(F, part.at);
        const rad = (a) => (a * Math.PI) / 180;
        for (const d of [0, 14, -14]) right(checkArrow(part, rad(s.angle + d), words));
        for (const d of [16, -16, 30, -30, 60, 90, -90, 130, 180, 200]) wrong(checkArrow(part, rad(s.angle + d), words), `${d}° off`);
      }
      if (part.type === 'steeper') {
        const [a, b] = [part.a, part.b].map((m) => steepest(F, m).rate);
        ok(Math.max(a, b) / Math.min(a, b) > 2.1, at, `too close: ${a}, ${b}`);
        ok(Math.abs(Math.max(a, b) / Math.min(a, b) - part.ratio) < 0.05 * part.ratio, at, 'ratio');
        ok(part.ask.includes(part.less ? '<b>smaller</b>' : '<b>greater</b>'), at, 'greater or smaller');
        const id = (a > b !== part.less ? part.a : part.b).id;
        right(checkSteeper(part, id, words));
        wrong(checkSteeper(part, (a > b !== part.less ? part.b : part.a).id, words), 'the other point');
      }
      if (part.type === 'sign') {
        const share = slope(F, part.at, part.dir) / steepest(F, part.at).rate;
        const s = Math.abs(share) < 0.02 ? 'zero' : share > 0 ? 'positive' : 'negative';
        ok(s === 'zero' || Math.abs(share) > 0.55, at, `borderline sign: ${share}`);
        ok(Math.abs(Math.hypot(...part.dir) - 1) < 1e-9, at, 'not a unit vector');
        for (const v of ['positive', 'negative', 'zero']) v === s ? right(checkSign(part, v, words)) : wrong(checkSign(part, v, words), v);
      }
      if (part.type === 'point') {
        const check = (x, y) => checkPoint(part, F, map.crit, { x, y }, 26, words);
        const clear = map.crit.filter((c) => c.clear && c.type === part.want);
        ok(clear.length > 0, at, `no clear ${part.want}`);
        for (const c of clear) {
          ok(around(F, c) === part.want, at, `${part.want} looks like ${around(F, c)}`);
          right(check(c.x, c.y));
          for (const [dx, dy] of [[17, 17], [-17, 17], [24, 0], [0, -24]]) right(check(c.x + dx, c.y + dy));
          if (c.type === 'saddle') ok(slope(F, c, [Math.cos(c.up), Math.sin(c.up)], 6) ** 2 < 1e-2 && F.value(c.x + 12 * Math.cos(c.up), c.y + 12 * Math.sin(c.up)) > F.value(c.x, c.y) && F.value(c.x - 12 * Math.sin(c.up), c.y + 12 * Math.cos(c.up)) < F.value(c.x, c.y), at, 'saddle directions');
        }
        // every point that the solution marks is right, and any it leaves out is too slight for the contours
        // to show: a saddle next to a top or bottom of nearly the same value, with no contour between
        // (or one at the edge of the map)
        for (const c of answers(p, part)) {
          right(check(c.x, c.y));
          ok(around(F, c) === part.want, at, `marked ${part.want} looks like ${around(F, c)}`);
        }
        if (part.want === 'saddle') for (const c of map.crit) if (c.type === 'saddle' && !answers(p, part).includes(c) && inside(c.x, c.y, 25)) ok(map.crit.some((o) => o.type !== 'saddle' && [0, 0.1].some((t) => Math.floor((o.v - t * Math.sign(o.v - c.v)) / F.step) === Math.floor(c.v / F.step))), at, `unmarked saddle at ${c.x}, ${c.y}`);
        for (const c of map.crit) if (c.clear && c.type !== part.want && !map.crit.some((o) => o.type === part.want && Math.hypot(o.x - c.x, o.y - c.y) < 80)) wrong(check(c.x, c.y), `a ${c.type}`);
        // places far from every critical point
        for (let x = 30; x < W; x += 80) for (let y = 30; y < H; y += 80) if (map.crit.every((c) => Math.hypot(c.x - x, c.y - y) > 80)) wrong(check(x, y), 'an ordinary point');
      }
    }
  }
}
console.log(Object.entries(counts).sort().map(([k, n]) => `${k}: ${n}`).join(', '));
if (SEEDS >= 40) for (const kind of MAP_KINDS.filter((k) => !ONLY || ONLY.includes(k))) ok(looks[kind].size === LOOKS[kind].length, kind, `looks: ${[...looks[kind]]}`);
ok(Object.keys(firsts).length === 10, 'order', `first questions: ${Object.keys(firsts)}`);
console.log(`${checked} checks, ${failures} failures`);
process.exit(failures ? 1 : 0);
