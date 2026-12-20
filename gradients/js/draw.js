// Drawing a map as SVG. The map is always 700 × 430 units; on a phone (big) the type and the marks are
// drawn larger, since the whole map is smaller.
import { W, H } from './field.js';
import { STATES, OUTLINE } from './us.js';
import { SIZES, VECTOR, ARROW } from './problems.js';

const f1 = (v) => v.toFixed(1);
const mix = (stops, t) => {
  let i = 1;
  while (i < stops.length - 1 && stops[i][0] < t) i++;
  const [[a, A], [b, B]] = [stops[i - 1], stops[i]];
  const k = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return `rgb(${A.map((x, j) => Math.round(x + k * (B[j] - x))).join(',')})`;
};

// ---------- the colors: the map generator's styles, and a soft one for temperatures (by the temperature itself) ----------

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const rgb = (c) => `rgb(${c.map((x) => Math.round(Math.min(255, Math.max(0, x)))).join(',')})`;
const SOFT = [[10, [196, 181, 230]], [28, [170, 190, 236]], [42, [165, 214, 236]], [54, [176, 226, 205]], [64, [214, 236, 178]], [74, [252, 240, 170]], [84, [253, 211, 146]], [95, [247, 172, 133]], [110, [228, 134, 134]]];
// a smooth curve through the colors (a uniform cubic B-spline, as d3.interpolateRgbBasis)
const basis = (colors) => {
  const c = colors.map(hex);
  const n = c.length - 1;
  return (t) => {
    const k = Math.min(n - 1, Math.max(0, Math.floor(t * n)));
    const u = Math.min(1, Math.max(0, t)) * n - k;
    return rgb(c[k].map((b, i) => {
      const [d, a, e] = [c[k + 1][i], k > 0 ? c[k - 1][i] : 2 * b - c[k + 1][i], k < n - 1 ? c[k + 2][i] : 2 * c[k + 1][i] - b];
      return ((1 - 3 * u + 3 * u * u - u ** 3) * a + (4 - 6 * u * u + 3 * u ** 3) * b + (1 + 3 * u + 3 * u * u - 3 * u ** 3) * d + u ** 3 * e) / 6;
    }));
  };
};
const between = (a, b) => (t) => mix([[0, hex(a)], [1, hex(b)]], t);
// the land by its height, from green lowlands to brown and pale summits; and the water by its depth
const TINT = basis(['#9dc68a', '#c8dc9c', '#ebe3a9', '#e2c591', '#c89f6f', '#a97f58', '#eee8df']);
const DEPTH = between('#dcf0f8', '#5f95c4');
const WATER = between('#bcdcee', '#3f77a8');
// the land around the water of a depth map: gentle shades, from the shore up
const LAND = { green: between('#e6eed5', '#aec68f'), brown: between('#f2e8d2', '#cfb48c') };
// the Turbo rainbow (d3.interpolateTurbo)
const turbo = (t) => [
  34.61 + t * (1172.33 - t * (10793.56 - t * (33300.12 - t * (38394.49 - t * 14825.05)))),
  23.31 + t * (557.33 + t * (1225.33 - t * (3574.96 - t * (1073.77 + t * 707.56)))),
  27.2 + t * (3211.1 - t * (15327.97 - t * (27814 - t * (22569.18 - t * 6838.66)))),
];
// The colors of the bands between the contours, from the lowest up: the generator lays a thin coat of the
// rainbow over everything above each contour.
function rainbow({ levels, lo, hi }) {
  const out = [];
  let c = [255, 255, 255];
  for (const l of [{ level: lo }, ...levels]) {
    const coat = turbo((l.level - lo) / (hi - lo));
    c = c.map((x, i) => 0.78 * x + 0.22 * Math.min(255, Math.max(0, coat[i])));
    out.push(rgb(c));
  }
  return out;
}

