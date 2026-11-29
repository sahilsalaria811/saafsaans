import { describe, expect, it } from "vitest";
import { windMeaning } from "@/components/WindCompass";
import { STILL_AIR_KMH } from "@/lib/aqi";

describe("windMeaning", () => {
  it("explains what the wind does to smog at each strength", () => {
    expect(windMeaning(0)).toMatch(/^Still air/);
    expect(windMeaning(STILL_AIR_KMH - 0.1)).toMatch(/^Still air/);
    expect(windMeaning(STILL_AIR_KMH)).toMatch(/^Light breeze/);
    expect(windMeaning(20)).toMatch(/^Breezy/);
    expect(windMeaning(45)).toMatch(/^Strong wind/);
  });
});
