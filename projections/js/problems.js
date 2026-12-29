// The problems: two vectors a and b drawn from the same point O, and nine questions about them, in random
// order. Each problem comes from a code, kind-seed, such as grid-4821:
//   grid  a and b have whole-number coordinates, drawn on a grid with the coordinates given;
//   eye   no grid and no coordinates: the questions are answered by looking at the picture.
// The parts (each { id, type, title, ask, hints, solution, … }):
//   'draw'    draw proj_b a (id 'proj') or proj_a b ('swap'), from O; or orth_b a, from the tip of proj_b a ('orth')
//   'drawU'   draw a vector u for which comp_u a is negative, zero or positive
//   'sign'    the sign of comp_u a ('sign-u') or of comp_a v ('sign-v'), for another vector shown with them
//   'pick'    which of three vectors is proj_b a
//   'change'  what happens to proj_b a or comp_b a when a or b is replaced by a multiple of it
//   'number'  (grid) the value of comp_b a or comp_a b, typed in
//   'longer'  (eye) which is longer, proj_b a or proj_a b
import { makeRng } from './rng.js';
import { add, sub, scale, dot, len, dist, unit, perp, angle, comp, proj, orth } from './vec.js';

export const KINDS = ['grid', 'eye'];
// Part of each problem's seed. Don't change these numbers: a code would then open another problem.
const SALT = { grid: 1, eye: 2 };

// The questions, by group, for questions=draw,sign in the address.
export const GROUPS = { draw: ['proj', 'swap', 'orth', 'drawU'], sign: ['sign-u', 'sign-v'], pick: ['pick'], change: ['change'], number: ['number'] };

// The part of the plane that the picture shows, in its units: x from −X to X, y from −Y to Y. Every vector of
// a problem has its tip at most SAFE from the middle each way, so that its name fits too.
export const [X, Y] = [8, 5.5];
const SAFE = [6.3, 4.6];
const inside = (v) => Math.abs(v[0]) <= SAFE[0] && Math.abs(v[1]) <= SAFE[1];

// How close a drawn vector must be, and how close its tail: 15% of the length of the vector that is projected,
// and at least 0.4 (of a grid square).
export const tolerance = (v) => Math.max(0.4, 0.15 * len(v));

// ---------- writing math ----------

export const V = (n) => `\\vec{\\mathbf ${n}}`;
export const PROJ = (onto, of) => `\\operatorname{proj}_{${V(onto)}} ${V(of)}`;
export const COMP = (onto, of) => `\\operatorname{comp}_{${V(onto)}} ${V(of)}`;
export const ORTH = (onto, of) => `\\operatorname{orth}_{${V(onto)}} ${V(of)}`;
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
// n/d in lowest terms, as LaTeX
function frac(n, d) {
  if (d < 0) [n, d] = [-n, -d];
  const g = gcd(n, d) || 1;
  [n, d] = [n / g, d / g];
  if (d === 1) return `${n}`;
  return `${n < 0 ? '-' : ''}\\frac{${Math.abs(n)}}{${d}}`;
}
// n/√m with √m simplified (√8 = 2√2), as LaTeX
function overRoot(n, m) {
  let s = 1;
  for (let k = 2; k * k <= m; k++) while (m % (k * k) === 0) [m, s] = [m / (k * k), s * k];
  if (m === 1) return frac(n, s);
  const g = gcd(n, s) || 1;
  const [top, bottom] = [n / g, s / g];
  return `${top < 0 ? '-' : ''}\\frac{${Math.abs(top)}}{${bottom === 1 ? '' : bottom}\\sqrt{${m}}}`;
}
// a decimal with at most two places, and a real minus sign
const num = (x) => `${Math.abs(x) < 0.005 ? 0 : +x.toFixed(2)}`.replace('-', '−');
const texNum = (x) => num(x).replace('−', '-');
const twoPlaces = (x) => Math.abs(x * 100 - Math.round(x * 100)) < 1e-9;
const pair = (v) => `\\langle ${texNum(v[0])}, ${texNum(v[1])} \\rangle`;
// = ⟨1.4, 2.8⟩ if that's exact, or else ≈ ⟨1.41, 2.83⟩ (always two places)
const fixed = (x) => x.toFixed(2).replace(/^-(0\.00)$/, '$1');
const equals = (v) => (v.every(twoPlaces) ? `= ${pair(v)}` : `\\approx \\langle ${fixed(v[0])}, ${fixed(v[1])} \\rangle`);
const paren = (n) => (n < 0 ? `(${n})` : `${n}`);

