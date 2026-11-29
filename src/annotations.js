// annotations.js
// Small on-map orientation aids, toggled independently:
//  - an x/y axis indicator (lower-left) showing which way is "positive x" / "positive y"
//  - a compass rose (lower-right) showing which way is N/S/E/W on the underlying map

export function renderAnnotations(gAnnotations, frame, opts) {
    const { showAxes = false, showCompass = false, bwMode = false, color = null, note = null } = opts;
    // Light on the dark US map by default; plot types on pale paper pass a dark color
    const stroke = color || (bwMode ? "#000" : "#e6e9ef");

    renderAxes(gAnnotations, frame, showAxes, stroke);
    renderCompass(gAnnotations, frame, showCompass, stroke);
    renderNote(gAnnotations, frame, note, stroke);
}

// A small centered caption along the bottom edge, e.g. "CONTOUR INTERVAL 20 FEET"
function renderNote(gAnnotations, frame, note, color) {
    let t = gAnnotations.select("text.map-note");
    if (!note) { t.remove(); return; }
    if (t.empty()) t = gAnnotations.append("text").attr("class", "map-note");
    t.attr("x", frame.x + frame.width / 2)
        .attr("y", frame.y + frame.height - 14)
        .attr("text-anchor", "middle")
        .attr("font-size", 11)
        .attr("font-weight", 600)
        .attr("letter-spacing", 1)
        .attr("fill", color)
        .attr("data-keep-fill", "true")
        .text(note);
}

function renderAxes(gAnnotations, frame, show, stroke) {
    let g = gAnnotations.select("g.axis-indicator");
    if (!show) { g.remove(); return; }
    if (g.empty()) g = gAnnotations.append("g").attr("class", "axis-indicator");
    g.selectAll("*").remove();

    const pad = 34;
    const len = 46;
    const originX = frame.x + pad + 14;
    const originY = frame.y + frame.height - pad - 14;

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

    const pad = 34;
    const r = 26;
    const cx = frame.x + frame.width - pad - r - 14;
    const cy = frame.y + frame.height - pad - r - 14;

    drawArrow(g, cx, cy, cx, cy - r, stroke); // N gets the pointer
    [[cx, cy + r], [cx + r, cy], [cx - r, cy]].forEach(([x2, y2]) => { // S, E, W are plain ticks
        g.append("line").attr("x1", cx).attr("y1", cy).attr("x2", x2).attr("y2", y2)
            .attr("stroke", stroke).attr("stroke-width", 1.5);
    });

    const labelR = r + 13;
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
