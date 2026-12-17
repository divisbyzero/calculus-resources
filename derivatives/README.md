# Derivative Rules

A practice page for students learning differentiation, or brushing up on it: basic derivatives and the
product, quotient and chain rules. Nothing is graded or recorded.

The **Choose a problem type** panel at the top has one group of buttons, and two switches. Every problem asks for
the whole derivative. All but **Random—advanced** also offer **Break it into steps**, above **Check**, which opens
the same problem broken into smaller steps, each checked before the next one opens.

**How a problem is asked.** Each problem is posed in one of four ways, chosen from its seed (so a problem code
always reads the same): $\frac{d}{dx}(\ldots)$; $y = \ldots$, asking for $\frac{dy}{dx}$; $y = \ldots$, asking for $y'$ or
"the derivative"; or $f(x) = \ldots$, asking for $f'(x)$ or "the derivative". The answer box and the steps use the same
notation. In the product, quotient and chain rules (and mixed problems), $f$ and $g$ name the pieces, so the function
is called $h(x)$ there.

**Broken into steps.** The derivative is found one step at a time, and each step is checked before the next one opens.
For the basic rules, the derivative is built up above the steps as the student goes. For the product and quotient
rules, the steps find the pieces, and the last step shows all four together and asks the student to use the rule to
write $y'$. The chain rule is done with $h(x) = f\bigl(g(x)\bigr)$, where $f$ (the "outside" function) and $g$ (the
"inside" function) are both written as functions of $x$: there is no $u$ and no box, and the steps find $f'(x)$,
then $f'\bigl(g(x)\bigr)$, then $g'(x)$, so each step is one thing to do.

| Problem | Steps |
| --- | --- |
| Basic derivatives | differentiate a sum such as $7x^4 + 5\tan x + 3\sqrt[3]{x} - 1$ one term at a time; a box moves along the terms, and $y'$ is built up under $y$, each derivative under its term |
| Product rule | choose $f$ and $g$ from six functions (pick two), find $f'$, find $g'$, then write $y'$ from the four pieces |
| Quotient rule | find $f'$ (the numerator's derivative), find $g'$ (the denominator's), then write $y'$ from the four pieces |
| Random | first choose the rule to start with (basic rules, product, quotient or chain; a wrong choice is explained), then that rule's steps below. A function that takes two rules, or that is quicker after some algebra, then has one step: the whole derivative |
| Chain rule | choose the "outside" function $f(x)$, such as $x^3$, and the "inside" function $g(x)$, such as $5x^2 + 4$, so that $f\bigl(g(x)\bigr)$ is the function (one from each of two lists); find $f'(x) = 3x^2$; find $f'\bigl(g(x)\bigr) = 3(5x^2 + 4)^2$ by plugging $g(x)$ into $f'(x)$ in place of $x$; find $g'(x)$; then write $y'$ from the pieces |

- Each step has **Hint** and **Show this step** (fills it in so the student can go on). A finished step stays on the
  page as one line of the solution, and the panel on the right shows where the student is in the method.
- In the product rule, the student picks two of six functions, in either order: $f$ and $g$, and look-alikes:
  their derivatives (the mix-up to catch), the other trig function, another power, a binomial with the other sign.
  No other two of them multiply to give the function. A wrong pair is marked, with what the two multiply to, and a
  note if one of them is a derivative.
- In the product, quotient and chain rules, the rule's formula is not shown, since putting the pieces together is the
  point. The panel on the right has **Remind me of the rule** in its place (for the chain rule, the formula and the same
  in words, with the "outside" and "inside" functions), and the last step's hint states the rule; either shows it, and it
  appears once the steps are done. A wrong answer gets a message naming the mistake rather than the formula:
  - product rule: $f'g'$, $f' + g'$, a minus sign, only one of the two terms, or $fg + f'g'$;
  - quotient rule: the numerator in the wrong order, a plus sign, $g$ not squared, $f'/g'$, no denominator, or the
    product rule;
  - chain rule, $f'(x)$: a step ahead, with $f'\bigl(g(x)\bigr)$ or the whole derivative, or a slip in the basic
    derivative;
  - chain rule, $f'\bigl(g(x)\bigr)$: $f'(x)$ left as it is, $g'(x)$ plugged in in place of $x$, already multiplied by
    $g'(x)$, the function itself, or a slip in the derivative of $f$;
  - chain rule, last step: $g'(x)$ not multiplied, multiplied by $g(x)$ instead, $g'(x)$ added, $f'(x)$ or
    $f'\bigl(g'(x)\bigr)$ or $f\bigl(g(x)\bigr)$ as the first factor, or a slip in $g'(x)$.
