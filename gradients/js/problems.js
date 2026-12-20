// The problems. generate(topic, kind, seed) makes a map and the questions about it; the same seed
// always gives the same problem. Random maps are made until one passes every test that its questions
// need, so that each question has one clear answer (see field.js and contours.js for the tests).
//
// A problem is { topic, kind, F, map, marks, intro, parts }:
//   F      the field (field.js); map = { levels, lo, hi, crit, labels: { big, normal } }
//   marks  the named points, { id, name, x, y, ... }
// and each part is
//   { type, title, ask, marks: [ids shown], hints, solution, ... }, where type is
//   'arrow'   draw ∇f at a point: { at, tops: the directions of the maxima, a common wrong answer },
//             or (zero: true) a direction in which D_u f = 0: { at, chords: the directions in which the tip
//             of the vector would be back on the level curve, a common wrong answer }
//   'steeper' click the point where |∇f| is greater: { a, b, answer, ratio }
//   'sign'    the sign of a rate of change: { at, dir: [dx, dy], vec: 'u' | null, answer }
//   'point'   click a maximum, minimum or saddle: { want }
// The text is HTML with $…$ for math.
import { makeRng } from './rng.js';
import { W, H, makeField, criticalPoints, isClear, spot, inside, inCorner } from './field.js';
import { allContours, placeLabels, labeledAround, labeledNear, isSeen } from './contours.js';
import { CITIES } from './us.js';

export const TOPICS = ['gradient', 'steeper', 'partial', 'directional', 'zero', 'critical', 'set', 'mixed'];
const SINGLE = ['gradient', 'steeper', 'partial', 'directional', 'zero', 'critical'];
export const MAP_KINDS = ['temp', 'topo'];

// Part of each problem's seed. Don't change these numbers: a code would then open another problem.
const SALT = { gradient: 1, steeper: 2, partial: 3, directional: 4, critical: 5, set: 6, mixed: 7, zero: 8 };
const KIND_SALT = { temp: 0, topo: 1 };

export const SIZES = { normal: 13, big: 21 }; // the labels' type, on a wide map and on a phone
export const VECTOR = 46; // the length of a unit vector on the map
export const ARROW = 110; // and of a vector that the student draws

const deg = (a) => (a * Math.PI) / 180;
const far = (a, b, d = 105) => Math.hypot(a.x - b.x, a.y - b.y) > d;

