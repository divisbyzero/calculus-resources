import { describe, it, expect } from "vitest";
import { annotationFootprints } from "../src/annotations.js";
import { niceScaleBar } from "../src/scaleBar.js";

const frame = { x: 30, y: 30, width: 940, height: 610 };
const inside = b => b.x0 >= frame.x && b.x1 <= frame.x + frame.width && b.y0 >= frame.y && b.y1 <= frame.y + frame.height;
const overlap = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

describe("annotationFootprints", () => {
    it("reports nothing when no annotations are shown", () => {
        expect(annotationFootprints(frame, {})).toEqual([]);
    });

    it("reports one box per shown annotation, all inside the frame and not overlapping", () => {
        const legend = { note: "CONTOUR INTERVAL 20 FEET", scaleBar: { bar: niceScaleBar(10, frame.width), unitName: "MILES" } };
        const boxes = annotationFootprints(frame, { showAxes: true, showCompass: true, legend });
        expect(boxes).toHaveLength(3);
        boxes.forEach(b => expect(inside(b)).toBe(true));
        expect(overlap(boxes[0], boxes[1]) || overlap(boxes[0], boxes[2]) || overlap(boxes[1], boxes[2])).toBe(false);
    });

    it("makes the legend box taller when it holds both a scale bar and a note", () => {
        const bar = { bar: niceScaleBar(10, frame.width), unitName: "MILES" };
        const [noteOnly] = annotationFootprints(frame, { legend: { note: "CONTOUR INTERVAL 20 FEET" } });
        const [both] = annotationFootprints(frame, { legend: { note: "CONTOUR INTERVAL 20 FEET", scaleBar: bar } });
        expect(both.y1 - both.y0).toBeGreaterThan(noteOnly.y1 - noteOnly.y0);
        expect(both.x1 - both.x0).toBeGreaterThanOrEqual(bar.bar.totalPx);
    });
});
