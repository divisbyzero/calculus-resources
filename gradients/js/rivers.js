// (The same file as contour-maps/src/rivers.js, the map generator's.)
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

// Shortest river drawn, in land cells
const MIN_RIVER_CELLS = 3;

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
// Returns [{ cells: [k, ...], flow, startsInWater, endsInWater, shoreStart, shoreEnd }]:
// cells listed downstream; flow is the accumulation at the segment's last land cell.
// A segment can start in a lake (a river leaving it) and end in a lake or the main
// water; its first / last cell is then a water cell, and shoreStart / shoreEnd give
// the estimated grid point where the ground meets the water surface (a fallback for
// riverPaths, which cuts rivers at the shoreline as actually drawn).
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

    // A river needs ground that actually slopes downhill: on perfectly flat ground water
    // has no direction to flow (the receivers there just follow the order the filling
    // reached the cells, which would draw a grid of straight lines), so no river forms
    const FLAT = 1e-4;
    const slopes = k => receiver[k] < 0 || values[k] - values[receiver[k]] > FLAT;
    const isRiver = new Uint8Array(n);
    for (let k = 0; k < n; k++) if (flow[k] >= threshold && !isWater(k) && slopes(k)) isRiver[k] = 1;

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
            if (!isRiver[r]) break;                   // reached flat ground: the river fades out
            cells.push(r);
            if (inflows[r] >= 2) break;               // joined another river: next segment starts here
            cur = r;
        }
        const last = cells.length - 1;
        const startsInWater = cells.length > 1 && isWater(cells[0]);
        const endsInWater = last > 0 && isWater(cells[last]);
        // A river needs some length on land: stand-alone stubs of one or two cells (e.g.
        // where a flat plain spills into a lake) are left out. Segments that start at a
        // junction are kept whatever their length: they carry the rivers above them.
        if (inflows[s] === 0 && cells.filter(c => !isWater(c)).length < MIN_RIVER_CELLS) continue;
        segments.push({
            cells, flow: flow[cur], startsInWater, endsInWater,
            shoreStart: startsInWater ? shorePoint(cells[1], cells[0]) : null,
            shoreEnd: endsInWater ? shorePoint(cells[last - 1], cells[last]) : null,
        });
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

// Where segment p1-p2 crosses segment q1-q2, as the fraction t along p1-p2 (or null)
function crossing(p1, p2, q1, q2) {
    const rx = p2[0] - p1[0], ry = p2[1] - p1[1], sx = q2[0] - q1[0], sy = q2[1] - q1[1];
    const den = rx * sy - ry * sx;
    if (Math.abs(den) < 1e-12) return null;
    const qpx = q1[0] - p1[0], qpy = q1[1] - p1[1];
    const t = (qpx * sy - qpy * sx) / den, u = (qpx * ry - qpy * rx) / den;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null;
}

// Cut a polyline (in pixels) where it crosses one of the shorelines. fromEnd: find the
// crossing nearest the last point (a river entering water); otherwise the one nearest the
// first point (a river leaving a lake). Returns the cut polyline, or null if no crossing.
function cutAtShore(pts, shoreSegs, fromEnd) {
    const n = pts.length;
    for (let s = 0; s < n - 1; s++) {
        const k = fromEnd ? n - 2 - s : s; // segment pts[k] -> pts[k + 1]
        const a = pts[k], b = pts[k + 1];
        const minX = Math.min(a[0], b[0]), maxX = Math.max(a[0], b[0]);
        const minY = Math.min(a[1], b[1]), maxY = Math.max(a[1], b[1]);
        let best = null;
        for (const q of shoreSegs) {
            if (q[4] < minX || q[2] > maxX || q[5] < minY || q[3] > maxY) continue; // bounding boxes apart
            const t = crossing(a, b, q[0], q[1]);
            if (t !== null && (best === null || (fromEnd ? t > best : t < best))) best = t;
        }
        if (best !== null) {
            const p = [a[0] + best * (b[0] - a[0]), a[1] + best * (b[1] - a[1])];
            return fromEnd ? [...pts.slice(0, k + 1), p] : [p, ...pts.slice(k + 1)];
        }
    }
    return null;
}

// SVG path data for river segments, smoothed; width grows with flow, from about 0.9 px at
// the river threshold to at most 3.2 px. toPx maps grid coordinates to pixels (the same
// mapping the contours use). Ends in water are cut exactly where the river crosses the
// drawn shoreline (shorelines: pixel polylines), so rivers meet the water's edge.
export function riverPaths(segments, toPx, threshold, shorelines = []) {
    const shoreSegs = [];
    for (const line of shorelines) {
        for (let k = 0; k < line.length - 1; k++) {
            const q1 = line[k], q2 = line[k + 1];
            shoreSegs.push([q1, q2, Math.min(q1[0], q2[0]), Math.min(q1[1], q2[1]), Math.max(q1[0], q2[0]), Math.max(q1[1], q2[1])]);
        }
    }
    const ij = k => [k % toPx.nx, Math.floor(k / toPx.nx)];
    return segments.map(({ cells, flow, startsInWater, endsInWater, shoreStart, shoreEnd }) => {
        let pts = smoothPolyline(cells.map(k => toPx(...ij(k))));
        if (endsInWater) pts = cutAtShore(pts, shoreSegs, true) || [...pts.slice(0, -1), toPx(...shoreEnd)];
        if (startsInWater) pts = cutAtShore(pts, shoreSegs, false) || [toPx(...shoreStart), ...pts.slice(1)];
        const d = "M" + pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join("L");
        const width = Math.min(3.2, 0.9 + 0.7 * Math.log2(Math.max(1, flow / threshold)));
        return { d, width: +width.toFixed(2), startsInWater, endsInWater };
    });
}
