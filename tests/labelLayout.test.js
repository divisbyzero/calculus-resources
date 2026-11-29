import { describe, it, expect } from "vitest";
import { createLabelLayout, boxFromCenter, estimateTextWidth, rotatedLabelBox } from "../src/labelLayout.js";

describe("boxFromCenter", () => {
    it("builds an axis-aligned box around the center", () => {
        expect(boxFromCenter(10, 20, 4, 6)).toEqual({ x0: 8, y0: 17, x1: 12, y1: 23 });
    });
});

describe("rotatedLabelBox", () => {
    it("matches the unrotated box at 0 degrees", () => {
        const b = rotatedLabelBox(0, 0, 40, 10, 0);
        expect(b.x1 - b.x0).toBeCloseTo(40);
        expect(b.y1 - b.y0).toBeCloseTo(10);
    });

    it("swaps width and height at 90 degrees", () => {
        const b = rotatedLabelBox(0, 0, 40, 10, 90);
        expect(b.x1 - b.x0).toBeCloseTo(10);
        expect(b.y1 - b.y0).toBeCloseTo(40);
    });
});

describe("estimateTextWidth", () => {
    it("scales with text length and font size", () => {
        expect(estimateTextWidth("55", 18)).toBeCloseTo(2 * 18 * 0.6);
        expect(estimateTextWidth("100", 10)).toBeGreaterThan(estimateTextWidth("10", 10));
    });
});

describe("createLabelLayout", () => {
    it("places a label in free space and rejects one that overlaps it", () => {
        const layout = createLabelLayout();
        expect(layout.tryPlace(boxFromCenter(0, 0, 10, 10))).toBe(true);
        expect(layout.tryPlace(boxFromCenter(5, 5, 10, 10))).toBe(false);
        expect(layout.tryPlace(boxFromCenter(50, 50, 10, 10))).toBe(true);
    });

    it("treats boxes that only touch edges as not overlapping", () => {
        const layout = createLabelLayout();
        layout.reserve({ x0: 0, y0: 0, x1: 10, y1: 10 });
        expect(layout.overlaps({ x0: 10, y0: 0, x1: 20, y1: 10 })).toBe(false);
    });

    it("reserved boxes (e.g. city dots) block later labels", () => {
        const layout = createLabelLayout();
        layout.reserve(boxFromCenter(0, 0, 8, 8));
        expect(layout.tryPlace(boxFromCenter(2, 2, 6, 6))).toBe(false);
    });
});
