// The problems. Each is one question about two vectors a and b drawn from the same point O, and comes from a code,
// kind-type-seed, such as grid-draw-4821. The kinds:
//   grid  a and b have whole-number coordinates, drawn on a grid with the coordinates given;
//   eye   no grid and no coordinates: the question is answered by looking at the picture.
// The types (each question is { type, ask, hints, solution, … }):
//   'draw'    draw proj_b a, from O, and then orth_b a, from its tip; or proj_a b and orth_a b. The two drawings are
//             its steps, asked one at a time, each with its own ask, hints and solution (and no ask for the whole)
//   'sign'    the sign of comp_b a or of comp_a b
//   'which'   given the sign of comp_b a, which of three vectors could be b
//   'pick'    which of three vectors is proj_b a, or orth_b a (or the same with a and b exchanged)
//   'change'  what happens to proj_b a or comp_b a when a or b is replaced by a multiple of it
//   'number'  (grid) the value of comp_b a or comp_a b, typed in
//   'vector'  (grid) the coordinates of proj_b a, and then of orth_b a (or the same with a and b exchanged), typed in.
//             Like 'draw', it has two steps
//   'longer'  (eye) which is longer, proj_b a or proj_a b
import { makeRng } from './rng.js';
import { add, sub, scale, dot, len, dist, unit, perp, angle, comp, proj, orth } from './vec.js';

export const KINDS = ['grid', 'eye'];
const ALL = ['draw', 'sign', 'which', 'pick', 'change', 'number', 'vector', 'longer'];
// The types of question for each kind
export const TYPES = { grid: ALL.filter((t) => t !== 'longer'), eye: ALL.filter((t) => t !== 'number' && t !== 'vector') };
// The two buttons at the top. Geometric problems have no coordinates, since they wouldn't be used.
export const MODES = { geometric: { kind: 'eye', types: TYPES.eye }, compute: { kind: 'grid', types: ['number', 'vector'] } };
// Part of each problem's seed. Don't change these numbers: a code would then open another problem.
const SALT = { grid: 1, eye: 2, draw: 10, sign: 20, which: 30, pick: 40, change: 50, number: 60, longer: 70, vector: 80 };

// The types, by group, for questions=draw,sign in the address.
export const GROUPS = { draw: ['draw'], sign: ['sign', 'which'], pick: ['pick'], change: ['change'], number: ['number', 'vector', 'longer'] };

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
    ? () => someVector(r)
    : () => [r.int(-6, 6), r.int(-4, 4)];
  const [a, b] = [one(), one()];
  if (![a, b].every(goodLength)) return null;
  const t = angle(a, b);
  if (!((t >= 22 && t <= 68) || (t >= 112 && t <= 158))) return null;
  if (Math.min(Math.abs(comp(b, a)), Math.abs(comp(a, b)), len(orth(b, a)), len(orth(a, b))) < 1.3) return null;
  if (Math.abs(len(a) - len(b)) < (eye ? 0.3 * Math.max(len(a), len(b)) : 0.8) || dist(a, b) < 1.2) return null;
  const apart = (vs, tol) => vs.every((t, i) => vs.every((s, j) => j <= i || dist(t, s) >= 2 * tol));
  for (const [onto, of] of [[b, a], [a, b]]) if (!apart([proj(onto, of), ...mistakes(onto, of).map((m) => m.tip)], tolerance(of))) return null;
  for (const [onto, of] of [[b, a], [a, b]]) if (!apart([orth(onto, of), ...orthMistakes(onto, of).map((m) => m.tip)], tolerance(of))) return null;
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

// Another vector from O, at an angle with a that is acute (25° to 65°), right, or obtuse (115° to 155°).
function another(r, eye, a, want) {
  if (want === 'zero') {
    const w = scale(perp(a), r.sign());
    return eye ? scale(unit(w), 2.4 + 2.6 * r.next()) : scale(w, r.int(1, 3) / gcd(w[0], w[1]));
  }
  for (;;) {
    const u = eye ? someVector(r) : [r.int(-6, 6), r.int(-4, 4)];
    const t = len(u) ? angle(u, a) : 0;
    if (want === 'positive' ? t >= 25 && t <= 65 : t >= 115 && t <= 155) return u;
  }
}
function someVector(r) {
  const [t, l] = [r.next() * 2 * Math.PI, 2.6 + 2.4 * r.next()];
  return [l * Math.cos(t), l * Math.sin(t)];
}
const goodLength = (v) => inside(v) && len(v) >= 2.2 && len(v) <= 5.6;
// Two vectors at a right angle, or null
function rightAngled(r, eye) {
  const a = eye ? someVector(r) : [r.int(-6, 6), r.int(-4, 4)];
  if (!goodLength(a)) return null;
  const b = another(r, eye, a, 'zero');
  return goodLength(b) ? [a, b] : null;
}

