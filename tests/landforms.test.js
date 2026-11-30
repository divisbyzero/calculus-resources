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
