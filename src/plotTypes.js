// plotTypes.js
// Each plot type describes *what* the app contours and how that differs from
// other types: which basemap to draw, how the starting surface is built before
// any points are added, how the contours look, the defaults for a newly added
// point, wording shown in the UI, and file names.

import { computeBaseField, computeTerrainField } from "./field.js";
import { TEMPERATURE_CONTOUR_STYLE, topographicContourStyle, topographicPaperColor } from "./contourStyles.js";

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
        ampSlider: { min: -30, max: 30, step: 1 },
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
            base: state.elevBase, riseNS: state.riseNS, riseEW: state.riseEW, noiseAmp: state.roughness, seed: state.noiseSeed
        }),
        contourStep: state => state.interval,
        contourStyle: state => topographicContourStyle(state),
        showBands: state => state.colorStyle === "tint" && !state.bwMode,
        paperColor: state => topographicPaperColor(state),
        annotationColor: state => (state.bwMode ? "#000" : "#4a3020"),
        // Keep contour labels from landing on the axes, compass, and legend
        reserveAnnotationSpace: true,
        // A new hill: 300 units tall, the same footprint as a temperature point
        defaultInfluencer: { amp: 300, sigx: 50, sigy: 50, theta: 0 },
        ampSlider: { min: -3000, max: 3000, step: 10 },
        text: {
            mapHint: "Click anywhere on the map to add a hill. Give it a negative height to make a depression.",
            popoverTitle: "Hill or Depression",
            ampLabel: "Height",
            labelSpacing: "Contour label spacing",
        },
        savedParams: ["elevBase", "riseNS", "riseEW", "roughness", "noiseSeed", "interval", "indexEvery", "units",
            "colorStyle", "showIntervalNote", "mapWidth", "mapWidthUnit", "showScaleBar",
            "labelSpacing", "bwMode", "showAxes", "showCompass"],
        exportBaseName: "topographic-map",
        settingsFileName: "topographic-map-settings.json",
    },
};

export const DEFAULT_PLOT_TYPE = "temperature";

// Look up a plot type by id, falling back to the default for missing or unknown ids
// (e.g. saved maps from before plot types existed, which are all temperature maps).
export function getPlotType(id) {
    return Object.hasOwn(PLOT_TYPES, id) ? PLOT_TYPES[id] : PLOT_TYPES[DEFAULT_PLOT_TYPE];
}