// ---------- the vectors ----------

// Two vectors with whole-number coordinates (grid) or any (eye), that make clear questions:
//   neither is short, and the angle between them is clearly acute or obtuse (22° to 68°, or 112° to 158°);
//   the projections and the perpendicular parts are not short;
//   a and b have clearly different lengths, so that proj_b a and proj_a b look different;
//   every likely mistake in drawing a projection ends far enough from the right answer, and from each other, to
//   tell them apart.
function vectors(r, eye) {
  const one = eye
    ? () => {
        const [t, l] = [r.next() * 2 * Math.PI, 2.6 + 2.4 * r.next()];
        return [l * Math.cos(t), l * Math.sin(t)];
      }
    : () => [r.int(-6, 6), r.int(-4, 4)];
  const [a, b] = [one(), one()];
  if (![a, b].every((v) => inside(v) && len(v) >= 2.2 && len(v) <= 5.6)) return null;
  const t = angle(a, b);
  if (!((t >= 22 && t <= 68) || (t >= 112 && t <= 158))) return null;
  if (Math.min(Math.abs(comp(b, a)), Math.abs(comp(a, b)), len(orth(b, a)), len(orth(a, b))) < 1.3) return null;
  if (Math.abs(len(a) - len(b)) < (eye ? 0.3 * Math.max(len(a), len(b)) : 0.8) || dist(a, b) < 1.2) return null;
  const apart = (vs, tol) => vs.every((t, i) => vs.every((s, j) => j <= i || dist(t, s) >= 2 * tol));
  for (const [onto, of] of [[b, a], [a, b]]) if (!apart([proj(onto, of), ...mistakes(onto, of).map((m) => m.tip)], tolerance(of))) return null;
  if (!apart([orth(b, a), ...orthMistakes(b, a).map((m) => m.tip)], tolerance(a))) return null;
  return [a, b];
}

// The likely wrong tips for proj_onto of, drawn from O: { tip, why } (see check.js for what each says).
export function mistakes(onto, of) {
  const p = proj(onto, of);
  const along = scale(unit(onto), Math.sign(dot(onto, of)) * len(of)); // of turned onto the line, keeping its length
  return [
    { tip: scale(p, -1), why: 'reversed' },
    { tip: proj(of, onto), why: 'swapped' },
    { tip: orth(onto, of), why: 'perpendicular' },
    { tip: of, why: 'itself' },
    { tip: along, why: 'turned' },
  ];
}
// The likely wrong vectors for orth_onto of (as vectors, wherever they start).
export function orthMistakes(onto, of) {
  return [
    { tip: scale(orth(onto, of), -1), why: 'reversed' },
    { tip: of, why: 'again' },
    { tip: scale(proj(onto, of), -1), why: 'back' },
  ];
}

// Another vector, for the sign of a component: its angle with a is acute (25° to 65°), right, or obtuse (115°
// to 155°). It doesn't run along b, and its tip is away from those of a and b.
function another(r, eye, a, b, want) {
  for (let k = 0; k < 300; k++) {
    let u;
    if (want === 'zero') {
      const w = scale(perp(a), r.sign());
      if (eye) u = scale(unit(w), 2.4 + 2.6 * r.next());
      else {
        const g = gcd(w[0], w[1]);
        u = scale(w, r.int(1, 3) / g);
      }
    } else u = eye ? (() => {
      const [t, l] = [r.next() * 2 * Math.PI, 2.4 + 2.6 * r.next()];
      return [l * Math.cos(t), l * Math.sin(t)];
    })() : [r.int(-6, 6), r.int(-4, 4)];
    if (!inside(u) || len(u) < 2 || len(u) > 5.6) continue;
    const t = angle(u, a);
    if (want === 'positive' && !(t >= 25 && t <= 65)) continue;
    if (want === 'negative' && !(t >= 115 && t <= 155)) continue;
    const tb = angle(u, b);
    if (tb < 15 || tb > 165 || dist(u, a) < 1.2 || dist(u, b) < 1.2) continue;
    return u;
  }
  return null;
}

