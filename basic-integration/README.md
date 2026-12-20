# Basic Integration

A practice page for the integration that comes before substitution: antiderivatives, definite integrals, the
Fundamental Theorem of Calculus, and a few uses of integrals. It is for students learning the topic or brushing up on
it, and leads into [`u-substitution/`](../u-substitution/). Nothing is graded or recorded.

The **Choose a topic** panel at the top has six kinds of problem and mixed practice, in three groups, and two switches.

| Button | The student… |
| --- | --- |
| Find the antiderivatives | finds an indefinite integral, an antiderivative, the most general antiderivative, or all the functions with a given derivative: the same question asked in different ways, at random. All need $+ C$ except "find an antiderivative," where it's optional. The problems come in three styles, at random and without saying which: a constant multiple of one function (a power, $\frac{1}{x}$, $e^x$, $\sin x$, $\cos x$, $\sec^2 x$, $\csc^2 x$, $\sec x \tan x$ or $\csc x \cot x$); a sum of two to four such terms; or an integrand to rewrite first, by writing roots and fractions as powers, multiplying out, dividing term by term, factoring and canceling, or using a trig identity or a law of exponents |
| Initial value problems | finds a function from its derivative and one value (written $f'(x)$ and $f(2) = 3$, or $\frac{dy}{dx}$ and $y = 3$ when $x = 2$, and so on), or from $f''$, $f'(0)$ and $f(0)$ |
| Evaluating definite integrals | evaluates a definite integral with an antiderivative (the Fundamental Theorem of Calculus, version 2) |
| Derivative of an integral | finds $\frac{d}{dx}\int_a^x g(t)\,dt$ (the Fundamental Theorem of Calculus, version 1), also with $x$ as the lower limit, with a function of $x$ as the upper limit (the chain rule), or at a point |
| Understanding integrals | at random, one of three styles with nothing to integrate: finds three integrals from a graph made of triangles, trapezoids and semicircles above and below the axis; finds a definite integral from given ones (splitting the interval, sums and constant multiples, adding a constant, reversing the limits); or uses how a function and its antiderivatives are related (finds $f$ from $\int f(x)\,dx$, a definite integral from values of an antiderivative or the other way around, a value of one antiderivative from another, the indefinite integral of $3f(x) - 2g(x)$ from those of $f$ and $g$, $\int f'(x)\,dx$, or $\frac{d}{dx}\int f(x)\,dx$) |
| Net change and motion | finds the displacement and the total distance from a velocity, or an amount at a later time from its starting value and its rate of change |
| Mixed practice | solves any of these, at random |

- **Break it into steps**, above **Check**, opens the same problem in steps, each checked before the next one opens. It is
  offered wherever there is more than one thing to do.
- **The switches**, both off at first and remembered on the device, add **Inverse trig functions** (integrals that give
  arcsin and arctan) and **Other bases** ($2^x$) to new antiderivative, definite integral (evaluating) and Mixed problems, and to the reference.
- **Any equivalent form is accepted.** Antiderivatives are compared with the right one at sample points, up to a constant,
  and values are compared as numbers. A decimal that rounds correctly is accepted, with a note giving the exact value.
- **Names and notation vary.** Functions are called $f$, $g$, $h$ or $y$, and derivatives are written $f'(x)$, $y'$, $\frac{df}{dx}$ or
  $\frac{dy}{dx}$, so that students meet all of them. The choice is part of the problem code.
- **Notation counts.** An indefinite integral needs $+ C$, and $\frac{1}{x}$ needs $\ln|x|$, not $\ln x$, unless the problem
  keeps $x$ positive. When only that is missing, the feedback says the answer is otherwise right and what to add.
- **Feedback names the mistake**, and in a sum, the term it is in: not dividing by the new exponent, or multiplying by it,
  differentiating instead, a wrong sign, the power rule used on $\frac{1}{x}$ or $e^x$, the integral of a product taken as the
  product of the integrals, the limits subtracted in the wrong order, area below the axis counted as positive,
  displacement given for distance, a missing chain rule factor, and more.
- Each problem has **Hint** (one or two), **Show answer** (asks to be pressed twice), a worked solution once it's done, and
  **New problem**. The side panel has a reference, closed until the student asks for it.

Answers are typed in typeset math fields ([MathLive](https://mathlive.io)), with an on-screen keyboard on request; a link
at the bottom of the page switches to plain text, for every app on the site.

A problem code such as `evaluate-4821` (at the bottom of the page and in the address) always opens the same problem. The
switches that were on are part of it: `indefinite-i-4821` (inverse trig functions), `indefinite-b-4821` (other bases), `indefinite-ib-4821`
(both). A link to a kind, such as `#evaluate`, opens a new problem of that kind.

## Embedding in course notes

Add `?embed` to the address to show just the problem (no title, picker or credits), for putting in a
frame, for example a PreTeXt `<interactive iframe="...">`. Under the problem are the switch between typeset and
plain-text answers and a small link that opens the same problem in the full app. Each
address below starts with `https://divisbyzero.github.io/calculus-resources/basic-integration/`.

| Address | Shows |
| --- | --- |
| `index.html?embed` | an indefinite integral or antiderivative (as the full app opens); **New problem** gives more of the same kind |
| `index.html?embed#evaluate` | a new problem of that kind, and more of it |
| `index.html?embed&types=indefinite,evaluate` | random problems of these kinds only |
| `index.html?embed#evaluate-4821` | that exact problem; **New problem** gives more of the same kind |
| `index.html?embed&inv&bases#indefinite` | the same, with those switches on |
| `index.html?embed&group=antiderivatives` | the two Indefinite integrals and antiderivatives buttons above the problem, so students choose the kind; and the switches |
| `index.html?embed&group=definite`, `&group=mixed` | the same, for Definite integrals and for Putting it all together |

The kinds, for `types=` and after `#`: `indefinite`, `initial`, `evaluate`, `ftc1`
(derivative of an integral), `concepts` (understanding integrals), `motion`, `mixed`. In a frame the switches start off and aren't remembered; turn
them on in the address with `inv` and `bases`. The reference panel isn't shown in a frame.

## Files

- `js/problems.js`: the topics, and what a problem is made of.
- `js/gen-anti.js`, `js/gen-concepts.js`, `js/gen-relate.js`, `js/gen-definite.js`: the problem generators.
- `js/asks.js`: the ways of asking for an antiderivative.
- `js/names.js`: the names of the functions and the notation for derivatives (the same file as in `limits/`, `optimization/` and `trig/`).
- `js/terms.js`: the basic integrals, each with its exact values and its common mistakes (edit this to add a rule or a mistake).
- `js/exact.js`: exact values, such as $\frac{\pi}{4} + 1$, and the limits of integration.
- `js/check.js`: checks answers and names mistakes.
- `js/figures.js`, `js/reference.js`: the graphs, and the side panel's reference.
- `js/common.js`, `js/q.js`, `js/rng.js`: pieces shared by the generators.
- `js/app.js`: the page. `js/embed.js`: embedding (the same file as in `limits/`).
- `js/mathenv.js`, `js/mathinput.js`: reading typed math, and the typeset math boxes (adapted from `u-substitution/`).

## Tests

`node basic-integration/tests/problems.test.mjs` (from the top folder of the repo; about 20 seconds) checks 250 problems of
every kind (750 indefinite integrals, 750 in Understanding integrals) for each setting of the switches: each right answer is accepted, whole and in steps, the antiderivatives differentiate back to
the integrand, the values agree with Simpson's rule, the known mistakes are named, and all the math renders.
