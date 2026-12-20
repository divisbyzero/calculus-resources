// The functions behind the maps. Each is a formula (a tilted plane, some broad waves and a few
// stretched bumps), so its value, its gradient and its second derivatives are known exactly everywhere.
// Coordinates are the map's: x to the right, y DOWN, 700 × 430. So north is −y, and ∂/∂y as
// students see it is −fy.
export const W = 700;
export const H = 430;

// kind: 'temp' (contours every 5 degrees), 'topo' (every 10 units, every fifth one darker and labeled), 'topolake'
// (the same, with lakes: the function is the height of the ground, also under the water),
// or the depth of the water in a 'lake' or off a 'coast' (every 10, every second one labeled). The depth is
// 0 at the shore, and where it would be negative there is land, with no contours.
export const KINDS = {
  temp: { step: 5, every: 1, unit: 5 },
  topo: { step: 10, every: 5, unit: 25 },
  topolake: { step: 10, every: 5, unit: 25 },
  lake: { step: 10, every: 2, unit: 20 },
  coast: { step: 10, every: 2, unit: 20 },
};

export const isDepth = (kind) => kind === 'lake' || kind === 'coast';

// The broad shape of a depth map, as one big bump: a basin, or a shelf that gets deeper away from the land on
// one side. (flat: the bottom is nearly level, and drops off near the shore, as exp(−m²/2) in place of exp(−m/2).)
// Its depth, before the deep and shallow spots are added, is level + a·exp(…).
function basin(r, kind, u) {
  if (kind === 'lake') return { flat: true, level: u(-80, -68), x: W / 2 + u(-15, 15), y: H / 2 + u(-8, 8), a: u(155, 180), p: 1 / u(282, 300) ** 2, q: 1 / u(158, 170) ** 2, c: 1, s: 0 };
  const side = r.int(0, 3); // where the land is: west, east, north or south
  const L = side < 2 ? W : H;
  const far = 1 / (u(0.52, 0.6) * L) ** 2;
  return { level: u(-90, -75), x: [W, 0, W / 2, W / 2][side], y: [H / 2, H / 2, H, 0][side], a: u(190, 220), p: side < 2 ? far : 0, q: side < 2 ? 0 : far, c: 1, s: 0 };
}

