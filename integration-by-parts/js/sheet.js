// The sheet of derivatives and integrals that students are given, for the side panel.
// The same file is in derivatives/, u-substitution/ and integration-by-parts/: change all three.
//
// Each section is { title, rules: [LaTeX] }; a rule may be { tex, key } so that a page can
// leave it out (the derivatives page hides the product, quotient and chain rules until asked).

export const DERIVATIVES = [
  {
    title: 'General derivative rules',
    rules: [
      '\\frac{d}{dx}(c) = 0',
      "\\frac{d}{dx}(cf(x)) = cf'(x)",
      "\\frac{d}{dx}(f(x) \\pm g(x)) = f'(x) \\pm g'(x)",
      { key: 'product', tex: "\\frac{d}{dx}(f(x)g(x)) = f(x)g'(x) + f'(x)g(x)" },
      { key: 'quotient', tex: "\\frac{d}{dx}\\left(\\frac{f(x)}{g(x)}\\right) = \\frac{g(x)f'(x) - f(x)g'(x)}{g(x)^2}" },
      { key: 'chain', tex: "\\frac{d}{dx}f(g(x)) = f'(g(x))\\,g'(x)" },
      '\\frac{d}{dx}(x^n) = nx^{n-1}',
    ],
  },
  {
    title: 'Exponential and logarithmic derivatives',
    rules: [
      '\\frac{d}{dx}(e^x) = e^x',
      '\\frac{d}{dx}(a^x) = a^x \\ln a',
      '\\frac{d}{dx}(\\ln |x|) = \\frac{1}{x}',
      '\\frac{d}{dx}(\\log_a x) = \\frac{1}{x \\ln a}',
    ],
  },
  {
    title: 'Trigonometric and inverse trigonometric derivatives',
    rules: [
      '\\frac{d}{dx}(\\sin x) = \\cos x',
      '\\frac{d}{dx}(\\cos x) = -\\sin x',
      '\\frac{d}{dx}(\\tan x) = \\sec^2 x',
      '\\frac{d}{dx}(\\sec x) = \\sec x \\tan x',
      '\\frac{d}{dx}(\\csc x) = -\\csc x \\cot x',
      '\\frac{d}{dx}(\\cot x) = -\\csc^2 x',
      '\\frac{d}{dx}\\left(\\sin^{-1} x\\right) = \\frac{1}{\\sqrt{1 - x^2}}',
      '\\frac{d}{dx}\\left(\\cos^{-1} x\\right) = -\\frac{1}{\\sqrt{1 - x^2}}',
      '\\frac{d}{dx}\\left(\\tan^{-1} x\\right) = \\frac{1}{1 + x^2}',
    ],
  },
];

export const INTEGRALS = [
  {
    title: 'Basic integral rules',
    rules: [
      // (on two lines: on one it is wider than the side panel)
      '\\begin{aligned} &\\textstyle \\int (f(u) \\pm g(u))\\,du \\\\ &\\textstyle \\quad = \\int f(u)\\,du \\pm \\int g(u)\\,du \\end{aligned}',
      '\\int cf(u)\\,du = c\\int f(u)\\,du',
      '\\int u\\,dv = uv - \\int v\\,du',
      '\\int u^n\\,du = \\frac{1}{n + 1}u^{n+1} + C \\quad (n \\ne -1)',
      '\\int \\frac{1}{u}\\,du = \\ln |u| + C',
    ],
  },
  {
    title: 'Exponential integrals',
    rules: ['\\int e^u\\,du = e^u + C', '\\int a^u\\,du = \\frac{a^u}{\\ln a} + C'],
  },
  {
    title: 'Trigonometric integrals',
    rules: [
      '\\int \\sin u\\,du = -\\cos u + C',
      '\\int \\cos u\\,du = \\sin u + C',
      '\\int \\sec^2 u\\,du = \\tan u + C',
      '\\int \\sec u \\tan u\\,du = \\sec u + C',
      '\\int \\csc u \\cot u\\,du = -\\csc u + C',
      '\\int \\csc^2 u\\,du = -\\cot u + C',
    ],
  },
  {
    title: 'Inverse trigonometric integrals',
    rules: [
      '\\int \\frac{1}{\\sqrt{a^2 - u^2}}\\,du = \\sin^{-1}\\left(\\frac{u}{a}\\right) + C',
      '\\int \\frac{1}{a^2 + u^2}\\,du = \\frac{1}{a}\\tan^{-1}\\left(\\frac{u}{a}\\right) + C',
    ],
  },
];

// The sections as HTML. tex(latex) renders one rule; hide is a set of keys to leave out.
export function sheetHtml(sections, tex, hide = new Set()) {
  return sections
    .map((s) => {
      const rules = s.rules.map((r) => (typeof r === 'string' ? { tex: r } : r)).filter((r) => !hide.has(r.key));
      // (n ≠ −1) goes on its own, in small type, so the rule itself stays short
      const one = (t) => {
        const note = ' \\quad (n \\ne -1)';
        const main = t.endsWith(note) ? t.slice(0, -note.length) : t;
        return `<div class="rule">${tex(main)}${main !== t ? '<span class="rule-note">(n ≠ −1)</span>' : ''}</div>`;
      };
      return `<div class="sheet-section"><div class="sheet-title">${s.title}</div>${rules.map((r) => one(r.tex)).join('')}</div>`;
    })
    .join('');
}
