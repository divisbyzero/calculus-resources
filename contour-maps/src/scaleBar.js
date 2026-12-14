// scaleBar.js
// Picks a scale bar with round numbers for a map of a given real-world width.

export const DISTANCE_UNITS = {
    mi: { name: "MILES", one: "MILE", short: "mi" },
    km: { name: "KILOMETERS", one: "KILOMETER", short: "km" },
    ft: { name: "FEET", one: "FOOT", short: "ft" },
    m: { name: "METERS", one: "METER", short: "m" },
};

// Horizontal unit that matches an elevation unit system when feet/meters is toggled
export const MATCHING_DISTANCE_UNIT = {
    ft: { mi: "mi", km: "mi", ft: "ft", m: "ft" },
    m: { mi: "km", km: "km", ft: "m", m: "m" },
};

// Choose a bar of `segments` equal parts, each a round length (1, 2, or 5 x 10^k map
// units), whose total on-screen length is as close as possible to `targetPx`.
// mapWidth: real-world width of the map frame; framePx: its width in pixels.
export function niceScaleBar(mapWidth, framePx, { targetPx = 200, segments = 4 } = {}) {
    if (!(mapWidth > 0) || !(framePx > 0)) return null;
    const pxPerUnit = framePx / mapWidth;
    const idealSegment = targetPx / segments / pxPerUnit;
    const exp = Math.floor(Math.log10(idealSegment));
    let best = null;
    for (let e = exp - 1; e <= exp + 1; e++) {
        for (const m of [1, 2, 5]) {
            const value = m * 10 ** e;
            const px = value * segments * pxPerUnit;
            const err = Math.abs(Math.log(px / targetPx));
            if (!best || err < best.err) best = { value, err };
        }
    }
    // Round away floating-point noise like 0.30000000000000004
    const segmentValue = +best.value.toPrecision(6);
    return {
        segmentValue,
        segments,
        segmentPx: segmentValue * pxPerUnit,
        totalValue: +(segmentValue * segments).toPrecision(6),
        totalPx: segmentValue * segments * pxPerUnit,
    };
}

// Tick labels along the bar: 0, 1, 2, ... (as plain numbers, no trailing zeros)
export function scaleBarTicks(bar) {
    return Array.from({ length: bar.segments + 1 }, (_, i) => +(i * bar.segmentValue).toPrecision(6));
}
