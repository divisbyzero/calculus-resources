// plotTypes.js
// Each plot type describes *what* the app contours and how that differs from
// other types: which basemap to draw, how the starting surface is built before
// any points are added, the defaults for a newly added point, and file names.
// Temperature (the original isotherm map) is the only type so far; more types
// (e.g. topographic) are added here.

export const PLOT_TYPES = {
    temperature: {
        id: "temperature",
        // Draw the contiguous-US map underneath (and allow adding cities)
        basemap: "us",
        // Starting surface: north-south gradient from tmin plus random noise
        baseFieldParams: state => ({ beta: state.beta, noiseAmp: state.noise, seed: state.noiseSeed, tmin: state.tmin }),
        // Settings for a newly added point of extreme temperature (and fallbacks when
        // loading a saved map); these match the popover sliders' initial values in index.html
        defaultInfluencer: { amp: 10, sigx: 50, sigy: 50, theta: 0 },
        // File names for exports and saved maps
        exportBaseName: "us-isotherms",
        settingsFileName: "isotherm-settings.json",
    },
};

export const DEFAULT_PLOT_TYPE = "temperature";

// Look up a plot type by id, falling back to the default for missing or unknown ids
// (e.g. saved maps from before plot types existed, which are all temperature maps).
export function getPlotType(id) {
    return Object.hasOwn(PLOT_TYPES, id) ? PLOT_TYPES[id] : PLOT_TYPES[DEFAULT_PLOT_TYPE];
}
