// landforms.js
// Large features that can be added on top of any terrain style: one long cliff winding
// across the map, a canyon, a volcano in the middle, and a mountain pass.

import { makeSimplexNoise, zoomAboutCenter } from "./noise.js";
import { mulberry32 } from "./utils.js";

// A curve winding across the map: a line through (roughly) the middle at a seeded
// angle, displaced sideways by smooth 1D noise. Returns, for every grid point, u (its
// position along the curve's overall direction, px) and d (its signed distance from the
// curve, px), plus centerline(u) -> [x, y] in pixels.
// scale: the feature-size zoom, about the map's center, shared with the terrain: u, d,
// and the shape are in zoomed coordinates, so the curve's wiggles - and the widths of
// the cliff and canyon built on it - scale with the terrain.
export function curveCoordinates(xs0, ys0, seed, { amplitude, wavelength, octaves = 3, gain = 0.5 }, scale = 1) {
    const [xs, ys] = scale === 1 ? [xs0, ys0] : zoomAboutCenter(xs0, ys0, scale);
    const mx = (xs0[0] + xs0[xs0.length - 1]) / 2, my = (ys0[0] + ys0[ys0.length - 1]) / 2;
    const unzoom = ([x, y]) => (scale === 1 ? [x, y] : [mx + (x - mx) * scale, my + (y - my) * scale]);
    const nx = xs.length, ny = ys.length;
    const rnd = mulberry32(seed >>> 0);
    const angle = rnd() * Math.PI;
    // The curve passes near the map's center, offset by a random fraction of the map's
    // (unzoomed) size - in zoomed coordinates, so the offset scales with the zoom too
    const width = xs0[xs0.length - 1] - xs0[0], height = ys0[ys0.length - 1] - ys0[0];
    const cx = mx + width * (rnd() - 0.5) * 0.3;
    const cy = my + height * (rnd() - 0.5) * 0.3;
    const ca = Math.cos(angle), sa = Math.sin(angle);
    const noise = makeSimplexNoise((seed ^ 0x5bd1e995) >>> 0);
    let norm = 0;
    for (let o = 0, g = 1; o < octaves; o++, g *= gain) norm += g;
    const disp = u => {
        let sum = 0;
        for (let o = 0, g = 1, f = 1 / wavelength; o < octaves; o++, g *= gain, f *= 2) sum += g * noise(u * f, 13.7 + 5.1 * o);
        return amplitude * sum / norm;
    };
    const u = new Float32Array(nx * ny), d = new Float32Array(nx * ny), v = new Float32Array(nx * ny);
    let k = 0;
    for (let j = 0; j < ny; j++) {
        for (let i = 0; i < nx; i++, k++) {
            const dx = xs[i] - cx, dy = ys[j] - cy;
            const uu = ca * dx + sa * dy, vv = -sa * dx + ca * dy;
            const slope = (disp(uu + 1) - disp(uu - 1)) / 2;
            u[k] = uu;
            v[k] = vv;
            d[k] = (vv - disp(uu)) / Math.sqrt(1 + slope * slope); // perpendicular distance, approximately
        }
    }
    const centerline = uu => { const vv = disp(uu); return unzoom([cx + ca * uu - sa * vv, cy + sa * uu + ca * vv]); };
    return { u, d, v, disp, centerline };
}

