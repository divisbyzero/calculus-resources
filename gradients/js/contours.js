// The contours of a field, traced by marching squares, and the places for their labels.
import { W, H, inCorner, inside } from './field.js';

// A grid over the map, S the size of its squares.
export const gridOf = (S) => ({ S, nx: W / S + 1, ny: H / S + 1 });
const GRID = gridOf(5);

export function sampleField(F, { S, nx, ny } = GRID) {
  const v = new Float64Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[j * nx + i] = F.value(i * S, j * S);
  return v;
}

// The region where the field is at least t, as closed rings (for coloring), and the contour itself,
// as lines (the parts of the rings that aren't along the edge of the map). The grid has a border of
// very low values around it, so that every ring closes.
export function trace(v, t, { S, nx: NX, ny: NY } = GRID) {
  const at = (i, j) => (i < 0 || j < 0 || i >= NX || j >= NY ? -Infinity : v[j * NX + i]);
  const links = new Map(); // edge → [edge, edge]
  const point = new Map(); // edge → [x, y, along the border?]
  const N = NX + 3;
  const edge = (i, j, vert) => {
    const key = ((j + 1) * N + i + 1) * 2 + vert;
    if (!point.has(key)) {
      const [a, b] = [at(i, j), vert ? at(i, j + 1) : at(i + 1, j)];
      let [x, y] = [i, j];
      const out = a === -Infinity || b === -Infinity;
      if (a === -Infinity) vert ? (y += 1) : (x += 1);
      else if (!out) vert ? (y += (t - a) / (b - a)) : (x += (t - a) / (b - a));
      point.set(key, [x * S, y * S, out]);
      links.set(key, []);
    }
    return key;
  };
  const join = (a, b) => {
    links.get(a).push(b);
    links.get(b).push(a);
  };
  for (let j = -1; j < NY; j++) {
    for (let i = -1; i < NX; i++) {
      const [a, b, c, d] = [at(i, j) >= t, at(i + 1, j) >= t, at(i + 1, j + 1) >= t, at(i, j + 1) >= t];
      const n = a + b + c + d;
      if (n === 0 || n === 4) continue;
      const top = () => edge(i, j, 0);
      const bottom = () => edge(i, j + 1, 0);
      const left = () => edge(i, j, 1);
      const right = () => edge(i + 1, j, 1);
      if (n === 2 && a === c) {
        const high = (at(i, j) + at(i + 1, j) + at(i + 1, j + 1) + at(i, j + 1)) / 4 >= t;
        if (high === a) {
          join(top(), right());
          join(left(), bottom());
        } else {
          join(top(), left());
          join(right(), bottom());
        }
        continue;
      }
      const cut = [];
      if (a !== b) cut.push(top());
      if (b !== c) cut.push(right());
      if (c !== d) cut.push(bottom());
      if (d !== a) cut.push(left());
      join(cut[0], cut[1]);
    }
  }
  const rings = [];
  const seen = new Set();
  for (const start of links.keys()) {
    if (seen.has(start)) continue;
    const ring = [];
    let [prev, k] = [null, start];
    while (!seen.has(k)) {
      seen.add(k);
      ring.push(point.get(k));
      const [p, q] = links.get(k);
      const next = p === prev && q !== undefined ? q : p;
      prev = k;
      k = seen.has(next) ? (seen.has(q) ? start : q) : next;
    }
    rings.push(ring);
  }
  const lines = [];
  for (const ring of rings) {
    const k = ring.findIndex((p) => p[2]);
    if (k < 0) {
      lines.push({ level: t, closed: true, pts: [...ring, ring[0]] });
      continue;
    }
    let run = [];
    for (const p of [...ring.slice(k), ...ring.slice(0, k + 1)]) {
      if (!p[2]) run.push(p);
      else {
        if (run.length > 1) lines.push({ level: t, closed: false, pts: run });
        run = [];
      }
    }
  }
  return { level: t, rings, lines };
}

