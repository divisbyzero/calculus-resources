// How an indefinite integral is asked for: as an integral, as the antiderivatives of a function, or
// as the functions with a given derivative, with different names and notation. They are the same
// question, and students should recognize it in each form. The choice comes from the problem's seed,
// so a problem code always reads the same. (The same file is in integration-by-parts/: change both.)
//
// f: the integrand, as LaTeX. Returns { prompt: HTML with $…$, lead: LaTeX to go before the integral }.
import { makeRng } from './rng.js';

const ANY = 'Any correct form is accepted.';

export function askFor(f, seed) {
  const r = makeRng((seed * 48271 + 11) >>> 0);
  r.next();
  if (r.next() < 0.5) return { prompt: `Find the indefinite integral. ${ANY}`, lead: '' };
  const n = r.pick(['f', 'g', 'h']);
  if (r.next() < 0.5) {
    const N = n.toUpperCase();
    return { prompt: `Find the most general antiderivative of $$${n}(x) = ${f}.$$ ${ANY}`, lead: `${N}(x) = ` };
  }
  const [name, d, lead] = r.pick([
    ['y', '\\frac{dy}{dx}', 'y = '],
    ['y', "y'", 'y = '],
    [n, `${n}'(x)`, `${n}(x) = `],
    [n, `\\frac{d${n}}{dx}`, `${n}(x) = `],
  ]);
  return { prompt: `Find all the functions $${name}$ with $$${d} = ${f}.$$ ${ANY}`, lead };
}
