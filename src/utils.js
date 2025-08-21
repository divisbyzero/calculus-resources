
export function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }

export function deg2rad(d) { return (d * Math.PI) / 180; }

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
function mulberry32(a) {
    return function () {
        let t = (a += 0x6D2B79F5);
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// Palette: gentle blue11red
export function tempColor(t, tmin, tmax) {
    const z = (t - tmin) / Math.max(1e-9, (tmax - tmin));
    // perceptual-ish: indigo 12 cyan 12 yellow 12 red
    // keep desaturated for print-friendly look
    const stops = [
        [0.00, [50, 60, 160]],
        [0.33, [60, 150, 200]],
        [0.66, [250, 220, 100]],
        [1.00, [200, 70, 60]],
    ];
    const [a, b] = findSpan(stops, z);
    const tL = (z - a[0]) / (b[0] - a[0] || 1);
    const c = a[1].map((ai, i) => Math.round(ai * (1 - tL) + b[1][i] * tL));
    return `rgb(${c[0]},${c[1]},${c[2]})`;
}
function findSpan(stops, z) {
    if (z <= stops[0][0]) return [stops[0], stops[0]];
    for (let i = 0; i < stops.length - 1; i++) {
        if (z <= stops[i + 1][0]) return [stops[i], stops[i + 1]];
    }
    return [stops.at(-1), stops.at(-1)];
}

