// settings.js
// Building and reading the saved-map ("Save map…" / "Load map…") JSON files.
//
// Format history:
//   version 1 - temperature maps only (no plot type recorded)
//   version 2 - params.plotType records the plot type; version-1 files load as temperature

import { getPlotType } from "./plotTypes.js";

// Unchanged since the app was called Isotherm Generator, so maps saved before and after the rename load alike
export const SETTINGS_TYPE = "isotherm-generator-settings";
export const SETTINGS_VERSION = 2;

// Snapshot the current map (the plot type's sliders, noise seed, toggles, cities, points) as a plain object.
export function buildSettings(state, influencers) {
    const plotType = getPlotType(state.plotType);
    const params = { plotType: plotType.id };
    plotType.savedParams.forEach(k => { params[k] = state[k]; });
    return {
        type: SETTINGS_TYPE,
        version: SETTINGS_VERSION,
        params,
        influencers: influencers.map(({ id, x, y, amp, sigx, sigy, theta }) => ({ id, x, y, amp, sigx, sigy, theta }))
    };
}

// Read a parsed saved-map file. Returns null if it isn't an object; otherwise
// { params, influencers }, where params always carries a known plotType and each
// influencer has finite numeric fields (missing or bad values fall back to the plot
// type's defaults, and a missing position falls back to `center`). Unknown params
// keys are passed through for the UI to ignore.
export function parseSettings(data, center) {
    if (!data || typeof data !== "object") return null;
    const params = (data.params && typeof data.params === "object") ? data.params : {};
    const plotType = getPlotType(params.plotType);
    const d = plotType.defaultInfluencer;
    const influencers = Array.isArray(data.influencers)
        ? data.influencers.map((inf, idx) => ({
            id: (inf && inf.id) ? String(inf.id) : `inf-${Date.now()}-${idx}`,
            x: num(inf && inf.x, center.x),
            y: num(inf && inf.y, center.y),
            amp: num(inf && inf.amp, d.amp),
            sigx: num(inf && inf.sigx, d.sigx),
            sigy: num(inf && inf.sigy, d.sigy),
            theta: num(inf && inf.theta, d.theta)
        }))
        : [];
    return { params: { ...params, plotType: plotType.id }, influencers };
}

function num(v, fallback) {
    const n = +v;
    return Number.isFinite(n) ? n : fallback;
}
