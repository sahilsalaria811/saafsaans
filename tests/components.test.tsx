// @vitest-environment jsdom
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AqiHero } from "@/components/AqiHero";
import { Chat, useChat } from "@/components/Chat";
import { Forecast } from "@/components/Forecast";
import { WindCompass } from "@/components/WindCompass";
import type { AirReport } from "@/lib/air";
import { categoryFor, type ForecastHour } from "@/lib/aqi";
import { DEFAULT_PROFILE } from "@/lib/impact";

const hours: ForecastHour[] = Array.from({ length: 24 }, (_, i) => {
  const aqi = [300, 280, 260, 240, 200, 150, 120, 110, 115, 160, 220, 260][i % 12];
  return {
    time: `2026-11-29T${String((18 + i) % 24).padStart(2, "0")}:00`,
    hour: (18 + i) % 24,
    aqi,
    level: categoryFor(aqi).level,
    pm2_5: aqi / 2,
  };
});

const air = (over: Partial<AirReport> = {}): AirReport => ({
  source: "Open-Meteo (CAMS)",
  observedAt: "2026-11-29T18:30",
  timezone: "Asia/Kolkata",
  pollutants: { pm2_5: 163, pm10: 165, no2: 40, o3: 20, so2: 10, co: 1.2 },
  aqi: 333,
  category: categoryFor(333),
  dominant: "pm2_5",
  forecast: hours,
  bestWindow: { start: hours[7].time, startHour: hours[7].hour, endHour: hours[7].hour + 2, aqi: 112 },
  worstWindow: { start: hours[0].time, startHour: hours[0].hour, endHour: hours[0].hour + 2, aqi: 300 },
  wind: { speedKmh: 4, directionDeg: 315 },
  weather: { temperatureC: 14, humidityPct: 82 },
  ...over,
});

afterEach(() => vi.unstubAllGlobals());

describe("AqiHero", () => {
  it("shows the reading, band, advice and a 12-hour update time", () => {
    render(<AqiHero placeName="New Delhi" air={air()} error="" onRetry={() => {}} />);
    expect(screen.getByRole("heading", { name: /air in new delhi right now/i })).toBeTruthy();
    expect(screen.getByRole("img", { name: "AQI 333 of 500, Very Poor" })).toBeTruthy();
    expect(screen.getByText("Very Poor")).toBeTruthy();
    expect(screen.getByText("Updated 6:30 pm")).toBeTruthy();
  });

  it("announces loading and offers a retry on error", async () => {
    const { rerender } = render(<AqiHero placeName="Pune" air={null} error="" onRetry={() => {}} />);
    expect(screen.getByLabelText("Loading air quality for Pune").getAttribute("aria-busy")).toBe("true");

    const onRetry = vi.fn();
    rerender(<AqiHero placeName="Pune" air={null} error="The air service is busy." onRetry={onRetry} />);
    expect(screen.getByRole("alert").textContent).toContain("The air service is busy.");
    await userEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});

describe("WindCompass", () => {
  it("names the wind for screen readers and explains it when opened", async () => {
    const user = userEvent.setup();
    render(<WindCompass air={air()} placeName="New Delhi" hidden={false} />);
    const button = screen.getByRole("button", { name: /^4 km\/h wind from the north-west/i });
    expect(button.getAttribute("aria-expanded")).toBe("false");

    await user.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    const panel = screen.getByRole("region", { name: "Wind right now" });
    expect(within(panel).getByText("4 km/h from the north-west")).toBeTruthy();
    expect(within(panel).getByText(/still air/i)).toBeTruthy();

    await user.keyboard("{Escape}");
    // The card fades out, then unmounts.
    await waitFor(() => expect(screen.queryByRole("region", { name: "Wind right now" })).toBeNull());
    expect(button.getAttribute("aria-expanded")).toBe("false");
  });

  it("renders nothing without wind data or while the chat covers the corner", () => {
    const { container, rerender } = render(<WindCompass air={air({ wind: null })} placeName="Pune" hidden={false} />);
    expect(container.innerHTML).toBe("");
    rerender(<WindCompass air={air()} placeName="Pune" hidden />);
    expect(container.innerHTML).toBe("");
  });
});

describe("Forecast", () => {
  it("summarises the day and toggles an accessible hourly table", async () => {
    const user = userEvent.setup();
    render(<Forecast air={air()} />);
    const toggle = screen.getByRole("button", { name: /view as table/i });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("table")).toBeNull();

    await user.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    const table = screen.getByRole("table", { name: "Hourly air quality forecast" });
    // The table scrolls, so its region is focusable and named for keyboard users (WCAG 2.1.1).
    const region = screen.getByRole("region", { name: "Hourly forecast table" });
    expect(region.getAttribute("tabindex")).toBe("0");
    // One header row plus one row per forecast hour.
    expect(within(table).getAllByRole("row")).toHaveLength(hours.length + 1);
  });
});

function ChatHarness() {
  const chat = useChat({ name: "New Delhi", lat: 28.61, lon: 77.21 }, DEFAULT_PROFILE, "en");
  return <Chat chat={chat} placeName="New Delhi" />;
}

describe("Chat", () => {
  it("sends the question with the place and shows the model's reply as text", async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({ reply: "Run indoors today; the cleanest window is 2 pm to 4 pm.", source: "gemini" }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    render(<ChatHarness />);

    const send = screen.getByRole("button", { name: "Send question" });
    expect((send as HTMLButtonElement).disabled).toBe(true);
    await user.type(screen.getByLabelText("Your question"), "Can I run at 6 pm?{Enter}");

    expect(await screen.findByText("Run indoors today; the cleanest window is 2 pm to 4 pm.")).toBeTruthy();
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/chat");
    const body = JSON.parse(String(init.body));
    expect(body).toMatchObject({ message: "Can I run at 6 pm?", language: "en", place: { name: "New Delhi" } });
  });

  it("shows the server's error message in an alert", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ error: "Too many requests. Please wait a minute and try again." }, { status: 429 })),
    );
    const user = userEvent.setup();
    render(<ChatHarness />);
    await user.click(screen.getByRole("button", { name: /skip my morning run/i }));
    expect((await screen.findByRole("alert")).textContent).toContain("Too many requests");
  });
});
