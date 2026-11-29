import { describe, it, expect } from "vitest";
import { polylinePointAtLength } from "../src/contours.js";

// polylinePointAtLength must match what SVG getPointAtLength() would return for
// the M/L/Z paths d3.geoPath produces, since isotherm label placement relies on it.
describe("polylinePointAtLength", () => {
    const square = polylinePointAtLength("M0,0L10,0L10,10L0,10Z"); // perimeter 40

    it("interpolates along straight segments", () => {
        expect(square(0)).toEqual({ x: 0, y: 0 });
        expect(square(5)).toEqual({ x: 5, y: 0 });
        expect(square(15)).toEqual({ x: 10, y: 5 });
        expect(square(25)).toEqual({ x: 5, y: 10 });
    });

    it("includes the closing segment from Z", () => {
        expect(square(35)).toEqual({ x: 0, y: 5 });
        expect(square(40)).toEqual({ x: 0, y: 0 });
    });

    it("clamps lengths past the end", () => {
        expect(square(1000)).toEqual({ x: 0, y: 0 });
    });

    it("does not count the jump between subpaths", () => {
        // Subpath 1: 0,0 -> 10,0 -> back (Z) = length 20. Subpath 2 starts at length 20.
        const two = polylinePointAtLength("M0,0L10,0ZM100,100L100,110Z");
        expect(two(25)).toEqual({ x: 100, y: 105 });
    });

    it("handles multiple coordinate pairs per command and exponent notation", () => {
        const p = polylinePointAtLength("M0,0 1e1,0 2e1,0");
        expect(p(15)).toEqual({ x: 15, y: 0 });
    });

    it("returns null for path syntax it does not handle, so callers fall back to the browser", () => {
        expect(polylinePointAtLength("M0,0C1,1,2,2,3,3")).toBeNull();
        expect(polylinePointAtLength("M0,0l10,0")).toBeNull();
        expect(polylinePointAtLength("")).toBeNull();
        expect(polylinePointAtLength("M0,0")).toBeNull();
    });
});