// ---------- the questions ----------

const SIGN_WORD = { positive: 'positive', negative: 'negative', zero: 'zero' };
const ANGLE_WORD = { positive: 'acute', negative: 'obtuse', zero: 'a right angle' };
const signOf = (x) => (Math.abs(x) < 1e-9 ? 'zero' : x > 0 ? 'positive' : 'negative');

function drawPart(P, id) {
  const { a, b, grid } = P;
  const [onto, of, n, m] = id === 'swap' ? [a, b, 'a', 'b'] : [b, a, 'b', 'a'];
  const p = proj(onto, of);
  const acute = dot(onto, of) > 0;
  if (id === 'orth') {
    const o = orth(b, a);
    return {
      id, type: 'draw', want: 'orth', onto: b, of: a, tail: p, vec: o, tol: tolerance(a), names: ['b', 'a'],
      title: 'Draw the orthogonal part',
      ask: `Draw $${ORTH('b', 'a')}.$`,
      hints: [
        `$${ORTH('b', 'a')} = ${V('a')} - ${PROJ('b', 'a')},$ so $${PROJ('b', 'a')} + ${ORTH('b', 'a')} = ${V('a')}.$ Draw it from the tip of $${PROJ('b', 'a')}.$`,
        `$${ORTH('b', 'a')}$ is perpendicular to $${V('b')}$ (the dashed line is the line through $${V('b')}$), and it ends at the tip of $${V('a')}.$`,
      ],
      solution: `$${ORTH('b', 'a')}$ goes from the tip of $${PROJ('b', 'a')}$ to the tip of $${V('a')},$ so that $${PROJ('b', 'a')} + ${ORTH('b', 'a')} = ${V('a')}.$ It is perpendicular to $${V('b')}${grid ? `,$ and here it is $${V('a')} - ${PROJ('b', 'a')} ${equals(o)}.$` : '.$'}`,
    };
  }
  const d = dot(onto, of);
  const nn = dot(onto, onto);
  const hints = [
    `$${PROJ(n, m)}$ lies along the line through $${V(n)}.$ Which way along it? Is the angle between $${V('a')}$ and $${V('b')}$ acute or obtuse?`,
    `Drop a perpendicular from the tip of $${V(m)}$ to the line through $${V(n)}$ (dashed on the picture). $${PROJ(n, m)}$ goes from $O$ to the foot of that perpendicular.`,
  ];
  if (grid) hints.push(`$${PROJ(n, m)} = \\dfrac{${V(m)} \\cdot ${V(n)}}{${V(n)} \\cdot ${V(n)}}\\, ${V(n)} = ${frac(d, nn)}\\, ${pair(onto)}.$`);
  const exact = grid ? `: $${PROJ(n, m)} = \\frac{${V(m)} \\cdot ${V(n)}}{${V(n)} \\cdot ${V(n)}}\\, ${V(n)} = ${frac(d, nn)}\\, ${pair(onto)} ${equals(p)}.$` : '.';
  return {
    id, type: 'draw', want: 'proj', onto, of, tail: [0, 0], vec: p, tol: tolerance(of), names: [n, m],
    title: `Draw proj onto ${n}`,
    ask: `Draw $${PROJ(n, m)}.$`,
    hints,
    solution: `$${PROJ(n, m)}$ goes from $O$ to the foot of the perpendicular from the tip of $${V(m)}$ to the line through $${V(n)}.$ The angle between $${V('a')}$ and $${V('b')}$ is ${acute ? 'acute' : 'obtuse'}, so it points ${acute ? 'the same way as' : 'opposite to'} $${V(n)}${exact.startsWith(':') ? `$${exact}` : '.$'}`,
  };
}

