// Limits from a graph, and continuity read off a graph.
import { randomGraph } from './graphs.js';
import { limitGraph } from './figures.js';
import { checkValue, combine, valueOf, DNE } from './check.js';
import { limTex, row, weighted, shuffler } from './common.js';

const vtex = (y) => (y === Infinity ? '\\infty' : y === -Infinity ? '-\\infty' : `${y}`);
// a value as a "wrong" entry for checkValue: a number, or 'inf' / 'ninf' / 'undef'
const asWrong = (y) => (y === null ? 'undef' : y === Infinity ? 'inf' : y === -Infinity ? 'ninf' : y);

// Other breaks to go with the one asked about: one or two, at most one more asymptote.
function others(r, asked) {
  const n = r.next() < 0.5 ? 1 : 2;
  const out = [];
  for (let i = 0; i < n; i++) {
    let t;
    do t = r.pick(['hole', 'jump', 'jump', 'va', 'smooth']);
    while (t === 'va' && [asked, ...out].includes('va'));
    out.push(t);
  }
  return out;
}

// What the graph does on one side of c, in words.
function sideWords(y, side, c) {
  const from = side === '-' ? 'From the left' : 'From the right';
  if (y === Infinity) return `${from}, the graph rises without bound along the asymptote $x = ${c},$ so $${limTex(c, side)} f(x) = \\infty.$`;
  if (y === -Infinity) return `${from}, the graph falls without bound along the asymptote $x = ${c},$ so $${limTex(c, side)} f(x) = -\\infty.$`;
  return `${from}, the graph approaches the height $${y},$ so $${limTex(c, side)} f(x) = ${y}.$`;
}
function valueWords(b) {
  if (b.fc === null) return `There is no filled dot on the line $x = ${b.c}${b.type === 'va' ? '' : ' (an open circle is a point that is not on the graph)'},$ so $f(${b.c})$ is undefined.`;
  if (b.type === 'smooth') return `The graph goes through $(${b.c}, ${b.fc}),$ so $f(${b.c}) = ${b.fc}.$`;
  return `The filled dot at $(${b.c}, ${b.fc})$ is on the graph, so $f(${b.c}) = ${b.fc}.$`;
}

// ---------- limits from a graph ----------

