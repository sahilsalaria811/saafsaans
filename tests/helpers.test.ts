import { describe, expect, it } from "vitest";
import { placePhrase } from "@/components/Assistant";
import { describeHour, forecastSummary, nextHour } from "@/components/forecast/ForecastChart";
import { trendTicks } from "@/components/hero/TrendLine";
import { airView } from "@/components/hooks/useAirReport";
import { DEFAULT_PLACE, readPreferences } from "@/components/hooks/usePreferences";
import { countOf, doseRatio, effectTags, pledgeLabel, pledgeSummary, resultLead } from "@/components/impact/impactText";
import { nextStep, previewRows, windowStart } from "@/components/plan/schedule";
import { estimateAction } from "@/components/plan/TodayEstimate";
import { primaryLabel } from "@/components/wizard/WizardParts";
import type { AirReport } from "@/lib/air";
import { categoryFor, type ForecastHour } from "@/lib/aqi";
import { DEFAULT_PROFILE, type SwapEffect } from "@/lib/impact";
import type { RoutineItem } from "@/lib/plan";

const hours: ForecastHour[] = Array.from({ length: 24 }, (_, i) => {
  const aqi = [300, 200, 110, 160][i % 4];
  return { time: `t${i}`, hour: (18 + i) % 24, aqi, level: categoryFor(aqi).level, pm2_5: aqi / 2 };
});
const air: AirReport = {
  source: "Open-Meteo (CAMS)",
  observedAt: "2026-11-29T18:00",
  timezone: "Asia/Kolkata",
  pollutants: { pm2_5: 150 },
  aqi: 300,
  category: categoryFor(300),
  dominant: "pm2_5",
  forecast: hours,
  bestWindow: { start: "t2", startHour: 20, endHour: 22, aqi: 110 },
  worstWindow: { start: "t0", startHour: 18, endHour: 20, aqi: 300 },
  wind: null,
  weather: null,
};
const step = (time: string): RoutineItem => ({ time, activity: "a", why: "w", impact: "i" });

describe("impact lab wording", () => {
  it("counts with the right plural", () => {
    expect(countOf(1, "change")).toBe("1 change");
    expect(countOf(3, "change")).toBe("3 changes");
  });

  it("tags each saving, or names the street-level benefit when there is no number", () => {
    const swap = (doseCutPct: number, co2SavedKg: number) => ({ doseCutPct, co2SavedKg }) as SwapEffect;
    expect(effectTags(swap(12, 0))).toEqual(["12% less PM2.5"]);
    expect(effectTags(swap(12, 1.5))).toEqual(["12% less PM2.5", "1.5 kg less CO₂ a day"]);
    expect(effectTags(swap(0, 0))).toEqual(["Cleaner air for the street"]);
  });

  it("leads with the ceiling until something is ticked", () => {
    expect(resultLead(0, 5)).toBe("Make all 5 changes and you could breathe in");
    expect(resultLead(2, 5)).toBe("With 2 changes, you breathe in");
  });

  it("keeps the after-bar visible and bounded", () => {
    expect(doseRatio(500, 1000)).toBe(0.5);
    expect(doseRatio(1, 1000)).toBe(0.02);
    expect(doseRatio(2000, 1000)).toBe(1);
    expect(doseRatio(10, 0)).toBe(1);
  });

  it("labels the pledge button for each state", () => {
    expect(pledgeLabel({ pledged: true, picked: 3 })).toBe("Pledged, thank you");
    expect(pledgeLabel({ pledged: false, picked: 0 })).toBe("Tick a change to pledge");
    expect(pledgeLabel({ pledged: false, picked: 1 })).toBe("Pledge 1 change");
  });

  it("summarises the city's pledges and the season's CO₂", () => {
    expect(pledgeSummary(null, "Pune", 0)).toBe("Be the first household in Pune to pledge.");
    expect(pledgeSummary({ city: "Pune", households: 1, swaps: {} }, "Pune", 0)).toBe("1 household in Pune pledged so far.");
    expect(pledgeSummary({ city: "Pune", households: 4, swaps: {} }, "Pune", 12)).toBe(
      "4 households in Pune pledged so far. Your changes keep 12 kg of CO₂ out of the air this smog season.",
    );
  });
});

