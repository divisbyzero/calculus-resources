# Integration by Parts

A practice page for students learning integration by parts, or brushing up on it. It is built like the
[u-Substitution](../u-substitution/) page, and works the same way. Nothing is graded or recorded.

The **Choose a problem type** panel at the top has three buttons: indefinite integral, definite integral, and choosing
$u$ and $dv$. Every problem is done whole, and the integrals offer **Break it into steps**, above **Check**, which opens the
same problem broken into smaller steps. **New problem** then goes back to whole problems of the selected kind.

**Broken into steps.** The integral is done one step at a time, and each step is checked before the next one opens.

| Button | Steps |
| --- | --- |
| Indefinite integral | choose $u$ and $dv$; find $du$ and $v$; use the formula, $\int u\,dv = uv - \int v\,du$; integrate what's left; put it together, with $+ C$ |
| Definite integral | the same three steps of parts, with $\left. uv \right\|_a^b - \int_a^b v\,du$; integrate what's left; then evaluate $\left. uv \right\|_a^b$, $\int_a^b v\,du$ and the integral |

- Integrals that take parts twice ($\int x^2 e^x\,dx$, $\int x^2 \sin x\,dx$) have the three steps of parts twice, once
  for the integral you start with and once for the new integral, then integrate what's left and put it together.
- Integrals that come back ($\int e^{x}\sin(2x)\,dx$) also have two rounds; then a last step, **Solve for the
  integral**, shows that the integral you started with has reappeared, and asks for it.
- A constant factor can go in $u$ or in $dv$: $u = 2x$ with $dv = \tfrac12 e^x\,dx$ is accepted, with a note, and the next
  step expects the $du$ and $v$ that go with it. Choosing $u = e^{x}$ for $\int e^x \sin x\,dx$, which also works, is
  explained, and the student is asked for the steps' choice. Choosing $u$ so that round 2 undoes round 1 gets its own message.
- Each step has **Hint** and **Show this step**. A finished step stays on the page as one line of the solution, and
  the panel on the right shows where the student is in the method. It also has the formula, the basic integrals and
  the LIATE rule of thumb for choosing $u$.

**Whole problems.** The student does the whole problem, then checks.

| Button | The student… |
| --- | --- |
| Definite integral | types the value (exact, or a decimal correct to about 3 places) |
| Indefinite integral | types an antiderivative, with $+ C$. About half are asked as an integral; the others ask for the most general antiderivative of $f(x) = \ldots$ (or $g$, $h$), or for all the functions $y$ with $\frac{dy}{dx} = \ldots$ (or $y'$, $f'(x)$, $\frac{df}{dx}$) |
| Choose $u$ and $dv$ | picks the best split from three choices; once it is found (or shown), the only button left is **New problem** |

