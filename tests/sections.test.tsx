// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ClosingBand } from "@/components/ClosingBand";
import { HeroStats } from "@/components/hero/HeroStats";
import { ImpactLab } from "@/components/ImpactLab";
import { PlanTab } from "@/components/PlanTab";
import { SiteHeader } from "@/components/SiteHeader";
import { Steps } from "@/components/Steps";
import type { AirReport } from "@/lib/air";
import { categoryFor, type ForecastHour } from "@/lib/aqi";
import { DEFAULT_PROFILE } from "@/lib/impact";
import type { Plan } from "@/lib/plan";
import { FAQ, NAV } from "@/lib/site";

// The photos are decorative and need the Next.js build pipeline, so they render as nothing here.
vi.mock("next/image", () => ({ default: () => null }));

afterEach(() => vi.unstubAllGlobals());

const hours: ForecastHour[] = Array.from({ length: 24 }, (_, i) => {
  const aqi = [320, 260, 140, 180][i % 4];
  return { time: `t${i}`, hour: (18 + i) % 24, aqi, level: categoryFor(aqi).level, pm2_5: aqi / 2 };
});
const air: AirReport = {
  source: "Open-Meteo (CAMS)",
  observedAt: "2026-11-29T18:30",
  timezone: "Asia/Kolkata",
  pollutants: { pm2_5: 160 },
  aqi: 320,
  category: categoryFor(320),
  dominant: "pm2_5",
  forecast: hours,
  bestWindow: { start: "t2", startHour: 20, endHour: 22, aqi: 140 },
  worstWindow: { start: "t0", startHour: 18, endHour: 20, aqi: 320 },
  wind: { speedKmh: 4, directionDeg: 315 },
  weather: { temperatureC: 14, humidityPct: 82 },
};

describe("Impact lab", () => {
  it("previews every change, then follows the ticks, and pledges them for the city", async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) =>
      init?.method === "POST" ? Response.json({ households: 1, swaps: {} }) : Response.json({ households: 0, swaps: {} }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    render(<ImpactLab profile={DEFAULT_PROFILE} pm25={160} city="Pune" />);

    const panel = screen.getByRole("complementary", { name: "Effect of your changes" });
    expect(within(panel).getByText(/Make all \d+ changes and you could breathe in/)).toBeTruthy();
    const pledge = within(panel).getByRole("button", { name: "Tick a change to pledge" });
    expect((pledge as HTMLButtonElement).disabled).toBe(true);

    const boxes = screen.getAllByRole("checkbox");
    await user.click(boxes[0]);
    expect(within(panel).getByText("With 1 change, you breathe in")).toBeTruthy();
    expect(screen.getByText(/With these changes you breathe in \d+% less PM2.5\./)).toBeTruthy();

    await user.click(within(panel).getByRole("button", { name: "Pledge 1 change" }));
    expect(await within(panel).findByText("Pledge counted. Thank you for cleaner air on your street.")).toBeTruthy();
    expect(within(panel).getByRole("button", { name: "Pledged, thank you" })).toBeTruthy();
    const [, init] = fetchMock.mock.calls.find(([, i]) => i?.method === "POST") ?? [];
    expect(JSON.parse(String(init?.body))).toMatchObject({ city: "Pune" });
  });

  it("ticks and clears every change at once", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ households: 0, swaps: {} })),
    );
    const user = userEvent.setup();
    render(<ImpactLab profile={DEFAULT_PROFILE} pm25={160} city="Pune" />);
    const all = screen.getByRole("button", { name: /^Try all \d+$/ });
    await user.click(all);
    expect(screen.getAllByRole("checkbox").every((b) => (b as HTMLInputElement).checked)).toBe(true);
    await user.click(screen.getByRole("button", { name: "Clear all" }));
    expect(screen.getAllByRole("checkbox").some((b) => (b as HTMLInputElement).checked)).toBe(false);
  });
});

describe("Plan section", () => {
  const plan: Plan = {
    headline: "A calmer Tuesday",
    riskSummary: "Very poor air.",
    routine: [
      { time: "7 am", activity: "Shut windows", why: "w", impact: "i" },
      { time: "8 pm", activity: "Short walk", why: "w", impact: "i" },
      { time: "Bedtime", activity: "Purifier on", why: "w", impact: "i" },
    ],
    indoorHacks: [{ title: "Fan filter", how: "h", impact: "i" }],
    alternatives: [],
    community: [],
    caution: "",
    source: "gemini",
  };
  const props = { placeName: "Pune", bestWindow: air.bestWindow, worstWindow: air.worstWindow, profile: DEFAULT_PROFILE, busy: false };

  it("previews the plan from the forecast and offers to build one", async () => {
    const onOpen = vi.fn();
    const user = userEvent.setup();
    render(<PlanTab {...props} pm25={160} nowHour={18} plan={null} onOpen={onOpen} onView={() => {}} />);
    expect(screen.getByText("A preview of today's plan")).toBeTruthy();
    expect(screen.getByText(/If today goes as usual in Pune/)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: /build my plan/i }));
    expect(onOpen).toHaveBeenCalledOnce();
  });

  it("shows the next step once the plan is ready, and opens it", async () => {
    const onView = vi.fn();
    const user = userEvent.setup();
    render(<PlanTab {...props} pm25={160} nowHour={19} plan={plan} onOpen={() => {}} onView={onView} />);
    const next = screen.getByText("Short walk").closest("li");
    expect(next && within(next).getByText("Next")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: /see the whole plan/i }));
    expect(onView).toHaveBeenCalledOnce();
  });

  it("offers a plain build button while the reading loads", () => {
    render(<PlanTab {...props} pm25={null} nowHour={null} plan={null} onOpen={() => {}} onView={() => {}} />);
    expect(screen.getByRole("button", { name: /build my plan/i })).toBeTruthy();
    expect(screen.queryByRole("complementary")).toBeNull();
  });
});