// the lines and the numbers
const LINES = {
  temp: { minor: '#334155', index: '#334155', label: '#1e293b', halo: '#fff' },
  classic: { minor: '#b98457', index: '#7b4a22', label: '#7b4a22', halo: '#f7f2e4' },
  tint: { minor: '#6f4e2e', index: '#4a2f17', label: '#3d2613', halo: '#f6f2e7' },
  depth: { minor: '#3b6e98', index: '#1c466e', label: '#1c466e', halo: '#e8f4fa' },
  water: { minor: '#4d85b3', index: '#2f6a98', label: '#1f5580', halo: '#e3f1f8', river: '#3a78ad' },
  shaded: { minor: '#2b608c', index: '#174a74', label: '#123f65', halo: '#e3f1f8', river: '#3a78ad' },
};

const ringPath = (rings) => rings.map((r) => `M${r.map((p) => `${f1(p[0])} ${f1(p[1])}`).join('L')}Z`).join('');
const linePath = (l) => `M${l.pts.map((p) => `${f1(p[0])} ${f1(p[1])}`).join('L')}`;

export const arrow = (x, y, dx, dy, cls, w = 3, big = false) => {
  // a shaft and a head, sized by the width, so that arrows of any length look alike
  const l = Math.hypot(dx, dy) || 1;
  const [ux, uy] = [dx / l, dy / l];
  const h = Math.min(l * 0.6, (big ? 4.6 : 4.2) * w);
  const [bx, by] = [x + dx - h * ux, y + dy - h * uy];
  return `<g class="vec ${cls}"><path d="M${f1(x)} ${f1(y)}L${f1(bx + ux)} ${f1(by + uy)}" stroke-width="${w}" fill="none"/><path class="head" d="M${f1(x + dx)} ${f1(y + dy)}L${f1(bx - uy * h * 0.48)} ${f1(by + ux * h * 0.48)}L${f1(bx + uy * h * 0.48)} ${f1(by - ux * h * 0.48)}Z"/></g>`;
};

const region = (rings, fill) => `<path d="${ringPath(rings)}" fill="${fill}" fill-rule="evenodd"/>`;

// The colors under the lines.
function background({ map, F, look }) {
  const { levels: L, lo, hi } = map;
  const [style] = look.split(' ');
  const rect = (fill) => `<rect width="${W}" height="${H}" fill="${fill}"/>`;
  if (style === 'classic') return rect('#f7f2e4');
  if (F.depth) {
    // the colors go on past the shore, but the contours don't
    const land = (v) => LAND[style](Math.min(1, v / lo));
    return rect(land(lo)) + map.land.map((l) => region(l.rings, land(Math.min(0, l.level + F.step / 4)))).join('') + L.map((l) => region(l.rings, DEPTH(l.level / hi))).join('');
  }
  const bands = style === 'rainbow' ? rainbow(map) : [lo - F.step / 2, ...L.map((l) => l.level)].map((v) => (style === 'soft' ? mix(SOFT, v + F.step / 2) : TINT((v - lo) / (hi - lo))));
  return rect(bands[0]) + L.map((l, i) => region(l.rings, bands[i + 1])).join('');
}