// ---------- the questions ----------

const ANGLE_WORD = { positive: 'acute', negative: 'obtuse', zero: 'a right angle' };
const signOf = (x) => (Math.abs(x) < 1e-9 ? 'zero' : x > 0 ? 'positive' : 'negative');
// a · b worked out, as LaTeX
const dotSum = (u, v) => `${u[0]}\\cdot${paren(v[0])} + ${paren(u[1])}\\cdot${paren(v[1])} = ${dot(u, v)}`;
// Which way around a question goes: { onto, of, n, m }, with n and m their names
const eitherWay = ({ a, b }, r) => (r.next() < 0.5 ? { onto: b, of: a, n: 'b', m: 'a' } : { onto: a, of: b, n: 'a', m: 'b' });

// Two drawings, one after the other: proj_onto of, and then orth_onto of.
function drawPart(P, r) {
  const { grid } = P;
  const { onto, of, n, m } = eitherWay(P, r);
  const p = proj(onto, of);
  const o = orth(onto, of);
  const acute = dot(onto, of) > 0;
  const d = dot(onto, of);
  const nn = dot(onto, onto);
  const [PR, OR] = [PROJ(n, m), ORTH(n, m)];
  const same = { onto, of, tol: tolerance(of), names: [n, m] };
  const hints = [
    `$${PR}$ lies along the line through $${V(n)}.$ Which way along it? Is the angle between $${V('a')}$ and $${V('b')}$ acute or obtuse?`,
    `Drop a perpendicular from the tip of $${V(m)}$ to the line through $${V(n)}$ (dashed on the picture). $${PR}$ goes from $O$ to the foot of that perpendicular.`,
  ];
  if (grid) hints.push(`$${PR} = \\dfrac{${V(m)} \\cdot ${V(n)}}{${V(n)} \\cdot ${V(n)}}\\, ${V(n)} = ${frac(d, nn)}\\, ${pair(onto)}.$`);
  const exact = grid ? `: $${PR} = \\frac{${V(m)} \\cdot ${V(n)}}{${V(n)} \\cdot ${V(n)}}\\, ${V(n)} = ${frac(d, nn)}\\, ${pair(onto)} ${equals(p)}.$` : '.';
  return {
    type: 'draw',
    steps: [
      {
        ...same, want: 'proj', tail: [0, 0], vec: p,
        ask: `Draw $${PR}.$`,
        hints,
        solution: `$${PR}$ goes from $O$ to the foot of the perpendicular from the tip of $${V(m)}$ to the line through $${V(n)}.$ The angle between $${V('a')}$ and $${V('b')}$ is ${acute ? 'acute' : 'obtuse'}, so it points ${acute ? 'the same way as' : 'opposite to'} $${V(n)}${exact.startsWith(':') ? `$${exact}` : '.$'}`,
      },
      {
        ...same, want: 'orth', tail: p, vec: o,
        ask: `Now draw $${OR}.$`,
        hints: [
          `$${OR} = ${V(m)} - ${PR},$ so $${PR} + ${OR} = ${V(m)}.$ Draw it from the tip of $${PR}.$`,
          `$${OR}$ is perpendicular to $${V(n)}$ (the dashed line is the line through $${V(n)}$), and it ends at the tip of $${V(m)}.$`,
        ],
        solution: `$${OR}$ goes from the tip of $${PR}$ to the tip of $${V(m)},$ so that $${PR} + ${OR} = ${V(m)}.$ It is perpendicular to $${V(n)}${grid ? `,$ and here it is $${V(m)} - ${PR} ${equals(o)}.$` : '.$'}`,
      },
    ],
  };
}

