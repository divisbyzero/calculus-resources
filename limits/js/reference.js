// The reference for each topic, for the side panel, shown when the student asks for it.

const D = (t) => `$$${t}$$`;

export const REF_TITLE = {
  graph: 'Limits from a graph',
  algebra: 'Algebraic limits',
  trig: 'Trigonometric limits',
  lhopital: 'L’Hôpital’s rule',
  infinite: 'Infinite limits',
  atinf: 'Limits at infinity',
  asymptotes: 'Asymptotes',
  piecewise: 'One-sided limits',
  continuity: 'Continuity',
};

// What the reference holds, for the reminder in the last hint.
export const REF_WHAT = {
  graph: 'what one-sided and two-sided limits mean, and how to read them',
  algebra: 'the strategy, and the factoring formulas',
  trig: 'the key limit and how to use it',
  lhopital: 'the rule, and the forms it applies to',
  infinite: 'how to find the sign of an infinite limit',
  atinf: 'the rules for rational functions and the other basic limits at infinity',
  asymptotes: 'how to find vertical and horizontal asymptotes',
  piecewise: 'one-sided limits and continuity at a break',
  continuity: 'the definition of continuity, the kinds of discontinuity, and the intermediate value theorem',
};

const ONE_SIDED =
  '<p>$\\displaystyle\\lim_{x \\to a^-} f(x) = L$ means $f(x)$ approaches $L$ as $x$ approaches $a$ from the left ($x < a$); $\\displaystyle\\lim_{x \\to a^+}$ is from the right ($x > a$).</p>' +
  D('\\lim_{x \\to a} f(x) = L \\iff \\lim_{x \\to a^-} f(x) = L = \\lim_{x \\to a^+} f(x)') +
  '<p class="ref-note">A limit depends only on the values of $f$ <i>near</i> $a,$ not on $f(a)$ itself.</p>';

const CONTINUITY =
  '<p>$f$ is continuous at $a$ when</p><ol class="ref-steps"><li>$f(a)$ is defined,</li><li>$\\displaystyle\\lim_{x \\to a} f(x)$ exists, and</li><li>$\\displaystyle\\lim_{x \\to a} f(x) = f(a).$</li></ol>';

