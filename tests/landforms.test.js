import { describe, it, expect } from "vitest";
import { curveCoordinates, applyCliff, applyCanyon, CLIFF_CURVE, CANYON_CURVE } from "../src/landforms.js";
import { computeLakes } from "../src/lakes.js";

// A grid like the map's: 160 x 100 points over 940 x 610 px
const NX = 160, NY = 100;
const xs = Float32Array.from({ length: NX }, (_, i) => 30 + (i * 940) / (NX - 1));
const ys = Float32Array.from({ length: NY }, (_, j) => 30 + (j * 610) / (NY - 1));
const flat = h => new Float32Array(NX * NY).fill(h);

describe("curveCoordinates", () => {
    it("measures distance from a curve that crosses the map", () => {
        const c = curveCoordinates(xs, ys, 42, CLIFF_CURVE);
        let pos = 0, neg = 0, near = 0;
        c.d.forEach(d => { if (d > 0) pos++; else neg++; if (Math.abs(d) < 5) near++; });
        expect(pos).toBeGreaterThan(NX * NY * 0.1); // there is ground on both sides
        expect(neg).toBeGreaterThan(NX * NY * 0.1);
        expect(near).toBeGreaterThan(50);            // and the curve runs through the map
    });

    it("is deterministic for a seed and different between seeds", () => {
        expect(curveCoordinates(xs, ys, 7, CANYON_CURVE).d).toEqual(curveCoordinates(xs, ys, 7, CANYON_CURVE).d);
        expect(curveCoordinates(xs, ys, 7, CANYON_CURVE).d).not.toEqual(curveCoordinates(xs, ys, 8, CANYON_CURVE).d);
    });
});

describe("applyCliff", () => {
    it("raises one side and lowers the other by half the height each", () => {
        const c = curveCoordinates(xs, ys, 3, CLIFF_CURVE);
        const v = applyCliff(flat(1000), c, 200);
        for (let k = 0; k < v.length; k++) {
            if (c.d[k] > 40) expect(v[k]).toBeCloseTo(1100, 0);
            if (c.d[k] < -40) expect(v[k]).toBeCloseTo(900, 0);
        }
    });

    it("is steepest at the cliff line", () => {
        const c = curveCoordinates(xs, ys, 3, CLIFF_CURVE);
        const v = applyCliff(flat(1000), c, 200);
        let steepAtCliff = 0, steepElsewhere = 0;
        for (let j = 0; j < NY; j++) for (let i = 0; i < NX - 1; i++) {
            const k = j * NX + i, slope = Math.abs(v[k + 1] - v[k]);
            if (Math.abs(c.d[k]) < 6) steepAtCliff = Math.max(steepAtCliff, slope);
            else if (Math.abs(c.d[k]) > 30) steepElsewhere = Math.max(steepElsewhere, slope);
        }
        expect(steepAtCliff).toBeGreaterThan(40);
        expect(steepElsewhere).toBeLessThan(5); // essentially flat away from the cliff
    });
});

describe("applyCanyon", () => {
    // Ground sloping gently down to the east, so the canyon has a natural downhill direction
    const sloped = () => Float32Array.from({ length: NX * NY }, (_, k) => 1000 - (k % NX) * 0.5);

    it("cuts about `depth` below the surrounding ground and leaves land beyond the rim alone", () => {
        const c = curveCoordinates(xs, ys, 9, CANYON_CURVE);
        const before = sloped(), v = applyCanyon(sloped(), xs, ys, c, 250);
        let floorCut = [], untouched = true;
        for (let k = 0; k < v.length; k++) {
            if (Math.abs(c.d[k]) < 2) floorCut.push(before[k] - v[k]);
            if (Math.abs(c.d[k]) > 30 && v[k] !== before[k]) untouched = false;
        }
        const mean = floorCut.reduce((a, b) => a + b, 0) / floorCut.length;
        expect(mean).toBeGreaterThan(200);
        expect(mean).toBeLessThan(320);
        expect(untouched).toBe(true);
    });

    it("drains: its floor holds no lakes", () => {
        // Bumpy ground, so the canyon floor has to be made to descend
        const bumpy = Float32Array.from({ length: NX * NY }, (_, k) => 1000 + 40 * Math.sin(k % NX * 0.3) * Math.cos(Math.floor(k / NX) * 0.27));
        const c = curveCoordinates(xs, ys, 9, CANYON_CURVE);
        const v = applyCanyon(bumpy, xs, ys, c, 250);
        const { levelAt } = computeLakes(v, NX, NY, { minDepth: 1 });
        let lakeCellsOnFloor = 0;
        for (let k = 0; k < v.length; k++) if (Math.abs(c.d[k]) < 3 && !Number.isNaN(levelAt[k])) lakeCellsOnFloor++;
        expect(lakeCellsOnFloor).toBe(0);
    });
});

import { terrainNoise, zoomAboutCenter } from "../src/noise.js";

describe("feature size zooms the terrain and the landforms together", () => {
    const mx = (xs[0] + xs[NX - 1]) / 2, my = (ys[0] + ys[NY - 1]) / 2;

    it("terrain at scale s equals scale-1 terrain sampled at points pulled toward the center", () => {
        const [zx, zy] = zoomAboutCenter(xs, ys, 2);
        expect(terrainNoise(xs, ys, { seed: 5, scale: 2 })).toEqual(terrainNoise(zx, zy, { seed: 5, scale: 1 }));
    });

    it("the cliff's course is scaled about the center by the same factor", () => {
        const one = curveCoordinates(xs, ys, 3, CLIFF_CURVE, 1), two = curveCoordinates(xs, ys, 3, CLIFF_CURVE, 2);
        for (const u of [-200, -50, 0, 80, 250]) {
            const [x1, y1] = one.centerline(u), [x2, y2] = two.centerline(u);
            expect(x2 - mx).toBeCloseTo(2 * (x1 - mx), 2);
            expect(y2 - my).toBeCloseTo(2 * (y1 - my), 2);
        }
    });

    it("the cliff gets wider with the zoom", () => {
        const steepWidth = scale => {
            const c = curveCoordinates(xs, ys, 3, CLIFF_CURVE, scale), v = applyCliff(flat(1000), c, 200);
            let n = 0; // cells within the steep part (middle 90% of the rise)
            for (let k = 0; k < v.length; k++) if (Math.abs(v[k] - 1000) < 90) n++;
            return n;
        };
        expect(steepWidth(2)).toBeGreaterThan(1.5 * steepWidth(1));
    });
});

import { cliffSeed, canyonSeed } from "../src/landforms.js";

describe("landform variants", () => {
    it("variant 0 keeps the original course for a terrain seed", () => {
        expect(cliffSeed(42, 0)).toBe(cliffSeed(42));
        expect(canyonSeed(42, 0)).toBe(canyonSeed(42));
    });

    it("different variants give different courses", () => {
        const a = curveCoordinates(xs, ys, cliffSeed(42, 0), CLIFF_CURVE), b = curveCoordinates(xs, ys, cliffSeed(42, 12345), CLIFF_CURVE);
        expect(a.d).not.toEqual(b.d);
        expect(canyonSeed(42, 1)).not.toBe(canyonSeed(42, 2));
    });
});
