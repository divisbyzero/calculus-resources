// The problems: one map and 11 questions about it, in random order. generate(kind, seed) makes them; the
// same seed always gives the same problem. Random maps are made until one passes every test that the
// questions need, so that each question has one clear answer (see field.js and contours.js for the tests).
//
// A problem is { kind, F, map, water, look, marks, intro, parts }:
//   F      the field (field.js); map = { levels, lo, hi, crit, labels: { big, normal } }
//   water  the lakes and rivers on a topographic map that has them (water.js)
//   look   the colors (draw.js)
//   marks  the three named points, { id, name, x, y, ... }
// and each part is
//   { type, title, ask, marks: [ids shown], hints, solution, print, key, ... }, where print and key are the question
// and a short answer for a page on paper (the same as ask if there's no print), and type is
//   'arrow'   draw ∇f at a point: { at, tops: the directions of the maxima, a common wrong answer },
//             or (zero: true) a direction in which D_u f = 0: { at, chords: the directions in which the tip
//             of the vector would be back on the level curve, a common wrong answer }
//   'steeper' click the point where |∇f| is greater, or smaller: { a, b, answer, other, less, ratio }
//   'sign'    the sign of a rate of change: { at, dir: [dx, dy], vec: 'u' | null, answer }
//   'point'   click a maximum, minimum or saddle: { want }
// The text is HTML with $…$ for math.
import { makeRng } from './rng.js';
import { W, H, makeField, isDepth, criticalPoints, isClear, spot, inside } from './field.js';
import { allContours, placeLabels, labeledAround, labeledFrom, labeledNear, isSeen } from './contours.js';
import { findWater, goodWater } from './water.js';
import { CITIES } from './us.js';

export const MAP_KINDS = ['temp', 'topo', 'topolake', 'lake', 'coast'];

// The colors that each kind of map can have, all from the map generator except 'soft' and the plain green or brown land around
// the water of a depth map. (See draw.js.)
export const LOOKS = {
  temp: ['soft', 'rainbow'],
  topo: ['classic', 'tint'],
  topolake: ['classic', 'tint', 'classic shaded', 'tint shaded'],
  lake: ['green', 'brown'],
  coast: ['green', 'brown'],
};

// Part of each problem's seed. Don't change these numbers: a code would then open another problem.
const KIND_SALT = { temp: 1, topo: 2, lake: 3, coast: 4, topolake: 5 };

export const SIZES = { normal: 13, big: 21 }; // the labels' type, on a wide map and on a phone
export const VECTOR = 46; // the length of a unit vector on the map
export const ARROW = 110; // and of a vector that the student draws

const deg = (a) => (a * Math.PI) / 180;
const far = (a, b, d = 105) => Math.hypot(a.x - b.x, a.y - b.y) > d;

