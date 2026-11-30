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

import { terrainNoise, TERRAIN_STYLES } from "../src/noise.js";

describe("terrain styles", () => {
    const xs = range(160, 6), ys = range(100, 6);  // a 960 x 600 px area, like the map
    const NXs = 160, NYs = 100;
    const styles = Object.keys(TERRAIN_STYLES);
    const at = (v, i, j) => v[j * NXs + i];

    it("each style is deterministic, in [-1, 1], and distinct from the others", () => {
        const maps = styles.map(style => terrainNoise(xs, ys, { seed: 3, style }));
        maps.forEach((v, n) => {
            expect(v).toEqual(terrainNoise(xs, ys, { seed: 3, style: styles[n] }));
            v.forEach(x => { expect(x).toBeGreaterThanOrEqual(-1 - 1e-6); expect(x).toBeLessThanOrEqual(1 + 1e-6); });
        });
        for (let a = 0; a < maps.length; a++) for (let b = a + 1; b < maps.length; b++) expect(maps[a]).not.toEqual(maps[b]);
    });

    it("rolling hills are the original terrain texture", () => {
        expect(terrainNoise(xs, ys, { seed: 9, style: "rolling" })).toEqual(fractalNoise2D(xs, ys, { seed: 9, wavelength: 400, octaves: 3, gain: 0.35 }));
    });

    // Mean |second difference| relative to mean |first difference|: high for sharp crests
    const sharpness = v => {
        let d1 = 0, d2 = 0;
        for (let j = 0; j < NYs; j++) for (let i = 1; i < NXs - 1; i++) {
            d1 += Math.abs(at(v, i + 1, j) - at(v, i, j));
            d2 += Math.abs(at(v, i + 1, j) - 2 * at(v, i, j) + at(v, i - 1, j));
        }
        return d2 / d1;
    };

    it("rugged mountains are sharper than rolling hills", () => {
        for (const seed of [1, 2, 3]) {
            expect(sharpness(terrainNoise(xs, ys, { seed, style: "rugged" })))
                .toBeGreaterThan(1.5 * sharpness(terrainNoise(xs, ys, { seed, style: "rolling" })));
        }
    });

    it("mesas and cliffs: most ground is nearly flat, with a few very steep places", () => {
        const slopes = style => {
            const v = terrainNoise(xs, ys, { seed: 5, style }), out = [];
            for (let j = 0; j < NYs; j++) for (let i = 0; i < NXs - 1; i++) out.push(Math.abs(at(v, i + 1, j) - at(v, i, j)));
            return out.sort((a, b) => a - b);
        };
        const q = (s, f) => s[Math.floor(f * (s.length - 1))];
        const mesa = slopes("mesas"), roll = slopes("rolling");
        // flatter for most of the ground, but with steeper extremes (the cliffs)
        expect(q(mesa, 0.5) / q(mesa, 0.99)).toBeLessThan(0.5 * (q(roll, 0.5) / q(roll, 0.99)));
    });

    it("ridges and valleys vary much more across the ridges than along them", () => {
        for (const seed of [1, 2, 3, 4]) {
            const v = terrainNoise(xs, ys, { seed, style: "ridges", scale: 0.5 });
            // slope in each of 12 directions; the ratio of the largest to smallest should be big
            const dirSlope = th => {
                const dx = Math.cos(th), dy = Math.sin(th);
                let s = 0, n = 0;
                for (let j = 5; j < NYs - 5; j += 2) for (let i = 5; i < NXs - 5; i += 2) {
                    const i2 = Math.round(i + 3 * dx), j2 = Math.round(j + 3 * dy);
                    s += Math.abs(at(v, i2, j2) - at(v, i, j)); n++;
                }
                return s / n;
            };
            const sl = Array.from({ length: 12 }, (_, k) => dirSlope((k * Math.PI) / 12));
            expect(Math.max(...sl) / Math.min(...sl)).toBeGreaterThan(2);
        }
    });

    it("feature size scales the terrain horizontally", () => {
        // Larger features -> gentler slopes for the same relief
        const meanSlope = v => { let s = 0; for (let k = 1; k < v.length; k++) if (k % NXs) s += Math.abs(v[k] - v[k - 1]); return s; };
        expect(meanSlope(terrainNoise(xs, ys, { seed: 2, scale: 2 }))).toBeLessThan(meanSlope(terrainNoise(xs, ys, { seed: 2, scale: 0.5 })));
    });
});

describe("jaggedness", () => {
    const xs = range(160, 6), ys = range(100, 6), NXs = 160;
    const sharp = v => {
        let d1 = 0, d2 = 0;
        for (let k = 1; k < v.length - 1; k++) if (k % NXs && (k + 1) % NXs) {
            d1 += Math.abs(v[k + 1] - v[k]); d2 += Math.abs(v[k + 1] - 2 * v[k] + v[k - 1]);
        }
        return d2 / d1;
    };

    it("leaves every style unchanged at 0", () => {
        for (const style of Object.keys(TERRAIN_STYLES)) {
            expect(terrainNoise(xs, ys, { seed: 4, style, jaggedness: 0 })).toEqual(terrainNoise(xs, ys, { seed: 4, style }));
        }
    });

    it("makes the terrain steadily sharper as it increases, staying in [-1, 1]", () => {
        for (const style of Object.keys(TERRAIN_STYLES)) {
            const s = [0, 0.33, 0.67, 1].map(jaggedness => {
                const v = terrainNoise(xs, ys, { seed: 6, style, jaggedness });
                v.forEach(x => { expect(Math.abs(x)).toBeLessThanOrEqual(1 + 1e-6); });
                return sharp(v);
            });
            for (let k = 1; k < s.length; k++) expect(s[k]).toBeGreaterThan(s[k - 1]);
        }
    });
});
