export function deg2rad(d) { return (d * Math.PI) / 180; }

// The parameters that shape each point of extreme temperature ("influencer"),
// shared by the popover sliders, the UI state, and the influencer objects.
export const INFLUENCER_PARAMS = ["amp", "sigx", "sigy", "theta"];

// A fresh random seed for the base field's noise pattern.
export function randomSeed() { return Math.floor(Math.random() * 1000000); }

// Simple 2D value-noise (for gentle base-field texture)
export function valueNoise2D(widthPx, heightPx, cell = 80, amp = 1.0, seed = 42) {
    // Make a coarse grid of random values, bilinear-interpolate to full size
    const rnd = mulberry32(seed);
    const gx = Math.ceil(widthPx / cell) + 2;
    const gy = Math.ceil(heightPx / cell) + 2;
    const grid = Array.from({ length: gy }, () =>
        Array.from({ length: gx }, () => rnd() * 2 - 1)
    );

    const noise = new Float32Array(widthPx * heightPx);
    for (let y = 0; y < heightPx; y++) {
        const fy = y / cell;
        const y0 = Math.floor(fy), ty = fy - y0;
        for (let x = 0; x < widthPx; x++) {
            const fx = x / cell;
            const x0 = Math.floor(fx), tx = fx - x0;
            const v00 = grid[y0][x0], v10 = grid[y0][x0 + 1];
            const v01 = grid[y0 + 1][x0], v11 = grid[y0 + 1][x0 + 1];
            // Smoothstep blend
            const sx = tx * tx * (3 - 2 * tx);
            const sy = ty * ty * (3 - 2 * ty);
            const a = v00 * (1 - sx) + v10 * sx;
            const b = v01 * (1 - sx) + v11 * sx;
            const v = a * (1 - sy) + b * sy;
            noise[y * widthPx + x] = v * amp;
        }
    }
    return noise;
}

// Deterministic PRNG
export function mulberry32(a) {
    return function () {
        let t = (a += 0x6D2B79F5);
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
