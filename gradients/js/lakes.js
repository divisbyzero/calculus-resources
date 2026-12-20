// (The same file as contour-maps/src/lakes.js, the map generator's.)
// lakes.js
// Lakes for topographic maps: each closed hollow fills with water up to its spill
// point (the lowest gap in its rim), the way rain would fill it.
//
// Method: "priority-flood" (Barnes, Lehman & Mulla 2014). Water can leave the map
// across its edge and drains into the main water body (everything below the global
// water level). Starting from those outlets, cells are visited from the lowest
// reachable level upward; each newly reached cell's water surface is the higher of
// its own height and the level it was reached from. Cells whose surface ends up above
// their ground are under a lake; connected groups of them form individual lakes.

const NEIGHBOR_DI = [-1, 0, 1, -1, 1, -1, 0, 1];
const NEIGHBOR_DJ = [-1, -1, -1, 0, 0, 1, 1, 1];

// Minimal binary min-heap of (priority, cell) pairs in typed arrays
function makeHeap(capacity) {
    const pri = new Float64Array(capacity), item = new Int32Array(capacity);
    let size = 0;
    return {
        get size() { return size; },
        push(p, c) {
            let i = size++;
            while (i > 0) {
                const parent = (i - 1) >> 1;
                if (pri[parent] <= p) break;
                pri[i] = pri[parent]; item[i] = item[parent]; i = parent;
            }
            pri[i] = p; item[i] = c;
        },
        pop() { // returns the cell with the lowest priority
            const top = item[0];
            const p = pri[--size], c = item[size];
            let i = 0;
            for (;;) {
                let child = 2 * i + 1;
                if (child >= size) break;
                if (child + 1 < size && pri[child + 1] < pri[child]) child++;
                if (pri[child] >= p) break;
                pri[i] = pri[child]; item[i] = item[child]; i = child;
            }
            pri[i] = p; item[i] = c;
            return top;
        },
    };
}

// values: ground heights on an nx × ny grid (row by row).
// waterLevel: the global water level (cells below it are already water), or null.
// minDepth: lakes shallower than this are left out (e.g. tiny dips in rough terrain).
// Returns { lakes: [{ id, level, cells, maxDepth }], levelAt, receiver, order, seaLevel, surface }:
//   surface  - per cell, the water surface if every hollow were filled to its spill point
//   levelAt  - per cell, the surface level of the lake covering it (NaN if none)
//   receiver - per cell, the neighbouring cell its water flows to (-1 at outlets: the map
//              edge and the main water body). A cell is reached from its lowest already-
//              reached neighbour, so this is the downhill direction, and through a lake it
//              leads to the lake's spill point.
//   order    - cells in the order they were reached (outlets first, then upstream)
// keep (optional): (lake, receiver, order) => boolean, deciding which hollows become lakes
// instead of the minDepth rule (used to also keep shallow hollows that rivers flow through).
export function computeLakes(values, nx, ny, { waterLevel = null, minDepth = 0, keep = null } = {}) {
    const n = nx * ny;
    const surface = new Float32Array(n);
    const done = new Uint8Array(n);
    const receiver = new Int32Array(n).fill(-1);
    const order = new Int32Array(n);
    let reached = 0;
    const heap = makeHeap(n);
    const seaLevel = waterLevel === null || !Number.isFinite(waterLevel) ? -Infinity : waterLevel;

    // Outlets: the map edge, and the main water body (at the global water level)
    for (let k = 0; k < n; k++) {
        const i = k % nx, j = (k - i) / nx;
        const isSea = values[k] < seaLevel;
        if (isSea || i === 0 || j === 0 || i === nx - 1 || j === ny - 1) {
            surface[k] = isSea ? seaLevel : values[k];
            done[k] = 1;
            heap.push(surface[k], k);
        }
    }
    while (heap.size > 0) {
        const c = heap.pop();
        order[reached++] = c;
        const ci = c % nx, cj = (c - ci) / nx;
        for (let d = 0; d < 8; d++) {
            const i = ci + NEIGHBOR_DI[d], j = cj + NEIGHBOR_DJ[d];
            if (i < 0 || j < 0 || i >= nx || j >= ny) continue;
            const nb = j * nx + i;
            if (done[nb]) continue;
            done[nb] = 1;
            receiver[nb] = c;
            surface[nb] = Math.max(values[nb], surface[c]);
            heap.push(surface[nb], nb);
        }
    }

    // Group lake cells (surface above ground, and above the main water) into lakes
    const levelAt = new Float32Array(n).fill(NaN);
    const lakeId = new Int32Array(n).fill(-1);
    const isLake = k => surface[k] > values[k] && surface[k] > seaLevel;
    const lakes = [];
    const stack = [];
    for (let start = 0; start < n; start++) {
        if (lakeId[start] !== -1 || !isLake(start)) continue;
        const id = lakes.length;
        const cells = [];
        let maxDepth = 0;
        lakeId[start] = id; stack.push(start);
        while (stack.length) {
            const c = stack.pop();
            cells.push(c);
            maxDepth = Math.max(maxDepth, surface[c] - values[c]);
            const ci = c % nx, cj = (c - ci) / nx;
            for (let d = 0; d < 8; d++) {
                const i = ci + NEIGHBOR_DI[d], j = cj + NEIGHBOR_DJ[d];
                if (i < 0 || j < 0 || i >= nx || j >= ny) continue;
                const nb = j * nx + i;
                if (lakeId[nb] !== -1 || !isLake(nb)) continue;
                lakeId[nb] = id; stack.push(nb);
            }
        }
        lakes.push({ id, level: surface[start], cells, maxDepth });
    }
    const kept = lakes.filter(keep ? l => keep(l, receiver, order) : l => l.maxDepth >= minDepth);
    for (const lake of kept) for (const c of lake.cells) levelAt[c] = lake.level;
    return { lakes: kept, levelAt, receiver, order, seaLevel, surface };
}

// A grid whose 0-contour is exactly the lakes' shorelines: inside a lake it is
// (lake level − ground) > 0; on cells bordering a lake it is (that lake's level −
// ground) < 0, so the zero crossing falls where the ground meets the lake surface;
// everywhere else it is a large negative number.
export function lakeShoreField(values, nx, ny, levelAt) {
    const n = nx * ny;
    const field = new Float32Array(n).fill(-1e6);
    for (let k = 0; k < n; k++) {
        const L = levelAt[k];
        if (Number.isNaN(L)) continue;
        field[k] = L - values[k];
        const ci = k % nx, cj = (k - ci) / nx;
        for (let d = 0; d < 8; d++) {
            const i = ci + NEIGHBOR_DI[d], j = cj + NEIGHBOR_DJ[d];
            if (i < 0 || j < 0 || i >= nx || j >= ny) continue;
            const nb = j * nx + i;
            if (Number.isNaN(levelAt[nb]) && field[nb] === -1e6) field[nb] = L - values[nb];
        }
    }
    return field;
}
