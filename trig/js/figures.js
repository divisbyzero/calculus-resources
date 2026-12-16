// The pictures: right triangles, the unit circle and the graphs of sin, cos and
// tan. Each is an SVG with its labels laid over it as HTML (with $…$ math, set by
// KaTeX when the page renders), so the labels match the rest of the page.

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

// A side length still to be found, circled as on the review sheet.
export const Q = '<span class="q">?</span>';

const unit = (x, y) => {
  const n = Math.hypot(x, y) || 1;
  return [x / n, y / n];
};

// The arc marking the angle at P between the rays toward A and B.
function arc(P, A, B, r) {
  const [ux, uy] = unit(A[0] - P[0], A[1] - P[1]);
  const [vx, vy] = unit(B[0] - P[0], B[1] - P[1]);
  const sweep = ux * vy - uy * vx > 0 ? 1 : 0;
  return `M${f1(P[0] + r * ux)} ${f1(P[1] + r * uy)} A${r} ${r} 0 0 ${sweep} ${f1(P[0] + r * vx)} ${f1(P[1] + r * vy)}`;
}

// A right triangle with horizontal and vertical legs.
//   h, v      the lengths of the horizontal and vertical legs (any units: the picture is scaled to fit)
//   corner    where the right angle is: 'bl', 'br', 'tl' or 'tr'
//   sides     labels (HTML) for the legs and the hypotenuse: { h, v, hyp }
//   angles    labels for the acute angles: { H, V } (H is at the end of the horizontal leg, V of the vertical one)
//   marks     which acute angles get an arc: ['H'], ['V'], or both (default: those with labels)
export function rightTriangle({ h, v, corner = 'br', sides = {}, angles = {}, marks, color = '#2563eb', w = 300, ht, pad = 36, maxw, caption, cls }) {
  // tall triangles get a taller picture, so they aren't squeezed
  if (!ht) ht = Math.round(Math.min(250, Math.max(150, 2 * pad + ((w - 2 * pad) * v) / h)));
  const sc = Math.min((w - 2 * pad) / h, (ht - 2 * pad) / v);
  const H = h * sc;
  const V = v * sc;
  const sx = corner.includes('r') ? -1 : 1; // from the right angle toward the end of the horizontal leg
  const sy = corner.includes('b') ? -1 : 1; // and toward the end of the vertical one (SVG y runs down)
  const R = [w / 2 - (sx * H) / 2, ht / 2 - (sy * V) / 2];
  const Hp = [R[0] + sx * H, R[1]];
  const Vp = [R[0], R[1] + sy * V];
  const C = [(R[0] + Hp[0] + Vp[0]) / 3, (R[1] + Hp[1] + Vp[1]) / 3];
  const m = Math.min(11, H / 5, V / 5);
  let svg = `<path d="M${f1(R[0])} ${f1(R[1])} L${f1(Hp[0])} ${f1(Hp[1])} L${f1(Vp[0])} ${f1(Vp[1])} Z" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round"/>`;
  svg += `<path d="M${f1(R[0] + sx * m)} ${f1(R[1])} L${f1(R[0] + sx * m)} ${f1(R[1] + sy * m)} L${f1(R[0])} ${f1(R[1] + sy * m)}" fill="none" stroke="${color}" stroke-width="1.3"/>`;
  const labels = [];
  const at = { H: Hp, V: Vp };
  const other = { H: Vp, V: Hp };
  for (const k of marks || Object.keys(angles)) {
    const P = at[k];
    const ra = Math.min(24, Math.hypot(H, V) / 6);
    svg += `<path d="${arc(P, R, other[k], ra)}" fill="none" stroke="#1e293b" stroke-width="1.2"/>`;
    if (angles[k]) {
      const [ux, uy] = unit(R[0] - P[0], R[1] - P[1]);
      const [vx, vy] = unit(other[k][0] - P[0], other[k][1] - P[1]);
      const [bx, by] = unit(ux + vx, uy + vy);
      // far enough along the bisector for the label to fit inside a narrow angle
      const half = Math.acos(Math.max(-1, Math.min(1, ux * vx + uy * vy))) / 2;
      // (but not past the far end of the shorter side beside it)
      const room = 0.75 * Math.min(Math.hypot(R[0] - P[0], R[1] - P[1]), Math.hypot(other[k][0] - P[0], other[k][1] - P[1]));
      const d = Math.min(ra + 4 + 9 / Math.max(Math.sin(half), 0.1), room);
      labels.push({ x: P[0] + d * bx, y: P[1] + d * by, html: angles[k], cls: 'angle' });
    }
  }
  // side labels: at the middle of each side, pushed straight out from it (perpendicular to the
  // side, away from the triangle) far enough that the whole label clears the line
  const side = (A, B, html) => {
    if (!html) return;
    const M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
    let [nx, ny] = unit(B[1] - A[1], A[0] - B[0]);
    if (nx * (M[0] - C[0]) + ny * (M[1] - C[1]) < 0) [nx, ny] = [-nx, -ny];
    labels.push({ x: M[0], y: M[1], html, n: [nx, ny] });
  };
  side(R, Hp, sides.h);
  side(R, Vp, sides.v);
  side(Hp, Vp, sides.hyp);
  return figure({ w, h: ht, svg, labels, maxw: maxw || w, caption, cls: `tri ${cls || ''}` });
}