export function makeField(r, kind) {
  const temp = kind === 'temp';
  const depth = isDepth(kind);
  const u = (a, b) => a + (b - a) * r.next();
  const I = temp ? 5 : 45;
  const base = depth ? basin(r, kind, u) : null;
  const gx = depth ? 0 : u(-0.004, 0.004) * I;
  const gy = depth ? 0 : (temp ? u(0.01, 0.017) : u(-0.005, 0.005)) * I; // it's warmer in the south
  const c0 = depth ? base.level : temp ? u(38, 62) : 50 * r.int(12, 60);
  const waves = [0, 1, 2].map(() => {
    const [t, k] = [u(0, 2 * Math.PI), (2 * Math.PI) / u(380, 700)];
    return { a: I * u(0.2, 0.6) * (depth ? 0.3 : 1), kx: k * Math.cos(t), ky: k * Math.sin(t), p: u(0, 2 * Math.PI) };
  });
  // two bumps of the same sign side by side (there is often a saddle between them), one of the other
  // sign, and a few more, spread out
  const bumps = [];
  const wide = kind === 'lake' ? 0.66 : depth ? 0.88 : 1;
  const add = (x, y, sign) => {
    const t = u(0, Math.PI);
    bumps.push({ x, y, a: sign * I * (temp ? u(3.4, 5.4) : depth ? (kind === 'lake' ? (sign > 0 ? u(0.75, 1.6) : u(1.25, 2.1)) : sign > 0 ? u(1.25, 2.2) : u(1.75, 2.6)) : u(2.2, 4.4)), p: 1 / (u(46, 78) * wide) ** 2, q: 1 / (u(46, 88) * wide) ** 2, c: Math.cos(t), s: Math.sin(t) });
  };
  const s0 = kind === 'topolake' ? -1 : r.sign(); // (two hollows, for lakes)
  if (depth) {
    // (in the water, not near the shore)
    const under = (x, y) => {
      const m = base.p * (x - base.x) ** 2 + base.q * (y - base.y) ** 2;
      return base.level + base.a * Math.exp(-(base.flat ? m * m : m) / 2);
    };
    const signs = kind === 'lake' ? [-1, 1, -1, 1, -1] : [s0, s0, -s0, -s0, r.sign()].slice(0, r.int(4, 5));
    for (const sign of signs) {
      for (let k = 0; k < 25; k++) {
        const [x, y] = [u(60, W - 60), u(60, H - 60)];
        if (under(x, y) < 45 || bumps.some((b) => Math.hypot(b.x - x, b.y - y) < 135)) continue;
        add(x, y, sign);
        break;
      }
    }
    bumps.push(base);
  } else {
    const [x0, y0, t0, d0] = [u(110, W - 110), u(90, H - 90), u(0, 2 * Math.PI), u(150, 210)];
    add(x0, y0, s0);
    add(Math.min(W - 60, Math.max(60, x0 + d0 * Math.cos(t0))), Math.min(H - 60, Math.max(60, y0 + d0 * Math.sin(t0))), s0);
    for (let i = 0, n = r.int(2, 4); i < n; i++) {
      for (let k = 0; k < 12; k++) {
        const [x, y] = [u(50, W - 50), u(50, H - 50)];
        if (bumps.some((b) => Math.hypot(b.x - x, b.y - y) < 135)) continue;
        add(x, y, i ? r.sign() : -s0);
        break;
      }
    }
  }
  for (const b of bumps) {
    b.A = b.p * b.c ** 2 + b.q * b.s ** 2;
    b.B = (b.p - b.q) * b.c * b.s;
    b.C = b.p * b.s ** 2 + b.q * b.c ** 2;
  }

  // On a topographic or depth map, the ground is a little rough: many short waves, whose height is in proportion to their
  // length. They fade where the ground is nearly flat (around tops, pits and passes), so that they make no
  // extra maxima, minima or saddle points: their weight is s = g⁴/(g⁴ + G0⁴), where g is the steepness without them. (With g² in place of g⁴, the
  // faded waves would still bend the ground at a top or a pit, and could turn it into something else.)
  // (A depth map is gentler, with its contours farther apart, so its waves fade out only on flatter ground.)
  const [RA, G0] = depth ? [0.9, 0.7] : [1.0, 0.8];
  const rough = temp ? [] : Array.from({ length: 9 }, () => {
    const [t, l] = [u(0, 2 * Math.PI), u(28, 85)];
    const k = (2 * Math.PI) / l;
    return { a: ((RA * l) / 60) * 1.25 * u(0.6, 1.4), kx: k * Math.cos(t), ky: k * Math.sin(t), p: u(0, 2 * Math.PI) };
  });

  const smooth = (x, y) => {
    let v = c0 + gx * x + gy * y;
    for (const w of waves) v += w.a * Math.sin(w.kx * x + w.ky * y + w.p);
    for (const b of bumps) {
      const [dx, dy] = [x - b.x, y - b.y];
      const m = b.A * dx * dx + 2 * b.B * dx * dy + b.C * dy * dy;
      v += b.a * Math.exp(-(b.flat ? m * m : m) / 2);
    }
    return v;
  };
  // the value and the first and second derivatives
  const all0 = (x, y) => {
    let [v, fx, fy, xx, xy, yy] = [c0 + gx * x + gy * y, gx, gy, 0, 0, 0];
    for (const w of waves) {
      const t = w.kx * x + w.ky * y + w.p;
      const [s, c] = [w.a * Math.sin(t), w.a * Math.cos(t)];
      v += s;
      fx += c * w.kx;
      fy += c * w.ky;
      xx -= s * w.kx * w.kx;
      xy -= s * w.kx * w.ky;
      yy -= s * w.ky * w.ky;
    }
    for (const b of bumps) {
      const [dx, dy] = [x - b.x, y - b.y];
      const [l, m] = [b.A * dx + b.B * dy, b.B * dx + b.C * dy];
      if (b.flat) {
        const n = l * dx + m * dy;
        const e = b.a * Math.exp((-n * n) / 2);
        const [gx, gy] = [2 * n * l, 2 * n * m]; // the gradient of n²/2
        v += e;
        fx -= e * gx;
        fy -= e * gy;
        xx += e * (gx * gx - 4 * l * l - 2 * n * b.A);
        xy += e * (gx * gy - 4 * l * m - 2 * n * b.B);
        yy += e * (gy * gy - 4 * m * m - 2 * n * b.C);
        continue;
      }
      const e = b.a * Math.exp(-(l * dx + m * dy) / 2);
      v += e;
      fx -= e * l;
      fy -= e * m;
      xx += e * (l * l - b.A);
      xy += e * (l * m - b.B);
      yy += e * (m * m - b.C);
    }
    return { v, fx, fy, g: Math.hypot(fx, fy), xx, xy, yy };
  };
  // With the rough waves: the value and the gradient are exact. The second derivatives, only for finding and
  // sorting the critical points, are those of the smooth shape: the waves have faded out there, and elsewhere
  // their own would only send Newton's method astray.
  const all = !rough.length ? all0 : (x, y) => {
    const d = all0(x, y);
    let [n, nx, ny] = [0, 0, 0];
    for (const w of rough) {
      const t = w.kx * x + w.ky * y + w.p;
      const [S, C] = [w.a * Math.sin(t), w.a * Math.cos(t)];
      n += S;
      nx += C * w.kx;
      ny += C * w.ky;
    }
    const [q, Q] = [d.fx * d.fx + d.fy * d.fy, G0 ** 4];
    const s = (q * q) / (q * q + Q);
    const ds = (2 * q * Q) / (q * q + Q) ** 2; // ds/dq, and q has the gradient 2 H ∇(smooth)
    const [sx, sy] = [2 * ds * (d.xx * d.fx + d.xy * d.fy), 2 * ds * (d.xy * d.fx + d.yy * d.fy)];
    const [fx, fy] = [d.fx + s * nx + n * sx, d.fy + s * ny + n * sy];
    return { v: d.v + s * n, fx, fy, g: Math.hypot(fx, fy), xx: d.xx, xy: d.xy, yy: d.yy, plain: d.g };
  };
  // (the value alone: the waves, weighted by the steepness without them)
  const value = !rough.length ? smooth : (x, y) => {
    let [fx, fy, n] = [gx, gy, 0];
    for (const w of waves) {
      const c = w.a * Math.cos(w.kx * x + w.ky * y + w.p);
      fx += c * w.kx;
      fy += c * w.ky;
    }
    for (const b of bumps) {
      const [dx, dy] = [x - b.x, y - b.y];
      const [l, m] = [b.A * dx + b.B * dy, b.B * dx + b.C * dy];
      if (b.flat) {
        const n = l * dx + m * dy;
        const e = b.a * Math.exp((-n * n) / 2);
        fx -= e * 2 * n * l;
        fy -= e * 2 * n * m;
        continue;
      }
      const e = b.a * Math.exp(-(l * dx + m * dy) / 2);
      fx -= e * l;
      fy -= e * m;
    }
    for (const w of rough) n += w.a * Math.sin(w.kx * x + w.ky * y + w.p);
    const q = fx * fx + fy * fy;
    return smooth(x, y) + ((q * q) / (q * q + G0 ** 4)) * n;
  };
  // (rough: whether there are rough waves; plain: the value without them, as all gives the steepness without them)
  return { value, all, rough: rough.length > 0, plain: rough.length ? smooth : null, kind, depth, ...KINDS[kind] };
}

