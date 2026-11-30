// noise.js
// Natural-looking terrain texture: seeded 2D simplex noise, summed over several
// octaves (broad swells plus progressively smaller, fainter bumps).
//
// Simplex noise (Ken Perlin's design; this follows Stefan Gustavson's public-domain
// reference implementation) interpolates over a triangular lattice, so unlike value
// noise on a square grid it has no boxy, axis-aligned artifacts.

import { mulberry32 } from "./utils.js";
import { computeLakes } from "./lakes.js";

const F2 = 0.5 * (Math.sqrt(3) - 1);
const G2 = (3 - Math.sqrt(3)) / 6;
// Gradient directions: axes and diagonals
const GRAD = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];

// A simplex noise function (x, y) -> roughly [-1, 1], with a seeded permutation table
export function makeSimplexNoise(seed) {
    const rnd = mulberry32(seed >>> 0);
    const p = Array.from({ length: 256 }, (_, i) => i);
    for (let i = 255; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [p[i], p[j]] = [p[j], p[i]];
    }
    const perm = new Uint8Array(512);
    for (let i = 0; i < 512; i++) perm[i] = p[i & 255];

    const corner = (gi, x, y) => {
        const t = 0.5 - x * x - y * y;
        if (t < 0) return 0;
        const g = GRAD[gi & 7];
        const t2 = t * t;
        return t2 * t2 * (g[0] * x + g[1] * y);
    };

    return (xin, yin) => {
        // Skew into the triangular lattice and find the containing simplex (triangle)
        const s = (xin + yin) * F2;
        const i = Math.floor(xin + s), j = Math.floor(yin + s);
        const t = (i + j) * G2;
        const x0 = xin - (i - t), y0 = yin - (j - t);
        const [i1, j1] = x0 > y0 ? [1, 0] : [0, 1];
        const x1 = x0 - i1 + G2, y1 = y0 - j1 + G2;
        const x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2;
        const ii = i & 255, jj = j & 255;
        const n = corner(perm[ii + perm[jj]], x0, y0)
            + corner(perm[ii + i1 + perm[jj + j1]], x1, y1)
            + corner(perm[ii + 1 + perm[jj + 1]], x2, y2);
        return 70 * n; // scales the result to roughly [-1, 1]
    };
}

// Fractal noise sampled on a grid of points (xs × ys, in pixels), returned row by row
// as a Float32Array in [-1, 1]. `wavelength` is the size (px) of the broadest features;
// each further octave halves the size and the strength. Octaves are rotated against
// each other so no lattice direction lines up across scales.
export function fractalNoise2D(xs, ys, {
    seed = 1, wavelength = 280, octaves = 4, gain = 0.5, lacunarity = 2,
    ridged = false, stretch = 1, stretchAngle = 0,
} = {}) {
    // ridged: each octave contributes (1 - |noise|)^2, turning the noise's zero crossings
    //   into sharp crests (result in [0, 1] before clamping; see terrainNoise).
    // stretch / stretchAngle: features are `stretch` times longer along the direction
    //   stretchAngle (radians) than across it, for parallel ridges and valleys.
    const noise = makeSimplexNoise(seed);
    const nx = xs.length, ny = ys.length;
    const out = new Float32Array(nx * ny);
    let norm = 0;
    for (let o = 0, amp = 1; o < octaves; o++, amp *= gain) norm += amp;
    const stretched = stretch !== 1 || stretchAngle !== 0;
    const ca = Math.cos(stretchAngle), sa = Math.sin(stretchAngle);

    for (let o = 0, amp = 1, freq = 1 / wavelength; o < octaves; o++, amp *= gain, freq *= lacunarity) {
        const angle = 0.7 * o + 0.3;
        const c = Math.cos(angle) * freq, s = Math.sin(angle) * freq;
        const off = 31.7 * (o + 1); // decorrelate octaves
        const w = amp / norm;
        let k = 0;
        for (let j = 0; j < ny; j++) {
            for (let i = 0; i < nx; i++, k++) {
                let x = xs[i], y = ys[j];
                if (stretched) { // into a frame aligned with the stretch, compressed along it
                    const u = ca * x + sa * y, v = -sa * x + ca * y;
                    x = u / stretch; y = v;
                }
                const n = noise(c * x - s * y + off, s * x + c * y - off);
                if (ridged) { const r = 1 - Math.abs(n); out[k] += w * r * r; }
                else out[k] += w * n;
            }
        }
    }
    for (let k = 0; k < out.length; k++) out[k] = Math.max(-1, Math.min(1, out[k]));
    return out;
}

// ---- Terrain styles for topographic maps ----

export const TERRAIN_STYLES = {
    rolling: "Rolling hills",
    rugged: "Rugged mountains",
    mesas: "Mesas & cliffs",
    ridges: "Ridges & valleys",
};

