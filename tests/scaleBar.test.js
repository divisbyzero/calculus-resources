import { describe, it, expect } from "vitest";
import { niceScaleBar, scaleBarTicks, MATCHING_DISTANCE_UNIT } from "../src/scaleBar.js";

describe("niceScaleBar", () => {
    it("picks round segment lengths near the target size", () => {
        // 10 miles across 940 px: 94 px per mile; 200 px / 4 segments ≈ 0.53 mi -> 0.5 mi segments
        const bar = niceScaleBar(10, 940);
        expect(bar.segmentValue).toBe(0.5);
        expect(bar.totalValue).toBe(2);
        expect(bar.totalPx).toBeCloseTo(188);
        expect(bar.segmentPx * bar.segments).toBeCloseTo(bar.totalPx);
    });

    it("only uses 1, 2, or 5 times a power of ten", () => {
        for (const w of [0.3, 1, 3.7, 12, 50, 250, 1000, 5280, 40000]) {
            const { segmentValue } = niceScaleBar(w, 940);
            const mantissa = +(segmentValue / 10 ** Math.floor(Math.log10(segmentValue))).toPrecision(3);
            expect([1, 2, 5]).toContain(mantissa);
        }
    });

    it("keeps the bar a sensible length on screen", () => {
        for (const w of [0.3, 1, 3.7, 12, 50, 250, 1000, 5280, 40000]) {
            const { totalPx } = niceScaleBar(w, 940);
            expect(totalPx).toBeGreaterThan(120);
            expect(totalPx).toBeLessThan(330);
        }
    });

    it("avoids floating-point noise in the values", () => {
        const bar = niceScaleBar(1.2, 940); // small segments like 0.1
        expect(String(bar.segmentValue)).not.toMatch(/0000|9999/);
        expect(scaleBarTicks(bar).map(String).join(" ")).not.toMatch(/0000|9999/);
    });

    it("returns null for an invalid width", () => {
        expect(niceScaleBar(0, 940)).toBeNull();
        expect(niceScaleBar(-5, 940)).toBeNull();
        expect(niceScaleBar(NaN, 940)).toBeNull();
    });
});

describe("scaleBarTicks", () => {
    it("labels each segment boundary from 0", () => {
        expect(scaleBarTicks({ segmentValue: 0.5, segments: 4 })).toEqual([0, 0.5, 1, 1.5, 2]);
        expect(scaleBarTicks({ segmentValue: 0.1, segments: 4 })).toEqual([0, 0.1, 0.2, 0.3, 0.4]);
    });
});

describe("MATCHING_DISTANCE_UNIT", () => {
    it("swaps imperial and metric distance units with the elevation units", () => {
        expect(MATCHING_DISTANCE_UNIT.m.mi).toBe("km");
        expect(MATCHING_DISTANCE_UNIT.m.ft).toBe("m");
        expect(MATCHING_DISTANCE_UNIT.ft.km).toBe("mi");
        expect(MATCHING_DISTANCE_UNIT.ft.m).toBe("ft");
        expect(MATCHING_DISTANCE_UNIT.ft.mi).toBe("mi"); // already matching: unchanged
    });
});
