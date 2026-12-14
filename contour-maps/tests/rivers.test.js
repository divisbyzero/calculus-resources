import { describe, it, expect } from "vitest";
import { computeLakes } from "../src/lakes.js";
import { computeRivers, riverThreshold, smoothPolyline, riverPaths } from "../src/rivers.js";

const NX = 50, NY = 40;
const surface = f => {
    const v = new Float32Array(NX * NY);
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) v[j * NX + i] = f(i, j);
    return v;
};
const cellIJ = k => [k % NX, Math.floor(k / NX)];

describe("riverThreshold", () => {
    it("needs less upstream area for more rivers", () => {
        const t = [1, 3, 5, 8, 10].map(riverThreshold);
        for (let k = 1; k < t.length; k++) expect(t[k]).toBeLessThan(t[k - 1]);
        expect(riverThreshold(0)).toBe(riverThreshold(1)); // clamped to the slider range
        expect(riverThreshold(99)).toBe(riverThreshold(10));
    });
});

describe("computeRivers", () => {
    it("runs a river down a valley floor and off the map edge", () => {
        // A V-shaped valley along row 20, sloping down toward the east edge
        const v = surface((i, j) => 3 * Math.abs(j - 20) + (NX - i) * 0.5);
        const hydro = computeLakes(v, NX, NY);
        const rivers = computeRivers(v, NX, NY, hydro, { threshold: 40 });
        expect(rivers.length).toBeGreaterThan(0);
        const main = rivers.reduce((a, b) => (b.flow > a.flow ? b : a));
        const pts = main.cells.map(cellIJ);
        pts.slice(1).forEach(([, j]) => expect(Math.abs(j - 20)).toBeLessThanOrEqual(1)); // on the valley floor
        expect(pts.at(-1)[0]).toBe(NX - 1);                                              // reaches the east edge
        for (let k = 1; k < pts.length; k++) expect(pts[k][0]).toBeGreaterThanOrEqual(pts[k - 1][0]); // flows east
    });

    it("ends rivers at the main water body", () => {
        // Land sloping down to the west, where everything below the water level is sea
        const v = surface((i, j) => i * 4 + 2 * Math.abs(j - 20));
        const hydro = computeLakes(v, NX, NY, { waterLevel: 40 });
        const rivers = computeRivers(v, NX, NY, hydro, { threshold: 30 });
        expect(rivers.length).toBeGreaterThan(0);
        // Every segment ends in the water, at the map edge, or at a junction where the
        // next (downstream) segment starts
        const starts = new Set(rivers.map(r => r.cells[0]));
        rivers.forEach(r => {
            const last = r.cells.at(-1);
            const [i, j] = cellIJ(last);
            const inWater = v[last] < 40, atEdge = i === 0 || j === 0 || i === NX - 1 || j === NY - 1;
            expect(inWater || atEdge || starts.has(last)).toBe(true);
        });
    });

    it("gives more flow to segments further downstream", () => {
        const v = surface((i, j) => 3 * Math.abs(j - 20) + (NX - i) * 0.5);
        const rivers = computeRivers(v, NX, NY, computeLakes(v, NX, NY), { threshold: 40 });
        rivers.forEach(r => expect(r.flow).toBeGreaterThanOrEqual(40));
    });

    it("makes no rivers when the threshold is larger than the whole map", () => {
        const v = surface((i, j) => i + j);
        expect(computeRivers(v, NX, NY, computeLakes(v, NX, NY), { threshold: NX * NY + 1 })).toEqual([]);
    });
});

describe("smoothPolyline", () => {
    it("keeps the end points and rounds off corners", () => {
        const pts = [[0, 0], [10, 0], [10, 10]];
        const s = smoothPolyline(pts, 1);
        expect(s[0]).toEqual([0, 0]);
        expect(s.at(-1)).toEqual([10, 10]);
        expect(s.some(([x, y]) => x === 10 && y === 0)).toBe(false); // the sharp corner is cut
    });

    it("leaves two-point lines alone", () => {
        expect(smoothPolyline([[0, 0], [5, 5]])).toEqual([[0, 0], [5, 5]]);
    });
});

import { drainageReceivers, flowAccumulation } from "../src/rivers.js";

