// annotations.js
// Small on-map orientation aids, toggled independently:
//  - an x/y axis indicator (lower-left) showing which way is "positive x" / "positive y"
//  - a compass rose (lower-right) showing which way is N/S/E/W on the underlying map
//  - a legend (bottom center): scale bar and/or a note such as the contour interval

import { estimateTextWidth } from "./labelLayout.js";
import { scaleBarTicks } from "./scaleBar.js";

export function renderAnnotations(gAnnotations, frame, opts) {
    const { showAxes = false, showCompass = false, bwMode = false, color = null, legend = null } = opts;
    // Light on the dark US map by default; plot types on pale paper pass a dark color
    const stroke = color || (bwMode ? "#000" : "#e6e9ef");

    renderAxes(gAnnotations, frame, showAxes, stroke);
    renderCompass(gAnnotations, frame, showCompass, stroke);
    renderLegend(gAnnotations, frame, legend, stroke);
}

// Where the on-map graphics sit, as boxes for the label layout to keep contour
// labels off them. Uses the same geometry as the drawing code.
export function annotationFootprints(frame, opts) {
    const { showAxes = false, showCompass = false, legend = null } = opts;
    const boxes = [];
    if (showAxes) {
        const { originX, originY, len } = axesGeometry(frame);
        boxes.push({ x0: originX - 12, y0: originY - len - 24, x1: originX + len + 22, y1: originY + 10 });
    }
    if (showCompass) {
        const { cx, cy, labelR } = compassGeometry(frame);
        const ext = labelR + 10;
        boxes.push({ x0: cx - ext, y0: cy - ext, x1: cx + ext, y1: cy + ext });
    }
    const lg = legendGeometry(frame, legend);
    if (lg) boxes.push(lg.box);
    return boxes;
}

// ---- Legend: scale bar and/or a note (e.g. "CONTOUR INTERVAL 20 FEET") at bottom center ----

const NOTE_FONT = 11;
const TICK_FONT = 10;
const BAR_HEIGHT = 6;

// Layout, from the bottom up: note, then the scale bar's unit name, the bar, and its numbers
function legendGeometry(frame, legend) {
    if (!legend || (!legend.note && !legend.scaleBar)) return null;
    const cx = frame.x + frame.width / 2;
    const bottom = frame.y + frame.height;
    const noteY = bottom - 14; // text baseline
    const g = { cx, noteY };
    let top = noteY - NOTE_FONT;
    let width = legend.note ? estimateTextWidth(legend.note, NOTE_FONT) + legend.note.length : 0;
    if (legend.scaleBar) {
        g.unitY = legend.note ? noteY - 17 : noteY;
        g.barBottom = g.unitY - NOTE_FONT - 3;
        g.barTop = g.barBottom - BAR_HEIGHT;
        g.tickY = g.barTop - 4;
        top = g.tickY - TICK_FONT;
        width = Math.max(width, legend.scaleBar.bar.totalPx + 30);
    }
    const pad = 6;
    g.box = { x0: cx - width / 2 - pad, y0: top - pad, x1: cx + width / 2 + pad, y1: bottom - 3 };
    return g;
}

function renderLegend(gAnnotations, frame, legend, color) {
    gAnnotations.select("g.map-legend").remove();
    const lg = legendGeometry(frame, legend);
    if (!lg) return;
    const g = gAnnotations.append("g").attr("class", "map-legend");
    const paper = legend.paper || "#fff";

    // Light backing box so the legend stays readable over contour lines
    g.append("rect")
        .attr("x", lg.box.x0).attr("y", lg.box.y0)
        .attr("width", lg.box.x1 - lg.box.x0).attr("height", lg.box.y1 - lg.box.y0)
        .attr("rx", 3)
        .attr("fill", paper).attr("fill-opacity", 0.85);

    const text = (x, y, size, str, weight = 600) => g.append("text")
        .attr("x", x).attr("y", y)
        .attr("text-anchor", "middle")
        .attr("font-size", size).attr("font-weight", weight)
        .attr("fill", color)
        .attr("data-keep-fill", "true")
        .text(str);

    if (legend.scaleBar) {
        const { bar, unitName } = legend.scaleBar;
        const x0 = lg.cx - bar.totalPx / 2;
        // Alternating filled / open segments, like a printed map scale
        for (let i = 0; i < bar.segments; i++) {
            g.append("rect")
                .attr("x", x0 + i * bar.segmentPx).attr("y", lg.barTop)
                .attr("width", bar.segmentPx).attr("height", BAR_HEIGHT)
                .attr("fill", i % 2 === 0 ? color : paper)
                .attr("stroke", color).attr("stroke-width", 0.8);
        }
        scaleBarTicks(bar).forEach((v, i) => text(x0 + i * bar.segmentPx, lg.tickY, TICK_FONT, String(v), 500));
        text(lg.cx, lg.unitY, NOTE_FONT, unitName).attr("letter-spacing", 1);
    }
    if (legend.note) text(lg.cx, lg.noteY, NOTE_FONT, legend.note).attr("class", "map-note").attr("letter-spacing", 1);
}

