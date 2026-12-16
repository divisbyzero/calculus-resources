# Surfaces in 3-Dimensional Space

A practice page for multivariable calculus students: recognize quadric surfaces, cylinders
and planes from their equations, their graphs and their traces. All questions are multiple choice or
matching, with no typing and no score. Every graph is a 3D picture that students can turn
by dragging and zoom by scrolling or pinching.

The surfaces and terms follow the course notes: ellipsoid, cone, hyperboloid of one sheet,
hyperboloid of two sheets, elliptic paraboloid, hyperbolic paraboloid, plus the elliptic,
hyperbolic and parabolic cylinders (equations in two variables, such as $y = x^2$) and planes.
Traces are an ellipse, a hyperbola, a parabola, a pair of (crossing) lines, a pair of parallel
lines, a line, a point, or nothing.

## Question types

The main button at the top is **Random question**: a mix of every kind of question.
Students who want to work on one kind can open **Or focus on one kind of question**:

| Group | Button | The student… |
| --- | --- | --- |
| Name the surface | From an equation | names the surface given by an equation |
| | From a graph | names the surface shown in a 3D graph |
| | From its traces | names the surface from pictures of its traces in the planes $x = k$, $y = k$, $z = k$ (for $k = 0, \pm1, \pm2, \pm3$, shaded light to dark, with the values of $k$ that give no trace listed) |
| Match equations and graphs | Pick the equation | picks which of four equations has the graph shown |
| | Pick the graph | picks which of four graphs belongs to the equation shown |
| | Match four | matches four equations with four graphs |
| Traces | Name the trace | says what the trace is in a given plane, such as $y = -2$ |
| | Find the plane | picks which of four planes gives a certain kind of trace |

The **Quadric surfaces only** switch leaves out the cylinders and planes, so only the six
quadric surfaces appear (and the trace answers are the six from the notes).
The setting is remembered in the browser.

- Equations are written in many forms. Some use fractions ($\frac{x^2}{4} + \frac{y^2}{9} - z^2 = 1$) and some use whole numbers ($9x^2 + 4y^2 - 36z^2 = 36$).
  The terms come in different orders, sometimes with one term moved to the other side.
  Any of the three variables can be the axis the surface opens along.
- A wrong answer is crossed out, and the student can try again.
  The message explains what the chosen answer would need. For example: “A hyperboloid of two sheets comes in two separate pieces…”
  For a trace, it says what the trace in that plane actually is.
- After a correct answer (or **Show answer**), the explanation gives the standard form and why it is that surface.
  For a trace, it shows the substitution, the simplified equation and why it is that curve.
  The graph is then shown, and for trace questions it is sliced at the plane in the question.
- When the graph would give the answer away, it is hidden at first (“Picture the surface yourself first”) and the student can click **Show graph**.
- **Show a hint** gives a nudge, such as “Solve for $z$, then compare the signs of the two squared terms.”
- The first click on **Show answer** suggests the hint (or the graph) instead. Clicking it again (**Yes, show the answer**) shows the answer.

### The graph

- Each surface is drawn with mesh lines and is trimmed along a rounded rim so it fits in view.
  The two sides of the surface are two shades of blue, and the axes are labeled.
- **Slice** ($x = k$, $y = k$ or $z = k$, with a slider for $k$) shows the plane and the trace on the surface in 3D.
  It also draws the trace in 2D below the graph.
- **See-through** makes the surface partly transparent. **Reset view** returns to the starting angle.

Each problem has a code such as `trace-4821` (question type and seed), which appears in the URL;
a `q` at the end (`trace-4821q`) means quadric surfaces only.
A link like `…/index.html#trace-4821` always opens the same problem, so you can assign or discuss specific problems.

## Overview of surfaces

The **Overview of surfaces** button at the top (link: `#overview`) opens a gallery of all ten surfaces,
each with a picture and its standard form. Clicking one opens its own page (link: `#overview/hyp1`, etc.),
with a row of surface names for moving between them. Each surface page has:

