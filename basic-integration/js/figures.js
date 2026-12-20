// The graph for "Areas from a graph": line segments and semicircles on a grid, drawn as SVG with
// the labels laid over it as HTML (with $…$ math, set by KaTeX when the page renders).
const f1 = (n) => +n.toFixed(1);

// A picture w×h (in SVG units), shown at most maxw pixels wide.
// labels: [{ x, y, html, anchor: 'c' | 'l' | 'r', cls }]
export function figure({ w, h, svg, labels = [], maxw = w, cls = '', alt = '' }) {
  const lbl = labels
    .map((l) => `<span class="lbl ${l.anchor || 'c'} ${l.cls || ''}" style="left:${f1((l.x / w) * 100)}%;top:${f1((l.y / h) * 100)}%">${l.html}</span>`)
    .join('');
  return (
    `<figure class="fig ${cls}" style="max-width:${maxw}px"><div class="fig-box" style="aspect-ratio:${w}/${h}">` +
    `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${alt}">${svg}</svg>${lbl}</div></figure>`
  );
}

const CURVE = '#a21caf';
const UP = '#2563eb';
const DOWN = '#c2410c';

// The graph of regions (see gen-concepts.js): [{ x0, x1, sign, path: [[x, y], …], area: { tex } }].
// shade: color the regions and label them with their areas (in the solution).
export function regionGraph(regions, { shade = false } = {}) {
  const xlo = Math.min(0, regions[0].x0) - 0.6;
  const xhi = Math.max(0, regions[regions.length - 1].x1) + 0.7;
  const ys = regions.flatMap((g) => g.path.map((p) => p[1]));
  const ylo = Math.min(-1, ...ys) - 0.6;
  const yhi = Math.max(1, ...ys) + 0.7;
  const w = 480;
  const u = Math.min((w - 24) / (xhi - xlo), 52);
  const W = Math.round((xhi - xlo) * u + 24);
  const h = Math.round((yhi - ylo) * u + 20);
  const X = (x) => 12 + (x - xlo) * u;
  const Y = (y) => 10 + (yhi - y) * u;
  const at = ([x, y]) => `${f1(X(x))} ${f1(Y(y))}`;
  let svg = `<defs><marker id="gah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#64748b"/></marker></defs>`;
  if (shade) for (const g of regions) svg += `<path d="M${at([g.x0, 0])}L${g.path.map(at).join('L')}L${at([g.x1, 0])}Z" fill="${g.sign > 0 ? UP : DOWN}" fill-opacity="0.16"/>`;
  for (let i = Math.ceil(xlo); i <= xhi; i++) if (i) svg += `<line x1="${f1(X(i))}" y1="${f1(Y(yhi))}" x2="${f1(X(i))}" y2="${f1(Y(ylo))}" stroke="#e2e8f0"/>`;
  for (let j = Math.ceil(ylo); j <= yhi; j++) if (j) svg += `<line x1="${f1(X(xlo))}" y1="${f1(Y(j))}" x2="${f1(X(xhi))}" y2="${f1(Y(j))}" stroke="#e2e8f0"/>`;
  const ax = 'stroke="#64748b" stroke-width="1.2"';
  svg += `<line x1="${f1(X(xlo))}" y1="${f1(Y(0))}" x2="${f1(X(xhi) + 6)}" y2="${f1(Y(0))}" ${ax} marker-end="url(#gah)"/>`;
  svg += `<line x1="${f1(X(0))}" y1="${f1(Y(ylo))}" x2="${f1(X(0))}" y2="${f1(Y(yhi) - 5)}" ${ax} marker-end="url(#gah)"/>`;
  const labels = [
    { x: X(xhi) + 4, y: Y(0) - 11, html: '$x$', anchor: 'r', cls: 'small' },
    { x: X(0) + 8, y: Y(yhi) + 2, html: '$y$', anchor: 'l', cls: 'small' },
  ];
  // tick labels on the side of the axis away from the graph
  const signAt = (x) => regions.find((g) => x > g.x0 && x < g.x1)?.sign ?? 1;
  for (let i = Math.ceil(xlo); i <= xhi - 0.4; i++) {
    if (!i) continue;
    svg += `<line x1="${f1(X(i))}" y1="${f1(Y(0) - 3)}" x2="${f1(X(i))}" y2="${f1(Y(0) + 3)}" ${ax}/>`;
    labels.push({ x: X(i), y: Y(0) + (signAt(i) < 0 ? -11 : 12), html: `$${i}$`, cls: 'tick' });
  }
  for (let j = Math.ceil(ylo); j <= yhi - 0.4; j++) {
    if (!j) continue;
    svg += `<line x1="${f1(X(0) - 3)}" y1="${f1(Y(j))}" x2="${f1(X(0) + 3)}" y2="${f1(Y(j))}" ${ax}/>`;
    labels.push({ x: X(0) - 6, y: Y(j), html: `$${j}$`, anchor: 'r', cls: 'tick' });
  }
  svg += `<path d="M${regions.flatMap((g) => g.path).map(at).join('L')}" fill="none" stroke="${CURVE}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>`;
  if (shade) for (const g of regions) labels.push({ x: X(g.cx), y: Y(g.cy), html: `$${g.area.tex}$`, cls: 'area' });
  const alt = `The graph of f: ${regions.map((g) => `from x = ${g.x0} to ${g.x1}, ${g.words}`).join('; ')}`;
  return figure({ w: W, h, svg, labels, maxw: W, cls: 'graph', alt });
}