- The poorer choices are explained when picked ("Then $v = \int x\,dx$ has a higher power of $x$, and the new integral is
  harder"); the student can then try again.
- **Show a hint** gives up to four hints: how to choose $u$, then $u$, $dv$, $du$ and $v$, then the formula
  (and the second round, or solving for the integral). **Break it into steps** opens the same problem broken into steps (a definite integral that takes parts twice is broken into the indefinite steps).
  **Show answer** first suggests a hint, then shows a worked solution.

Answers are checked numerically, so any equivalent form is accepted, and antiderivatives are accepted up to a constant.
Feedback names specific mistakes: $u$ and $dv$ that don't multiply to the integrand, the choices that make the integral
harder, $u$ given for $du$, the derivative of $dv$ given for $v$, a sign or a constant off in $v$, $u\,dv$ given for
$v\,du$, a minus sign put in twice, the second integral added instead of subtracted, the $uv$ term left out, the minus
sign not distributed over the second round, and the integral that came back not yet solved for.

Notation is part of the answer, as on the $u$-substitution page: $dv$, $du$ and the new integrand end with $dx$
(type `dx` alone for $dv = dx$), and the answer to an indefinite integral needs $+ C$, added on and written as a capital
letter. $v$ takes no $+ C$: any antiderivative will do, so the simplest one is asked for. When the mathematics is right
but the notation is incomplete, the feedback says what to add.

Answers are typed in typeset math fields ([MathLive](https://mathlive.io)), with an on-screen keyboard behind the
keyboard icon in each box, or as plain text, with a “Reads as” line under each box. The choice is shared with the other
pages on the site and remembered on the device.

Each problem has a code such as `steps-7-1002` (mode, problem family, seed), which appears in the URL.
A link like `…/index.html#steps-7-1002` always opens the same problem, so you can assign or discuss specific problems.

## The problems

There are 11 families of problems (in `js/templates.js`), each with random coefficients:

- once: $(x + c)e^{ax}$; $x\sin(ax)$ and $x\cos(ax)$; $x^n \ln x$ (including $\int \ln x\,dx$ and $\int \frac{\ln x}{x^2}\,dx$);
  $x\sec^2(ax)$; and $x(x + c)^n$;
- twice: $x^2 e^{ax}$, and $x^2 \sin(ax)$ and $x^2 \cos(ax)$;
- coming back: $e^{ax}\sin(bx)$ and $e^{ax}\cos(bx)$.

Two switches under the problem types (both off at first, and remembered on the device) add more families to new problems:

- **Inverse trig functions:** $\arctan(ax)$ and $\arcsin x$ (with $dv = dx$, and a substitution at the end);
- **Other bases:** $(x + c)\,a^x$, and $x^n \log_a x$ (including $\int \log_a x\,dx$).

The rules for them appear in the side panel only when their switch is on. Opening a link to one of these problems turns
its switch on.

The once-only families also have a definite version, with limits chosen so the value comes out nicely; the twice
families have one for whole problems only.

## Embedding in course notes

Add `?embed` to the address to show just the problem (no title, picker or credits), for putting in a
frame, for example a PreTeXt `<interactive iframe="...">`. Under the problem are the switch between typeset and
plain-text answers and a small link that opens the same problem in the full app. Each
address below starts with `https://divisbyzero.github.io/calculus-resources/integration-by-parts/`.

| Address | Shows |
| --- | --- |
| `index.html?embed` | an indefinite integral (as the full app opens); **New problem** gives more of the same kind |
| `index.html?embed#anti` | a new problem of that kind, and more of it |
| `index.html?embed&types=anti,def` | random problems of these kinds only |
| `index.html?embed#anti-3-4821` | that exact problem; **New problem** gives more of the same kind |
| `index.html?embed&inv#anti` | the same, with that switch on |

The kinds, for `types=` and after `#`: `anti` (an antiderivative); `def` (a definite integral); `choose-u` (choose $u$ and $dv$); and, to start broken into steps, `steps` (indefinite) and `steps-def` (definite). In a frame the switches start off and aren't remembered; turn them on in the address with `inv` (inverse trigonometric functions) and `bases` (other bases), the two switches. A problem code also turns on the switches it names.

## Running it

It is a static site with no build step. KaTeX, math.js and MathLive are included in `vendor/`.

- **On the web:** it is part of the [calculus-resources](https://github.com/divisbyzero/calculus-resources) site, at
  <https://divisbyzero.github.io/calculus-resources/integration-by-parts/>.
- **Locally:** run `python3 -m http.server --bind 127.0.0.1` in the top folder of the repo and open
  <http://localhost:8000/integration-by-parts/>. Opening `index.html` directly as a file does not work,
  because browsers block JavaScript modules on `file://` pages.

## Files

| File | Purpose |
| --- | --- |
| `js/templates.js` | The problem families (edit this to add problems) |
| `js/check.js` | Checks each kind of answer and writes the feedback |
| `js/mathenv.js` | Parsing student input (math.js), shared with the $u$-substitution page |
| `js/mathinput.js` | Typeset math entry, with a keyboard for integration by parts |
| `js/q.js` | Exact fractions, and expressions written as both math.js code and LaTeX |
| `js/app.js` | Page logic |
| `js/asks.js` | The ways of asking for an indefinite integral (the same file in `u-substitution/` and `integration-by-parts/`) |
| `js/embed.js` | Embedding: `?embed` and its options (the same file in every app) |
| `tests/templates.test.mjs` | Checks every problem family |

## Adding a problem family

Add an object `{ id, name, generate(r, definite) }` to the end of `TEMPLATES` in `js/templates.js`
(adding at the end keeps existing problem codes the same; add `needs: 'inv'` or `needs: 'bases'` to put it behind a switch). The comment at the top of the file lists what `generate` returns;
the other templates are examples. Then run

```sh
node integration-by-parts/tests/templates.test.mjs
```

from the top folder of the repo. For 60 seeds of every family, indefinite and definite, it checks that each round is
consistent ($u\,dv$ is the integrand, $du = u'$, $v' = dv$, $v\,du$ is the new integrand), that the rounds and the last
integral give $F$, that $F' = f$, that every poorer choice and every wrong answer really is wrong, and that the definite
values agree with $F$ and with Simpson's rule. It also runs the checks on every step: the right answers (and the same
answers with a constant moved from $dv$ into $u$) are accepted, and the usual mistakes get their own messages. It needs only Node.
