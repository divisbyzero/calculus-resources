// 2D pictures (SVG) of traces, drawn on the axes of the two variables left
// in the plane axis = k: one trace (under the 3D graph), or a family of
// traces for several values of k (the "From its traces" questions).
import { slice, classify, traceSegments, pointOf, PLANE_AXES } from './conics.js';

const NS = 'http://www.w3.org/2000/svg';

// Blue, light (small k) to dark (large k): an ordinal ramp whose lightest
// step still stands out from the white background.
const RAMP4 = ['#84b9f3', '#338ced', '#1b64be', '#0e3d7e'];
const RAMP5 = ['#84b9f3', '#519ced', '#257de0', '#1b64be', '#0e3d7e'];

const minus = (t) => String(t).replace('-', '−');

// Draws grid, axes, ticks and labels; returns helpers for drawing on it.
function setup(svg, axis, L, { size = 240, pad = 22, ticks = [-L, -L / 2, L / 2, L] } = {}) {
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
  const tk = el('g', { class: 'ticks' });
  for (const i of ticks) {
    el('text', { x: sx(i), y: sy(0) + 14, 'text-anchor': 'middle' }, tk).textContent = minus(i);
    el('text', { x: sx(0) - 5, y: sy(i) + 4, 'text-anchor': 'end' }, tk).textContent = minus(i);
  }
  el('text', { class: 'axis-label', x: sx(R) - 2, y: sy(0) - 7, 'text-anchor': 'end' }).textContent = hName;
  el('text', { class: 'axis-label', x: sx(0) + 7, y: sy(R) + 12 }).textContent = vName;

  // Draws the trace in the plane axis = k; returns its kind.
  const curve = (coefs, k, attrs = {}, title = '') => {
    const con = slice(coefs, axis, k);
    const cls = classify(con);
    let mark = null;
    if (cls === 'point') {
      const [h, v] = pointOf(con);
      mark = el('circle', { class: 'trace-dot', cx: sx(h), cy: sy(v), r: 4.5, ...attrs });
    } else if (cls === 'plane') {
      mark = el('rect', { class: 'trace-fill', x: sx(-R), y: sy(R), width: sx(R) - sx(-R), height: sy(-R) - sy(R), ...attrs });
    } else {
      const d = traceSegments(con, R, 201)
        .map(([h0, v0, h1, v1]) => `M${sx(h0).toFixed(1)} ${sy(v0).toFixed(1)}L${sx(h1).toFixed(1)} ${sy(v1).toFixed(1)}`)
        .join('');
      if (d) mark = el('path', { class: 'trace-curve', d, ...attrs });
    }
    if (mark && title) el('title', {}, mark).textContent = title;
    return cls;
  };
  return { curve };
}

export function drawTrace(svg, coefs, axis, k, L) {
  return setup(svg, axis, L).curve(coefs, k);
}

// The traces in the planes axis = k for a few values of k, each in its own
// shade, with a legend (HTML, returned) naming the planes and listing the
// values of k that give no trace. When the traces for k and -k are the same
// (no first-power term in that variable) we use k = 0, ±1, ±2, ±3.
export function drawFamily(svg, coefs, axis, L) {
  if (!+coefs[axis + '1'] && !+coefs[axis + '2']) {
    // the variable is missing (a cylinder or plane): every k gives the same trace
    const { curve } = setup(svg, axis, L, { pad: 18, ticks: [-L, L] });
    const cls = curve(coefs, 0, { style: `--c:${RAMP4[2]}` }, `${axis} = any k`);
    if (cls === 'none') return '<span class="legend-none">No trace for any <i>k</i></span>';
    return `<span class="legend-item"><span class="swatch" style="background:${RAMP4[2]}"></span>every <i>k</i> (all the same)</span>`;
  }
  const symmetric = !+coefs[axis + '1'];
  const ks = symmetric ? [0, 1, 2, 3] : [-2, -1, 0, 1, 2];
  const ramp = symmetric ? RAMP4 : RAMP5;
  const { curve } = setup(svg, axis, L, { pad: 18, ticks: [-L, L] });
  const name = (k) => `<i>${axis}</i> = ${symmetric && k ? '±' : ''}${minus(k)}`;
  const shown = [];
  const none = [];
  // draw the largest |k| first so the small, light curves stay on top
  [...ks].reverse().forEach((k, j) => {
    const i = ks.length - 1 - j;
    const label = `${axis} = ${symmetric && k ? '±' : ''}${minus(k)}`;
    const cls = curve(coefs, k, { style: `--c:${ramp[i]}` }, label);
    if (cls === 'none') none.unshift(k);
    else shown.unshift({ k, color: ramp[i], cls });
  });
  const items = shown.map(
    ({ k, color, cls }) =>
      `<span class="legend-item"><span class="swatch${cls === 'point' ? ' dot' : ''}" style="background:${color}"></span>${name(k)}${cls === 'point' ? ' (a point)' : cls === 'plane' ? ' (the whole plane)' : ''}</span>`,
  );
  const noneText = none.length ? `<span class="legend-none">No trace: ${none.map(name).join(', ')}</span>` : '';
  return items.join('') + noneText;
}