export function genGraph(r) {
  const type = weighted(r, [[30, 'hole'], [35, 'jump'], [20, 'va'], [15, 'smooth']]);
  const G = randomGraph(r, [type, ...others(r, type)]);
  const b = G.asked;
  const c = b.c;
  const same = b.L === b.R;
  const T = { l: valueOf(b.L), r: valueOf(b.R), t: same ? valueOf(b.L) : DNE, v: valueOf(b.fc) };
  const L = { l: `${limTex(c, '-')} f(x)`, r: `${limTex(c, '+')} f(x)`, t: `${limTex(c)} f(x)`, v: `f(${c})` };
  const fcWhy = `That’s $f(${c}),$ the height of the filled dot. A limit is about the values of $f$ <i>near</i> $x = ${c},$ not at it: follow the curve toward $x = ${c}.$`;
  const sideOpts = (mine, theirs, side) => ({
    wrongs: [
      ...(theirs !== mine ? [[asWrong(theirs), `That’s the limit from the ${side === '-' ? 'right' : 'left'}. Come toward $x = ${c}$ from the ${side === '-' ? 'left' : 'right'}: ${side === '-' ? 'the part of the graph just to the left of the line' : 'the part of the graph just to the right of the line'} $x = ${c}.$`]] : []),
      ...(b.fc !== null && b.fc !== mine ? [[b.fc, fcWhy]] : []),
    ],
    signWhy: 'Check the sign: beside the asymptote, does that side of the graph go up or down?',
    fallback: `Not quite. Follow the curve toward $x = ${c}$ from the ${side === '-' ? 'left' : 'right'}: what height does it approach?`,
  });
  const twoOpts = same
    ? {
        wrongs: [
          ...(b.fc !== null && b.fc !== b.L ? [[b.fc, fcWhy]] : []),
          ['dne', `The graph approaches the same ${Number.isFinite(b.L) ? 'height' : 'way'} from both sides, so the limit ${Number.isFinite(b.L) ? 'exists' : `is $${vtex(b.L)}$`}, whatever happens at $x = ${c}$ itself.`],
          ['undef', `The graph approaches the same height from both sides, so the limit exists, whatever happens at $x = ${c}$ itself.`],
        ],
        fallback: 'Not quite. Where does the graph go as $x$ approaches from either side?',
      }
    : {
        dneWhy: `The two-sided limit exists only if the limits from the left and the right are the same. Here they aren’t.`,
        fallback: 'Not quite.',
      };
  const valueOpts = {
    wrongs: [
      ...[b.L, b.R].filter((y) => Number.isFinite(y) && y !== b.fc).map((y) => [y, `There’s an open circle at $(${c}, ${y}){:}$ that point is <i>not</i> on the graph. $f(${c})$ is the height of a <i>filled</i> dot on the line $x = ${c}$ (if there is one).`]),
    ],
    undefWhy: `There’s no filled dot on the line $x = ${c},$ so there’s no point of the graph there: $f(${c})$ is undefined. (An open circle is not on the graph.)`,
    defWhy: `Look for a filled dot on the line $x = ${c}{:}$ ${b.type === 'smooth' ? 'here the graph goes straight through it' : 'there is one'}, and its height is $f(${c}).$`,
    fallback: `Not quite. $f(${c})$ is the height of the point of the graph on the line $x = ${c}.$`,
  };
  const OPTS = { l: sideOpts(b.L, b.R, '-'), r: sideOpts(b.R, b.L, '+'), t: twoOpts, v: valueOpts };
  const keys = ['l', 'r', 't', 'v'];
  const twoWords = same
    ? Number.isFinite(b.L)
      ? `The limits from the two sides are both $${b.L},$ so $${L.t} = ${b.L}.$`
      : `Both sides go to $${vtex(b.L)},$ so $${L.t} = ${vtex(b.L)}.$`
    : `The limits from the two sides are not the same, so $${L.t}$ does not exist.`;
  return {
    prompt: `The graph of $y = f(x)$ is shown. Find each limit and the value of $f$. (Type the answers, or use the buttons for $\\infty,$ $-\\infty,$ a limit that does not exist, or a value that is undefined.)`,
    figure: () => limitGraph(G),
    ref: 'graph',
    steps: [
      {
        rows: keys.map((k) => row(`${L[k]} =`, k, undefined, k === 'v' ? 'value' : undefined)),
        check: (v) => combine(keys.map((k) => ({ key: k, label: L[k], res: checkValue(v[k], T[k], OPTS[k]) }))),
        answer: Object.fromEntries(keys.map((k) => [k, T[k].plain])),
        hints: [
          `For $${L.l},$ trace the graph toward $x = ${c}$ from the left and see what height it approaches; for the limit from the right, come from the right. What happens <i>at</i> $x = ${c}$ doesn’t matter for a limit.`,
          `The two-sided limit exists only if the limits from the two sides agree. $f(${c})$ is the height of the filled dot on the line $x = ${c}$; if there isn’t one, $f(${c})$ is undefined. An open circle is a point that is <i>not</i> on the graph.`,
        ],
      },
    ],
    solution: `<p>${sideWords(b.L, '-', c)}</p><p>${sideWords(b.R, '+', c)}</p><p>${twoWords}</p><p>${valueWords(b)}</p>${limitGraph(G, { mark: c, maxw: 400 })}`,
    graph: G,
  };
}

// ---------- continuity from a graph ----------

const KIND_OPTIONS = ['continuous', 'removable', 'jump', 'infinite'];
const KIND_LABEL = {
  continuous: '$f$ is continuous there',
  removable: 'A removable discontinuity',
  jump: 'A jump discontinuity',
  infinite: 'An infinite discontinuity',
};
const KIND_DEF = {
  continuous: '$f$ is continuous at a point when its limit there equals its value: the graph goes through without a break.',
  removable: 'A removable discontinuity is a hole: the limit exists, but $f$ is undefined there or has another value.',
  jump: 'A jump discontinuity is where the limits from the left and the right are different numbers.',
  infinite: 'An infinite discontinuity is at a vertical asymptote: the values go to $\\infty$ or $-\\infty.$',
};
const KIND_OF = { smooth: 'continuous', hole: 'removable', jump: 'jump', va: 'infinite' };

function whatHappens(b) {
  const c = b.c;
  if (b.type === 'smooth') return `At $x = ${c}$ the graph goes straight through $(${c}, ${b.fc}){:}$ $${limTex(c)} f(x) = ${b.L} = f(${c}).$`;
  if (b.type === 'hole') return `At $x = ${c},$ the limit is $${b.L}$ (from both sides), but ${b.fc === null ? `$f(${c})$ is undefined` : `$f(${c}) = ${b.fc}$`}.`;
  if (b.type === 'jump') return `At $x = ${c},$ the limit from the left is $${b.L}$ and the limit from the right is $${b.R}.$`;
  return `At $x = ${c}$ there is a vertical asymptote.`;
}

