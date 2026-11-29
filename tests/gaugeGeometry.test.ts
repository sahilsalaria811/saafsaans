import { describe, expect, it } from "vitest";
import { angleFor, arcPath, bandArcs, polar } from "@/components/gaugeGeometry";

describe("AQI gauge geometry", () => {
  it("maps the 0-500 scale onto a 240 degree sweep and clamps outside it", () => {
    expect(angleFor(0)).toBe(-120);
    expect(angleFor(250)).toBe(0);
    expect(angleFor(500)).toBe(120);
    expect(angleFor(-20)).toBe(-120);
    expect(angleFor(900)).toBe(120);
  });

  it("places angles clockwise from the top", () => {
    const top = polar(100, 100, 50, 0);
    expect(top.x).toBeCloseTo(100);
    expect(top.y).toBeCloseTo(50);
    const right = polar(100, 100, 50, 90);
    expect(right.x).toBeCloseTo(150);
    expect(right.y).toBeCloseTo(100);
  });

  it("uses the large-arc flag only for sweeps over 180 degrees", () => {
    expect(arcPath({ cx: 100, cy: 100, r: 50 }, -120, 120)).toContain(" 0 1 1 ");
    expect(arcPath({ cx: 100, cy: 100, r: 50 }, -120, 0)).toContain(" 0 0 1 ");
  });

  it("draws one arc per NAQI band", () => {
    const bands = bandArcs(100, 100, 60);
    expect(bands.map((b) => b.level)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(bands.every((b) => b.d.startsWith("M "))).toBe(true);
  });
});