// ---------- the unit circle ----------

const DEG = Math.PI / 180;

// The unit circle with the angle d (degrees) drawn, its point and, optionally, the
// triangle down to the x-axis and a label for the point.
export function unitCircle({ d, point = true, label = '', angleLabel = '', triangle = false, w = 280, maxw = 280, caption }) {
  const ht = w;
  const c = w / 2;
  const R = w * 0.33;
  const X = (x) => c + x * R;
  const Y = (y) => c - y * R;
  const ax = `stroke="#64748b" stroke-width="1.2"`;
  let svg = `<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#64748b"/></marker></defs>`;
  svg += `<line x1="${X(-1.3)}" y1="${c}" x2="${X(1.3)}" y2="${c}" ${ax} marker-start="url(#ah)" marker-end="url(#ah)"/>`;
  svg += `<line x1="${c}" y1="${Y(-1.3)}" x2="${c}" y2="${Y(1.3)}" ${ax} marker-start="url(#ah)" marker-end="url(#ah)"/>`;
  svg += `<circle cx="${c}" cy="${c}" r="${R}" fill="none" stroke="#2563eb" stroke-width="2"/>`;
  for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) svg += `<line x1="${X(x) - 3 * y}" y1="${Y(y) - 3 * x}" x2="${X(x) + 3 * y}" y2="${Y(y) + 3 * x}" ${ax}/>`;
  const labels = [
    { x: X(1.33), y: c + 1, html: '$x$', anchor: 'l', cls: 'small' },
    { x: c + 9, y: Y(1.36), html: '$y$', anchor: 'l', cls: 'small' },
    { x: X(1) + 9, y: c + 11, html: '$1$', cls: 'small' },
    { x: X(-1) - 14, y: c + 12, html: '$-1$', cls: 'small' },
    { x: c - 9, y: Y(1) - 11, html: '$1$', cls: 'small' },
    { x: c - 14, y: Y(-1) + 12, html: '$-1$', cls: 'small' },
  ];
  if (d !== undefined) {
    const t = d * DEG;
    const px = Math.cos(t);
    const py = Math.sin(t);
    if (triangle && Math.abs(px) > 1e-9 && Math.abs(py) > 1e-9) {
      svg += `<line x1="${f1(X(px))}" y1="${f1(Y(py))}" x2="${f1(X(px))}" y2="${c}" stroke="#dc2626" stroke-width="1.6" stroke-dasharray="4 3"/>`;
      svg += `<line x1="${c}" y1="${c}" x2="${f1(X(px))}" y2="${c}" stroke="#dc2626" stroke-width="2.4"/>`;
    }
    svg += `<line x1="${c}" y1="${c}" x2="${f1(X(px))}" y2="${f1(Y(py))}" stroke="#dc2626" stroke-width="2.2"/>`;
    // the angle, measured counterclockwise from the positive x-axis
    if (d > 0) {
      const ra = 20;
      const large = d > 180 ? 1 : 0;
      const end = d >= 360 ? 359.5 * DEG : t;
      svg += `<path d="M${c + ra} ${c} A${ra} ${ra} 0 ${large} 0 ${f1(c + ra * Math.cos(end))} ${f1(c - ra * Math.sin(end))}" fill="none" stroke="#1e293b" stroke-width="1.2"/>`;
      if (angleLabel) {
        const mid = (Math.min(d, 359.5) / 2) * DEG;
        const rl = d < 50 ? 44 : 36;
        labels.push({ x: c + rl * Math.cos(mid), y: c - rl * Math.sin(mid), html: angleLabel, cls: 'small angle' });
      }
    }
    if (point) svg += `<circle cx="${f1(X(px))}" cy="${f1(Y(py))}" r="4.5" fill="#1e293b"/>`;
    if (label) {
      const ox = Math.abs(px) < 1e-9 ? 0 : Math.sign(px);
      const oy = Math.abs(py) < 1e-9 ? 0 : Math.sign(py);
      const lx = X(px) + (ox ? 10 * ox : 0);
      const ly = Y(py) - (oy ? 14 * oy : -16);
      labels.push({ x: lx, y: ly, html: label, anchor: ox > 0 ? 'l' : ox < 0 ? 'r' : 'c', cls: 'point' });
    }
  }
  return figure({ w, h: ht, svg, labels, maxw, caption, cls: 'circle' });
}