// d above is only accurate close to the curve: on the inside of a tight bend it can
// underestimate the distance of points tens of px away. For wide features (the canyon),
// measure the true distance to the curve out to `band` px - by searching its points
// within `band` along it, since the curve's offset is a function of u, the nearest point is
// never farther along than that - with u taken from that nearest point. Points farther
// than `band` get |d| = band. The result is kept on the curve object, which is cached.
const EXACT_STEP = 1.5;
export function exactCurveDistance(curve, band) {
    if (curve.exact && curve.exact.band >= band) return curve.exact;
    const n = curve.u.length;
    let uLo = Infinity, uHi = -Infinity;
    for (let k = 0; k < n; k++) { uLo = Math.min(uLo, curve.u[k]); uHi = Math.max(uHi, curve.u[k]); }
    uLo -= band; uHi += band;
    const S = Math.ceil((uHi - uLo) / EXACT_STEP) + 1, W = Math.ceil(band / EXACT_STEP);
    const sv = new Float64Array(S);
    for (let s = 0; s < S; s++) sv[s] = curve.disp(uLo + s * EXACT_STEP);
    // Range of the curve's offset within W samples of each sample, to skip far-off points quickly
    const lo = new Float64Array(S), hi = new Float64Array(S);
    for (let s = 0; s < S; s++) {
        let a = Infinity, b = -Infinity;
        for (let t = Math.max(0, s - W); t <= Math.min(S - 1, s + W); t++) { a = Math.min(a, sv[t]); b = Math.max(b, sv[t]); }
        lo[s] = a; hi[s] = b;
    }
    const u = new Float32Array(n), d = new Float32Array(n);
    for (let k = 0; k < n; k++) {
        const uu = curve.u[k], vv = curve.v[k];
        const side = vv >= curve.disp(uu) ? 1 : -1; // the curve is a graph over u, so this is its side
        const c = Math.round((uu - uLo) / EXACT_STEP);
        u[k] = uu;
        d[k] = side * band;
        if (vv < lo[c] - band || vv > hi[c] + band) continue;
        let best = band * band;
        for (let t = Math.max(0, c - W); t <= Math.min(S - 1, c + W); t++) {
            const du = uLo + t * EXACT_STEP - uu, dv = sv[t] - vv, q = du * du + dv * dv;
            if (q < best) { best = q; u[k] = uLo + t * EXACT_STEP; }
        }
        d[k] = side * Math.sqrt(best);
    }
    curve.exact = { band, u, d };
    return curve.exact;
}

// A cliff along the curve: the ground steps up by `height` from one side to the other
// over a few pixels (half-width w). Each side moves by half the height, so the map's
// center elevation stays put.
export function applyCliff(values, curve, height, w = 6) {
    for (let k = 0; k < values.length; k++) values[k] += height * 0.5 * Math.tanh(curve.d[k] / w);
    return values;
}

// Canyon wall profile across the canyon, t from 0 (floor edge) to 1 (rim): `steps` steep
// walls with ledges between them, like the stepped walls of the Grand Canyon
function steppedWall(t, steps = 3) {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    const x = t * steps, level = Math.floor(x), f = x - level;
    const rise = f < 0.5 ? (f / 0.5) ** 2 * (3 - 2 * (f / 0.5)) : 1;
    return (level + rise) / steps;
}

// How much a canyon's width varies along its length: it swells and narrows by up to
// this fraction either way, over stretches of about WIDTH_WAVELENGTH px
const WIDTH_VARIATION = 0.4, WIDTH_WAVELENGTH = 150;
// Exact distances are measured this far out (px) - enough for the widest canyon the width
// slider allows - so changing the width doesn't need them measured again
const CANYON_BAND = 26 * 3 * (1 + WIDTH_VARIATION) + 1;