describe("plan schedule", () => {
  const routine = ["7 am", "2 pm", "6 pm", "Bedtime"].map(step);

  it("finds the next step at the place's local hour", () => {
    expect(nextStep(routine, 6)).toEqual({ next: 0, dayOver: false });
    expect(nextStep(routine, 15)).toEqual({ next: 2, dayOver: false });
    expect(nextStep(routine, null)).toEqual({ next: 0, dayOver: false });
  });

  it("calls the first step tomorrow's once every timed step has passed", () => {
    expect(nextStep(routine, 21)).toEqual({ next: 0, dayOver: true });
    expect(nextStep(["On waking", "Commute"].map(step), 21)).toEqual({ next: 0, dayOver: false });
  });

  it("shows a window of steps around the next one", () => {
    expect(windowStart(0, 7, 4)).toBe(0);
    expect(windowStart(3, 7, 4)).toBe(2);
    expect(windowStart(6, 7, 4)).toBe(3);
    expect(windowStart(1, 3, 4)).toBe(0);
  });

  it("orders the preview by time and tailors it to the household", () => {
    const rows = previewRows(air.bestWindow, air.worstWindow, DEFAULT_PROFILE);
    expect(rows.map((r) => r.kind)).toEqual(["worst", "best", "night"]);
    const withKids = previewRows(air.bestWindow, null, { ...DEFAULT_PROFILE, household: ["children"], purifier: true });
    expect(withKids[0].title).toBe("Outdoor play and the walk home");
    expect(withKids.at(-1)?.title).toBe("Purifier on in the bedroom");
    expect(previewRows(null, null, DEFAULT_PROFILE).map((r) => r.kind)).toEqual(["night"]);
  });
});

describe("button labels", () => {
  it("names the wizard's primary action", () => {
    expect(primaryLabel({ last: false, busy: false, hasPlan: false })).toBe("Next");
    expect(primaryLabel({ last: true, busy: true, hasPlan: false })).toBe("Writing your plan");
    expect(primaryLabel({ last: true, busy: false, hasPlan: true })).toBe("Rebuild my plan");
    expect(primaryLabel({ last: true, busy: false, hasPlan: false })).toBe("Build my plan");
  });

  it("names the estimate card's action", () => {
    expect(estimateAction({ busy: true, hasPlan: true })).toBe("Writing your plan");
    expect(estimateAction({ busy: false, hasPlan: true })).toBe("View my plan");
    expect(estimateAction({ busy: false, hasPlan: false })).toBe("Build my plan");
  });
});

describe("forecast chart helpers", () => {
  it("moves the slider with arrow keys, Home and End, and ignores other keys", () => {
    expect(nextHour("ArrowRight", 3, 23)).toBe(4);
    expect(nextHour("ArrowRight", 23, 23)).toBe(23);
    expect(nextHour("ArrowLeft", 0, 23)).toBe(0);
    expect(nextHour("Home", 9, 23)).toBe(0);
    expect(nextHour("End", 9, 23)).toBe(23);
    expect(nextHour("a", 9, 23)).toBeUndefined();
  });

  it("describes the whole day and each hour for screen readers", () => {
    expect(forecastSummary(air)).toBe(
      "AQI over the next 24 hours, from 110 to 300. Cleanest window 8 pm to 10 pm at AQI 110. Most polluted 6 pm to 8 pm at AQI 300.",
    );
    expect(describeHour(hours, 0)).toBe("Now, AQI 300, Poor, PM2.5 150 micrograms per cubic metre");
    expect(describeHour(hours, 2)).toMatch(/^8 pm, AQI 110, Moderate/);
  });

  it("labels the hero line with Now and six-hourly ticks away from the edges", () => {
    const ticks = trendTicks(hours);
    expect(ticks[0]).toEqual({ i: 0, label: "Now" });
    expect(ticks.slice(1).every(({ i }) => hours[i].hour % 6 === 0 && i >= 3 && i <= 21)).toBe(true);
  });
});

describe("page state helpers", () => {
  it("flattens a reading for the sections, with empty values while loading", () => {
    expect(airView(null)).toEqual({ pm25: null, forecast: [], best: null, worst: null, nowHour: null, bestLabel: "not available" });
    const view = airView(air);
    expect(view.pm25).toBe(150);
    expect(view.nowHour).toBe(18);
    expect(view.bestLabel).toBe("8 pm to 10 pm");
    expect(airView({ ...air, pollutants: {} }).pm25).toBe(0);
  });

  it("restores only well-formed saved preferences", () => {
    const saved = JSON.stringify({ place: { name: "Pune", lat: 18.5, lon: 73.8 }, profile: { household: ["children"] }, language: "hi" });
    const prefs = readPreferences(saved);
    expect(prefs.place?.name).toBe("Pune");
    expect(prefs.profile?.household).toEqual(["children"]);
    expect(prefs.language).toBe("hi");
    expect(readPreferences(JSON.stringify({ place: { name: "X", lat: "north" }, language: "xx" }))).toEqual({
      place: null,
      profile: null,
      language: null,
    });
    expect(readPreferences("{not json")).toEqual({ place: null, profile: null, language: null });
    expect(readPreferences(null)).toEqual({ place: null, profile: null, language: null });
    expect(DEFAULT_PLACE.name).toBe("New Delhi");
  });

  it("phrases the place naturally", () => {
    expect(placePhrase("Pune")).toBe("in Pune");
    expect(placePhrase("Your location")).toBe("where you are");
  });
});
