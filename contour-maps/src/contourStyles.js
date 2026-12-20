// contourStyles.js
// How each plot type's contours look: which levels are drawn, band colors, line
// strokes, and which lines carry number labels. renderContours() reads one of
// these; the temperature style reproduces the original isotherm look exactly.

import * as d3 from "d3";

// Contour levels: every multiple of `step` from just below the minimum to just above the maximum
function levelsEvery(step, kmin, kmax) {
    return d3.range(Math.floor(kmin / step) * step, Math.ceil(kmax / step) * step + 0.5, step);
}

export const TEMPERATURE_CONTOUR_STYLE = {
    thresholds: levelsEvery,
    // Light rainbow bands under the isotherms
    bandColor: (kmin, kmax) => d3.scaleSequential().domain([kmin, kmax]).interpolator(d3.interpolateTurbo),
    bandOpacity: 0.22,
    line: {
        className: null, // no extra classes beyond "iso"
        stroke: () => "#000",
        width: (d, bwMode) => (bwMode ? 2.5 : 1.1),
        opacity: (d, bwMode) => (bwMode ? 1 : 0.9),
    },
    label: {
        isLabeled: () => true, // every isotherm gets numbers
        fontSize: 18,
        fill: bwMode => (bwMode ? "#000" : "#e6e9ef"),
        stroke: bwMode => (bwMode ? "#fff" : "#0b0d11"),
        strokeWidth: bwMode => (bwMode ? 2 : 3),
        keepFillOnExport: false, // SVG export turns label text plain black
    },
};

// ---- Topographic maps ----

// Above this many contour levels the map becomes an unreadable (and slow) smear,
// e.g. a 1 ft interval over thousands of feet of relief; then only index contours are drawn.
export const MAX_CONTOUR_LEVELS = 400;

// Index contours are every `indexEvery`-th level (e.g. every 5th line: 0, 100, 200 ft at a 20 ft interval).
export function isIndexLevel(t, interval, indexEvery) {
    return indexEvery > 0 && Math.round(t / interval) % indexEvery === 0;
}

export const TOPO_COLORS = {
    // Classic: brown contours on pale paper, like a printed USGS quadrangle
    classic: { paper: "#f7f2e4", minor: "#b98457", index: "#7b4a22", label: "#7b4a22", halo: "#f7f2e4" },
    // Green: brown contours on green paper, like the woodland tint of a USGS quadrangle
    green: { paper: "#d4e6a8", minor: "#a26a3a", index: "#6b3f1a", label: "#6b3f1a", halo: "#d4e6a8" },
    // Elevation tint: green lowlands through tan and brown to pale summits
    tint: { paper: "#f7f2e4", minor: "#6f4e2e", index: "#4a2f17", label: "#3d2613", halo: "#f6f2e7" },
};
// Water: light blue fill; contours below the water level and the shoreline in blues
export const WATER_COLORS = { fill: "#bcdcee", minor: "#6b9cc4", index: "#2f6a98", label: "#2f6a98", shore: "#2f6a98", river: "#3a78ad" };
// Water shaded by depth (instead of underwater contours): the plain water color in the
// shallows, deepening to this blue at the deepest point
const WATER_SHADE_RAMP = d3.interpolateRgb(WATER_COLORS.fill, "#3f77a8");
const TINT_RAMP = d3.interpolateRgbBasis(["#9dc68a", "#c8dc9c", "#ebe3a9", "#e2c591", "#c89f6f", "#a97f58", "#eee8df"]);

