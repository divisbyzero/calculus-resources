# Double Integrals over General Regions

A practice page for multivariable calculus students: set up an iterated
integral $\iint_R f(x,y)\,dA$ over a nonrectangular region $R$. (The function is called $f$, $g$ or $h$, from the problem's code.)

Both activities share one page. The **Choose a problem type** panel at the top has a row of
buttons for each activity, and a label above the problem shows which kind it is.

**Activity 1: Set up the integral.** Students see a region, given by its boundary curves or by its vertices, and enter the limits of integration.
Three buttons generate a new problem:

| Button | The region… | The student… |
| --- | --- | --- |
| Practice $dy\,dx$ | can be done $dy\,dx$ | sets it up $dy\,dx$ |
| Practice $dx\,dy$ | can be done $dx\,dy$ | sets it up $dx\,dy$ |
| Choose the order | can be any type of region | picks the order, then sets it up |

In **Choose the order**, the pick is checked at once. An order that would need $R$ split (or a curve solved with no
nice formula) is turned away with the reason, and crossed out; if both orders work, the student is told so;
otherwise they just go on to the limits. (Old links to the former "Set up in both orders" and "Find the order that
works" modes open this one.)

The practice modes never ask for an order whose strips start and end on the same curve.
An example is $dx\,dy$ for $y = x^2$ and $y = 4$, with $x$ from $-\sqrt{y}$ to $\sqrt{y}$.
In "Choose the order", such an answer is accepted.
A note explains that it works only because the curve can be solved for $x$ on each side.
(Circles are not treated this way: $x^2 + y^2 = r^2$ is symmetric in $x$ and $y$.)

- Answers are checked numerically, so any equivalent form is accepted (`sqrt(y)`, `y^(1/2)`, …).
- Feedback points out specific mistakes: limits upside down, outer limits that aren't constants, inner limits that use the wrong variable, outer limits that give the wrong variable's range, an expression undefined inside $R$.
- If the chosen order would need $R$ split into several integrals, or would need a curve solved with no nice formula, students are told why and asked to try the other order.
- The graph of $R$ is hidden at first, so students sketch the region themselves.
  A **Show region** button in the middle of the hidden graph reveals it; it stays shown until the next problem.
  The graph's toolbar has **Show strips** and **Show intersection points**, disabled until the region is shown,
  and **Show strips** also until an order is chosen.
- The first click on **Show answer** suggests a smaller hint instead (**Show a limit**, **Show region** or **Show strips**,
  whichever is available). Clicking it again (now **Yes, show the answer**) shows the answer. Doing anything else withdraws the question,
  and it is skipped once the problem is solved or the answer has been seen.
- Limits are typed in typeset math fields ([MathLive](https://mathlive.io)); `^` starts an exponent and `/` a
  fraction, and → or Space leaves them. The keyboard icon in a box opens an on-screen keyboard of the keys needed for
  limits, including **Next** (next box) and **Check**. MathLive (about 1 MB) loads with the page; until it has
  loaded, or if it can't, the plain boxes work as they are. A link at the
  bottom of the page switches to plain-text entry (and back); the choice applies to every app on the site and is
  remembered on the device.
- **Show strips** sweeps a strip across $R$: vertical for $dy\,dx$, horizontal for $dx\,dy$. Only when reversing
  the order, or choosing the order in steps, can students switch between vertical and horizontal strips. The colored dots show which boundary curve the strip enters and leaves through.
- **Show a limit** lets students click the one limit they want to see. It and **Check** are disabled until an order is chosen.
- **Show answer** is set apart with an amber outline as a last resort.
- **Break it into steps** (violet, above **Check**) turns the same problem into steps, each checked before the next
  one opens, with the integral built up above them as they go. In "Choose the order", it can be used before or after
  picking the order. The steps:
  1. **Choose the order** (only in "Choose the order", if no order is picked yet): two buttons, checked as above.
  2. **Find the range of $x$** (or $y$): the outer limits, the smallest and largest values in $R.$ Feedback catches
     limits upside down, the other variable's range, and one of the two right.
  3. **Where each strip enters $R$**: the inner lower limit, the bottom (or left) curve, solved for the inner variable.
     Giving the curve where the strip leaves is caught.
  4. **Where each strip leaves $R$**: the inner upper limit, the top (or right) curve.

  Each step has **Hint** (which points to **Show region**, **Show strips** and **Show intersection points** as they
  become useful) and **Show this step**.

**Activity 2: Reverse the order.** Students see an iterated integral and rewrite it in the other order.
The region isn't described, and its graph is hidden until they ask for it.
Three buttons: *Change $dy\,dx$ to $dx\,dy$*, *Change $dx\,dy$ to $dy\,dx$*, and *Mixed* (either one).
Only regions where both orders are single, natural integrals are used.
The hints, the checking and **Break it into steps** work as in Activity 1; in steps, the first step reads the region
off the given integral ($0 \le x \le 4$ and $\tfrac12 x \le y \le \sqrt{x}$, say) before asking for the new limits.
One extra message catches the most common mistake: keeping the original limits and only swapping $dy\,dx$ for $dx\,dy$.

Each problem has a code such as `dydx-3-4821` (mode, template number, seed), which appears in the URL.
A link like `…/index.html#dydx-3-4821` always opens the same problem in the same mode, so you can assign or discuss specific problems.

## Embedding in course notes

Add `?embed` to the address to show just the problem (no title, picker or credits), for putting in a
frame, for example a PreTeXt `<interactive iframe="...">`. Under the problem are the switch between typeset and
plain-text answers and a small link that opens the same problem in the full app. This page has no **New problem** button of its own (the picker gives new problems), so a frame shows one next to **Show answer**. Each
address below starts with `https://divisbyzero.github.io/calculus-resources/double-integrals/`.

| Address | Shows |
| --- | --- |
| `index.html?embed` | a region where you choose the order (as the full app opens); **New problem** gives more of the same kind |
| `index.html?embed#dydx` | a new problem of that kind, and more of it |
| `index.html?embed&types=dydx,dxdy,reverse` | random problems of these kinds only |
| `index.html?embed#dydx-3-4821` | that exact problem; **New problem** gives more of the same kind |

The kinds, for `types=` and after `#`: `dydx`, `dxdy`, `any` (set up the integral: practice $dy\,dx$, practice $dx\,dy$, choose the order); `from-dydx`, `from-dxdy`, `reverse` (reverse the order; `reverse` is "Mixed").

## Running it

It is a static site with no build step. KaTeX, math.js and MathLive are included in `vendor/`.

- **On the web:** it is part of the [calculus-resources](https://github.com/divisbyzero/calculus-resources) site, at
  <https://divisbyzero.github.io/calculus-resources/double-integrals/>. (It began in the
  [double-integrals](https://github.com/divisbyzero/double-integrals) repo, which still has a copy.)
- **Locally:** run `python3 -m http.server --bind 127.0.0.1` in the top folder of the repo and open
  <http://localhost:8000/double-integrals/>.
  Opening `index.html` directly as a file does not work, because browsers block JavaScript modules on `file://` pages.

## Files

| File | Purpose |
| --- | --- |
| `js/templates.js` | The bank of region templates (edit this to add problems) |
| `js/check.js` | Checks a student's answer and writes the feedback |
| `js/region.js` | Geometry: region outline, strips, nearest boundary curve |
| `js/plot.js` | SVG drawing |
| `js/mathenv.js` | Parsing student input (math.js), e.g. turning `ln` into `log` and `arcsin` into `asin` |
| `js/mathinput.js` | Typeset math entry: swaps the boxes for MathLive fields and converts their LaTeX to plain text |
| `js/app.js` | Page logic |
| `js/embed.js` | Embedding: `?embed` and its options (the same file in every app) |

## Adding a template

Add an object `{ id, name, generate(r) }` to `TEMPLATES` in `js/templates.js`.
`generate` receives a seeded random generator (`r.int(lo, hi)`, `r.pick(array)`, `r.sign()`).
It returns a problem that gives both descriptions of the region.
Set an order to `null` if that order would need a split.
For example:

```js
problem({
  statement: 'the region bounded by $y = \\sqrt{x}$, the $x$-axis, and $x = 4$',
  curves: [yc('sqrt(x)', 'y = \\sqrt{x}'), yc('0', 'y = 0'), xc('4', 'x = 4')],
  points: [pt(0, 0), pt(4, 0), pt(4, 2)],
  dydx: { a: N(0), b: N(4), lo: N(0), hi: L('sqrt(x)', '\\sqrt{x}') },
  dxdy: { a: N(0), b: N(2), lo: L('y^2', 'y^2'), hi: N(4) },
})
```

An order set to `null` is treated as needing a split.
If the order fails because a curve can't be solved for the other variable, say so with `why: { dxdy: inverse('y = x^3 + x') }`.
The feedback will then explain that instead.
`transposeProblem(p)` swaps the roles of x and y, so any template can also be used sideways.

Each limit is `L(mathjs_expression, latex)`. Use `log` for the natural log and `exp(x)` for $e^x$ in math.js expressions.
For polygons, `polygonProblem(vertices, 'triangle')` works out both orders automatically.
