import { describe, expect, it } from "vitest";
import { DEFAULT_PROFILE, MODEL, applySwaps, compare, describeEffect, estimateDay, suggestSwaps, type Profile } from "@/lib/impact";

const profile = (over: Partial<Profile> = {}): Profile => ({ ...DEFAULT_PROFILE, ...over });

describe("estimateDay", () => {
  it("adds up commute, exercise, cooking and indoor dose", () => {
    const day = estimateDay(profile(), 100);
    // commute 100*1.3*0.8*1 = 104, exercise 100*2.5*0.5 = 125, cooking 25*0.6*1.5 = 22.5, indoor 70*0.5*22.5 = 787.5
    expect(day.breakdown).toEqual({ commute: 104, exercise: 125, cooking: 23, indoor: 788 });
    expect(day.doseUg).toBe(1039);
    expect(day.co2Kg).toBe(0.72);
  });

  it("scales dose with ambient PM2.5", () => {
    const low = estimateDay(profile({ cookingFuel: "induction" }), 50);
    const high = estimateDay(profile({ cookingFuel: "induction" }), 200);
    expect(high.doseUg).toBeGreaterThan(low.doseUg * 3);
  });

  it("has no commute dose or CO2 when home", () => {
    const day = estimateDay(profile({ commuteMode: "wfh" }), 150);
    expect(day.breakdown.commute).toBe(0);
    expect(day.co2Kg).toBe(0);
  });

  it("treats bad input as zero pollution rather than throwing", () => {
    const day = estimateDay(profile(), Number.NaN);
    expect(day.breakdown.indoor).toBe(0);
    expect(day.cigarettes).toBeGreaterThanOrEqual(0);
  });

  it("expresses average exposure as cigarettes", () => {
    const day = estimateDay(
      profile({ commuteMode: "wfh", outdoorExerciseMin: 0, cookingFuel: "induction" }),
      MODEL.cigarettePm / MODEL.infiltrationOpen,
    );
    expect(day.cigarettes).toBeCloseTo(1, 0);
  });
});

describe("swaps", () => {
  it("every protective choice lowers the inhaled dose", () => {
    for (const swap of suggestSwaps(profile(), 180)) {
      expect(swap.doseCutUg, swap.id).toBeGreaterThanOrEqual(0);
    }
  });

  it("only offers relevant swaps", () => {
    const ids = suggestSwaps(profile({ commuteMode: "metro", purifier: true, cookingFuel: "induction" }), 180).map((s) => s.id);
    expect(ids).not.toContain("commute_metro");
    expect(ids).not.toContain("purifier");
    expect(ids).not.toContain("cook_induction");
    expect(ids).not.toContain("mask");
  });

  it("offers carpooling to solo drivers and LPG to solid-fuel kitchens", () => {
    const ids = suggestSwaps(profile({ commuteMode: "car", cookingFuel: "biomass" }), 180).map((s) => s.id);
    expect(ids).toContain("commute_carpool");
    expect(ids).toContain("cook_clean");
  });

  it("sorts the biggest dose cut first", () => {
    const cuts = suggestSwaps(profile(), 180).map((s) => s.doseCutPct);
    expect(cuts).toEqual([...cuts].sort((a, b) => b - a));
  });

  it("applies swaps without mutating the profile and ignores unknown ids", () => {
    const start = profile();
    const next = applySwaps(start, ["purifier", "nope"]);
    expect(next.purifier).toBe(true);
    expect(start.purifier).toBe(false);
  });

  it("compares before and after, including seasonal CO2", () => {
    const c = compare(profile({ commuteMode: "car", commuteKm: 20 }), ["commute_metro"], 150);
    expect(c.co2SavedKg).toBe(3);
    expect(c.co2SavedSeasonKg).toBe(270);
    expect(c.after.doseUg).toBeLessThan(c.before.doseUg);
    expect(compare(profile(), [], 150).doseCutPct).toBe(0);
  });
});

describe("describeEffect", () => {
  it("writes plain sentences", () => {
    expect(describeEffect({ doseCutPct: 22, co2SavedKg: 0 })).toBe("about 22% less PM2.5 inhaled per day");
    expect(describeEffect({ doseCutPct: 7, co2SavedKg: 0.4 })).toBe("about 7% less PM2.5 inhaled per day and 0.4 kg less CO₂ per day");
    expect(describeEffect({ doseCutPct: -3, co2SavedKg: -1 })).toContain("more");
    expect(describeEffect({ doseCutPct: 0, co2SavedKg: 0 })).toContain("cleaner air");
  });
});