// lakes (optional): { levelAt, shoreField, count } from computeLakes / lakeShoreField
export function topographicContourStyle({ interval, indexEvery, colorStyle, showWater = false, waterLevel = 0, showUnderwater = true }, { lakes = null } = {}) {
    const colors = TOPO_COLORS[colorStyle] || TOPO_COLORS.classic;
    const isIndex = d => isIndexLevel(d.t, interval, indexEvery);
    const level = showWater && Number.isFinite(+waterLevel) ? +waterLevel : null;
    // Contours below the water level are drawn in blue (dashed in black and white);
    // their labels still give the elevation
    const under = d => !!d.underwater || (level !== null && d.t < level);
    return {
        thresholds: (step, kmin, kmax) => {
            const levels = (kmax - kmin) / step;
            return levels > MAX_CONTOUR_LEVELS && indexEvery > 0
                ? levelsEvery(step * indexEvery, kmin, kmax)
                : levelsEvery(step, kmin, kmax);
        },
        // With water, the tint starts at the shoreline: land runs green -> brown above it
        bandColor: (kmin, kmax) => {
            const lo = level !== null ? Math.max(kmin, Math.min(level, kmax)) : kmin;
            return t => TINT_RAMP(kmax > lo ? Math.max(0, (t - lo) / (kmax - lo)) : 0);
        },
        bandOpacity: 1,
        strictLayering: true, // opaque tint bands: keep them ordered and under the lines
        levelOffset: step => step * 1e-3, // trace levels a hair below nominal (see renderContours)
        omitBorderStrokes: true, // don't stroke contour pieces that just run along the map edge
        line: {
            className: d => (isIndex(d) ? "index" : "minor"),
            stroke: (d, bwMode) => (bwMode ? "#000"
                : under(d) ? (isIndex(d) ? WATER_COLORS.index : WATER_COLORS.minor)
                    : isIndex(d) ? colors.index : colors.minor),
            dash: (d, bwMode) => (bwMode && under(d) ? "3 2" : null),
            width: (d, bwMode) => (isIndex(d) ? (bwMode ? 1.5 : 1.4) : (bwMode ? 0.5 : 0.7)),
            opacity: () => 1,
        },
        label: {
            isLabeled: isIndex, // only index contours carry elevation numbers
            // Labels on the same contour level stay at least this far apart (px)
            minSameLevelSpacing: labelSpacing => labelSpacing * 0.3,
            fontSize: 12,
            fill: (bwMode, d) => (bwMode ? "#000" : d && under(d) ? WATER_COLORS.label : colors.label),
            stroke: (bwMode, d) => (bwMode ? "#fff" : d && under(d) ? WATER_COLORS.fill : colors.halo),
            strokeWidth: () => 3,
            keepFillOnExport: true,
        },
        water: level === null ? null : {
            level,
            fill: bwMode => (bwMode ? null : WATER_COLORS.fill), // no fill when printing in black and white
            shore: bwMode => (bwMode ? "#000" : WATER_COLORS.shore),
            shoreWidth: 1.4,
            lakes, // lake surfaces, filled and outlined like the main water
            // Without underwater contours, the water (main water and lakes) is shaded by depth instead
            hideUnderwater: !showUnderwater, // leave out contours below the water surface
            shade: showUnderwater ? null : { step: interval, color: (t, deepest) => WATER_SHADE_RAMP(deepest > 0 ? t / deepest : 0) },
        },
    };
}

export function topographicPaperColor({ colorStyle, bwMode }) {
    return bwMode ? "#fff" : (TOPO_COLORS[colorStyle] || TOPO_COLORS.classic).paper;
}

// ---- Depth maps (lakes and coasts) ----

// Water gets darker with depth; land is a plain sandy fill (light gray in black and white)
export const DEPTH_COLORS = {
    paper: "#f8f6ef",
    shallow: "#dcf0f8", // water between the shore and the first contour
    deep: "#5f95c4", // the deepest band (kept light enough for labels to read on it)
    minor: "#3b6e98", index: "#1c466e", label: "#1c466e", halo: "#e8f4fa",
    shore: "#1c466e", land: "#efe6cf", landBW: "#e4e4e4",
};
const DEPTH_RAMP = d3.interpolateRgb(DEPTH_COLORS.shallow, DEPTH_COLORS.deep);