// The compass direction of a vector on the map (y down).
const COMPASS = ['east', 'southeast', 'south', 'southwest', 'west', 'northwest', 'north', 'northeast'];
export const compass = (dx, dy) => COMPASS[(Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8];

// ---------- the words ----------

const names = (kind) => (kind === 'temp' ? { f: 'T', value: 'temperature', higher: 'warmer', lower: 'colder', up: 'warms up', down: 'cools down' } : { f: 'h', value: 'height', higher: 'higher', lower: 'lower', up: 'goes up', down: 'goes down' });
const at = (m) => `(x_${m.id}, y_${m.id})`;
const named$ = (m) => `$${'{'}${m.id} = ${at(m)}}$`; // (the braces keep it on one line)
const list = (xs, sep = ', ') => (xs.length < 3 ? xs.join(' and ') : `${xs.slice(0, -1).join(sep)}${sep}and ${xs[xs.length - 1]}`);

const PART = {
  arrow(kind, m, crit) {
    const n = names(kind);
    return {
      type: 'arrow', at: m, tops: crit.filter((c) => c.type === 'max').map((c) => Math.atan2(c.y - m.y, c.x - m.x)), marks: [m.id], title: `The gradient at ${m.id}`,
      ask: `Draw the gradient vector $\\nabla ${n.f}${at(m)}$ at $${m.id}$: drag from $${m.id}$ in its direction. Only the direction matters, not the length.`,
      hints: ['How does the gradient vector at a point meet the level curve through that point?', `It is perpendicular to the level curve, and it points toward ${n.higher} values. Read the numbers on the contours on each side of $${m.id}$.`],
      solution: `$\\nabla ${n.f}${at(m)}$ is perpendicular to the level curve through $${m.id}$ (dashed) and points toward ${n.higher} values: here, to the ${compass(m.fx, m.fy)}.`,
    };
  },
  zero(kind, m) {
    const n = names(kind);
    const u = '\\vec{\\mathbf u}';
    const D = `D_{${u}}${n.f}${at(m)}`;
    return {
      type: 'arrow', zero: true, at: m, chords: m.chords, marks: [m.id], title: `A direction of zero change at ${m.id}`,
      ask: `Draw a vector $${u}$ at $${m.id}$ for which $${D} = 0.$ Drag from $${m.id}$ in its direction. Only the direction matters, not the length.`,
      hints: [`$${D}$ is the rate of change of the ${n.value} as you leave $${m.id}$ in the direction of $${u}.$ Which way can you go so that the ${n.value} doesn’t change at first?`, `The ${n.value} is constant along a level curve. $${m.id}$ is on one of the contours. Which way does that curve go <i>right at</i> $${m.id}$?`],
      solution: `$${D} = \\nabla ${n.f}${at(m)} \\cdot ${u}$ is zero when $${u}$ is perpendicular to $\\nabla ${n.f}$ (dashed), and so tangent to the level curve through $${m.id}$. There are two such directions, opposite each other, and either one is right.`,
    };
  },
  steeper(kind, a, b) {
    const n = names(kind);
    const [x, y] = a.g > b.g ? [a, b] : [b, a];
    const ratio = x.g / y.g;
    const [p, q] = [a, b].sort((s, t) => (s.id < t.id ? -1 : 1));
    return {
      type: 'steeper', a: p, b: q, answer: x.id, ratio, marks: [p.id, q.id], title: 'The greater rate of change',
      ask: `Which is greater, $|\\nabla ${n.f}${at(p)}|$ or $|\\nabla ${n.f}${at(q)}|?$ Click $${p.id}$ or $${q.id}$ on the map, or use the buttons.`,
      hints: ['$|\\nabla ' + n.f + '|$ is the greatest rate of change at a point. How does a fast change look on a contour map?', 'Compare how close together the contours are near the two points.'],
      solution: `The contours are closer together near $${x.id}$, so the ${n.value} changes faster there. $|\\nabla ${n.f}|$ is about ${ratio >= 4.5 ? Math.round(ratio) : Math.round(ratio * 2) / 2} times as great at $${x.id}$ as at $${y.id}$. (The arrows show the two gradients to the same scale.)`,
    };
  },
  sign(kind, m, dir, vec, form) {
    const n = names(kind);
    const slope = (m.fx * dir[0] + m.fy * dir[1]) / m.g;
    const answer = Math.abs(slope) < 0.03 ? 'zero' : slope > 0 ? 'positive' : 'negative';
    const axis = dir[0] ? 'x' : 'y';
    const D = vec ? `D_{\\vec{\\mathbf ${vec}}}${n.f}${at(m)}` : form ? `\\dfrac{\\partial ${n.f}}{\\partial ${axis}}${at(m)}` : `${n.f}_${axis}${at(m)}`;
    const way = vec ? `in the direction of $\\vec{\\mathbf ${vec}}$` : axis === 'x' ? 'east' : 'north';
    const gradWay = vec ? `$\\vec{\\mathbf ${vec}}$` : `The ${axis === 'x' ? 'east' : 'north'} direction`;
    return {
      type: 'sign', at: m, dir, vec, answer, marks: [m.id], title: vec ? `A directional derivative at ${m.id}` : `A partial derivative at ${m.id}`,
      ask: `${vec ? `$\\vec{\\mathbf ${vec}}$ is the unit vector at $${m.id}$. ` : ''}Is $${D}$ positive, negative or zero?`,
      hints: [
        vec ? `It’s the rate of change of the ${n.value} as you leave $${m.id}$ ${way}.` : `It’s the rate of change of the ${n.value} as you leave $${m.id}$ in the positive $${axis}$-direction, to the ${way}.`,
        `Read the contours near $${m.id}$. Going ${way}, do you head toward ${n.higher} values, toward ${n.lower} values, or along a contour?`,
      ],
      solution:
        answer === 'zero'
          ? `${gradWay} ${vec ? 'points' : 'runs'} along the level curve at $${m.id}$ (dashed), so at that moment the ${n.value} isn’t changing: $${D} = 0.$ It’s perpendicular to $\\nabla ${n.f}.$`
          : `Leaving $${m.id}$ ${way}, the ${n.value} ${answer === 'positive' ? n.up : n.down}, so $${D}$ is ${answer}. ${gradWay} makes an ${answer === 'positive' ? 'acute' : 'obtuse'} angle with $\\nabla ${n.f}.$`,
    };
  },
  point(kind, want) {
    const n = names(kind);
    const what = { max: 'local maximum', min: 'local minimum', saddle: 'saddle point' }[want];
    const N = `$${n.f}$`;
    return {
      type: 'point', want, marks: [], title: `A ${what}`,
      ask: `Click a point that could be a <b>${what}</b> of ${N}${want === 'saddle' ? '' : ' (not on the edge of the map)'}.`,
      hints:
        want === 'saddle'
          ? ['At a saddle point, the values go up in some directions and down in others.', `Look for a pass: ${n.higher} values on two opposite sides, and ${n.lower} values on the two sides between them. The contours bend away from it on all four sides.`]
          : [`How do the contours look around a ${want === 'max' ? 'high' : 'low'} point?`, `They close up around it. Look for closed contours whose numbers get ${want === 'max' ? 'larger' : 'smaller'} toward the middle.`],
      solution:
        want === 'saddle'
          ? `From a saddle point, the ${n.value} rises in two opposite directions (solid arrows) and falls in the two between them (dashed arrows).`
          : `The contours close up around a local ${want === 'max' ? 'maximum' : 'minimum'}, and the values get ${want === 'max' ? 'larger' : 'smaller'} toward it from every side.`,
    };
  },
};

// ---------- choosing the points ----------

// A common mistake is to aim the gradient at a maximum. So the points for drawing it are places where it
// points well away from every maximum on the map (by more than the 15° that a drawn arrow may be off).
// And the vector must fit on the map.
const fits = (s, dx, dy) => inside(s.x + (ARROW * dx) / s.g, s.y + (ARROW * dy) / s.g, 6);
const forGradient = (crit, s) => offTops(crit, s) && fits(s, s.fx, s.fy);
const offTops = (crit, s) => crit.every((c) => c.type !== 'max' || ((c.x - s.x) * s.fx + (c.y - s.y) * s.fy) / (s.g * Math.hypot(c.x - s.x, c.y - s.y)) < Math.cos(deg(35)));

// The other common mistake, when drawing a vector along the level curve, is to put its tip back on the curve
// instead of making it tangent. So the curve must bend enough for that to be clearly wrong: wherever the
// values at the tip of a vector from s are the same as at s, the vector is well off the tangent line.
function sameLevel(F, s, l) {
  const out = [];
  const N = 180;
  const v = (i) => F.value(s.x + l * Math.cos((2 * Math.PI * i) / N), s.y + l * Math.sin((2 * Math.PI * i) / N)) - s.v;
  for (let i = 0, a = v(0); i < N; i++) {
    const b = v(i + 1);
    if (a * b <= 0) out.push((2 * Math.PI * (i + a / (a - b || 1))) / N);
    a = b;
  }
  return out;
}
function forTangent(F, s) {
  return (s.bends ??= bends(F, s));
}
function bends(F, s) {
  const off = (l, least) => sameLevel(F, s, l).every((t) => Math.abs(Math.cos(t) * s.fx + Math.sin(t) * s.fy) / s.g > Math.sin(deg(least)));
  if (!fits(s, -s.fy, s.fx) || !fits(s, s.fy, -s.fx) || !off(ARROW, 25) || !off(0.75 * ARROW, 18) || !off(1.35 * ARROW, 18)) return false;
  s.chords = sameLevel(F, s, ARROW);
  return true;
}

// Each chooser gets { r, kind, F, spots, crit } and gives { marks, parts }, or null if the map won't do.
// spots(name) lists places for a point, in random order.

const named = (s, id, name = null) => ({ ...s, id, name });
const roomFor = (s, dirs) => dirs.every(([dx, dy]) => inside(s.x + (VECTOR + 22) * dx, s.y + (VECTOR + 22) * dy, 8));
const turn = (s, a) => {
  const t = Math.atan2(s.fy, s.fx) + a;
  return [Math.cos(t), Math.sin(t)];
};
// A direction with the given sign of D_u f: well away from the level curve, or exactly along it.
const direction = (r, s, sign) => turn(s, sign === 'zero' ? (r.sign() * Math.PI) / 2 : (sign === 'negative' ? Math.PI : 0) + r.sign() * deg(r.int(12, 52)));
const anySign = (r) => ['positive', 'negative', 'zero'][[0, 0, 0, 1, 1, 1, 2, 2][r.int(0, 7)]];

// Where ∂f/∂x or ∂f/∂y is exactly 0: between two places where it has different signs.
function flatSpot(F, spots, axis) {
  const key = axis === 'x' ? 'fx' : 'fy';
  for (let i = 0; i + 1 < spots.length && i < 60; i++) {
    let [a, b] = [spots[i], spots[i + 1]];
    if (a[key] * b[key] > 0 || Math.hypot(a.x - b.x, a.y - b.y) > 260) continue;
    for (let k = 0; k < 40; k++) {
      const m = F.all((a.x + b.x) / 2, (a.y + b.y) / 2);
      const p = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, [key]: m[key] };
      if (p[key] * a[key] > 0) a = p;
      else b = p;
    }
    const s = spot(F, a.x, a.y);
    if (s && usable(s)) return s;
  }
  return null;
}

