# Calculus Resources

Interactive practice pages for students learning or brushing up on trigonometry, limits, derivatives, integration and
multivariable calculus, and a tool for instructors, served with GitHub Pages at
<https://divisbyzero.github.io/calculus-resources/>. The top page lists the student pages; the tools for instructors are on
`instructors.html`, linked quietly at the foot of the top page.
Created by David Richeson, Professor of Mathematics and the John J. & Ann Curley Faculty Chair in the Liberal Arts,
Department of Mathematics and Computer Science, Dickinson College.

| Folder | Resource | Address |
| --- | --- | --- |
| [`projections/`](projections/) | Projections and Components: draw vector projections and orthogonal parts, the sign of a component, and what changes when a vector is scaled, on a grid or by eye | <https://divisbyzero.github.io/calculus-resources/projections/> |
| [`surfaces/`](surfaces/) | Surfaces in 3-Dimensional Space: name and match surfaces, traces, an overview of every surface, a printable summary | <https://divisbyzero.github.io/calculus-resources/surfaces/> |
| [`contour-maps/`](contour-maps/) | Contour Map Generator (for instructors): make temperature (isotherm), topographic and depth maps for class, homework and exams | <https://divisbyzero.github.io/calculus-resources/contour-maps/> |
| [`gradients/`](gradients/) | Gradients and Contour Maps: gradient vectors, partial and directional derivatives, maxima, minima and saddle points, answered on temperature, topographic and depth maps | <https://divisbyzero.github.io/calculus-resources/gradients/> |
| [`double-integrals/`](double-integrals/) | Double Integrals over General Regions: set up and reverse iterated integrals | <https://divisbyzero.github.io/calculus-resources/double-integrals/> |
| [`optimization/`](optimization/) | Optimization in Two Variables: critical points and the second derivatives test, and absolute extrema on closed and bounded regions, step by step or on your own | <https://divisbyzero.github.io/calculus-resources/optimization/> |
| [`derivatives/`](derivatives/) | Derivative Rules: basic derivatives and the product, quotient and chain rules, step by step or on your own | <https://divisbyzero.github.io/calculus-resources/derivatives/> |
| [`basic-integration/`](basic-integration/) | Basic Integration: antiderivatives, definite integrals, the Fundamental Theorem of Calculus, areas and net change, step by step or on your own | <https://divisbyzero.github.io/calculus-resources/basic-integration/> |
| [`u-substitution/`](u-substitution/) | u-Substitution: integration by substitution, step by step or on your own | <https://divisbyzero.github.io/calculus-resources/u-substitution/> |
| [`integration-by-parts/`](integration-by-parts/) | Integration by Parts: choosing u and dv, parts twice, and integrals that come back, step by step or on your own | <https://divisbyzero.github.io/calculus-resources/integration-by-parts/> |
| [`trig/`](trig/) | Trigonometric Essentials: radians and degrees, SOH–CAH–TOA, the reference triangles, the unit circle, the graphs and the basic identities | <https://divisbyzero.github.io/calculus-resources/trig/> |
| [`limits/`](limits/) | Limits and Continuity: limits from graphs and formulas, trigonometric limits, l'Hôpital's rule, infinite limits, limits at infinity, asymptotes and continuity | <https://divisbyzero.github.io/calculus-resources/limits/> |

Each folder is a self-contained static site with its own `README.md`, code and `vendor/` libraries,
so any folder can be copied elsewhere and still work. `contour-maps/` also has npm tooling for its tests and
lint (see its README), which `.github/workflows/contour-maps.yml` runs on every change to it; the site itself
needs no build. `basic-integration/`, `u-substitution/`, `integration-by-parts/`, `derivatives/`, `trig/`, `limits/`, `optimization/`, `gradients/` and `projections/` have tests of their problem banks that need only Node: `node basic-integration/tests/problems.test.mjs`, `node u-substitution/tests/templates.test.mjs`, `node integration-by-parts/tests/templates.test.mjs`, `node derivatives/tests/problems.test.mjs`, `node trig/tests/problems.test.mjs`, `node limits/tests/problems.test.mjs`, `node optimization/tests/problems.test.mjs`, `node gradients/tests/problems.test.mjs` and `node projections/tests/problems.test.mjs`.

Every practice app (all but `contour-maps/`) can be put in a frame in course notes, such as a PreTeXt
`<interactive iframe="...">`: add `?embed` to its address to show just the problem, and `types=` to choose the kinds
of problem. Each app's README has an **Embedding in course notes** section with its options.
In a frame, an app tells the page around it how tall it is, now and whenever that changes, with
`postMessage({type: 'embed-height', height})`, so a page that listens can fit the frame to the problem. The
on-screen math keyboard opens inside the frame.

Before the folders existed, the surfaces app was the whole site. Old links to it
(`index.html?embed…` or `#overview/cone`) are forwarded to `surfaces/` by the top page. (The repository was called
`mv-calc` until December 2026, so links to `divisbyzero.github.io/mv-calc/…` no longer work.)

## Adding a resource

1. Put it in a new folder, using only relative paths (`css/style.css`, not `/css/style.css`).
2. Add a card for it to a section of `index.html` (student pages), with a 16:10 picture (an image, or an inline SVG like the
   others), or, for a tool for instructors, a card in `instructors.html`; and a row to the table above.
3. Give it the same page header (`.site-header`, with its own `--hero-a`/`--hero-b` colors, a mark and a tagline) and
   credit footer (`.site-credit`) as the others: the styles are at the end of each app's `css/style.css`.

## Names and notation

Students should meet the same math written in different ways, so the problems vary it: functions are $f$, $g$, $h$ or $y$
(or $z$), and derivatives $f'(x)$, $y'$, $\frac{df}{dx}$ or $\frac{dy}{dx}$ (or $f_x$ and $\frac{\partial f}{\partial x}$). The choice comes from the
problem's seed, separately from the math, so a problem code always reads the same. See `js/names.js` in `basic-integration/`,
`limits/`, `optimization/` and `trig/`, `js/asks.js` in the three integration apps, and `notation` in `derivatives/js/app.js`.

## Running it locally

Run `python3 -m http.server --bind 127.0.0.1` in this folder and open <http://localhost:8000>.
Opening the files directly does not work, because browsers block JavaScript modules on `file://` pages.