// All the contours, levels: [{ level, index, rings, lines }], from the lowest up. On a depth map, land has the same
// for every half step below 0, for coloring the land (no contours are drawn there). On a map with lakes, the lines
// under the water have under: the level of the lake.
export function allContours(F, water = null) {
  const v = sampleField(F);
  let [lo, hi] = [Infinity, -Infinity];
  for (const x of v) {
    if (x < lo) lo = x;
    if (x > hi) hi = x;
  }
  const out = [];
  for (let n = F.depth ? 0 : Math.ceil(lo / F.step); n * F.step <= hi; n++) out.push({ ...trace(v, n * F.step), index: n % F.every === 0 });
  for (const l of water ? out.flatMap((q) => q.lines) : []) {
    const over = l.pts.map(([x, y]) => water.lakeAt(x, y)).filter((n) => n > l.level);
    if (over.length > l.pts.length / 2) l.under = over[0];
  }
  const land = [];
  for (let n = Math.ceil((2 * lo) / F.step); F.depth && n < 0; n++) land.push(trace(v, (n * F.step) / 2)); // (in half steps, for gentle shading)
  return { lo, hi, levels: out, land };
}

// Places for the numbers: on the straighter parts of the index contours, apart from each other, the
// edges and the points in keep. fs is the size of the type. Each is { x, y, angle, level, line }.
export function placeLabels(levels, keep, fs) {
  const out = [];
  const long = 3.2 * fs;
  for (const L of levels.filter((l) => l.index)) {
    for (const line of L.lines) {
      const s = [0];
      for (let i = 1; i < line.pts.length; i++) s.push(s[i - 1] + Math.hypot(line.pts[i][0] - line.pts[i - 1][0], line.pts[i][1] - line.pts[i - 1][1]));
      const total = s[s.length - 1];
      if (total < (line.closed ? 5.2 : 4) * fs) continue;
      const point = (d) => {
        if (line.closed) d = ((d % total) + total) % total;
        let i = 1;
        while (i < s.length - 1 && s[i] < d) i++;
        const t = (d - s[i - 1]) / (s[i] - s[i - 1] || 1);
        const [a, b] = [line.pts[i - 1], line.pts[i]];
        return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
      };
      const spots = [];
      const half = 0.95 * fs;
      for (let d = line.closed ? 0 : half; d <= total - (line.closed ? 1 : half); d += 6) {
        const [p, a, b] = [point(d), point(d - half), point(d + half)];
        const bend = Math.hypot((a[0] + b[0]) / 2 - p[0], (a[1] + b[1]) / 2 - p[1]);
        spots.push({ d, p, a, b, bend });
      }
      spots.sort((a, b) => a.bend - b.bend);
      const here = [];
      const most = Math.max(1, Math.round(total / (fs > 15 ? 420 : 300)));
      for (const q of spots) {
        if (here.length >= most) break;
        const [x, y] = q.p;
        if (q.bend > 0.3 * fs || x < 1.3 * fs || x > W - 1.3 * fs || y < fs || y > H - fs || inCorner(x, y, fs)) continue;
        if (keep.some((k) => Math.hypot(k.x - x, k.y - y) < (k.room || 24) + 0.9 * fs)) continue;
        if (out.some((o) => Math.hypot(o.x - x, o.y - y) < (o.line === line ? 170 : long * 0.85))) continue;
        let angle = (Math.atan2(q.b[1] - q.a[1], q.b[0] - q.a[0]) * 180) / Math.PI;
        if (angle > 90) angle -= 180;
        if (angle <= -90) angle += 180;
        here.push(1);
        out.push({ x, y, angle, level: L.level, line });
      }
    }
  }
  return out;
}

const contains = (line, x, y) => {
  let on = false;
  const p = line.pts;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) on = !on;
  return on;
};

// Whether the numbers show that c is a high or a low: two of the three innermost closed index
// contours around it, at different heights, have one.
export function labeledAround(levels, labels, c) {
  const rings = levels.filter((l) => l.index).flatMap((l) => l.lines.filter((n) => n.closed && contains(n, c.x, c.y)));
  rings.sort((a, b) => Math.abs(a.level - c.v) - Math.abs(b.level - c.v));
  const marked = rings.slice(0, 3).filter((n) => labels.some((l) => l.line === n));
  return new Set(marked.map((n) => n.level)).size >= 2;
}