// The compass direction of a vector on the map (y down).
const COMPASS = ['east', 'southeast', 'south', 'southwest', 'west', 'northwest', 'north', 'northeast'];
export const compass = (dx, dy) => COMPASS[(Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8];

// ---------- the words ----------

const NAMES = {
  temp: { f: 'T', value: 'temperature', higher: 'warmer', lower: 'colder', up: 'warms up', down: 'cools down', top: 'high', bottom: 'low', pass: 'between two highs, or between two lows' },
  topo: { f: 'h', value: 'height', higher: 'higher', lower: 'lower', up: 'goes up', down: 'goes down', top: 'high', bottom: 'low', pass: 'between two highs, or between two lows' },
  topolake: { f: 'h', value: 'height of the ground', higher: 'higher', lower: 'lower', up: 'goes up', down: 'goes down', top: 'high', bottom: 'low', pass: 'between two highs, or between two lows' },
  depth: { f: 'd', value: 'depth', higher: 'greater', lower: 'smaller', up: 'increases', down: 'decreases', top: 'deep', bottom: 'shallow', pass: 'between two deep spots, or between two shallow ones' },
};
const names = (kind) => NAMES[isDepth(kind) ? 'depth' : kind];
const at = (m) => `(x_${m.id}, y_${m.id})`;
const named$ = (m) => `$${'{'}${m.id} = ${at(m)}}$`; // (the braces keep it on one line)
const list = (xs, sep = ', ') => (xs.length < 3 ? xs.join(' and ') : `${xs.slice(0, -1).join(sep)}${sep}and ${xs[xs.length - 1]}`);

const PART = {
  arrow(kind, m, crit) {
    const n = names(kind);
    return {
      type: 'arrow', at: m, tops: crit.filter((c) => c.type === 'max').map((c) => Math.atan2(c.y - m.y, c.x - m.x)), marks: [m.id], title: `The gradient at ${m.id}`,
      ask: `Draw the gradient vector $\\nabla ${n.f}${at(m)}$ at $${m.id}$: drag from $${m.id}$ in its direction. Only the direction matters, not the length.`,
      print: `On the map, draw a vector at $${m.id}$ in the direction of the gradient $\\nabla ${n.f}${at(m)}.$ (Only the direction matters, not the length.)`,
      key: `To the ${compass(m.fx, m.fy)}, perpendicular to the level curve.`,
      hints: ['How does the gradient vector at a point meet the level curve through that point?', `It is perpendicular to the level curve, and it points toward ${n.higher} values. Read the numbers on the contours on each side of $${m.id}$.`],
      solution: `$\\nabla ${n.f}${at(m)}$ is perpendicular to the level curve through $${m.id}$ (dashed) and points toward ${n.higher} values: here, to the ${compass(m.fx, m.fy)}.`,
    };
  },
  zero(kind, m) {
    const n = names(kind);
    const u = '\\vec{\\mathbf w}';
    const D = `D_{${u}}${n.f}${at(m)}`;
    return {
      type: 'arrow', zero: true, at: m, chords: m.chords, marks: [m.id], title: `A direction of zero change at ${m.id}`,
      ask: `Draw a vector $${u}$ at $${m.id}$ for which $${D} = 0.$ Drag from $${m.id}$ in its direction. Only the direction matters, not the length.`,
      print: `On the map, draw a vector $${u}$ at $${m.id}$ for which $${D} = 0.$ (Only the direction matters, not the length.)`,
      key: `Tangent to the level curve: to the ${compass(-m.fy, m.fx)} or the ${compass(m.fy, -m.fx)}.`,
      hints: [`$${D}$ is the rate of change of the ${n.value} as you leave $${m.id}$ in the direction of $${u}.$ Which way can you go so that the ${n.value} doesn’t change at first?`, `The ${n.value} is constant along a level curve. $${m.id}$ is on one of the contours. Which way does that curve go <i>right at</i> $${m.id}$?`],
      solution: `$${D} = \\nabla ${n.f}${at(m)} \\cdot ${u}$ is zero when $${u}$ is perpendicular to $\\nabla ${n.f}$ (dashed), and so tangent to the level curve through $${m.id}$. There are two such directions, opposite each other, and either one is right.`,
    };
  },
  steeper(kind, a, b, less) {
    const n = names(kind);
    const [x, y] = a.g > b.g ? [a, b] : [b, a];
    const ratio = x.g / y.g;
    const [p, q] = [a, b].sort((s, t) => (s.id < t.id ? -1 : 1));
    return {
      type: 'steeper', a: p, b: q, less, answer: (less ? y : x).id, other: (less ? x : y).id, ratio, marks: [p.id, q.id], title: `The ${less ? 'smaller' : 'greater'} rate of change`,
      ask: `Which is <b>${less ? 'smaller' : 'greater'}</b>, $|\\nabla ${n.f}${at(p)}|$ or $|\\nabla ${n.f}${at(q)}|?$ Click $${p.id}$ or $${q.id}$ on the map, or use the buttons.`,
      print: `Which is <b>${less ? 'smaller' : 'greater'}</b>, $|\\nabla ${n.f}${at(p)}|$ or $|\\nabla ${n.f}${at(q)}|?$`,
      key: `$|\\nabla ${n.f}${at(less ? y : x)}|$ is ${less ? 'smaller' : 'greater'}: the contours are ${less ? 'farther apart' : 'closer together'} there.`,
      hints: [`$|\\nabla ${n.f}|$ is the greatest rate of change at a point. How does a ${less ? 'slow' : 'fast'} change look on a contour map?`, 'Compare how close together the contours are near the two points.'],
      solution: `The contours are ${less ? `farther apart near $${y.id}$, so the ${n.value} changes more slowly there` : `closer together near $${x.id}$, so the ${n.value} changes faster there`}. $|\\nabla ${n.f}|$ is about ${ratio >= 4.5 ? Math.round(ratio) : Math.round(ratio * 2) / 2} times as great at $${x.id}$ as at $${y.id}$. (The arrows show the two gradients to the same scale.)`,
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
      key: `${answer[0].toUpperCase()}${answer.slice(1)}.`,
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
    const inner = want === 'saddle' ? '' : ' (not on the edge of the map)';
    return {
      type: 'point', want, marks: [], title: `A ${what}`,
      ask: `Click a point that could be a <b>${what}</b> of ${N}${inner}.`,
      print: `On the map, mark a point that could be a <b>${what}</b> of ${N}${inner}, and label it “${want}.”`,
      hints:
        want === 'saddle'
          ? ['At a saddle point, the values go up in some directions and down in others.', `Look for a point with ${n.higher} values on two opposite sides, and ${n.lower} values on the two sides between them. The contours bend away from it on all four sides.`]
          : [`How do the contours look around a ${want === 'max' ? n.top : n.bottom} point?`, `They close up around it. Look for closed contours whose numbers get ${want === 'max' ? 'larger' : 'smaller'} toward the middle.`],
      solution:
        want === 'saddle'
          ? `From a saddle point, the ${n.value} increases in two opposite directions (solid arrows) and decreases in the two between them (dashed arrows).`
          : `The contours close up around a local ${want === 'max' ? 'maximum' : 'minimum'}, and the values get ${want === 'max' ? 'larger' : 'smaller'} toward it from every side.`,
    };
  },
};

// ---------- choosing the points ----------

// A common mistake is to aim the gradient at a maximum. So the points for drawing it are places where it
// points well away from every maximum on the map: by 35°, or 28° in a lake, where that's harder to find. (A drawn arrow may be off by 15°, so one aimed at a maximum is wrong even if it's 12° off.)
// And the vector must fit on the map.
const fits = (s, dx, dy) => inside(s.x + (ARROW * dx) / s.g, s.y + (ARROW * dy) / s.g, 6);
const forGradient = (crit, s) => offTops(crit, s) && fits(s, s.fx, s.fy);
const offTops = (crit, s) => crit.every((c) => c.type !== 'max' || ((c.x - s.x) * s.fx + (c.y - s.y) * s.fy) / (s.g * Math.hypot(c.x - s.x, c.y - s.y)) < Math.cos(deg(s.least)));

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
  const more = F.depth ? [0.85, 0.95, 1.05, 1.12, 1.2, 1.28] : F.kind === 'topolake' ? [0.82, 0.86, 0.9, 0.94, 0.98, 1.02, 1.06, 1.1, 1.15, 1.2, 1.28] : [];
  if (!more.every((k) => off(k * ARROW, 18))) return false; // (these curl more)
  s.chords = sameLevel(F, s, ARROW);
  return true;
}

const named = (s, id, name = null) => ({ ...s, id, name });
const roomFor = (s, dirs) => dirs.every(([dx, dy]) => inside(s.x + (VECTOR + 22) * dx, s.y + (VECTOR + 22) * dy, 8));
const turn = (s, a) => {
  const t = Math.atan2(s.fy, s.fx) + a;
  return [Math.cos(t), Math.sin(t)];
};
// A direction with the given sign of D_u f: well away from the level curve, or exactly along it.
const direction = (r, s, sign) => turn(s, sign === 'zero' ? (r.sign() * Math.PI) / 2 : (sign === 'negative' ? Math.PI : 0) + r.sign() * deg(r.int(12, 52)));
const usable = (s) => inside(s.x, s.y, 42) && s.gap > (s.topo ? 5.5 : 12);

// The points and the questions, or null if the map won't do. places: where a point could go, in random order.
function choose({ r, kind, F, places, crit, water }) {
  const two = steepAndFlat(F, places.filter((s) => forGradient(crit, s)));
  if (!two) return null;
  const [a, b] = two;
  const signs = shuffle(r, [r.pick(['positive', 'negative']), 'zero']);
  for (const c of places) {
    if ([a, b].some((q) => q.id === c.id || !far(q, c))) continue;
    // with lakes, at least one of the points is under the water
    if (water && ![a, b, c].some((s) => water.lakeAt(s.x, s.y) > 0)) continue;
    if (!a.chords && !b.chords && !forTangent(F, c)) continue;
    const [du, dv] = signs.map((s) => direction(r, c, s));
    if (!roomFor(c, [du, dv]) || du[0] * dv[0] + du[1] * dv[1] > 0.5) continue;
    // each partial derivative is at a point where it's clearly positive or negative
    const [mx, my] = ['fx', 'fy'].map((f) => shuffle(r, [a, b, c]).find((m) => Math.abs(m[f]) > 0.58 * m.g));
    if (!mx || !my) continue;
    return {
      marks: [a, b, { ...c, vectors: [['u', du], ['v', dv]] }],
      parts: shuffle(r, [
        PART.arrow(kind, a, crit), PART.arrow(kind, b, crit),
        PART.steeper(kind, a, b, r.next() < 0.5),
        PART.zero(kind, b.chords ? b : a.chords ? a : c),
        PART.sign(kind, mx, [1, 0], null, r.next() < 0.5), PART.sign(kind, my, [0, -1], null, r.next() < 0.5),
        PART.sign(kind, c, du, 'u'), PART.sign(kind, c, dv, 'v'),
        PART.point(kind, 'max'), PART.point(kind, 'min'), PART.point(kind, 'saddle'),
      ]),
    };
  }
  return null;
}

// Two places where the contours are clearly closer together at one than at the other, in random order.
// And the level curve bends enough at one of them to ask for a vector along it. (Not needed on a depth map,
// where few places will do for both this and the gradient: then the vector is at the third point.)
function steepAndFlat(F, places) {
  for (let i = 0; i < places.length && i < 60; i++) {
    for (let j = 0; j < i; j++) {
      const [p, q] = [places[j], places[i]];
      const ratio = p.g / q.g;
      if ((ratio > 2.2 || ratio < 1 / 2.2) && ratio < 7 && ratio > 1 / 7 && p.id !== q.id && far(p, q) && (F.depth || forTangent(F, p) || forTangent(F, q))) return [p, q];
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
  for (let x = 10; x < W; x += 20) {
    for (let y = 10; y < H; y += 20) {
      const d = F.all(x, y);
      // (on rough ground, the smooth shape must pass, and the rough waves may crowd the contours a little more)
      if (F.rough ? F.step / d.plain < least || F.step / d.g < 3.4 : F.step / d.g < least && !(F.depth && d.v < -5)) return true;
    }
  }
  return false;
}

// Whether the water and the land on a depth map look right: one body of water, with land all around a lake,
// or along one side of a coast, and at most two islands.
function goodShore(F, kind) {
  const [nx, ny] = [W / 10 + 1, H / 10 + 1];
  const wet = Array.from({ length: nx * ny }, (_, k) => F.value((k % nx) * 10, Math.floor(k / nx) * 10) > 0);
  const water = wet.filter(Boolean).length / wet.length;
  if (kind === 'lake' ? water < 0.42 : water < 0.6 || water > 0.88) return false;
  const seen = new Set();
  const parts = { true: 0, false: 0 };
  for (let k = 0; k < wet.length; k++) {
    if (seen.has(k)) continue;
    parts[wet[k]]++;
    const stack = [k];
    seen.add(k);
    while (stack.length) {
      const q = stack.pop();
      const [i, j] = [q % nx, Math.floor(q / nx)];
      for (const [a, b] of [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]]) {
        const n = b * nx + a;
        if (a < 0 || b < 0 || a >= nx || b >= ny || seen.has(n) || wet[n] !== wet[k]) continue;
        seen.add(n);
        stack.push(n);
      }
    }
  }
  if (parts.true !== 1 || parts.false > 3) return false;
  const edge = wet.filter((_, k) => k < nx || k >= nx * (ny - 1) || k % nx === 0 || k % nx === nx - 1);
  return kind === 'lake' ? !edge.some(Boolean) : edge.filter(Boolean).length > 0.5 * edge.length;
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
function place(F, kind, x, y, id) {
  const topo = kind !== 'temp';
  if (F.depth && F.value(x, y) < 0.6 * F.step) return null; // (on land, or at the shore)
  const p = onContour(F, x, y, topo ? 16 : 8);
  if (!p || !inside(p.x, p.y, 42)) return null;
  const s = spot(F, p.x, p.y);
  if (!s) return null;
  s.topo = topo;
  s.least = kind === 'lake' ? 28 : 35;
  if (id) s.id = id;
  return usable(s) && s.gap < (topo ? 30 : 75) ? s : null;
}

function attempt(r, kind) {
  const F = makeField(r, kind);
  if (tooSteep(F, kind) || (F.depth && !goodShore(F, kind))) return null;
  const find = (quick) => criticalPoints(F, quick).filter((c) => !F.depth || c.v > 0);
  // (Few maps will do, so first some quick tests, since finding every critical point is slow.)
  const clear = (crit) => ['saddle', 'max', 'min'].every((t) => crit.some((c) => c.type === t && isClear(F, c, crit)));
  const open = (crit, s) => crit.every((c) => Math.hypot(c.x - s.x, c.y - s.y) > 46);
  const some = find(true);
  if (!clear(some)) return null;
  // On the temperature map the points are cities, each with its own letter. (Not T, the temperature.)
  const topo = kind !== 'temp';
  let places = topo
    ? Array.from({ length: F.depth || F.rough ? 400 : 70 }, () => place(F, kind, r.int(42, W - 42), r.int(42, H - 42)))
    : shuffle(r, CITIES).map(([name, x, y]) => name[0] !== 'T' && place(F, kind, x, y) && named(place(F, kind, x, y), name[0], name));
  places = places.filter((s) => s && open(some, s));
  if (topo) places = places.map((s, i) => ({ ...s, id: i }));
  if (!steepAndFlat(F, places.filter((s) => forGradient(some, s)))) return null;

  // The lakes and rivers. No point is right at a shore or on a river, where it would be hard to see.
  if (kind === 'topolake' && !goodWater(F, findWater(F, true))) return null; // (a quick look first)
  const water = kind === 'topolake' ? findWater(F) : null;
  if (water) {
    if (!goodWater(F, water)) return null;
    places = places.filter((s) => water.gap(s.x, s.y) > 13);
  }

  const crit = find(false);
  if (!clear(crit)) return null;
  for (const c of crit) c.clear = isClear(F, c, crit);
  places = places.filter((s) => open(crit, s));
  if (topo) {
    const two = steepAndFlat(F, places.filter((s) => forGradient(crit, s)));
    if (!two) return null;
    const ids = shuffle(r, ['A', 'B', 'C']);
    places = [...two.map((s, i) => named(s, ids[i])), ...places.map((s) => named(s, ids[2]))];
  }
  const chosen = choose({ r, kind, F, places, crit, water });
  if (!chosen) return null;

  // the labels, at both sizes: each must show what the questions need
  const map = { ...allContours(F, water), crit, labels: {} };
  const keep = [
    ...crit.filter((c) => inside(c.x, c.y, 10)).map((c) => ({ ...c, room: c.type === 'saddle' ? 20 : 4 })),
    ...chosen.marks.flatMap((m) => [{ ...m, room: 22 }, ...(m.vectors || []).flatMap(([, d]) => [0.5, 1.2].map((k) => ({ x: m.x + k * VECTOR * d[0], y: m.y + k * VECTOR * d[1], room: 14 })))]),
  ];
  for (const [size, fs] of Object.entries(SIZES)) {
    const labels = placeLabels(map.levels, keep, fs);
    if (!chosen.marks.every((m) => labeledNear(F, map.levels, labels, m))) return null;
    for (const p of chosen.parts) if (p.type === 'point' && p.want !== 'saddle' && !crit.some((c) => c.clear && c.type === p.want && (labeledAround(map.levels, labels, c) || (F.rough && labeledFrom(F, map.levels, labels, c))))) return null;
    map.labels[size] = labels;
  }
  for (const c of crit) c.seen = c.clear || isSeen(F, map.levels, c, crit);
  for (const p of chosen.parts) if (p.type === 'point') p.key = whereabouts(names(kind), crit.filter((c) => c.seen && c.type === p.want));
  return { F, map, water, ...chosen };
}

// Where some critical points are, in words: "In the northwest ($h \\approx 640$)."
function whereabouts(n, crit) {
  const where = ({ x, y }) => `${['north', '', 'south'][Math.floor((3 * y) / H)]}${['west', '', 'east'][Math.floor((3 * x) / W)]}` || 'middle';
  const out = crit.map((c) => `in the ${where(c)} ($${n.f} \\approx ${Math.round(c.v)}$)`);
  return `${out.length > 1 ? 'Any of these: ' : 'I'}${out.length > 1 ? list(out, '; ') : out[0].slice(1)}.`;
}

function intro(kind, marks, r, water) {
  const unit = kind === 'temp' ? '' : r.pick(['feet', 'meters']);
  const what = {
    temp: 'the temperature function $T(x, y),$ in degrees Fahrenheit',
    topo: `the height function $h(x, y),$ in ${unit} above sea level`,
    topolake: `the height function $h(x, y)$ of the ground, in ${unit} above sea level. Under ${water?.lakes.length > 1 ? 'the lakes' : 'the lake'}, $h$ is the height of the bottom, and its level curves are blue${water?.rivers.length ? '. The blue lines on land are rivers' : ''}`,
    lake: `the depth function $d(x, y),$ in ${unit}, of a lake. The shoreline is the level curve where the depth is $0$`,
    coast: `the depth function $d(x, y),$ in ${unit}, of the sea along a coast. The shoreline is the level curve where the depth is $0$`,
  }[kind];
  const points = [...marks].sort((a, b) => (a.id < b.id ? -1 : 1));
  return `The map shows the level curves of ${what}. The positive $x$-axis points east and the positive $y$-axis points north. ${
    kind === 'temp' ? `Three cities are marked: ${list(points.map((m) => `${m.name}, ${named$(m)}`), '; ')}.` : `The points ${list(points.map(named$))} are marked.`
  }`;
}

export function generate(kind, seed) {
  const r = makeRng((seed * 2654435761 + KIND_SALT[kind] * 104729) >>> 0);
  for (let i = 1; i < 50000; i++) {
    const p = attempt(r, kind);
    if (p) return { kind, seed, tries: i, look: makeRng(seed * 7919 + KIND_SALT[kind]).pick(LOOKS[kind]), intro: intro(kind, p.marks, r, p.water), words: names(kind), ...p };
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