describe("Action cards and header", () => {
  it("opens the plan builder from its card", async () => {
    const onPlan = vi.fn();
    const user = userEvent.setup();
    render(<Steps onPlan={onPlan} />);
    await user.click(screen.getByRole("button", { name: /get a plan for your family/i }));
    expect(onPlan).toHaveBeenCalledOnce();
  });

  it("links every section from the menu and opens the assistant", async () => {
    const onAsk = vi.fn();
    const user = userEvent.setup();
    render(<SiteHeader onAsk={onAsk} />);
    const nav = screen.getByRole("navigation", { name: "Main" });
    for (const item of NAV) expect(within(nav).getAllByRole("link", { name: item.label })[0].getAttribute("href")).toBe(`#${item.id}`);
    await user.click(screen.getAllByRole("button", { name: /ask saafsaans/i })[0]);
    expect(onAsk).toHaveBeenCalledOnce();
  });

  it("toggles the mobile menu with its button and Escape", async () => {
    const user = userEvent.setup();
    render(<SiteHeader onAsk={() => {}} />);
    const toggle = screen.getByRole("button", { name: "Open menu" });
    await user.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    await user.keyboard("{Escape}");
    expect(screen.getByRole("button", { name: "Open menu" }).getAttribute("aria-expanded")).toBe("false");
  });
});

describe("FAQ accordion", () => {
  it("opens the first answer, and keeps only one open at a time", async () => {
    const user = userEvent.setup();
    render(<ClosingBand onPlan={() => {}} onAsk={() => {}} />);
    const questions = FAQ.map((f) => screen.getByRole("button", { name: f.q }));
    expect(questions.map((q) => q.getAttribute("aria-expanded"))).toEqual(FAQ.map((_, i) => String(i === 0)));
    await user.click(questions[2]);
    expect(questions[2].getAttribute("aria-expanded")).toBe("true");
    expect(questions[0].getAttribute("aria-expanded")).toBe("false");
  });
});

describe("Hero stats", () => {
  it("shows weather and the day's trend, with a readout while scrubbing", async () => {
    render(<HeroStats air={air} />);
    expect(screen.getByText("14°C")).toBeTruthy();
    expect(screen.getByText("82%")).toBeTruthy();
    const line = screen.getByRole("img", { name: /AQI over the next 24 hours\. Easing to 140 by 8 pm\./ });
    line.getBoundingClientRect = () => ({
      left: 0,
      width: 230,
      top: 0,
      height: 48,
      right: 230,
      bottom: 48,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    const { fireEvent } = await import("@testing-library/react");
    fireEvent.pointerMove(line, { clientX: 20 });
    expect(within(line).getByText(/· AQI \d+/)).toBeTruthy();
    fireEvent.pointerLeave(line);
    expect(within(line).queryByText(/· AQI \d+/)).toBeNull();
  });

  it("holds its space with a skeleton while loading", () => {
    const { container } = render(<HeroStats air={null} />);
    expect(container.querySelector('[aria-hidden="true"] .skeleton')).toBeTruthy();
  });
});

describe("Forecast chart", () => {
  it("is a keyboard slider over the hours that also follows the pointer", async () => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(private readonly callback: ResizeObserverCallback) {}
        observe() {
          this.callback([{ contentRect: { width: 800 } } as ResizeObserverEntry], this as unknown as ResizeObserver);
        }
        unobserve() {}
        disconnect() {}
      },
    );
    const { ForecastChart } = await import("@/components/forecast/ForecastChart");
    const { fireEvent } = await import("@testing-library/react");
    const user = userEvent.setup();
    render(<ForecastChart air={air} />);
    const slider = screen.getByRole("slider", { name: /hourly aqi forecast/i });

    slider.focus();
    expect(slider.getAttribute("aria-valuetext")).toMatch(/^Now, AQI 320/);
    await user.keyboard("{ArrowRight}");
    expect(slider.getAttribute("aria-valuenow")).toBe("1");
    await user.keyboard("{End}");
    expect(slider.getAttribute("aria-valuenow")).toBe("23");
    await user.keyboard("{Home}");
    expect(slider.getAttribute("aria-valuenow")).toBe("0");

    const svg = slider.querySelector("svg") as SVGSVGElement;
    svg.getBoundingClientRect = () => ({
      left: 0,
      width: 800,
      top: 0,
      height: 270,
      right: 800,
      bottom: 270,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    fireEvent.pointerMove(svg, { clientX: 400 });
    expect(Number(slider.getAttribute("aria-valuenow"))).toBeGreaterThan(5);
    fireEvent.blur(slider);
    expect(slider.getAttribute("aria-valuenow")).toBe("0");
  });
});
