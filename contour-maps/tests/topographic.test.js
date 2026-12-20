import { describe, it, expect } from "vitest";
import { createGrid, computeTerrainField } from "../src/field.js";
import { isIndexLevel, topographicContourStyle, MAX_CONTOUR_LEVELS } from "../src/contourStyles.js";
import { PLOT_TYPES } from "../src/plotTypes.js";
import { buildSettings, parseSettings } from "../src/settings.js";

const frame = { x: 30, y: 30, width: 940, height: 610 };
const grid = createGrid(frame, 41, 21); // odd sizes put a grid point exactly at the center
const at = (v, i, j) => v[j * grid.nx + i];
const [W, E, N, S] = [0, grid.nx - 1, 0, grid.ny - 1];

describe("computeTerrainField", () => {
    it("is flat at the base elevation with no tilt or noise", () => {
        const v = computeTerrainField(frame, grid, { base: 1200, riseNS: 0, riseEW: 0, noiseAmp: 0 });
        v.forEach(x => expect(x).toBeCloseTo(1200));
    });

    it("rises toward the north by riseNS, centered on the base elevation", () => {
        const v = computeTerrainField(frame, grid, { base: 1000, riseNS: 400, riseEW: 0, noiseAmp: 0 });
        expect(at(v, 20, N)).toBeCloseTo(1200);
        expect(at(v, 20, S)).toBeCloseTo(800);
        expect(at(v, 20, 10)).toBeCloseTo(1000);
    });

    it("rises toward the east by riseEW; negative values fall instead", () => {
        const east = computeTerrainField(frame, grid, { base: 0, riseNS: 0, riseEW: 600, noiseAmp: 0 });
        expect(at(east, E, 10) - at(east, W, 10)).toBeCloseTo(600);
        const west = computeTerrainField(frame, grid, { base: 0, riseNS: 0, riseEW: -600, noiseAmp: 0 });
        expect(at(west, W, 10) - at(west, E, 10)).toBeCloseTo(600);
    });

    it("combines both tilts into a diagonal slope", () => {
        const v = computeTerrainField(frame, grid, { base: 0, riseNS: 100, riseEW: 100, noiseAmp: 0 });
        expect(at(v, E, N)).toBeCloseTo(100);   // north-east corner is highest
        expect(at(v, W, S)).toBeCloseTo(-100);  // south-west corner is lowest
        expect(at(v, E, S)).toBeCloseTo(0);
    });

    it("adds deterministic noise bounded by its amplitude", () => {
        const p = { base: 500, riseNS: 0, riseEW: 0, noiseAmp: 80, seed: 9 };
        const v = computeTerrainField(frame, grid, p);
        expect(v).toEqual(computeTerrainField(frame, grid, p));
        v.forEach(x => expect(Math.abs(x - 500)).toBeLessThanOrEqual(80 + 1e-3));
        expect(new Set(v).size).toBeGreaterThan(1);
    });
});

describe("isIndexLevel", () => {
    it("marks every Nth contour as an index contour", () => {
        const idx = [0, 20, 40, 60, 80, 100, 120].filter(t => isIndexLevel(t, 20, 5));
        expect(idx).toEqual([0, 100]);
    });

    it("works for negative elevations and non-integer intervals", () => {
        expect(isIndexLevel(-100, 20, 5)).toBe(true);
        expect(isIndexLevel(-80, 20, 5)).toBe(false);
        expect(isIndexLevel(12.5, 2.5, 5)).toBe(true);
    });

    it("has no index contours when indexEvery is 0", () => {
        expect(isIndexLevel(0, 20, 0)).toBe(false);
    });
});

