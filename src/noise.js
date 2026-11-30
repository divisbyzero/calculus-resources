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
    rolling: "Hills and valleys",
    mesas: "Mesas and buttes",
    ridges: "Ridges and valleys",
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

// Mesas and buttes: flat-topped tablelands above a plain. raggedness (0..1, from the
// jaggedness slider) makes their edges more notched and breaks off more buttes.
function mesaNoise(xs, ys, seed, wavelength, raggedness) {
    // Where the tablelands are: broad shapes, with ragged edges from finer noise
    // (small outlying bumps above the caprock level become detached buttes)
    const broad = normalize(fractalNoise2D(xs, ys, { seed, wavelength, octaves: 2, gain: 0.4 }));
    const ragged = normalize(fractalNoise2D(xs, ys, { seed: seed + 3, wavelength: wavelength / 4, octaves: 3, gain: 0.5 }));
    const shape = Float32Array.from(broad, (b, k) => b + (0.35 + 0.6 * raggedness) * ragged[k]);
    // One hard caprock level: about a third of the map stands above it
    const caprock = quantile(shape, 0.68), band = 0.18;
    const out = new Float32Array(shape.length);
    for (let k = 0; k < out.length; k++) {
        // gentle undulation everywhere (so water can cross the flats) + the tableland step
        out[k] = 0.12 * broad[k] + mesaProfile((shape[k] - (caprock - band)) / band);
    }
    // The ragged edges enclose many small pockets along the tableland rims, each of which
    // would hold a pond; fill those most of the way (large lowland basins are left alone)
    const { lakes } = computeLakes(out, xs.length, ys.length, { minDepth: 0 });
    for (const lake of lakes) {
        if (lake.cells.length >= SMALL_POCKET_CELLS) continue;
        for (const c of lake.cells) out[c] += 0.97 * (lake.level - out[c]);
    }
    return normalize(out);
}

// Hollows smaller than this (grid cells; the map has 320 x 200) count as rim pockets
const SMALL_POCKET_CELLS = 200;

// The q-quantile (0..1) of the values
function quantile(v, q) {
    const sorted = Float32Array.from(v).sort();
    return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
}

// Height profile across a mesa's edge, for g from 0 (the plain) to 1 (the tabletop):
// a talus apron (fallen rock) rising gently over the first 60%, then a near-vertical
// cliff up to the flat caprock top
function mesaProfile(g) {
    if (g <= 0) return 0;
    if (g >= 1) return 1;
    if (g < 0.6) return 0.25 * (g / 0.6) ** 1.5;
    const t = (g - 0.6) / 0.4;
    return 0.25 + 0.75 * t * t * (3 - 2 * t);
}

// Terrain texture for a style, in [-1, 1]. scale multiplies the feature size (1 = the
// standard ~400 px features). jaggedness (0..1) adds sharp crests and peaks on the high
// ground of any style; 0 leaves the style as is ("Hills and valleys" at 0 is exactly the
// original terrain texture).
export function terrainNoise(xs, ys, { seed = 1, style = "rolling", scale = 1, jaggedness = 0 } = {}) {
    // Feature size zooms the terrain about the map's center (so the cliff and canyon, which
    // use the same zoom, scale along with it); at scale 1 the coordinates are used as is
    if (scale !== 1) [xs, ys] = zoomAboutCenter(xs, ys, scale);
    // Mesas keep flat caprock tops: for them, jaggedness means more ragged edges and buttes
    if (style === "mesas") return mesaNoise(xs, ys, seed, 400, Math.min(1, Math.max(0, jaggedness)));
    const base = styleNoise(xs, ys, seed, style, 400);
    if (!(jaggedness > 0)) return base;
    return addJaggedness(base, xs, ys, seed, 400, Math.min(1, jaggedness));
}

// Coordinates as seen when zoomed by `scale` about the center of the grid: features
// that are 400 px across in zoomed coordinates are 400 * scale px across on the map
export function zoomAboutCenter(xs, ys, scale) {
    const mx = (xs[0] + xs[xs.length - 1]) / 2, my = (ys[0] + ys[ys.length - 1]) / 2;
    return [Float32Array.from(xs, x => mx + (x - mx) / scale), Float32Array.from(ys, y => my + (y - my) / scale)];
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
        case "ridges": { // long parallel ridges and valleys, in a direction chosen by the seed
            const stretchAngle = ((seed * 0.6180339887) % 1) * Math.PI;
            return normalize(fractalNoise2D(xs, ys, { seed, wavelength, octaves: 3, gain: 0.35, stretch: 4, stretchAngle }));
        }
        default: // hills and valleys (id "rolling")
            return fractalNoise2D(xs, ys, { seed, wavelength, octaves: 3, gain: 0.35 });
    }
}
