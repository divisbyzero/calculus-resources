// The question types. Each generator takes a seeded random generator and
// returns a problem object that app.js displays:
//
//   kind     'choice' (buttons), 'graph-choice' (click one of four graphs)
//            or 'match' (four equations, four graphs)
//   prompt   the question (HTML; $...$ is math)
//   given    { equation } or { traces } or nothing
//   graph    { spec, hidden } for a single graph (hidden = the student
//            pictures it first); graphs: [spec, ...] for four
//   choices, answer, wrong(key), explain, hint, slice
import { makeRng } from './rng.js';
import {
  TYPES, QUADRICS, AXES, INFO, randomSpec, randomEquation, standardEquation, eqTex, explainName,
  describe, withArticle, specCoefs, sameShape, lowerName, inDrawn, BOX, REACH,
} from './surfaces.js';
import {
  traceInfo, traceFamily, slice, traceSegments, pointOf, PLANE_AXES, TRACE_KEYS, ALL_TRACE_KEYS, TRACE_LABELS,
  TRACE_PHRASE,
} from './conics.js';

export const GROUPS = {
  name: { title: 'Name the surface', desc: 'Identify a surface from its equation, graph or traces.' },
  match: { title: 'Match equations and graphs', desc: 'Pair equations with their 3D graphs.' },
  traces: { title: 'Traces', desc: 'Cross-sections in the planes <span class="tex" data-tex="x = k,"></span> <span class="tex" data-tex="y = k"></span> and <span class="tex" data-tex="z = k."></span>' },
};

export const MODES = {
  'name-eq': { group: 'name', title: 'From an equation', gen: nameFromEquation },
  'name-graph': { group: 'name', title: 'From a graph', gen: nameFromGraph },
  'name-traces': { group: 'name', title: 'From its traces', gen: nameFromTraces },
  'eq-for-graph': { group: 'match', title: 'Pick the equation', gen: equationForGraph },
  'graph-for-eq': { group: 'match', title: 'Pick the graph', gen: graphForEquation },
  match: { group: 'match', title: 'Match four', gen: matchFour },
  trace: { group: 'traces', title: 'Name the trace', gen: nameTheTrace },
  'trace-which': { group: 'traces', title: 'Find the plane', gen: findThePlane },
};

// The surfaces in play: all of them, or the six quadric surfaces only
// (no cylinders or planes). Set by generate().
let POOL = TYPES;
let quadricOnly = false;

export function generate(mode, seed, onlyQuadrics = false) {
  quadricOnly = onlyQuadrics;
  POOL = onlyQuadrics ? QUADRICS : TYPES;
  const p = MODES[mode].gen(makeRng(seed));
  return { ...p, mode, seed, quadricOnly, code: `${mode}-${seed}${onlyQuadrics ? 'q' : ''}` };
}

const anySpec = (r) => randomSpec(r, r.pick(POOL));
const surfaceWord = () => (quadricOnly ? 'quadric surface' : 'surface');

// ---------- helpers ----------

const cap = (s) => s[0].toUpperCase() + s.slice(1);
const LETTERS = ['A', 'B', 'C', 'D'];
const nameChoices = () => POOL.map((t) => ({ key: t, html: INFO[t].name }));