function signPart(P, r) {
  const { a, b, grid } = P;
  const { n, m } = eitherWay(P, r);
  const answer = signOf(dot(a, b));
  const value = `$${V('a')} \\cdot ${V('b')} = ${dotSum(a, b)}$`;
  return {
    type: 'sign', answer, onto: n,
    ask: `Is $${COMP(n, m)}$ positive, negative or zero?`,
    hints: [
      `$${COMP(n, m)} = \\dfrac{${V(m)} \\cdot ${V(n)}}{|${V(n)}|},$ so it has the sign of the dot product $${V('a')} \\cdot ${V('b')}.$ That’s positive if the angle between the vectors is acute, zero if it’s a right angle, and negative if it’s obtuse.`,
      grid ? `${value}.` : `Look at the angle between $${V('a')}$ and $${V('b')}.$ Is it more or less than $90^\\circ$?`,
    ],
    solution: `The angle between $${V('a')}$ and $${V('b')}$ is ${ANGLE_WORD[answer]}${grid ? `, and ${value}` : ''}, so $${COMP(n, m)}$ is ${answer}. (So is $${COMP(m, n)}$: both have the sign of $${V('a')} \\cdot ${V('b')}.$)`,
  };
}

const CAND = ['p', 'q', 'r'];
const LIST = `$${V('p')},$ $${V('q')}$ and $${V('r')}$`;
const spread = (tips) => tips.every((t, i) => tips.every((s, j) => j <= i || dist(t, s) >= 0.9));
function pickPart(P, r) {
  const { a, b } = P;
  const { onto, of, n, m } = eitherWay(P, r);
  const target = r.next() < 0.6 ? 'proj' : 'orth';
  const [p, o] = [proj(onto, of), orth(onto, of)];
  const pool = target === 'proj'
    ? [{ tip: proj(of, onto), why: 'swapped' }, { tip: scale(p, -1), why: 'reversed' }, { tip: o, why: 'perpendicular' }]
    : [{ tip: orth(of, onto), why: 'swapped' }, { tip: scale(o, -1), why: 'reversed' }, { tip: p, why: 'along' }];
  const two = shuffle(r, pool).slice(0, 2);
  const all = shuffle(r, [{ tip: target === 'proj' ? p : o, why: 'right' }, ...two]);
  // (the tips apart from each other and from the tips of a and b, so that the names can be read)
  if (!spread([...all.map((c) => c.tip), a, b]) || !all.every((c) => inside(c.tip))) return null;
  const cands = all.map((c, i) => ({ ...c, name: CAND[i] }));
  const right = cands.find((c) => c.why === 'right').name;
  const same = { type: 'pick', target, cands, answer: right, acute: dot(a, b) > 0, names: [n, m], onto, of };
  if (target === 'orth') return {
    ...same,
    ask: `Which of ${LIST} (in gray) is $${ORTH(n, m)}$? Remember that we usually draw $${ORTH(n, m)}$ from the tip of $${PROJ(n, m)}$ to the tip of $${V(m)}.$ Here it has been moved to start at $O.$`,
    hints: [`$${ORTH(n, m)} = ${V(m)} - ${PROJ(n, m)}$ is perpendicular to $${V(n)}.$`, `$${PROJ(n, m)} + ${ORTH(n, m)} = ${V(m)},$ so $${ORTH(n, m)}$ points from the line through $${V(n)}$ toward the tip of $${V(m)}.$`],
    solution: `$${V(right)}$ is perpendicular to $${V(n)},$ and it is the same vector as the one from the foot of the perpendicular to the tip of $${V(m)}$ (dashed).`,
  };
  return {
    ...same,
    ask: `Which of ${LIST} (in gray) is $${PROJ(n, m)}$?`,
    hints: [`$${PROJ(n, m)}$ lies along the line through $${V(n)}.$`, `Its tip is the foot of the perpendicular from the tip of $${V(m)}$ to that line.`],
    solution: `$${V(right)}$ lies along the line through $${V(n)},$ and it ends at the foot of the perpendicular from the tip of $${V(m)}.$`,
  };
}