// The signs of cos and sin in the four quadrants (as on the review sheet).
export function signsFigure({ w = 280, maxw = 280 } = {}) {
  const c = w / 2;
  const R = w * 0.26;
  let svg = `<line x1="${c - R * 1.75}" y1="${c}" x2="${c + R * 1.75}" y2="${c}" stroke="#64748b" stroke-width="1.2"/>`;
  svg += `<line x1="${c}" y1="${c - R * 1.75}" x2="${c}" y2="${c + R * 1.75}" stroke="#64748b" stroke-width="1.2"/>`;
  svg += `<circle cx="${c}" cy="${c}" r="${R}" fill="none" stroke="#2563eb" stroke-width="1.6"/>`;
  const q = R * 1.05;
  const box = (x, y, s, co) => ({ x: c + x * q, y: c - y * q, html: `<span class="signs">$\\sin\\theta ${s} 0$<br>$\\cos\\theta ${co} 0$</span>` });
  const labels = [box(1, 1, '>', '>'), box(-1, 1, '>', '<'), box(-1, -1, '<', '<'), box(1, -1, '<', '>')];
  return figure({ w, h: w, svg, labels, maxw, cls: 'signs-fig' });
}

// ---------- graphs ----------

const PI = Math.PI;
const FN = { sin: Math.sin, cos: Math.cos, tan: Math.tan };
// x-axis labels at multiples of π/2
const TICK_TEX = {
  '-4': '-2\\pi', '-3': '-\\frac{3\\pi}{2}', '-2': '-\\pi', '-1': '-\\frac{\\pi}{2}',
  1: '\\frac{\\pi}{2}', 2: '\\pi', 3: '\\frac{3\\pi}{2}', 4: '2\\pi',
};

// The graph of y = fn x for -2π ≤ x ≤ 2π.
//   ticks   'all' (every multiple of π/2) or 'few' (multiples of π)
//   at      a multiple k of π/2 to mark with a dashed line (for reading a value)
export function graph(fn, { w = 440, ht = 210, ticks = 'all', at = null, maxw = w, thumb = false, caption } = {}) {
  const padX = 16;
  const ymax = fn === 'tan' ? 3.3 : 1.55;
  const X = (x) => padX + ((x + 2 * PI) / (4 * PI)) * (w - 2 * padX);
  const Y = (y) => ht / 2 - (y / ymax) * (ht / 2 - 14);
  const ax = 'stroke="#64748b" stroke-width="1.1"';
  let svg = `<line x1="${padX - 8}" y1="${Y(0)}" x2="${w - padX + 8}" y2="${Y(0)}" ${ax}/><line x1="${X(0)}" y1="${ht - 4}" x2="${X(0)}" y2="4" ${ax}/>`;
  const labels = [];
  for (let k = -4; k <= 4; k++) {
    if (!k) continue;
    svg += `<line x1="${f1(X((k * PI) / 2))}" y1="${Y(0) - 3}" x2="${f1(X((k * PI) / 2))}" y2="${Y(0) + 3}" ${ax}/>`;
    if (ticks === 'all' || k % 2 === 0) labels.push({ x: X((k * PI) / 2), y: Y(0) + (thumb ? 12 : 15), html: `$${TICK_TEX[k]}$`, cls: 'tick' });
  }
  if (fn !== 'tan') {
    for (const y of [1, -1]) {
      svg += `<line x1="${X(0) - 3}" y1="${Y(y)}" x2="${X(0) + 3}" y2="${Y(y)}" ${ax}/>`;
      labels.push({ x: X(0) - 7, y: Y(y), html: `$${y}$`, anchor: 'r', cls: 'tick' });
    }
  } else {
    for (let k = -3; k <= 3; k += 2) {
      svg += `<line x1="${f1(X((k * PI) / 2))}" y1="4" x2="${f1(X((k * PI) / 2))}" y2="${ht - 4}" stroke="#dc2626" stroke-width="1.2" stroke-dasharray="5 4"/>`;
    }
  }
  if (at !== null) {
    const x = (at * PI) / 2;
    const y = FN[fn](x);
    svg += `<line x1="${f1(X(x))}" y1="4" x2="${f1(X(x))}" y2="${ht - 4}" stroke="#0f766e" stroke-width="1.4" stroke-dasharray="2 3"/>`;
    if (Math.abs(y) < 50) svg += `<circle cx="${f1(X(x))}" cy="${f1(Y(Math.abs(y) < 1e-9 ? 0 : y))}" r="4" fill="#0f766e"/>`;
  }
  // the curve, in pieces between the asymptotes
  let d = '';
  let pen = false;
  const n = 480;
  for (let i = 0; i <= n; i++) {
    const x = -2 * PI + (4 * PI * i) / n;
    const y = FN[fn](x);
    if (!Number.isFinite(y) || Math.abs(y) > ymax * 1.05 || (fn === 'tan' && Math.abs(Math.cos(x)) < 1e-3)) {
      pen = false;
      continue;
    }
    d += `${pen ? 'L' : 'M'}${f1(X(x))} ${f1(Y(y))}`;
    pen = true;
  }
  svg += `<path d="${d}" fill="none" stroke="#2563eb" stroke-width="2.2" stroke-linejoin="round"/>`;
  return figure({ w, h: ht, svg, labels, maxw, caption, cls: `graph${thumb ? ' thumb' : ''}` });
}
