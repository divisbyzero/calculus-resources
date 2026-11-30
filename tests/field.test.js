import { describe, it, expect } from "vitest";
import { createGrid, computeBaseField, applyInfluencers } from "../src/field.js";

const frame = { x: 30, y: 30, width: 940, height: 610 };

describe("createGrid", () => {
    it("spans the frame edge to edge", () => {
        const g = createGrid(frame, 32, 20);
        expect(g.nx).toBe(32);
        expect(g.ny).toBe(20);
        expect(g.xs[0]).toBeCloseTo(frame.x);
        expect(g.xs[31]).toBeCloseTo(frame.x + frame.width);
        expect(g.ys[0]).toBeCloseTo(frame.y);
        expect(g.ys[19]).toBeCloseTo(frame.y + frame.height);
    });
});

describe("computeBaseField", () => {
    const grid = createGrid(frame, 32, 20);

    it("without noise, runs from tmin at the top to tmin + beta at the bottom", () => {
        const v = computeBaseField(frame, grid, { tmin: 50, beta: 35, noiseAmp: 0, seed: 1 });
        const { nx, ny } = grid;
        for (let i = 0; i < nx; i++) {
            expect(v[i]).toBeCloseTo(50);                     // top row
            expect(v[(ny - 1) * nx + i]).toBeCloseTo(85);     // bottom row
        }
        for (let j = 1; j < ny; j++) expect(v[j * nx]).toBeGreaterThan(v[(j - 1) * nx]); // warmer going south
    });

    it("is deterministic for a given seed", () => {
        const p = { tmin: 50, beta: 35, noiseAmp: 1.5, seed: 4242 };
        expect(computeBaseField(frame, grid, p)).toEqual(computeBaseField(frame, grid, p));
    });

    it("noise changes the field but stays within +/- noiseAmp of the gradient", () => {
        const flat = computeBaseField(frame, grid, { tmin: 50, beta: 35, noiseAmp: 0, seed: 1 });
        const noisy = computeBaseField(frame, grid, { tmin: 50, beta: 35, noiseAmp: 2, seed: 1 });
        expect(noisy).not.toEqual(flat);
        noisy.forEach((v, k) => expect(Math.abs(v - flat[k])).toBeLessThanOrEqual(2 + 1e-4));
    });
});

describe("applyInfluencers", () => {
    // A grid whose points land on whole pixels makes the expected values easy to state
    const g = { xs: Float32Array.from([0, 50, 100, 150, 200]), ys: Float32Array.from([0, 50, 100, 150, 200]), nx: 5, ny: 5 };
    const at = (v, x, y) => v[(y / 50) * 5 + x / 50];

    it("leaves values unchanged with no influencers", () => {
        const v = new Float32Array(25).fill(60);
        applyInfluencers(v, g, []);
        expect(Array.from(v)).toEqual(new Array(25).fill(60));
    });

    it("adds the full amplitude at the center and decays with distance", () => {
        const v = new Float32Array(25);
        applyInfluencers(v, g, [{ x: 100, y: 100, amp: 10, sigx: 50, sigy: 50, theta: 0 }]);
        expect(at(v, 100, 100)).toBeCloseTo(10);
        expect(at(v, 150, 100)).toBeCloseTo(10 * Math.exp(-0.5)); // one sigma away
        expect(at(v, 0, 0)).toBeLessThan(at(v, 150, 100));
    });

    it("supports negative amplitudes (cold spots)", () => {
        const v = new Float32Array(25);
        applyInfluencers(v, g, [{ x: 100, y: 100, amp: -8, sigx: 50, sigy: 50, theta: 0 }]);
        expect(at(v, 100, 100)).toBeCloseTo(-8);
    });

    it("rotating by 90 degrees swaps the x and y spreads", () => {
        const wide = new Float32Array(25), rotated = new Float32Array(25);
        applyInfluencers(wide, g, [{ x: 100, y: 100, amp: 10, sigx: 100, sigy: 25, theta: 0 }]);
        applyInfluencers(rotated, g, [{ x: 100, y: 100, amp: 10, sigx: 100, sigy: 25, theta: 90 }]);
        expect(at(wide, 150, 100)).toBeGreaterThan(at(wide, 100, 150));     // wide along x
        expect(at(rotated, 100, 150)).toBeCloseTo(at(wide, 150, 100));       // now wide along y
        expect(at(rotated, 150, 100)).toBeCloseTo(at(wide, 100, 150));
    });

    it("sums overlapping influencers", () => {
        const v = new Float32Array(25);
        const inf = { x: 100, y: 100, amp: 5, sigx: 50, sigy: 50, theta: 0 };
        applyInfluencers(v, g, [inf, inf]);
        expect(at(v, 100, 100)).toBeCloseTo(10);
    });
});

describe("applyInfluencers with a cutoff", () => {
    const g = { xs: Float32Array.from({ length: 41 }, (_, i) => i * 10), ys: Float32Array.from([0]), nx: 41, ny: 1 };
    const bump = { x: 0, y: 0, amp: 100, sigx: 50, sigy: 50, theta: 0 };

    it("reaches exactly zero sqrt(18) ≈ 4.24 standard deviations out, and stays zero beyond", () => {
        const v = applyInfluencers(new Float32Array(41), g, [bump], { cutoff: 9 });
        expect(v[0]).toBeCloseTo(100, 4);            // full height at the center
        for (let i = 22; i < 41; i++) expect(v[i]).toBe(0); // x >= 220 > 4.24 * 50 = 212
        expect(v[21]).toBeGreaterThan(0);                // x = 210, just inside
    });

    it("barely changes the bump's shape inside the cutoff", () => {
        const plain = applyInfluencers(new Float32Array(41), g, [bump]);
        const cut = applyInfluencers(new Float32Array(41), g, [bump], { cutoff: 9 });
        for (let i = 0; i < 15; i++) expect(Math.abs(cut[i] - plain[i])).toBeLessThan(0.02); // of 100
    });

    it("leaves the original Gaussian unchanged without a cutoff (temperature maps)", () => {
        const v = applyInfluencers(new Float32Array(41), g, [bump]);
        expect(v[20]).toBeCloseTo(100 * Math.exp(-(200 * 200) / (2 * 2500)), 6);
    });
});