function drawUPart(want) {
  const sign = SIGN_WORD[want];
  return {
    id: 'drawU', type: 'drawU', want, title: `A vector with comp ${sign}`,
    ask: `Draw a vector $${V('u')}$ for which $${COMP('u', 'a')}$ is ${sign}.`,
    hints: [
      `$${COMP('u', 'a')} = \\dfrac{${V('a')} \\cdot ${V('u')}}{|${V('u')}|} = |${V('a')}| \\cos\\theta,$ where $\\theta$ is the angle between $${V('a')}$ and $${V('u')}.$ Its length doesn’t matter, only its direction.`,
      want === 'zero' ? `It’s zero when $${V('u')}$ is perpendicular to $${V('a')}.$` : `It’s ${sign} when the angle between $${V('u')}$ and $${V('a')}$ is ${ANGLE_WORD[want]}: ${want === 'negative' ? 'more' : 'less'} than $90^\\circ.$`,
    ],
    solution: `$${COMP('u', 'a')}$ is ${sign} exactly when the angle between $${V('u')}$ and $${V('a')}$ is ${ANGLE_WORD[want]}${want === 'zero' ? ', so $' + V('u') + '$ is perpendicular to $' + V('a') + '$ (along the dashed line)' : ` (in the shaded half of the plane, on the ${want === 'negative' ? 'other side of the dashed line from' : 'same side of the dashed line as'} $${V('a')}$)`}. Any such $${V('u')}$ is right.`,
  };
}

function signPart(P, id, u, want) {
  const { a, grid } = P;
  const [name, onto, of] = id === 'sign-u' ? ['u', 'u', 'a'] : ['v', 'a', 'v'];
  const d = dot(a, u);
  const value = grid ? `$${V('a')} \\cdot ${V(name)} = ${a[0]}\\cdot${paren(u[0])} + ${a[1]}\\cdot${paren(u[1])} = ${d}$` : '';
  return {
    id, type: 'sign', vec: name, u, answer: want, title: id === 'sign-u' ? 'The sign of comp onto u' : 'The sign of comp onto a',
    ask: `${grid ? `Here $${V(name)} = ${pair(u)}.$ ` : ''}Is $${COMP(onto, of)}$ positive, negative or zero?`,
    hints: [
      `$${COMP(onto, of)} = \\dfrac{${V(of)} \\cdot ${V(onto)}}{|${V(onto)}|},$ so it has the sign of the dot product $${V('a')} \\cdot ${V(name)}.$ That’s positive if the angle between the vectors is acute, zero if it’s a right angle, and negative if it’s obtuse.`,
      grid ? `${value}.` : `Look at the angle between $${V('a')}$ and $${V(name)}.$ Is it more or less than $90^\\circ$?`,
    ],
    solution: `The angle between $${V('a')}$ and $${V(name)}$ is ${ANGLE_WORD[want]}${grid ? `, and ${value}` : ''}, so $${COMP(onto, of)}$ is ${want}.${id === 'sign-v' ? ` (It has the same sign as $${COMP('v', 'a')}$: both have the sign of $${V('a')} \\cdot ${V('v')}.$)` : ''}`,
  };
}

const CAND = ['p', 'q', 'r'];
function pickPart(P, r) {
  const { a, b } = P;
  const p = proj(b, a);
  const pool = [{ tip: proj(a, b), why: 'swapped' }, { tip: scale(p, -1), why: 'reversed' }, { tip: orth(b, a), why: 'perpendicular' }];
  const two = shuffle(r, pool).slice(0, 2);
  const all = shuffle(r, [{ tip: p, why: 'right' }, ...two]);
  // (the tips apart from each other and from the tips of a and b, so that the names can be read)
  const tips = [...all.map((c) => c.tip), a, b];
  if (tips.some((t, i) => tips.some((s, j) => j > i && dist(t, s) < 0.9))) return null;
  const cands = all.map((c, i) => ({ ...c, name: CAND[i] }));
  const right = cands.find((c) => c.why === 'right').name;
  return {
    id: 'pick', type: 'pick', cands, answer: right, acute: dot(a, b) > 0, title: 'Recognize the projection',
    ask: `Which of $${V('p')},$ $${V('q')}$ and $${V('r')}$ (in gray) is $${PROJ('b', 'a')}$?`,
    hints: [`$${PROJ('b', 'a')}$ lies along the line through $${V('b')}.$`, `Its tip is the foot of the perpendicular from the tip of $${V('a')}$ to that line.`],
    solution: `$${V(right)}$ lies along $${V('b')},$ and it ends at the foot of the perpendicular from the tip of $${V('a')}.$`,
  };
}