- the standard form with letters, and the equation for the current settings;
- controls: sliders in steps of 0.1 for $a$, $b$, $c$ (for a plane, $A$, $B$, $C$, $D$), the axis it opens along or runs parallel to,
  and where it applies, the direction it opens or which squared term is positive;
- what it looks like, how to recognize its equation, and key facts for the current settings
  (intercepts, vertices, the waist, the saddle point, a normal vector, ...);
- the 3D graph with **Slice**, as in the questions;
- pictures of its traces in all three directions, updated as the controls change.

The gallery also links to a **summary sheet** (link: `#overview/summary`): one table with every surface's
picture, standard form, how to recognize its equation, and small pictures of its traces. Its **Print**
button prints just the sheet, on two letter-size pages. On a phone, each surface becomes a card.

## Embedding in course notes

Add `?embed` to the address to show just the question (no title, picker or footer), for putting in a
frame, for example a PreTeXt `<interactive iframe="...">`. A small link at the bottom opens the full app.
Each address below starts with `https://divisbyzero.github.io/calculus-resources/surfaces/`.

| Address | Shows |
| --- | --- |
| `index.html?embed` | random questions of every kind |
| `index.html?embed&types=trace,trace-which` | random questions of these kinds only |
| `index.html?embed&types=name-graph&quadric` | one kind, quadric surfaces only |
| `index.html?embed#trace-4821` | that exact problem; **New problem** gives more of the same kind |
| `index.html?embed#overview/cone` | the cone's overview page (any surface name from the overview links) |

The kinds of question for `types=`: `name-eq`, `name-graph`, `name-traces` (name the surface from an
equation, a graph, or its traces); `eq-for-graph`, `graph-for-eq`, `match` (pick the equation, pick the
graph, match four); `trace`, `trace-which` (name the trace, find the plane).

When the frame is at least 560 pixels wide, a question and its graph sit side by side. While a frame is
scrolled out of view its 3D graphs are released, so a page can hold many embedded copies without
running into the browser's limit of about 16 live 3D graphs.

## Running it

It is a static site with no build step. Three.js (for the 3D graphs) and KaTeX (for the math) are included in `vendor/`.

- **On the web:** it is part of the [calculus-resources](https://github.com/divisbyzero/calculus-resources) site, at
  <https://divisbyzero.github.io/calculus-resources/surfaces/>.
- **Locally:** run `python3 -m http.server --bind 127.0.0.1` in the top folder of the repo and open
  <http://localhost:8000/surfaces/>.
  Opening `index.html` directly as a file does not work, because browsers block JavaScript modules on `file://` pages.

## Files

| File | Purpose |
| --- | --- |
| `js/surfaces.js` | The surfaces (six quadrics, three cylinders, planes): random sizes, equations in their different written forms, explanations, and the shapes to draw |
| `js/conics.js` | Traces: slicing by a plane, classifying the conic, explaining it, and tracing the curve |
| `js/problems.js` | The question types (edit this to add or change questions) |
| `js/viewer.js` | The 3D graph (Three.js) |
| `js/trace2d.js` | The 2D picture of a trace (SVG) |
| `js/frac.js` | Exact fractions, so equations show $\frac{x^2}{4}$ and not $0.25x^2$ |
| `js/overview.js` | The overview: gallery and one page per surface |
| `js/app.js` | Page logic: questions, and switching between questions and the overview |

## Adding a question type

Add an entry `{ group, title, gen }` to `MODES` in `js/problems.js`.
`gen` receives a seeded random generator (`r.int(lo, hi)`, `r.pick(array)`, `r.sign()`, `r.next()`)
and returns a problem object. The comment at the top of that file lists the fields.
`randomSpec(r)` gives a random surface, `randomEquation(spec, r)` writes an equation for it,
and `traceInfo(equation, 'z', 2)` works out and explains its trace in the plane $z = 2$.
