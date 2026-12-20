// The reference for each kind of problem, for the side panel, shown when the student
// asks for it.

const D = (t) => `$$${t}$$`;

export const REF_TITLE = {
  local: 'The second derivatives test',
  abs: 'Absolute extrema',
};

// What the reference holds, for the reminder in the last hint.
export const REF_WHAT = {
  local: 'the definition of a critical point and the second derivatives test',
  abs: 'the extreme value theorem and the list of candidates to check',
};

export function referenceHtml(ref) {
  switch (ref) {
    case 'local':
      return (
        '<p><b>Critical points.</b> $(a, b)$ is a critical point of $f$ if $f_x(a, b) = 0$ and $f_y(a, b) = 0$ (or one of them doesn’t exist). A local maximum or minimum inside the domain can happen only at a critical point.</p>' +
        '<p class="ref-note">The partial derivatives of $f$ are written $f_x$ or $\\frac{\\partial f}{\\partial x},$ and $f_{xx}$ or $\\frac{\\partial^2 f}{\\partial x^2},$ and $f_{xy}$ or $\\frac{\\partial^2 f}{\\partial y\\,\\partial x}.$ If $z = f(x, y),$ they are also $z_x$ and $\\frac{\\partial z}{\\partial x}.$</p>' +
        '<p><b>The second derivatives test.</b> At a critical point $(a, b),$ let</p>' +
        D('D = f_{xx}(a, b)\\,f_{yy}(a, b) - \\bigl(f_{xy}(a, b)\\bigr)^2.') +
        '<ul class="ref-list">' +
        '<li>$D > 0$ and $f_{xx}(a, b) > 0{:}$ a <b>local minimum</b>.</li>' +
        '<li>$D > 0$ and $f_{xx}(a, b) < 0{:}$ a <b>local maximum</b>.</li>' +
        '<li>$D < 0{:}$ a <b>saddle point</b>.</li>' +
        '<li>$D = 0{:}$ the test is <b>inconclusive</b>.</li>' +
        '</ul>' +
        '<p class="ref-note">$D$ is the determinant of $\\begin{bmatrix} f_{xx} & f_{xy} \\\\ f_{xy} & f_{yy} \\end{bmatrix}.$ When $D > 0,$ $f_{xx}$ and $f_{yy}$ have the same sign, so either one tells max from min.</p>'
      );
    case 'abs':
      return (
        '<p><b>The extreme value theorem.</b> If $f$ is continuous on a closed and bounded region $R,$ then $f$ has an absolute maximum value and an absolute minimum value on $R.$</p>' +
        '<p><b>Where to look.</b> Each one happens at one of these candidates:</p>' +
        '<ol class="ref-list">' +
        '<li>the critical points of $f$ <b>inside</b> $R;$</li>' +
        "<li>on each piece of the <b>boundary</b>: write $f$ as a function $g$ of one variable, and take the points where $g' = 0$ (strictly between the ends of the piece);</li>" +
        '<li>the <b>corners</b> of $R,$ where the pieces of the boundary meet (the ends of each piece).</li>' +
        '</ol>' +
        '<p>Evaluate $f$ at every candidate. The largest value is the absolute maximum, and the smallest is the absolute minimum.</p>' +
        '<p class="ref-note">On a piece like $y = 2$ for $0 \\le x \\le 3,$ $g(x) = f(x, 2).$ On a curve like $y = x^2,$ $g(x) = f(x, x^2).$ You don’t need the second derivatives test here: comparing the values decides.</p>'
      );
    default:
      return '';
  }
}
