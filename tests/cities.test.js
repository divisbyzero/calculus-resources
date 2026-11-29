import { describe, it, expect } from "vitest";
import { getCityPositions } from "../src/cities.js";
import { US_CITIES } from "../src/cityData.js";

describe("getCityPositions", () => {
    it("projects only the selected cities", () => {
        const projection = ([lon, lat]) => [lon * 10, -lat * 10];
        const data = [
            { name: "A, XX", lat: 1, lon: 2 },
            { name: "B, YY", lat: 3, lon: 4 },
        ];
        expect(getCityPositions(projection, new Set(["B, YY"]), data)).toEqual([{ name: "B, YY", x: 40, y: -30 }]);
    });
});

describe("US_CITIES", () => {
    it("has unique names in 'City, ST' form", () => {
        const names = US_CITIES.map(c => c.name);
        expect(new Set(names).size).toBe(names.length);
        names.forEach(n => expect(n).toMatch(/^[^,]+, [A-Z]{2}$/));
    });

    it("only includes contiguous-US coordinates", () => {
        US_CITIES.forEach(c => {
            expect(c.lat).toBeGreaterThan(24);
            expect(c.lat).toBeLessThan(50);
            expect(c.lon).toBeGreaterThan(-125);
            expect(c.lon).toBeLessThan(-66);
        });
    });
});
