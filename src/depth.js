// depth.js
// Depth maps (bathymetry) of a lake or a stretch of coast.
//
// The map's value is the water depth, d = (water surface) - (ground), so it is positive
// in the water and negative on land. Its zero contour is the shoreline, so lake shores,
// coastlines, and the edges of islands all come out of contouring automatically, always
// at depth 0. The ground itself is built like a topographic map's: the same terrain
// texture and landforms (a cliff becomes a drop-off, a canyon a channel, and a volcano
// an underwater volcano or a volcanic island), set into a basin (a lake) or onto a sloping
// shelf (a coast).

import { computeTerrainField } from "./field.js";
import { terrainNoise } from "./noise.js";

// Where the shoreline sits before the terrain moves it about:
// a lake's shore is this far out from the center (1 = the middle of each map edge)...
const LAKE_SHORE_RADIUS = 0.78;
// ...and a coast's shore is this far across the map from its land side
const COAST_SHORE_FRACTION = 0.25;
// How far the shoreline wanders in and out (bays and points), as a fraction of the above
const SHORE_WANDER = 0.32;
// Depth profile: below 1, the bottom drops off quickly near shore and flattens out in deep water
const PROFILE_POWER = 0.7;

export const LAND_SIDES = ["west", "north", "east", "south"];

// The shoreline's wandering depends only on the seed, feature size, and grid: cache it
const shoreNoiseCache = new Map();
function shoreNoise(grid, seed, scale) {
    const key = `${seed}|${scale}|${grid.nx}|${grid.ny}|${grid.xs[0]}|${grid.ys[0]}|${grid.xs[grid.nx - 1]}|${grid.ys[grid.ny - 1]}`;
    if (!shoreNoiseCache.has(key)) {
        if (shoreNoiseCache.size >= 4) shoreNoiseCache.delete(shoreNoiseCache.keys().next().value);
        shoreNoiseCache.set(key, terrainNoise(grid.xs, grid.ys, { seed: seed + 101, style: "rolling", scale: scale * 1.1 }));
    }
    return shoreNoiseCache.get(key);
}

// Depth field (positive in the water, negative on land) for a lake or a coast.
// params:
//   waterBody  - "lake" (closed shoreline inside the map) or "coast" (open water off one side)
//   landSide   - for a coast, which edge the land is on: "west", "north", "east", or "south"
//   maxDepth   - how deep the basin or shelf gets before the terrain and landforms are added
//   relief     - how far the terrain texture raises and lowers the bottom
//   seed, style, scale, jaggedness - terrain texture, as on topographic maps
//   cliff, canyon, volcano - landforms, as for computeTerrainField (heights are of the ground)
export function computeDepthField(frame, grid, params) {
    const { xs, ys, nx, ny } = grid;
    const { waterBody = "lake", landSide = "west", maxDepth = 100, relief = 0, seed = 1337,
        style = "rolling", scale = 1, jaggedness = 0, cliff = null, canyon = null, volcano = null } = params;

    // The bottom's texture and landforms, as heights of the ground (0 on average)
    const ground = computeTerrainField(frame, grid, {
        base: 0, riseNS: 0, riseEW: 0, noiseAmp: relief, seed, style, scale, jaggedness, cliff, canyon, volcano,
    });
    const wander = shoreNoise(grid, seed, scale);

    const values = new Float32Array(nx * ny);
    let k = 0;
    for (let j = 0; j < ny; j++) {
        const v = (ys[j] - frame.y) / frame.height; // 0 (north edge) -> 1 (south edge)
        for (let i = 0; i < nx; i++, k++) {
            const u = (xs[i] - frame.x) / frame.width; // 0 (west edge) -> 1 (east edge)
            const s = waterBody === "coast"
                ? coastShape(u, v, landSide, wander[k])
                : lakeShape(u, v, wander[k]);
            values[k] = basinDepth(s, maxDepth) - ground[k];
            if (waterBody !== "coast") values[k] = Math.min(values[k], lakeEdgeCap(u, v, maxDepth, relief));
        }
    }
    return values;
}

// s > 0 in the water (1 at the deepest part of the basin), s < 0 on land, 0 at the shore
function lakeShape(u, v, wander) {
    const px = 2 * u - 1, py = 2 * v - 1; // -1..1 across the map
    const r = Math.hypot(px, py) * (1 + SHORE_WANDER * wander);
    return 1 - (r / LAKE_SHORE_RADIUS) ** 2;
}

// Near the map's edge a lake can be at most this deep, falling to dry land at the edge
// itself, so its wandering shoreline always closes up inside the map. Only water that
// would otherwise reach the edge is affected; land there keeps its own height.
const EDGE_BAND = 0.08;
function lakeEdgeCap(u, v, maxDepth, relief) {
    const e = Math.min(u, 1 - u, v, 1 - v);
    if (e >= EDGE_BAND) return Infinity;
    const c = 0.1 * maxDepth + relief;
    return c * (2 * e / EDGE_BAND - 1); // +c at the band's inner edge, -c at the map edge
}

function coastShape(u, v, landSide, wander) {
    // How far across the map from the land side: 0 at that edge, 1 at the opposite one
    const w = landSide === "east" ? 1 - u : landSide === "north" ? v : landSide === "south" ? 1 - v : u;
    const offshore = w - COAST_SHORE_FRACTION * (1 + SHORE_WANDER * 2 * wander);
    return offshore / (1 - COAST_SHORE_FRACTION);
}

// Depth for a basin shape value s: steepening toward the shore in the water; on land, the
// ground rises from the shore and levels off at LAND_RISE times the water's depth
const LAND_RISE = 0.6;
function basinDepth(s, maxDepth) {
    return s > 0 ? maxDepth * Math.min(s, 1.5) ** PROFILE_POWER : -maxDepth * LAND_RISE * (1 - Math.exp(2.5 * s));
}

// Keep only the main body of water: the largest connected area where the depth is
// positive. Smaller, separate patches (puddles in hollows on land, or a hole someone dug
// on dry ground) become land, set to `landValue`. Islands in the main water are kept.
// Changes `values` in place and returns it.
export function keepMainWater(values, nx, ny, landValue = -1) {
    const label = new Int32Array(nx * ny).fill(-1);
    const sizes = [];
    const stack = [];
    for (let start = 0; start < values.length; start++) {
        if (!(values[start] > 0) || label[start] !== -1) continue;
        const id = sizes.length;
        let size = 0;
        label[start] = id;
        stack.push(start);
        while (stack.length) {
            const c = stack.pop();
            size++;
            const i = c % nx, j = (c - i) / nx;
            for (let dj = -1; dj <= 1; dj++) {
                const jj = j + dj;
                if (jj < 0 || jj >= ny) continue;
                for (let di = -1; di <= 1; di++) {
                    const ii = i + di;
                    if (ii < 0 || ii >= nx || (di === 0 && dj === 0)) continue;
                    const n = jj * nx + ii;
                    if (label[n] === -1 && values[n] > 0) { label[n] = id; stack.push(n); }
                }
            }
        }
        sizes.push(size);
    }
    if (sizes.length <= 1) return values;
    let main = 0;
    for (let id = 1; id < sizes.length; id++) if (sizes[id] > sizes[main]) main = id;
    for (let c = 0; c < values.length; c++) {
        if (label[c] !== -1 && label[c] !== main) values[c] = landValue;
    }
    return values;
}