// Only a is shown, with three vectors that could be b: comp_b a is positive for one, negative for one, zero for one.
function whichPart(P, r) {
  const { a, grid } = P;
  const want = r.pick(['positive', 'negative', 'zero']);
  const cands = shuffle(r, ['positive', 'negative', 'zero']).map((sign, i) => ({ sign, name: CAND[i], tip: another(r, !grid, a, sign) }));
  if (!cands.every((c) => goodLength(c.tip)) || !spread([a, ...cands.map((c) => c.tip)])) return null;
  const c = cands.find((k) => k.sign === want);
  const C = COMP('b', 'a');
  return {
    type: 'which', want, cands, answer: c.name,
    ask: `Suppose that $${C}$ is ${want}. Which of ${LIST} could be $${V('b')}$?`,
    hints: [
      `$${C} = \\dfrac{${V('a')} \\cdot ${V('b')}}{|${V('b')}|} = |${V('a')}| \\cos\\theta,$ where $\\theta$ is the angle between $${V('a')}$ and $${V('b')}.$ The length of $${V('b')}$ doesn’t matter, only its direction.`,
      want === 'zero' ? `It’s zero when $${V('b')}$ is perpendicular to $${V('a')}.$` : `It’s ${want} when the angle between $${V('b')}$ and $${V('a')}$ is ${ANGLE_WORD[want]}: ${want === 'negative' ? 'more' : 'less'} than $90^\\circ.$`,
    ],
    solution: `The angle between $${V('a')}$ and $${V(c.name)}$ is ${ANGLE_WORD[want]}${grid ? `, and $${V('a')} \\cdot ${V(c.name)} = ${dotSum(a, c.tip)}$` : ''}, so $${COMP(c.name, 'a')}$ is ${want}. The component is positive on the side of the dashed line where $${V('a')}$ is, negative on the other side, and zero along the line.`,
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
    type: 'change', target, which, k, answer,
    ask: `Suppose that $${V(which)}$ is replaced by $${kv}$ (dashed). How does $${now}$ compare with $${was}$?`,
    hints: [
      target === 'proj' ? `$${PROJ('b', 'a')} = \\dfrac{${V('a')} \\cdot ${V('b')}}{${V('b')} \\cdot ${V('b')}}\\, ${V('b')}.$ What happens to each part?` : `$${COMP('b', 'a')} = \\dfrac{${V('a')} \\cdot ${V('b')}}{|${V('b')}|}.$ What happens to the top and to the bottom?`,
      which === 'b' ? `Think about the picture: does the line through $${kv}$ differ from the line through $${V('b')}$? Does its direction?` : `Think about the picture: where is the tip of $${kv}$, and where is the foot of the perpendicular from it?`,
    ],
    solution: why,
  };
}

function numberPart(P, r) {
  const { onto: u, of: w, n, m } = eitherWay(P, r);
  const d = dot(u, w);
  const nn = dot(u, u);
  const value = d / Math.sqrt(nn);
  const exact = overRoot(d, nn);
  const parts = `$${V(m)} \\cdot ${V(n)} = ${dotSum(w, u)}$ and $|${V(n)}| = \\sqrt{${u[0] ** 2} + ${u[1] ** 2}} = \\sqrt{${nn}}.$`;
  return {
    type: 'number', value, onto: n, of: m, what: COMP(n, m),
    // the likely wrong answers (see check.js)
    wrong: { dot: d, over2: d / nn, other: d / Math.sqrt(dot(w, w)), length: len(w), sign: -value },
    ask: `Find $${COMP(n, m)}.$ Give it exactly (such as <code>7/sqrt(5)</code>) or as a decimal to two places.`,
    hints: [`$${COMP(n, m)} = \\dfrac{${V(m)} \\cdot ${V(n)}}{|${V(n)}|}.$`, parts],
    solution: `${parts.replace(/\.\$$/, ',$')} so $${COMP(n, m)} = \\dfrac{${V(m)} \\cdot ${V(n)}}{|${V(n)}|} = ${exact}${Number.isInteger(value) ? '' : twoPlaces(value) ? ` = ${texNum(value)}` : ` \\approx ${fixed(value)}`}.$`,
  };
}

