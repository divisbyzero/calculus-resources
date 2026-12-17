// The problems, one generator per topic. generate(topic, flags, seed) gives the same
// problem for the same seed.
//
// A problem is
//   { topic, prompt, figure(stage), steps, solution, ref, stepwise?, numeric? }
// where figure(stage) is the picture (HTML) once stage steps are done, ref names the
// reference shown in the side panel, stepwise (if there is one) is the same problem done
// step by step, and numeric ({ code, at, side, value }) is the limit, for the tests to check
// numerically. Each step is
//   { title?, prompt?, rows?, choices?, check?, answer?, hints, summary? }
//   rows     [[part, …]]: a part is { tex } or { key } (an answer box)
//   check    (values by key) => { status, messages, fields? } (see check.js)
//   answer   the right answer for each box, as typed (for "Show answer")
//   choices  { options: [HTML], correct, why(i) => HTML, style: 'text' }
// The prompt, hints and solution are HTML with $…$ for math.
import { makeRng } from './rng.js';
import { genGraph } from './gen-graph.js';
import { genAlgebra } from './gen-algebra.js';
import { genTrig } from './gen-trig.js';
import { genLhopital } from './gen-lhopital.js';
import { genInfinite, genAtInf, genAsymptotes } from './gen-infinity.js';
import { genPiecewise, genContinuity } from './gen-continuity.js';

export const TOPICS = ['graph', 'algebra', 'trig', 'lhopital', 'infinite', 'atinf', 'asymptotes', 'piecewise', 'continuity', 'mixed'];
const MIXED_FROM = ['graph', 'algebra', 'algebra', 'trig', 'lhopital', 'infinite', 'atinf', 'asymptotes', 'piecewise', 'continuity'];
// the topics the "other indeterminate forms" switch changes
export const USES_OTHER = ['lhopital', 'mixed'];

const GEN = {
  graph: genGraph,
  algebra: genAlgebra,
  trig: genTrig,
  lhopital: genLhopital,
  infinite: genInfinite,
  atinf: genAtInf,
  asymptotes: genAsymptotes,
  piecewise: genPiecewise,
  continuity: genContinuity,
};

export function generate(topic, flags = {}, seed = 1) {
  const r = makeRng((seed * 2654435761 + topic.length * 97) >>> 0);
  if (topic === 'mixed') {
    const from = r.pick(MIXED_FROM);
    return { ...generate(from, flags, seed), from };
  }
  const p = GEN[topic](r, flags);
  return { topic, figure: () => '', ...p };
}
