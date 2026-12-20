# Limits and Continuity

A practice page for the limits and continuity of a first calculus course: limits from graphs and from formulas,
l'Hôpital's rule, infinite limits and limits at infinity, vertical and horizontal asymptotes, and continuity. It is
written for students who have taken Calculus I (multivariable calculus students, for instance) and want to practice
these skills again, so it stays with computation: there is no $\varepsilon$–$\delta$. Nothing is graded or recorded.

The **Choose a topic** panel at the top has eight topics in three groups (Finding limits; Infinity and asymptotes;
Continuity) and one switch.

| Button | The student… |
| --- | --- |
| From a graph | reads the limits from the left and from the right, the two-sided limit and the value $f(c)$ from a graph with holes, filled dots, jumps and vertical asymptotes; or names the kind of discontinuity (removable, jump, infinite) at a point; or says whether $f$ is continuous at a point, and if not, which of the three conditions fails |
| Algebraic limits | finds a limit by plugging in, factoring (including sums and differences of cubes), multiplying by a conjugate, combining fractions, or expanding. With **Break it into steps**, plugs in first, sees $\frac{0}{0}$, simplifies (typing what's left inside the limit), and plugs in again. About one problem in six instead shows a student's worked solution with one mistake in the notation (a line that has lost its limit sign, or "$= \frac{0}{0}$" written into the chain) and asks which line it is. All the worked solutions keep the limit sign on every line until $x$ is plugged in |
| Trigonometric limits | uses $\lim_{x \to 0} \frac{\sin x}{x} = 1$: $\frac{\sin ax}{bx}$, $\frac{\sin ax}{\sin bx}$, $\frac{\tan ax}{bx}$, $\frac{1 - \cos x}{x^2}$, $x\cot x$, and others, with traps such as $\frac{\sin x}{x}$ as $x \to \pi$ |
| L'Hôpital's rule | finds limits of the forms $\frac{0}{0}$ and $\frac{\infty}{\infty}$, sometimes using the rule two or three times, plus some limits where the rule doesn't apply. With **Break it into steps**, names the form, differentiates the numerator and the denominator, writes the new limit (keeping the limit sign), repeats as needed, and finds the limit |
| Infinite limits | finds one-sided and two-sided limits that are $\infty$ or $-\infty$ (rational functions, $\ln$, $\tan$, $\sec$, $e^{1/x}$), working out the sign |
| Limits at infinity | finds limits as $x \to \pm\infty$: rational functions, square roots (with $\sqrt{x^2} = \lvert x \rvert$ as $x \to -\infty$), $\sqrt{x^2 + ax + b} - x$, exponentials, $\arctan x$, and $\frac{\sin x}{x}$ by squeezing |
| Asymptotes | finds all the vertical and horizontal asymptotes of a function, typed as lists (a rational function with a hole, two horizontal asymptotes from a square root, exponentials, $\ln$) |
| Continuity | finds one-sided limits and values of a piecewise function, finds the $k$ that makes it continuous, finds the limits of something like $\frac{\lvert x + 1 \rvert}{x + 1}$, removes a removable discontinuity, lists where a rational function is discontinuous, uses the intermediate value theorem, or reads continuity from a graph |

- **Other indeterminate forms.** With the switch on, about half of the l'Hôpital problems are of the forms $0 \cdot \infty$, $\infty - \infty$, $1^\infty$, $0^0$ and $\infty^0$, which are turned into
  $\frac{0}{0}$ or $\frac{\infty}{\infty}$ first (and, for the powers, with logarithms). It is off by default. The
  switch is remembered in the browser.
- **Answers** are numbers, typed as typeset math or as plain text (`3/4`, `sqrt(2)/2`, `pi/2`, `e^2`), or `infinity`,
  `-infinity`, `DNE` or `undefined`; asymptotes and points of discontinuity are lists separated by commas, or `none`.
  Each limit box also has buttons **DNE: ∞**, **DNE: −∞** and **DNE: other** (so that students see that all three
  are ways a limit does not exist), and each box for a value such as $f(2)$ has a button **undefined**.
  Numbers are compared by value, so nothing needs simplifying. A decimal close to the answer is turned away as an
  approximation. `DNE` for a limit that is $\infty$ is answered "say more", since the limit is $\infty$, and typing
  $\frac{0}{0}$ as an answer gets a reminder that it is an indeterminate form, not a value.
- **Feedback** names the mistake: $f(c)$ (or the filled dot) for the limit, the limit from the other side, the
  open circle for $f(c)$, $\frac{0}{0} = 0$ or $1$, "undefined" or DNE for a limit that only looks like $\frac{0}{0}$,
  a ratio upside down, the wrong sign for an infinite limit, $\sqrt{x^2} = x$ as $x \to -\infty$, l'Hôpital's rule
  used where it doesn't apply, the derivatives swapped or not taken, an extra or missing
  asymptote, and more. A wrong choice in a multiple-choice question gets a reason, and the student tries again.
- Each problem has **Hint** (one or two, the second more specific), **Show answer** (asks to be pressed twice), a
  worked solution once it's done, and **New problem**. Enter checks an answer; it never moves on by itself, so a
  student sees that they were right before pressing **New problem**.
- **The side panel** has a short reference for the topic (what one-sided limits mean, the factoring formulas, the key
  trigonometric limit, the rule and its forms, how to find the sign of an infinite limit, the rules at infinity, how
  to find asymptotes, the definition of continuity, the kinds of discontinuity and the intermediate value theorem),
  hidden behind **Show the reference** so that the student tries from memory first. It closes again with each new
  problem, and the last hint of each problem (or step) points to it. For a problem done step by step, it also lists
  the steps and where the student is.

A problem code (at the bottom of the page and in the address) such as `lhopital-4821` or `lhopital-o-4821` (`o`: other
indeterminate forms) brings back the same problem, and a link to a topic, such as `#asymptotes`, opens a new problem
of that kind.

## Embedding in course notes

Add `?embed` to the address to show just the problem (no title, picker or credits), for putting in a
frame, for example a PreTeXt `<interactive iframe="...">`. Under the problem are the switch between typeset and
plain-text answers and a small link that opens the same problem in the full app. Each
address below starts with `https://divisbyzero.github.io/calculus-resources/limits/`.

| Address | Shows |
| --- | --- |
| `index.html?embed` | a limit from a graph (as the full app opens); **New problem** gives more of the same kind |
| `index.html?embed#lhopital` | a new problem of that kind, and more of it |
| `index.html?embed&types=algebra,trig,lhopital` | random problems of these kinds only |
| `index.html?embed#lhopital-4821` | that exact problem; **New problem** gives more of the same kind |
| `index.html?embed&other#lhopital` | the same, with that switch on |
| `index.html?embed&group=finding` | the four Finding limits buttons above the problem, so students choose the kind; and the **Other indeterminate forms** switch |
| `index.html?embed&group=infinity` | the three Infinity and asymptotes buttons (infinite limits, limits at infinity, asymptotes) |

The kinds, for `types=` and after `#`: `graph`, `algebra`, `trig`, `lhopital`, `infinite`, `atinf`, `asymptotes`, `continuity`. In a frame the switches start off and aren't remembered; turn them on in the address with `other` (the other indeterminate forms, in l’Hôpital problems). A problem code also turns on the switches it names. With `group=` (`finding` or `infinity`; Continuity is one kind, so use `#continuity`), New problem stays on the kind the student chose, and the switch is shown if the group includes l’Hôpital problems, unless `other` is in the address (then it is on, and hidden). The reference panel isn’t shown in a frame.

## Files

- `js/problems.js`: picks the topic and the problem generator.
- `js/gen-graph.js`, `js/gen-algebra.js`, `js/gen-trig.js`, `js/gen-lhopital.js`, `js/gen-infinity.js`,
  `js/gen-continuity.js`: the problem generators.
- `js/graphs.js`: random graphs with holes, jumps and vertical asymptotes for the graph problems.
- `js/poly.js`, `js/common.js`: polynomials, and pieces shared by the generators.
- `js/check.js`: reading answers (numbers, $\pm\infty$, DNE, lists) and naming mistakes.
- `js/figures.js`: the graphs (SVG, with KaTeX labels over them).
- `js/reference.js`: the side panel's reference.
- `js/app.js`: the page.
- `js/names.js`: names the function $f$, $g$ or $h$ (or $y$, for asymptotes), from the seed (the same file as in `basic-integration/`).
- `js/embed.js`: embedding: `?embed` and its options (the same file in every app).
- `js/mathenv.js`, `js/mathinput.js`: reading typed math, and the typeset math boxes (shared with the other pages,
  with a keyboard for limits).

## Tests

`node limits/tests/problems.test.mjs` (from the repository) checks every topic, for 150 seeds and both settings of the
switch: each right answer is accepted, the limits agree with the function evaluated near the point (or far out), the
limits read from a graph agree with the curve, the asymptotes and the intermediate value intervals are right, decimals
are turned away, the known mistakes get their own messages, and all the math renders.