// The coordinates of proj_onto of, and then of orth_onto of
function vectorPart(P, r) {
  const { onto: u, of: w, n, m } = eitherWay(P, r);
  const [d, nn] = [dot(u, w), dot(u, u)];
  const [PR, OR] = [PROJ(n, m), ORTH(n, m)];
  const [p, o] = [proj(u, w), orth(u, w)];
  // top/nn exactly, and in decimals too unless it's in whole numbers
  const exact = (top) => (top.every((x) => x % nn === 0) ? `= ${pair(scale(top, 1 / nn))}` : `= \\left\\langle ${frac(top[0], nn)}, ${frac(top[1], nn)} \\right\\rangle ${equals(scale(top, 1 / nn))}`);
  const dots = `$${V(m)} \\cdot ${V(n)} = ${dotSum(w, u)}$ and $${V(n)} \\cdot ${V(n)} = ${dotSum(u, u)}`;
  const same = { names: [n, m], onto: u, of: w };
  const how = 'Give each coordinate exactly (such as <code>-9/25</code>) or as a decimal to two places.';
  return {
    type: 'vector',
    steps: [
      {
        ...same, want: 'proj', vec: p, what: PR,
        ask: `Find the coordinates of $${PR}.$ ${how}`,
        hints: [`$${PR} = \\dfrac{${V(m)} \\cdot ${V(n)}}{${V(n)} \\cdot ${V(n)}}\\, ${V(n)}.$`, `${dots}.$`],
        solution: `${dots},$ so $${PR} = \\dfrac{${V(m)} \\cdot ${V(n)}}{${V(n)} \\cdot ${V(n)}}\\, ${V(n)} = ${frac(d, nn)}\\, ${pair(u)} ${exact(scale(u, d))}.$`,
      },
      {
        ...same, want: 'orth', vec: o, what: OR,
        ask: `Now find the coordinates of $${OR}.$`,
        hints: [`$${OR} = ${V(m)} - ${PR}.$`, `It is perpendicular to $${V(n)},$ so you can check your answer: its dot product with $${V(n)}$ is $0.$`],
        solution: `$${OR} = ${V(m)} - ${PR} ${exact(sub(scale(w, nn), scale(u, d)))}.$ Its dot product with $${V(n)}$ is $0,$ since they are perpendicular.`,
      },
    ],
  };
}

function longerPart(P) {
  const { a, b } = P;
  // (clear by eye: one vector is at least half again as long as the other, and so is its projection, by a unit or more)
  const [short, long] = [len(a), len(b)].sort((x, y) => x - y);
  if (long < 1.5 * short || Math.abs(Math.abs(comp(b, a)) - Math.abs(comp(a, b))) < 1) return null;
  const answer = len(a) > len(b) ? 'ontob' : 'ontoa';
  const [L, S] = answer === 'ontob' ? ['a', 'b'] : ['b', 'a'];
  return {
    type: 'longer', answer,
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

const PART = { draw: drawPart, sign: signPart, which: whichPart, pick: pickPart, change: changePart, number: numberPart, vector: vectorPart, longer: longerPart };

// The problem for a code: { kind, type, seed, a, b, grid, intro, part }, with b null when the question asks for it.
export function generate(kind, type, seed) {
  const r = makeRng(seed * 7919 + SALT[kind] + SALT[type]);
  const eye = kind === 'eye';
  const right = type === 'sign' && r.next() < 1 / 3; // (comp is zero)
  for (let tries = 1; tries < 100000; tries++) {
    const ab = right ? rightAngled(r, eye) : vectors(r, eye);
    if (!ab) continue;
    const P = { kind, type, seed, a: ab[0], b: type === 'which' ? null : ab[1], grid: !eye };
    const part = PART[type](P, r);
    if (!part) continue;
    const { a, b } = P;
    const given = (n, v) => `$${V(n)}${eye ? '' : ` = ${pair(v)}`}$`;
    const intro = b
      ? `The vectors ${given('a', a)} and ${given('b', b)} start at ${eye ? 'the point' : 'the origin'} $O.$`
      : `The vectors ${given('a', a)}, ${given('p', part.cands[0].tip)}, ${given('q', part.cands[1].tip)} and ${given('r', part.cands[2].tip)} start at ${eye ? 'the point' : 'the origin'} $O.$`;
    return { ...P, tries, part, intro };
  }
  throw new Error(`no problem for ${kind}-${type}-${seed}`);
}

// (for the tests)
export const _ = { frac, overRoot, num, add, sub };
