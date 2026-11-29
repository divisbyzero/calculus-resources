// noise.js
// Natural-looking terrain texture: seeded 2D simplex noise, summed over several
// octaves (broad swells plus progressively smaller, fainter bumps).
//
// Simplex noise (Ken Perlin's design; this follows Stefan Gustavson's public-domain
// reference implementation) interpolates over a triangular lattice, so unlike value
// noise on a square grid it has no boxy, axis-aligned artifacts.

import { mulberry32 } from "./utils.js";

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
export function fractalNoise2D(xs, ys, { seed = 1, wavelength = 280, octaves = 4, gain = 0.5, lacunarity = 2 } = {}) {
    const noise = makeSimplexNoise(seed);
    const nx = xs.length, ny = ys.length;
    const out = new Float32Array(nx * ny);
    let norm = 0;
    for (let o = 0, amp = 1; o < octaves; o++, amp *= gain) norm += amp;

    for (let o = 0, amp = 1, freq = 1 / wavelength; o < octaves; o++, amp *= gain, freq *= lacunarity) {
        const angle = 0.7 * o + 0.3;
        const c = Math.cos(angle) * freq, s = Math.sin(angle) * freq;
        const off = 31.7 * (o + 1); // decorrelate octaves
        const w = amp / norm;
        let k = 0;
        for (let j = 0; j < ny; j++) {
            const y = ys[j];
            for (let i = 0; i < nx; i++, k++) {
                const x = xs[i];
                out[k] += w * noise(c * x - s * y + off, s * x + c * y - off);
            }
        }
    }
    for (let k = 0; k < out.length; k++) out[k] = Math.max(-1, Math.min(1, out[k]));
    return out;
}
