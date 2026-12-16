# Multivariable Calculus Resources

Practice pages and tools for multivariable calculus, served with GitHub Pages at
<https://divisbyzero.github.io/mv-calc/>. The top page lists them all.

| Folder | Resource | Address |
| --- | --- | --- |
| [`surfaces/`](surfaces/) | Surfaces in 3-Dimensional Space: name and match surfaces, traces, an overview of every surface, a printable summary | <https://divisbyzero.github.io/mv-calc/surfaces/> |
| [`contour-maps/`](contour-maps/) | Contour Map Generator: make temperature (isotherm), topographic and depth maps for class, homework and exams | <https://divisbyzero.github.io/mv-calc/contour-maps/> |
| [`double-integrals/`](double-integrals/) | Double Integrals over General Regions: set up and reverse iterated integrals | <https://divisbyzero.github.io/mv-calc/double-integrals/> |
| [`derivatives/`](derivatives/) | Derivative Review: basic derivatives and the product, quotient and chain rules, step by step or on your own | <https://divisbyzero.github.io/mv-calc/derivatives/> |
| [`u-substitution/`](u-substitution/) | u-Substitution Review: integration by substitution, step by step or on your own | <https://divisbyzero.github.io/mv-calc/u-substitution/> |
| [`trig/`](trig/) | Trigonometry Review: radians and degrees, SOH–CAH–TOA, the reference triangles, the unit circle, the graphs and the basic identities | <https://divisbyzero.github.io/mv-calc/trig/> |

Each folder is a self-contained static site with its own `README.md`, code and `vendor/` libraries,
so any folder can be copied elsewhere and still work. `contour-maps/` also has npm tooling for its tests and
lint (see its README), which `.github/workflows/contour-maps.yml` runs on every change to it; the site itself
needs no build. `u-substitution/`, `derivatives/` and `trig/` have tests of their problem banks that need only Node: `node u-substitution/tests/templates.test.mjs`, `node derivatives/tests/problems.test.mjs` and `node trig/tests/problems.test.mjs`.

Before the folders existed, the surfaces app was the whole site. Old links to it
(`mv-calc/index.html?embed…` or `mv-calc/#overview/cone`) are forwarded to `surfaces/` by the
top page.

## Adding a resource

1. Put it in a new folder, using only relative paths (`css/style.css`, not `/css/style.css`).
2. Add a card for it to `index.html`, with a 16:10 picture (an image, or an inline SVG like the others), and a row to the table above.

## Running it locally

Run `python3 -m http.server --bind 127.0.0.1` in this folder and open <http://localhost:8000>.
Opening the files directly does not work, because browsers block JavaScript modules on `file://` pages.
