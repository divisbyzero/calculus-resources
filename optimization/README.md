# Optimization in Two Variables

A practice page for multivariable calculus students: finding and classifying critical points with the second
derivative test, and finding absolute extrema on closed and bounded regions. Nothing is graded or recorded.

The **Choose a topic** panel at the top has three kinds of problem in two groups. The two that find extrema ask
for the whole answer, and offer **Break it into steps**, above **Check**, which switches the same problem to steps.

| Button | The student… |
| --- | --- |
| Local extrema: Find and classify the critical points | lists the local maxima, the local minima and the saddle points. Broken into steps: finds $f_x$ and $f_y$, the critical points, the second partial derivatives and $D(x, y) = f_{xx}f_{yy} - (f_{xy})^2$, and then at each critical point $D$, $f_{xx}$ and what the test says (local minimum, local maximum, saddle point, or inconclusive) |
| Local extrema: The second derivatives test | is given $f_{xx}$, $f_{yy}$ and $f_{xy}$ at a critical point and says what the test concludes, including $D = 0$ |
| Absolute extrema: Find the absolute extrema on a region | lists every candidate, then gives the absolute maximum and minimum values and where they happen; a missing candidate is named by where it comes from (inside $R$, which piece of the boundary, or a corner). Broken into steps: works through the extreme value theorem's candidates: the critical points inside $R$; for each piece of the boundary, $f$ as a function $g$ of one variable, then $g'$, then every solution of $g' = 0$, and finally the candidates on that piece (the points for the solutions strictly inside it); the corners; $f$ at every candidate; then the absolute maximum and minimum and where they happen |

- **The functions.** For critical points: quadratics (one critical point), and cubics and quartics such as
  $x^3 - 3xy + y^3$, $x^3 - 12x + y^3 - 3y$, $xy(6 - x - y)$ or $x^4 + y^4 - 4xy$, with two to four critical points,
  usually of more than one kind. Problems opened by a `local-steps` link sometimes have a critical point where $D = 0$
  (the whole answer has no box for one); the second derivatives test problems include $D = 0$ too. For
  absolute extrema: on a rectangle, a right triangle with legs on the axes, or a region between a parabola and a
  line, either a quadratic (one critical point) or, about 45% of the time, a cubic with two critical points: usually
  a cubic in one variable plus a quadratic in the other, such as $y^3 - x^2 + 4x - 3y + 2$, and now and then
  $x^3 + y^3 - 3kxy$. Every critical point and every value is a fraction, so the answers are exact. At least one
  critical point is in $R$. A quadratic's is usually strictly inside, and sometimes on the boundary or at a corner. A
  cubic always has one strictly inside, and its other one is usually outside $R$, which isn't a candidate, and
  sometimes inside or on the boundary. A critical point on the boundary may be listed in the "critical points inside
  $R$" step or left out, since it turns up again as a candidate on its piece of the boundary or as a corner; in the
  full list of candidates it is needed, like every candidate. In the same way, a piece of the boundary's step accepts its ends (corners) or
  leaves them out, and the corners step needs them all.
- **The region** is drawn, with each piece of its boundary in its own color and numbered as in the steps. Once the
  problem is done, the picture marks every candidate, and the maximum and minimum.
- **Answers** are expressions in $x$ and $y$, numbers, lists of points such as `(1, 2), (-1/2, 3)` (in any order), or
  `none`, typed as typeset math or as plain text. A decimal close to a fraction is turned away as an approximation;
  an exact decimal such as `0.25` is accepted.
- **Feedback** names the mistake: $f_y$ given for $f_x$, differentiating without holding the other variable fixed, a
  point that isn't critical (with the values of $f_x$ and $f_y$ there), a critical point outside $R$, a point that
  isn't on the piece of boundary, an end of a piece (a corner, which has its own step), a missing point, adding
  $(f_{xy})^2$ instead of subtracting it, or a point given as a maximum that is a saddle point (with $D$ there).
- Each problem has **Hint**, **Show answer** (asks to be pressed twice), a worked solution once it's done, and
  **New problem**. Enter checks an answer; it never moves on by itself.
- **The side panel** lists the steps of the method and where the student is, and has the reference (the
  definition of a critical point and the second derivatives test, or the extreme value theorem and the candidates to
  check), hidden behind **Show the reference** so that the student tries from memory first.

A problem code (at the bottom of the page and in the address) such as `abs-4821` brings back the same problem,
and a link to a topic, such as `#abs`, opens a new problem of that kind. The topics are `local`, `classify` and
`abs`, and `local-steps` and `abs-steps` for problems that start broken into steps (they aren't in the picker, but
their links work).

## Embedding in course notes

Add `?embed` to the address to show just the problem (no title, picker or credits), for putting in a
frame, for example a PreTeXt `<interactive iframe="...">`. Under the problem are the switch between typeset and
plain-text answers and a small link that opens the same problem in the full app. Each
address below starts with `https://divisbyzero.github.io/calculus-resources/optimization/`.

| Address | Shows |
| --- | --- |
| `index.html?embed` | finding and classifying critical points (as the full app opens); **New problem** gives more of the same kind |
| `index.html?embed#classify` | a new problem of that kind, and more of it |
| `index.html?embed&types=local,abs` | random problems of these kinds only |
| `index.html?embed#classify-4821` | that exact problem; **New problem** gives more of the same kind |

The kinds, for `types=` and after `#`: `local`, `classify` (critical points and the second derivatives test); `abs` (absolute extrema on a region); and, to start broken into steps, `local-steps` and `abs-steps`.

## Files

- `js/problems.js`: the problem generators. The absolute-extrema problems are made by a search: a random region and
  quadratic or cubic (the cubics' critical points known exactly), kept only if every candidate and value is a fraction of reasonable size and the answer isn't all corners.
- `js/poly.js`, `js/q.js`: exact polynomials in $x$ and $y$ (and in one variable, for the boundary), with fractions,
  and their rational roots.
- `js/check.js`: reading answers (numbers, expressions, lists of points) and naming mistakes.
- `js/figures.js`: the region, with its numbered boundary and the candidates (SVG, with KaTeX labels over it).
- `js/reference.js`: the side panel's reference.
- `js/app.js`: the page.
- `js/names.js`: names the function $f$, $g$, $h$ or $z$, with partial derivatives written $f_x$ or $\frac{\partial f}{\partial x}$, from the seed (the same file as in `basic-integration/`).
- `js/embed.js`: embedding: `?embed` and its options (the same file in every app).
- `js/mathenv.js`, `js/mathinput.js`: reading typed math, and the typeset math boxes (shared with the other practice
  pages, with a keyboard for $x$, $y$, points and `none`).

## Tests

`node optimization/tests/problems.test.mjs` (from the repository) checks every topic, for 200 seeds (set `SEEDS` for
more): each right answer is accepted, and the points in another order too; empty boxes are reported as empty; a
missing point, $f_y$ for $f_x$, and a rounded decimal are caught; every multiple-choice question has one right answer
and a reason for each wrong one; and all the math renders. It also checks the math a second way, numerically: the
critical points make both partial derivatives $0$, Newton’s method from many starting points finds no others (and, for absolute extrema, finds exactly the ones listed as inside $R$), each is
classified as the numerical second derivatives say, and no point of $R$ on a fine grid beats the absolute maximum or
minimum.
