// The problems, one generator per topic. generate(topic, flags, seed) gives the same
// problem for the same seed.
//
// A problem is
//   { topic, from, prompt, figure(solved), steps, solution, ref, stepwise? }
// where figure is a picture (HTML), ref names the reference shown in the side panel, and stepwise
// (if there is one) is the same problem done step by step. Each step is
//   { title?, prompt?, rows, check, answer, answerTex?, hints, summary? }
//   rows     [[part, …]]: a part is { tex }, { text } or { key, size? } (an answer box)
//   check    (values by key) => { status, messages, fields? } (see check.js)
//   answer   the right answer for each box, as typed; answerTex is the same in LaTeX
// The prompt, hints and solution are HTML with $…$ for math. Other properties (definite, motion,
// ftc, …) are the numbers behind the problem, for the tests.
import { makeRng } from './rng.js';
import { genIndefinite, genInitial } from './gen-anti.js';
import { genGraph, genProperties, genFtc1 } from './gen-concepts.js';
import { genEvaluate, genAverage, genMotion } from './gen-definite.js';

const GEN = {
  indefinite: genIndefinite,
  initial: genInitial,
  graph: genGraph,
  properties: genProperties,
  evaluate: genEvaluate,
  ftc1: genFtc1,
  average: genAverage,
  motion: genMotion,
};
export const KINDS = Object.keys(GEN);
export const TOPICS = [...KINDS, 'mixed'];
// the topics that the switches (inverse trig functions, other bases) change
export const USES_FLAGS = ['indefinite', 'initial', 'evaluate', 'mixed'];

// Mixed practice has more indefinite integrals than anything else, since they come in three styles.
const MIX = ['indefinite', 'indefinite', ...KINDS];

export function generate(topic, flags = {}, seed = 1) {
  const r = makeRng((seed * 2654435761 + TOPICS.indexOf(topic) * 7919) >>> 0);
  const from = topic === 'mixed' ? r.pick(MIX) : topic;
  return { topic, from, figure: () => '', ...GEN[from](r, flags) };
}