// Contours of depth (the values are depths: positive in the water, negative on land,
// where minus the value is the height above the water).
// Water: depth contours every interval, shaded darker with depth; depth 0, the shoreline,
// is drawn as its own heavier line. Land (landStyle): "lines" draws height contours in
// brown on plain land; "shaded" tints the land by height (green lowlands to brown hills),
// with no lines. Only the darker index contours (every indexEvery-th) carry numbers,
// which are depths in the water and heights on land.
export function depthContourStyle({ interval, indexEvery, landStyle = "lines" }) {
    const isIndex = d => isIndexLevel(d.t, interval, indexEvery);
    const landLines = landStyle !== "shaded";
    const onLand = d => d.t < 0;
    return {
        thresholds: (step, kmin, kmax) => {
            const levels = (kmax - Math.min(0, kmin)) / step;
            const s = levels > MAX_CONTOUR_LEVELS && indexEvery > 0 ? step * indexEvery : step;
            return levelsEvery(s, Math.min(0, kmin), Math.max(s, kmax));
        },
        // Each band covers its level and up (deeper); stacked from the highest land down
        // to the deepest water, each band shows the land or water just below its level
        bandColor: (kmin, kmax) => t => (t < 0
            ? TINT_RAMP(kmin < 0 ? Math.min(1, -t / -kmin) : 0)
            : DEPTH_RAMP(kmax > 0 ? Math.min(1, t / kmax) : 0)),
        // With height contours, the land is a plain fill: its bands aren't needed
        bandFilter: d => !(landLines && d.t < 0),
        bandOpacity: 1,
        strictLayering: true,
        levelOffset: step => step * 1e-3,
        omitBorderStrokes: true,
        line: {
            // Depth 0 is the shoreline (drawn separately); land contours only with "lines"
            skip: d => d.t === 0 || (onLand(d) && !landLines),
            className: d => (isIndex(d) ? "index" : "minor"),
            stroke: (d, bwMode) => (bwMode ? "#000"
                : onLand(d) ? (isIndex(d) ? TOPO_COLORS.classic.index : TOPO_COLORS.classic.minor)
                    : isIndex(d) ? DEPTH_COLORS.index : DEPTH_COLORS.minor),
            width: (d, bwMode) => (isIndex(d) ? (bwMode ? 1.5 : 1.4) : (bwMode ? 0.5 : 0.7)),
            opacity: () => 1,
        },
        label: {
            isLabeled: d => isIndex(d) && d.t !== 0 && (!onLand(d) || landLines),
            text: t => `${Math.abs(t)}`, // depths in the water, heights on land
            minSameLevelSpacing: labelSpacing => labelSpacing * 0.3,
            fontSize: 12,
            fill: (bwMode, d) => (bwMode ? "#000" : d && onLand(d) ? TOPO_COLORS.classic.label : DEPTH_COLORS.label),
            stroke: (bwMode, d) => (bwMode ? "#fff" : d && onLand(d) ? DEPTH_COLORS.land : DEPTH_COLORS.halo),
            strokeWidth: () => 3,
            keepFillOnExport: true,
        },
        // The "water" machinery fills everything at or below a level and outlines it. Here
        // that level is depth 0, so it draws the shoreline, and fills the land when the land
        // isn't shaded (always in black and white, where nothing is shaded)
        water: {
            level: 0,
            fill: bwMode => (bwMode ? DEPTH_COLORS.landBW : landLines ? DEPTH_COLORS.land : null),
            shore: bwMode => (bwMode ? "#000" : DEPTH_COLORS.shore),
            shoreWidth: 1.6,
            lakes: null,
            hideUnderwater: false,
        },
    };
}

// The paper: hidden under the land and water fills, it shows as the background of the
// scale bar box and the deepest-spot markers, which sit on land or water alike
export function depthPaperColor({ bwMode }) {
    return bwMode ? "#fff" : DEPTH_COLORS.paper;
}
