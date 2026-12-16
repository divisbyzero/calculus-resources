// The pictures: a closed and bounded region in the plane, with its boundary in numbered
// pieces and, once a problem is done, its candidate points. An SVG with its labels laid
// over it as HTML (with $…$ math, set by KaTeX when the page renders).
import { qval } from './q.js';
import { unum, uderiv } from './poly.js';

const f1 = (n) => +n.toFixed(1);

// A picture w×h (in SVG units), shown at most maxw pixels wide.
// labels: [{ x, y, html, anchor: 'c' | 'l' | 'r', cls, n }]
//   n: [nx, ny], for a label beside a line: (x, y) is a point on the line and n the unit normal
//   pointing to the side the label belongs on. The page then moves the label out along n until
//   its whole box clears the line (it can only measure the box once the math is set).
export function figure({ w, h, svg, labels = [], maxw = w, cls = '', caption = '' }) {
  const lbl = labels
    .map((l) => {
      const n = l.n ? ` data-nx="${l.n[0].toFixed(3)}" data-ny="${l.n[1].toFixed(3)}"` : '';
      return `<span class="lbl ${l.n ? 'c beside' : l.anchor || 'c'} ${l.cls || ''}"${n} style="left:${f1((l.x / w) * 100)}%;top:${f1((l.y / h) * 100)}%">${l.html}</span>`;
    })
    .join('');
  return (
    `<figure class="fig ${cls}" style="max-width:${maxw}px">` +
    `<div class="fig-box" style="aspect-ratio:${w}/${h}"><svg viewBox="0 0 ${w} ${h}" aria-hidden="true">${svg}</svg>${lbl}</div>` +
    (caption ? `<figcaption>${caption}</figcaption>` : '') +
    `</figure>`
  );
}

const PIECE_COLORS = ['#2563eb', '#c2410c', '#0f766e', '#7c3aed'];