const usable = (s) => inside(s.x, s.y, 42) && s.gap > (s.topo ? 5.5 : 12);

const CHOOSE = {
  gradient({ kind, places, crit }) {
    const m = places.find((s) => forGradient(crit, s));
    return m && { marks: [m], parts: [PART.arrow(kind, m, crit)] };
  },
  zero({ kind, places, F }) {
    const m = places.find((s) => forTangent(F, s));
    return m && { marks: [m], parts: [PART.zero(kind, m)] };
  },
  steeper({ r, kind, places, F }) {
    const two = steepAndFlat(F, places);
    return two && { marks: two, parts: [PART.steeper(kind, ...two)] };
  },
  partial({ r, kind, F, places, spots }) {
    const axis = r.pick(['x', 'y']);
    const dir = axis === 'x' ? [1, 0] : [0, -1];
    const want = anySign(r);
    const form = r.next() < 0.5;
    let m;
    if (want === 'zero') {
      const s = flatSpot(F, spots(), axis);
      m = s && named(s, 'P');
    } else m = places.find((s) => ((s.fx * dir[0] + s.fy * dir[1]) / s.g) * (want === 'positive' ? 1 : -1) > 0.58);
    return m && { marks: [m], parts: [PART.sign(kind, m, dir, null, form)] };
  },
  directional({ r, kind, places }) {
    const want = anySign(r);
    for (const m of places.slice(0, 8)) {
      const dir = direction(r, m, want);
      if (roomFor(m, [dir])) return { marks: [{ ...m, vectors: [['u', dir]] }], parts: [PART.sign(kind, m, dir, 'u')] };
    }
    return null;
  },
  critical({ r, kind, crit, need }) {
    const c = crit.find((q) => q.clear && q.type === need);
    return c && { marks: [], parts: [PART.point(kind, need)] };
  },
  // one map, with the questions of an exam problem
  set({ r, kind, F, places, crit, need }) {
    if (!crit.some((c) => c.clear && c.type === 'saddle') || !crit.some((c) => c.clear && c.type === need)) return null;
    const two = steepAndFlat(F, places.filter((s) => forGradient(crit, s)), true);
    if (!two) return null;
    const [a, b] = two;
    const signs = r.pick([['positive', 'negative'], ['negative', 'positive'], ['positive', 'zero'], ['zero', 'positive'], ['negative', 'zero'], ['zero', 'negative']]);
    for (const c of places) {
      if ([a, b].some((q) => q.id === c.id || !far(q, c))) continue;
      const du = direction(r, c, signs[0]);
      const dv = direction(r, c, signs[1]);
      if (!roomFor(c, [du, dv]) || du[0] * dv[0] + du[1] * dv[1] > 0.5) continue;
      const z = b.chords ? b : a; // for the direction of zero change
      const m = z === a ? b : a;
      const axis = Math.abs(m.fx) > 0.58 * m.g && (Math.abs(m.fy) < 0.58 * m.g || r.next() < 0.5) ? 'x' : 'y';
      return {
        marks: [a, b, { ...c, vectors: [['u', du], ['v', dv]] }],
        parts: [
          PART.arrow(kind, a, crit), PART.arrow(kind, b, crit), PART.steeper(kind, a, b), PART.zero(kind, z),
          PART.sign(kind, m, axis === 'x' ? [1, 0] : [0, -1], null, r.next() < 0.5),
          PART.sign(kind, c, du, 'u'), PART.sign(kind, c, dv, 'v'),
          PART.point(kind, need), PART.point(kind, 'saddle'),
        ],
      };
    }
    return null;
  },
};

