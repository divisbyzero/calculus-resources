// Random graphs for reading limits: a function on −6 ≤ x ≤ 6 that is smooth except at two or
// three "breaks" at integers, each one of
//   smooth  nothing happens: the graph goes through (c, y)
//   hole    the limit is y, but f(c) is undefined (an open circle) or another number (a filled dot)
//   jump    the limits from the two sides are different numbers; f(c) is one of them, another
//           number, or undefined
//   va      a vertical asymptote: each side goes to ∞ or −∞, and f(c) is undefined
// All the limits and values are integers, so they can be read off the grid.

export const XR = [-6, 6];
export const YR = [-4.5, 4.5];
const POSITIONS = [-4, -3, -2, -1, 1, 2, 3, 4];

// (Fisher–Yates with the seeded generator, so the same seed gives the same graph in every browser)
function shuffle(r, arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r.next() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Hermite cubic from (0, y0) to (1, y1) with slopes m0, m1 (per unit of t).
const hermite = (t, y0, y1, m0, m1) => {
  const t2 = t * t;
  const t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * m1;
};

function otherInt(r, avoid) {
  let v;
  do v = r.int(-3, 3);
  while (avoid.includes(v));
  return v;
}

export function breakOf(r, c, type) {
  if (type === 'smooth') {
    const v = r.int(-3, 3);
    return { c, type, L: v, R: v, fc: v };
  }
  if (type === 'hole') {
    const v = r.int(-3, 3);
    return { c, type, L: v, R: v, fc: r.next() < 0.5 ? null : otherInt(r, [v]) };
  }
  if (type === 'jump') {
    const L = r.int(-3, 3);
    const R = otherInt(r, [L]);
    const roll = r.next();
    const fc = roll < 0.35 ? L : roll < 0.7 ? R : roll < 0.85 ? otherInt(r, [L, R]) : null;
    return { c, type, L, R, fc };
  }
  return { c, type: 'va', L: r.sign() * Infinity, R: r.sign() * Infinity, fc: null };
}

function positions(r, n) {
  for (let tries = 0; tries < 200; tries++) {
    const ps = [];
    for (const p of shuffle(r, POSITIONS)) {
      if (ps.every((q) => Math.abs(q - p) >= 2)) ps.push(p);
      if (ps.length === n) return ps.sort((a, b) => a - b);
    }
  }
  return [-3, 1, 4].slice(0, n);
}

// A graph with the break types given (the first is the one asked about), in random places.
//   { breaks: [{ c, type, L, R, fc }], asked, pieces, dots, asymptotes, xr, yr, f(x) }
export function randomGraph(r, types) {
  const cs = positions(r, types.length);
  const order = shuffle(r, cs);
  const breaks = types.map((t, i) => breakOf(r, order[i], t)).sort((a, b) => a.c - b.c);
  const asked = breaks.find((b) => b.c === order[0]);
  for (let tries = 0; tries < 60; tries++) {
    const g = build(r, breaks, tries > 40);
    if (g) return { ...g, breaks, asked };
  }
  return { ...build(r, breaks, true, true), breaks, asked };
}

function build(r, breaks, flat, force = false) {
  const K = 0.7; // the size of the asymptote terms
  const slope = () => (flat ? 0 : (r.next() * 2 - 1) * 1.1);
  const ends = [XR[0] - 0.4, ...breaks.map((b) => b.c), XR[1] + 0.4];
  const slopes = breaks.map(() => slope());
  const pieces = [];
  for (let i = 0; i < ends.length - 1; i++) {
    const x0 = ends[i];
    const x1 = ends[i + 1];
    const dx = x1 - x0;
    const left = i === 0 ? r.int(-3, 3) : breaks[i - 1].R;
    const right = i === ends.length - 2 ? r.int(-3, 3) : breaks[i].L;
    const m0 = i === 0 ? slope() : slopes[i - 1];
    const m1 = i === ends.length - 2 ? slope() : slopes[i];
    const infL = !Number.isFinite(left);
    const infR = !Number.isFinite(right);
    const y0 = infL ? 0 : left;
    const y1 = infR ? 0 : right;
    const f = (x) => {
      const t = (x - x0) / dx;
      let y = hermite(t, y0, y1, infL ? 0 : m0 * dx, infR ? 0 : m1 * dx);
      if (infL) y += Math.sign(left) * K * (1 / (x - x0) - 1 / dx);
      if (infR) y += Math.sign(right) * K * (1 / (x1 - x) - 1 / dx);
      return y;
    };
    // stay inside the picture, away from the asymptotes
    if (!force) {
      for (let k = 1; k < 80; k++) {
        const x = x0 + (dx * k) / 80;
        if ((infL && x - x0 < 0.5) || (infR && x1 - x < 0.5)) continue;
        if (Math.abs(f(x)) > 4.1) return null;
      }
    }
    pieces.push({ x0, x1, f });
  }
  const dots = [];
  for (const b of breaks) {
    if (b.type === 'va') continue;
    if (b.type === 'smooth') continue;
    for (const y of new Set([b.L, b.R])) dots.push({ x: b.c, y, open: b.fc !== y });
    if (b.fc !== null && b.fc !== b.L && b.fc !== b.R) dots.push({ x: b.c, y: b.fc, open: false });
  }
  const asymptotes = breaks.filter((b) => b.type === 'va').map((b) => b.c);
  // f(x), for the tests: the value at a break is fc
  const f = (x) => {
    const b = breaks.find((q) => q.c === x);
    if (b) return b.fc;
    return pieces.find((p) => x > p.x0 && x < p.x1).f(x);
  };
  return { pieces, dots, asymptotes, xr: XR, yr: YR, f };
}
