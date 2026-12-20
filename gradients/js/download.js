// Saving a problem for a page on paper: the map as an SVG file, and the questions as a LaTeX file.
import { W, H } from './field.js';
import { baseMap, mark } from './draw.js';

const NS = 'http://www.w3.org/2000/svg';
const LOOK = ['fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin'];
const TYPE = ['font-family', 'font-size', 'font-weight', 'font-style', 'text-anchor'];

// The map with the three points and the vectors. Everything about its look is written on the shapes themselves,
// since drawing programs read little CSS. The white edge of each letter is a copy behind it.
export function mapSvg(p) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('width', W);
  svg.setAttribute('height', H);
  svg.innerHTML = baseMap(p, false) + p.marks.map((m) => mark(m, false)).join('');
  const host = document.createElement('div');
  host.className = 'map-host';
  host.style.cssText = `position:absolute;left:-9999px;top:0;width:${W}px`;
  host.append(svg);
  document.body.append(host);
  const shapes = [...svg.querySelectorAll('path, rect, circle, text')];
  const looks = shapes.map((el) => {
    const css = getComputedStyle(el);
    return (el.tagName === 'text' ? [...LOOK, ...TYPE] : LOOK).map((k) => [k, css.getPropertyValue(k).replace(/(\d)px/g, '$1')]);
  });
  shapes.forEach((el, i) => {
    for (const [k, v] of looks[i]) el.setAttribute(k, v);
    if (el.tagName !== 'text') return;
    el.setAttribute('font-family', el.getAttribute('font-family').includes('Times') ? 'Times New Roman, Times, serif' : 'Helvetica, Arial, sans-serif');
    if (el.getAttribute('stroke') !== 'none') el.before(el.cloneNode(true));
    for (const k of LOOK.slice(2)) el.removeAttribute(k);
  });
  for (const el of svg.querySelectorAll('[class]')) el.removeAttribute('class');
  host.remove();
  svg.setAttribute('xmlns', NS);
  return `<?xml version="1.0" encoding="UTF-8"?>\n${new XMLSerializer().serializeToString(svg)}\n`;
}

// Text as LaTeX, from HTML with $…$.
const latex = (html) =>
  html
    .split(/(\$[^$]+\$)/)
    .map((s) => (s[0] === '$' ? s : s.replace(/<b>(.*?)<\/b>/g, '\\textbf{$1}').replace(/<i>(.*?)<\/i>/g, '\\emph{$1}').replace(/’/g, "'").replace(/“/g, '``').replace(/”/g, "''").replace(/[%&#]/g, '\\$&')))
    .join('');

// The questions in the same order as on the page, and short answers that are left out until asked for.
export function questionsTex(p, code, url) {
  return String.raw`% Gradients and Contour Maps, problem ${code}
% ${url}
%
% The map: download the SVG file from the same page and convert it to ${code}-map.pdf
% (for example with Inkscape or Illustrator) in the folder with this file.
% The answers: change \answersfalse to \answerstrue.

\documentclass[11pt]{article}
\usepackage[margin=0.9in]{geometry}
\usepackage{amsmath, graphicx, enumitem}
\newif\ifanswers
\answersfalse
\newcommand{\answer}[1]{\ifanswers\par\emph{Answer.} #1\fi}
\begin{document}

\noindent
${latex(p.intro)}

\begin{center}
  \IfFileExists{${code}-map.pdf}{\includegraphics[width=0.85\textwidth]{${code}-map.pdf}}{\fbox{\parbox[c][3in]{0.8\textwidth}{\centering The map: \texttt{${code}-map.pdf}}}}
\end{center}

\begin{enumerate}[label=(\alph*)]
${p.parts.map((q) => `  \\item ${latex(q.print ?? q.ask)}\n    \\answer{${latex(q.key)}}`).join('\n')}
\end{enumerate}

\end{document}
`;
}

export function save(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  a.download = name;
  a.style.display = 'none';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 40000);
}