describe("topographicContourStyle", () => {
    const style = topographicContourStyle({ interval: 20, indexEvery: 5, colorStyle: "classic" });

    it("draws every interval and labels only index contours", () => {
        expect(style.thresholds(20, 905, 1010)).toEqual([900, 920, 940, 960, 980, 1000, 1020]);
        expect(style.label.isLabeled({ t: 1000 })).toBe(true);
        expect(style.label.isLabeled({ t: 1020 })).toBe(false);
    });

    it("draws index contours darker and thicker than the others", () => {
        expect(style.line.className({ t: 1000 })).toBe("index");
        expect(style.line.className({ t: 980 })).toBe("minor");
        expect(style.line.width({ t: 1000 }, false)).toBeGreaterThan(style.line.width({ t: 980 }, false));
        expect(style.line.stroke({ t: 1000 }, false)).not.toBe(style.line.stroke({ t: 980 }, false));
        expect(style.line.stroke({ t: 980 }, true)).toBe("#000");
    });

    it("falls back to index contours only when there would be too many levels", () => {
        const levels = style.thresholds(1, 0, MAX_CONTOUR_LEVELS * 2);
        expect(levels.length).toBeLessThanOrEqual(MAX_CONTOUR_LEVELS);
        expect(levels.every(t => t % 5 === 0)).toBe(true);
    });

    it("keeps label colors in SVG exports", () => {
        expect(style.label.keepFillOnExport).toBe(true);
    });
});

describe("topographic plot type", () => {
    const tp = PLOT_TYPES.topographic;
    const state = {
        plotType: "topographic", elevBase: 1000, riseNS: 200, riseEW: 400, roughness: 120, noiseSeed: 5,
        interval: 20, indexEvery: 5, units: "m", colorStyle: "tint", showIntervalNote: true, mapWidth: 12.5, mapWidthUnit: "km", showScaleBar: false, showPeaks: true, showPits: false,
        labelSpacing: 700, bwMode: false, showAxes: true, showCompass: true,
        step: 99, cities: ["ignored"] // temperature-only settings are not saved for topographic maps
    };

    it("is drawn on a plain rectangle", () => {
        expect(tp.basemap).toBe("none");
    });

    it("shows elevation-tint bands only in tint mode and not in black and white", () => {
        expect(tp.showBands(state)).toBe(true);
        expect(tp.showBands({ ...state, colorStyle: "classic" })).toBe(false);
        expect(tp.showBands({ ...state, bwMode: true })).toBe(false);
    });

    it("has a green style: brown lines on green paper, with no bands", () => {
        const green = { ...state, colorStyle: "green" };
        expect(tp.showBands(green)).toBe(false);
        expect(tp.paperColor(green)).toBe("#d4e6a8");
        const style = topographicContourStyle(green);
        expect(style.line.stroke({ t: 1000 }, false)).toBe("#6b3f1a");
        expect(style.line.stroke({ t: 1020 }, false)).toBe("#a26a3a");
        expect(tp.paperColor({ ...green, bwMode: true })).toBe("#fff");
    });

    it("saves and reloads its own settings", () => {
        const saved = JSON.parse(JSON.stringify(buildSettings(state, [])));
        expect(saved.params.plotType).toBe("topographic");
        expect(saved.params.units).toBe("m");
        expect(saved.params).toMatchObject({ mapWidth: 12.5, mapWidthUnit: "km", showScaleBar: false });
        expect(saved.params).toMatchObject({ showPeaks: true, showPits: false });
        expect(saved.params).not.toHaveProperty("step");
        expect(saved.params).not.toHaveProperty("cities");
        expect(parseSettings(saved, { x: 0, y: 0 }).params).toEqual(saved.params);
    });

    it("uses hill-sized defaults for new points", () => {
        expect(tp.defaultInfluencer.amp).toBeGreaterThan(PLOT_TYPES.temperature.defaultInfluencer.amp);
        expect(parseSettings({ params: { plotType: "topographic" }, influencers: [{}] }, { x: 1, y: 2 }).influencers[0].amp)
            .toBe(tp.defaultInfluencer.amp);
    });
});

