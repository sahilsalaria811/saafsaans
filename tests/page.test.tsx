// @vitest-environment jsdom
/**
 * @fileoverview The whole page, end to end in jsdom, with the API mocked at the network boundary: the live reading
 * loads, the forecast chart draws, a plan is built through the wizard and opens in the side panel, the assistant
 * answers, and a new city fetches a new reading.
 */
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Home from "@/app/page";
import type { AirReport } from "@/lib/air";
import { categoryFor, type ForecastHour } from "@/lib/aqi";
import type { Plan } from "@/lib/plan";

// The photos are decorative and need the Next.js build pipeline, so they render as nothing here.
vi.mock("next/image", () => ({ default: () => null }));

const hours: ForecastHour[] = Array.from({ length: 24 }, (_, i) => {
  const aqi = [320, 280, 150, 120, 200, 300][i % 6];
  return {
    time: `2026-11-29T${String((18 + i) % 24).padStart(2, "0")}:00`,
    hour: (18 + i) % 24,
    aqi,
    level: categoryFor(aqi).level,
    pm2_5: aqi / 2,
  };
});
const reading = (aqi: number): AirReport => ({
  source: "Open-Meteo (CAMS)",
  observedAt: "2026-11-29T18:30",
  timezone: "Asia/Kolkata",
  pollutants: { pm2_5: aqi / 2, pm10: aqi / 2, no2: 40, o3: 20, so2: 10, co: 1.2 },
  aqi,
  category: categoryFor(aqi),
  dominant: "pm2_5",
  forecast: hours,
  bestWindow: { start: hours[3].time, startHour: hours[3].hour, endHour: hours[3].hour + 2, aqi: 120 },
  worstWindow: { start: hours[0].time, startHour: 18, endHour: 20, aqi: 320 },
  wind: { speedKmh: 4, directionDeg: 315 },
  weather: { temperatureC: 14, humidityPct: 82 },
});
const plan: Plan = {
  headline: "Keep the evening indoors",
  riskSummary: "Very poor air until the small hours.",
  routine: [
    { time: "7 am", activity: "Shut windows and wet-mop", why: "Morning smog", impact: "22% less PM2.5 indoors" },
    { time: "9 pm", activity: "Short walk", why: "Cleanest window", impact: "Half the dose" },
  ],
  indoorHacks: [{ title: "Fan filter", how: "Strap a filter to a fan", impact: "Cleaner bedroom air" }],
  alternatives: [{ insteadOf: "Scooter", tryThis: "Metro", impact: "Half the exposure" }],
  community: [],
  caution: "Guidance only.",
  source: "gemini",
};

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  localStorage.clear();
  fetchMock = vi.fn(async (url: string) => {
    if (url.startsWith("/api/air")) return Response.json(reading(url.includes("lat=19.076") ? 150 : 320));
    if (url.startsWith("/api/pledges")) return Response.json({ households: 2, swaps: {} });
    if (url === "/api/plan") return Response.json({ plan });
    if (url === "/api/chat") return Response.json({ reply: "Stay in until 9 pm, then walk.", source: "gemini" });
    return Response.json({ error: "Not found" }, { status: 404 });
  });
  vi.stubGlobal("fetch", fetchMock);
  // A real width, so the forecast chart draws its bars.
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(private readonly callback: ResizeObserverCallback) {}
      observe(target: Element) {
        this.callback([{ contentRect: { width: 800 } } as ResizeObserverEntry], this as unknown as ResizeObserver);
        void target;
      }
      unobserve() {}
      disconnect() {}
    },
  );
});

afterEach(() => vi.unstubAllGlobals());

const bodyOf = (url: string) => {
  const call = fetchMock.mock.calls.find(([u]) => u === url);
  return call ? JSON.parse(String((call[1] as RequestInit).body)) : null;
};

describe("SaafSaans page", () => {
  it("loads the reading, builds a plan in the wizard, opens it, and answers a question", async () => {
    const user = userEvent.setup();
    render(<Home />);

    // The reading for the default city.
    expect(await screen.findByRole("img", { name: "AQI 320 of 500, Very Poor" })).toBeTruthy();
    expect(String(fetchMock.mock.calls[0][0])).toBe("/api/air?lat=28.6139&lon=77.209");
    expect(screen.getByText("Cleanest two hours")).toBeTruthy();
    expect(screen.getByRole("slider", { name: /hourly aqi forecast/i })).toBeTruthy();

    // Build a plan through the four steps.
    await user.click(screen.getByRole("button", { name: /get a plan for your family/i }));
    const wizard = screen.getByRole("dialog", { name: "Build your plan" });
    await user.click(within(wizard).getByRole("checkbox", { name: "Children" }));
    for (let i = 0; i < 3; i++) await user.click(within(wizard).getByRole("button", { name: /next/i }));
    await user.click(within(wizard).getByRole("button", { name: /build my plan/i }));

    const sheet = await screen.findByRole("dialog", { name: "Keep the evening indoors" });
    expect(within(sheet).getByText("Short walk")).toBeTruthy();
    expect(bodyOf("/api/plan")).toMatchObject({ place: { name: "New Delhi" }, language: "en", profile: { household: ["children"] } });
    await user.click(within(sheet).getByRole("button", { name: "Close plan" }));
    expect(screen.getByText("Your plan for today is ready")).toBeTruthy();

    // Ask the assistant.
    await user.click(screen.getAllByRole("button", { name: /ask saafsaans/i })[0]);
    await user.type(screen.getByLabelText("Your question"), "When can we walk?{Enter}");
    expect(await screen.findByText("Stay in until 9 pm, then walk.")).toBeTruthy();
    expect(bodyOf("/api/chat")).toMatchObject({ message: "When can we walk?", place: { name: "New Delhi" } });
  });

  it("reads a new city, and remembers it on this device", async () => {
    const user = userEvent.setup();
    render(<Home />);
    await screen.findByRole("img", { name: "AQI 320 of 500, Very Poor" });

    await user.click(screen.getByRole("button", { name: "Mumbai" }));
    expect(await screen.findByRole("img", { name: "AQI 150 of 500, Moderate" })).toBeTruthy();
    await waitFor(() => expect(JSON.parse(localStorage.getItem("saafsaans:v1") ?? "{}").place?.name).toBe("Mumbai"));
  });

  it("explains a failed reading and retries it", async () => {
    fetchMock.mockImplementationOnce(async () =>
      Response.json({ error: "The air quality service did not respond. Please try again." }, { status: 502 }),
    );
    const user = userEvent.setup();
    render(<Home />);
    expect((await screen.findByRole("alert")).textContent).toContain("did not respond");
    await user.click(screen.getByRole("button", { name: /try again/i }));
    expect(await screen.findByRole("img", { name: "AQI 320 of 500, Very Poor" })).toBeTruthy();
  });
});
