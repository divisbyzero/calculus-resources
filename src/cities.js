// cities.js
// Renders markers for selected cities using the map's real projection, so each
// dot lands in the exact spot corresponding to its true lat/lon - the same
// projection used to draw the state boundaries themselves.

import { boxFromCenter, estimateTextWidth } from "./labelLayout.js";

const LABEL_FONT_SIZE = 12;
const DOT_RADIUS = 3.5;

// The picker and exported settings use "City, ST" (needed to tell same-named
// cities in different states apart), but on the map itself only the city
// name is shown - the state abbreviation is dead weight there.
function cityOnly(name) {
    return name.split(",")[0].trim();
}

// Project the selected cities once so both the dot-reservation pass and the
// actual draw call agree on exact positions.
export function getCityPositions(projection, selectedNames, cityData) {
    return cityData
        .filter(c => selectedNames.has(c.name))
        .map(c => {
            const [x, y] = projection([c.lon, c.lat]);
            return { name: c.name, x, y };
        });
}

// Reserve each dot's footprint in the shared layout before any labels are
// placed, so isotherm numbers and city names both route around the dots.
export function reserveCityDots(layout, positions) {
    const clearance = DOT_RADIUS * 2 + 5;
    positions.forEach(p => layout.reserve(boxFromCenter(p.x, p.y, clearance, clearance)));
}

// Candidate label placements around a dot, tried in order until one doesn't
// collide with anything already reserved (other labels, other dots, isotherm
// numbers) and stays fully inside the map frame. If none fit, the city keeps
// its dot but gets no name label - better than a name running off the edge.
function candidateLabelBoxes(p, text) {
    const w = estimateTextWidth(text, LABEL_FONT_SIZE);
    const h = LABEL_FONT_SIZE * 1.2;
    const gap = 7;
    return [
        { anchor: "start", x: p.x + gap, y: p.y + 4, box: boxFromCenter(p.x + gap + w / 2, p.y, w, h) },
        { anchor: "end", x: p.x - gap, y: p.y + 4, box: boxFromCenter(p.x - gap - w / 2, p.y, w, h) },
        { anchor: "middle", x: p.x, y: p.y - gap - 4, box: boxFromCenter(p.x, p.y - gap - LABEL_FONT_SIZE / 2, w, h) },
        { anchor: "middle", x: p.x, y: p.y + gap + 12, box: boxFromCenter(p.x, p.y + gap + LABEL_FONT_SIZE / 2 + 6, w, h) },
    ];
}

function withinFrame(box, frame) {
    return box.x0 >= frame.x && box.x1 <= frame.x + frame.width &&
        box.y0 >= frame.y && box.y1 <= frame.y + frame.height;
}

export function renderCities(gCities, positions, frame, layout, opts) {
    const { showNames = false, bwMode = false } = opts;
    const labelFill = bwMode ? "#000" : "#e6e9ef";
    const labelHalo = bwMode ? "#fff" : "#0b0d11";
    const dotFill = "#fff";
    const dotStroke = bwMode ? "#000" : "#0b0d11";

    // Decide (if requested) where each label fits, skipping any that don't.
    const labelChoice = new Map();
    if (showNames) {
        positions.forEach(p => {
            for (const cand of candidateLabelBoxes(p, cityOnly(p.name))) {
                if (withinFrame(cand.box, frame) && layout.tryPlace(cand.box)) {
                    labelChoice.set(p.name, cand);
                    break;
                }
            }
        });
    }

    const sel = gCities.selectAll("g.city-marker").data(positions, d => d.name);
    const enter = sel.enter().append("g").attr("class", "city-marker");
    enter.append("circle").attr("r", DOT_RADIUS);
    enter.append("text").attr("class", "city-label");

    const merged = enter.merge(sel);
    merged.attr("transform", d => `translate(${d.x},${d.y})`);

    merged.select("circle")
        .attr("fill", dotFill)
        .attr("stroke", dotStroke)
        .attr("stroke-width", 1);

    merged.select("text.city-label")
        .attr("font-size", LABEL_FONT_SIZE)
        .attr("font-weight", 600)
        .attr("fill", labelFill)
        .attr("paint-order", "stroke")
        .attr("stroke", labelHalo)
        .attr("stroke-width", bwMode ? 2 : 2.5)
        .attr("x", d => (labelChoice.get(d.name)?.x ?? d.x) - d.x)
        .attr("y", d => (labelChoice.get(d.name)?.y ?? d.y) - d.y)
        .attr("text-anchor", d => labelChoice.get(d.name)?.anchor ?? "start")
        .text(d => (labelChoice.has(d.name) ? cityOnly(d.name) : ""));

    sel.exit().remove();
}
