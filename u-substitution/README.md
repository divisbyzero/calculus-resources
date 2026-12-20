# u-Substitution

A practice page for students learning integration by substitution, or brushing up on it (at the start of
multivariable calculus, for example). Nothing is graded or recorded.

The **Choose a problem type** panel at the top has three buttons: indefinite integral, definite integral, and choosing
$u$. Every problem is done whole, and the integrals offer **Break it into steps**, above **Check**, which opens the
same problem broken into smaller steps. **New problem** then goes back to whole problems of the selected kind.

**Broken into steps.** The integral is done one step at a time, and each step is checked before the next one opens.

| Button | Steps |
| --- | --- |
| Indefinite integral | choose $u$, find $du$, rewrite the integral in terms of $u$, integrate, back-substitute |
| Definite integral | choose $u$, find $du$, then choose a method for the limits (below) |

- Each step has **Hint** (a nudge for that step) and **Show this step** (fills it in so the student can go on).
  A finished step stays on the page as one line of the solution, and the panel on the right shows where the student is in the method.
- In step 1, any $u$ that differs from the intended one by a constant or a constant factor ($x^2$ instead of $x^2 + 4$, or $2x^2 + 8$) is accepted, with a note.
  Substitutions that also work but lead somewhere else (such as $u = e^{x^2}$ for $\int x e^{x^2}\,dx$) are explained, and the student is asked for the intended one.
- A definite integral is done by one of the two usual methods, picked at random for each problem (the same one for the same
  problem code). Until step 1 is done, a button above the steps switches to the other method:
  - **Change to $u$-limits:** find the $u$-limits, rewrite the integral in $u$ with them, integrate, and evaluate at the $u$-limits.
  - **Keep the $x$-limits:** it stays a definite integral throughout. While it is in terms of $u$, the limits are written
    as $x = a$ and $x = b$, on the integral and on the evaluation bar: $\int_{x=0}^{x=1} \tfrac32 u^2\,du = \left. \tfrac12 u^3 \right|_{x=0}^{x=1}$.
    Then back-substitute (the limits are plain $x$-values again) and evaluate. Unlabelled limits on an integral in $u$ get a reminder to write $x =$.

  The worked solution at the end shows the method used, then the other one for comparison. Mixing the methods gets its own message:
  $x$-limits in the antiderivative in $u$, or $u$-limits in the antiderivative in $x$.
- When the new $u$-limits go downward (as in $\int_0^{\pi/2} \cos^4 x \sin x\,dx$, from $u = 1$ to $u = 0$), a note says that's fine.

**Whole problems.** The student does the whole problem, then checks.

| Button | The student… |
| --- | --- |
| Definite integral | types the value (exact, or a decimal correct to about 3 places) |
| Indefinite integral | types an antiderivative, with $+ C$. About half are asked as an integral; the others ask for the most general antiderivative of $f(x) = \ldots$ (or $g$, $h$), or for all the functions $y$ with $\frac{dy}{dx} = \ldots$ (or $y'$, $f'(x)$, $\frac{df}{dx}$) |
| Choose $u$ | picks the best substitution from three or four choices; once it is found (or shown), the only button left is **New problem** |

- The poorer choices of $u$ are explained when picked; the student can then try again.
- **Show a hint** gives up to three hints: where to look for $u$, then $u$ and $du$, then the integral in $u$.
  **Break it into steps** opens the same problem broken into steps.
  **Show answer** first suggests a hint, then shows a worked solution.

Answers are checked numerically, so any equivalent form is accepted (`(x^2+1)^6/12`, `1/12 (x^2+1)^6`, …),
and antiderivatives are accepted up to a constant. Feedback names specific mistakes: an answer off by a constant factor
(and by how much), the wrong sign, an $x$ left in an integral in $u$, a $u$ left in the final answer,
$u$ replaced by $x$ instead of by its formula, the $x$-limits used in the antiderivative in $u$, the limits subtracted in the wrong order,
and the mistakes behind the multiple-choice options.

Notation is part of the answer. Students type the whole thing, and nothing is filled in for them:
$du = 2x\,dx$ needs its $dx$, the integral in $u$ needs its $du$ (`cos(u) du`, `1/3 du/u`),
and an indefinite integral needs $+ C$. A $du$ or $dx$ must multiply the whole integrand, so a sum needs parentheses:
`x^2 + 1 dx` is not accepted, but `(x^2 + 1) dx` is. The $C$ must be added on, and must be a capital letter.
When the mathematics is right but the notation is incomplete, the feedback says so and says what to add.
A definite integral takes no $+ C$, and an antiderivative takes no $dx$ or $du$.
In a definite integral, the student writes the $u$-limits on the new integral and again on the evaluation bar,
$\left. \tfrac12 u^3 \right|_3^4$ (a vertical bar, not square brackets). Nothing is filled in. Using the $x$-limits,
or putting the right values in the wrong places, gets its own message.