- In the chain rule, the four choices for $g(x)$ are the right one, $x$, $g'(x)$ and a look-alike; the four for
  $f(x)$ are the right one, the whole function, $f'(x)$ and a look-alike. The only other pair that gives the
  function is $g(x) = x$ with $f$ the whole function, which is explained (it leaves the chain rule nothing to do).
  Otherwise the feedback says which of the two is right, or what $f\bigl(g(x)\bigr)$ comes to, and notes a
  derivative chosen by mistake. The worked solutions and hints use the same notation; where $f$ and $g$ already name
  the factors of a product or quotient, a chain rule inside one of them is described in words instead ("the
  'outside' function $e^x$ with the 'inside' function $3x$ in place of $x$").
- When the last step is done, it shows the rule with the pieces put in, then the simplified form:
  $y' = (e^x)(\sin x) + (e^x)(\cos x) = e^x \sin x + e^x \cos x$.

**The problems.** The student does the whole problem, then checks.

| Button | The student… |
| --- | --- |
| Basic derivatives, Product rule, Quotient rule, Chain rule | finds the derivative |
| Random—advanced | finds a derivative that takes two rules, such as $x^2 e^{3x}$, $\frac{x}{\sqrt{x^2 + 1}}$ or $\sin^3(2x)$ |
| Random | finds a derivative that takes at most one rule, or a little algebra first; broken into steps, it starts by choosing the rule |

- **Show a hint** gives up to three hints: the rule and the parts, then the parts' derivatives, then the rule with them put in.
  **Break it into steps** opens the same problem broken into steps.
  **Show answer** first suggests a hint, then shows a worked solution.
- In **Random** broken into steps, a wrong choice of rule is explained. Some functions are there because a little algebra beats the obvious rule:
  $\frac{x^3 + 1}{4}$ (a constant denominator), $\frac{5}{x^2}$ (a power), $x^2\sqrt{x}$ (combine the powers),
  $\frac{x^3 + 2x}{x}$ and $\frac{x^2 - 9}{x - 3}$ (simplify first). Choosing the quotient or product rule for these
  is marked as working, but not the best choice.

**The switches** (under the buttons) add functions to new problems. Both are off by default, and the setting is
remembered in the browser.

- **Inverse trig functions:** $\arcsin x$, $\arccos x$ and $\arctan x$.
- **Other bases:** $a^x$ and $\log_a x$ for $a = 2, 3, 5, 10$.

With a switch on, those functions turn up in about 30% of the choices, so the rest of the practice is still there.
The table of basic derivatives on the right shows their rules only when they're switched on.

Answers are checked numerically, so any equivalent form is accepted and nothing needs simplifying.
Feedback names specific mistakes: the derivative of a product taken as the product of the derivatives, a product rule
with a minus sign or only one term, the quotient rule's numerator in the wrong order or its denominator not squared,
a chain rule without the "inside" function's derivative or with $f'$ evaluated at $x$ rather than at $g(x)$, the power rule
raising the exponent, a sign error in a trig derivative, $\frac{d}{dx}\tan x$ confused with $\frac{d}{dx}\sec x$,
$a^x$ without its $\ln a$, $\log_a x$ without dividing by $\ln a$, a constant that should have dropped out, a constant
factor that was lost, an antiderivative or second derivative instead of a derivative, and others. A mistake inside
one part (such as $g'$ in the product rule) is named, with the part.

Answers are typed in typeset math fields ([MathLive](https://mathlive.io)): the math appears as it is typed, `^`
starts an exponent and `/` a fraction, and → or Space leaves them (Space does nothing inside parentheses or a root,
so `1/(x ln 3)` stays together). The keyboard icon in a box opens an on-screen keyboard of the keys needed; it never
opens by itself. Each field writes plain text back into a hidden box, which is what is checked. MathLive (about
1 MB) loads with the page; until it has loaded, or if it can't, the plain boxes work as they are. A link at the bottom of
the page switches to plain-text entry (and back); the choice applies to every app on the site and is remembered
on the device. With plain text, a “Reads as” line under each box shows how the answer is read. A bare `log` is not accepted: students write `ln` for the natural log and `log_b`
for base $b$. Pressing Enter checks, and moves on to the next box or step.

Each problem has a code such as `chain-4821` (or `steps-chain-4821` when broken into steps), or `chain-i-4821` with a switch on (`i` for inverse trig,
`b` for other bases), which appears in the URL. A link like `…/index.html#chain-4821` always opens the same
problem, and sets the switches to match it. A link to a mode alone opens a new problem of that kind:
`#chain`, or `#chain-i` with inverse trig switched on.

## The problems

The problems are built from parts, with random choices, in `js/problems.js`:

- **Basic derivatives:** sums of three or four terms: a power of $x$; a root, a reciprocal or a fractional power
  ($\sqrt{x}$, $\sqrt[3]{x}$, $\frac{5}{x^2}$, $\frac{3}{\sqrt{x}}$, $x^{3/2}$); a constant multiple of a trig function, $e^x$ or $\ln x$;
  and sometimes another function or a constant.
- **Product rule:** a monomial, binomial or root times a basic function ($x^3 \sin x$, $(x^2 + 3)e^x$),
  two basic functions ($e^x \cos x$), or two binomials. Pairs that simplify, such as $\tan x \cos x$, are left out.
- **Quotient rule:** polynomials over binomials ($\frac{x^2}{x + 1}$), basic functions over polynomials ($\frac{\sin x}{x^2}$),
  polynomials over basic functions ($\frac{x}{\cos x}$), and basic functions over sums ($\frac{\sin x}{1 + \cos x}$, $\frac{e^x}{1 + e^x}$).
- **Chain rule:** an outside function (a power, root or reciprocal, a trig function, $e^u$, $\ln u$, and with the switches on,
  inverse trig, $a^u$ and $\log_a u$) of a simple inside function: $(x^2 + 1)^5$, $\sin^3 x$, $e^{-3x}$, $\ln(x^2 + 4)$,
  $\sqrt{3x^2 + 1}$, $\tan(5x)$, $\arctan(e^x)$. Inside functions that simplify away (as in $\ln(e^x)$) are left out.
- **Random—advanced:** a product or quotient with a chain-rule part, or a chain rule whose inside function needs the chain or product rule.

Each problem is checked on an interval where the function is defined, and kept only if nothing there comes near a
singularity (a zero denominator, the edge of a log's or root's domain, an asymptote of $\tan$) and the function
doesn't change too fast to be a sensible exercise.

## Embedding in course notes

Add `?embed` to the address to show just the problem (no title, picker or credits), for putting in a
frame, for example a PreTeXt `<interactive iframe="...">`. Under the problem are the switch between typeset and
plain-text answers and a small link that opens the same problem in the full app. Each
address below starts with `https://divisbyzero.github.io/calculus-resources/derivatives/`.

| Address | Shows |
| --- | --- |
| `index.html?embed` | a basic derivative (as the full app opens); **New problem** gives more of the same kind |
| `index.html?embed#chain` | a new problem of that kind, and more of it |
| `index.html?embed&types=chain,product,quotient` | random problems of these kinds only |
| `index.html?embed&group=random` | buttons for **Random derivative** and **Random derivative (advanced)** above the problem, so that students choose, and the two switches; it opens on Random derivative |
| `index.html?embed#chain-4821` | that exact problem; **New problem** gives more of the same kind |
| `index.html?embed&inv#chain` | the same, with that switch on |

The kinds, for `types=` and after `#`: `basic`, `product`, `quotient`, `chain`; `which` (a random derivative, at most one rule) and `mixed` (a random derivative needing more than one rule). Add `steps-` in front of any of these but `mixed` (`steps-chain`, `steps-which`) to start the problems broken into steps. In a frame the switches start off and aren't remembered; turn them on in the address with `inv` (inverse trigonometric functions) and `bases` (other bases), the two switches. A problem code also turns on the switches it names.

## Running it

It is a static site with no build step. KaTeX, math.js and MathLive are included in `vendor/`.

- **On the web:** it is part of the [calculus-resources](https://github.com/divisbyzero/calculus-resources) site, at
  <https://divisbyzero.github.io/calculus-resources/derivatives/>.
- **Locally:** run `python3 -m http.server --bind 127.0.0.1` in the top folder of the repo and open
  <http://localhost:8000/derivatives/>. Opening `index.html` directly as a file does not work,
  because browsers block JavaScript modules on `file://` pages.

## Files

| File | Purpose |
| --- | --- |
| `js/problems.js` | The problem generators (edit this to change the problems) |
| `js/expr.js` | Expressions: building them (tidying as they go), differentiating them, and writing them as LaTeX and math.js code |
| `js/rules.js` | Which rule a function needs and its parts, the basic derivatives, and the common wrong derivatives with their explanations |
| `js/explain.js` | Worked solutions, hints, and the reasons for "Random" (which rule to start with) |
| `js/build.js` | Step by step: the derivative built up above the basic-rules steps, the pieces in the last step of the other rules, and the choices for the product rule's and chain rule's first steps |
| `js/check.js` | Checks each kind of answer and writes the feedback |
| `js/mathenv.js` | Parsing student input (math.js), e.g. `ln` to `log`, `log_2(x)` to base 2, `sin^2 x` to `sin(x)^2`, `2x(x+1)` to a product |
| `js/mathinput.js` | Typeset math entry: swaps the boxes for MathLive fields and converts their LaTeX to plain text |
| `js/q.js` | Exact fractions |
| `js/app.js` | Page logic |
| `js/embed.js` | Embedding: `?embed` and its options (the same file in every app) |
| `tests/problems.test.mjs` | Checks every kind of problem |

## Testing

After changing the problems or the checks, run

```sh
node derivatives/tests/problems.test.mjs
```

from the top folder of the repo. For 120 seeds of every kind, with each setting of the two switches, it checks that the
derivative is right (against a numerical derivative), that the parts give back the function, that the switches are
respected, that the right answers are accepted and every wrong answer the feedback knows about is rejected, that
"Random" has the right rule, that exactly one pair of the product-rule choices multiplies to give the function, that each slip in the last step of the product, quotient and chain rules, and in differentiating the outside, is recognized (and, for the chain rule, that only the
intended inside and outside compose to give it, apart from $x$ with the whole function),
that a problem code always gives the same problem, and that all the LaTeX renders, including the built-up derivative at every step.
It needs only Node.