// Cut a canyon `depth` deep along the curve. The floor (halfFloor px each side of the
// centerline) follows the terrain along the canyon minus the depth, smoothed and made to
// descend steadily from its higher end to its lower end, so water drains through it
// instead of pooling; the walls rise in steps to the rim (rimHalfWidth px out).
// width multiplies both of those; the canyon also widens and narrows along its length
// (seeded by `seed`, so it is the same each time for the same canyon).
// cellSize: the grid spacing in the curve's (zoomed) px; the floor is kept at least that
// wide so it stays one unbroken channel on the grid (a narrower floor would be cut by
// wall cells, damming ponds along it).
export function applyCanyon(values, xs, ys, curve, depth, { halfFloor = 4, rimHalfWidth = 26, width = 1, seed = 0, cellSize = null } = {}) {
    const nx = xs.length, ny = ys.length, n = nx * ny;
    const minHalfFloor = 0.75 * (cellSize ?? Math.max(xs[1] - xs[0], ys[1] - ys[0]));
    const widthNoise = makeSimplexNoise((seed ^ 0x27d4eb2f) >>> 0);
    const widthAt = u => width * (1 + WIDTH_VARIATION * widthNoise(u / WIDTH_WAVELENGTH, 3.3));
    const maxRim = rimHalfWidth * width * (1 + WIDTH_VARIATION);
    const centerline = curve.centerline;
    curve = exactCurveDistance(curve, Math.max(CANYON_BAND, Math.ceil(maxRim) + 1));
    let uMin = Infinity, uMax = -Infinity;
    for (let k = 0; k < n; k++) if (Math.abs(curve.d[k]) < maxRim) { uMin = Math.min(uMin, curve.u[k]); uMax = Math.max(uMax, curve.u[k]); }
    if (!(uMax > uMin)) return values;

    // Terrain along the centerline, sampled every 3 px (nearest grid point, clamped to the map)
    const dx = xs[1] - xs[0], dy = ys[1] - ys[0], STEP = 3;
    const samples = Math.ceil((uMax - uMin) / STEP) + 1;
    const ground = new Float64Array(samples);
    for (let s = 0; s < samples; s++) {
        const [x, y] = centerline(uMin + s * STEP);
        const i = Math.min(nx - 1, Math.max(0, Math.round((x - xs[0]) / dx)));
        const j = Math.min(ny - 1, Math.max(0, Math.round((y - ys[0]) / dy)));
        ground[s] = values[j * nx + i];
    }
    // Smooth it, lower it by the depth, and make it descend toward the lower end
    const floor = new Float64Array(samples);
    for (let s = 0; s < samples; s++) {
        let sum = 0, cnt = 0;
        for (let t = Math.max(0, s - 6); t <= Math.min(samples - 1, s + 6); t++) { sum += ground[t]; cnt++; }
        floor[s] = sum / cnt - depth;
    }
    const downhillForward = floor[0] >= floor[samples - 1];
    const MIN_DROP = 0.05; // per sample, so the floor is never perfectly flat
    if (downhillForward) for (let s = 1; s < samples; s++) floor[s] = Math.min(floor[s], floor[s - 1] - MIN_DROP);
    else for (let s = samples - 2; s >= 0; s--) floor[s] = Math.min(floor[s], floor[s + 1] - MIN_DROP);

    for (let k = 0; k < n; k++) {
        const ad = Math.abs(curve.d[k]);
        if (ad >= maxRim) continue;
        const w = widthAt(curve.u[k]), floorW = Math.max(minHalfFloor, halfFloor * w), rimW = Math.max(rimHalfWidth * w, floorW + 4);
        if (ad >= rimW) continue;
        const pos = Math.min(samples - 1, Math.max(0, (curve.u[k] - uMin) / STEP));
        const s0 = Math.floor(pos), s1 = Math.min(samples - 1, s0 + 1), f = pos - s0;
        const F = floor[s0] + f * (floor[s1] - floor[s0]);
        const wall = steppedWall((ad - floorW) / (rimW - floorW));
        const carved = F + wall * (values[k] - F);
        if (carved < values[k]) values[k] = carved;
    }
    return values;
}

// A volcano centered at (cx, cy): a cone `height` tall at its rim, with concave flanks
// (steepest near the top, flaring out at the base) reaching `radius` px out, and a crater
// whose rim is `crater` (0..1) of the way out - 0 gives a pointed peak. The crater's
// bowl sinks to CRATER_DEPTH of the height below the rim. The base and rim are a little
// irregular, and the flanks are cut by shallow radial gullies (seeded by `seed`).
const CRATER_DEPTH = 0.3, FLANK_POWER = 1.6;
export function applyVolcano(values, xs, ys, { cx, cy, height, radius, crater = 0, seed = 0 }) {
    const nx = xs.length;
    const noise = makeSimplexNoise((seed ^ 0x165667b1) >>> 0);
    const c = Math.min(0.9, Math.max(0, crater));
    let k = 0;
    for (let j = 0; j < ys.length; j++) {
        for (let i = 0; i < nx; i++, k++) {
            const dx = xs[i] - cx, dy = ys[j] - cy, r = Math.hypot(dx, dy);
            if (r > radius * 1.3) continue;
            // Direction around the volcano, as a point on a circle (so the noise wraps around)
            const ca = r > 0 ? dx / r : 1, sa = r > 0 ? dy / r : 0;
            const R = radius * (1 + 0.12 * noise(1.5 * ca, 1.5 * sa));
            const rho = r / R;
            if (rho >= 1) continue;
            let h;
            if (rho >= c) {
                const s = (1 - rho) / (1 - c); // 0 at the base, 1 at the rim
                const gully = 1 - 0.07 * Math.abs(noise(7 * ca + 40, 7 * sa)) * Math.sin(Math.PI * s);
                h = height * s ** FLANK_POWER * gully;
            } else {
                const t = rho / c; // 0 at the crater's center, 1 at its rim
                h = height * (1 - CRATER_DEPTH * (1 - t ** 2.5));
            }
            values[k] += h;
        }
    }
    return values;
}

