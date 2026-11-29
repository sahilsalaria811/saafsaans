import { describe, expect, it } from "vitest";
import { buildBars, buildSpark, daySummary, niceMax } from "@/components/forecastGeometry";
import { categoryFor, type ForecastHour, type TimeWindow } from "@/lib/aqi";

const hours = (values: number[], startHour = 18): ForecastHour[] =>
  values.map((aqi, i) => ({ time: `t${i}`, hour: (startHour + i) % 24, aqi, level: categoryFor(aqi).level, pm2_5: aqi }));

const windowAt = (i: number, aqi: number): TimeWindow => ({ start: `t${i}`, startHour: 18 + i, endHour: 20 + i, aqi });

describe("niceMax", () => {
  it("snaps the y-axis to a NAQI band edge with headroom", () => {
    expect(niceMax(40)).toBe(100);
    expect(niceMax(95)).toBe(200);
    expect(niceMax(180)).toBe(200);
    expect(niceMax(190)).toBe(300);
    expect(niceMax(480)).toBe(500);
  });
});

describe("buildBars", () => {
  const data = hours([300, 280, 120, 90, 110, 350, 360, 200]);
  const chart = buildBars(data, { best: windowAt(2, 105), worst: windowAt(5, 355) }, { width: 800, height: 300 });

  it("draws one bar per hour inside the plot area", () => {
    expect(chart.bars).toHaveLength(data.length);
    for (const b of chart.bars) {
      expect(b.x).toBeGreaterThanOrEqual(chart.left);
      expect(b.x + b.w).toBeLessThanOrEqual(chart.right + 0.001);
      expect(b.y).toBeGreaterThanOrEqual(chart.top);
      expect(b.y + b.h).toBeCloseTo(chart.bottom);
    }
  });

  it("makes higher AQI taller and colours each bar by its band", () => {
    expect(chart.bars[6].h).toBeGreaterThan(chart.bars[3].h);
    expect(chart.bars.map((b) => b.level)).toEqual(data.map((h) => h.level));
  });

  it("marks both bars of the cleanest and most polluted windows", () => {
    expect(chart.bars.filter((b) => b.inBest).map((b) => chart.bars.indexOf(b))).toEqual([2, 3]);
    expect(chart.bars.filter((b) => b.inWorst).map((b) => chart.bars.indexOf(b))).toEqual([5, 6]);
    expect(chart.best?.x0).toBeLessThan(chart.best?.x1 ?? 0);
  });

  it("labels the first tick as now and keeps gridlines on band edges", () => {
    expect(chart.ticks[0].label).toBe("Now");
    expect(chart.gridlines.map((g) => g.value)).toEqual([100, 200, 300, 400]);
  });

  it("omits unknown windows and survives narrow widths and clean air", () => {
    const narrow = buildBars(hours([5, 8, 12]), { best: null, worst: null }, { width: 280, height: 200 });
    expect(narrow.best).toBeNull();
    expect(narrow.worst).toBeNull();
    expect(narrow.bars.every((b) => b.h >= 4 && Number.isFinite(b.x))).toBe(true);
  });
});

describe("buildSpark", () => {
  const data = hours([300, 280, 120, 90, 110, 350, 360, 200]);

  it("spans the full width and keeps every point inside the padded box", () => {
    const spark = buildSpark(data, windowAt(2, 105), { width: 120, height: 32, pad: 3 });
    expect(spark.points[0].x).toBe(0);
    expect(spark.points.at(-1)!.x).toBeCloseTo(120);
    for (const p of spark.points) {
      expect(p.y).toBeGreaterThanOrEqual(3);
      expect(p.y).toBeLessThanOrEqual(29);
    }
    expect(spark.path.startsWith("M0.0 ")).toBe(true);
  });

  it("puts the highest AQI at the top and the lowest at the bottom", () => {
    const spark = buildSpark(data, null, { width: 120, height: 32, pad: 3 });
    expect(spark.points[6].y).toBeCloseTo(3);
    expect(spark.points[3].y).toBeCloseTo(29);
  });

  it("marks the cleanest window and copes with flat or empty data", () => {
    expect(buildSpark(data, windowAt(2, 105), { width: 120, height: 32 }).best).not.toBeNull();
    expect(buildSpark(hours([80, 80, 80]), null, { width: 120, height: 32 }).points.every((p) => p.y === 16)).toBe(true);
    expect(buildSpark([], null, { width: 120, height: 32 }).path).toBe("");
  });
});

describe("daySummary", () => {
  it("names the bigger of the day's dip or peak, with its time", () => {
    expect(daySummary(387, windowAt(2, 112), windowAt(5, 400))).toBe("Easing to 112 by 8 pm");
    expect(daySummary(120, windowAt(2, 100), windowAt(5, 360))).toBe("Rising to 360 by 11 pm");
  });

  it("calls small drift steady", () => {
    expect(daySummary(200, windowAt(2, 190), windowAt(5, 212))).toBe("Steady through the day");
    expect(daySummary(80, null, null)).toBe("Steady through the day");
  });
});
