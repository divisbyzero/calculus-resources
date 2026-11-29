import { describe, it, expect } from "vitest";
import { deg2rad, randomSeed, valueNoise2D, INFLUENCER_PARAMS } from "../src/utils.js";

describe("deg2rad", () => {
    it("converts degrees to radians", () => {
        expect(deg2rad(180)).toBeCloseTo(Math.PI);
        expect(deg2rad(-90)).toBeCloseTo(-Math.PI / 2);
        expect(deg2rad(0)).toBe(0);
    });
});

describe("randomSeed", () => {
    it("returns an integer in [0, 1e6)", () => {
        for (let i = 0; i < 100; i++) {
            const s = randomSeed();
            expect(Number.isInteger(s)).toBe(true);
            expect(s).toBeGreaterThanOrEqual(0);
            expect(s).toBeLessThan(1000000);
        }
    });
});

describe("valueNoise2D", () => {
    it("returns width*height values", () => {
        expect(valueNoise2D(40, 25, 8, 1, 7)).toHaveLength(40 * 25);
    });

    it("is deterministic for a given seed (saved maps depend on this)", () => {
        expect(valueNoise2D(40, 25, 8, 1, 123)).toEqual(valueNoise2D(40, 25, 8, 1, 123));
    });

    it("differs between seeds", () => {
        expect(valueNoise2D(40, 25, 8, 1, 1)).not.toEqual(valueNoise2D(40, 25, 8, 1, 2));
    });

    it("stays within [-amp, amp]", () => {
        const amp = 3;
        for (const v of valueNoise2D(64, 48, 10, amp, 99)) {
            expect(Math.abs(v)).toBeLessThanOrEqual(amp + 1e-6);
        }
    });
});

describe("INFLUENCER_PARAMS", () => {
    it("lists the point-of-extreme-temperature parameters", () => {
        expect(INFLUENCER_PARAMS).toEqual(["amp", "sigx", "sigy", "theta"]);
    });
});
