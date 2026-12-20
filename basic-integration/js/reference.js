// The reference for each topic, for the side panel, shown when the student asks for it.
import { RULES } from './terms.js';

const D = (t) => `$$${t}$$`;

export const REF_TITLE = {
  indefinite: 'Indefinite integrals and antiderivatives',
  initial: 'Initial value problems',
  concepts: 'Understanding integrals',
  evaluate: 'The Fundamental Theorem, version 2',
  ftc1: 'The Fundamental Theorem, version 1',
  motion: 'Net change and motion',
};

// What the reference holds, for the reminder in the last hint.
export const REF_WHAT = {
  indefinite: 'the basic integrals, and ways to rewrite an integrand',
  initial: 'the method, and the basic integrals',
  concepts: 'signed area, the properties of integrals, and how a function and its antiderivatives are related',
  evaluate: 'the theorem, and the basic integrals',
  ftc1: 'the theorem, with and without the chain rule',
  motion: 'displacement, distance and net change, and the basic integrals',
};

const section = (title, keys) => `<div class="sheet-section"><div class="sheet-title">${title}</div>${keys.map((k) => `<div class="rule">$\\displaystyle ${RULES[k].replace(/ \\;\\; \(n \\ne -1\)/, '')}$${k === 'pow' ? '<span class="rule-note">(n ≠ −1)</span>' : ''}</div>`).join('')}</div>`;

// The rules for the inverse trig functions and for other bases appear when their switch is on.
const sheet = (flags) =>
  `<div class="rules">${section('Powers', ['const', 'pow', 'recip'])}${section('Exponentials', flags.bases ? ['exp', 'base'] : ['exp'])}` +
  `${section('Trigonometric functions', ['sin', 'cos', 'sec2', 'csc2', 'sectan', 'csccot'])}${flags.inv ? section('Inverse trigonometric functions', ['atan', 'asin']) : ''}</div>`;

const LINEAR = '<p>Constants come out in front, and sums can be integrated term by term:</p>' + D('\\int kf(x)\\,dx = k\\int f(x)\\,dx') + D('\\begin{aligned} &\\textstyle\\int (f(x) \\pm g(x))\\,dx \\\\ &\\textstyle\\quad = \\int f(x)\\,dx \\pm \\int g(x)\\,dx \\end{aligned}');
const FTC2 = '<p>If $F$ is any antiderivative of $f$ (so $F\' = f$), and $f$ is continuous on $[a, b],$ then</p>' + D('\\int_a^b f(x)\\,dx = F(b) - F(a)');

