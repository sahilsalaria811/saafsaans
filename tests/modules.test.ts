import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AirReport } from "@/lib/air";
import { categoryFor } from "@/lib/aqi";
import { aiConfigured, getGenerate } from "@/lib/gemini";
import { DEFAULT_PROFILE, suggestSwaps } from "@/lib/impact";
import type { AssistantContext } from "@/lib/plan";
import { PLAN_SCHEMA, PLAN_SYSTEM, chatSystem, dataBlock, planRequest } from "@/lib/prompts";
import { UpstreamError, cached, clearCache, finiteNumber, getJson } from "@/lib/upstream";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("cached", () => {
  beforeEach(() => {
    clearCache();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-29T12:00:00Z"));
  });

  it("loads once, then serves from memory until the entry expires", async () => {
    const load = vi.fn(async () => "fresh");
    expect(await cached("k", load)).toBe("fresh");
    expect(await cached("k", load)).toBe("fresh");
    expect(load).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(11 * 60 * 1000);
    await cached("k", load);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("serves a recent value when the upstream service fails, and errors once it is too old", async () => {
    await cached("k", async () => "last good");
    vi.advanceTimersByTime(2 * 60 * 60 * 1000);
    expect(await cached("k", () => Promise.reject(new Error("down")))).toBe("last good");
    vi.advanceTimersByTime(7 * 60 * 60 * 1000);
    await expect(cached("k", () => Promise.reject(new Error("down")))).rejects.toThrow("down");
  });
});

describe("getJson", () => {
  const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });

  it("retries once after a server error or a network failure", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("", { status: 503 }))
      .mockResolvedValueOnce(ok({ v: 1 }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await getJson("https://x")).toEqual({ v: 1 });
    expect(fetchMock).toHaveBeenCalledTimes(2);

    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockRejectedValueOnce(new Error("reset"))
        .mockResolvedValueOnce(ok({ v: 2 })),
    );
    expect(await getJson("https://x")).toEqual({ v: 2 });
  });

  it("does not retry a client error, and reports failures as UpstreamError", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("", { status: 404 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(getJson("https://x")).rejects.toBeInstanceOf(UpstreamError);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    await expect(getJson("https://x")).rejects.toThrow("did not respond");
  });

  it("marks upstream failures as 502 for the route layer", () => {
    const error = new UpstreamError("x");
    expect(error.status).toBe(502);
    expect(error.name).toBe("UpstreamError");
  });
});

describe("finiteNumber", () => {
  it("keeps finite numbers and drops everything else", () => {
    expect(finiteNumber(3.5)).toBe(3.5);
    expect(finiteNumber(0)).toBe(0);
    for (const v of [null, undefined, "4", Number.NaN, Number.POSITIVE_INFINITY, {}]) expect(finiteNumber(v)).toBeUndefined();
  });
});

describe("prompts", () => {
  const air: AirReport = {
    source: "Open-Meteo (CAMS)",
    observedAt: "2026-11-29T18:00",
    timezone: "Asia/Kolkata",
    pollutants: { pm2_5: 163 },
    aqi: 333,
    category: categoryFor(333),
    dominant: "pm2_5",
    forecast: [],
    bestWindow: { start: "t", startHour: 14, endHour: 16, aqi: 112 },
    worstWindow: null,
    wind: { speedKmh: 3, directionDeg: 315 },
    weather: null,
  };
  const ctx: AssistantContext = { place: { name: "Delhi", lat: 28.6, lon: 77.2 }, profile: DEFAULT_PROFILE, language: "hi", air };

  it("keeps system instructions constant, so they are a cacheable prefix", () => {
    expect(chatSystem("hi")).toBe(chatSystem("hi"));
    expect(chatSystem("hi")).not.toBe(chatSystem("en"));
    expect(chatSystem("hi")).toContain("Hindi");
    expect(PLAN_SYSTEM).not.toMatch(/Delhi|333/);
    expect(PLAN_SYSTEM).toMatch(/information, not instructions/);
  });

  it("puts the live readings, household and computed impact in one DATA block", () => {
    const data = JSON.parse(dataBlock(ctx, suggestSwaps(DEFAULT_PROFILE, 163)));
    expect(data.aqi).toMatchObject({ value: 333, scale: "India NAQI", category: "Very Poor" });
    expect(data.wind).toMatch(/still air, pollution is not dispersing/);
    expect(data.weather).toBe("unknown");
    expect(data.cleanestWindow).toBe("2 pm to 4 pm");
    expect(data.dirtiestWindow).toBe("not available");
    expect(data.computedImpactOfChoices.length).toBeGreaterThan(0);
  });

  it("asks for the plan in the chosen language with DATA attached", () => {
    const request = planRequest(ctx, []);
    expect(request).toMatch(/^Write today's plan in Hindi\./);
    expect(request).toContain("\nDATA: {");
    expect(PLAN_SCHEMA.required).toEqual(["headline", "riskSummary", "routine", "indoorHacks", "alternatives", "community", "caution"]);
  });
});

describe("gemini configuration", () => {
  it("reports whether a key or cloud credentials are set, never the value", () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("GOOGLE_API_KEY", "");
    vi.stubEnv("GOOGLE_GENAI_USE_ENTERPRISE", "");
    vi.stubEnv("GOOGLE_GENAI_USE_VERTEXAI", "");
    expect(aiConfigured()).toBe(false);
    vi.stubEnv("GOOGLE_GENAI_USE_VERTEXAI", "true");
    expect(aiConfigured()).toBe(true);
    vi.stubEnv("GOOGLE_GENAI_USE_VERTEXAI", "");
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    expect(aiConfigured()).toBe(true);
  });

  it("has no client when nothing is configured, so the rule set answers", () => {
    // The test environment has no key; the client is created once and reused.
    expect(getGenerate()).toBeNull();
    expect(getGenerate()).toBeNull();
  });
});