// The region R: its pieces [{ X, Y, lo, hi, reverse }] (the curve t ↦ (X(t), Y(t)) for lo ≤ t ≤ hi,
// in order around R; reverse: it runs from hi to lo), and its corners [[x, y]] (fractions).
//   points  [{ x, y, kind: 'max' | 'min' | 'both' | 'other' }] to mark (numbers)
//   avoid   [{ x, y }]: where the numbers of the pieces shouldn't go (the candidates, marked once solved)
export function regionFigure(R, { points = [], avoid = points, numbered = true, w = 340, maxw = 340 } = {}) {
  const samples = R.pieces.map((pc) => {
    const lo = qval(pc.lo);
    const hi = qval(pc.hi);
    const n = 48;
    const pts = Array.from({ length: n + 1 }, (_, k) => {
      const t = lo + ((hi - lo) * k) / n;
      return [unum(pc.X, t), unum(pc.Y, t)];
    });
    return pc.reverse ? pts.reverse() : pts;
  });
  const all = samples.flat();
  let x0 = Math.min(...all.map((p) => p[0]), 0);
  let x1 = Math.max(...all.map((p) => p[0]), 0);
  let y0 = Math.min(...all.map((p) => p[1]), 0);
  let y1 = Math.max(...all.map((p) => p[1]), 0);
  const padU = 0.6;
  x0 -= padU;
  x1 += padU;
  y0 -= padU;
  y1 += padU;
  const pad = 26;
  const sc = Math.min((w - 2 * pad) / (x1 - x0), 260 / (y1 - y0));
  const h = Math.round((y1 - y0) * sc + 2 * pad);
  const W = Math.round((x1 - x0) * sc + 2 * pad);
  const ox = (w - W) / 2;
  const X = (x) => ox + pad + (x - x0) * sc;
  const Y = (y) => pad + (y1 - y) * sc;
  const ax = 'stroke="#94a3b8" stroke-width="1.2"';
  let svg = `<defs><marker id="rah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#94a3b8"/></marker></defs>`;
  // grid at the integers, then the axes
  const step = x1 - x0 > 12 || y1 - y0 > 12 ? 2 : 1;
  for (let i = Math.ceil(x0); i <= x1; i++) if (i % step === 0 && i !== 0) svg += `<line x1="${f1(X(i))}" y1="${f1(Y(y0))}" x2="${f1(X(i))}" y2="${f1(Y(y1))}" stroke="#eef2f7"/>`;
  for (let j = Math.ceil(y0); j <= y1; j++) if (j % step === 0 && j !== 0) svg += `<line x1="${f1(X(x0))}" y1="${f1(Y(j))}" x2="${f1(X(x1))}" y2="${f1(Y(j))}" stroke="#eef2f7"/>`;
  svg += `<line x1="${f1(X(x0))}" y1="${f1(Y(0))}" x2="${f1(X(x1))}" y2="${f1(Y(0))}" ${ax} marker-end="url(#rah)"/>`;
  svg += `<line x1="${f1(X(0))}" y1="${f1(Y(y0))}" x2="${f1(X(0))}" y2="${f1(Y(y1))}" ${ax} marker-end="url(#rah)"/>`;
  const labels = [
    { x: X(x1) - 2, y: Y(0) + 12, html: '$x$', cls: 'small', anchor: 'r' },
    { x: X(0) + 8, y: Y(y1) + 6, html: '$y$', cls: 'small', anchor: 'l' },
  ];
  // tick labels at the integers the region reaches (not 0)
  const tx = new Set();
  const ty = new Set();
  const ext = [[Math.min(...all.map((p) => p[0])), 0], [Math.max(...all.map((p) => p[0])), 0], [0, Math.min(...all.map((p) => p[1]))], [0, Math.max(...all.map((p) => p[1]))]];
  for (const [x, y] of [...R.corners.map(([a, b]) => [qval(a), qval(b)]), ...ext.map(([a, b]) => [Math.round(a * 1e9) / 1e9, Math.round(b * 1e9) / 1e9])]) {
    if (Number.isInteger(x) && x !== 0) tx.add(x);
    if (Number.isInteger(y) && y !== 0) ty.add(y);
  }
  for (const x of tx) {
    svg += `<line x1="${f1(X(x))}" y1="${f1(Y(0) - 3)}" x2="${f1(X(x))}" y2="${f1(Y(0) + 3)}" ${ax}/>`;
    labels.push({ x: X(x), y: Y(0) + 12, html: `$${x}$`, cls: 'tick' });
  }
  for (const y of ty) {
    svg += `<line x1="${f1(X(0) - 3)}" y1="${f1(Y(y))}" x2="${f1(X(0) + 3)}" y2="${f1(Y(y))}" ${ax}/>`;
    labels.push({ x: X(0) - 9, y: Y(y), html: `$${y}$`, cls: 'tick', anchor: 'r' });
  }
  // the region, filled
  const outline = samples.map((s, i) => s.slice(i ? 1 : 0).map(([x, y]) => `${f1(X(x))} ${f1(Y(y))}`).join(' L')).join(' L');
  svg += `<path d="M${outline} Z" fill="#fde68a" fill-opacity="0.55" stroke="none"/>`;
  // each piece, in its own color, and its number beside it, outside R
  const cx = all.reduce((s, p) => s + p[0], 0) / all.length;
  const cy = all.reduce((s, p) => s + p[1], 0) / all.length;
  R.pieces.forEach((pc, i) => {
    const s = samples[i];
    const color = numbered ? PIECE_COLORS[i % PIECE_COLORS.length] : '#92400e';
    svg += `<path d="M${s.map(([x, y]) => `${f1(X(x))} ${f1(Y(y))}`).join(' L')}" fill="none" stroke="${color}" stroke-width="2.4" stroke-linejoin="round"/>`;
    if (!numbered) return;
    // the number goes at the middle of the piece, or a third of the way along if a candidate is there
    const lo = qval(pc.lo);
    const hi = qval(pc.hi);
    const room = (t) => Math.min(Infinity, ...avoid.map((p) => Math.hypot(X(unum(pc.X, t)) - X(p.x), Y(unum(pc.Y, t)) - Y(p.y))));
    const tm = [0.5, 0.3, 0.7].map((u) => lo + (hi - lo) * u).reduce((best, t) => (room(best) >= 30 || room(best) >= room(t) ? best : t));
    const mx = unum(pc.X, tm);
    const my = unum(pc.Y, tm);
    const dx = unum(uderiv(pc.X), tm);
    const dy = unum(uderiv(pc.Y), tm);
    // the normal in screen coordinates (y down), pointing away from the middle of R
    let n = [dy, dx];
    const len = Math.hypot(n[0], n[1]) || 1;
    n = [n[0] / len, n[1] / len];
    if (n[0] * (mx - cx) - n[1] * (my - cy) < 0) n = [-n[0], -n[1]];
    labels.push({ x: X(mx), y: Y(my), html: `<span class="piece-num" style="--c:${color}">${i + 1}</span>`, n });
  });
  // the corners
  for (const [a, b] of R.corners) svg += `<circle cx="${f1(X(qval(a)))}" cy="${f1(Y(qval(b)))}" r="3.6" fill="#1e293b"/>`;
  // the candidates, once the problem is done
  for (const p of points) {
    const fill = p.kind === 'max' ? '#dc2626' : p.kind === 'min' ? '#2563eb' : p.kind === 'both' ? '#7c3aed' : '#475569';
    svg += `<circle cx="${f1(X(p.x))}" cy="${f1(Y(p.y))}" r="${p.kind === 'other' ? 4 : 6}" fill="${fill}" stroke="#fff" stroke-width="1.5"/>`;
    if (p.kind !== 'other') labels.push({ x: X(p.x) + 9, y: Y(p.y) - 11, html: p.kind === 'max' ? 'max' : p.kind === 'min' ? 'min' : 'max, min', cls: `extreme ${p.kind}`, anchor: 'l' });
  }
  return figure({ w, h, svg, labels, maxw, cls: 'region' });
}
