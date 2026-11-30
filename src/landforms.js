// landforms.js
// Large features that can be added on top of any terrain style: one long cliff winding
// across the map, and a canyon.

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
    const u = new Float32Array(nx * ny), d = new Float32Array(nx * ny);
    let k = 0;
    for (let j = 0; j < ny; j++) {
        for (let i = 0; i < nx; i++, k++) {
            const dx = xs[i] - cx, dy = ys[j] - cy;
            const uu = ca * dx + sa * dy, vv = -sa * dx + ca * dy;
            const slope = (disp(uu + 1) - disp(uu - 1)) / 2;
            u[k] = uu;
            d[k] = (vv - disp(uu)) / Math.sqrt(1 + slope * slope); // perpendicular distance, approximately
        }
    }
    const centerline = uu => { const vv = disp(uu); return unzoom([cx + ca * uu - sa * vv, cy + sa * uu + ca * vv]); };
    return { u, d, centerline };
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

// Cut a canyon `depth` deep along the curve. The floor (halfFloor px each side of the
// centerline) follows the terrain along the canyon minus the depth, smoothed and made to
// descend steadily from its higher end to its lower end, so water drains through it
// instead of pooling; the walls rise in steps to the rim (rimHalfWidth px out).
export function applyCanyon(values, xs, ys, curve, depth, { halfFloor = 4, rimHalfWidth = 26 } = {}) {
    const nx = xs.length, ny = ys.length, n = nx * ny;
    let uMin = Infinity, uMax = -Infinity;
    for (let k = 0; k < n; k++) if (Math.abs(curve.d[k]) < rimHalfWidth) { uMin = Math.min(uMin, curve.u[k]); uMax = Math.max(uMax, curve.u[k]); }
    if (!(uMax > uMin)) return values;

    // Terrain along the centerline, sampled every 3 px (nearest grid point, clamped to the map)
    const dx = xs[1] - xs[0], dy = ys[1] - ys[0], STEP = 3;
    const samples = Math.ceil((uMax - uMin) / STEP) + 1;
    const ground = new Float64Array(samples);
    for (let s = 0; s < samples; s++) {
        const [x, y] = curve.centerline(uMin + s * STEP);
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
        if (ad >= rimHalfWidth) continue;
        const pos = Math.min(samples - 1, Math.max(0, (curve.u[k] - uMin) / STEP));
        const s0 = Math.floor(pos), s1 = Math.min(samples - 1, s0 + 1), f = pos - s0;
        const F = floor[s0] + f * (floor[s1] - floor[s0]);
        const wall = steppedWall((ad - halfFloor) / (rimHalfWidth - halfFloor));
        const carved = F + wall * (values[k] - F);
        if (carved < values[k]) values[k] = carved;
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
