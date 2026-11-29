// extrema.js
// Finds the peaks (local maxima) and pits (local minima) of a gridded surface that
// stand out from the terrain, using topographic prominence.
//
// Prominence of a peak = its height above the highest "pass" (saddle) on the way to
// any higher ground. It is computed by "flooding" the surface from the top down:
// cells are added in order of decreasing height, joined to already-added neighbours
// with union-find. When two separate summits' regions first touch, the lower summit's
// prominence is its height minus the height of that meeting cell (the saddle).
// Pits are the same computation on the upside-down surface.

// The 8 surrounding cells, as column / row offsets
const NEIGHBOR_DI = [-1, 0, 1, -1, 1, -1, 0, 1];
const NEIGHBOR_DJ = [-1, -1, -1, 0, 0, 1, 1, 1];

// Cell indices ordered from highest to lowest value. Each value's float32 bit pattern
// is turned into an order-preserving integer and packed with the cell index into one
// float64, so the fast built-in numeric typed-array sort does the work (a comparator
// sort over a whole map's cells is several times slower).
function indicesByHeightDescending(values) {
    const n = values.length;
    const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer);
    const keys = new Float64Array(n);
    for (let k = 0; k < n; k++) {
        f32[0] = values[k];
        const bits = u32[0];
        const sortable = (bits & 0x80000000) ? (~bits >>> 0) : (bits | 0x80000000) >>> 0;
        keys[k] = sortable * 131072 + k; // 2^17 slots for the index; exact below 2^53
    }
    keys.sort();
    const order = new Uint32Array(n);
    for (let o = 0; o < n; o++) order[o] = keys[n - 1 - o] % 131072;
    return order;
}

// Returns [{ i, j, value, prominence }] for summits of `values` (nx × ny, row by row)
// with prominence >= minProminence. `sign` = -1 finds pits instead (by flipping the
// surface); the reported value is always the real height. Summits on the grid's border
// are skipped, since the terrain may keep rising beyond the map edge.
// `order` lists cells from highest to lowest of `values`; for pits it is passed reversed.
// (Written with plain index arithmetic and no per-step allocations: it runs on every
// redraw over ~64,000 cells.)
function summits(values, nx, ny, minProminence, sign, order) {
    const n = nx * ny;
    const parent = new Int32Array(n).fill(-1); // -1: not yet added
    const top = new Int32Array(n);             // root -> highest cell of its region
    const prominence = new Float32Array(n).fill(-1);
    const find = k => {
        let r = k;
        while (parent[r] !== r) r = parent[r];
        while (parent[k] !== r) { const next = parent[k]; parent[k] = r; k = next; }
        return r;
    };

    for (let o = 0; o < n; o++) {
        const c = order[o];
        parent[c] = c; top[c] = c;
        const hc = sign * values[c];
        const ci = c % nx, cj = (c - ci) / nx;
        for (let d = 0; d < 8; d++) {
            const i = ci + NEIGHBOR_DI[d], j = cj + NEIGHBOR_DJ[d];
            if (i < 0 || j < 0 || i >= nx || j >= ny) continue;
            const nb = j * nx + i;
            if (parent[nb] === -1) continue;
            const ra = find(c), rb = find(nb);
            if (ra === rb) continue;
            const pa = top[ra], pb = top[rb];
            // The lower summit's region meets higher ground here: c is its saddle
            if (sign * values[pa] >= sign * values[pb]) {
                prominence[pb] = sign * values[pb] - hc;
                parent[rb] = ra; // merge into the higher summit's region
            } else {
                prominence[pa] = sign * values[pa] - hc;
                parent[ra] = rb;
                top[rb] = pb;
            }
        }
    }
    // The single remaining region's summit is the overall highest point
    if (n > 0) prominence[order[0]] = sign * (values[order[0]] - values[order[n - 1]]);

    const out = [];
    for (let k = 0; k < n; k++) {
        if (prominence[k] < minProminence || prominence[k] <= 0) continue;
        const i = k % nx, j = (k - i) / nx;
        if (i === 0 || j === 0 || i === nx - 1 || j === ny - 1) continue;
        out.push({ i, j, value: values[k], prominence: prominence[k] });
    }
    return out.sort((a, b) => b.prominence - a.prominence);
}

// Peaks and pits with prominence >= minProminence, most prominent first
export function findExtrema(values, nx, ny, { minProminence = 0 } = {}) {
    if (nx * ny > 131072) throw new Error("findExtrema: grid too large"); // index packing limit
    const order = indicesByHeightDescending(values);
    return {
        peaks: summits(values, nx, ny, minProminence, 1, order),
        pits: summits(values, nx, ny, minProminence, -1, order.slice().reverse()),
    };
}