function shuffle(r, arr) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(r.next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const display = (tex) => `<span class="display-math">$$${tex}$$</span>`;

function standardFormNote(spec, eq) {
  const std = standardEquation(spec);
  return eqTex(std) === eqTex(eq) ? '' : `<p>In standard form, the equation is ${display(eqTex(std))}</p>`;
}

function equationHint(spec) {
  if (spec.type === 'plane') return 'Is any variable squared?';
  if (spec.type === 'parcyl') {
    return 'Which variable is missing from the equation? What are the powers of the other two?';
  }
  if (spec.type === 'ellcyl' || spec.type === 'hypcyl') {
    return 'Which variable is missing from the equation? Then compare the signs of the two squared terms.';
  }
  if (spec.type === 'ellpar' || spec.type === 'hyppar') {
    return `Only one variable, $${spec.w},$ is not squared. Solve for $${spec.w},$ then compare the signs of the two squared terms.`;
  }
  return 'All three variables are squared. Put the squared terms on one side and the constant on the other. Is the constant 0? If not, make it positive and count the squared terms that are negative.';
}

const SLICE_HINT =
  'Use <b>Slice</b> under the graph to look at traces: what curves do you get in each of the three directions?';

// Three other surfaces that make good wrong answers: one of the same type
// along another axis, one easily confused with it, and one at random.
const CONFUSED = {
  ellipsoid: ['hyp2', 'hyp1'],
  cone: ['hyp1', 'hyp2'],
  hyp1: ['cone', 'hyp2'],
  hyp2: ['hyp1', 'cone'],
  ellpar: ['hyppar', 'parcyl'],
  hyppar: ['ellpar', 'parcyl'],
  ellcyl: ['hypcyl', 'hyp1'],
  hypcyl: ['ellcyl', 'hyp1'],
  parcyl: ['ellpar', 'hyppar'],
  plane: ['parcyl', 'hypcyl'],
};
function distractors(r, spec, n = 3) {
  const chosen = [];
  const ok = (c) => !sameShape(c, spec) && !chosen.some((d) => sameShape(c, d));
  const tryAdd = (c) => {
    if (chosen.length < n && ok(c)) chosen.push(c);
  };
  if (spec.type !== 'ellipsoid' && spec.type !== 'plane') {
    tryAdd({ type: spec.type, w: r.pick(AXES.filter((a) => a !== spec.w)) });
  }
  const confused = CONFUSED[spec.type].filter((t) => POOL.includes(t));
  if (confused.length) tryAdd({ type: r.pick(confused), w: spec.w });
  const all = shuffle(r, POOL.flatMap((type) => AXES.map((w) => ({ type, w }))));
  for (const c of all) tryAdd(c);
  return chosen.map((c) => randomSpec(r, c.type, c.w));
}

// ---------- name the surface ----------

function nameFromEquation(r) {
  const spec = anySpec(r);
  const eq = randomEquation(spec, r);
  return {
    kind: 'choice',
    prompt: `Which ${surfaceWord()} is the graph of this equation?`,
    given: { equation: eqTex(eq) },
    graph: { spec, hidden: true },
    choices: nameChoices(),
    answer: spec.type,
    wrong: (k) => `Not quite. ${cap(withArticle(k))} has an equation in which ${INFO[k].algebra}.`,
    hint: equationHint(spec),
    explain: standardFormNote(spec, eq) + `<p>${explainName(spec)}</p>`,
  };
}

function nameFromGraph(r) {
  const spec = anySpec(r);
  return {
    kind: 'choice',
    prompt: `Which ${surfaceWord()} is this? Drag the graph to turn it.`,
    graph: { spec, hidden: false },
    choices: nameChoices(),
    answer: spec.type,
    wrong: (k) => `Not quite. ${cap(withArticle(k))} ${INFO[k].looks} Turn the graph and look again.`,
    hint: SLICE_HINT,
    explain:
      `<p>It is ${describe(spec)}. ${cap(withArticle(spec.type))} ${INFO[spec.type].looks}</p>` +
      `<p>This one is the graph of ${display(eqTex(standardEquation(spec)))}</p>`,
  };
}

function nameFromTraces(r) {
  const spec = anySpec(r);
  const co = specCoefs(spec);
  const traces = AXES.map((axis) => ({ axis, text: traceFamily(co, axis).text }));
  return {
    kind: 'choice',
    prompt: `A ${surfaceWord()} has the traces drawn below, in planes parallel to the three coordinate planes. Which surface is it?`,
    given: { families: { coefs: co, axes: AXES } },
    graph: { spec, hidden: true },
    choices: nameChoices(),
    answer: spec.type,
    wrong: (k) => `Not quite. ${cap(withArticle(k))} has traces ${INFO[k].traces}.`,
    hint: 'Look for the one direction whose traces differ from the other two. What kind of curve do the other two directions give?',
    explain:
      '<ul class="plane-list">' +
      traces.map((t) => `<li>In the planes $${t.axis} = k{:}$ ${t.text}</li>`).join('') +
      '</ul>' +
      `<p>${cap(withArticle(spec.type))} has traces ${INFO[spec.type].traces}.</p>` +
      `<p>One surface with these traces is ${display(eqTex(standardEquation(spec)))}</p>`,
  };
}

// ---------- match equations and graphs ----------

function equationForGraph(r) {
  const spec = anySpec(r);
  const specs = shuffle(r, [spec, ...distractors(r, spec)]);
  const answer = specs.indexOf(spec);
  return {
    kind: 'choice',
    prompt: 'Which equation has this graph? Drag the graph to turn it.',
    graph: { spec, hidden: false },
    choices: specs.map((s, i) => ({ key: String(i), html: `$${eqTex(randomEquation(s, r))}$`, math: true })),
    answer: String(answer),
    wrong: (k) => `Not quite. The graph of that equation is ${describe(specs[+k])}.`,
    hint: SLICE_HINT,
    explain: `<p>The graph is ${describe(spec)}.</p><p>${explainName(spec)}</p>`,
  };
}

function graphForEquation(r) {
  const spec = anySpec(r);
  const eq = randomEquation(spec, r);
  const specs = shuffle(r, [spec, ...distractors(r, spec)]);
  return {
    kind: 'graph-choice',
    prompt: 'Which graph belongs to this equation? Click it.',
    given: { equation: eqTex(eq) },
    graphs: specs,
    answer: specs.indexOf(spec),
    wrong: (i) => `Not quite. Graph ${LETTERS[i]} is ${describe(specs[i])}.`,
    hint: equationHint(spec),
    explain: standardFormNote(spec, eq) + `<p>${explainName(spec)}</p>`,
  };
}

function matchFour(r) {
  const types = shuffle(r, POOL).slice(0, 4);
  const specs = types.map((t) => randomSpec(r, t));
  const graphs = shuffle(r, specs);
  const rows = shuffle(r, specs).map((s) => ({
    tex: eqTex(randomEquation(s, r)),
    answer: graphs.indexOf(s),
    spec: s,
  }));
  return {
    kind: 'match',
    prompt: 'Match each equation with its graph. Drag a graph to turn it.',
    graphs,
    rows,
    hint: 'Name the surface for each equation first. Then look for that shape among the graphs.',
    explain:
      '<ul class="match-list">' +
      rows.map((row, i) => `<li>${i + 1} → ${LETTERS[row.answer]}: ${describe(row.spec)}</li>`).join('') +
      '</ul>',
  };
}

// ---------- traces ----------

// Every plane x, y or z = k (k = -3..3) with the kind of trace it gives,
// skipping traces that would not show well on the graph: an ellipse must
// lie on the drawn part of the surface, and any other curve must have a
// good stretch there.
function planeCandidates(spec, eq) {
  const co = specCoefs(spec);
  const out = [];
  for (const axis of AXES) {
    for (let k = -3; k <= 3; k++) {
      const info = traceInfo(eq, axis, k);
      const con = slice(co, axis, k);
      const [h, v] = PLANE_AXES[axis];
      const on = ([ph, pv]) => inDrawn(spec, BOX, ...['x', 'y', 'z'].map((a) => (a === axis ? k : a === h ? ph : pv)));
      if (info.cls === 'plane') continue;
      if (['ellipse', 'hyperbola', 'parabola', 'lines', 'parallel', 'line'].includes(info.cls)) {
        const pts = traceSegments(con, REACH, 121).map(([h0, v0]) => [h0, v0]);
        const n = pts.filter(on).length;
        if (!pts.length || (info.cls === 'ellipse' ? n < pts.length : n < 25)) continue;
      } else if (info.cls === 'point' && !on(pointOf(con))) {
        continue;
      }
      out.push({ axis, k, info });
    }
  }
  return out;
}

const plane = (c) => `$${c.axis} = ${c.k}$`;

function traceSteps(c) {
  const { info } = c;
  return (
    `<p>Substitute ${plane(c)} into the equation: ${display(info.subst)}</p>` +
    (info.same ? '' : `<p>Simplify: ${display(info.tidy)}</p>`) +
    `<p>${info.why}</p>`
  );
}

function nameTheTrace(r) {
  const spec = anySpec(r);
  const eq = randomEquation(spec, r);
  const cands = planeCandidates(spec, eq);
  const kinds = [...new Set(cands.map((c) => c.info.cls))];
  const kind = r.pick(kinds);
  const c = r.pick(cands.filter((d) => d.info.cls === kind));
  return {
    kind: 'choice',
    prompt: `What is the trace of this surface in the plane ${plane(c)}?`,
    given: { equation: eqTex(eq) },
    graph: { spec, hidden: true },
    slice: { axis: c.axis, k: c.k },
    choices: (quadricOnly ? TRACE_KEYS : ALL_TRACE_KEYS).map((k) => ({
      key: k,
      html: k === 'lines' && !quadricOnly ? 'A pair of crossing lines' : TRACE_LABELS[k],
    })),
    answer: c.info.cls,
    wrong: () => `Not quite. Substitute ${plane(c)} into the equation and simplify. What equation in $${c.info.con.h}$ and $${c.info.con.v}$ do you get?`,
    hint: `Substitute ${plane(c)} into the equation: ${display(c.info.subst)}`,
    explain: traceSteps(c),
  };
}

function findThePlane(r) {
  for (;;) {
    const spec = anySpec(r);
    const eq = randomEquation(spec, r);
    const cands = planeCandidates(spec, eq);
    const kinds = [...new Set(cands.map((c) => c.info.cls))].filter(
      (k) => cands.filter((c) => c.info.cls !== k).length >= 3,
    );
    if (!kinds.length) continue;
    const kind = r.pick(kinds);
    const right = r.pick(cands.filter((c) => c.info.cls === kind));
    // wrong planes: different kinds of trace where possible
    const pool = shuffle(r, cands.filter((c) => c.info.cls !== kind));
    const wrongs = [];
    for (const c of pool) if (wrongs.length < 3 && !wrongs.some((d) => d.info.cls === c.info.cls)) wrongs.push(c);
    for (const c of pool) if (wrongs.length < 3 && !wrongs.includes(c)) wrongs.push(c);
    const planes = shuffle(r, [right, ...wrongs]);
    const what = kind === 'none' ? 'is there no trace (the plane misses the surface)' : `is the trace ${TRACE_PHRASE[kind]}`;
    return {
      kind: 'choice',
      prompt: `In which of these planes ${what}?`,
      given: { equation: eqTex(eq) },
      graph: { spec, hidden: true },
      slice: { axis: right.axis, k: right.k },
      choices: planes.map((c, i) => ({ key: String(i), html: plane(c), math: true })),
      answer: String(planes.indexOf(right)),
      wrong: (key) => {
        const c = planes[+key];
        return `Not quite. In the plane ${plane(c)} the trace is ${TRACE_PHRASE[c.info.cls]}: ${display(c.info.tidy)}`;
      },
      hint: 'Substitute each plane into the equation and simplify. Which one gives the kind of curve you want?',
      explain:
        traceSteps(right) +
        '<p>In the other planes:</p><ul class="plane-list">' +
        wrongs.map((c) => `<li>${plane(c)}: ${TRACE_PHRASE[c.info.cls]}</li>`).join('') +
        '</ul>',
    };
  }
}

export { lowerName, LETTERS };