describe("drainageReceivers", () => {
    it("follows the true downhill direction on average (no 45-degree or axis-locked runs)", () => {
        // A plane falling east-south-east: the true downhill direction is atan(4/10) ≈ 21.8°
        // below due east. With the lowest-neighbour rule every step would be diagonal (45°).
        const v = surface((i, j) => -(10 * i + 4 * j));
        const hydro = computeLakes(v, NX, NY);
        const recv = drainageReceivers(v, NX, NY, hydro.receiver, hydro.order);
        const angle = (from, rec) => {
            let c = from, steps = 0;
            while (rec[c] >= 0 && steps < 200) { c = rec[c]; steps++; }
            const [i0, j0] = cellIJ(from), [i1, j1] = cellIJ(c);
            return Math.atan2(j1 - j0, i1 - i0) * 180 / Math.PI;
        };
        const truth = Math.atan2(4, 10) * 180 / Math.PI;
        const starts = [2 * NX + 2, 5 * NX + 3, 8 * NX + 1];
        const ours = starts.map(s => angle(s, recv)).reduce((a, b) => a + b) / starts.length;
        const lowest = starts.map(s => angle(s, hydro.receiver)).reduce((a, b) => a + b) / starts.length;
        expect(Math.abs(ours - truth)).toBeLessThan(8);
        expect(Math.abs(lowest - 45)).toBeLessThan(1); // the old rule's diagonal bias
    });

    it("never creates loops: following receivers always ends at an outlet", () => {
        const v = surface((i, j) => Math.sin(i * 0.4) * 20 + Math.cos(j * 0.5) * 20 + i * 0.3);
        const hydro = computeLakes(v, NX, NY);
        const recv = drainageReceivers(v, NX, NY, hydro.receiver, hydro.order);
        for (let start = 0; start < NX * NY; start += 7) {
            let c = start, steps = 0;
            while (recv[c] >= 0 && steps <= NX * NY) { c = recv[c]; steps++; }
            expect(steps).toBeLessThan(NX * NY);
        }
        // and every cell's water is accounted for exactly once at the outlets
        const flow = flowAccumulation(hydro.order, recv);
        let atOutlets = 0;
        for (let k = 0; k < NX * NY; k++) if (recv[k] < 0) atOutlets += flow[k];
        expect(atOutlets).toBe(NX * NY);
    });
});

describe("river ends at water", () => {
    // Land sloping down to the west; the sea is everything below 40
    const v = surface((i, j) => i * 4 + 2 * Math.abs(j - 20));
    const rivers = computeRivers(v, NX, NY, computeLakes(v, NX, NY, { waterLevel: 40 }), { threshold: 30 });
    const intoSea = rivers.filter(r => r.endsInWater);

    it("marks rivers that end in the water, with a fallback point at the water's surface", () => {
        expect(intoSea.length).toBeGreaterThan(0);
        intoSea.forEach(r => {
            // Ground height interpolated along the river's last step at shoreEnd = water level
            const a = r.cells.at(-2), w = r.cells.at(-1);
            const [ai, aj] = cellIJ(a), [wi, wj] = cellIJ(w), [pi, pj] = r.shoreEnd;
            const t = wi !== ai ? (pi - ai) / (wi - ai) : (pj - aj) / (wj - aj);
            expect(v[a] + t * (v[w] - v[a])).toBeCloseTo(40, 5);
        });
    });

    it("cuts a river exactly where it crosses the drawn shoreline", () => {
        // A river running due east along row 5 (x = 100..150 px) into water; the shoreline is x = 142
        const cells = [10, 11, 12, 13, 14, 15].map(i => 5 * NX + i);
        const toPx = (i, j) => [i * 10, j * 10];
        toPx.nx = NX;
        const shore = [[[142, 0], [142, 100]]];
        const [path] = riverPaths([{ cells, flow: 50, startsInWater: false, endsInWater: true, shoreEnd: [14.5, 5] }], toPx, 30, shore);
        const lastPoint = path.d.split("L").at(-1).split(",").map(Number);
        expect(lastPoint[0]).toBeCloseTo(142, 5);
        expect(lastPoint[1]).toBeCloseTo(50, 5);
    });

    it("falls back to the estimated water's-edge point if no drawn shoreline is crossed", () => {
        const cells = [10, 11, 12].map(i => 5 * NX + i);
        const toPx = (i, j) => [i * 10, j * 10];
        toPx.nx = NX;
        const [path] = riverPaths([{ cells, flow: 50, startsInWater: false, endsInWater: true, shoreEnd: [11.5, 5] }], toPx, 30, []);
        expect(path.d.split("L").at(-1)).toBe("115.0,50.0");
    });
});

describe("flat ground", () => {
    it("forms no rivers on perfectly flat ground", () => {
        const v = surface(() => 1000);
        expect(computeRivers(v, NX, NY, computeLakes(v, NX, NY), { threshold: 30 })).toEqual([]);
    });

    it("rivers running off a hill stop where the ground goes flat", () => {
        // A cone-shaped hill on a flat plain
        const v = surface((i, j) => 1000 + Math.max(0, 200 - 12 * Math.hypot(i - 25, j - 20)));
        const rivers = computeRivers(v, NX, NY, computeLakes(v, NX, NY), { threshold: 5 });
        rivers.forEach(r => r.cells.slice(0, -1).forEach(k => expect(v[k]).toBeGreaterThan(1000)));
    });
});