// Shift to mean 0 and scale so the largest deviation is 1 (so "Relief" means the same
// for every style)
function normalize(v) {
    let mean = 0;
    for (let k = 0; k < v.length; k++) mean += v[k];
    mean /= v.length || 1;
    let max = 0;
    for (let k = 0; k < v.length; k++) { v[k] -= mean; max = Math.max(max, Math.abs(v[k])); }
    if (max > 0) for (let k = 0; k < v.length; k++) v[k] /= max;
    return v;
}

// Flat terraces separated by steep cliffs: each of `steps` levels is flat except for
// the top `cliff` fraction, where it rises smoothly but steeply to the next level
function terrace(v, steps = 5, cliff = 0.18) {
    const smooth = t => t * t * (3 - 2 * t);
    for (let k = 0; k < v.length; k++) {
        const t = ((v[k] + 1) / 2) * steps;
        const level = Math.floor(t), f = t - level;
        const rise = f < 1 - cliff ? 0 : smooth((f - (1 - cliff)) / cliff);
        v[k] = ((level + rise) / steps) * 2 - 1;
    }
    return v;
}

// Fill each closed hollow most of the way to its spill point, like sediment filling
// mountain valleys: sharp detail otherwise leaves dozens of small pockets that would
// all become lakes. Keeping a fraction (1 - amount) of the original shape leaves the
// filled floors gently sloped, so rivers still find their way across.
function partlyFillHollows(v, nx, ny, amount) {
    const { surface } = computeLakes(v, nx, ny, { minDepth: 0 });
    for (let k = 0; k < v.length; k++) v[k] += amount * (surface[k] - v[k]);
    return v;
}

// Terrain texture for a style, in [-1, 1]. scale multiplies the feature size (1 = the
// standard ~400 px features). jaggedness (0..1) adds sharp crests and peaks on the high
// ground of any style; 0 leaves the style as is ("Rolling hills" at 0 is exactly the
// original terrain texture).
export function terrainNoise(xs, ys, { seed = 1, style = "rolling", scale = 1, jaggedness = 0 } = {}) {
    const base = styleNoise(xs, ys, seed, style, 400 * scale);
    if (!(jaggedness > 0)) return base;
    return addJaggedness(base, xs, ys, seed, 400 * scale, Math.min(1, jaggedness));
}

// Sharp ridged crests at a third of the feature size, weighted toward high ground (so
// valleys stay smooth). The crests also dig small pockets that would each hold a lake, so
// those are partly filled - but only back up to the style's own ground level, never
// above it, so the style's own basins and lakes are left as they were.
function addJaggedness(base, xs, ys, seed, wavelength, amount) {
    const crests = normalize(fractalNoise2D(xs, ys, { seed: seed + 2, wavelength: wavelength / 3, octaves: 3, gain: 0.5, ridged: true }));
    const v = Float32Array.from(base);
    for (let k = 0; k < v.length; k++) {
        const high = (base[k] + 1) / 2;
        v[k] += 0.6 * amount * crests[k] * high * high;
    }
    const { surface } = computeLakes(v, xs.length, ys.length, { minDepth: 0 });
    const fill = 0.85 * Math.min(1, amount / 0.3);
    for (let k = 0; k < v.length; k++) {
        const target = Math.min(surface[k], Math.max(base[k], v[k]));
        if (target > v[k]) v[k] += fill * (target - v[k]);
    }
    return normalize(v);
}

function styleNoise(xs, ys, seed, style, wavelength) {
    switch (style) {
        case "rugged": { // broad mountain masses with sharp ridges and peaks on the high ground
            const base = normalize(fractalNoise2D(xs, ys, { seed, wavelength, octaves: 2, gain: 0.4 }));
            const crests = normalize(fractalNoise2D(xs, ys, { seed: seed + 1, wavelength: wavelength / 3, octaves: 3, gain: 0.5, ridged: true }));
            for (let k = 0; k < base.length; k++) {
                const high = (base[k] + 1) / 2; // 0 in the lowest valleys .. 1 on the highest ground
                base[k] += 0.35 * crests[k] * high * high;
            }
            return normalize(partlyFillHollows(normalize(base), xs.length, ys.length, 0.85));
        }
        case "mesas": { // flat-topped plateaus and steps with cliffs between them
            const smooth = normalize(fractalNoise2D(xs, ys, { seed, wavelength, octaves: 3, gain: 0.35 }));
            const steps = terrace(Float32Array.from(smooth));
            // Keep a little of the original slope on the flats, so water (and rivers) can cross them
            for (let k = 0; k < steps.length; k++) steps[k] = 0.85 * steps[k] + 0.15 * smooth[k];
            return normalize(steps);
        }
        case "ridges": { // long parallel ridges and valleys, in a direction chosen by the seed
            const stretchAngle = ((seed * 0.6180339887) % 1) * Math.PI;
            return normalize(fractalNoise2D(xs, ys, { seed, wavelength, octaves: 3, gain: 0.35, stretch: 4, stretchAngle }));
        }
        default: // rolling hills
            return fractalNoise2D(xs, ys, { seed, wavelength, octaves: 3, gain: 0.35 });
    }
}
