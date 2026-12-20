// The functions behind the maps. Each is a formula (a tilted plane, some broad waves and a few
// stretched bumps), so its value, its gradient and its second derivatives are known exactly everywhere.
// Coordinates are the map's: x to the right, y DOWN, 700 × 430. So north is −y, and ∂/∂y as
// students see it is −fy.
export const W = 700;
export const H = 430;

// kind: 'temp' (contours every 5 degrees) or 'topo' (every 10 units, every fifth one darker and labeled)
export const KINDS = {
  temp: { step: 5, every: 1, unit: 5 },
  topo: { step: 10, every: 5, unit: 25 },
};

export function makeField(r, kind) {
  const temp = kind === 'temp';
  const u = (a, b) => a + (b - a) * r.next();
  const I = temp ? 5 : 45;
  const gx = u(-0.004, 0.004) * I;
  const gy = (temp ? u(0.012, 0.02) : u(-0.005, 0.005)) * I; // it's warmer in the south
  const c0 = temp ? u(38, 62) : 50 * r.int(12, 60);
  const waves = [0, 1, 2].map(() => {
    const [t, k] = [u(0, 2 * Math.PI), (2 * Math.PI) / u(380, 700)];
    return { a: I * u(0.2, 0.6), kx: k * Math.cos(t), ky: k * Math.sin(t), p: u(0, 2 * Math.PI) };
  });
  // two bumps of the same sign side by side (there is often a saddle between them), one of the other
  // sign, and a few more, spread out
  const bumps = [];
  const add = (x, y, sign) => {
    const t = u(0, Math.PI);
    bumps.push({ x, y, a: sign * I * u(2.2, 4.4), p: 1 / u(46, 78) ** 2, q: 1 / u(46, 88) ** 2, c: Math.cos(t), s: Math.sin(t) });
  };
  const s0 = r.sign();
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
  for (const b of bumps) {
    b.A = b.p * b.c ** 2 + b.q * b.s ** 2;
    b.B = (b.p - b.q) * b.c * b.s;
    b.C = b.p * b.s ** 2 + b.q * b.c ** 2;
  }

  const value = (x, y) => {
    let v = c0 + gx * x + gy * y;
    for (const w of waves) v += w.a * Math.sin(w.kx * x + w.ky * y + w.p);
    for (const b of bumps) {
      const [dx, dy] = [x - b.x, y - b.y];
      v += b.a * Math.exp(-(b.A * dx * dx + 2 * b.B * dx * dy + b.C * dy * dy) / 2);
    }
    return v;
  };
  // the value and the first and second derivatives
  const all = (x, y) => {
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
  return { value, all, kind, ...KINDS[kind] };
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
      const w = (F.value(c.x + d * Math.cos(t), c.y + d * Math.sin(t)) - c.v) / F.unit;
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
  for (let i = 0; i < 12; i++) {
    const t = (i * Math.PI) / 6;
    const e = F.all(x + 26 * Math.cos(t), y + 26 * Math.sin(t));
    if ((e.fx * d.fx + e.fy * d.fy) / (e.g * d.g) < 0.91 || e.g / d.g < 0.6 || e.g / d.g > 1.65) return null;
  }
  return { x, y, v: d.v, fx: d.fx, fy: d.fy, g: d.g, gap: F.step / d.g };
}
