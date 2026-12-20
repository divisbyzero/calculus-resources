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
// Soft colors, so that black lines, numbers and vectors stand out: by the temperature itself, as on a
// weather map, or by the height within the map.
const TEMP = [[10, [196, 181, 230]], [28, [170, 190, 236]], [42, [165, 214, 236]], [54, [176, 226, 205]], [64, [214, 236, 178]], [74, [252, 240, 170]], [84, [253, 211, 146]], [95, [247, 172, 133]], [110, [228, 134, 134]]];
const TOPO = [[0, [226, 238, 214]], [0.35, [243, 242, 220]], [0.7, [245, 230, 205]], [1, [236, 214, 192]]];

const DEPTH = [[0, [220, 240, 248]], [0.5, [165, 203, 229]], [1, [112, 163, 208]]];
const LAND = 'rgb(239,230,207)';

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

// The map without the parts that change (marks, answers): colors, outlines, contours, numbers, axes.
export function baseMap(p, big) {
  const { map, kind, F } = p;
  const temp = kind === 'temp';
  const color = (v) => (temp ? mix(TEMP, v) : F.depth ? (v < 0 ? LAND : mix(DEPTH, v / map.hi)) : mix(TOPO, (v - map.lo) / (map.hi - map.lo)));
  const fs = SIZES[big ? 'big' : 'normal'];
  const L = map.levels;
  // (topographic maps are tinted from one index contour to the next)
  const tinted = L.filter((l) => l.index || F.depth);
  const band = F.step * (F.depth ? 1 : F.every);
  let out = `<rect width="${W}" height="${H}" fill="${color((tinted[0]?.level ?? map.lo) - band / 2)}"/>`;
  for (const l of tinted) out += `<path d="${ringPath(l.rings)}" fill="${color(l.level + band / 2)}" fill-rule="evenodd"/>`;
  // the United States stands out from the land and sea around it, which is a little darker
  if (temp) out += `<path class="abroad" fill-rule="evenodd" d="M0 0H${W}V${H}H0Z${OUTLINE}"/><path class="states" d="${STATES}"/><path class="outline" d="${OUTLINE}"/>`;
  const bold = temp ? 1.5 : 1.9;
  const look = F.depth ? 'depth' : kind;
  const width = (l) => (F.depth && l.level === 0 ? 2.4 : l.index ? (F.depth ? 1.5 : bold) : 0.8);
  for (const l of L) out += `<path class="contour ${look}" d="${l.lines.map(linePath).join('')}" stroke-width="${width(l) * (big ? 1.25 : 1)}"/>`;
  for (const l of map.labels[big ? 'big' : 'normal']) out += `<text class="level ${look}" transform="translate(${f1(l.x)} ${f1(l.y)}) rotate(${l.angle.toFixed(0)})" dy="${f1(fs * 0.35)}" font-size="${fs}">${l.level}</text>`;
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
