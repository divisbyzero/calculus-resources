# Trigonometric Essentials

A practice page for students learning, or brushing up on, the trigonometry that calculus uses. It follows the course's
"Trigonometric Essentials" sheet, except for the trigonometric limits and the identities beyond the basic ones.
Nothing is graded or recorded.

The **Choose a topic** panel at the top has seven topics in three groups (Angles and right triangles;
Reference triangles; Beyond right triangles), a fourth row for Mixed practice, which draws from all seven, and one switch.

| Button | The student… |
| --- | --- |
| Radians and degrees | converts an angle from degrees to radians or back: the special angles, and others such as $20^\circ$ or $\frac{5\pi}{12}$ |
| Trigonometric functions | finds any of the six functions, $\sin\theta$, $\cos\theta$, $\tan\theta$, $\csc\theta$, $\sec\theta$ or $\cot\theta$ (equally often), from the three sides of a right triangle drawn in a random position |
| Reference triangles: trigonometric values | finds the exact value of one of the six functions at $30^\circ$, $45^\circ$ or $60^\circ$ (in degrees or radians), as in Example 1 of the sheet |
| Reference triangles: sides | asks for the other two sides of the triangle, with hints that follow the sheet's procedure; or, with **Break it into steps**, works through it as in Examples 2 and 3: identifies the reference triangle, finds the constant of proportionality $k$, then multiplies to find the other two sides |
| The unit circle | gives the point at an angle, a value of $\sin$, $\cos$ or $\tan$ (including "undefined"), or the quadrant for a pair of signs |
| Graphs | picks out the graph of $\sin$, $\cos$ or $\tan$, names a graphed function, answers a question about the graphs (period, zeros, asymptotes, range, maximum), or finds a value such as $\sin\frac{3\pi}{2}$ from the graph (hidden until **Show the graph** is pressed, and then shown with no marks, so finding the point is up to the student) |
| Basic identities | recalls the basic identities ($\tan = \frac{\sin}{\cos}$, the reciprocals, $\sin^2\theta + \cos^2\theta = 1$, and $\sin$, $\cos$, $\tan$ of $-\theta$), and uses them |
| Mixed practice | a problem from any of the above |

- **All unit-circle angles.** Unit circle problems use the first-quadrant angles and the angles on the axes
  ($0$, $\frac{\pi}{6}$, $\frac{\pi}{4}$, $\frac{\pi}{3}$, $\frac{\pi}{2}$, $\pi$, $\frac{3\pi}{2}$, $2\pi$) unless the switch is on;
  then they use every angle on the unit circle, and the hints explain reference angles and signs. The switch is
  remembered in the browser.
- **Answers** are exact numbers, typed as typeset math or as plain text (`sqrt(3)/2`, `5pi/6`, `2sqrt(3)`), or the
  word `undefined`. They are compared by value, so nothing needs simplifying or rationalizing. A decimal close to the
  answer is turned away as an approximation, a degree answer with $\pi$ in it is caught as radians, and a radian
  answer with a degree sign is caught too.
- **Feedback** names the mistake: a ratio upside down, the wrong side ("That's adjacent over hypotenuse, which is
  $\cos\theta$"), the value at the other acute angle, $(\sin\theta, \cos\theta)$ for the point, the wrong conversion
  factor, a missing $\pi$, $1 - \sin\theta$ for $\cos^2\theta$, a missing square root, a sign, or, for the sides,
  dividing by the wrong reference side, dividing instead of multiplying, or forgetting to multiply by $k$.
  A wrong choice in a multiple-choice question gets a reason, and the student tries again.
- Each problem has **Hint** (one or two, the second more specific), **Show answer** (asks to be pressed twice), a
  worked solution once it's done, and **New problem**. Enter checks an answer; it never moves on by itself,
  so a student sees that they were right before pressing **New problem**.
- **The side panel** has the part of the course's sheet for the topic (the formulas, the table of radians and degrees,
  the reference triangles, a table of the unit circle with the signs by quadrant, the graphs, or the identities),
  hidden behind **Show the reference** so that the student tries from memory first. It closes again with each new
  problem, and the last hint of each problem (or step) points to it, with a button that opens it. For the side lengths done step by
  step, it also lists the three steps and where the student is.

A problem code (at the bottom of the page and in the address) such as `sides-4821` or `circle-a-4821` (`a`: all
angles) brings back the same problem, and a link to a topic, such as `#circle`, opens a new problem of that kind.

## Embedding in course notes

Add `?embed` to the address to show just the problem (no title, picker or credits), for putting in a
frame, for example a PreTeXt `<interactive iframe="...">`. Under the problem are the switch between typeset and
plain-text answers and a small link that opens the same problem in the full app. Each
address below starts with `https://divisbyzero.github.io/calculus-resources/trig/`.

| Address | Shows |
| --- | --- |
| `index.html?embed` | an angle problem (as the full app opens); **New problem** gives more of the same kind |
| `index.html?embed#circle` | a new problem of that kind, and more of it |
| `index.html?embed&types=values,circle` | random problems of these kinds only |
| `index.html?embed#circle-4821` | that exact problem; **New problem** gives more of the same kind |
| `index.html?embed&all#circle` | the same, with that switch on |
| `index.html?embed&group=triangles` | the Angles and right triangles buttons (radians and degrees, trigonometric functions) above the problem, so students choose the kind |
| `index.html?embed&group=reference` | the Reference triangles buttons (trigonometric values, sides) |
| `index.html?embed&group=beyond` | the Beyond right triangles buttons (the unit circle, graphs, basic identities), and the **All unit-circle angles** switch |
| `index.html?embed#mixed` | a problem from any topic, for a review at the end |

The kinds, for `types=` and after `#`: `angles`, `soh`, `values`, `sides`, `circle`, `graphs`, `identities`, `mixed`. In a frame the switches start off and aren't remembered; turn them on in the address with `all` (all unit-circle angles, not just the first quadrant and the axes). A problem code also turns on the switches it names. With `group=`, New problem stays on the kind the student chose, and the switch is shown if the group includes unit circle problems, unless `all` is in the address (then it is on, and hidden). The reference panel isn’t shown in a frame.

## Files

- `js/problems.js`: the problem generators, one per topic.
- `js/angles.js`, `js/exact.js`: the special angles, and exact values such as $\frac{\sqrt{3}}{2}$.
- `js/check.js`: reading answers and naming mistakes.
- `js/figures.js`: the right triangles, the unit circle and the graphs (SVG, with KaTeX labels over them).
- `js/reference.js`: the side panel's reference.
- `js/app.js`: the page.
- `js/names.js`: writes the graphs' functions as $y = \sin x$ or $f(x) = \sin x$ (or $g$, $h$), from the seed (the same file as in `basic-integration/`).
- `js/embed.js`: embedding: `?embed` and its options (the same file in every app).
- `js/mathenv.js`, `js/mathinput.js`: reading typed math, and the typeset math boxes (shared with the derivative
  and $u$-substitution pages, with a keyboard for trigonometry).

## Tests

`node trig/tests/problems.test.mjs` (from the repository) checks every topic, for 150 seeds and both settings of the
switch: each right answer is accepted, decimals are turned away, the known mistakes get their own messages, every
multiple-choice question has one right answer and a reason for each wrong one, the values at the special angles agree
with `Math.sin` and `Math.cos`, and all the math renders.
