import { valueNoise2D, deg2rad, mulberry32 } from "./utils.js";
import { terrainNoise } from "./noise.js";
import { curveCoordinates, applyCliff, applyCanyon, CLIFF_CURVE, CANYON_CURVE, cliffSeed, canyonSeed,
    applyVolcano, volcanoSeed, applyPass, passSeed } from "./landforms.js";

export function createGrid(frame, nx = 320, ny = 200) {
    // Regular grid over the frame (screen-space px)
    const xs = Float32Array.from({ length: nx }, (_, i) => frame.x + (i / (nx - 1)) * frame.width);
    const ys = Float32Array.from({ length: ny }, (_, j) => frame.y + (j / (ny - 1)) * frame.height);
    return { xs, ys, nx, ny };
}

export function computeBaseField(frame, grid, params) {
    const { ys, nx, ny } = grid;
    const { beta = 25, noiseAmp = 1.5, seed = 1337, tmin = 60 } = params;

    const T0 = tmin;      // baseline mean temperature (°F)
    // Generate noise at grid resolution (nx × ny) to avoid large per-pixel arrays and expensive indexing.
    // This is sufficient for gentle texture and much faster to compute.
    const noise = valueNoise2D(nx, ny, Math.max(8, Math.floor(Math.min(nx, ny) / 4)), 1.0, seed);

    const values = new Float32Array(nx * ny);
    let k = 0;
    for (let j = 0; j < ny; j++) {
        const v = (ys[j] - frame.y) / frame.height; // 0 (top) → 1 (bottom)
        for (let i = 0; i < nx; i++, k++) {
            const n = noise[j * nx + i] || 0;
            values[k] = T0 + beta * v + noiseAmp * n;
        }
    }
    return values;
}

// cutoff (optional, e.g. 9): give each bump a definite edge. A Gaussian never quite
// reaches zero, so on perfectly flat ground its faint tail would sit a hair below the
// surrounding level for a long way (making contours at that level trace rounding noise,
// and lakes spread over the whole tail). With a cutoff, each bump is shifted and rescaled
// to reach exactly zero where q = cutoff (q = r^2 / 2 sigma^2, so cutoff 9 is sqrt(18),
// about 4.24 standard deviations out), changing its shape by at most e^-9 (about 0.01%)
// of its height.
export function applyInfluencers(values, grid, influencers, { cutoff = null } = {}) {
    const { xs, ys, nx, ny } = grid;
    let k = 0;
    const floorAt = cutoff ? Math.exp(-cutoff) : 0;
    const rescale = cutoff ? 1 / (1 - floorAt) : 1;

    // Precompute rotation terms for each influencer
    const infs = influencers.map(d => {
        const th = deg2rad(d.theta || 0);
        const c = Math.cos(th), s = Math.sin(th);
        return { ...d, c, s, sigx2: (d.sigx || 1) ** 2, sigy2: (d.sigy || 1) ** 2 };
    });

    for (let j = 0; j < ny; j++) {
        for (let i = 0; i < nx; i++, k++) {
            const x = xs[i], y = ys[j];
            let dt = 0;
            for (const f of infs) {
                const dx = x - f.x, dy = y - f.y;
                // rotate by -theta (align with influencer axes)
                const xr = f.c * dx + f.s * dy;
                const yr = -f.s * dx + f.c * dy;
                const q = (xr * xr) / (2 * f.sigx2) + (yr * yr) / (2 * f.sigy2);
                if (cutoff) { if (q < cutoff) dt += f.amp * (Math.exp(-q) - floorAt) * rescale; }
                else dt += f.amp * Math.exp(-q);
            }
            values[k] += dt;
        }
    }
    return values;
}

// The terrain texture depends only on the seed and grid, not on the sliders, so the
// last one is reused - dragging a hill or moving a slider doesn't recompute it.
// A few entries, so switching between the full and the quick (half-resolution) grid
// while dragging doesn't recompute the terrain each time
const terrainNoiseCache = new Map();
function cachedTerrainNoise(grid, seed, style, scale, jaggedness) {
    const key = `${seed}|${style}|${scale}|${jaggedness}|${grid.nx}|${grid.ny}|${grid.xs[0]}|${grid.ys[0]}|${grid.xs[grid.nx - 1]}|${grid.ys[grid.ny - 1]}`;
    if (!terrainNoiseCache.has(key)) {
        if (terrainNoiseCache.size >= 4) terrainNoiseCache.delete(terrainNoiseCache.keys().next().value);
        terrainNoiseCache.set(key, terrainNoise(grid.xs, grid.ys, { seed, style, scale, jaggedness }));
    }
    return terrainNoiseCache.get(key);
}

// The courses of the cliff and canyon depend only on the seed and grid: cache them too
const curveCache = new Map();
function cachedCurve(grid, seed, shape, scale) {
    const key = `${seed}|${shape.amplitude}|${scale}|${grid.nx}|${grid.ny}|${grid.xs[0]}|${grid.ys[0]}`;
    if (!curveCache.has(key)) {
        if (curveCache.size > 8) curveCache.clear();
        curveCache.set(key, curveCoordinates(grid.xs, grid.ys, seed, shape, scale));
    }
    return curveCache.get(key);
}

