// The pictures: graphs of functions with holes, jumps and vertical asymptotes, drawn as
// SVG with their labels laid over it as HTML (with $…$ math, set by KaTeX when the page
// renders), so the labels match the rest of the page.

const f1 = (n) => +n.toFixed(1);

// A picture w×h (in SVG units), shown at most maxw pixels wide.
// labels: [{ x, y, html, anchor: 'c' | 'l' | 'r', cls }]
export function figure({ w, h, svg, labels = [], maxw = w, cls = '', caption = '' }) {
  const lbl = labels
    .map((l) => `<span class="lbl ${l.anchor || 'c'} ${l.cls || ''}" style="left:${f1((l.x / w) * 100)}%;top:${f1((l.y / h) * 100)}%">${l.html}</span>`)
    .join('');
  return (
    `<figure class="fig ${cls}" style="max-width:${maxw}px">` +
    `<div class="fig-box" style="aspect-ratio:${w}/${h}"><svg viewBox="0 0 ${w} ${h}" aria-hidden="true">${svg}</svg>${lbl}</div>` +
    (caption ? `<figcaption>${caption}</figcaption>` : '') +
    `</figure>`
  );
}

export const CURVE = '#15803d';
const ASYM = '#dc2626';

// The graph of a function made of pieces (see graphs.js):
//   G       { pieces: [{ x0, x1, f }], dots: [{ x, y, open }], asymptotes: [x], xr: [lo, hi], yr: [lo, hi] }
//   mark    an x to mark with a dotted line (in the solution)
//   name    the function's name, beside the curve (default f)
export function limitGraph(G, { w = 440, maxw = 440, mark = null, caption = '', small = false } = {}) {
  const [xlo, xhi] = G.xr;
  const [ylo, yhi] = G.yr;
  const padX = 16;
  const padY = 12;
  const u = (w - 2 * padX) / (xhi - xlo);
  const h = Math.round((yhi - ylo) * u + 2 * padY);
  const X = (x) => padX + (x - xlo) * u;
  const Y = (y) => padY + (yhi - y) * u;
  const id = `clip-${w}-${h}`;
  let svg = `<defs><clipPath id="${id}"><rect x="${f1(X(xlo))}" y="${f1(Y(yhi))}" width="${f1((xhi - xlo) * u)}" height="${f1((yhi - ylo) * u)}"/></clipPath>` +
    `<marker id="gah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#64748b"/></marker></defs>`;
  // the grid at the integers, then the axes
  for (let i = Math.ceil(xlo); i <= xhi; i++) if (i) svg += `<line x1="${f1(X(i))}" y1="${f1(Y(yhi))}" x2="${f1(X(i))}" y2="${f1(Y(ylo))}" stroke="#e8edf3"/>`;
  for (let j = Math.ceil(ylo); j <= yhi; j++) if (j) svg += `<line x1="${f1(X(xlo))}" y1="${f1(Y(j))}" x2="${f1(X(xhi))}" y2="${f1(Y(j))}" stroke="#e8edf3"/>`;
  const ax = 'stroke="#64748b" stroke-width="1.2"';
  svg += `<line x1="${f1(X(xlo))}" y1="${f1(Y(0))}" x2="${f1(X(xhi) + 6)}" y2="${f1(Y(0))}" ${ax} marker-end="url(#gah)"/>`;
  svg += `<line x1="${f1(X(0))}" y1="${f1(Y(ylo))}" x2="${f1(X(0))}" y2="${f1(Y(yhi) - 6)}" ${ax} marker-end="url(#gah)"/>`;
  const labels = [
    { x: X(xhi) + 2, y: Y(0) - 10, html: '$x$', anchor: 'r', cls: 'small' },
    { x: X(0) + 8, y: Y(yhi) + 2, html: '$y$', anchor: 'l', cls: 'small' },
  ];
  const tick = small ? 'tick tiny' : 'tick';
  for (let i = Math.ceil(xlo); i <= xhi; i++) {
    if (!i || Math.abs(i - xlo) < 0.5 || Math.abs(i - xhi) < 0.5) continue;
    svg += `<line x1="${f1(X(i))}" y1="${f1(Y(0) - 3)}" x2="${f1(X(i))}" y2="${f1(Y(0) + 3)}" ${ax}/>`;
    labels.push({ x: X(i), y: Y(0) + 11, html: `$${i}$`, cls: tick });
  }
  for (let j = Math.ceil(ylo); j <= yhi; j++) {
    if (!j || Math.abs(j - ylo) < 0.4 || Math.abs(j - yhi) < 0.4) continue;
    svg += `<line x1="${f1(X(0) - 3)}" y1="${f1(Y(j))}" x2="${f1(X(0) + 3)}" y2="${f1(Y(j))}" ${ax}/>`;
    labels.push({ x: X(0) - 6, y: Y(j), html: `$${j}$`, anchor: 'r', cls: tick });
  }
  for (const a of G.asymptotes) svg += `<line x1="${f1(X(a))}" y1="${f1(Y(yhi))}" x2="${f1(X(a))}" y2="${f1(Y(ylo))}" stroke="${ASYM}" stroke-width="1.3" stroke-dasharray="6 5"/>`;
  if (mark !== null) svg += `<line x1="${f1(X(mark))}" y1="${f1(Y(yhi))}" x2="${f1(X(mark))}" y2="${f1(Y(ylo))}" stroke="#2563eb" stroke-width="1.4" stroke-dasharray="2 3"/>`;
  // the curve, in pieces, broken where it leaves the picture for good
  let d = '';
  for (const pc of G.pieces) {
    const n = Math.max(40, Math.round((pc.x1 - pc.x0) * 60));
    let pen = false;
    for (let k = 0; k <= n; k++) {
      // denser near the ends, where an asymptote may be
      const t = 0.5 - 0.5 * Math.cos((Math.PI * k) / n);
      const x = pc.x0 + (pc.x1 - pc.x0) * t;
      const y = pc.f(x);
      if (!Number.isFinite(y) || Math.abs(y) > 3 * (yhi - ylo)) {
        pen = false;
        continue;
      }
      d += `${pen ? 'L' : 'M'}${f1(X(x))} ${f1(Y(y))}`;
      pen = true;
    }
  }
  svg += `<path d="${d}" fill="none" stroke="${CURVE}" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round" clip-path="url(#${id})"/>`;
  for (const p of G.dots) {
    svg += p.open
      ? `<circle cx="${f1(X(p.x))}" cy="${f1(Y(p.y))}" r="4.6" fill="#fff" stroke="${CURVE}" stroke-width="2"/>`
      : `<circle cx="${f1(X(p.x))}" cy="${f1(Y(p.y))}" r="4.6" fill="${CURVE}"/>`;
  }
  return figure({ w, h, svg, labels, maxw, caption, cls: 'graph' });
}
