import { describe, expect, it } from "vitest";
import { blowingTowards, needleMotion, scalePosition, shortPoint, strengthIndex, windMeaning } from "@/components/compass/windModel";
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

describe("strength scale", () => {
  it("names the band a speed falls in", () => {
    expect([0, STILL_AIR_KMH, 15, 30, 80].map(strengthIndex)).toEqual([0, 1, 2, 3, 3]);
  });

  it("places the marker from 0 to 100 percent and pins fast winds to the end", () => {
    expect(scalePosition(0)).toBe(0);
    expect(scalePosition(20)).toBe(50);
    expect(scalePosition(90)).toBe(100);
    expect(scalePosition(-5)).toBe(0);
  });
});

describe("direction", () => {
  it("turns where the wind comes from into where it blows to", () => {
    expect(blowingTowards(0)).toBe(180);
    expect(blowingTowards(315)).toBe(135);
    expect(blowingTowards(180)).toBe(0);
  });

  it("abbreviates compass points", () => {
    expect(shortPoint("north-east")).toBe("NE");
    expect(shortPoint("west")).toBe("W");
    expect(shortPoint("somewhere")).toBe("somewhere");
  });
});

describe("needleMotion", () => {
  it("holds still under reduced motion", () => {
    expect(needleMotion(90, 20, { reduce: true, settling: true })).toEqual({ animate: { rotate: 90 }, transition: { duration: 0 } });
  });

  it("swings past the heading and settles on it", () => {
    const { animate } = needleMotion(90, 4, { reduce: false, settling: true });
    expect(Array.isArray(animate.rotate) && animate.rotate.at(-1)).toBe(90);
    expect(Array.isArray(animate.rotate) && Math.min(...animate.rotate)).toBeLessThan(90);
  });

  it("sways more in a stronger wind, within limits", () => {
    const amplitude = (speed: number) => {
      const { rotate } = needleMotion(0, speed, { reduce: false, settling: false }).animate;
      return Array.isArray(rotate) ? Math.max(...rotate) : 0;
    };
    expect(amplitude(2)).toBe(1.5);
    expect(amplitude(12)).toBe(4);
    expect(amplitude(60)).toBe(7);
  });
});