// Every critical point on the map: { x, y, v, type: 'max' | 'min' | 'saddle', up } (Newton's method from a
// grid of starting points). up is the angle of one of the two directions in which a saddle rises most.
// quick: start only where the first step is short, so where one is probably near. It may miss a few, so it's
// only for turning down a map early.
export function criticalPoints(F, quick = false) {
  const out = [];
  for (let x0 = -15; x0 <= W + 15; x0 += 22) {
    for (let y0 = -15; y0 <= H + 15; y0 += 22) {
      let [x, y] = [x0, y0];
      for (let i = 0; i < 22; i++) {
        const d = F.all(x, y);
        const D = d.xx * d.yy - d.xy * d.xy;
        if (Math.abs(D) < 1e-14) break;
        let [a, b] = [-(d.yy * d.fx - d.xy * d.fy) / D, -(d.xx * d.fy - d.xy * d.fx) / D];
        const l = Math.hypot(a, b);
        if (quick && i === 0 && l > 30) break;
        if (l > 15) [a, b] = [(a * 15) / l, (b * 15) / l];
        x += a;
        y += b;
        if (x < -60 || x > W + 60 || y < -60 || y > H + 60) break;
        if (l < 1e-6) {
          if (x > 0 && x < W && y > 0 && y < H && !out.some((o) => Math.hypot(o.x - x, o.y - y) < 1)) {
            const e = F.all(x, y);
            const det = e.xx * e.yy - e.xy * e.xy;
            out.push({ x, y, v: e.v, type: det < 0 ? 'saddle' : e.xx < 0 ? 'max' : 'min', up: Math.atan2(2 * e.xy, e.xx - e.yy) / 2 });
          }
          break;
        }
      }
    }
  }
  return out;
}