export function referenceHtml(ref, flags = {}) {
  switch (ref) {
    case 'indefinite':
      return (
        '<p>$F$ is an <b>antiderivative</b> of $f$ if $F\'(x) = f(x).$ The <b>indefinite integral</b> is all of them, the <b>most general antiderivative</b>:</p>' +
        D('\\int f(x)\\,dx = F(x) + C') +
        '<p class="ref-note">These all ask for the same thing: find $\\int f(x)\\,dx;$ find the most general antiderivative of $f;$ find all the functions $y$ with $\\frac{dy}{dx} = f(x).$ And $y\',$ $\\frac{dy}{dx},$ $F\'(x)$ and $\\frac{dF}{dx}$ are all ways to write a derivative.</p>' +
        sheet(flags) +
        LINEAR +
        '<p><b>If no rule fits,</b> rewrite the integrand. There is no product rule or quotient rule for integrals, so turn the integrand into a sum first.</p>' +
        '<ul class="ref-steps"><li><b>Roots and fractions</b> as powers: $\\sqrt[n]{x^m} = x^{m/n},$ $\\frac{1}{x^n} = x^{-n}.$</li><li><b>Products:</b> multiply out.</li><li><b>Fractions with one term on the bottom:</b> divide each term, $\\frac{a + b}{c} = \\frac{a}{c} + \\frac{b}{c}.$</li><li><b>Other fractions:</b> factor and cancel.</li><li><b>Trig functions:</b> use identities.</li></ul>' +
        D('\\begin{aligned} \\tan^2 x &= \\sec^2 x - 1 \\\\ \\cot^2 x &= \\csc^2 x - 1 \\\\ \\sin 2x &= 2\\sin x\\cos x \\end{aligned}') +
        '<ul class="ref-steps"><li><b>Exponentials:</b> $a^{x + k} = a^k a^x,$ $\\frac{a^x}{a^y} = a^{x - y}$' + (flags.bases ? ', $a^x b^x = (ab)^x$' : '') + '.</li></ul>'
      );
    case 'initial':
      return '<ol class="ref-steps"><li>Integrate $f\'(x),$ with $+\\,C.$</li><li>Plug in the given point, and solve for $C.$</li><li>Write $f(x)$ with that value of $C.$</li></ol><p class="ref-note">If you’re given $f\'\'(x),$ do this twice, finding each constant as you go.</p>' + sheet(flags);
    case 'concepts':
      return (
        '<p>$\\displaystyle\\int_a^b f(x)\\,dx$ is the <b>signed area</b> between the graph of $f$ and the $x$-axis: area above the axis counts as positive, and area below it as negative.</p>' +
        D('\\begin{aligned} \\text{triangle} &: \\tfrac{1}{2}bh \\\\ \\text{trapezoid} &: \\tfrac{1}{2}(b_1 + b_2)h \\\\ \\text{semicircle} &: \\tfrac{1}{2}\\pi r^2 \\end{aligned}') +
        '<p class="ref-note">$\\displaystyle\\int_a^b |f(x)|\\,dx$ counts all the area as positive.</p>' +
        '<p><b>Properties of definite integrals</b></p>' +
        D('\\int_a^b kf(x)\\,dx = k\\int_a^b f(x)\\,dx') +
        D('\\begin{aligned} &\\textstyle\\int_a^b (f(x) \\pm g(x))\\,dx \\\\ &\\textstyle\\quad = \\int_a^b f(x)\\,dx \\pm \\int_a^b g(x)\\,dx \\end{aligned}') +
        D('\\begin{aligned} &\\textstyle\\int_a^c f(x)\\,dx \\\\ &\\textstyle\\quad = \\int_a^b f(x)\\,dx + \\int_b^c f(x)\\,dx \\end{aligned}') +
        D('\\int_b^a f(x)\\,dx = -\\int_a^b f(x)\\,dx') +
        D('\\int_a^a f(x)\\,dx = 0') +
        D('\\int_a^b k\\,dx = k(b - a)') +
        '<p><b>Antiderivatives</b></p><p>$F$ is an antiderivative of $f$ if $F\'(x) = f(x).$ Then on an interval, every antiderivative of $f$ is $F(x) + C$ for some constant $C,$ and</p>' +
        D('\\int f(x)\\,dx = F(x) + C') +
        D('\\int_a^b f(x)\\,dx = F(b) - F(a)') +
        '<p>Differentiating undoes integrating. Integrating undoes differentiating, up to a constant:</p>' +
        D('\\begin{aligned} \\frac{d}{dx}\\int f(x)\\,dx &= f(x) \\\\ \\int F\'(x)\\,dx &= F(x) + C \\end{aligned}') +
        '<p class="ref-note">Constant multiples and sums work the same way for indefinite integrals as for definite ones.</p>'
      );
    case 'evaluate':
      return FTC2 + '<p class="ref-note">Upper limit minus lower limit. The constant $C$ would cancel, so leave it out.</p>' + sheet(flags);
    case 'ftc1':
      return (
        '<p>If $g$ is continuous, then</p>' +
        D('\\frac{d}{dx}\\int_a^x g(t)\\,dt = g(x)') +
        '<p>With a function of $x$ as the upper limit, use the chain rule too:</p>' +
        D("\\frac{d}{dx}\\int_a^{u(x)} g(t)\\,dt = g(u(x)) \\cdot u'(x)") +
        '<p class="ref-note">If $x$ is in the lower limit, reverse the limits first, which changes the sign.</p>'
      );
    case 'motion':
      return (
        '<p>The integral of a rate of change is the net change:</p>' +
        D("\\int_a^b F'(t)\\,dt = F(b) - F(a)") +
        '<p>For a particle with velocity $v(t){:}$</p>' +
        D('\\begin{aligned} \\text{displacement} &= \\int_a^b v(t)\\,dt \\\\ \\text{total distance} &= \\int_a^b |v(t)|\\,dt \\end{aligned}') +
        '<p class="ref-note">For the distance, find where $v(t) = 0,$ integrate on each piece, and add the absolute values.</p>' +
        sheet(flags)
      );
    default:
      return '';
  }
}
