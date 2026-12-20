// The problems, one generator per topic. generate(topic, flags, seed) gives the
// same problem for the same seed.
//
// A problem is
//   { topic, prompt, figure(stage), steps, solution, ref, stepwise? }
// where figure(stage) is the picture (HTML) once stage steps are done, ref names
// the reference shown in the side panel, and each step is
//   { title?, prompt?, rows?, choices?, check?, answer?, hints, summary? }
//   rows     [[part, …]]: a part is { tex } or { key } (an answer box)
//   check    (values by key) => { status, messages, fields? } (see check.js)
//   answer   the right answer for each box, as typed (for "Show answer")
//   choices  { options: [HTML], correct, why(i) => HTML, style: 'text' | 'figs' }
// The prompt, hints and solution are HTML with $…$ for math.
import { rewrite } from './names.js';
import { makeRng } from './rng.js';
import { S, val, mul, div, inv, neg, tex as xt, plain as xp, same } from './exact.js';
import { ACUTE, QUADRANTAL, OTHERS, radTex, radPlain, degTex, angleTex, trig, fnTex, reduce, cosSin, FNS, RECIP } from './angles.js';
import { checkNumber, msg } from './check.js';
import { rightTriangle, unitCircle, graph, Q } from './figures.js';

export const TOPICS = ['angles', 'soh', 'values', 'sides', 'circle', 'graphs', 'identities', 'mixed'];
const MIXED_FROM = ['angles', 'soh', 'values', 'sides', 'circle', 'graphs', 'identities'];

