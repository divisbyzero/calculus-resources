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
