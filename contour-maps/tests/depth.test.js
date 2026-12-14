import { describe, it, expect } from "vitest";
import { createGrid } from "../src/field.js";
import { computeDepthField, keepMainWater, LAND_SIDES } from "../src/depth.js";
import { depthContourStyle, depthPaperColor } from "../src/contourStyles.js";
import { PLOT_TYPES, getPlotType } from "../src/plotTypes.js";
import { buildSettings, parseSettings } from "../src/settings.js";

const frame = { x: 30, y: 30, width: 940, height: 610 };
const grid = createGrid(frame, 81, 51);
const at = (v, i, j) => v[j * grid.nx + i];
const [W, E, N, S] = [0, grid.nx - 1, 0, grid.ny - 1];
const CI = (grid.nx - 1) / 2, CJ = (grid.ny - 1) / 2;

function borderValues(v) {
    const out = [];
    for (let i = 0; i < grid.nx; i++) out.push(at(v, i, N), at(v, i, S));
    for (let j = 0; j < grid.ny; j++) out.push(at(v, W, j), at(v, E, j));
    return out;
}

describe("computeDepthField: lakes", () => {
    it("is deepest near the middle, at about the chosen depth, with no bumps", () => {
        const v = computeDepthField(frame, grid, { waterBody: "lake", maxDepth: 120, relief: 0, seed: 5 });
        expect(at(v, CI, CJ)).toBeGreaterThan(80);
        expect(Math.max(...v)).toBeLessThanOrEqual(120 + 1e-3);
    });

    it("keeps the whole map edge dry, so the shoreline closes up inside the map", () => {
        for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
            const v = computeDepthField(frame, grid, { waterBody: "lake", maxDepth: 100, relief: 20, seed });
            borderValues(v).forEach(d => expect(d).toBeLessThan(0));
        }
    });

    it("adds the bottom's relief and landforms (a volcano makes the water shallower)", () => {
        const flat = computeDepthField(frame, grid, { waterBody: "lake", maxDepth: 100, relief: 0, seed: 3 });
        const volcano = computeDepthField(frame, grid, { waterBody: "lake", maxDepth: 100, relief: 0, seed: 3,
            volcano: { height: 150, crater: 0, variant: 0 } });
        expect(at(volcano, CI, CJ)).toBeLessThan(at(flat, CI, CJ) - 100);
    });
});

describe("computeDepthField: coasts", () => {
    it("puts land on the chosen side and open water on the opposite side", () => {
        const opposite = { west: [E, CJ], east: [W, CJ], north: [CI, S], south: [CI, N] };
        const landEdge = { west: [W, CJ], east: [E, CJ], north: [CI, N], south: [CI, S] };
        for (const side of LAND_SIDES) {
            const v = computeDepthField(frame, grid, { waterBody: "coast", landSide: side, maxDepth: 200, relief: 0, seed: 11 });
            expect(at(v, ...landEdge[side])).toBeLessThan(0);
            expect(at(v, ...opposite[side])).toBeGreaterThan(150);
        }
    });

    it("gets deeper going offshore", () => {
        const v = computeDepthField(frame, grid, { waterBody: "coast", landSide: "west", maxDepth: 200, relief: 0, seed: 11 });
        const row = Array.from({ length: grid.nx }, (_, i) => at(v, i, CJ));
        for (let i = Math.round(grid.nx * 0.5); i < grid.nx; i++) expect(row[i]).toBeGreaterThanOrEqual(row[i - 1] - 1e-6);
    });
});

describe("keepMainWater", () => {
    // 10 x 6: a large body of water on the left with an island, and a separate puddle on the right
    const nx = 10, ny = 6;
    const map = [
        "WWWWW..WW.",
        "WWWWW....W",
        "WW.WW.....",
        "WWWWW.....",
        "WWWWW.....",
        "WWWWW.....",
    ];
    const toValues = rows => Float32Array.from(rows.join(""), c => (c === "W" ? 10 : -5));

    it("turns separate patches of water into land and keeps the main water and its islands", () => {
        const v = keepMainWater(toValues(map), nx, ny, -1);
        expect(v[0]).toBe(10);
        expect(v[2 * nx + 2]).toBe(-5); // the island stays land
        expect(v[0 * nx + 7]).toBe(-1); // the puddle is now land
        expect(v[0 * nx + 8]).toBe(-1);
        expect(v[1 * nx + 9]).toBe(-1); // diagonally connected to the puddle, so it goes too
    });

    it("leaves a map with a single body of water alone", () => {
        const one = toValues(map.map(r => r.slice(0, 5) + "....."));
        expect(Array.from(keepMainWater(one.slice(), nx, ny))).toEqual(Array.from(one));
    });
});

