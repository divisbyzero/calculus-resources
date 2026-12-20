# Gradients and Contour Maps

A practice page for multivariable calculus: reading gradients, rates of change and critical points from the level
curves of a function. Students answer on the map itself, by drawing a vector or clicking a point. Nothing is graded or
recorded. (For making maps for class and exams, see the instructors' tool in `contour-maps/`.)

There are two kinds of map: **temperature** maps, with contours every 5°F over a faint outline of the United States and
real cities as the points, and **topographic** maps, with contours every 10 feet or meters and a heavier, numbered one
every 50. The **Map** setting chooses one kind or either, and is remembered in the browser.

| Button | The student… |
| --- | --- |
| Gradient vectors | draws $\nabla f$ at a point by dragging. Only the direction counts, within 15°. The gradient never points within 35° of a maximum, so aiming at the maximum, a common mistake, is always wrong (and gets its own message) |
| Comparing rates of change | clicks the one of two points where $\lvert \nabla f \rvert$ is greater (by a factor of at least 2.2) |
| Partial derivatives | says whether $f_x$ or $f_y$ is positive, negative or zero at a point |
| Directional derivatives | says whether $D_{\vec u} f$ is positive, negative or zero, for a unit vector $\vec u$ drawn on the map |
| Directions of zero change | draws a vector $\vec u$ with $D_{\vec u} f = 0$: either way along the level curve, within 15°. The level curve always bends enough there that a vector with its tip back on the curve, a common mistake, is wrong (and gets its own message) |
| Maxima, minima and saddle points | clicks a point that could be a local maximum, a local minimum or a saddle point. Any correct one counts, and so does a click near it |
| Exam-style set | answers nine questions about one map: the gradient at two points, where it's greater, a direction of zero change, a partial derivative, two directional derivatives, a maximum or minimum, and a saddle point |
| Mixed practice | gets a problem from any of the first six topics |

- **After each answer** the map shows why: the gradient with the level curve's tangent line (dashed), the two gradients
  to the same scale, or the directions in which a saddle point goes up (solid) and down (dashed). Every
  maximum, minimum or saddle point of the kind asked for is marked, except any too slight for the contours to show, or right
  at the edge. (A click on one of those still counts.)
- **Feedback** names the mistake: a gradient pointing the wrong way, along the level curve, or toward higher values but
  not perpendicular to the level curve; a maximum clicked for a saddle; a point at the edge of the map.
- Each question has two **Hints** and **Show answer** (asks to be pressed twice).
- **Keyboard:** the arrow keys turn the vector or move the marker (Shift: small steps), and Enter checks.

A problem code (at the bottom of the page and in the address) such as `gradient-temp-4821` or `set-topo-4821` brings
back the same problem, and a link to a topic, such as `#critical`, opens a new problem of that kind.

## How the maps are made

Each map is a formula (a tilt, a few long waves and some stretched bell-shaped bumps), so its gradient and critical points
are known exactly. Random maps are made until one passes every test that its questions need, so that each question
has one clear answer:

- no contours run together, and none of the numbers cover a point, a vector or each other;
- at a point with a question, the contours nearby are nearly straight and evenly spaced, with a number close by;
- a point where students draw a vector is on a contour, so that they can see whether the vector is perpendicular or
  tangent to it (a city may be moved by up to about 30 miles for this);
- a rate of change is either exactly zero (the direction runs along the contour) or at least about 55% of
  $\lvert \nabla f \rvert$ in size, so it's never a close call;
- each question about a maximum, minimum or saddle point has at least one that stands out: closed contours with numbers
  around it, or a pass with clear rises and falls.

## Embedding in course notes

Add `?embed` to the address to show just the problem (no title, picker or credits), for putting in a
frame, for example a PreTeXt `<interactive iframe="...">`. Under the problem is a small link that opens the same problem
in the full app. Each address below starts with `https://divisbyzero.github.io/calculus-resources/gradients/`.

| Address | Shows |
| --- | --- |
| `index.html?embed#gradient` | a new problem of that kind; **New problem** gives more of it |
| `index.html?embed&types=partial,directional` | random problems of these kinds only |
| `index.html?embed#set-temp-4821` | that exact problem; **New problem** gives more of the same kind |
| `index.html?embed&map=topo#critical` | topographic maps only (`temp`: temperature maps only) |
| `index.html?embed&group=gradient` | the Gradient vectors and Comparing rates of change buttons above the problem, so students choose, and the **Map** setting (unless `map` is in the address) |
| `index.html?embed&group=rates` | the Partial derivatives, Directional derivatives and Directions of zero change buttons |
| `index.html?embed&group=mixed` | the Exam-style set and Mixed practice buttons |

The kinds, for `types=` and after `#`: `gradient`, `steeper`, `partial`, `directional`, `zero`, `critical`, `set`, `mixed`.
Critical points is one kind, so use `#critical`. The reference panel isn't shown in a frame.

## Files

- `js/problems.js`: the questions, and choosing the points.
- `js/field.js`: the random functions, their critical points, and the tests for clear points and critical points.
- `js/contours.js`: the level curves and their numbers.
- `js/check.js`: checking answers and naming mistakes.
- `js/draw.js`: the map, marks and answers (SVG).
- `js/us.js`: the outline of the states and the cities.
- `js/app.js`: the page.
- `js/embed.js`: embedding: `?embed` and its options (the same file in every app).
- `js/rng.js`: seeded random numbers.

## Tests

`node gradients/tests/problems.test.mjs` (from the repository) checks every topic on both kinds of map, for 60 seeds
each (give another number to change that). It works out each answer again from the function's values alone, checks that
it's clear, and checks the contours, the numbers, the accepted and refused answers, the feedback and the math.