// The volcano's base radius at 100% feature size, px (it scales with the feature size)
const VOLCANO_RADIUS = 170;

// The mountain pass's size at 100% feature size, px: each peak's distance from the saddle,
// how far the ground falls beyond the peaks, and how far it falls to either side
const PASS_SPACING = 95, PASS_FALLOFF = 190, PASS_HALF_WIDTH = 190;

// Where the mountain pass goes, and which way its ridge runs: a random direction, near
// the middle of the map. With a volcano in the middle, it goes beside the volcano
// instead, with its ridge running around it, so the two don't merge.
function passPlacement(xs, ys, scale, seed, variant, besideVolcano) {
    const rnd = mulberry32(passSeed(seed, variant) ^ 0x9e3779b9);
    const mx = (xs[0] + xs[xs.length - 1]) / 2, my = (ys[0] + ys[ys.length - 1]) / 2;
    const w = xs[xs.length - 1] - xs[0], h = ys[ys.length - 1] - ys[0];
    if (!besideVolcano) {
        return { cx: mx + w * (rnd() - 0.5) * 0.25, cy: my + h * (rnd() - 0.5) * 0.25, angle: rnd() * Math.PI };
    }
    // Mostly to the east or west, where the (wide) map has the most room
    const dir = (rnd() < 0.5 ? 0 : Math.PI) + (rnd() - 0.5) * 0.8;
    const dist = (VOLCANO_RADIUS + 0.5 * PASS_HALF_WIDTH) * scale;
    return { cx: mx + dist * Math.cos(dir), cy: my + dist * Math.sin(dir), angle: dir + Math.PI / 2 };
}

// Topographic starting surface: a tilted plane plus natural-looking random terrain.
// style / scale / jaggedness: the terrain style (see TERRAIN_STYLES), feature-size
// multiplier, and how much sharp crest detail to add (0..1).
// cliff / canyon (optional): { height, variant } / { depth, width, variant } to add a cliff /
// cut a canyon (width: a multiplier, 1 = normal); variant picks a different course for the
// same terrain seed.
// volcano (optional): { height, crater, variant } to raise a volcano in the middle of the
// map; crater is the crater's width as a fraction (0..1) of the volcano's.
// pass (optional): { height, depth, variant } to raise two peaks with a saddle between
// them; depth is how far the saddle is below the peaks, as a fraction (0..1) of their height.
// `base` is the elevation at the map's center; the plane rises by `riseNS` from the
// south edge to the north edge and by `riseEW` from the west edge to the east edge
// (negative values fall instead), so together they give any tilt direction.
export function computeTerrainField(frame, grid, params) {
    const { xs, ys, nx, ny } = grid;
    const { base = 1000, riseNS = 0, riseEW = 0, noiseAmp = 0, seed = 1337, style = "rolling", scale = 1, jaggedness = 0,
        cliff = null, canyon = null, volcano = null, pass = null } = params;
    const noise = cachedTerrainNoise(grid, seed, style, scale, jaggedness);

    const values = new Float32Array(nx * ny);
    let k = 0;
    for (let j = 0; j < ny; j++) {
        const v = (ys[j] - frame.y) / frame.height; // 0 (north edge) → 1 (south edge)
        for (let i = 0; i < nx; i++, k++) {
            const u = (xs[i] - frame.x) / frame.width; // 0 (west edge) → 1 (east edge)
            values[k] = base + riseNS * (0.5 - v) + riseEW * (u - 0.5) + noiseAmp * (noise[j * nx + i] || 0);
        }
    }
    // The volcano first, so a cliff or canyon crossing it cuts through it
    if (volcano && volcano.height) applyVolcano(values, xs, ys, {
        cx: (xs[0] + xs[nx - 1]) / 2, cy: (ys[0] + ys[ny - 1]) / 2, height: volcano.height,
        radius: VOLCANO_RADIUS * scale, crater: volcano.crater || 0, seed: volcanoSeed(seed, volcano.variant || 0)
    });
    if (pass && pass.height) applyPass(values, xs, ys, { ...passPlacement(xs, ys, scale, seed, pass.variant || 0, !!(volcano && volcano.height)),
        height: pass.height, depth: pass.depth ?? 0.4, spacing: PASS_SPACING * scale, falloff: PASS_FALLOFF * scale,
        halfWidth: PASS_HALF_WIDTH * scale, seed: passSeed(seed, pass.variant || 0) });
    if (cliff && cliff.height) applyCliff(values, cachedCurve(grid, cliffSeed(seed, cliff.variant || 0), CLIFF_CURVE, scale), cliff.height);
    if (canyon && canyon.depth) applyCanyon(values, xs, ys, cachedCurve(grid, canyonSeed(seed, canyon.variant || 0), CANYON_CURVE, scale), canyon.depth,
        { width: canyon.width || 1, seed: canyonSeed(seed, canyon.variant || 0), cellSize: Math.max(xs[1] - xs[0], ys[1] - ys[0]) / scale });
    return values;
}
