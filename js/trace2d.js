// A 2D picture (SVG) of a trace: the curve in the plane axis = k, drawn on
// the axes of the two remaining variables.
import { slice, classify, traceSegments, pointOf, PLANE_AXES } from './conics.js';

const NS = 'http://www.w3.org/2000/svg';

export function drawTrace(svg, coefs, axis, k, L) {
  const size = 240;
  const pad = 22;
  const R = L * 1.25; // as far as the surfaces reach
  const sx = (h) => pad + ((h + R) / (2 * R)) * (size - 2 * pad);
  const sy = (v) => size - pad - ((v + R) / (2 * R)) * (size - 2 * pad);
  const [hName, vName] = PLANE_AXES[axis];
  svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
  svg.replaceChildren();
  const el = (tag, attrs, parent = svg) => {
    const e = document.createElementNS(NS, tag);
    for (const [a, v] of Object.entries(attrs)) e.setAttribute(a, v);
    parent.appendChild(e);
    return e;
  };
  const grid = el('g', { class: 'grid' });
  for (let i = -L; i <= L; i++) {
    if (!i) continue;
    el('line', { x1: sx(i), y1: sy(-R), x2: sx(i), y2: sy(R) }, grid);
    el('line', { x1: sx(-R), y1: sy(i), x2: sx(R), y2: sy(i) }, grid);
  }
  const axes = el('g', { class: 'axes' });
  el('line', { x1: sx(-R), y1: sy(0), x2: sx(R), y2: sy(0) }, axes);
  el('line', { x1: sx(0), y1: sy(-R), x2: sx(0), y2: sy(R) }, axes);
  const ticks = el('g', { class: 'ticks' });
  for (const i of [-L, -L / 2, L / 2, L]) {
    el('text', { x: sx(i), y: sy(0) + 14, 'text-anchor': 'middle' }, ticks).textContent = String(i).replace('-', '−');
    el('text', { x: sx(0) - 5, y: sy(i) + 4, 'text-anchor': 'end' }, ticks).textContent = String(i).replace('-', '−');
  }
  el('text', { class: 'axis-label', x: sx(R) - 2, y: sy(0) - 7, 'text-anchor': 'end' }).textContent = hName;
  el('text', { class: 'axis-label', x: sx(0) + 7, y: sy(R) + 12 }).textContent = vName;

  const con = slice(coefs, axis, k);
  const cls = classify(con);
  if (cls === 'point') {
    const [h, v] = pointOf(con);
    el('circle', { class: 'trace-dot', cx: sx(h), cy: sy(v), r: 4.5 });
  } else {
    const segs = traceSegments(con, R, 201);
    const d = segs
      .map(([h0, v0, h1, v1]) => `M${sx(h0).toFixed(1)} ${sy(v0).toFixed(1)}L${sx(h1).toFixed(1)} ${sy(v1).toFixed(1)}`)
      .join('');
    if (d) el('path', { class: 'trace-curve', d });
  }
  return cls;
}