const COND = [
  ['ok', '$f$ is continuous there'],
  ['undef', '$f(c)$ is undefined'],
  ['dne', '$\\lim_{x \\to c} f(x)$ does not exist'],
  ['neq', 'The limit and $f(c)$ both exist, but they aren’t equal'],
];
function condOf(b) {
  if (b.type === 'smooth') return 'ok';
  if (b.type === 'hole') return b.fc === null ? 'undef' : 'neq';
  if (b.type === 'jump' && b.fc !== null) return 'dne';
  return null; // two conditions fail: not asked
}

export function genGraphContinuity(r) {
  const shuffle = shuffler(r);
  if (r.next() < 0.5) {
    const type = weighted(r, [[18, 'smooth'], [30, 'hole'], [30, 'jump'], [22, 'va']]);
    const G = randomGraph(r, [type, ...others(r, type)]);
    const b = G.asked;
    const order = shuffle(KIND_OPTIONS);
    const right = KIND_OF[b.type];
    return {
      prompt: `The graph of $y = f(x)$ is shown. What happens at $x = ${b.c}?$`,
      figure: () => limitGraph(G),
      ref: 'continuity',
      steps: [
        {
          choices: { options: order.map((k) => KIND_LABEL[k]), correct: order.indexOf(right), why: (i) => `${KIND_DEF[order[i]]} ${whatHappens(b)}`, style: 'text' },
          hints: [
            `Look at the graph near $x = ${b.c}$ from each side. Do both sides head to the same height? Is there a point of the graph at that height?`,
            'A hole is a <i>removable</i> discontinuity, a break between two different heights is a <i>jump</i>, and a vertical asymptote is an <i>infinite</i> discontinuity.',
          ],
        },
      ],
      solution: `<p>${whatHappens(b)} ${KIND_DEF[right]}</p>${limitGraph(G, { mark: b.c, maxw: 400 })}`,
      graph: G,
    };
  }
  // which condition for continuity fails
  let G;
  let b;
  for (let tries = 0; tries < 40; tries++) {
    const type = weighted(r, [[22, 'smooth'], [45, 'hole'], [33, 'jump']]);
    G = randomGraph(r, [type, ...others(r, type)]);
    b = G.asked;
    if (condOf(b)) break;
  }
  const right = condOf(b) || 'ok';
  const order = shuffle([0, 1, 2, 3]);
  const c = b.c;
  const cases = {
    ok: `$f(${c}) = ${b.fc}$ and $${limTex(c)} f(x) = ${b.L},$ so the limit equals the value: $f$ is continuous at $x = ${c}.$`,
    undef: `There’s no filled dot on the line $x = ${c},$ so $f(${c})$ is undefined. (The limit is $${b.L},$ but that doesn’t help: $f$ has to be defined at $${c}$ to be continuous there.)`,
    dne: `$f(${c}) = ${b.fc},$ but the limit from the left is $${b.L}$ and from the right is $${b.R},$ so $${limTex(c)} f(x)$ does not exist.`,
    neq: `$${limTex(c)} f(x) = ${b.L}$ and $f(${c}) = ${b.fc}{:}$ both exist, but they aren’t equal.`,
  };
  const label = (k) => COND[k][1].replace(/\(c\)/g, `(${c})`).replace(/x \\to c/g, `x \\to ${c}`);
  // why the chosen one is wrong, without giving the right one away
  const why = (i) => {
    const k = COND[order[i]][0];
    if (k === 'ok') return `The graph has a break at $x = ${c},$ so $f$ isn’t continuous there.`;
    if (k === 'undef') return `There’s a filled dot on the line $x = ${c},$ so $f(${c})$ is defined.`;
    if (k === 'dne') return `The graph approaches the same height from both sides of $x = ${c},$ so the limit exists.`;
    if (right === 'undef') return `Is there a filled dot on the line $x = ${c}?$`;
    if (right === 'dne') return `Do the two sides of the graph approach the same height at $x = ${c}?$`;
    return `Here the limit and $f(${c})$ are equal.`;
  };
  return {
    prompt: `The graph of $y = f(x)$ is shown. Is $f$ continuous at $x = ${c}$? If not, which condition for continuity fails?`,
    figure: () => limitGraph(G),
    ref: 'continuity',
    steps: [
      {
        choices: { options: order.map(label), correct: order.indexOf(COND.findIndex((x) => x[0] === right)), why, style: 'text' },
        hints: [
          `$f$ is continuous at $x = ${c}$ when (1) $f(${c})$ is defined, (2) $${limTex(c)} f(x)$ exists, and (3) they are equal. Check them in that order.`,
          `$f(${c})$ is the height of a filled dot on the line $x = ${c}.$ The limit exists when the graph approaches the same height from both sides.`,
        ],
      },
    ],
    solution: `<p>${cases[right]}</p>${limitGraph(G, { mark: c, maxw: 400 })}`,
    graph: G,
  };
}