const PI = Math.PI;
const frac = (a, b) => `\\frac{${a}}{${b}}`;
const T = (s) => `\\text{${s}}`;
const fn$ = (f) => `\\${f}`; // \sin
const shuffler = (r) => (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r.next() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
// One answer box, with what comes before and after it.
const row = (lead, key = 'a', trail) => [{ tex: lead }, { key }, ...(trail ? [{ tex: trail }] : [])];
const ROMAN = ['', 'I', 'II', 'III', 'IV'];

export function generate(topic, flags = {}, seed = 1) {
  const r = makeRng((seed * 2654435761 + topic.length * 97) >>> 0);
  if (topic === 'mixed') {
    const from = r.pick(MIXED_FROM);
    return { ...generate(from, flags, seed), from };
  }
  const p = GEN[topic](r, flags, shuffler(r));
  const out = { topic, ref: topic, figure: () => '', ...p };
  if (topic !== 'graphs') return out;
  // The graphs' functions are written y = sin x, or f(x) = sin x, with f, g or h.
  const name = makeRng((seed * 48271 + 11) >>> 0).pick(['y', 'y', 'f(x)', 'g(x)', 'h(x)']);
  return name === 'y' ? out : rewrite(out, (t) => t.replace(/(?<![A-Za-z\\])y = (?=\\(sin|cos|tan) x)/g, `${name} = `));
}

// ---------- radians and degrees ----------

const SPECIAL_DEG = [30, 45, 60, 90, 120, 135, 150, 180, 210, 225, 240, 270, 300, 315, 330, 360];
const OTHER_DEG = [15, 20, 36, 40, 72, 75, 105, 165, 200, 400, 540, 720];

function genAngles(r) {
  const d = r.next() < 0.7 ? r.pick(SPECIAL_DEG) : r.pick(OTHER_DEG);
  const rad = (d * PI) / 180;
  if (r.next() < 0.5) {
    return {
      prompt: `Convert $${degTex(d)}$ to radians.`,
      steps: [
        {
          rows: [row(`${degTex(d)} =`)],
          check: (v) =>
            checkNumber(v.a, rad, {
              unit: 'rad',
              wrongs: [
                [(d * 180) / PI, 'You multiplied by $\\frac{180}{\\pi}.$ To go from degrees to radians, multiply by $\\frac{\\pi}{180}.$'],
                [d / 180, 'You left out $\\pi{:}$ the measure in radians is $\\frac{\\pi}{180}$ times the measure in degrees.'],
                [d, 'That’s the measure in degrees. Convert it to radians.'],
                [d * PI, 'Multiply by $\\pi$ and divide by $180{:}$ the measure in radians is $\\frac{\\pi}{180}$ times the measure in degrees.'],
              ],
              fallback: 'Not quite. Multiply the measure in degrees by $\\frac{\\pi}{180}.$',
            }),
          answer: { a: radPlain(d) },
          hints: [
            'If $d$ is the measure of an angle in degrees, its measure in radians is $r = \\frac{\\pi}{180}\\,d.$',
            `$r = \\frac{\\pi}{180}\\cdot ${d} = ${frac(`${d}\\pi`, 180)}.$ Now simplify the fraction.`,
          ],
        },
      ],
      solution: `$$${degTex(d)} = \\frac{\\pi}{180}\\cdot ${d} = ${frac(`${d}\\pi`, 180)} = ${radTex(d)}$$`,
    };
  }
  return {
    prompt: `Convert $${radTex(d)}$ radians to degrees.`,
    steps: [
      {
        rows: [row(`${radTex(d)} =`, 'a', '^\\circ')],
        check: (v) =>
          checkNumber(v.a, d, {
            unit: 'deg',
            wrongs: [
              [(rad * PI) / 180, 'You multiplied by $\\frac{\\pi}{180}.$ To go from radians to degrees, multiply by $\\frac{180}{\\pi}.$'],
              [rad, 'That’s the measure in radians, as a decimal. Convert it to degrees.'],
            ],
            fallback: 'Not quite. Multiply the measure in radians by $\\frac{180}{\\pi}.$',
          }),
        answer: { a: `${d}` },
        hints: [
          'If $r$ is the measure of an angle in radians, its measure in degrees is $d = \\frac{180}{\\pi}\\,r.$ (In other words, $\\pi$ radians is $180^\\circ.$)',
          `$d = \\frac{180}{\\pi}\\cdot ${radTex(d)}.$ The $\\pi$’s cancel.`,
        ],
      },
    ],
    solution: `$$${radTex(d)} = \\frac{180}{\\pi}\\cdot ${radTex(d)} = ${degTex(d)}$$`,
  };
}

// ---------- SOH–CAH–TOA and more: all six functions from a right triangle ----------

const TRIPLES = [[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25], [20, 21, 29], [6, 8, 10], [9, 12, 15]];
// Each function as a ratio of sides, measured from the angle.
export const ROLES = { sin: ['opposite', 'hypotenuse'], cos: ['adjacent', 'hypotenuse'], tan: ['opposite', 'adjacent'], csc: ['hypotenuse', 'opposite'], sec: ['hypotenuse', 'adjacent'], cot: ['adjacent', 'opposite'] };
const ratioTex = (f) => frac(T(ROLES[f][0]), T(ROLES[f][1]));
// The definition, as on the review sheet: sin θ = opposite/hypotenuse, csc θ = 1/sin θ = hypotenuse/opposite.
export function ruleTex(f, arg = '\\theta') {
  if (['sin', 'cos', 'tan'].includes(f)) return `${fn$(f)}${arg} = ${ratioTex(f)}`;
  return `${fn$(f)}${arg} = \\frac{1}{${fn$(RECIP[f])}${arg}} = ${ratioTex(f)}`;
}
const MNEMONIC = { sin: 'SOH', cos: 'CAH', tan: 'TOA' };

// A right triangle in a random position: legs h (horizontal) and v (vertical),
// the right angle in one corner, and the angle θ at one end of the hypotenuse.
function placeTriangle(r, a, b) {
  const swap = r.next() < 0.5;
  return { h: swap ? b : a, v: swap ? a : b, corner: r.pick(['bl', 'br', 'tl', 'tr']), at: r.pick(['H', 'V']) };
}

function genSoh(r) {
  const [p, q, hyp] = r.pick(TRIPLES);
  const t = placeTriangle(r, p, q);
  const opp = t.at === 'H' ? t.v : t.h;
  const adj = t.at === 'H' ? t.h : t.v;
  const len = { opposite: opp, adjacent: adj, hypotenuse: hyp };
  const f = r.pick(FNS); // all six, equally often
  const value = (g) => len[ROLES[g][0]] / len[ROLES[g][1]];
  const reduced = (g) => xt(S(len[ROLES[g][0]], 1, len[ROLES[g][1]]));
  const unreduced = (g) => frac(len[ROLES[g][0]], len[ROLES[g][1]]);
  const remind =
    ['sin', 'cos', 'tan'].includes(f)
      ? `$${ruleTex(f)}$ (${MNEMONIC[f]}).`
      : `$${ruleTex(f)}.$`;
  const tri = (sides, extra = {}) =>
    rightTriangle({ h: t.h, v: t.v, corner: t.corner, sides, angles: { [t.at]: '$\\theta$' }, ...extra });
  const numbers = { h: `$${t.h}$`, v: `$${t.v}$`, hyp: `$${hyp}$` };
  const role = (k) => {
    if (k === 'hyp') return 'hypotenuse';
    return (k === 'h') === (t.at === 'H') ? 'adjacent' : 'opposite';
  };
  const withRoles = Object.fromEntries(Object.entries(numbers).map(([k, n]) => [k, `${n}<span class="role">${role(k)}</span>`]));
  return {
    prompt: `In the right triangle, find $${fn$(f)}\\theta.$`,
    figure: () => tri(numbers),
    steps: [
      {
        rows: [row(`${fn$(f)}\\theta =`)],
        check: (v) =>
          checkNumber(v.a, value(f), {
            wrongs: FNS.filter((g) => g !== f).map((g) => [value(g), `That’s $${ratioTex(g)},$ which is $${fn$(g)}\\theta.$ ${remind}`]),
            fallback: `Not quite. ${remind}`,
          }),
        answer: { a: `${len[ROLES[f][0]]}/${len[ROLES[f][1]]}` },
        hints: [
          ['sin', 'cos', 'tan'].includes(f)
            ? `SOH–CAH–TOA: $${ruleTex(f)}.$`
            : `$${ruleTex(f)}{:}$ flip $${fn$(RECIP[f])}\\theta,$ which is SOH–CAH–TOA’s $${ratioTex(RECIP[f])}.$`,
          `Measured from $\\theta{:}$ the opposite side is $${opp},$ the adjacent side is $${adj},$ and the hypotenuse is $${hyp}.$` +
            tri(withRoles, { cls: 'small-fig', maxw: 260 }),
        ],
      },
    ],
    solution: `$$${ruleTex(f)} = ${unreduced(f)}${unreduced(f) === reduced(f) ? '' : ` = ${reduced(f)}`}$$`,
  };
}

// ---------- reference triangles ----------

// The sides of the reference triangles, and which angle each is opposite.
const REF = {
  30: { short: S(1), long: S(1, 3), hyp: S(2) },
  45: { leg: S(1), hyp: S(1, 2) },
};
export const TRI_NAME = { 30: '$30^\\circ\\text{–}60^\\circ\\text{–}90^\\circ$', 45: '$45^\\circ\\text{–}45^\\circ\\text{–}90^\\circ$' };
// The sides of the reference triangle measured from the angle d (30, 45 or 60).
function refSides(d) {
  if (d === 45) return { opposite: S(1), adjacent: S(1), hypotenuse: S(1, 2) };
  if (d === 30) return { opposite: S(1), adjacent: S(1, 3), hypotenuse: S(2) };
  return { opposite: S(1, 3), adjacent: S(1), hypotenuse: S(2) };
}
// The reference triangles as on the review sheet: right angle at the bottom right.
export function refTriangle(type, inRad = true, extra = {}) {
  const a = (d) => `$${angleTex(d, inRad)}$`;
  if (type === 45) {
    return rightTriangle({ h: 1, v: 1, corner: 'br', sides: { h: '$1$', v: '$1$', hyp: '$\\sqrt{2}$' }, angles: { H: a(45), V: a(45) }, w: 220, ht: 170, ...extra });
  }
  return rightTriangle({ h: Math.sqrt(3), v: 1, corner: 'br', sides: { h: '$\\sqrt{3}$', v: '$1$', hyp: '$2$' }, angles: { H: a(30), V: a(60) }, w: 260, ht: 160, ...extra });
}

function genValues(r) {
  const d = r.pick(ACUTE);
  const inRad = r.next() < 0.5;
  const f = r.next() < 0.6 ? r.pick(['sin', 'cos', 'tan']) : r.pick(['csc', 'sec', 'cot']);
  const type = d === 45 ? 45 : 30;
  const side = refSides(d);
  const ang = angleTex(d, inRad);
  const F = (g, e = d) => fnTex(g, e, inRad);
  const target = trig(f, d);
  const sidesSay = `In the ${TRI_NAME[type]} triangle, the side opposite $${ang}$ is $${xt(side.opposite)},$ the side adjacent to it is $${xt(side.adjacent)},$ and the hypotenuse is $${xt(side.hypotenuse)}.$`;
  const wrongs = [];
  for (const g of FNS) {
    if (g === f) continue;
    const why = g === RECIP[f] ? `That’s upside down: it’s $${F(g)}.$ Use $${ruleTex(f, `\\mathopen{}\\left(${ang}\\right)\\mathclose{}`)}.$` : `That’s $${F(g)},$ not $${F(f)}.$ ${sidesSay}`;
    wrongs.push([val(trig(g, d)), why]);
  }
  const top = side[ROLES[f][0]];
  const bot = side[ROLES[f][1]];
  const ratio = frac(xt(top), xt(bot));
  const chain = ['sin', 'cos', 'tan'].includes(f)
    ? `${F(f)} = ${ratioTex(f)} = ${ratio}`
    : `${F(f)} = \\frac{1}{${F(RECIP[f])}} = ${ratioTex(f)} = ${ratio}`;
  return {
    prompt: `Find the exact value of $${F(f)}.$`,
    ref: 'triangles',
    steps: [
      {
        rows: [row(`${F(f)} =`)],
        check: (v) => checkNumber(v.a, val(target), { wrongs, fallback: `Not quite. ${sidesSay}` }),
        answer: { a: xp(target) },
        hints: [
          `Use the ${TRI_NAME[type]} reference triangle.${refTriangle(type, inRad, { cls: 'small-fig', maxw: 240 })}`,
          `$${ruleTex(f, `\\mathopen{}\\left(${ang}\\right)\\mathclose{}`)}.$ ${sidesSay}`,
        ],
      },
    ],
    solution: `<p>Use the ${TRI_NAME[type]} reference triangle. ${sidesSay}</p>$$${chain}${ratio === xt(target) ? '' : ` = ${xt(target)}`}$$`,
  };
}

// The sides of a 30°–60°–90° or 45°–45°–90° triangle, from one side (step by step).
const ROLE_NAME = { short: 'shorter leg', long: 'longer leg', hyp: 'hypotenuse', leg: 'leg' };
const ROLE_WHERE = { short: 'opposite the $30^\\circ$ angle', long: 'opposite the $60^\\circ$ angle', hyp: 'opposite the right angle', leg: 'one of the two equal legs' };

// k as a displayed formula, with the words wrapped inside the fraction on a phone
const K_FORMULA =
  '<span class="phone-hide">$$k = \\frac{\\text{known side of your triangle}}{\\text{corresponding side of the reference triangle}}.$$</span>' +
  '<span class="phone-only">$$k = \\frac{\\begin{gathered}\\text{known side}\\\\[-2pt] \\text{of your triangle}\\end{gathered}}{\\begin{gathered}\\text{corresponding side}\\\\[-2pt] \\text{of the reference triangle}\\end{gathered}}.$$</span>';

// Find the two unknown sides. Asked directly (steps), with hints that follow the review
// sheet's procedure; or, if the student asks for it, step by step (stepwise).
function genSides(r, flags, shuffle) {
  const type = r.next() < 0.6 ? 30 : 45;
  const inRad = r.next() < 0.6;
  const ref = REF[type];
  const known = r.pick(type === 30 ? ['short', 'long', 'hyp'] : ['leg', 'hyp']);
  // the known side: a whole number, or a multiple of the reference side (then k is whole)
  const L = r.next() < 0.65 ? S(r.pick([2, 3, 4, 5, 6, 7, 8, 9, 10, 12])) : mul(S(r.int(2, 6)), ref[known]);
  const k = div(L, ref[known]);
  // the picture: which leg is horizontal, where the right angle is, and which acute angle is marked
  const longH = r.next() < 0.5;
  const corner = r.pick(['bl', 'br', 'tl', 'tr']);
  const dims = type === 45 ? { h: 1, v: 1 } : longH ? { h: Math.sqrt(3), v: 1 } : { h: 1, v: Math.sqrt(3) };
  // the 30° angle is at the end of the longer leg; 'H' is the end of the horizontal leg
  const at30 = longH ? 'H' : 'V';
  const markAt = r.pick(['H', 'V']);
  const markDeg = type === 45 ? 45 : markAt === at30 ? 30 : 60;
  const sideOf = type === 45 ? { h: 'leg', v: 'leg', hyp: 'hyp' } : longH ? { h: 'long', v: 'short', hyp: 'hyp' } : { h: 'short', v: 'long', hyp: 'hyp' };
  // which of h, v, hyp is the known side (for a 45° leg: the horizontal one)
  const knownKey = known === 'hyp' ? 'hyp' : type === 45 ? 'h' : Object.keys(sideOf).find((s) => sideOf[s] === known);
  const unknownRoles = type === 30 ? ['short', 'long', 'hyp'].filter((s) => s !== known) : known === 'hyp' ? ['leg'] : ['leg', 'hyp'];
  const rowName = (s) => (type === 45 && s === 'leg' ? (known === 'hyp' ? 'each leg' : 'other leg') : ROLE_NAME[s]);
  const target = Object.fromEntries(unknownRoles.map((s) => [s, mul(k, ref[s])]));
  const angLabel = `$${angleTex(markDeg, inRad)}$`;
  const yours = (sideHtml, caption, color = '#0f766e') =>
    rightTriangle({ ...dims, corner, sides: sideHtml, angles: { [markAt]: angLabel }, color, w: 230, pad: 34, caption, cls: 'trio' });
  const given = { h: Q, v: Q, hyp: Q, [knownKey]: `$${xt(L)}$` };
  const solved = { h: `$${xt(mul(k, ref[sideOf.h]))}$`, v: `$${xt(mul(k, ref[sideOf.v]))}$`, hyp: `$${xt(mul(k, ref.hyp))}$` };
  const refLbl = { h: `$${xt(ref[sideOf.h])}$`, v: `$${xt(ref[sideOf.v])}$`, hyp: `$${xt(ref.hyp)}$` };
  const refAngles = type === 45 ? { H: `$${angleTex(45, inRad)}$`, V: `$${angleTex(45, inRad)}$` } : { [at30]: `$${angleTex(30, inRad)}$`, [at30 === 'H' ? 'V' : 'H']: `$${angleTex(60, inRad)}$` };
  const refFig = rightTriangle({ ...dims, corner, sides: refLbl, angles: refAngles, color: '#2563eb', w: 230, pad: 34, caption: 'The reference triangle', cls: 'trio' });
  const figure = (stage) =>
    `<div class="trio-row">${yours(stage >= 3 ? solved : given, 'Your triangle')}${stage >= 1 ? refFig : ''}</div>`;
  const kTex = xt(k);
  const knownName = ROLE_NAME[known];
  const where = (s) => (type === 45 && s === 'leg' ? '' : ` (${ROLE_WHERE[s]})`);
  const otherNames = type === 30 ? ['short', 'long', 'hyp'] : ['leg', 'hyp'];
  // step 2: k
  const kWrongs = [
    [val(div(ref[known], L)), 'That’s upside down: $k$ is the known side of your triangle divided by the corresponding side of the reference triangle.'],
    ...otherNames
      .filter((s) => s !== known && !same(ref[s], ref[known]))
      .map((s) => [val(div(L, ref[s])), `You divided by the reference triangle’s ${ROLE_NAME[s]}, $${xt(ref[s])}.$ Your known side is the ${knownName}${where(known)}, and the reference triangle’s ${knownName} is $${xt(ref[known])}.$`]),
    [val(L), `Divide by the corresponding side of the reference triangle: its ${knownName} is $${xt(ref[known])}.$`],
  ];
  // step 3: each unknown side
  const sideCheck = (s, str, direct) =>
    checkNumber(str, val(target[s]), direct ? {
      wrongs: [
        [val(ref[s]), `That’s the ${ROLE_NAME[s]} of the reference triangle. Your triangle is that triangle scaled by $k{:}$ multiply by $k.$`],
        [val(mul(L, ref[s])), `You multiplied the reference triangle’s ${ROLE_NAME[s]} by your known side. Multiply it by $k,$ the known side divided by the corresponding side of the reference triangle.`],
        [val(div(ref[s], k)), `You divided by $k.$ Multiply the reference triangle’s ${ROLE_NAME[s]} by $k.$`],
        [val(k), `That’s $k$ itself. Multiply the reference triangle’s ${ROLE_NAME[s]} by $k.$`],
        ...unknownRoles.filter((o) => o !== s && !same(target[o], target[s])).map((o) => [val(target[o]), `That’s the length of the ${ROLE_NAME[o]}.`]),
      ],
      fallback: 'Not quite. Try a hint, or break it into steps.',
    } : {
      wrongs: [
        [val(ref[s]), `That’s the ${ROLE_NAME[s]} of the reference triangle. Multiply it by $k = ${kTex}.$`],
        [val(div(ref[s], k)), `You divided by $k.$ Multiply the reference triangle’s ${ROLE_NAME[s]}, $${xt(ref[s])},$ by $k.$`],
        [val(mul(L, ref[s])), `You multiplied by the known side, $${xt(L)}.$ Multiply by $k = ${kTex}$ instead.`],
        [val(k), `That’s $k$ itself. Multiply the reference triangle’s ${ROLE_NAME[s]}, $${xt(ref[s])},$ by $k.$`],
        ...unknownRoles.filter((o) => o !== s && !same(target[o], target[s])).map((o) => [val(target[o]), `That’s the length of the ${ROLE_NAME[o]}.`]),
      ],
      fallback: `Not quite. Multiply the reference triangle’s ${ROLE_NAME[s]}, $${xt(ref[s])},$ by $k = ${kTex}.$`,
    });
  const step3Check = (v, direct = false) => {
    const res = unknownRoles.map((s) => [s, sideCheck(s, v[s], direct)]);
    const fields = Object.fromEntries(res.map(([s, x]) => [s, x.status]));
    const all = res.map(([, x]) => x);
    if (all.every((x) => x.status === 'correct')) return { status: 'correct', messages: [], fields };
    if (all.every((x) => x.status === 'empty')) return { status: 'empty', messages: [msg('info', 'Enter both lengths.')], fields };
    const messages = res
      .filter(([, x]) => x.status !== 'correct')
      .map(([s, x]) => ({ ...x.messages[0], html: `${unknownRoles.length > 1 ? `<b>${rowName(s)[0].toUpperCase() + rowName(s).slice(1)}:</b> ` : ''}${x.messages[0].html}` }));
    const status = all.some((x) => x.status === 'wrong') ? 'wrong' : all.some((x) => x.status === 'error') ? 'error' : 'empty';
    return { status, messages, fields };
  };
  const corresponding = `Your known side, $${xt(L)},$ is the ${knownName}${where(known)}. In the reference triangle, the ${knownName} is $${xt(ref[known])}.$`;
  const kChain = `k = ${frac(xt(L), xt(ref[known]))}${frac(xt(L), xt(ref[known])) === kTex ? '' : ` = ${kTex}`}`;
  const sideLines = unknownRoles.map((s) => {
    const product = kTex === '1' ? xt(ref[s]) : `${kTex}\\cdot ${xt(ref[s])}`;
    return `${T(rowName(s))} &= ${product}${product === xt(target[s]) ? '' : ` = ${xt(target[s])}`}`;
  });
  const angleWords = `The marked angle is $${angleTex(markDeg, inRad)}$${inRad ? ` $= ${degTex(markDeg)}$` : ''}`;
  const refSides = type === 45 ? `legs $1$ and hypotenuse $\\sqrt{2}$` : `shorter leg $1,$ longer leg $\\sqrt{3}$ and hypotenuse $2$`;
  const sideRows = unknownRoles.map((s) => [{ text: rowName(s)[0].toUpperCase() + rowName(s).slice(1) }, { tex: '=' }, { key: s }]);
  const sideAnswer = Object.fromEntries(unknownRoles.map((s) => [s, xp(target[s])]));
  return {
    prompt: `Find the lengths of the other two sides of the right triangle.`,
    ref: 'triangles',
    figure,
    steps: [
      {
        rows: sideRows,
        check: (v) => step3Check(v, true),
        answer: sideAnswer,
        hints: [
          `${angleWords}, so your triangle has the same angles as the ${TRI_NAME[type]} reference triangle, so the two triangles’ sides are proportional. Find the constant of proportionality ${K_FORMULA} Then multiply the reference triangle’s sides by $k.$`,
          `The ${TRI_NAME[type]} reference triangle has ${refSides}. ${corresponding} So $${kChain}.$ Multiply ${unknownRoles.map((s) => `its ${ROLE_NAME[s]}, $${xt(ref[s])},$`).join(' and ')} by $${kTex}.$`,
        ],
      },
    ],
    stepwise: [
      {
        title: 'Identify the reference triangle',
        prompt: 'Which reference triangle has the same angles as your triangle?',
        choices: {
          options: [`${TRI_NAME[45]}`, `${TRI_NAME[30]}`],
          correct: type === 45 ? 0 : 1,
          why: () => `${angleWords}, so the triangle’s angles are ${type === 45 ? '$45^\\circ,$ $45^\\circ$ and $90^\\circ$' : '$30^\\circ,$ $60^\\circ$ and $90^\\circ$'}.`,
          style: 'text',
        },
        hints: [`${angleWords}. The three angles of a triangle add up to $180^\\circ.$`],
        summary: `The ${TRI_NAME[type]} triangle`,
      },
      {
        title: 'Find the constant of proportionality',
        prompt: `Triangles with the same angles are similar, so their sides are proportional. Find ${K_FORMULA}`,
        rows: [row('k =')],
        check: (v) => checkNumber(v.a, val(k), { wrongs: kWrongs, fallback: `Not quite. ${corresponding}` }),
        answer: { a: xp(k) },
        hints: [corresponding, `$k = ${frac(xt(L), xt(ref[known]))}.$`],
        summary: `$${kChain}$`,
      },
      {
        title: 'Find the other two sides',
        prompt: `Multiply the sides of the reference triangle by $k = ${kTex}.$`,
        rows: sideRows,
        check: (v) => step3Check(v),
        answer: sideAnswer,
        hints: [
          `In the reference triangle, ${unknownRoles.map((s) => `the ${ROLE_NAME[s]} is $${xt(ref[s])}$`).join(' and ')}. Multiply ${unknownRoles.length > 1 ? 'each' : 'it'} by $k = ${kTex}.$`,
        ],
        summary: `$\\begin{aligned} ${sideLines.join(' \\\\ ')} \\end{aligned}$`,
      },
    ],
    solution:
      `<ol class="sol-steps"><li>${angleWords}, so use the ${TRI_NAME[type]} reference triangle.</li>` +
      `<li>${corresponding} So the constant of proportionality is $${kChain}.$</li>` +
      `<li>Multiply every side of the reference triangle by $${kTex}{:}$ $$\\begin{aligned} ${sideLines.join(' \\\\ ')} \\end{aligned}$$</li></ol>`,
  };
}

// ---------- the unit circle ----------

function circleAngles(flags) {
  return flags.all ? [...ACUTE, ...QUADRANTAL, ...OTHERS] : [...ACUTE, ...QUADRANTAL];
}
// How to find cos and sin at d: an axis, a reference triangle, or a reference angle and signs.
function circleHow(d, inRad) {
  const ang = angleTex(d, inRad);
  const { ref, quadrant, cs, ss } = reduce(d);
  if (quadrant === 0) {
    const [c, s] = cosSin(d);
    const where = val(c) === 1 ? 'on the positive $x$-axis' : val(c) === -1 ? 'on the negative $x$-axis' : val(s) === 1 ? 'on the positive $y$-axis' : 'on the negative $y$-axis';
    return `The angle $${ang}$ ends ${where}, where the circle crosses it at $(${xt(c)}, ${xt(s)}).$`;
  }
  const type = ref === 45 ? 45 : 30;
  const scale = type === 45 ? 'divide its sides by $\\sqrt{2}$' : 'divide its sides by $2$';
  const tri = `Use the ${TRI_NAME[type]} reference triangle with hypotenuse $1$ (${scale}): for the angle $${angleTex(ref, inRad)},$ the adjacent side is $${xt(cosSin(ref)[0])}$ and the opposite side is $${xt(cosSin(ref)[1])}.$`;
  if (quadrant === 1) return tri;
  return (
    `The reference angle is $${angleTex(ref, inRad)},$ and $${ang}$ is in quadrant ${ROMAN[quadrant]}, where $\\cos\\theta ${cs > 0 ? '>' : '<'} 0$ and $\\sin\\theta ${ss > 0 ? '>' : '<'} 0.$ ` +
    tri
  );
}

function genCircle(r, flags) {
  const roll = r.next();
  if (roll < 0.15) {
    const q = r.int(1, 4);
    const sg = { 1: ['>', '>'], 2: ['>', '<'], 3: ['<', '<'], 4: ['<', '>'] };
    const [s, c] = sg[q];
    const why = (i) => `In quadrant ${ROMAN[i + 1]}, $\\sin\\theta ${sg[i + 1][0]} 0$ and $\\cos\\theta ${sg[i + 1][1]} 0.$ Remember that $\\cos\\theta$ is the $x$-coordinate of the point on the unit circle, and $\\sin\\theta$ is its $y$-coordinate.`;
    return {
      prompt: `In which quadrant is $\\sin\\theta ${s} 0$ and $\\cos\\theta ${c} 0?$`,
      ref: 'circle',
      steps: [
        {
          choices: { options: [1, 2, 3, 4].map((i) => `Quadrant ${ROMAN[i]}`), correct: q - 1, why, style: 'text' },
          hints: ['The point on the unit circle at angle $\\theta$ is $(\\cos\\theta, \\sin\\theta){:}$ $\\cos\\theta$ is its $x$-coordinate and $\\sin\\theta$ is its $y$-coordinate.'],
        },
      ],
      solution: `<p>$\\sin\\theta ${s} 0$ means the point is ${s === '>' ? 'above' : 'below'} the $x$-axis, and $\\cos\\theta ${c} 0$ means it is to the ${c === '>' ? 'right' : 'left'} of the $y$-axis: quadrant ${ROMAN[q]}.</p>`,
    };
  }
  const d = r.pick(circleAngles(flags));
  const inRad = r.next() < 0.6;
  const ang = angleTex(d, inRad);
  const [c, s] = cosSin(d);
  const pic = (label = '') => unitCircle({ d, label, angleLabel: `$${ang}$`, triangle: true, w: 260, maxw: 260 });
  const how = circleHow(d, inRad);
  if (roll < 0.55) {
    const check = (v) => {
      const swapped = checkNumber(v.x, val(s)).status === 'correct' && checkNumber(v.y, val(c)).status === 'correct' && !same(c, s);
      if (swapped) return { status: 'wrong', messages: [msg('bad', 'You have $(\\sin\\theta, \\cos\\theta).$ The point is $(\\cos\\theta, \\sin\\theta){:}$ the $x$-coordinate is $\\cos\\theta.$')], fields: { x: 'wrong', y: 'wrong' } };
      const one = (key, want, name) =>
        checkNumber(v[key], val(want), {
          wrongs: [[val(key === 'x' ? s : c), `The ${name}-coordinate is $\\${key === 'x' ? 'cos' : 'sin'}\\theta,$ not $\\${key === 'x' ? 'sin' : 'cos'}\\theta.$`]],
          fallback: `Check the ${name}-coordinate. ${how}`,
        });
      const rx = one('x', c, 'x');
      const ry = one('y', s, 'y');
      const fields = { x: rx.status, y: ry.status };
      if (rx.status === 'correct' && ry.status === 'correct') return { status: 'correct', messages: [], fields };
      if (rx.status === 'empty' || ry.status === 'empty') return { status: 'empty', messages: [msg('info', 'Enter both coordinates.')], fields };
      const messages = [rx, ry].filter((x) => x.status !== 'correct').map((x) => x.messages[0]);
      const uniq = messages.filter((m, i) => messages.findIndex((n) => n.html === m.html) === i);
      return { status: [rx, ry].some((x) => x.status === 'wrong') ? 'wrong' : 'error', messages: uniq, fields };
    };
    return {
      prompt: `Find the coordinates of the point on the unit circle at the angle $\\theta = ${ang}.$`,
      ref: 'circle',
      steps: [
        {
          rows: [[{ tex: '\\bigl(' }, { key: 'x', size: 'short' }, { tex: ',' }, { key: 'y', size: 'short' }, { tex: '\\bigr)' }]],
          check,
          answer: { x: xp(c), y: xp(s) },
          hints: [`The point on the unit circle at the angle $\\theta$ is $(\\cos\\theta, \\sin\\theta).$${pic()}`, how],
        },
      ],
      solution: `<p>${how}</p>$$\\left(\\cos ${ang}, \\sin ${ang}\\right) = \\left(${xt(c)}, ${xt(s)}\\right)$$${pic(`$\\left(${xt(c)}, ${xt(s)}\\right)$`)}`,
    };
  }
  const f = r.next() < 0.8 ? r.pick(['sin', 'cos']) : 'tan';
  const target = trig(f, d);
  const F = fnTex(f, d, inRad);
  const tanHow = f === 'tan' ? ` Then $\\tan\\theta = \\frac{\\sin\\theta}{\\cos\\theta}.$` : '';
  const say = f === 'tan' ? '' : ` $\\${f}\\theta$ is the ${f === 'cos' ? '$x$' : '$y$'}-coordinate of the point.`;
  return {
    prompt: `Find the exact value of $${F}.$`,
    ref: 'circle',
    steps: [
      {
        rows: [row(`${F} =`)],
        check: (v) =>
          checkNumber(v.a, val(target), {
            wrongs:
              f === 'tan'
                ? [[val(div(c, s)), 'That’s $\\frac{\\cos\\theta}{\\sin\\theta},$ which is $\\cot\\theta.$ $\\tan\\theta = \\frac{\\sin\\theta}{\\cos\\theta}.$']]
                : [[val(f === 'sin' ? c : s), `That’s $\\${f === 'sin' ? 'cos' : 'sin'}\\theta,$ the ${f === 'sin' ? '$x$' : '$y$'}-coordinate.${say}`]],
            undefWhy: `$\\cos ${ang} = 0,$ so $\\tan ${ang} = \\frac{\\sin ${ang}}{\\cos ${ang}}$ divides by $0{:}$ it’s undefined. Type <code>undefined</code>.`,
            defWhy: `It’s defined here: ${f === 'tan' ? `$\\cos ${ang} \\ne 0$` : `every angle has a point on the unit circle`}.`,
            fallback: `Not quite. ${how}${tanHow}`,
          }),
        answer: { a: xp(target) },
        hints: [`The point on the unit circle at the angle $\\theta$ is $(\\cos\\theta, \\sin\\theta).$${say}${tanHow}${pic()}`, how],
      },
    ],
    solution:
      `<p>${how}</p>` +
      (f === 'tan'
        ? `$$${F} = \\frac{\\sin ${ang}}{\\cos ${ang}} = ${target === null ? `\\frac{${xt(s)}}{0},$$<p>which is undefined.</p>` : `${frac(xt(s), xt(c))}${frac(xt(s), xt(c)) === xt(target) ? '' : ` = ${xt(target)}`}$$`}`
        : `$$${F} = ${xt(target)}$$`) +
      pic(`$\\left(${xt(c)}, ${xt(s)}\\right)$`),
  };
}

// ---------- graphs ----------

const GRAPH_FACT = {
  sin: 'The graph of $y = \\sin x$ passes through the origin and rises to its maximum, $1,$ at $x = \\frac{\\pi}{2}.$',
  cos: 'The graph of $y = \\cos x$ starts at its maximum: it passes through $(0, 1).$',
  tan: 'The graph of $y = \\tan x$ passes through the origin and has vertical asymptotes at $x = \\pm\\frac{\\pi}{2}, \\pm\\frac{3\\pi}{2}, \\ldots$',
};
const K = '';
// Questions about the graphs: { q, options (LaTeX, or plain words), correct, explain, fn }
const WORDS_ONLY = /^[A-Za-z]+( [A-Za-z]+)+$/; // an option in words, such as "All real numbers"
const FEATURES = [
  { fn: 'sin', q: 'What is the period of $y = \\sin x?$', options: ['2\\pi', '\\pi', '\\frac{\\pi}{2}', '4\\pi'], explain: 'The graph of $y = \\sin x$ repeats every $2\\pi.$' },
  { fn: 'cos', q: 'What is the period of $y = \\cos x?$', options: ['2\\pi', '\\pi', '\\frac{\\pi}{2}', '4\\pi'], explain: 'The graph of $y = \\cos x$ repeats every $2\\pi.$' },
  { fn: 'tan', q: 'What is the period of $y = \\tan x?$', options: ['\\pi', '2\\pi', '\\frac{\\pi}{2}', '4\\pi'], explain: 'The graph of $y = \\tan x$ repeats every $\\pi{:}$ from one asymptote to the next.' },
  { fn: 'sin', q: 'Where does the graph of $y = \\sin x$ cross the $x$-axis?', options: [`x = k\\pi${K}`, `x = \\frac{\\pi}{2} + k\\pi${K}`, `x = 2k\\pi${K}`, `x = \\frac{\\pi}{2} + 2k\\pi${K}`], explain: '$\\sin x = 0$ at $x = 0, \\pm\\pi, \\pm 2\\pi, \\ldots{:}$ the multiples of $\\pi.$' },
  { fn: 'cos', q: 'Where does the graph of $y = \\cos x$ cross the $x$-axis?', options: [`x = \\frac{\\pi}{2} + k\\pi${K}`, `x = k\\pi${K}`, `x = 2k\\pi${K}`, `x = \\frac{\\pi}{2} + 2k\\pi${K}`], explain: '$\\cos x = 0$ at $x = \\pm\\frac{\\pi}{2}, \\pm\\frac{3\\pi}{2}, \\ldots{:}$ halfway between the multiples of $\\pi.$' },
  { fn: 'tan', q: 'Where does the graph of $y = \\tan x$ have vertical asymptotes?', options: [`x = \\frac{\\pi}{2} + k\\pi${K}`, `x = k\\pi${K}`, `x = 2k\\pi${K}`, `x = \\frac{\\pi}{4} + k\\pi${K}`], explain: '$\\tan x = \\frac{\\sin x}{\\cos x}$ is undefined where $\\cos x = 0{:}$ at $x = \\pm\\frac{\\pi}{2}, \\pm\\frac{3\\pi}{2}, \\ldots$' },
  { fn: 'tan', q: 'Where does the graph of $y = \\tan x$ cross the $x$-axis?', options: [`x = k\\pi${K}`, `x = \\frac{\\pi}{2} + k\\pi${K}`, `x = 2k\\pi${K}`, `x = \\frac{\\pi}{4} + k\\pi${K}`], explain: '$\\tan x = 0$ where $\\sin x = 0{:}$ at the multiples of $\\pi.$' },
  { fn: 'sin', q: 'What is the range of $y = \\sin x?$', options: ['[-1, 1]', '[0, 1]', 'All real numbers', '[-\\pi, \\pi]'], explain: 'The graph of $y = \\sin x$ goes between $-1$ and $1,$ reaching both.' },
  { fn: 'cos', q: 'What is the range of $y = \\cos x?$', options: ['[-1, 1]', '[0, 1]', 'All real numbers', '[0, 2\\pi]'], explain: 'The graph of $y = \\cos x$ goes between $-1$ and $1,$ reaching both.' },
  { fn: 'tan', q: 'What is the range of $y = \\tan x?$', options: ['All real numbers', '[-1, 1]', '\\left(-\\frac{\\pi}{2}, \\frac{\\pi}{2}\\right)', '[0, \\infty)'], explain: 'Between two asymptotes, the graph of $y = \\tan x$ rises from $-\\infty$ to $\\infty,$ so it takes every value.' },
  { fn: 'sin', q: 'Where does $y = \\sin x$ reach its maximum, $1?$', options: [`x = \\frac{\\pi}{2} + 2k\\pi${K}`, `x = 2k\\pi${K}`, `x = k\\pi${K}`, `x = \\frac{3\\pi}{2} + 2k\\pi${K}`], explain: '$\\sin x = 1$ at $x = \\frac{\\pi}{2},$ and again every $2\\pi.$' },
  { fn: 'cos', q: 'Where does $y = \\cos x$ reach its maximum, $1?$', options: [`x = 2k\\pi${K}`, `x = \\frac{\\pi}{2} + 2k\\pi${K}`, `x = k\\pi${K}`, `x = \\pi + 2k\\pi${K}`], explain: '$\\cos x = 1$ at $x = 0,$ and again every $2\\pi.$' },
];
// The key points of each graph, for the hints.
const GRAPH_KEYS = {
  sin: 'The graph of $y = \\sin x$ is $0$ at $x = 0, \\pm\\pi, \\pm 2\\pi,$ reaches $1$ at $x = \\frac{\\pi}{2}$ and $-1$ at $x = \\frac{3\\pi}{2},$ and repeats every $2\\pi.$',
  cos: 'The graph of $y = \\cos x$ is $1$ at $x = 0$ and $\\pm 2\\pi,$ $-1$ at $x = \\pm\\pi,$ and $0$ halfway between, at $x = \\pm\\frac{\\pi}{2}, \\pm\\frac{3\\pi}{2}.$',
  tan: 'The graph of $y = \\tan x$ is $0$ at $x = 0, \\pm\\pi, \\pm 2\\pi,$ and has vertical asymptotes halfway between, at $x = \\pm\\frac{\\pi}{2}, \\pm\\frac{3\\pi}{2}.$',
};
const graphChoices = ['sin', 'cos', 'tan'];
const graphWhy = (picked, want) => `That’s the graph of $y = \\${picked} x.$ ${GRAPH_FACT[want]}`;

function genGraphs(r, flags, shuffle) {
  const roll = r.next();
  const f = r.pick(['sin', 'cos', 'tan']);
  const showGraph = (fn, extra) => graph(fn, { maxw: 460, ...extra });
  if (roll < 0.3) {
    const order = shuffle(graphChoices);
    return {
      prompt: `Which is the graph of $y = \\${f} x?$`,
      ref: 'graphs',
      steps: [
        {
          choices: { options: order.map((g) => graph(g, { w: 300, ht: 160, ticks: 'few', thumb: true, maxw: 300 })), correct: order.indexOf(f), why: (i) => graphWhy(order[i], f), style: 'figs' },
          hints: ['Look at $x = 0{:}$ $\\sin 0 = 0,$ $\\cos 0 = 1,$ and $\\tan 0 = 0.$', 'Only one of the three has vertical asymptotes: $y = \\tan x.$'],
        },
      ],
      solution: `<p>${GRAPH_FACT[f]}</p>`,
    };
  }
  if (roll < 0.55) {
    const order = shuffle(graphChoices);
    return {
      prompt: 'Which function is graphed?',
      ref: 'graphs',
      figure: () => showGraph(f),
      steps: [
        {
          choices: { options: order.map((g) => `$y = \\${g} x$`), correct: order.indexOf(f), why: (i) => `${GRAPH_FACT[order[i]]} ${GRAPH_FACT[f].replace('The graph of', 'This is the graph of')}`, style: 'text' },
          hints: ['Look at $x = 0{:}$ $\\sin 0 = 0,$ $\\cos 0 = 1,$ and $\\tan 0 = 0.$'],
        },
      ],
      solution: `<p>${GRAPH_FACT[f]}</p>`,
    };
  }
  if (roll < 0.8) {
    const q = r.pick(FEATURES);
    const order = shuffle([0, 1, 2, 3]);
    return {
      prompt: q.options.some((o) => /k\\pi/.test(o)) ? `${q.q} (Here $k$ is any integer.)` : q.q,
      ref: 'graphs',
      steps: [
        {
          choices: { options: order.map((i) => (WORDS_ONLY.test(q.options[i]) ? q.options[i] : `$${q.options[i]}$`)), correct: order.indexOf(0), why: () => q.explain, style: 'text' },
          hints: [`Here is the graph of $y = \\${q.fn} x.$${showGraph(q.fn, { maxw: 400 })}`],
        },
      ],
      solution: `<p>${q.explain}</p>${showGraph(q.fn, { maxw: 400 })}`,
    };
  }
  // read a value off the graph
  const k = r.pick([-4, -3, -2, -1, 1, 2, 3, 4]);
  const d = k * 90;
  const target = trig(f, d);
  const F = `\\${f}\\mathopen{}\\left(${radTex(d)}\\right)\\mathclose{}`;
  return {
    prompt: `Use the graph of $y = \\${f} x$ to find $${F}.$`,
    ref: 'graphs',
    // the graph stays hidden until asked for, and has no marks on it: finding the point is the exercise
    hiddenFigure: { label: 'Show the graph', html: showGraph(f) },
    steps: [
      {
        rows: [row(`${F} =`)],
        check: (v) =>
          checkNumber(v.a, val(target), {
            undefWhy: `The graph of $y = \\tan x$ has a vertical asymptote at $x = ${radTex(d)}{:}$ $\\tan\\mathopen{}\\left(${radTex(d)}\\right)\\mathclose{}$ is undefined. Type <code>undefined</code>.`,
            defWhy: 'The graph has a point above (or below, or on the axis at) this $x{:}$ it’s defined.',
            fallback: `Not quite. Find the point on the graph at $x = ${radTex(d)},$ and read its height.`,
          }),
        answer: { a: xp(target) },
        hints: [
          `Picture the graph of $y = \\${f} x,$ and find the point on it at $x = ${radTex(d)}{:}$ its height is $${F}.$ If you need to see the graph, press <b>Show the graph</b>.`,
          GRAPH_KEYS[f],
        ],
      },
    ],
    solution: `<p>${target === null ? `At $x = ${radTex(d)}$ the graph of $y = \\tan x$ has a vertical asymptote, so $${F}$ is undefined.` : `At $x = ${radTex(d)}$ the graph is at height $${xt(target)}{:}$ $${F} = ${xt(target)}.$`}</p>${showGraph(f, { at: k, maxw: 400 })}`,
  };
}

// ---------- identities ----------

const th = '\\theta';
// What each choice is, for the messages: "That's sec θ."
const NAMED = {
  [`\\frac{\\sin${th}}{\\cos${th}}`]: `\\tan${th}`,
  [`\\frac{\\cos${th}}{\\sin${th}}`]: `\\cot${th}`,
  [`\\frac{1}{\\tan${th}}`]: `\\cot${th}`,
  [`\\frac{1}{\\cos${th}}`]: `\\sec${th}`,
  [`\\frac{1}{\\sin${th}}`]: `\\csc${th}`,
};
const RECALL = [
  { lhs: `\\tan${th}`, options: [`\\frac{\\sin${th}}{\\cos${th}}`, `\\frac{\\cos${th}}{\\sin${th}}`, `\\frac{1}{\\cos${th}}`, `\\frac{1}{\\sin${th}}`], explain: `$\\tan${th} = \\frac{\\sin${th}}{\\cos${th}}.$` },
  { lhs: `\\cot${th}`, options: [`\\frac{\\cos${th}}{\\sin${th}}`, `\\frac{\\sin${th}}{\\cos${th}}`, `\\frac{1}{\\sin${th}}`, `\\frac{1}{\\cos${th}}`], explain: `$\\cot${th} = \\frac{1}{\\tan${th}} = \\frac{\\cos${th}}{\\sin${th}}.$` },
  { lhs: `\\cot${th}`, options: [`\\frac{1}{\\tan${th}}`, `\\frac{\\sin${th}}{\\cos${th}}`, `\\frac{1}{\\sin${th}}`, `\\frac{1}{\\cos${th}}`], explain: `$\\cot${th} = \\frac{1}{\\tan${th}} = \\frac{\\cos${th}}{\\sin${th}}.$` },
  { lhs: `\\csc${th}`, options: [`\\frac{1}{\\sin${th}}`, `\\frac{1}{\\cos${th}}`, `\\frac{1}{\\tan${th}}`, `\\frac{\\cos${th}}{\\sin${th}}`], explain: `$\\csc${th} = \\frac{1}{\\sin${th}}$ and $\\sec${th} = \\frac{1}{\\cos${th}}{:}$ each “co” function goes with one that isn’t.` },
  { lhs: `\\sec${th}`, options: [`\\frac{1}{\\cos${th}}`, `\\frac{1}{\\sin${th}}`, `\\frac{1}{\\tan${th}}`, `\\frac{\\sin${th}}{\\cos${th}}`], explain: `$\\sec${th} = \\frac{1}{\\cos${th}}$ and $\\csc${th} = \\frac{1}{\\sin${th}}{:}$ each “co” function goes with one that isn’t.` },
  { lhs: `\\sin^2${th} + \\cos^2${th}`, options: ['1', '0', '2', `\\tan^2${th}`], explain: `$\\sin^2${th} + \\cos^2${th} = 1{:}$ the point $(\\cos${th}, \\sin${th})$ is on the unit circle, $x^2 + y^2 = 1.$` },
  { lhs: `\\sin(-${th})`, options: [`-\\sin${th}`, `\\sin${th}`, `-\\cos${th}`, `\\cos${th}`], explain: `$\\sin(-${th}) = -\\sin${th}{:}$ the point at the angle $-${th}$ is the reflection across the $x$-axis of the point at $${th},$ so its $y$-coordinate changes sign.` },
  { lhs: `\\cos(-${th})`, options: [`\\cos${th}`, `-\\cos${th}`, `\\sin${th}`, `-\\sin${th}`], explain: `$\\cos(-${th}) = \\cos${th}{:}$ the point at the angle $-${th}$ is the reflection across the $x$-axis of the point at $${th},$ so its $x$-coordinate stays the same.` },
  { lhs: `\\tan(-${th})`, options: [`-\\tan${th}`, `\\tan${th}`, `-\\cot${th}`, `\\cot${th}`], explain: `$\\tan(-${th}) = \\frac{\\sin(-${th})}{\\cos(-${th})} = \\frac{-\\sin${th}}{\\cos${th}} = -\\tan${th}.$` },
];
// The identity for each function in terms of sin and cos.
const IN_SC = { tan: `\\tan${th} = \\frac{\\sin${th}}{\\cos${th}}`, cot: `\\cot${th} = \\frac{\\cos${th}}{\\sin${th}}`, sec: `\\sec${th} = \\frac{1}{\\cos${th}}`, csc: `\\csc${th} = \\frac{1}{\\sin${th}}` };
// sin θ (or cos θ) = n/m for an acute θ; the other is √(m² − n²)/m.
const PYTH = [[3, 5], [4, 5], [5, 13], [12, 13], [8, 17], [1, 3], [2, 3], [1, 2], [1, 4], [2, 5], [3, 4]];

function genIdentities(r, flags, shuffle) {
  const roll = r.next();
  if (roll < 0.45) {
    const q = r.pick(RECALL);
    const order = shuffle([0, 1, 2, 3]);
    const why = (i) => {
      const o = q.options[order[i]];
      return `${NAMED[o] ? `That’s $${NAMED[o]}.$ ` : ''}${q.explain}`;
    };
    return {
      prompt: `Which of these is equal to $${q.lhs}?$`,
      ref: 'identities',
      steps: [
        {
          choices: { options: order.map((i) => `$${q.options[i]}$`), correct: order.indexOf(0), why, style: 'text' },
          hints: [
            /-/.test(q.lhs)
              ? `Think of the unit circle: the angle $-${th}$ goes clockwise, so its point is the reflection across the $x$-axis of the point at $${th}.$`
              : /\^2/.test(q.lhs)
                ? `The point $(\\cos${th}, \\sin${th})$ is on the unit circle, $x^2 + y^2 = 1.$`
                : 'Each of $\\csc,$ $\\sec$ and $\\cot$ is $1$ over another function: $\\csc$ with $\\sin,$ $\\sec$ with $\\cos,$ and $\\cot$ with $\\tan.$',
          ],
        },
      ],
      solution: `<p>${q.explain}</p>`,
    };
  }
  if (roll < 0.7) {
    // the other four from sin θ and cos θ
    const [p, q, hyp] = r.pick(TRIPLES.slice(0, 5));
    const [o, a] = r.next() < 0.5 ? [p, q] : [q, p];
    const f = r.pick(['tan', 'cot', 'sec', 'csc']);
    const sin = S(o, 1, hyp);
    const cos = S(a, 1, hyp);
    const v = { sin, cos, tan: div(sin, cos), cot: div(cos, sin), sec: inv(cos), csc: inv(sin) };
    const plug = { tan: frac(xt(sin), xt(cos)), cot: frac(xt(cos), xt(sin)), sec: frac(1, xt(cos)), csc: frac(1, xt(sin)) };
    return {
      prompt: `Suppose $\\sin${th} = ${xt(sin)}$ and $\\cos${th} = ${xt(cos)}.$ Find $\\${f}${th}.$`,
      ref: 'identities',
      steps: [
        {
          rows: [row(`\\${f}${th} =`)],
          check: (vals) =>
            checkNumber(vals.a, val(v[f]), {
              wrongs: ['tan', 'cot', 'sec', 'csc', 'sin', 'cos'].filter((g) => g !== f).map((g) => [val(v[g]), `That’s $\\${g}${th}.$ Use $${IN_SC[f]}.$`]),
              fallback: `Not quite. Use $${IN_SC[f]}.$`,
            }),
          answer: { a: xp(v[f]) },
          hints: [`$${IN_SC[f]}.$`, `$\\displaystyle \\${f}${th} = ${plug[f]}.$ Simplify the fraction.`],
        },
      ],
      solution: `$$${IN_SC[f]} = ${plug[f]} = ${xt(v[f])}$$`,
    };
  }
  if (roll < 0.85) {
    // the Pythagorean identity
    const [n, m] = r.pick(PYTH);
    const giveSin = r.next() < 0.5;
    const [g, f] = giveSin ? ['sin', 'cos'] : ['cos', 'sin'];
    const given = S(n, 1, m);
    const sq = S(m * m - n * n, 1, m * m);
    const target = S(1, m * m - n * n, m);
    return {
      prompt: `The angle $${th}$ is acute, and $\\${g}${th} = ${xt(given)}.$ Find $\\${f}${th}.$`,
      ref: 'identities',
      steps: [
        {
          rows: [row(`\\${f}${th} =`)],
          check: (v) =>
            checkNumber(v.a, val(target), {
              wrongs: [
                [1 - n / m, `You subtracted $\\${g}${th}$ from $1.$ It’s the squares that add up to $1{:}$ $\\sin^2${th} + \\cos^2${th} = 1.$`],
                [val(sq), `That’s $\\${f}^2${th}.$ Take the square root.`],
                [val(given), `That’s $\\${g}${th},$ which you were given. Use $\\sin^2${th} + \\cos^2${th} = 1$ to find $\\${f}${th}.$`],
              ],
              fallback: `Not quite. Use $\\sin^2${th} + \\cos^2${th} = 1.$`,
            }),
          answer: { a: xp(target) },
          hints: [
            `$\\sin^2${th} + \\cos^2${th} = 1,$ so $\\${f}^2${th} = 1 - \\${g}^2${th}.$`,
            `$\\${f}^2${th} = 1 - \\left(${xt(given)}\\right)^2 = ${xt(sq)}.$ Since $${th}$ is acute, $\\${f}${th} > 0.$`,
          ],
        },
      ],
      solution: `$$\\${f}^2${th} = 1 - \\${g}^2${th} = 1 - \\left(${xt(given)}\\right)^2 = ${xt(sq)}$$<p>Since $${th}$ is acute, $\\${f}${th} > 0,$ so $\\${f}${th} = \\sqrt{${xt(sq)}} = ${xt(target)}.$</p>`,
    };
  }
  // trig(−θ) at a special angle
  const f = r.pick(['sin', 'cos', 'tan']);
  const d = r.pick(ACUTE);
  const inRad = r.next() < 0.6;
  const ang = angleTex(d, inRad);
  const at = trig(f, d);
  const target = f === 'cos' ? at : neg(at);
  const F = `\\${f}\\mathopen{}\\left(-${ang}\\right)\\mathclose{}`;
  const rule = f === 'cos' ? `\\cos(-${th}) = \\cos${th}` : `\\${f}(-${th}) = -\\${f}${th}`;
  return {
    prompt: `Find the exact value of $${F}.$`,
    ref: 'identities',
    steps: [
      {
        rows: [row(`${F} =`)],
        check: (v) =>
          checkNumber(v.a, val(target), {
            wrongs: [[val(f === 'cos' ? neg(at) : at), f === 'cos' ? `Check the sign: $${rule}.$` : `Check the sign: $${rule}.$`]],
            fallback: `Not quite. Use $${rule},$ then find $${fnTex(f, d, inRad)}.$`,
          }),
        answer: { a: xp(target) },
        hints: [`$${rule}.$`, `$${fnTex(f, d, inRad)} = ${xt(at)}.$`],
      },
    ],
    solution: `$$${F} = ${f === 'cos' ? '' : '-'}${fnTex(f, d, inRad)} = ${xt(target)}$$`,
  };
}

const GEN = { angles: genAngles, soh: genSoh, values: genValues, sides: genSides, circle: genCircle, graphs: genGraphs, identities: genIdentities };

