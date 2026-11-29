import { describe, expect, it, vi } from "vitest";
import type { AirReport } from "@/lib/air";
import { categoryFor } from "@/lib/aqi";
import { answer, buildPlan } from "@/lib/assistant";
import { MODEL_CHAIN, firstAvailable, type Generate } from "@/lib/gemini";
import { humanize, sanitizePlan, type AssistantContext } from "@/lib/plan";
import { chatSystem } from "@/lib/prompts";
import { rulesPlan } from "@/lib/rulesPlan";
import { DEFAULT_PROFILE } from "@/lib/impact";

const air: AirReport = {
  source: "Open-Meteo (CAMS)",
  observedAt: "2026-11-29T18:00",
  timezone: "Asia/Kolkata",
  pollutants: { pm2_5: 163, pm10: 165 },
  aqi: 333,
  category: categoryFor(333),
  dominant: "pm2_5",
  forecast: [],
  bestWindow: { start: "t", startHour: 14, endHour: 16, aqi: 112 },
  worstWindow: { start: "t", startHour: 21, endHour: 23, aqi: 385 },
  wind: { speedKmh: 4, directionDeg: 315 },
  weather: { temperatureC: 14, humidityPct: 82 },
};
const ctx: AssistantContext = { place: { name: "New Delhi", lat: 28.6, lon: 77.2 }, profile: DEFAULT_PROFILE, language: "en", air };

const modelPlan = {
  headline: "A calmer day",
  riskSummary: "Very poor air.",
  routine: [
    { time: "7 am", activity: "Mop", why: "Dust", impact: "Less dust" },
    { time: "2 pm", activity: "Walk", why: "Cleanest", impact: "Lower dose" },
  ],
  indoorHacks: [{ title: "Seal gaps", how: "Tape", impact: "22% less" }],
  alternatives: [{ insteadOf: "Scooter", tryThis: "Metro", impact: "7% less" }],
  community: [{ title: "Carpool", how: "Pool", impact: "Fewer cars" }],
  caution: "See a doctor for symptoms.",
};

describe("rulesPlan", () => {
  it("always produces a complete, grounded plan", () => {
    const plan = rulesPlan(ctx);
    expect(plan.source).toBe("rules");
    expect(plan.headline).toContain("New Delhi");
    expect(plan.riskSummary).toContain("333");
    expect(plan.routine.length).toBeGreaterThanOrEqual(5);
    expect(plan.routine.some((r) => r.time === "2 pm to 4 pm")).toBe(true);
    for (const step of plan.routine) expect(step.impact.length).toBeGreaterThan(10);
  });

  it("adapts to people at home and to sensitive households", () => {
    const plan = rulesPlan({ ...ctx, profile: { ...DEFAULT_PROFILE, commuteMode: "wfh", household: ["children"] } });
    expect(plan.routine.some((r) => r.time === "Commute")).toBe(false);
    expect(plan.routine.some((r) => r.activity.includes("children"))).toBe(true);
  });
});

describe("sanitizePlan", () => {
  it("accepts a well-formed plan", () => {
    expect(sanitizePlan(modelPlan)?.routine).toHaveLength(2);
  });

  it("rejects malformed output", () => {
    expect(sanitizePlan(null)).toBeNull();
    expect(sanitizePlan("text")).toBeNull();
    expect(sanitizePlan({ ...modelPlan, routine: [] })).toBeNull();
    expect(sanitizePlan({ ...modelPlan, headline: "" })).toBeNull();
  });

  it("drops incomplete items and bounds field length", () => {
    const plan = sanitizePlan({
      ...modelPlan,
      headline: "h".repeat(999),
      routine: [...modelPlan.routine, { time: "9 pm", activity: "", why: "x", impact: "y" }],
    });
    expect(plan?.headline).toHaveLength(140);
    expect(plan?.routine).toHaveLength(2);
  });
});