export function referenceHtml(ref, flags = {}) {
  switch (ref) {
    case 'graph':
      return (
        ONE_SIDED +
        '<ul class="ref-steps"><li>A <b>filled dot</b> is a point on the graph; an <b>open circle</b> is a point that is <i>not</i> on the graph.</li>' +
        '<li>$f(a)$ is the height of the filled dot on the line $x = a$; if there isn’t one, $f(a)$ is undefined.</li>' +
        '<li>Beside a vertical asymptote, the limit from that side is $\\infty$ (the graph rises) or $-\\infty$ (it falls).</li>' +
        '<li>If the two one-sided limits differ, the two-sided limit does not exist (DNE).</li></ul>'
      );
    case 'algebra':
      return (
        '<p>To find $\\displaystyle\\lim_{x \\to a} f(x),$ first <b>plug in</b> $x = a.$</p>' +
        '<ul class="ref-steps"><li>A number: if $f$ is continuous at $a$ (polynomials, and rational functions, roots, exponentials and trig functions where they’re defined), that number is the limit.</li>' +
        '<li>$\\frac{\\text{nonzero}}{0}{:}$ the limit is $\\infty$ or $-\\infty,$ or does not exist. Check the signs.</li>' +
        '<li>$\\frac{0}{0}{:}$ indeterminate. Simplify, cancel, and plug in again:</li></ul>' +
        '<ol class="ref-steps"><li><b>Factor</b> and cancel the common factor.</li><li><b>Multiply by the conjugate</b> of a difference with a square root: $(\\sqrt{u} - b)(\\sqrt{u} + b) = u - b^2.$</li><li><b>Combine fractions</b> over a common denominator.</li><li><b>Expand</b> powers and simplify.</li></ol>' +
        '<p class="ref-note">Factoring formulas:</p>' +
        D('\\begin{aligned} a^2 - b^2 &= (a - b)(a + b) \\\\ a^3 - b^3 &= (a - b)(a^2 + ab + b^2) \\\\ a^3 + b^3 &= (a + b)(a^2 - ab + b^2) \\end{aligned}') +
        '<p class="ref-note">Canceling is allowed because the two functions agree for every $x \\ne a,$ and so have the same limit at $a.$</p>' +
        '<p><b>Notation.</b> Write the limit on every line until you plug in; once $x$ is plugged in, the limit sign goes away:</p>' +
        D('\\begin{aligned} \\lim_{x \\to 2} \\frac{x^2 - 4}{x - 2} &= \\lim_{x \\to 2} \\frac{(x - 2)(x + 2)}{x - 2} \\\\ &= \\lim_{x \\to 2} (x + 2) \\\\ &= 2 + 2 = 4 \\end{aligned}') +
        '<p class="ref-note">Without the limit sign, a line says the limit equals a function of $x,$ which is false. And plugging in first to find $\\frac{0}{0}$ is scratch work: never write $\\displaystyle\\lim_{x \\to 2} \\frac{x^2 - 4}{x - 2} = \\frac{0}{0}.$</p>'
      );
    case 'trig':
      return (
        D('\\lim_{\\theta \\to 0} \\frac{\\sin\\theta}{\\theta} = 1') +
        '<p>So $\\displaystyle\\lim_{\\theta \\to 0} \\frac{\\theta}{\\sin\\theta} = 1$ too. The same expression has to be in the sine and in the denominator: multiply and divide by a constant to make it so.</p>' +
        D('\\frac{\\sin 5x}{3x} = \\frac{5}{3}\\cdot\\frac{\\sin 5x}{5x} \\to \\frac{5}{3}\\cdot 1') +
        '<p class="ref-note">Rewrite $\\tan,$ $\\cot,$ $\\sec$ and $\\csc$ with $\\sin$ and $\\cos,$ and remember $\\cos\\theta \\to 1$ as $\\theta \\to 0.$ The key limit is only for $\\theta \\to 0{:}$ where $\\frac{\\sin x}{x}$ is continuous, just plug in.</p>'
      );
    case 'lhopital':
      return (
        '<p>If $\\displaystyle\\lim \\frac{f(x)}{g(x)}$ is of the form $\\frac{0}{0}$ or $\\frac{\\pm\\infty}{\\pm\\infty},$ then</p>' +
        D("\\lim \\frac{f(x)}{g(x)} = \\lim \\frac{f'(x)}{g'(x)}") +
        '<p>(if the limit on the right exists or is $\\pm\\infty$). The limit can be as $x \\to a,$ $a^\\pm$ or $\\pm\\infty.$</p>' +
        '<ul class="ref-steps"><li>Check the form first. If it isn’t indeterminate, the rule doesn’t apply.</li><li>Differentiate the numerator and the denominator <i>separately</i> (not the quotient rule).</li><li>If the result is indeterminate again, use the rule again.</li></ul>' +
        (flags.other
          ? '<p class="ref-note"><b>Other forms.</b> $0 \\cdot \\infty{:}$ write $fg = \\frac{f}{1/g}.$ $\\infty - \\infty{:}$ combine into one fraction. $1^\\infty,$ $0^0,$ $\\infty^0{:}$ take $\\ln$ of $y = f^g,$ so that $\\ln y = g \\ln f,$ find its limit $L,$ and then $y \\to e^L.$</p>'
          : '')
      );
    case 'infinite':
      return (
        '<p>If $f(x) = \\frac{p(x)}{q(x)}$ where $p(x) \\to$ a nonzero number and $q(x) \\to 0$ as $x \\to a,$ then $|f(x)|$ grows without bound. The limit is $\\infty$ or $-\\infty$ depending on the <b>signs</b> of the numerator and the denominator near $a{:}$ try an $x$ just to the left (or right) of $a.$</p>' +
        '<p>If the sign is different on the two sides, the two-sided limit does not exist. Then $x = a$ is a <b>vertical asymptote</b>.</p>' +
        D('\\lim_{x \\to 0^+} \\frac{1}{x} = \\infty \\qquad \\lim_{x \\to 0^-} \\frac{1}{x} = -\\infty \\qquad \\lim_{x \\to 0} \\frac{1}{x^2} = \\infty') +
        D('\\lim_{x \\to 0^+} \\ln x = -\\infty \\qquad \\lim_{x \\to \\frac{\\pi}{2}^-} \\tan x = \\infty')
      );
    case 'atinf':
      return (
        '<p>For a rational function, compare the degrees of the numerator and the denominator (or divide both by the highest power of $x$ in the denominator):</p>' +
        '<ul class="ref-steps"><li>numerator degree &lt; denominator degree: the limit is $0.$</li><li>equal degrees: the ratio of the leading coefficients.</li><li>numerator degree &gt; denominator degree: $\\infty$ or $-\\infty$ (check the signs).</li></ul>' +
        D('\\lim_{x \\to \\pm\\infty} \\frac{1}{x^n} = 0 \\qquad \\sqrt{x^2} = |x|') +
        D('\\lim_{x \\to \\infty} e^x = \\infty \\qquad \\lim_{x \\to -\\infty} e^x = 0 \\qquad \\lim_{x \\to \\pm\\infty} \\arctan x = \\pm\\frac{\\pi}{2}') +
        '<p class="ref-note">For $\\sqrt{\\cdots} - x,$ multiply and divide by the conjugate. If $g(x) \\le f(x) \\le h(x)$ and $g$ and $h$ have the same limit, so does $f$ (the squeeze theorem).</p>'
      );
    case 'asymptotes':
      return (
        '<p><b>Vertical:</b> $x = a$ is a vertical asymptote if $f(x) \\to \\pm\\infty$ as $x \\to a^-$ or $a^+.$ For a rational function, factor and cancel common factors: the vertical asymptotes are where what’s left of the denominator is $0.$ (A factor that cancels gives a hole, not an asymptote.)</p>' +
        '<p><b>Horizontal:</b> $y = L$ is a horizontal asymptote if $f(x) \\to L$ as $x \\to \\infty$ or as $x \\to -\\infty.$ Find both limits: they can be different, so a function can have two.</p>' +
        '<ul class="ref-steps"><li>numerator degree &lt; denominator degree: $y = 0.$</li><li>equal degrees: $y = $ the ratio of the leading coefficients.</li><li>numerator degree &gt; denominator degree: none.</li></ul>'
      );
    case 'piecewise':
      return (
        ONE_SIDED +
        '<p>For a piecewise function, find the limit from the left with the piece for $x < a$ and the limit from the right with the piece for $x > a.$ $f(a)$ comes from the line of the definition that includes $x = a.$</p>' +
        '<p>$f$ is continuous at the break $a$ when the two one-sided limits and $f(a)$ are all equal: the pieces meet.</p>' +
        D('|u| = \\begin{cases} u & \\text{if } u \\ge 0 \\\\ -u & \\text{if } u \\lt 0 \\end{cases}')
      );
    case 'continuity':
      return (
        CONTINUITY +
        '<p>Kinds of discontinuity:</p><ul class="ref-steps"><li><b>Removable</b> (a hole): the limit exists, but $f(a)$ is undefined or isn’t equal to it. Defining $f(a)$ to be the limit removes it.</li><li><b>Jump</b>: the one-sided limits are different numbers.</li><li><b>Infinite</b>: a vertical asymptote.</li></ul>' +
        '<p>Polynomials are continuous everywhere; rational functions, roots, exponentials, logarithms and trig functions are continuous wherever they’re defined.</p>' +
        '<p><b>Intermediate value theorem:</b> if $f$ is continuous on $[a, b]$ and $N$ is between $f(a)$ and $f(b),$ then $f(c) = N$ for some $c$ in $(a, b).$ In particular, if $f(a)$ and $f(b)$ have opposite signs, $f$ has a zero between $a$ and $b.$</p>'
      );
  }
  return '';
}