function axesGeometry(frame) {
    const pad = 34;
    const len = 46;
    return { len, originX: frame.x + pad + 14, originY: frame.y + frame.height - pad - 14 };
}

function compassGeometry(frame) {
    const pad = 34;
    const r = 26;
    return { r, labelR: r + 13, cx: frame.x + frame.width - pad - r - 14, cy: frame.y + frame.height - pad - r - 14 };
}

function renderAxes(gAnnotations, frame, show, stroke) {
    let g = gAnnotations.select("g.axis-indicator");
    if (!show) { g.remove(); return; }
    if (g.empty()) g = gAnnotations.append("g").attr("class", "axis-indicator");
    g.selectAll("*").remove();

    const { len, originX, originY } = axesGeometry(frame);

    drawArrow(g, originX, originY, originX + len, originY, stroke); // +x, rightward
    drawArrow(g, originX, originY, originX, originY - len, stroke); // +y, upward
    g.append("circle").attr("cx", originX).attr("cy", originY).attr("r", 2.5).attr("fill", stroke);

    g.append("text")
        .attr("x", originX + len + 10).attr("y", originY + 4)
        .attr("fill", stroke).attr("font-size", 14).attr("font-weight", 700)
        .text("x");
    g.append("text")
        .attr("x", originX).attr("y", originY - len - 10)
        .attr("text-anchor", "middle")
        .attr("fill", stroke).attr("font-size", 14).attr("font-weight", 700)
        .text("y");
}

function renderCompass(gAnnotations, frame, show, stroke) {
    let g = gAnnotations.select("g.compass-rose");
    if (!show) { g.remove(); return; }
    if (g.empty()) g = gAnnotations.append("g").attr("class", "compass-rose");
    g.selectAll("*").remove();

    const { r, labelR, cx, cy } = compassGeometry(frame);

    drawArrow(g, cx, cy, cx, cy - r, stroke); // N gets the pointer
    [[cx, cy + r], [cx + r, cy], [cx - r, cy]].forEach(([x2, y2]) => { // S, E, W are plain ticks
        g.append("line").attr("x1", cx).attr("y1", cy).attr("x2", x2).attr("y2", y2)
            .attr("stroke", stroke).attr("stroke-width", 1.5);
    });

    [["N", 0, -1, 15, 800], ["S", 0, 1, 12, 600], ["E", 1, 0, 12, 600], ["W", -1, 0, 12, 600]]
        .forEach(([label, dx, dy, fontSize, weight]) => {
            g.append("text")
                .attr("x", cx + dx * labelR).attr("y", cy + dy * labelR + 4)
                .attr("text-anchor", "middle")
                .attr("font-size", fontSize).attr("font-weight", weight)
                .attr("fill", stroke)
                .text(label);
        });
}

function drawArrow(g, x1, y1, x2, y2, color) {
    g.append("line").attr("x1", x1).attr("y1", y1).attr("x2", x2).attr("y2", y2)
        .attr("stroke", color).attr("stroke-width", 1.8);
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const headLen = 8;
    const a1 = angle + Math.PI * 0.82;
    const a2 = angle - Math.PI * 0.82;
    const p1x = x2 + headLen * Math.cos(a1), p1y = y2 + headLen * Math.sin(a1);
    const p2x = x2 + headLen * Math.cos(a2), p2y = y2 + headLen * Math.sin(a2);
    g.append("path")
        .attr("d", `M${x2},${y2} L${p1x},${p1y} L${p2x},${p2y} Z`)
        .attr("fill", color);
}