Answers are typed in typeset math fields ([MathLive](https://mathlive.io)): the math appears as it is typed, `^`
starts an exponent and `/` a fraction, and → or Space leaves them (Space does nothing inside parentheses or a root,
so `1/(x ln 3)` stays together). The keyboard icon in a box opens an on-screen keyboard of the keys needed; it never
opens by itself. Each field writes plain text back into a hidden box, which is what is checked. MathLive (about
1 MB) loads with the page; until it has loaded, or if it can't, the plain boxes work as they are. A link at the bottom of
the page switches to plain-text entry (and back); the choice applies to every app on the site and is remembered
on the device. With plain text, a “Reads as” line under each box shows how the answer is read. Pressing Enter checks, and moves on to the next box or step.

Each problem has a code such as `steps-def-9-1002` (mode, problem family, seed), which appears in the URL.
A link like `…/index.html#steps-def-9-1002` always opens the same problem, so you can assign or discuss specific problems.

## The problems

There are 24 families of problems (in `js/templates.js`), each with random coefficients:
powers of linear functions, polynomials and quadratics; $\sin(ax)$, $e^{ax}$, $\sec^2(ax)$; square roots; trig and exponential
functions of $x^2$ or $x^3$; powers of $\sin x$, $\cos x$, $\tan x$ and $\ln x$; logarithms such as
$\int \frac{x}{x^2 + 4}\,dx$, $\int \frac{e^x}{e^x + 3}\,dx$, $\int \frac{\cos x}{2 + \sin x}\,dx$ and $\int \tan x\,dx$;
$\int \frac{dx}{x \ln x}$; and functions of $\sqrt{x}$.
Each family also has a definite version with limits chosen so the $u$-limits and the value come out nicely.

Two switches under the problem types (both off at first, and remembered on the device) add more families to new problems:

- **Inverse trig functions:** arctangents and arcsines such as $\int \frac{e^x}{1 + e^{2x}}\,dx$ and $\int \frac{x}{\sqrt{1 - x^4}}\,dx$,
  and powers of them, such as $\int \frac{(\arctan x)^2}{1 + x^2}\,dx$;
- **Other bases:** $\int x\,2^{x^2}\,dx$, $\int \frac{3^x}{3^x + 2}\,dx$ and $\int \frac{(\log_3 x)^2}{x}\,dx$.

The rules for them appear in the side panel only when their switch is on. Opening a link to one of these problems turns
its switch on.

## Embedding in course notes

Add `?embed` to the address to show just the problem (no title, picker or credits), for putting in a
frame, for example a PreTeXt `<interactive iframe="...">`. Under the problem are the switch between typeset and
plain-text answers and a small link that opens the same problem in the full app. Each
address below starts with `https://divisbyzero.github.io/calculus-resources/u-substitution/`.

| Address | Shows |
| --- | --- |
| `index.html?embed` | an indefinite integral (as the full app opens); **New problem** gives more of the same kind |
| `index.html?embed#anti` | a new problem of that kind, and more of it |
| `index.html?embed&types=anti,def` | random problems of these kinds only |
| `index.html?embed#anti-3-4821` | that exact problem; **New problem** gives more of the same kind |
| `index.html?embed&inv#anti` | the same, with that switch on |

The kinds, for `types=` and after `#`: `anti` (an antiderivative); `def` (a definite integral); `choose-u` (choose $u$); and, to start broken into steps, `steps` (indefinite) and `steps-def` (definite). In a frame the switches start off and aren't remembered; turn them on in the address with `inv` (inverse trigonometric functions) and `bases` (other bases), the two switches. A problem code also turns on the switches it names.

## Running it

It is a static site with no build step. KaTeX, math.js and MathLive are included in `vendor/`.

- **On the web:** it is part of the [calculus-resources](https://github.com/divisbyzero/calculus-resources) site, at
  <https://divisbyzero.github.io/calculus-resources/u-substitution/>.
- **Locally:** run `python3 -m http.server --bind 127.0.0.1` in the top folder of the repo and open
  <http://localhost:8000/u-substitution/>. Opening `index.html` directly as a file does not work,
  because browsers block JavaScript modules on `file://` pages.

## Files

| File | Purpose |
| --- | --- |
| `js/templates.js` | The problem families (edit this to add problems) |
| `js/check.js` | Checks each kind of answer and writes the feedback |
| `js/mathenv.js` | Parsing student input (math.js), e.g. `ln` to `log`, `sin^2 x` to `sin(x)^2`, `\|u\|` to `abs(u)` |
| `js/mathinput.js` | Typeset math entry: swaps the boxes for MathLive fields and converts their LaTeX to plain text |
| `js/q.js` | Exact fractions, and helpers that write each expression as both math.js code and LaTeX |
| `js/app.js` | Page logic |
| `js/asks.js` | The ways of asking for an indefinite integral (the same file in `u-substitution/` and `integration-by-parts/`) |
| `js/embed.js` | Embedding: `?embed` and its options (the same file in every app) |
| `tests/templates.test.mjs` | Checks every problem family |

## Adding a problem family

Add an object `{ id, name, generate(r, definite) }` to the end of `TEMPLATES` in `js/templates.js`
(adding at the end keeps existing problem codes the same; add `needs: 'inv'` or `needs: 'bases'` to put it behind a switch). The comment at the top of the file lists what `generate` returns;
the other templates are examples. Then run

```sh
node u-substitution/tests/templates.test.mjs
```

from the top folder of the repo. For 60 seeds of every family, indefinite and definite, it checks that $f = g(u)\,u'$, that $du$, $F$ and $G$ are right,
that the $u$-limits and the exact value are right (also against Simpson's rule), that every wrong answer really is wrong,
that at least three wrong answers are different, and that all the LaTeX renders. It needs only Node.
