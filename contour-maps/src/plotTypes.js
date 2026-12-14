// plotTypes.js
// Each plot type describes *what* the app contours and how that differs from
// other types: which basemap to draw, how the starting surface is built before
// any points are added, how the contours look, the defaults for a newly added
// point, wording shown in the UI, and file names.

import { computeBaseField, computeTerrainField } from "./field.js";
import { TEMPERATURE_CONTOUR_STYLE, topographicContourStyle, topographicPaperColor, depthContourStyle, depthPaperColor, DEPTH_COLORS } from "./contourStyles.js";
import { computeDepthField, keepMainWater } from "./depth.js";

export const PLOT_TYPES = {
    temperature: {
        id: "temperature",
        // Draw the contiguous-US map underneath (and allow adding cities)
        basemap: "us",
        // Starting surface: north-south gradient from tmin plus random noise
        baseFieldParams: state => ({ beta: state.beta, noiseAmp: state.noise, seed: state.noiseSeed, tmin: state.tmin }),
        computeBaseField: (frame, grid, state) => computeBaseField(frame, grid, PLOT_TYPES.temperature.baseFieldParams(state)),
        contourStep: state => state.step,
        contourStyle: () => TEMPERATURE_CONTOUR_STYLE,
        showBands: state => state.fillBands && !state.bwMode,
        annotationColor: state => (state.bwMode ? "#000" : "#e6e9ef"),
        // Settings for a newly added point of extreme temperature (and fallbacks when
        // loading a saved map); these match the popover sliders' initial values in index.html
        defaultInfluencer: { amp: 10, sigx: 50, sigy: 50, theta: 0 },
        newInfluencer: () => PLOT_TYPES.temperature.defaultInfluencer,
        ampSlider: () => ({ min: -30, max: 30, step: 1 }),
        text: {
            mapHint: "Click anywhere on the map to add a point of extreme temperature.",
            popoverTitle: "Point of Extreme Temperature",
            ampLabel: "Amplitude",
            labelSpacing: "Temperature label spacing",
        },
        // Parameters written to saved-map files, in order (plotType is always written first)
        savedParams: ["step", "tmin", "beta", "noise", "noiseSeed", "labelSpacing", "bwMode", "fillBands",
            "showAxes", "showCompass", "showCityNames", "cities"],
        // File names for exports and saved maps
        exportBaseName: "us-isotherms",
        settingsFileName: "isotherm-settings.json",
    },

    topographic: {
        id: "topographic",
        // A plain rectangle: no geography underneath, no cities
        basemap: "none",
        // Starting surface: a tilted plane (north-south and east-west rise) plus rolling terrain
        computeBaseField: (frame, grid, state) => computeTerrainField(frame, grid, {
            base: state.elevBase, riseNS: state.riseNS, riseEW: state.riseEW, noiseAmp: state.roughness, seed: state.noiseSeed,
            style: state.terrainStyle || "rolling", scale: (state.featureSize || 100) / 100,
            jaggedness: (state.jaggedness || 0) / 100,
            cliff: state.showCliff ? { height: state.cliffHeight, variant: state.cliffVariant || 0 } : null,
            canyon: state.showCanyon ? { depth: state.canyonDepth, width: (state.canyonWidth || 100) / 100, variant: state.canyonVariant || 0 } : null,
            pass: state.showPass ? { height: state.passHeight, depth: (state.passDepth ?? 40) / 100, variant: state.passVariant || 0 } : null,
            volcano: state.showVolcano ? { height: state.volcanoHeight, crater: (state.craterWidth ?? 25) / 100, variant: state.volcanoVariant || 0 } : null
        }),
        contourStep: state => state.interval,
        contourStyle: (state, extras) => topographicContourStyle(state, extras),
        showBands: state => state.colorStyle === "tint" && !state.bwMode,
        paperColor: state => topographicPaperColor(state),
        annotationColor: state => (state.bwMode ? "#000" : "#4a3020"),
        // Keep contour labels from landing on the axes, compass, and legend
        reserveAnnotationSpace: true,
        // Hills and depressions end exactly ~4.24 standard deviations out (see applyInfluencers)
        influencerCutoff: 9,
        // Peak / pit markers with spot heights (shown when state.showPeaks / state.showPits are on)
        markExtrema: true,
        // Quick, half-resolution redraws while dragging (these maps are the slow ones)
        quickRedraw: true,
        // "CONTOUR INTERVAL 20 FEET", as printed along the bottom of topographic maps
        legendNote: state => `CONTOUR INTERVAL ${state.interval} ${unitWord(state, state.interval)}`,
        // Fallbacks when loading a saved map with missing values
        defaultInfluencer: { amp: 300, sigx: 50, sigy: 50, theta: 0 },
        // A new hill is HILL_DEFAULT_LINES contour lines tall, with the same footprint as a temperature point
        newInfluencer: state => ({ amp: HILL_DEFAULT_LINES * state.interval, sigx: 50, sigy: 50, theta: 0 }),
        // The height slider spans +/- HILL_MAX_LINES contour lines, so its whole width is useful
        // at any contour interval (e.g. +/-800 ft in 5 ft steps at a 20 ft interval)
        ampSlider: state => ({
            min: -HILL_MAX_LINES * state.interval,
            max: HILL_MAX_LINES * state.interval,
            step: niceStep(state.interval / 4),
        }),
        text: {
            mapHint: "Click anywhere on the map to add a hill. Give it a negative height to make a depression.",
            popoverTitle: "Hill or Depression",
            ampLabel: "Height",
            labelSpacing: "Contour label spacing",
        },
        savedParams: ["terrainStyle", "featureSize", "jaggedness", "showCliff", "cliffHeight", "cliffVariant", "showCanyon", "canyonDepth", "canyonWidth", "canyonVariant",
            "showVolcano", "volcanoHeight", "craterWidth", "volcanoVariant",
            "showPass", "passHeight", "passDepth", "passVariant", "elevBase", "riseNS", "riseEW", "roughness", "noiseSeed", "interval", "indexEvery", "units",
            "colorStyle", "showIntervalNote", "showPeaks", "showPits", "showWater", "waterLevel", "showUnderwater", "showRivers", "riverAmount", "mapWidth", "mapWidthUnit", "showScaleBar",
            "labelSpacing", "bwMode", "showAxes", "showCompass"],
        exportBaseName: "topographic-map",
        settingsFileName: "topographic-map-settings.json",
    },

    // Depth maps (bathymetry) of a lake or a coast. The values are water depths (positive
    // in the water, negative on land), so the shoreline is the depth-0 contour; see depth.js.
    depth: {
        id: "depth",
        basemap: "none",
        // Shares the topographic terrain controls (style, feature size, jaggedness, cliff ->
        // drop-off, canyon -> channel, volcano) and contour, unit, and map scale settings,
        // except that the drop-off's height and the channel's depth have their own sliders
        computeBaseField: (frame, grid, state) => computeDepthField(frame, grid, {
            waterBody: state.waterBody, landSide: state.landSide, maxDepth: state.maxDepth, relief: state.depthRelief,
            seed: state.noiseSeed, style: state.terrainStyle || "rolling", scale: (state.featureSize || 100) / 100,
            jaggedness: (state.jaggedness || 0) / 100,
            cliff: state.showCliff ? { height: state.dropoffHeight ?? 30, variant: state.cliffVariant || 0 } : null,
            canyon: state.showCanyon ? { depth: state.channelDepth ?? 30, width: (state.canyonWidth || 100) / 100, variant: state.canyonVariant || 0 } : null,
            volcano: state.showVolcano ? { height: state.volcanoHeight, crater: (state.craterWidth ?? 25) / 100, variant: state.volcanoVariant || 0 } : null,
        }),
        // After the points are added: only the main body of water is kept (no stray puddles on land)
        finishField: (values, grid) => keepMainWater(values, grid.nx, grid.ny),
        contourStep: state => state.interval,
        contourStyle: state => depthContourStyle(state),
        showBands: state => !state.bwMode,
        paperColor: state => depthPaperColor(state),
        annotationColor: state => (state.bwMode ? "#000" : DEPTH_COLORS.index),
        reserveAnnotationSpace: true,
        influencerCutoff: 9,
        quickRedraw: true,
        // "DEPTHS IN FEET · CONTOUR INTERVAL 10 FEET" along the bottom
        legendNote: state => `DEPTHS IN ${unitWord(state, 2)} · CONTOUR INTERVAL ${state.interval} ${unitWord(state, state.interval)}`,
        // Deepest spots (local maxima of depth, marked ▽) and shoals (local minima, marked ▲),
        // in the water only. The "peaks" and "pits" checkboxes are relabeled for depth maps.
        spotMarkers: ({ peaks, pits }, state) => [
            ...(state.showPeaks ? peaks.filter(p => p.value > 0).map(p => ({ ...p, kind: "pit" })) : []),
            ...(state.showPits ? pits.filter(p => p.value > 0).map(p => ({ ...p, kind: "peak" })) : []),
        ],
        defaultInfluencer: { amp: 50, sigx: 50, sigy: 50, theta: 0 },
        // Positive values make the water deeper; negative ones make a shoal (or an island)
        newInfluencer: state => ({ amp: HILL_DEFAULT_LINES * state.interval, sigx: 50, sigy: 50, theta: 0 }),
        ampSlider: state => ({
            min: -HILL_MAX_LINES * state.interval,
            max: HILL_MAX_LINES * state.interval,
            step: niceStep(state.interval / 4),
        }),
        text: {
            mapHint: "Click in the water to make it deeper there. Give it a negative depth to make a shoal or an island.",
            popoverTitle: "Deep Spot or Shoal",
            ampLabel: "Depth",
            labelSpacing: "Depth label spacing",
        },
        savedParams: ["waterBody", "landSide", "maxDepth", "depthRelief", "landStyle", "terrainStyle", "featureSize", "jaggedness",
            "showCliff", "dropoffHeight", "cliffVariant", "showCanyon", "channelDepth", "canyonWidth", "canyonVariant",
            "showVolcano", "volcanoHeight", "craterWidth", "volcanoVariant", "noiseSeed", "interval", "indexEvery", "units",
            "showIntervalNote", "showPeaks", "showPits", "mapWidth", "mapWidthUnit", "showScaleBar",
            "labelSpacing", "bwMode", "showAxes", "showCompass"],
        exportBaseName: "depth-map",
        settingsFileName: "depth-map-settings.json",
    },
};

// "FEET" / "FOOT" / "METERS" / "METER" for map notes
function unitWord(state, n) {
    return state.units === "m" ? (n === 1 ? "METER" : "METERS") : (n === 1 ? "FOOT" : "FEET");
}

export const DEFAULT_PLOT_TYPE = "temperature";

// Hill heights on topographic maps, in contour lines (multiples of the contour interval)
export const HILL_MAX_LINES = 40;
export const HILL_DEFAULT_LINES = 5;

// Largest "round" step (1, 2, 5, 10, 25, 50, 100, ...) that is at most `target` (and at least 1)
export function niceStep(target) {
    const steps = [1, 2, 5, 10, 25, 50, 100, 250, 500, 1000];
    let best = 1;
    for (const s of steps) if (s <= target) best = s;
    return best;
}

// Look up a plot type by id, falling back to the default for missing or unknown ids
// (e.g. saved maps from before plot types existed, which are all temperature maps).
export function getPlotType(id) {
    return Object.hasOwn(PLOT_TYPES, id) ? PLOT_TYPES[id] : PLOT_TYPES[DEFAULT_PLOT_TYPE];
}
