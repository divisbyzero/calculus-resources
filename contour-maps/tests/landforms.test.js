import { describe, it, expect } from "vitest";
import { curveCoordinates, applyCliff, applyCanyon, CLIFF_CURVE, CANYON_CURVE, exactCurveDistance } from "../src/landforms.js";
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
        const { d } = exactCurveDistance(c, 60);
        let floorCut = [], untouched = true;
        for (let k = 0; k < v.length; k++) {
            if (Math.abs(d[k]) < 2) floorCut.push(before[k] - v[k]);
            if (Math.abs(d[k]) > 26 * 1.4 && v[k] !== before[k]) untouched = false; // rim at most 40% wider than normal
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

describe("canyon width", () => {
    const sloped = () => { const v = new Float32Array(NX * NY); for (let j = 0, k = 0; j < NY; j++) for (let i = 0; i < NX; i++, k++) v[k] = 1000 - i; return v; };
    const carvedCells = width => {
        const c = curveCoordinates(xs, ys, 5, CANYON_CURVE), before = sloped(), v = applyCanyon(sloped(), xs, ys, c, 250, { width, seed: 9 });
        let n = 0; v.forEach((h, k) => { if (h < before[k] - 1) n++; }); return n;
    };
    it("a wider setting carves a wider canyon", () => {
        expect(carvedCells(2)).toBeGreaterThan(1.6 * carvedCells(1));
        expect(carvedCells(0.5)).toBeLessThan(0.7 * carvedCells(1));
    });
    it("drains at the narrowest and widest settings too", () => {
        const bumpy = () => Float32Array.from({ length: NX * NY }, (_, k) => 1000 + 40 * Math.sin(k % NX * 0.3) * Math.cos(Math.floor(k / NX) * 0.27));
        for (const width of [0.4, 3]) {
            const c = curveCoordinates(xs, ys, 9, CANYON_CURVE), v = applyCanyon(bumpy(), xs, ys, c, 250, { width, seed: 2 });
            const { levelAt } = computeLakes(v, NX, NY, { minDepth: 1 });
            const { d } = exactCurveDistance(c, 60);
            let ponds = 0;
            for (let k = 0; k < v.length; k++) if (Math.abs(d[k]) < 2 && !Number.isNaN(levelAt[k])) ponds++;
            expect(ponds, `width ${width}`).toBe(0);
        }
    });
    it("measures true distance from the canyon's course, even inside tight bends", () => {
        const c = curveCoordinates(xs, ys, 5, CANYON_CURVE), { d } = exactCurveDistance(c, 100);
        // Brute force: distance from each grid point to a finely sampled centerline
        const pts = []; for (let u = -1500; u <= 1500; u += 0.5) pts.push(c.centerline(u));
        for (let k = 0; k < d.length; k += 37) {
            const x = xs[k % NX], y = ys[Math.floor(k / NX)];
            let best = Infinity; for (const [px, py] of pts) best = Math.min(best, Math.hypot(px - x, py - y));
            expect(Math.abs(d[k])).toBeCloseTo(Math.min(best, 100), 0);
        }
    });
    it("the width varies along the canyon", () => {
        const c = curveCoordinates(xs, ys, 5, CANYON_CURVE), before = sloped(), v = applyCanyon(sloped(), xs, ys, c, 250, { seed: 9 });
        // Widest carved |d| in each 60 px stretch along the canyon
        const widest = new Map();
        v.forEach((h, k) => {
            if (h >= before[k] - 1) return;
            const b = Math.floor(c.u[k] / 60); widest.set(b, Math.max(widest.get(b) || 0, Math.abs(c.d[k])));
        });
        const w = [...widest.values()].filter(x => x > 5);
        expect(Math.max(...w)).toBeGreaterThan(1.3 * Math.min(...w));
    });
});

import { applyVolcano } from "../src/landforms.js";
describe("applyVolcano", () => {
    const cx = 500, cy = 335;
    const at = (v, x, y) => v[Math.round((y - 30) * (NY - 1) / 610) * NX + Math.round((x - 30) * (NX - 1) / 940)];
    it("raises a cone of the given height in the middle, leaving the ground beyond its base alone", () => {
        const v = applyVolcano(flat(1000), xs, ys, { cx, cy, height: 600, radius: 170, crater: 0 });
        expect(Math.max(...v)).toBeGreaterThan(1550);
        expect(Math.max(...v)).toBeLessThanOrEqual(1600);
        expect(at(v, cx + 300, cy)).toBe(1000);
        expect(at(v, cx + 60, cy)).toBeGreaterThan(at(v, cx + 120, cy)); // falls away from the top
    });
    it("a crater makes a pit inside a rim", () => {
        const v = applyVolcano(flat(1000), xs, ys, { cx, cy, height: 600, radius: 170, crater: 0.3 });
        const center = at(v, cx, cy), rim = at(v, cx + 0.3 * 170, cy);
        expect(rim).toBeGreaterThan(center + 100);
        expect(center).toBeGreaterThan(1000 + 600 * 0.6); // the crater floor is well above the plain
    });
    it("with water the crater holds a lake", () => {
        const v = applyVolcano(flat(1000), xs, ys, { cx, cy, height: 600, radius: 170, crater: 0.3 });
        const lakes = computeLakes(v, NX, NY);
        expect(lakes.levelAt[Math.round((cy - 30) * (NY - 1) / 610) * NX + Math.round((cx - 30) * (NX - 1) / 940)]).toBeGreaterThan(at(v, cx, cy));
    });
});

import { applyPass } from "../src/landforms.js";
describe("applyPass", () => {
    // A fine grid, so points can be sampled right at the saddle and peaks
    const N = 401, fx = Float32Array.from({ length: N }, (_, i) => i * 2), fy = fx;
    const opts = { cx: 400, cy: 400, angle: 0, height: 500, depth: 0.4, spacing: 95, falloff: 190, halfWidth: 190, seed: 3 };
    const at = (v, x, y) => v[Math.round(y / 2) * N + Math.round(x / 2)];
    const v = applyPass(new Float32Array(N * N), fx, fy, opts);

    it("has two peaks with a saddle between them", () => {
        const saddle = at(v, 400, 400), p1 = at(v, 305, 400), p2 = at(v, 495, 400);
        expect(Math.max(p1, p2)).toBeCloseTo(500, -1);
        expect(Math.min(p1, p2)).toBeGreaterThan(0.8 * 500); // the other peak is a bit lower
        expect(Math.min(p1, p2)).toBeLessThan(0.97 * 500);
        // Along the ridge the saddle is a low point; across it, a high point
        expect(saddle).toBeLessThan(at(v, 380, 400));
        expect(saddle).toBeLessThan(at(v, 420, 400));
        expect(saddle).toBeGreaterThan(at(v, 400, 380));
        expect(saddle).toBeGreaterThan(at(v, 400, 420));
    });
    it("the saddle is `depth` of the peak height below the peaks", () => {
        const saddle = at(v, 400, 400), peakAvg = (at(v, 305, 400) + at(v, 495, 400)) / 2;
        expect(saddle).toBeGreaterThan(peakAvg * 0.55);
        expect(saddle).toBeLessThan(peakAvg * 0.65);
    });
    it("stops smoothly at the edge of its footprint", () => {
        expect(at(v, 400 + 95 + 192, 400)).toBe(0);
        expect(at(v, 400, 400 + 192)).toBe(0);
        // No step anywhere: neighbouring points never differ by more than the steepest slope
        let maxStep = 0;
        for (let j = 0; j < N; j++) for (let i = 1; i < N; i++) maxStep = Math.max(maxStep, Math.abs(v[j * N + i] - v[j * N + i - 1]));
        expect(maxStep).toBeLessThan(15);
        expect(at(v, 400 + 95 + 185, 400)).toBeLessThan(0.1);
    });
});