describe("buildPlan", () => {
  it("uses the model's plan and grounds the prompt in live data", async () => {
    const generate = vi.fn<Generate>().mockResolvedValue(JSON.stringify(modelPlan));
    const plan = await buildPlan({ ...ctx, language: "hi" }, generate);
    expect(plan.source).toBe("gemini");
    expect(plan.headline).toBe("A calmer day");
    const request = generate.mock.calls[0][0];
    expect(request.json).toBeDefined();
    expect(request.contents[0].parts[0].text).toContain("Hindi");
    expect(request.contents[0].parts[0].text).toContain('"value":333');
    expect(request.contents[0].parts[0].text).toContain("2 pm to 4 pm");
    expect(request.contents[0].parts[0].text).toContain("4 km/h from the north-west (still air");
  });

  it("falls back to rules without a model, on errors and on bad JSON", async () => {
    expect((await buildPlan(ctx, null)).source).toBe("rules");
    expect((await buildPlan(ctx, vi.fn<Generate>().mockRejectedValue(new Error("quota")))).source).toBe("rules");
    expect((await buildPlan(ctx, vi.fn<Generate>().mockResolvedValue("not json"))).source).toBe("rules");
    expect((await buildPlan(ctx, vi.fn<Generate>().mockResolvedValue("{}"))).source).toBe("rules");
  });
});

describe("answer", () => {
  it("passes history and the question to the model", async () => {
    const generate = vi.fn<Generate>().mockResolvedValue("Wait until 2 pm.");
    const result = await answer(
      ctx,
      "Run today?",
      [
        { role: "user", text: "hi" },
        { role: "model", text: "hello" },
      ],
      generate,
    );
    expect(result).toEqual({ reply: "Wait until 2 pm.", source: "gemini" });
    const { contents, system } = generate.mock.calls[0][0];
    expect(contents.map((c) => c.role)).toEqual(["user", "model", "user"]);
    // Live data travels in the latest user turn, ahead of the question.
    const [data, question] = contents[2].parts;
    expect(data.text.startsWith("DATA: ")).toBe(true);
    expect(data.text).toContain('"value":333');
    expect(question.text).toBe("Run today?");
    expect(system).toBe(chatSystem("en"));
  });

  it("keeps the system instruction identical across places, so it is a cacheable prefix", async () => {
    const generate = vi.fn<Generate>().mockResolvedValue("ok");
    await answer(ctx, "Q?", [], generate);
    await answer(
      { ...ctx, place: { name: "Pune", lat: 18.5, lon: 73.8 }, air: { ...air, aqi: 90, category: categoryFor(90) } },
      "Q?",
      [],
      generate,
    );
    const [first, second] = generate.mock.calls.map(([request]) => request.system);
    expect(first).toBe(second);
    expect(first).not.toMatch(/333|Delhi/);
  });

  it("answers from live data when the model is missing, fails or is empty", async () => {
    for (const generate of [null, vi.fn<Generate>().mockRejectedValue(new Error("down")), vi.fn<Generate>().mockResolvedValue("  ")]) {
      const result = await answer(ctx, "Run today?", [], generate);
      expect(result.source).toBe("rules");
      expect(result.reply).toContain("333");
    }
  });
});

describe("model fallback", () => {
  it("has a preferred model and distinct fallbacks", () => {
    expect(MODEL_CHAIN.length).toBeGreaterThan(1);
    expect(new Set(MODEL_CHAIN).size).toBe(MODEL_CHAIN.length);
  });

  it("moves to the next model when one is overloaded or empty", async () => {
    const call = vi.fn(async (model: string) => {
      if (model === "a") throw new Error("503 overloaded");
      return model === "b" ? "" : `answer from ${model}`;
    });
    expect(await firstAvailable(["a", "b", "c", "d"], call)).toBe("answer from c");
    expect(call).toHaveBeenCalledTimes(3);
  });

  it("rethrows when every model fails", async () => {
    await expect(
      firstAvailable(["a", "b"], async () => {
        throw new Error("down");
      }),
    ).rejects.toThrow("down");
    await expect(firstAvailable([], async () => "x")).rejects.toThrow("No model");
  });
});

describe("humanize", () => {
  it("removes em and en dashes from model text", () => {
    expect(humanize("Stay in \u2014 the air is worst now.")).toBe("Stay in, the air is worst now.");
    expect(humanize("Go out 2\u20134 pm")).toBe("Go out 2 to 4 pm");
    expect(humanize("Shut windows \u2014.")).toBe("Shut windows.");
    expect(humanize("No dashes here")).toBe("No dashes here");
  });
});
