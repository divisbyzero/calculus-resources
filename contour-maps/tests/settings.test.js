import { describe, it, expect } from "vitest";
import { buildSettings, parseSettings, SETTINGS_TYPE, SETTINGS_VERSION } from "../src/settings.js";
import { getPlotType, PLOT_TYPES, DEFAULT_PLOT_TYPE } from "../src/plotTypes.js";

const center = { x: 500, y: 335 };

const state = {
    plotType: "temperature", step: 5, tmin: 50, beta: 35, noise: 1.5, noiseSeed: 4242,
    labelSpacing: 700, bwMode: false, fillBands: true, showAxes: true, showCompass: true,
    showCityNames: false, cities: ["Boston, MA"], amp: 10, sigx: 50, sigy: 50, theta: 0
};
const influencers = [{ id: "inf-1", x: 300, y: 200, amp: -12, sigx: 40, sigy: 80, theta: 30, extra: "dropped" }];

describe("getPlotType", () => {
    it("returns the requested type", () => {
        expect(getPlotType("temperature")).toBe(PLOT_TYPES.temperature);
    });

    it("falls back to the default for missing or unknown ids", () => {
        expect(getPlotType(undefined).id).toBe(DEFAULT_PLOT_TYPE);
        expect(getPlotType("no-such-type").id).toBe(DEFAULT_PLOT_TYPE);
        expect(getPlotType("toString").id).toBe(DEFAULT_PLOT_TYPE); // not fooled by Object.prototype keys
    });

    it("maps temperature state to the base-field parameters", () => {
        expect(PLOT_TYPES.temperature.baseFieldParams(state)).toEqual({ beta: 35, noiseAmp: 1.5, seed: 4242, tmin: 50 });
    });
});

describe("buildSettings", () => {
    it("records format version 2 with the plot type", () => {
        const s = buildSettings(state, influencers);
        expect(s.type).toBe(SETTINGS_TYPE);
        expect(s.version).toBe(SETTINGS_VERSION);
        expect(s.version).toBe(2);
        expect(s.params.plotType).toBe("temperature");
        expect(s.params.cities).toEqual(["Boston, MA"]);
    });

    it("saves only the point fields that matter", () => {
        expect(buildSettings(state, influencers).influencers).toEqual([
            { id: "inf-1", x: 300, y: 200, amp: -12, sigx: 40, sigy: 80, theta: 30 }
        ]);
    });
});

describe("parseSettings", () => {
    it("round-trips a saved map", () => {
        const saved = JSON.parse(JSON.stringify(buildSettings(state, influencers)));
        const { params, influencers: infs } = parseSettings(saved, center);
        expect(params).toEqual(buildSettings(state, influencers).params);
        expect(infs).toEqual(saved.influencers);
    });

    it("loads version-1 files (no plot type) as temperature maps", () => {
        const v1 = { type: SETTINGS_TYPE, version: 1, params: { step: 3, tmin: 40 }, influencers: [] };
        const { params } = parseSettings(v1, center);
        expect(params.plotType).toBe("temperature");
        expect(params.step).toBe(3);
        expect(params.tmin).toBe(40);
    });

    it("treats an unknown plot type as the default", () => {
        expect(parseSettings({ params: { plotType: "from-the-future" } }, center).params.plotType).toBe(DEFAULT_PLOT_TYPE);
    });

    it("fills missing or invalid point fields with the plot type's defaults and the center", () => {
        const { influencers: [inf] } = parseSettings({ influencers: [{ amp: "oops", sigy: 70 }] }, center);
        const d = PLOT_TYPES.temperature.defaultInfluencer;
        expect(inf).toMatchObject({ x: center.x, y: center.y, amp: d.amp, sigx: d.sigx, sigy: 70, theta: d.theta });
        expect(typeof inf.id).toBe("string");
    });

    it("tolerates missing params/influencers and rejects non-objects", () => {
        expect(parseSettings({}, center)).toEqual({ params: { plotType: "temperature" }, influencers: [] });
        expect(parseSettings(null, center)).toBeNull();
        expect(parseSettings("nope", center)).toBeNull();
    });
});
