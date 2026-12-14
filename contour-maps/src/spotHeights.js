// spotHeights.js
// Peak (▲) and pit (▽) markers with their elevations ("spot heights") on topographic maps.

import { boxFromCenter, estimateTextWidth } from "./labelLayout.js";

const FONT_SIZE = 11;
const MARKER = 5; // half-size of the triangle, px

// items: [{ x, y, value, kind: "peak" | "pit" }], most important first.
// Each marker reserves its spot in the shared label layout, and its height label takes
// the first free position around it (right, left, above, below) or is left off. A marker
// whose spot is already taken (e.g. under the compass or scale bar), or that would be cut
// off by the edge of `frame`, is skipped; labels must also fit inside the frame.
// Run this before contour labels are placed, so they route around the spot heights.
export function renderSpotHeights(g, items, layout, { color = "#4a3020", paper = "#fff", frame = null } = {}) {
    const inFrame = b => !frame || (b.x0 >= frame.x + 2 && b.y0 >= frame.y + 2
        && b.x1 <= frame.x + frame.width - 2 && b.y1 <= frame.y + frame.height - 2);
    const placed = [];
    for (const item of items) {
        const markerBox = boxFromCenter(item.x, item.y, MARKER * 2 + 4, MARKER * 2 + 4);
        if (!inFrame(markerBox) || layout.overlaps(markerBox)) continue;
        layout.reserve(markerBox);
        const text = String(Math.round(item.value));
        const w = estimateTextWidth(text, FONT_SIZE), h = FONT_SIZE * 1.15;
        const candidates = [
            { x: item.x + MARKER + 3, y: item.y, anchor: "start", cx: item.x + MARKER + 3 + w / 2, cy: item.y },
            { x: item.x - MARKER - 3, y: item.y, anchor: "end", cx: item.x - MARKER - 3 - w / 2, cy: item.y },
            { x: item.x, y: item.y - MARKER - 7, anchor: "middle", cx: item.x, cy: item.y - MARKER - 7 },
            { x: item.x, y: item.y + MARKER + 8, anchor: "middle", cx: item.x, cy: item.y + MARKER + 8 },
        ];
        const label = candidates.find(c => {
            const box = boxFromCenter(c.cx, c.cy, w + 2, h);
            return inFrame(box) && layout.tryPlace(box);
        }) || null;
        placed.push({ ...item, text, label });
    }

    g.selectAll("*").remove();
    placed.forEach(p => {
        const s = MARKER;
        const d = p.kind === "peak"
            ? `M${p.x},${p.y - s} L${p.x + s},${p.y + s * 0.8} L${p.x - s},${p.y + s * 0.8} Z`   // ▲
            : `M${p.x},${p.y + s} L${p.x + s},${p.y - s * 0.8} L${p.x - s},${p.y - s * 0.8} Z`;  // ▽
        g.append("path")
            .attr("class", `spot-marker ${p.kind}`)
            .attr("d", d)
            .attr("fill", p.kind === "peak" ? color : paper)
            .attr("stroke", color)
            .attr("stroke-width", 1.2)
            .attr("stroke-linejoin", "round");
        if (p.label) {
            g.append("text")
                .attr("class", "spot-height")
                .attr("x", p.label.x).attr("y", p.label.y)
                .attr("text-anchor", p.label.anchor)
                .attr("dominant-baseline", "central")
                .attr("font-size", FONT_SIZE).attr("font-weight", 600)
                .attr("fill", color)
                .attr("paint-order", "stroke").attr("stroke", paper).attr("stroke-width", 3)
                .attr("data-keep-fill", "true")
                .text(p.text);
        }
    });
    return placed;
}
