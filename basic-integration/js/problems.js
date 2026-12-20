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
import { rewrite, trade, oneFunction, TRADES } from './names.js';
import { genIndefinite, genInitial } from './gen-anti.js';
import { genAreas, genFtc1 } from './gen-concepts.js';
import { genEvaluate, genAverage, genMotion } from './gen-definite.js';

const GEN = {
  indefinite: genIndefinite,
  initial: genInitial,
  areas: genAreas,
  evaluate: genEvaluate,
  ftc1: genFtc1,
  average: genAverage,
  motion: genMotion,
};
export const KINDS = Object.keys(GEN);
export const TOPICS = [...KINDS, 'mixed'];
// the topics that the switches (inverse trig functions, other bases) change
export const USES_FLAGS = ['indefinite', 'initial', 'evaluate', 'mixed'];

// Mixed practice has more of the kinds that come in several styles.
const MIX = ['indefinite', 'indefinite', 'indefinite', 'initial', 'areas', 'areas', 'evaluate', 'ftc1', 'average', 'motion'];

// Part of each problem's seed. Don't change these numbers: a code would then open another problem.
const SALT = { indefinite: 0, initial: 1, areas: 2, evaluate: 4, ftc1: 5, average: 6, motion: 7, mixed: 8 };

export function generate(topic, flags = {}, seed = 1) {
  const r = makeRng((seed * 2654435761 + SALT[topic] * 7919) >>> 0);
  const from = topic === 'mixed' ? r.pick(MIX) : topic;
  return named({ topic, from, figure: () => '', ...GEN[from](r, flags) }, makeRng((seed * 48271 + 11) >>> 0));
}

// The problems are written with f (and g, F); here they get other names, and other notation for
// derivatives (see names.js), without changing the math. Indefinite integrals have their own ways
// of asking (asks.js).
function named(p, r) {
  const trades = () => rewrite(p, trade(r.pick(TRADES)));
  if (p.from === 'indefinite') return p;
  if (p.from === 'initial') {
    const name = r.pick(['f', 'g', 'h', 'y', 'y']);
    const out = rewrite(p, oneFunction({ name, leibniz: r.next() < 0.5 }));
    // y(2) = 3, or y = 3 when x = 2
    if (name === 'y' && r.next() < 0.5) out.prompt = out.prompt.replace(/\$y\(([^()]*)\) = ([^$]*)\.\$$/, (_, x, y) => `$y = ${y}$ when $x = ${x}.$`);
    return out;
  }
  if (p.from === 'average' && r.next() < 0.3) return rewrite(p, oneFunction({ name: 'y' }));
  if (p.from === 'areas') {
    const t = trade(r.pick(TRADES));
    const out = rewrite(p, t);
    return { ...out, figure: (s) => out.figure(s).replace('The graph of f:', `The graph of ${t('f')}:`) };
  }
  if (p.from === 'motion') {
    // v(t), or v(t) = s'(t) or ds/dt: the velocity is the derivative of the position
    const way = r.pick(['', '', "s'(t) = ", '\\frac{ds}{dt} = ']);
    return { ...p, prompt: p.prompt.replace('velocity $v(t) = ', () => `velocity $v(t) = ${way}`) };
  }
  return trades();
}
