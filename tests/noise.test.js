import { describe, it, expect } from "vitest";
import { makeSimplexNoise, fractalNoise2D } from "../src/noise.js";

const range = (n, step) => Float32Array.from({ length: n }, (_, i) => i * step);

describe("makeSimplexNoise", () => {
    it("is deterministic for a seed and differs between seeds", () => {
        const a = makeSimplexNoise(7), b = makeSimplexNoise(7), c = makeSimplexNoise(8);
        const pts = [[0.3, 1.7], [12.5, -4.2], [100.1, 55.5]];
        pts.forEach(([x, y]) => expect(a(x, y)).toBe(b(x, y)));
        expect(pts.some(([x, y]) => a(x, y) !== c(x, y))).toBe(true);
    });

    it("stays within [-1, 1] and actually varies", () => {
        const n = makeSimplexNoise(3);
        let min = Infinity, max = -Infinity;
        for (let i = 0; i < 20000; i++) {
            const v = n((i * 0.618) % 97, (i * 0.377) % 89);
            min = Math.min(min, v); max = Math.max(max, v);
        }
        expect(min).toBeGreaterThanOrEqual(-1);
        expect(max).toBeLessThanOrEqual(1);
        expect(max - min).toBeGreaterThan(1); // uses a good part of the range
    });

    it("is smooth: nearby points have nearby values", () => {
        const n = makeSimplexNoise(5);
        for (let i = 0; i < 500; i++) {
            const x = i * 0.37, y = i * 0.21;
            expect(Math.abs(n(x + 0.001, y) - n(x, y))).toBeLessThan(0.02);
        }
    });
});

describe("fractalNoise2D", () => {
    const xs = range(64, 15), ys = range(40, 15);

    it("returns one value per grid point, in [-1, 1]", () => {
        const v = fractalNoise2D(xs, ys, { seed: 2 });
        expect(v).toHaveLength(64 * 40);
        v.forEach(x => { expect(x).toBeGreaterThanOrEqual(-1); expect(x).toBeLessThanOrEqual(1); });
    });

    it("is deterministic for a seed (saved maps depend on this)", () => {
        expect(fractalNoise2D(xs, ys, { seed: 99 })).toEqual(fractalNoise2D(xs, ys, { seed: 99 }));
        expect(fractalNoise2D(xs, ys, { seed: 99 })).not.toEqual(fractalNoise2D(xs, ys, { seed: 100 }));
    });

    it("varies about equally in every direction (sanity check)", () => {
        // Average slopes along x, y, and the diagonal agree. Note: this is a coarse check -
        // the old value noise mostly passes it too; its boxy look is in the contour shapes,
        // which is verified visually rather than here.
        const v = fractalNoise2D(range(200, 3), range(200, 3), { seed: 4, wavelength: 120 });
        const at = (i, j) => v[j * 200 + i];
        let dx = 0, dy = 0, dd = 0, n = 0;
        for (let j = 0; j < 199; j++) for (let i = 0; i < 199; i++) {
            dx += Math.abs(at(i + 1, j) - at(i, j));
            dy += Math.abs(at(i, j + 1) - at(i, j));
            dd += Math.abs(at(i + 1, j + 1) - at(i, j)) / Math.SQRT2;
            n++;
        }
        [dx, dy, dd] = [dx / n, dy / n, dd / n];
        expect(dx / dy).toBeGreaterThan(0.85); expect(dx / dy).toBeLessThan(1.15);
        expect(dd / dx).toBeGreaterThan(0.85); expect(dd / dx).toBeLessThan(1.15);
    });
});
