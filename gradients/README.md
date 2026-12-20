# Gradients and Contour Maps

A practice page for multivariable calculus: reading gradients, rates of change and critical points from the level
curves of a function. Students answer on the map itself, by drawing a vector or clicking a point. Nothing is graded or
recorded. (For making maps for class and exams, see the instructors' tool in `contour-maps/`.)

There are three types of map, and **New map** gives a different type from the one before it:

- **temperature** maps, with contours every 5°F over a map of the United States and real cities as the points;
- **topographic** maps, with contours every 10 feet or meters and a heavier, numbered one every 50;
- **topographic maps with lakes**, half of the topographic ones. The function is the height of the *ground*, so the blue contours
  in a lake give the height of its bottom, and at least one of the points is under water;
- **depth** maps of a lake or of the ocean along a coast, with contours every 10 feet or meters and a number on every second one.
  The land is shaded gently by its height, in greens or in browns, but has no contours, so there is only one function on
  the map, and the shoreline is the level curve where the depth is 0.

The colors are chosen at random (the same for the same problem code), mostly from the map generator's styles: the rainbow or softer
colors for temperatures; brown contours on plain paper, brown contours on green (like a USGS map's woodland), or an elevation tint for land; plain or shaded by depth for lakes; and
green or brown land around the water of a depth map.

The ground on topographic and depth maps is a little rough, as on a real map, so the contours and shorelines wiggle. The
roughness fades out where the ground is nearly flat, around tops, pits and passes, so it takes away no critical points, and the named points are always
where the contours nearby are still nearly straight.

Each problem is one map with 11 questions, in random order:

| Question | The student… |
| --- | --- |
| The gradient, at two points | draws $\nabla f$ by dragging. Only the direction counts, within 15°. The gradient never points within 35° of a maximum (28° in a lake), so aiming at the maximum, a common mistake, is always wrong (and gets its own message) |
| Comparing rates of change | chooses, with a button under the question, the one of those two points where $\lvert \nabla f \rvert$ is greater, or smaller (by a factor of at least 2.2) |
| A direction of zero change | draws a vector $\vec w$ with $D_{\vec w} f = 0$: either way along the level curve, within 15°. The level curve always bends enough there that a vector with its tip back on the curve, a common mistake, is wrong (and gets its own message) |
| Both partial derivatives | says whether $\frac{\partial f}{\partial x}$ is positive, negative or zero at one of the points, and $\frac{\partial f}{\partial y}$ at one of them |
| Two directional derivatives | does the same for $D_{\vec u} f$ and $D_{\vec v} f,$ with the unit vectors drawn at the third point. One is zero, and the other is positive or negative |
| A local maximum, a local minimum and a saddle point | clicks one on the map. Any correct one counts, and so does a click near it |

- **After each answer** the map shows why: the gradient with the level curve's tangent line (dashed), the two gradients
  to the same scale, or the directions in which a saddle point goes up (solid) and down (dashed). Every
  maximum, minimum or saddle point of the kind asked for is marked, except any too slight for the contours to show, or right
  at the edge. (A click on one of those still counts.)
- **Feedback** names the mistake: a gradient pointing the wrong way, along the level curve, or toward higher values but
  not perpendicular to the level curve; a maximum clicked for a saddle; a point at the edge of the map.
- Each question has two **Hints** and **Show answer** (asks to be pressed twice).
- **Keyboard:** the arrow keys turn the vector or move the marker (Shift: small steps), and Enter checks.

A problem code (at the bottom of the page and in the address) such as `temp-4821`, `topo-4821`, `topolake-4821`, `lake-4821` or `coast-4821`
brings back the same map and questions, and `#temp`, `#topo`, `#topolake`, `#lake` or `#coast` opens a new map of that kind.

## Using a problem on paper

At the very bottom of the page, after the problem code, are two small links (not shown in a frame):

- **map (SVG)** saves the map as `topo-4821-map.svg`, with the three points and the vectors;
- **questions (LaTeX)** saves `topo-4821.tex`, with the same 11 questions, worded for paper. Convert the map to
  `topo-4821-map.pdf` in the same folder, and it appears above the questions. For short answers, change `\answersfalse` to `\answerstrue`.

## How the maps are made

Each map is a formula (a tilt, a few long waves and some stretched bell-shaped bumps, and on topographic maps some short
waves for the roughness), so its gradient and critical points are known exactly. Random maps are made until one passes every test that its questions need, so that each question
has one clear answer:

- a depth map has one body of water, with land all around a lake or along one side of a coast, and at most two islands;
- on a topographic map with lakes, each hollow is filled to the lowest gap in its rim, there is at least one large lake, and
  no point is at a shore;
- no contours run together, and none of the numbers cover a point, a vector or each other;
- at a point with a question, the contours nearby are nearly straight and evenly spaced, with a number close by;
- a point where students draw a vector is on a contour, so that they can see whether the vector is perpendicular or
  tangent to it (a city may be moved by up to about 30 miles for this);
- a rate of change is either exactly zero (the direction runs along the contour) or at least about 55% of
  $\lvert \nabla f \rvert$ in size, so it's never a close call;
- there is at least one maximum, one minimum and one saddle point that stands out: closed contours with numbers
  around it, or a pass with clear rises and falls.

## Embedding in course notes

Add `?embed` to the address to show just the problem (no title, picker or credits), for putting in a
frame, for example a PreTeXt `<interactive iframe="...">`. Under the problem is a small link that opens the same problem
in the full app. Each address below starts with `https://divisbyzero.github.io/calculus-resources/gradients/`.

| Address | Shows |
| --- | --- |
| `index.html?embed` | a map of any type; **New map** gives another |
| `index.html?embed&map=topo` | topographic maps only, with and without lakes (`topolake`: with lakes, `temp`: temperature, `depth`: lakes and coasts, `lake`, `coast`) |
| `index.html?embed&map=temp,topo` | only these types |
| `index.html?embed#temp-4821` | that exact map and its questions first; **New map** gives another of any type (or of the types in `map`) |

The `map` setting works in the full app's address too. The reference panel isn't shown in a frame.

## Files

- `js/problems.js`: the questions, and choosing the points.
- `js/field.js`: the random functions, their critical points, and the tests for clear points and critical points.
- `js/contours.js`: the level curves and their numbers.
- `js/water.js`, `js/lakes.js`, `js/rivers.js`: lakes (the last two are the map generator's files; there are no rivers,
  but the generator's rule in `rivers.js` for which shallow hollows to keep is used).
- `js/check.js`: checking answers and naming mistakes.
- `js/draw.js`: the map, marks and answers (SVG).
- `js/download.js`: the map as an SVG file and the questions as a LaTeX file.
- `js/us.js`: the outline of the states and the cities.
- `js/app.js`: the page.
- `js/embed.js`: embedding: `?embed` and its options (the same file in every app).
- `js/rng.js`: seeded random numbers.

## Tests

`node gradients/tests/problems.test.mjs` (from the repository) checks every kind of map, for 200 seeds
each (give another number to change that). It works out each answer again from the function's values alone, checks that
it's clear, and checks the contours, the numbers, the accepted and refused answers, the feedback and the math.