// the corner with the axes
export const inCorner = (x, y, m = 0) => x < 78 + m && y > H - 78 - m;
export const inside = (x, y, m) => x > m && x < W - m && y > m && y < H - m && !inCorner(x, y, m / 3);

// Whether a critical point is easy to recognize from the contours:
// (On rough ground, by the smooth shape: the rough waves fade out near a critical point.)
//   a maximum or minimum, when the values change by 1½ units in every direction within 80;
//   a saddle, when there are two separate ranges of directions in which the values go up by 0.8 of a
//   unit, and between them two in which they go down by as much.
export function isClear(F, c, others) {
  if (!inside(c.x, c.y, 45) || others.some((o) => o !== c && Math.hypot(o.x - c.x, o.y - c.y) < 44)) return false;
  const N = 48;
  const signs = [];
  for (let i = 0; i < N; i++) {
    const t = (2 * Math.PI * i) / N;
    let [hi, lo] = [0, 0];
    for (let d = 10; d <= 82; d += 8) {
      const v = (F.plain ?? F.value)(c.x + d * Math.cos(t), c.y + d * Math.sin(t));
      const w = ((F.depth ? Math.max(0, v) : v) - c.v) / F.unit; // (there are no contours on land)
      hi = Math.max(hi, w);
      lo = Math.min(lo, w);
    }
    if ((c.type === 'max' && lo > -1.5) || (c.type === 'min' && hi < 1.5)) return false;
    signs.push(hi > 0.8 && lo > -0.5 ? 1 : lo < -0.8 && hi < 0.5 ? -1 : 0);
  }
  if (c.type !== 'saddle') return true;
  const z = signs.filter(Boolean);
  const changes = z.filter((s, i) => s !== z[(i + 1) % z.length]).length;
  return changes === 4 && [1, -1].every((s) => signs.filter((v) => v === s).length >= 10);
}

// A place where the gradient is easy to see: the contours around it are nearly straight and evenly
// spaced. Gives { x, y, fx, fy, g, gap } (gap: the distance between contours there), or null.
export function spot(F, x, y) {
  const d = F.all(x, y);
  // (rough ground is never quite as even: its directions may differ by 29° instead of 24°, and its steepness by
  // half or twice instead of 0.6 or 1.65 times)
  const most = F.rough ? [0.87, 0.5, 2] : [0.91, 0.6, 1.65];
  for (let i = 0; i < 12; i++) {
    const t = (i * Math.PI) / 6;
    const e = F.all(x + 26 * Math.cos(t), y + 26 * Math.sin(t));
    if ((e.fx * d.fx + e.fy * d.fy) / (e.g * d.g) < most[0] || e.g / d.g < most[1] || e.g / d.g > most[2]) return null;
  }
  return { x, y, v: d.v, fx: d.fx, fy: d.fy, g: d.g, gap: F.step / d.g };
}
