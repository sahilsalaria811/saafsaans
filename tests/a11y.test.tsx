// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AqiHero } from "@/components/AqiHero";
import { Chat } from "@/components/Chat";
import { Forecast } from "@/components/Forecast";
import { ImpactLab } from "@/components/ImpactLab";
import { LocationSearch } from "@/components/LocationSearch";
import { PlanWizard } from "@/components/PlanWizard";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { Steps } from "@/components/Steps";
import { WindCompass } from "@/components/WindCompass";
import type { AirReport } from "@/lib/air";
import { categoryFor, type ForecastHour } from "@/lib/aqi";
import { DEFAULT_PROFILE } from "@/lib/impact";

/**
 * Automated WCAG checks with axe-core on each component in its key states.
 * Two rules are off here: colour contrast needs a real layout engine (jsdom does not compute styles),
 * and "region" judges whole pages, not single components.
 */
async function violations(ui: ReactElement, act?: () => Promise<void>) {
  const { container } = render(ui);
  if (act) await act();
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
  return result.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(", ")})`);
}

const hours: ForecastHour[] = Array.from({ length: 24 }, (_, i) => {
  const aqi = [300, 260, 220, 160, 120, 110, 140, 200][i % 8];
  return { time: `t${i}`, hour: (18 + i) % 24, aqi, level: categoryFor(aqi).level, pm2_5: aqi / 2 };
});
const air: AirReport = {
  source: "Open-Meteo (CAMS)",
  observedAt: "2026-11-29T18:30",
  timezone: "Asia/Kolkata",
  pollutants: { pm2_5: 163, pm10: 165, no2: 40, o3: 20, so2: 10, co: 1.2 },
  aqi: 333,
  category: categoryFor(333),
  dominant: "pm2_5",
  forecast: hours,
  bestWindow: { start: "t5", startHour: 23, endHour: 1, aqi: 110 },
  worstWindow: { start: "t0", startHour: 18, endHour: 20, aqi: 300 },
  wind: { speedKmh: 4, directionDeg: 315 },
  weather: { temperatureC: 14, humidityPct: 82 },
};
const place = { name: "New Delhi", lat: 28.61, lon: 77.21 };

afterEach(() => vi.unstubAllGlobals());

describe("accessibility (axe-core)", () => {
  it("catches real problems (control: proves the scan is not vacuous)", async () => {
    const v = await violations(
      <div>
        {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- deliberately broken markup for the control test */}
        <img src="/x.png" />
        <button type="button" />
        <input type="text" />
      </div>,
    );
    expect(v.map((line) => line.split(":")[0])).toEqual(expect.arrayContaining(["image-alt", "button-name", "label"]));
  });

  it("AQI card, loaded and in error", async () => {
    expect(await violations(<AqiHero placeName="New Delhi" air={air} error="" onRetry={() => {}} />)).toEqual([]);
    expect(await violations(<AqiHero placeName="New Delhi" air={null} error="The air service is busy." onRetry={() => {}} />)).toEqual([]);
  });

  it("wind compass with its details open", async () => {
    const v = await violations(<WindCompass air={air} placeName="New Delhi" hidden={false} />, () =>
      userEvent.click(screen.getByRole("button", { name: /^4 km\/h wind/i })),
    );
    expect(v).toEqual([]);
  });

  it("forecast chart and hourly table", async () => {
    const v = await violations(<Forecast air={air} />, () => userEvent.click(screen.getByRole("button", { name: /view as table/i })));
    expect(v).toEqual([]);
  });

  it("location search with suggestions open", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ results: [{ name: "Pune", region: "Maharashtra", lat: 18.5, lon: 73.8 }] })),
    );
    const v = await violations(<LocationSearch current={place} onSelect={() => {}} />, async () => {
      const box = screen.getByRole("combobox", { name: "City or area" });
      await userEvent.clear(box);
      await userEvent.type(box, "Pu");
      await screen.findByRole("listbox");
    });
    expect(v).toEqual([]);
  });

  it("plan wizard dialog", async () => {
    const v = await violations(
      <PlanWizard
        open
        onClose={() => {}}
        profile={DEFAULT_PROFILE}
        language="en"
        busy={false}
        error=""
        hasPlan={false}
        bestLabel="2 pm to 4 pm"
        onProfile={() => {}}
        onLanguage={() => {}}
        onBuild={async () => true}
      />,
    );
    expect(v).toEqual([]);
  });

  it("chat with a conversation", async () => {
    const chat = {
      turns: [
        { role: "user" as const, text: "Can I run?" },
        { role: "model" as const, text: "Run indoors today." },
      ],
      busy: false,
      error: "",
      send: () => {},
    };
    expect(await violations(<Chat chat={chat} placeName="New Delhi" />)).toEqual([]);
  });

  it("impact lab", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ city: "New Delhi", households: 3, swaps: {} })),
    );
    expect(await violations(<ImpactLab profile={DEFAULT_PROFILE} pm25={163} city="New Delhi" />)).toEqual([]);
  });

  it("site header, action cards and footer", async () => {
    expect(await violations(<SiteHeader onAsk={() => {}} />)).toEqual([]);
    expect(await violations(<Steps onPlan={() => {}} />)).toEqual([]);
    expect(await violations(<SiteFooter />)).toEqual([]);
  });
});
