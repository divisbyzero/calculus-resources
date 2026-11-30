// rivers.js
// Rivers for topographic maps, from the flow directions computed with the lakes
// (each cell drains to its lowest neighbour; lakes drain through their spill points).
//
// 1. Flow accumulation: every cell starts with one unit of water (its own rainfall)
//    and passes everything it has downstream, visiting cells from upstream to downstream.
// 2. Cells on land carrying at least `threshold` units are river cells.
// 3. River cells are traced into polyline segments that end at junctions (where two
//    rivers meet), at a lake or the main water, or at the map edge. Each segment
//    carries its flow so it can be drawn wider downstream.

// "River amount" slider (1 = a few big rivers ... 10 = many small streams) -> the
// number of upstream cells needed to make a river
export function riverThreshold(amount) {
    const a = Math.min(10, Math.max(1, Math.round(amount)));
    return Math.round(6000 * 0.6 ** (a - 1));
}

// A fixed pseudo-random number in [0, 1) for each cell, so maps are reproducible
function cellRandom(k) {
    let h = Math.imul(k ^ 0x9e3779b9, 0x85ebca6b);
    h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
}

// Where each cell's water goes. The lake computation's receivers point to each cell's
// *lowest* neighbour, which favours diagonal neighbours (they are farther away, so
// usually lower) and makes rivers run in long 45-degree lines. Here each cell instead
// drains along the steepest slope, choosing only among neighbours that the filling
// reached earlier - that keeps the flow free of loops and in an order where everything
// upstream is counted first. Cells with no such lower neighbour (lake beds, flat filled
// hollows, spill points) keep the original receiver, and outlets stay outlets.
//
// With only 8 directions available, a river heading slightly off a compass direction
// would still run dead straight along it. So the diagonal distance is the "Rho8" random
// value 2 - r (r in [0, 1), fixed per cell) instead of a fixed sqrt(2): on average each
// river follows its true direction, wandering slightly like a real stream.
export function drainageReceivers(values, nx, ny, receiver, order) {
    const n = nx * ny;
    const rank = new Int32Array(n);
    for (let o = 0; o < n; o++) rank[order[o]] = o;
    const out = Int32Array.from(receiver);
    for (let c = 0; c < n; c++) {
        if (receiver[c] < 0) continue; // outlets (map edge, main water) drain off the map / into the sea
        const ci = c % nx, cj = (c - ci) / nx;
        let best = -1, bestSlope = 0;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
            if (!di && !dj) continue;
            const i = ci + di, j = cj + dj;
            if (i < 0 || j < 0 || i >= nx || j >= ny) continue;
            const k = j * nx + i;
            if (rank[k] >= rank[c]) continue;
            const slope = (values[c] - values[k]) / (di && dj ? 2 - cellRandom(c) : 1);
            if (slope > bestSlope) { bestSlope = slope; best = k; }
        }
        if (best >= 0) out[c] = best;
    }
    return out;
}

// Water passing through each cell: its own unit plus everything upstream
export function flowAccumulation(order, receiver) {
    const n = order.length;
    const flow = new Float64Array(n).fill(1);
    for (let o = n - 1; o >= 0; o--) {
        const c = order[o], r = receiver[c];
        if (r >= 0) flow[r] += flow[c];
    }
    return flow;
}

// Smallest shallow hollow that turns into a pond when a river flows through it (cells)
export const MIN_POND_CELLS = 20;

// Lake rule when rivers are shown: hollows at least minDepth deep, plus shallow hollows a
// river flows through (they fill into ponds; otherwise the river would cross the flat,
// filled hollow in an unnatural straight line)
export function lakeOrPond(minDepth, threshold, values, nx, ny) {
    let flow = null;
    return (lake, receiver, order) => {
        if (lake.maxDepth >= minDepth) return true;
        if (lake.cells.length < MIN_POND_CELLS) return false;
        if (!flow) flow = flowAccumulation(order, drainageReceivers(values, nx, ny, receiver, order));
        return lake.cells.some(c => flow[c] >= threshold);
    };
}

