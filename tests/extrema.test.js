import { describe, it, expect } from "vitest";
import { findExtrema } from "../src/extrema.js";

const NX = 60, NY = 40;
// Build a surface from a function of grid coordinates
const surface = f => {
    const v = new Float32Array(NX * NY);
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) v[j * NX + i] = f(i, j);
    return v;
};
const bump = (ci, cj, amp, s) => (i, j) => amp * Math.exp(-((i - ci) ** 2 + (j - cj) ** 2) / (2 * s * s));

describe("findExtrema", () => {
    it("finds nothing on flat ground", () => {
        expect(findExtrema(surface(() => 100), NX, NY, { minProminence: 1 })).toEqual({ peaks: [], pits: [] });
    });

    it("finds a single hill's summit", () => {
        const { peaks, pits } = findExtrema(surface(bump(20, 15, 300, 5)), NX, NY, { minProminence: 10 });
        expect(peaks).toHaveLength(1);
        expect(peaks[0]).toMatchObject({ i: 20, j: 15 });
        expect(peaks[0].value).toBeCloseTo(300);
        expect(pits).toHaveLength(0);
    });

    it("finds a depression's bottom as a pit, reporting its real (negative) height", () => {
        const { peaks, pits } = findExtrema(surface(bump(40, 20, -250, 6)), NX, NY, { minProminence: 10 });
        expect(peaks).toHaveLength(0);
        expect(pits).toHaveLength(1);
        expect(pits[0]).toMatchObject({ i: 40, j: 20 });
        expect(pits[0].value).toBeCloseTo(-250);
    });

    it("measures the lower of two hills from the saddle between them", () => {
        const f = (i, j) => bump(15, 20, 300, 5)(i, j) + bump(30, 20, 200, 5)(i, j);
        const v = surface(f);
        const { peaks } = findExtrema(v, NX, NY, { minProminence: 1 });
        expect(peaks).toHaveLength(2);
        const lower = peaks.find(p => p.i === 30);
        // Saddle: the lowest point on row 20 between the two summits
        let saddle = Infinity;
        for (let i = 15; i <= 30; i++) saddle = Math.min(saddle, v[20 * NX + i]);
        expect(lower.prominence).toBeCloseTo(lower.value - saddle, 3);
        expect(peaks[0].i).toBe(15); // most prominent first
    });

    it("leaves out bumps less prominent than the threshold", () => {
        const f = (i, j) => bump(15, 20, 300, 5)(i, j) + bump(45, 20, 8, 3)(i, j);
        const { peaks } = findExtrema(surface(f), NX, NY, { minProminence: 20 });
        expect(peaks.map(p => p.i)).toEqual([15]);
    });

    it("ignores the highest point when it lies on the map edge", () => {
        const { peaks } = findExtrema(surface((i) => i * 10), NX, NY, { minProminence: 1 });
        expect(peaks).toHaveLength(0);
    });

    it("handles a whole map's worth of cells quickly", () => {
        const big = new Float32Array(320 * 200).map((_, k) => Math.sin(k * 0.013) * 50 + Math.cos(k * 0.0007) * 30);
        const t0 = performance.now();
        findExtrema(big, 320, 200, { minProminence: 20 });
        expect(performance.now() - t0).toBeLessThan(500);
    });
});

describe("findExtrema ordering", () => {
    it("handles negative heights and ties without losing cells", () => {
        // Mixed signs, repeated values, and -0: a hill on a sub-sea-level plain
        const f = (i, j) => (i + j) % 7 === 0 ? -0 : -50 + bump(30, 20, 120, 4)(i, j);
        const { peaks } = findExtrema(surface(f), NX, NY, { minProminence: 30 });
        expect(peaks).toHaveLength(1);
        expect(peaks[0]).toMatchObject({ i: 30, j: 20 });
        expect(peaks[0].value).toBeCloseTo(70);
    });
});