// A mountain pass: two peaks on a short ridge along `angle`, centered at (cx, cy), with a
// saddle between them - the low point along the ridge but the high point across it.
// The peaks are `height` tall (one a little lower than the other, seeded by `seed`, so
// they're easy to tell apart) and `spacing` px from the saddle; the saddle is `depth`
// (0..1) of the peak height below them. Away from the ridge the ground falls off
// smoothly: over `falloff` px beyond each peak and `halfWidth` px to either side.
export function applyPass(values, xs, ys, { cx, cy, angle, height, depth, spacing, falloff, halfWidth, seed = 0 }) {
    const nx = xs.length;
    const rnd = mulberry32(seed >>> 0);
    const ratio = 0.85 + 0.1 * rnd(); // the lower peak's height, relative to the higher one
    const [hNeg, hPos] = rnd() < 0.5 ? [ratio, 1] : [1, ratio];
    const ca = Math.cos(angle), sa = Math.sin(angle);
    const p = Math.min(0.95, Math.max(0, depth));
    const bump = x => (x >= 1 ? 0 : (1 - x * x) ** 3);
    let k = 0;
    for (let j = 0; j < ys.length; j++) {
        for (let i = 0; i < nx; i++, k++) {
            const dx = xs[i] - cx, dy = ys[j] - cy;
            const s = ca * dx + sa * dy, t = -sa * dx + ca * dy;
            if (Math.abs(s) >= spacing + falloff || Math.abs(t) >= halfWidth) continue;
            // Along the ridge: 1 at each peak, 1 - p at the saddle, falling away beyond the peaks
            const as = Math.abs(s);
            const along = as <= spacing
                ? 1 - p * (1 - (s / spacing) ** 2) ** 2
                : bump((as - spacing) / falloff);
            // Peak heights: one end of the ridge blends smoothly into the other through the saddle
            const blend = 0.5 + 0.5 * Math.tanh(s / (0.5 * spacing));
            const h = height * (hNeg + (hPos - hNeg) * blend);
            values[k] += h * along * bump(Math.abs(t) / halfWidth);
        }
    }
    return values;
}

// Curve shapes: a cliff zigs and zags; a canyon meanders more broadly
export const CLIFF_CURVE = { amplitude: 75, wavelength: 220, octaves: 4, gain: 0.55 };
export const CANYON_CURVE = { amplitude: 110, wavelength: 260, octaves: 3, gain: 0.5 };
// Different random courses for the cliff and the canyon from the same terrain seed.
// variant (an integer, re-rolled each time the feature is switched on) picks a new
// course; variant 0 gives the original course for that seed.
export const cliffSeed = (seed, variant = 0) => (Math.imul(seed, 7) + 101 + Math.imul(variant, 0x9e3779b1)) >>> 0;
export const canyonSeed = (seed, variant = 0) => (Math.imul(seed, 13) + 202 + Math.imul(variant, 0x85ebca6b)) >>> 0;
export const passSeed = (seed, variant = 0) => (Math.imul(seed, 19) + 404 + Math.imul(variant, 0x27d4eb2f)) >>> 0;
export const volcanoSeed = (seed, variant = 0) => (Math.imul(seed, 17) + 303 + Math.imul(variant, 0xc2b2ae35)) >>> 0;