// values, nx, ny: the ground grid; hydro: { receiver, order, levelAt, seaLevel } from computeLakes.
// Returns [{ cells: [k, ...], points: [[i, j], ...], flow }]: cells listed downstream;
// points are the same in grid coordinates, except that an end in a lake or the main
// water is moved to exactly where the ground meets the water surface (so rivers stop
// at the shoreline instead of poking into the water); flow is the accumulation at the
// segment's last land cell.
export function computeRivers(values, nx, ny, hydro, { threshold }) {
    const { order, levelAt, seaLevel } = hydro;
    const receiver = drainageReceivers(values, nx, ny, hydro.receiver, order);
    const n = nx * ny;
    const isWater = k => values[k] < seaLevel || !Number.isNaN(levelAt[k]);
    const waterLevelAt = k => (Number.isNaN(levelAt[k]) ? seaLevel : levelAt[k]);
    const ij = k => [k % nx, Math.floor(k / nx)];
    // Point between land cell a and water cell w where the ground is at the water's surface
    const shorePoint = (a, w) => {
        const L = waterLevelAt(w), va = values[a], vw = values[w];
        const t = va > vw ? Math.min(1, Math.max(0, (va - L) / (va - vw))) : 0.5;
        const [ai, aj] = ij(a), [wi, wj] = ij(w);
        return [ai + t * (wi - ai), aj + t * (wj - aj)];
    };

    const flow = flowAccumulation(order, receiver);

    const isRiver = new Uint8Array(n);
    for (let k = 0; k < n; k++) if (flow[k] >= threshold && !isWater(k)) isRiver[k] = 1;

    // How many river cells flow into each river cell: 0 = a source, 2+ = a junction
    const inflows = new Uint8Array(n);
    for (let k = 0; k < n; k++) if (isRiver[k] && receiver[k] >= 0 && isRiver[receiver[k]]) inflows[receiver[k]]++;

    const segments = [];
    for (let s = 0; s < n; s++) {
        if (!isRiver[s] || inflows[s] === 1) continue; // segments start at sources and junctions
        const cells = [];
        // A river leaving a lake: start at the lake's edge so the line touches the shoreline
        if (inflows[s] === 0) {
            let best = -1;
            const si = s % nx, sj = (s - si) / nx;
            for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
                const i = si + di, j = sj + dj;
                if ((di || dj) && i >= 0 && j >= 0 && i < nx && j < ny) {
                    const k = j * nx + i;
                    if (receiver[k] === s && isWater(k) && (best < 0 || flow[k] > flow[best])) best = k;
                }
            }
            if (best >= 0) cells.push(best);
        }
        let cur = s;
        cells.push(cur);
        for (;;) {
            const r = receiver[cur];
            if (r < 0) break;                         // ran off the map edge
            if (isWater(r)) { cells.push(r); break; } // reached a lake or the main water
            cells.push(r);
            if (inflows[r] >= 2) break;               // joined another river: next segment starts here
            cur = r;
        }
        const points = cells.map(ij);
        if (cells.length > 1 && isWater(cells[0])) points[0] = shorePoint(cells[1], cells[0]);
        const last = cells.length - 1;
        if (last > 0 && isWater(cells[last])) points[last] = shorePoint(cells[last - 1], cells[last]);
        segments.push({ cells, points, flow: flow[cur] });
    }
    return segments;
}

// Chaikin corner cutting: smooths a polyline (keeping its end points) so rivers
// traced along grid cells don't zigzag
export function smoothPolyline(points, iterations = 2) {
    let pts = points;
    for (let it = 0; it < iterations && pts.length > 2; it++) {
        const out = [pts[0]];
        for (let k = 0; k < pts.length - 1; k++) {
            const [x0, y0] = pts[k], [x1, y1] = pts[k + 1];
            if (k > 0) out.push([0.75 * x0 + 0.25 * x1, 0.75 * y0 + 0.25 * y1]);
            if (k < pts.length - 2) out.push([0.25 * x0 + 0.75 * x1, 0.25 * y0 + 0.75 * y1]);
        }
        out.push(pts[pts.length - 1]);
        pts = out;
    }
    return pts;
}

// SVG path data for river segments: grid cells -> pixel positions (xs, ys), smoothed;
// width grows with flow, from about 0.9 px at the river threshold to at most 3.2 px.
export function riverPaths(segments, xs, ys, nx, threshold) {
    // Grid coordinates (possibly fractional, at shorelines) -> pixels
    const px = (i, j) => {
        const i0 = Math.min(xs.length - 2, Math.floor(i)), j0 = Math.min(ys.length - 2, Math.floor(j));
        return [xs[i0] + (i - i0) * (xs[i0 + 1] - xs[i0]), ys[j0] + (j - j0) * (ys[j0 + 1] - ys[j0])];
    };
    return segments.map(({ points, flow }) => {
        const pts = smoothPolyline(points.map(([i, j]) => px(i, j)));
        const d = "M" + pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join("L");
        const width = Math.min(3.2, 0.9 + 0.7 * Math.log2(Math.max(1, flow / threshold)));
        return { d, width: +width.toFixed(2) };
    });
}
