import { describe, it, expect } from "vitest";
import { computeLakes, lakeShoreField } from "../src/lakes.js";

const NX = 40, NY = 30;
const surface = f => {
    const v = new Float32Array(NX * NY);
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) v[j * NX + i] = f(i, j);
    return v;
};
const bump = (ci, cj, amp, s) => (i, j) => amp * Math.exp(-((i - ci) ** 2 + (j - cj) ** 2) / (2 * s * s));
const at = (arr, i, j) => arr[j * NX + i];

describe("computeLakes", () => {
    it("makes no lakes on ground that slopes off the map", () => {
        const { lakes } = computeLakes(surface((i, j) => 100 + i * 2 + j), NX, NY);
        expect(lakes).toHaveLength(0);
    });

    it("fills a hollow in a raised rim up to the rim's lowest gap", () => {
        // A ring-shaped wall (height 100) around a hollow, with a notch at height 60
        const f = (i, j) => {
            const r = Math.hypot(i - 20, j - 15);
            let v = r > 6 && r < 9 ? 100 : 0;
            if (r > 6 && r < 9 && i > 20 && Math.abs(j - 15) < 2) v = 60; // notch
            return v;
        };
        const { lakes, levelAt } = computeLakes(surface(f), NX, NY);
        expect(lakes).toHaveLength(1);
        expect(lakes[0].level).toBe(60);
        expect(lakes[0].maxDepth).toBe(60);
        expect(at(levelAt, 20, 15)).toBe(60);        // center is under the lake
        expect(Number.isNaN(at(levelAt, 2, 2))).toBe(true); // outside is dry
    });

    it("does not fill a hollow that drains into the main water body", () => {
        // Hollow on a plain at 50; water level 80 floods everything below 80
        const v = surface((i, j) => 50 - bump(20, 15, 30, 3)(i, j));
        expect(computeLakes(v, NX, NY, { waterLevel: 80 }).lakes).toHaveLength(0);
    });

    it("keeps a lake perched above the water level", () => {
        // A plateau at 200 with a hollow; the water level (100) is far below
        const v = surface((i, j) => (i > 5 && i < 35 && j > 5 && j < 25 ? 200 : 0) - bump(20, 15, 40, 3)(i, j));
        const { lakes } = computeLakes(v, NX, NY, { waterLevel: 100 });
        expect(lakes).toHaveLength(1);
        expect(lakes[0].level).toBeCloseTo(200, 0);
    });

    it("leaves out lakes shallower than minDepth", () => {
        const v = surface((i, j) => 500 + bump(20, 15, 50, 8)(i, j) - bump(20, 15, 50, 2)(i, j) - bump(8, 8, 300, 2)(i, j) * 0);
        const all = computeLakes(v, NX, NY);
        const deep = computeLakes(v, NX, NY, { minDepth: 1000 });
        expect(all.lakes.length).toBeGreaterThan(0);
        expect(deep.lakes).toHaveLength(0);
    });

    it("handles a full-size map quickly", () => {
        const big = new Float32Array(320 * 200).map((_, k) => Math.sin(k * 0.013) * 50 + Math.cos(k * 0.0007) * 30);
        const t0 = performance.now();
        computeLakes(big, 320, 200, { minDepth: 20 });
        expect(performance.now() - t0).toBeLessThan(300);
    });
});

describe("lakeShoreField", () => {
    it("is positive in the lake, negative just outside, so its zero line is the shoreline", () => {
        // Walled hollow with a notch at 60: the lake's level is 60, the wall is 100
        const f = (i, j) => {
            const r = Math.hypot(i - 20, j - 15);
            if (r > 6 && r < 9) return i > 20 && Math.abs(j - 15) < 2 ? 60 : 100;
            return 0;
        };
        const v = surface(f);
        const { levelAt } = computeLakes(v, NX, NY);
        const s = lakeShoreField(v, NX, NY, levelAt);
        expect(at(s, 20, 15)).toBeGreaterThan(0);   // lake
        expect(at(s, 20, 8)).toBeLessThan(0);       // the wall just north of it (60 - 100)
        expect(at(s, 2, 2)).toBeLessThan(-1000);    // far away
    });
});