// Two places where the contours are clearly closer together at one than at the other, in random order.
// (with bend: the level curve bends enough at one of them to ask for a vector along it)
function steepAndFlat(F, places, bend = false) {
  for (let i = 0; i < places.length && i < 60; i++) {
    for (let j = 0; j < i; j++) {
      const [p, q] = [places[j], places[i]];
      const ratio = p.g / q.g;
      if ((ratio > 2.2 || ratio < 1 / 2.2) && ratio < 7 && ratio > 1 / 7 && p.id !== q.id && far(p, q) && (!bend || forTangent(F, p) || forTangent(F, q))) return [p, q];
    }
  }
  return null;
}

function shuffle(r, xs) {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = r.int(0, i);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------- making a problem ----------

// The steepest the map gets: the contours must not run together anywhere.
function tooSteep(F, kind) {
  const least = kind === 'temp' ? 9 : 4.6;
  for (let x = 10; x < W; x += 20) for (let y = 10; y < H; y += 20) if (F.step / F.all(x, y).g < least) return true;
  return false;
}

// The place for a point at or near (x, y), or null if it won't do.
//   When students draw a vector, the point is on a contour, so that they can see whether the vector is
// perpendicular or tangent to it. (A city is moved to one nearby, by 8 units, or about 30 miles, at most.)
function onContour(F, x, y, most) {
  const level = Math.round(F.value(x, y) / F.step) * F.step;
  let p = { x, y };
  for (let i = 0; i < 12; i++) {
    const d = F.all(p.x, p.y);
    p = { x: p.x + ((level - d.v) * d.fx) / d.g ** 2, y: p.y + ((level - d.v) * d.fy) / d.g ** 2 };
    if (!(Math.hypot(p.x - x, p.y - y) < most)) return null;
  }
  return p;
}
function place(F, topic, kind, x, y, id) {
  const topo = kind === 'topo';
  const p = ['gradient', 'zero', 'set'].includes(topic) ? onContour(F, x, y, topo ? 16 : 8) : { x, y };
  if (!p || !inside(p.x, p.y, 42)) return null;
  const s = spot(F, p.x, p.y);
  if (!s) return null;
  s.topo = topo;
  if (id) s.id = id;
  return usable(s) && s.gap < (topo ? 30 : 75) ? s : null;
}

function attempt(r, topic, kind, need) {
  const F = makeField(r, kind);
  if (tooSteep(F, kind)) return null;
  // (Few maps will do for a set, so first some quick tests, since finding every critical point is slow.)
  if (topic === 'set') {
    const some = criticalPoints(F, true);
    if (![need, 'saddle'].every((t) => some.some((c) => c.type === t && isClear(F, c, some)))) return null;
    const cities = kind === 'temp' && CITIES.filter(([name]) => name[0] !== 'T').map(([name, x, y]) => place(F, topic, kind, x, y, name[0])).filter((s) => s && forGradient(some, s) && some.every((c) => Math.hypot(c.x - s.x, c.y - s.y) > 46));
    if (cities && !steepAndFlat(F, cities, true)) return null;
  }
  const crit = criticalPoints(F);
  for (const c of crit) c.clear = isClear(F, c, crit);
  const open = (x, y) => crit.every((c) => Math.hypot(c.x - x, c.y - y) > 46);
  const topo = kind === 'topo';
  const good = (x, y) => {
    const s = place(F, topic, kind, x, y);
    return s && open(s.x, s.y) ? s : null;
  };
  const random = (n) => {
    const out = [];
    for (let i = 0; i < n; i++) {
      const s = good(r.int(42, W - 42), r.int(42, H - 42));
      if (s) out.push(s);
    }
    return out;
  };
  // On the temperature map the points are cities, each with its own letter. (Not T, u or v: they have other jobs.)
  let places = [];
  if (topic !== 'critical') {
    if (topo) {
      const ids = topic === 'set' ? shuffle(r, ['A', 'B', 'C']) : topic === 'steeper' ? shuffle(r, ['A', 'B']) : ['P'];
      const all = random(70);
      if (topic === 'set' || topic === 'steeper') {
        const two = steepAndFlat(F, all.map((s, i) => ({ ...s, id: i })).filter((s) => topic !== 'set' || forGradient(crit, s)), topic === 'set');
        if (!two) return null;
        places = [...two.map((s, i) => named(s, ids[i])), ...all.map((s) => named(s, ids[2] ?? ids[0]))];
      } else places = all.map((s) => named(s, ids[0]));
    } else {
      for (const [name, x, y] of shuffle(r, CITIES)) {
        if (name[0] === 'T') continue;
        const s = good(x, y);
        if (s) places.push(named(s, name[0], name));
      }
    }
  }
  const chosen = CHOOSE[topic]({ r, kind, F, places, crit, need, spots: () => random(120) });
  if (!chosen) return null;

  // the labels, at both sizes: each must show what the questions need
  const map = { ...allContours(F), crit, labels: {} };
  const keep = [
    ...crit.filter((c) => inside(c.x, c.y, 10)).map((c) => ({ ...c, room: c.type === 'saddle' ? 20 : 4 })),
    ...chosen.marks.flatMap((m) => [{ ...m, room: 22 }, ...(m.vectors || []).flatMap(([, d]) => [0.5, 1.2].map((k) => ({ x: m.x + k * VECTOR * d[0], y: m.y + k * VECTOR * d[1], room: 14 })))]),
  ];
  for (const [size, fs] of Object.entries(SIZES)) {
    const labels = placeLabels(map.levels, keep, fs);
    if (!chosen.marks.every((m) => labeledNear(F, map.levels, labels, m))) return null;
    for (const p of chosen.parts) if (p.type === 'point' && p.want !== 'saddle' && !crit.some((c) => c.clear && c.type === p.want && labeledAround(map.levels, labels, c))) return null;
    map.labels[size] = labels;
  }
  for (const c of crit) c.seen = c.clear || isSeen(F, map.levels, c, crit);
  return { F, map, ...chosen };
}

function intro(topic, kind, marks, r) {
  const n = names(kind);
  const what = kind === 'temp' ? `the temperature function $T(x, y),$ in degrees Fahrenheit` : `the height function $h(x, y),$ in ${r.pick(['feet', 'meters'])} above sea level`;
  let out = `The map shows the level curves of ${what}. The positive $x$-axis points east and the positive $y$-axis points north.`;
  const cities = marks.filter((m) => m.name);
  if (cities.length) out += ` ${cities.length > 1 ? (cities.length === marks.length ? `${cities.length === 2 ? 'Two' : 'Three'} cities are marked: ` : '') : 'One city is marked: '}${list([...cities].sort((a, b) => (a.id < b.id ? -1 : 1)).map((m) => `${m.name}, ${named$(m)}`), '; ')}.`;
  else if (marks.length) out += ` ${marks.length === 1 ? `The point ${named$(marks[0])} is marked.` : `The points ${list([...marks].sort((a, b) => (a.id < b.id ? -1 : 1)).map((m) => named$(m)))} are marked.`}`;
  return out;
}

export function generate(topic, kind, seed) {
  const r = makeRng((seed * 2654435761 + SALT[topic] * 7919 + KIND_SALT[kind] * 104729) >>> 0);
  const from = topic === 'mixed' ? r.pick(SINGLE) : topic;
  // what a "critical point" question asks for is decided first, so that all three kinds are equally likely
  const need = from === 'set' ? r.pick(['max', 'min']) : r.pick(['max', 'min', 'saddle']);
  for (let i = 1; i < 5000; i++) {
    const p = attempt(r, from, kind, need);
    if (p) return { topic, from, kind, seed, tries: i, intro: intro(from, kind, p.marks, r), words: names(kind), ...p };
  }
  throw new Error('no map found');
}

// Whether two places on the map are in the same band, with no contour between them.
export function sameBand(F, a, b) {
  const band = (x, y) => Math.floor(F.value(x, y) / F.step);
  const k = band(a.x, a.y);
  for (let i = 1; i <= 12; i++) if (band(a.x + ((b.x - a.x) * i) / 12, a.y + ((b.y - a.y) * i) / 12) !== k) return false;
  return true;
}
export { inCorner };