describe("hill height slider", () => {
    const tp = PLOT_TYPES.topographic;

    it("spans +/-40 contour lines, so it scales with the contour interval", () => {
        expect(tp.ampSlider({ interval: 20 })).toEqual({ min: -800, max: 800, step: 5 });
        expect(tp.ampSlider({ interval: 100 })).toEqual({ min: -4000, max: 4000, step: 25 });
        expect(tp.ampSlider({ interval: 1 })).toEqual({ min: -40, max: 40, step: 1 });
    });

    it("starts a new hill 5 contour lines tall, within the slider range", () => {
        for (const interval of [1, 5, 20, 25, 100, 500]) {
            const { amp } = tp.newInfluencer({ interval });
            const { min, max } = tp.ampSlider({ interval });
            expect(amp).toBe(5 * interval);
            expect(amp).toBeGreaterThan(min);
            expect(amp).toBeLessThan(max);
        }
    });

    it("leaves the temperature amplitude slider as it was", () => {
        expect(PLOT_TYPES.temperature.ampSlider({})).toEqual({ min: -30, max: 30, step: 1 });
        expect(PLOT_TYPES.temperature.newInfluencer({})).toEqual(PLOT_TYPES.temperature.defaultInfluencer);
    });
});

describe("niceStep", () => {
    it("picks the largest round step not above the target, and at least 1", async () => {
        const { niceStep } = await import("../src/plotTypes.js");
        expect(niceStep(5)).toBe(5);
        expect(niceStep(6.25)).toBe(5);
        expect(niceStep(25)).toBe(25);
        expect(niceStep(125)).toBe(100);
        expect(niceStep(0.25)).toBe(1);
    });
});

describe("water level", () => {
    const base = { interval: 20, indexEvery: 5, colorStyle: "classic" };

    it("has no water unless it is turned on", () => {
        expect(topographicContourStyle({ ...base, showWater: false, waterLevel: 900 }).water).toBeNull();
    });

    it("draws contours below the water level in blue, keeping elevation labels", () => {
        const style = topographicContourStyle({ ...base, showWater: true, waterLevel: 950 });
        expect(style.water.level).toBe(950);
        const under = { t: 900 }, above = { t: 1000 };
        expect(style.line.stroke(under, false)).not.toBe(style.line.stroke(above, false));
        expect(style.line.stroke(under, false)).toMatch(/^#[0-9a-f]{6}$/);
        expect(style.label.fill(false, under)).not.toBe(style.label.fill(false, above));
        expect(style.label.isLabeled(under)).toBe(true); // index contours under water still get numbers
    });

    it("treats a contour exactly at the water level as the shoreline, not under water", () => {
        const style = topographicContourStyle({ ...base, showWater: true, waterLevel: 1000 });
        expect(style.line.stroke({ t: 1000 }, false)).toBe(style.line.stroke({ t: 1100 }, false));
    });

    it("dashes underwater contours and drops the water fill in black and white", () => {
        const style = topographicContourStyle({ ...base, showWater: true, waterLevel: 950 });
        expect(style.line.dash({ t: 900 }, true)).toBeTruthy();
        expect(style.line.dash({ t: 1000 }, true)).toBeNull();
        expect(style.line.dash({ t: 900 }, false)).toBeNull();
        expect(style.water.fill(true)).toBeNull();
        expect(style.water.fill(false)).toBeTruthy();
    });
});

describe("under the water: contour lines or shaded by depth", () => {
    const base = { interval: 20, indexEvery: 5, colorStyle: "classic", showWater: true, waterLevel: 950 };

    it("shows contour lines by default, with no shading", () => {
        const water = topographicContourStyle(base).water;
        expect(water.hideUnderwater).toBe(false);
        expect(water.shade).toBeNull();
    });

    it("otherwise hides the underwater contours and shades the water every contour interval", () => {
        const water = topographicContourStyle({ ...base, showUnderwater: false }).water;
        expect(water.hideUnderwater).toBe(true);
        expect(water.shade.step).toBe(20);
        expect(water.shade.color(20, 100)).not.toBe(water.shade.color(100, 100)); // darker when deeper
    });

    it("is saved with topographic maps", () => {
        const saved = buildSettings({ plotType: "topographic", showUnderwater: false }, []);
        expect(saved.params.showUnderwater).toBe(false);
    });
});
