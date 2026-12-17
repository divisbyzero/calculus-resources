// The reference for each topic, for the side panel: what the review sheet says,
// shown when the student asks for it.
import { refTriangle, ROLES, TRI_NAME } from './problems.js';
import { radTex, cosSin, ACUTE, QUADRANTAL } from './angles.js';
import { tex as xt } from './exact.js';
import { signsFigure, graph } from './figures.js';

const D = (t) => `$$${t}$$`;
const ratio = (f) => `\\${f}\\theta = \\frac{\\text{${ROLES[f][0]}}}{\\text{${ROLES[f][1]}}}`;

export const REF_TITLE = {
  angles: 'Radians and degrees',
  soh: 'Trigonometric functions',
  triangles: 'Reference triangles',
  circle: 'The unit circle',
  graphs: 'The graphs',
  identities: 'Basic identities',
};

// What the reference holds, for the reminder in the last hint.
export const REF_WHAT = {
  angles: 'the conversion formulas and a table of angles',
  soh: 'all six ratios',
  triangles: 'both reference triangles',
  circle: 'a table of the unit circle and the signs in each quadrant',
  graphs: 'the three graphs',
  identities: 'the basic identities',
};

export function referenceHtml(ref, flags = {}) {
  switch (ref) {
    case 'angles':
      return (
        '<p>If $d$ is the measure of an angle in degrees and $r$ is its measure in radians, then</p>' +
        D('r = \\frac{\\pi}{180}\\,d \\qquad d = \\frac{180}{\\pi}\\,r') +
        `<table class="ref-table"><thead><tr><th>Degrees</th><th>Radians</th></tr></thead><tbody>${[0, 30, 45, 60, 90, 180, 360]
          .map((d) => `<tr><td>$${d}^\\circ$</td><td>$${radTex(d)}$</td></tr>`)
          .join('')}</tbody></table>`
      );
    case 'soh':
      return (
        D(`\\begin{aligned} ${['sin', 'cos', 'tan'].map(ratio).join(' \\\\[0.4em] ')} \\end{aligned}`) +
        '<p class="ref-note">Popular mnemonic: “Some Old Horse Caught Another Horse Taking Oats Away.”</p>' +
        D('\\begin{aligned} \\csc\\theta &= \\frac{1}{\\sin\\theta} = \\frac{\\text{hypotenuse}}{\\text{opposite}} \\\\[0.4em] \\sec\\theta &= \\frac{1}{\\cos\\theta} = \\frac{\\text{hypotenuse}}{\\text{adjacent}} \\\\[0.4em] \\cot\\theta &= \\frac{1}{\\tan\\theta} = \\frac{\\text{adjacent}}{\\text{opposite}} \\end{aligned}')
      );
    case 'triangles':
      return (
        `<div class="ref-figs">${refTriangle(45, true, { maxw: 200 })}${refTriangle(30, true, { maxw: 240 })}</div>` +
        `<p class="ref-note">To find the sides of a ${TRI_NAME[30]} or ${TRI_NAME[45]} triangle from one side:</p>` +
        '<ol class="ref-steps"><li>Identify the reference triangle to use.</li>' +
        '<li>Find the constant of proportionality, $k{:}$ the known side of your triangle divided by the corresponding side of the reference triangle.</li>' +
        '<li>Multiply every side of the reference triangle by $k.$</li></ol>'
      );
    case 'circle': {
      const rows = [...[0], ...ACUTE, ...QUADRANTAL.slice(1)]
        .map((d) => {
          const [c, s] = cosSin(d);
          return `<tr><td>$${radTex(d)}$</td><td>$${d}^\\circ$</td><td>$${xt(c)}$</td><td>$${xt(s)}$</td></tr>`;
        })
        .join('');
      return (
        '<p>The point on the unit circle at the angle $\\theta$ is $(\\cos\\theta, \\sin\\theta).$</p>' +
        `<table class="ref-table"><thead><tr><th colspan="2">$\\theta$</th><th>$\\cos\\theta$</th><th>$\\sin\\theta$</th></tr></thead><tbody>${rows}</tbody></table>` +
        signsFigure({ w: 260, maxw: 240 }) +
        (flags.all
          ? '<p class="ref-note">For an angle in another quadrant, use its reference angle (the acute angle it makes with the $x$-axis), with the signs for its quadrant.</p>'
          : '')
      );
    }
    case 'graphs':
      return ['sin', 'cos', 'tan'].map((f) => graph(f, { w: 300, ht: 150, ticks: 'few', thumb: true, maxw: 290, caption: `$y = \\${f} x$` })).join('');
    case 'identities':
      return (
        D(
          '\\begin{aligned} \\tan\\theta &= \\frac{\\sin\\theta}{\\cos\\theta} & \\csc\\theta &= \\frac{1}{\\sin\\theta} \\\\[0.5em] ' +
            '\\cot\\theta &= \\frac{1}{\\tan\\theta} = \\frac{\\cos\\theta}{\\sin\\theta} & \\sec\\theta &= \\frac{1}{\\cos\\theta} \\end{aligned}'
        ) +
        D('\\sin^2\\theta + \\cos^2\\theta = 1') +
        D('\\begin{aligned} \\sin(-\\theta) &= -\\sin\\theta \\\\ \\cos(-\\theta) &= \\cos\\theta \\\\ \\tan(-\\theta) &= -\\tan\\theta \\end{aligned}')
      );
  }
  return '';
}