// The water of the lakes, shaded by depth or not, and the rivers.
function lakes({ map, water, look }, big, river) {
  let out = water.rivers.map((r) => `<path d="${linePath(r)}" fill="none" stroke="${river}" stroke-width="${f1(r.width * (big ? 1.25 : 1))}" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
  out += region(water.shore.rings, WATER(0));
  if (look.endsWith('shaded')) {
    const deepest = Math.max(...water.lakes.map((l) => l.maxDepth));
    const under = map.levels.flatMap((l) => l.lines.filter((n) => n.under));
    // (each lake by itself, since the lakes are at different levels; from the shore to the bottom)
    for (const lake of new Set(under.map((l) => l.under))) {
      const here = under.filter((l) => l.under === lake);
      for (const t of [...new Set(here.map((l) => l.level))].sort((a, b) => b - a)) out += region(here.filter((l) => l.level === t).map((l) => l.pts), WATER((0.75 * (lake - t)) / deepest));
    }
  }
  return out;
}

// The map without the parts that change (marks, answers): colors, outlines, contours, numbers, axes.
export function baseMap(p, big) {
  const { map, kind, F, water, look } = p;
  const temp = kind === 'temp';
  const fs = SIZES[big ? 'big' : 'normal'];
  const L = map.levels;
  const ink = LINES[temp ? 'temp' : F.depth ? 'depth' : look.split(' ')[0]];
  const wet = LINES[look.endsWith('shaded') ? 'shaded' : 'water'];
  const inkOf = (line) => (line.under ? wet : ink);
  let out = background(p);
  if (water) out += lakes(p, big, wet.river);
  // the United States stands out from the land and sea around it, which is a little darker
  if (temp) out += `<path class="abroad" fill-rule="evenodd" d="M0 0H${W}V${H}H0Z${OUTLINE}"/><path class="states" d="${STATES}"/><path class="outline" d="${OUTLINE}"/>`;
  const bold = temp ? 1.5 : 1.9;
  const width = (l) => (F.depth && l.level === 0 ? 2.4 : l.index ? (F.depth ? 1.5 : bold) : temp ? 0.8 : 0.9) * (big ? 1.25 : 1);
  for (const l of L) {
    for (const under of [false, true]) {
      const lines = l.lines.filter((n) => !!n.under === under);
      const c = under ? wet : ink;
      if (lines.length) out += `<path class="contour" d="${lines.map(linePath).join('')}" stroke="${l.index ? c.index : c.minor}" stroke-width="${width(l)}"/>`;
    }
  }
  if (water) out += `<path class="contour" d="${water.shore.lines.map(linePath).join('')}" stroke="${wet.index}" stroke-width="${big ? 1.9 : 1.5}"/>`;
  for (const l of map.labels[big ? 'big' : 'normal']) out += `<text class="level" transform="translate(${f1(l.x)} ${f1(l.y)}) rotate(${l.angle.toFixed(0)})" dy="${f1(fs * 0.35)}" font-size="${fs}" fill="${inkOf(l.line).label}" stroke="${inkOf(l.line).halo}">${l.level}</text>`;
  // the axes, in the lower left corner
  const [ox, oy, s] = [20, H - 20, big ? 38 : 34];
  out += `<g class="axes"><rect x="5" y="${H - (big ? 78 : 68)}" width="${big ? 74 : 64}" height="${big ? 73 : 63}" rx="7"/>${arrow(ox, oy, s, 0, 'axis', 1.6)}${arrow(ox, oy, 0, -s, 'axis', 1.6)}<text x="${ox + s + (big ? 9 : 7)}" y="${oy + 4}" font-size="${big ? 23 : 15}">x</text><text x="${ox - 1}" y="${oy - s - 3}" font-size="${big ? 23 : 15}">y</text></g>`;
  return `${out}<rect class="frame" x="0.5" y="0.5" width="${W - 1}" height="${H - 1}"/>`;
}

// A named point, with its vectors. Its letter goes on the side away from them.
export function mark(m, big, { vectors = true, button = false } = {}) {
  const fs = big ? 27 : 19;
  const vs = vectors ? m.vectors || [] : [];
  let [sx, sy] = [0.75, -0.75];
  if (vs.length) {
    // the direction with the most room around it
    let best = -2;
    for (let i = 0; i < 16; i++) {
      const [x, y] = [Math.cos((i * Math.PI) / 8), Math.sin((i * Math.PI) / 8)];
      const room = -Math.max(...vs.map(([, d]) => d[0] * x + d[1] * y));
      if (room > best) [best, sx, sy] = [room, x, y];
    }
  }
  const off = fs * 0.82;
  let out = '';
  for (const [name, d] of vs) {
    const [tx, ty] = [m.x + d[0] * (VECTOR + fs * 0.72), m.y + d[1] * (VECTOR + fs * 0.72)];
    out += arrow(m.x, m.y, VECTOR * d[0], VECTOR * d[1], 'unit', big ? 4 : 3, big);
    out += `<text class="vname" x="${f1(tx)}" y="${f1(ty + fs * 0.3)}" font-size="${fs}">${name}</text><path class="over" d="M${f1(tx - fs * 0.3)} ${f1(ty - fs * 0.42)}h${f1(fs * 0.56)}m${f1(-fs * 0.16)} ${f1(-fs * 0.12)}l${f1(fs * 0.18)} ${f1(fs * 0.12)}l${f1(-fs * 0.18)} ${f1(fs * 0.12)}"/>`;
  }
  out += `<circle class="dot" cx="${f1(m.x)}" cy="${f1(m.y)}" r="${big ? 7 : 5}"/><text class="pname" x="${f1(m.x + sx * off)}" y="${f1(m.y + sy * off + fs * 0.35)}" font-size="${fs}">${m.id}</text>`;
  return button ? `<g class="pick" data-id="${m.id}" tabindex="0" role="button" aria-label="${m.id}"><circle class="halo" cx="${f1(m.x)}" cy="${f1(m.y)}" r="${big ? 32 : 24}"/>${out}</g>` : `<g class="mark">${out}</g>`;
}

// A short dashed line along the level curve at a point.
const tangent = (m, big, l = 58) => `<path class="tangent" stroke-width="${big ? 3.4 : 2.4}" d="M${f1(m.x + (l * m.fy) / m.g)} ${f1(m.y - (l * m.fx) / m.g)}L${f1(m.x - (l * m.fy) / m.g)} ${f1(m.y + (l * m.fx) / m.g)}"/>`;

// The points that answer a question about maxima, minima or saddle points: all that the contours show,
// and the one that the student found.
export const answers = (p, part, hit = null) => p.map.crit.filter((c) => c.type === part.want && (c.seen || c === hit));

// The answer to a part, drawn on the map once it's done.
export function solutionMarks(p, part, big, hit = null) {
  const w = big ? 4.2 : 3.2;
  const grad = (m, l) => arrow(m.x, m.y, (l * m.fx) / m.g, (l * m.fy) / m.g, 'answer', w, big);
  if (part.zero) {
    const { at: m } = part;
    const [dx, dy] = [(-ARROW * m.fy) / m.g, (ARROW * m.fx) / m.g];
    return arrow(m.x, m.y, dy * 0.6, -dx * 0.6, 'answer down', w * 0.8, big) + arrow(m.x, m.y, dx, dy, 'answer', w, big) + arrow(m.x, m.y, -dx, -dy, 'answer', w, big);
  }
  if (part.type === 'arrow') return tangent(part.at, big, 75) + grad(part.at, ARROW);
  if (part.type === 'steeper') {
    const top = Math.max(part.a.g, part.b.g);
    return [part.a, part.b].map((m) => grad(m, (80 * m.g) / top)).join('');
  }
  if (part.type === 'sign') {
    const extra = part.vec ? '' : arrow(part.at.x, part.at.y, VECTOR * part.dir[0], VECTOR * part.dir[1], 'unit', big ? 4 : 3, big);
    return tangent(part.at, big) + grad(part.at, 58) + extra;
  }
  return answers(p, part, hit)
    .map((c) => {
      const r = big ? 10 : 7;
      if (c.type !== 'saddle') return starAt(c.x, c.y, big, 'answer');
      const along = (a, cls, out) => [0, Math.PI].map((t) => {
        const [x, y] = [Math.cos(a + t), Math.sin(a + t)];
        return arrow(c.x + 12 * x, c.y + 12 * y, 30 * x * out, 30 * y * out, cls, w * 0.8, big);
      }).join('');
      return along(c.up, 'answer', 1) + along(c.up + Math.PI / 2, 'answer down', 1) + `<rect class="box answer" x="${f1(c.x - r)}" y="${f1(c.y - r)}" width="${2 * r}" height="${2 * r}"/>`;
    })
    .join('');
}

// What the student places: a star for a maximum or minimum and a box for a saddle.
export function starAt(x, y, big, cls) {
  const R = big ? 17 : 12;
  const pts = Array.from({ length: 10 }, (_, i) => {
    const [a, r] = [-Math.PI / 2 + (i * Math.PI) / 5, i % 2 ? R * 0.42 : R];
    return `${f1(x + r * Math.cos(a))},${f1(y + r * Math.sin(a))}`;
  });
  return `<polygon class="star ${cls}" points="${pts.join(' ')}"/>`;
}
export const boxAt = (x, y, big, cls) => {
  const r = big ? 11 : 8;
  return `<rect class="box ${cls}" x="${f1(x - r)}" y="${f1(y - r)}" width="${2 * r}" height="${2 * r}"/>`;
};