// Whether the numbers show which way is up at a point: going straight up and down the slope from
// there, at least two of the index contours crossed have one.
export function labeledNear(F, levels, labels, p) {
  const found = new Set();
  const big = F.step * F.every;
  for (const way of [1, -1]) {
    let [x, y, v] = [p.x, p.y, F.value(p.x, p.y)];
    for (let i = 0; i < 45; i++) {
      const d = F.all(x, y);
      x += (way * 4 * d.fx) / d.g;
      y += (way * 4 * d.fy) / d.g;
      if (x < 0 || y < 0 || x > W || y > H) break;
      const w = F.value(x, y);
      if (F.depth && w < -F.step) break;
      const n = Math.floor(v / big) !== Math.floor(w / big) ? Math.max(Math.floor(v / big), Math.floor(w / big)) * big : null;
      v = w;
      if (n === null) continue;
      const L = levels.find((l) => Math.abs(l.level - n) < 1e-6);
      let best = [Infinity, null];
      for (const line of L?.lines ?? []) for (const q of line.pts) {
        const e = Math.hypot(q[0] - x, q[1] - y);
        if (e < best[0]) best = [e, line];
      }
      if (labels.some((l) => l.line === best[1])) found.add(n);
    }
  }
  return found.size >= 2;
}

// The same for a high or a low whose numbered contours don't all close up around it: they show it from at least
// 6 of 8 directions.
export const labeledFrom = (F, levels, labels, c) =>
  [0, 1, 2, 3, 4, 5, 6, 7].filter((i) => labeledNear(F, levels, labels, { x: c.x + 14 * Math.cos((i * Math.PI) / 4), y: c.y + 14 * Math.sin((i * Math.PI) / 4) })).length >= 6;

// ---------- which critical points the contours show ----------

const within = (pts, c) => pts.reduce((odd, [x, y], i) => {
  const [u, v] = pts[(i + pts.length - 1) % pts.length];
  return y > c.y !== v > c.y && c.x < ((u - x) * (c.y - y)) / (v - y) + x ? !odd : odd;
}, false);
const area = (pts) => Math.abs(pts.reduce((a, [x, y], i) => a + x * pts[(i + 1) % pts.length][1] - y * pts[(i + 1) % pts.length][0], 0)) / 2;

// Whether a critical point can be seen on the map. (The solution marks all of these; the rest are too slight.)
//   A maximum or minimum: the next contour closes up around it, and it's the highest (lowest) point inside.
//   A saddle: going up from it either way, and down either way, you come to a contour (or the edge of the
//   map) before a top or bottom. If not, the contours look the same as if the saddle weren't there.
// And not right at the edge, or under the axes, where part of the picture is missing.
export function isSeen(F, levels, c, crit) {
  if (!inside(c.x, c.y, 25)) return false;
  const next = (s) => (s > 0 ? Math.floor(c.v / F.step) + 1 : Math.ceil(c.v / F.step) - 1) * F.step;
  if (c.type !== 'saddle') {
    const s = c.type === 'max' ? 1 : -1;
    const rings = (levels.find((l) => l.level === next(-s))?.lines ?? []).filter((l) => l.closed && within(l.pts, c)).sort((a, b) => area(a.pts) - area(b.pts));
    return rings.length > 0 && crit.every((o) => o.type !== c.type || s * (o.v - c.v) <= 0 || !within(rings[0].pts, o));
  }
  for (const s of [1, -1]) {
    const level = next(s);
    const a = c.up + (s > 0 ? 0 : Math.PI / 2);
    for (const t of [a, a + Math.PI]) {
      let [x, y] = [c.x + 3 * Math.cos(t), c.y + 3 * Math.sin(t)];
      for (let i = 0; ; i++) {
        const d = F.all(x, y);
        if (s * (d.v - level) >= 0 || x < 0 || y < 0 || x > W || y > H) break;
        if (i > 1500 || crit.some((o) => o.type === (s > 0 ? 'max' : 'min') && Math.hypot(o.x - x, o.y - y) < 2)) return false;
        x += (s * d.fx) / d.g;
        y += (s * d.fy) / d.g;
      }
    }
  }
  return true;
}