describe("depth contour style", () => {
    it("contours the land and the water, leaving depth 0 to the shoreline", () => {
        const style = depthContourStyle({ interval: 10, indexEvery: 5 });
        expect(style.thresholds(10, -30, 25)).toEqual([-30, -20, -10, 0, 10, 20, 30]);
        expect(style.water.level).toBe(0);
        expect(style.line.skip({ t: 0 })).toBe(true);
        expect(style.line.skip({ t: 10 })).toBe(false);
    });

    it("labels only the darker index contours, with depths in the water and heights on land", () => {
        const style = depthContourStyle({ interval: 10, indexEvery: 5 });
        expect(style.line.className({ t: 50 })).toBe("index");
        expect(style.line.className({ t: 30 })).toBe("minor");
        expect(style.label.isLabeled({ t: 50 })).toBe(true);
        expect(style.label.isLabeled({ t: 30 })).toBe(false);
        expect(style.label.isLabeled({ t: -50 })).toBe(true);
        expect(style.label.text(-50)).toBe("50");
        expect(style.label.text(50)).toBe("50");
    });

    it("draws land contours on plain land, or shades the land by height with no lines", () => {
        const lines = depthContourStyle({ interval: 10, indexEvery: 5, landStyle: "lines" });
        expect(lines.line.skip({ t: -10 })).toBe(false);
        expect(lines.bandFilter({ t: -10 })).toBe(false);
        expect(lines.water.fill(false)).toBeTruthy();
        const shaded = depthContourStyle({ interval: 10, indexEvery: 5, landStyle: "shaded" });
        expect(shaded.line.skip({ t: -10 })).toBe(true);
        expect(shaded.label.isLabeled({ t: -50 })).toBe(false);
        expect(shaded.bandFilter({ t: -10 })).toBe(true);
        expect(shaded.water.fill(false)).toBeNull();
        // Land bands run green to brown with height; water bands pale to darker blue with depth
        const color = shaded.bandColor(-100, 100);
        expect(color(-10)).not.toBe(color(-90));
        expect(color(10)).not.toBe(color(90));
    });

    it("draws white paper and gray land in black and white", () => {
        expect(depthPaperColor({ bwMode: true })).toBe("#fff");
        expect(depthContourStyle({ interval: 10, indexEvery: 5 }).water.fill(true)).toBe("#e4e4e4");
    });
});

describe("depth plot type", () => {
    const depth = PLOT_TYPES.depth;

    it("is a known plot type", () => {
        expect(getPlotType("depth")).toBe(depth);
    });

    it("notes the units and contour interval", () => {
        expect(depth.legendNote({ units: "ft", interval: 10 })).toBe("DEPTHS IN FEET · CONTOUR INTERVAL 10 FEET");
        expect(depth.legendNote({ units: "m", interval: 1 })).toBe("DEPTHS IN METERS · CONTOUR INTERVAL 1 METER");
    });

    it("marks deepest spots and shoals in the water only", () => {
        const peaks = [{ i: 1, j: 1, value: 90 }, { i: 2, j: 2, value: -40 }];
        const pits = [{ i: 3, j: 3, value: 12 }, { i: 4, j: 4, value: -80 }];
        const items = depth.spotMarkers({ peaks, pits }, { showPeaks: true, showPits: true });
        expect(items).toEqual([{ i: 1, j: 1, value: 90, kind: "pit" }, { i: 3, j: 3, value: 12, kind: "peak" }]);
        expect(depth.spotMarkers({ peaks, pits }, { showPeaks: false, showPits: false })).toEqual([]);
    });

    it("sizes its drop-off and channel with its own sliders, not the topographic cliff and canyon", () => {
        const state = { waterBody: "lake", maxDepth: 100, depthRelief: 0, noiseSeed: 4, featureSize: 100, interval: 10,
            showCliff: true, cliffVariant: 1, showCanyon: true, canyonVariant: 1, canyonWidth: 100,
            dropoffHeight: 20, channelDepth: 20, cliffHeight: 200, canyonDepth: 250 };
        const field = st => depth.computeBaseField(frame, grid, st);
        const base = field(state);
        expect(Array.from(field({ ...state, cliffHeight: 900, canyonDepth: 900 }))).toEqual(Array.from(base));
        expect(Array.from(field({ ...state, channelDepth: 60 }))).not.toEqual(Array.from(base));
        expect(Array.from(field({ ...state, dropoffHeight: 60 }))).not.toEqual(Array.from(base));
        expect(depth.savedParams).toContain("dropoffHeight");
        expect(depth.savedParams).toContain("channelDepth");
        expect(depth.savedParams).not.toContain("cliffHeight");
    });

    it("saves and loads its settings", () => {
        const state = {
            plotType: "depth", waterBody: "coast", landSide: "north", maxDepth: 250, depthRelief: 30, landStyle: "shaded",
            terrainStyle: "ridges", featureSize: 120, jaggedness: 10, interval: 20, units: "m",
        };
        const saved = buildSettings(state, [{ id: "a", x: 100, y: 200, amp: -40, sigx: 30, sigy: 40, theta: 10 }]);
        expect(saved.params).toMatchObject(state);
        const { params, influencers } = parseSettings(JSON.parse(JSON.stringify(saved)), { x: 0, y: 0 });
        expect(params).toMatchObject(state);
        expect(influencers[0].amp).toBe(-40);
    });
});
