import { describe, expect, it } from "vitest";
import {
  categoryFor,
  compassPoint,
  computeAqi,
  findWindows,
  formatClock,
  formatHour,
  formatWindow,
  subIndex,
  type ForecastHour,
} from "@/lib/aqi";

describe("subIndex", () => {
  it("maps NAQI breakpoints exactly", () => {
    expect(subIndex("pm2_5", 0)).toBe(0);
    expect(subIndex("pm2_5", 30)).toBe(50);
    expect(subIndex("pm2_5", 60)).toBe(100);
    expect(subIndex("pm2_5", 90)).toBe(200);
    expect(subIndex("pm2_5", 120)).toBe(300);
    expect(subIndex("pm2_5", 250)).toBe(400);
    expect(subIndex("pm10", 100)).toBe(100);
    expect(subIndex("co", 2)).toBe(100);
  });

  it("interpolates inside a band and caps at 500", () => {
    expect(subIndex("pm2_5", 75)).toBe(151);
    expect(subIndex("pm2_5", 9999)).toBe(500);
  });

  it("rejects unusable values", () => {
    expect(subIndex("pm2_5", -1)).toBeNull();
    expect(subIndex("pm2_5", Number.NaN)).toBeNull();
    expect(subIndex("pm2_5", undefined)).toBeNull();
    expect(subIndex("pm2_5", "40")).toBeNull();
  });
});

describe("computeAqi", () => {
  it("takes the worst pollutant as the overall index", () => {
    const result = computeAqi({ pm2_5: 163, pm10: 80, no2: 20 });
    expect(result?.dominant).toBe("pm2_5");
    expect(result?.aqi).toBe(334);
    expect(result?.category.label).toBe("Very Poor");
  });

  it("returns null when nothing is measurable", () => {
    expect(computeAqi({})).toBeNull();
  });
});

describe("categoryFor", () => {
  it.each([
    [0, "Good"],
    [50, "Good"],
    [51, "Satisfactory"],
    [200, "Moderate"],
    [201, "Poor"],
    [400, "Very Poor"],
    [401, "Severe"],
    [900, "Severe"],
  ])("AQI %i is %s", (aqi, label) => {
    expect(categoryFor(aqi).label).toBe(label);
  });
});

describe("findWindows", () => {
  const hours = (values: number[], startHour = 4): ForecastHour[] =>
    values.map((aqi, i) => ({ time: `t${i}`, hour: (startHour + i) % 24, aqi, level: 0, pm2_5: aqi }));

  it("finds the cleanest and dirtiest two-hour windows in waking hours", () => {
    const { best, worst } = findWindows(hours([10, 300, 280, 120, 100, 260, 400, 380]));
    expect(best).toMatchObject({ startHour: 7, endHour: 9, aqi: 110 });
    expect(worst).toMatchObject({ startHour: 10, endHour: 12, aqi: 390 });
  });

  it("ignores night hours and handles empty input", () => {
    expect(findWindows(hours([5, 5, 5], 0)).best).toBeNull();
    expect(findWindows([])).toEqual({ best: null, worst: null });
  });
});

describe("formatting", () => {
  it("formats hours on a 12-hour clock", () => {
    expect(formatHour(0)).toBe("12 am");
    expect(formatHour(12)).toBe("12 pm");
    expect(formatHour(18)).toBe("6 pm");
    expect(formatHour(25)).toBe("1 am");
  });

  it("formats windows", () => {
    expect(formatWindow({ start: "t", startHour: 14, endHour: 16, aqi: 1 })).toBe("2 pm to 4 pm");
    expect(formatWindow(null)).toBe("not available");
  });
});

describe("compassPoint", () => {
  it.each([
    [0, "north"],
    [44, "north-east"],
    [90, "east"],
    [180, "south"],
    [315, "north-west"],
    [359, "north"],
    [-90, "west"],
    [720, "north"],
  ])("%i degrees is %s", (degrees, name) => {
    expect(compassPoint(degrees)).toBe(name);
  });
});

describe("formatClock", () => {
  it("shows a local timestamp in 12-hour form", () => {
    expect(formatClock("2026-11-29T22:30")).toBe("10:30 pm");
    expect(formatClock("2026-11-29T00:05")).toBe("12:05 am");
    expect(formatClock("2026-11-29T12:00")).toBe("12:00 pm");
    expect(formatClock("2026-11-29T09:45")).toBe("9:45 am");
  });
});