export const FACTORS = ['1', '2', '-1', '-2'];
function changePart(P, r) {
  const target = r.pick(['proj', 'comp']);
  const which = r.next() < 0.6 ? 'b' : 'a';
  // (a multiple that fits in the picture, with its name)
  const fits = [2, -1, -2].filter((k) => {
    const v = scale(P[which], k);
    return Math.abs(v[0]) <= 7.2 && Math.abs(v[1]) <= 4.9;
  });
  const k = r.pick(fits);
  const kv = `${k === -1 ? '-' : k}${V(which)}`;
  const answer = which === 'a' ? `${k}` : target === 'proj' ? '1' : `${Math.sign(k)}`;
  const T = target === 'proj' ? PROJ : COMP;
  // (proj_{2b} a, with the arrow over b alone; or proj_b (2a))
  const was = T('b', 'a');
  const now = which === 'b' ? T('b', 'a').replace(`_{${V('b')}}`, `_{${kv}}`) : `${T('b', 'a').replace(` ${V('a')}`, '')}(${kv})`;
  const why = {
    'proj b': `$${now} = \\dfrac{${V('a')} \\cdot (${kv})}{(${kv}) \\cdot (${kv})}\\,(${kv}) = \\dfrac{(${k})(${k})}{${k * k}}\\, ${was} = ${was}.$ The line through $${kv}$ is the line through $${V('b')},$ and the perpendicular from the tip of $${V('a')}$ meets it at the same point.`,
    'comp b': `$${now} = \\dfrac{${V('a')} \\cdot (${kv})}{|${kv}|} = \\dfrac{${k}\\, ${V('a')} \\cdot ${V('b')}}{${Math.abs(k)}\\, |${V('b')}|} = ${k > 0 ? '' : '-'}${was}.$ Only the direction of $${kv}$ matters, ${k > 0 ? 'and it’s the same as that of $' + V('b') + '$' : 'and it’s opposite to that of $' + V('b') + '$, so the sign changes'}.`,
    'proj a': `$${now} = \\dfrac{(${kv}) \\cdot ${V('b')}}{${V('b')} \\cdot ${V('b')}}\\, ${V('b')} = ${k}\\, ${was}.$ Multiplying $${V('a')}$ by $${k}$ multiplies its projection by $${k}$ too.`,
    'comp a': `$${now} = \\dfrac{(${kv}) \\cdot ${V('b')}}{|${V('b')}|} = ${k}\\, ${was}.$ Multiplying $${V('a')}$ by $${k}$ multiplies its component by $${k}$ too.`,
  }[`${target} ${which}`];
  return {
    id: 'change', type: 'change', target, which, k, answer, title: `Change ${which}`,
    ask: `Suppose that $${V(which)}$ is replaced by $${kv}$ (dashed). How does $${now}$ compare with $${was}$?`,
    hints: [
      target === 'proj' ? `$${PROJ('b', 'a')} = \\dfrac{${V('a')} \\cdot ${V('b')}}{${V('b')} \\cdot ${V('b')}}\\, ${V('b')}.$ What happens to each part?` : `$${COMP('b', 'a')} = \\dfrac{${V('a')} \\cdot ${V('b')}}{|${V('b')}|}.$ What happens to the top and to the bottom?`,
      which === 'b' ? `Think about the picture: does the line through $${kv}$ differ from the line through $${V('b')}$? Does its direction?` : `Think about the picture: where is the tip of $${kv}$, and where is the foot of the perpendicular from it?`,
    ],
    solution: why,
  };
}

