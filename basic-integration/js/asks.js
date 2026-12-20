// How an indefinite integral is asked for. These are all the same question, and students should
// recognize it in each form:
//   integral   Find the indefinite integral ∫ x^2 dx.
//   one        Find an antiderivative F of f(x) = x^2.  (+ C is allowed, but not needed.)
//   general    Find the most general antiderivative of f(x) = x^2.
//   derivative Find all the functions y with dy/dx = x^2.  (Or y', f'(x), df/dx.)
// The names are f, g, h (with F, G, H) or y.
import { sumF } from './terms.js';
import { checkAnti } from './check.js';
import { weighted } from './common.js';

export function askFor(r, p) {
  const kind = weighted(r, [[40, 'integral'], [16, 'one'], [22, 'general'], [22, 'derivative']]);
  if (kind === 'integral') return { ...p, ask: { kind } };
  const { item } = p;
  const I = item.f.tex;
  const n = r.pick(['f', 'g', 'h']);
  const N = n.toUpperCase();
  // name: the answer's name; given: what is integrated, as the problem calls it
  let [name, given, prompt] = [`${N}(x)`, `${n}(x)`, ''];
  if (kind === 'one') prompt = `Find an antiderivative $${N}$ of the function $$${n}(x) = ${I}.$$`;
  if (kind === 'general') prompt = r.next() < 0.7 ? `Find the most general antiderivative of $$${n}(x) = ${I}.$$` : `Find all the antiderivatives of the function $$${n}(x) = ${I}.$$`;
  if (kind === 'derivative') {
    let fn;
    [name, given, fn] = r.pick([['y', '\\frac{dy}{dx}', 'y'], ['y', "y'", 'y'], [`${n}(x)`, `${n}'(x)`, n], [`${n}(x)`, `\\frac{d${n}}{dx}`, n]]);
    prompt = `Find all the functions $${fn}$ with $$${given} = ${I}.$$`;
  }

  // the words about "the integrand" are about the given function instead
  const G = `$${given}$`;
  const words = (s) => s && s.replace('an indefinite integral stands for <i>all</i> the antiderivatives, so', 'the question asks for <i>all</i> of them, so').replace(/The integrand is \$/g, () => `$${given} = `).replace(/[Tt]he integrand(?! (?:into|you))/g, () => G);
  const one = kind === 'one';
  const noC = (s) => (one ? s.replace(/,? and one \$\+\\,C\$ at the end is enough\./, '.').replace(', and add one constant of integration, $+\\,C,$ for the whole integral.', '.') : s);
  const F = sumF(item.terms);
  const last = (s) => ({
    ...s,
    ...(s.title === 'Put them together' && one ? { prompt: `Add them up to get $${name}.$` } : {}),
    rows: [[{ tex: `${name} =` }, ...s.rows[0].slice(1)]],
    check: one ? (v) => checkAnti(v.a, item.terms, { C: 'opt', extra: item.extra, given: I }) : s.check,
    ...(one ? { answer: { a: F.s }, answerTex: { a: F.tex } } : {}),
  });
  const reword = (s) => ({
    ...s,
    title: words(s.title),
    prompt: words(s.prompt),
    summary: words(s.summary),
    hints: s.hints.map((h) => noC(words(h))),
    check: (v) => {
      const res = s.check(v);
      return { ...res, messages: res.messages.map((m) => ({ ...m, html: words(m.html) })) };
    },
  });
  const clean = (s) => Object.fromEntries(Object.entries(reword(s)).filter(([, v]) => v !== undefined));

  const lead = {
    one: `An antiderivative of $${given}$ is any one of the functions in $\\int ${given}\\,dx.$`,
    general: `The most general antiderivative of $${given}$ is its indefinite integral, $\\int ${given}\\,dx.$`,
    derivative: `The functions with this derivative are the antiderivatives of $${given},$ so integrate.`,
  }[kind];
  const end = one ? `So one antiderivative is $$${name} = ${F.tex}.$$ (Adding any constant gives another one.)` : `So $$${name} = ${F.tex} + C.$$`;
  return {
    ...p,
    ask: { kind, name, given },
    prompt,
    steps: p.steps.map((s) => clean(last(s))),
    ...(p.stepwise ? { stepwise: p.stepwise.map((s, i) => clean(i === p.stepwise.length - 1 ? last(s) : s)) } : {}),
    solution: `<p>${lead}</p>${words(p.solution)}<p>${end}</p>`,
  };
}
