import { describe, it, expect } from "vitest";
import { renderSpotHeights } from "../src/spotHeights.js";
import { createLabelLayout, boxFromCenter } from "../src/labelLayout.js";

// A tiny stand-in for a d3 selection: records appended elements and their attributes
function fakeGroup() {
    const els = [];
    const make = tag => {
        const el = { tag, attrs: {}, text: null };
        const api = { attr(k, v) { el.attrs[k] = v; return api; }, text(t) { el.text = t; return api; } };
        els.push(el);
        return api;
    };
    return { els, selectAll: () => ({ remove() { els.length = 0; } }), append: make };
}

const frame = { x: 30, y: 30, width: 940, height: 610 };

describe("renderSpotHeights", () => {
    it("draws a marker and a rounded height label for each peak and pit", () => {
        const g = fakeGroup();
        const placed = renderSpotHeights(g, [
            { x: 300, y: 300, value: 1841.6, kind: "peak" },
            { x: 600, y: 400, value: 612.2, kind: "pit" },
        ], createLabelLayout(), { frame });
        expect(placed).toHaveLength(2);
        expect(g.els.filter(e => e.tag === "path").map(e => e.attrs.class)).toEqual(["spot-marker peak", "spot-marker pit"]);
        expect(g.els.filter(e => e.tag === "text").map(e => e.text)).toEqual(["1842", "612"]);
    });

    it("skips markers that would be cut off by the frame edge or that sit under reserved space", () => {
        const layout = createLabelLayout();
        layout.reserve(boxFromCenter(500, 500, 60, 60)); // e.g. the compass
        const placed = renderSpotHeights(fakeGroup(), [
            { x: 500, y: 500, value: 1, kind: "peak" },
            { x: frame.x + 3, y: 300, value: 2, kind: "pit" },
            { x: 400, y: 200, value: 3, kind: "peak" },
        ], layout, { frame });
        expect(placed.map(p => p.value)).toEqual([3]);
    });

    it("moves a label to another side when its first spot is taken, and keeps contour labels off it", () => {
        const layout = createLabelLayout();
        layout.reserve(boxFromCenter(330, 300, 40, 16)); // something to the right of the marker
        const [p] = renderSpotHeights(fakeGroup(), [{ x: 300, y: 300, value: 1500, kind: "peak" }], layout, { frame });
        expect(p.label.anchor).not.toBe("start");
        expect(layout.overlaps(boxFromCenter(300, 300, 4, 4))).toBe(true); // marker spot is now reserved
    });
});