function numberPart(P, r) {
  const { a, b } = P;
  const onto = r.pick(['b', 'a']);
  const [u, w, n, m] = onto === 'b' ? [b, a, 'b', 'a'] : [a, b, 'a', 'b'];
  const d = dot(u, w);
  const nn = dot(u, u);
  const value = d / Math.sqrt(nn);
  const exact = overRoot(d, nn);
  const parts = `$${V(m)} \\cdot ${V(n)} = ${w[0]}\\cdot${paren(u[0])} + ${w[1]}\\cdot${paren(u[1])} = ${d}$ and $|${V(n)}| = \\sqrt{${u[0] ** 2} + ${u[1] ** 2}} = \\sqrt{${nn}}.$`;
  return {
    id: 'number', type: 'number', value, onto: n, of: m, what: COMP(n, m), title: 'Compute the component',
    // the likely wrong answers (see check.js)
    wrong: { dot: d, over2: d / nn, other: d / Math.sqrt(dot(w, w)), length: len(w), sign: -value },
    ask: `Find $${COMP(n, m)}.$ Give it exactly (such as <code>7/sqrt(5)</code>) or as a decimal to two places.`,
    hints: [`$${COMP(n, m)} = \\dfrac{${V(m)} \\cdot ${V(n)}}{|${V(n)}|}.$`, parts],
    solution: `${parts.replace(/\.\$$/, ',$')} so $${COMP(n, m)} = \\dfrac{${V(m)} \\cdot ${V(n)}}{|${V(n)}|} = ${exact}${Number.isInteger(value) ? '' : twoPlaces(value) ? ` = ${texNum(value)}` : ` \\approx ${fixed(value)}`}.$`,
  };
}

function longerPart(P) {
  const { a, b } = P;
  const answer = len(a) > len(b) ? 'ontob' : 'ontoa';
  const [L, S] = answer === 'ontob' ? ['a', 'b'] : ['b', 'a'];
  return {
    id: 'number', type: 'longer', answer, title: 'Which projection is longer',
    ask: `Which is longer: $${PROJ('b', 'a')}$ or $${PROJ('a', 'b')}$?`,
    hints: [`$|${PROJ('b', 'a')}| = |${V('a')}|\\,|\\cos\\theta|,$ where $\\theta$ is the angle between $${V('a')}$ and $${V('b')}.$ What is $|${PROJ('a', 'b')}|$?`],
    solution: `$|${PROJ('b', 'a')}| = |${V('a')}|\\,|\\cos\\theta|$ and $|${PROJ('a', 'b')}| = |${V('b')}|\\,|\\cos\\theta|,$ with the same angle $\\theta.$ So the longer one is the projection of the longer vector: $${PROJ(S, L)},$ since $${V(L)}$ is longer than $${V(S)}.$`,
  };
}

export function shuffle(r, xs) {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = r.int(0, i);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Questions that show an answer to another come after it: the candidates of 'pick' show both projections.
const AFTER = { pick: ['proj', 'swap'] };
const inOrder = (ids) => ids.every((id, i) => (AFTER[id] || []).every((first) => !ids.includes(first) || ids.indexOf(first) < i));

// The problem for a code. only: the ids of the questions to ask (all of them if null), in random order.
export function generate(kind, seed, only = null) {
  const r = makeRng(seed * 7919 + SALT[kind]);
  const eye = kind === 'eye';
  for (let tries = 1; tries < 5000; tries++) {
    const ab = vectors(r, eye);
    if (!ab) continue;
    const [a, b] = ab;
    const P = { kind, seed, a, b, grid: !eye };
    const [s1, s2] = shuffle(r, ['positive', 'negative', 'zero']);
    const u = another(r, eye, a, b, s1);
    const v = another(r, eye, a, b, s2);
    if (!u || !v || dist(u, v) < 1) continue;
    const pick = pickPart(P, r);
    if (!pick) continue;
    const want = r.next() < 0.45 ? 'negative' : r.next() < 0.64 ? 'zero' : 'positive';
    const all = [drawPart(P, 'proj'), drawPart(P, 'swap'), drawPart(P, 'orth'), drawUPart(want), signPart(P, 'sign-u', u, s1), signPart(P, 'sign-v', v, s2), pick, changePart(P, r), eye ? longerPart(P) : numberPart(P, r)];
    let order = shuffle(r, all);
    while (!inOrder(order.map((q) => q.id))) order = shuffle(r, all);
    const parts = only ? order.filter((q) => only.includes(q.id)) : order;
    const intro = eye
      ? `The vectors $${V('a')}$ and $${V('b')}$ start at the point $O.$ There are no coordinates: answer by looking at the picture.`
      : `The vectors $${V('a')} = ${pair(a)}$ and $${V('b')} = ${pair(b)}$ start at the origin $O.$`;
    return { ...P, tries, parts: parts.length ? parts : order, intro };
  }
  throw new Error(`no problem for ${kind}-${seed}`);
}

// (for the tests)
export const _ = { frac, overRoot, num, vectors, another, inOrder, add, sub };
