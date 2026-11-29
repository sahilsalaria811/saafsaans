// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PlanSheet } from "@/components/PlanSheet";
import { categoryFor, type ForecastHour, type TimeWindow } from "@/lib/aqi";
import type { Plan } from "@/lib/plan";

const plan: Plan = {
  headline: "Keep the morning indoors",
  riskSummary: "Very poor air until the afternoon.",
  routine: [
    { time: "7 am", activity: "Shut windows", why: "Morning smog is worst", impact: "About 22% less PM2.5 indoors" },
    { time: "2 pm", activity: "Walk to the park", why: "Cleanest hours", impact: "Half the dose of a morning walk" },
  ],
  indoorHacks: [{ title: "Fan filter", how: "Strap a MERV 13 filter to a box fan", impact: "Cleaner bedroom air" }],
  alternatives: [{ insteadOf: "Scooter", tryThis: "Metro", impact: "Half the exposure" }],
  community: [],
  caution: "Guidance only, not medical advice.",
  source: "gemini",
};
const forecast: ForecastHour[] = [7, 14].map((hour) => {
  const aqi = hour === 7 ? 340 : 110;
  return { time: `t${hour}`, hour, aqi, level: categoryFor(aqi).level, pm2_5: aqi / 2 };
});
const best: TimeWindow = { start: "t14", startHour: 14, endHour: 16, aqi: 110 };

afterEach(() => vi.unstubAllGlobals());

const renderSheet = (props: Partial<Parameters<typeof PlanSheet>[0]> = {}) =>
  render(
    <PlanSheet
      open
      onClose={() => {}}
      onEdit={() => {}}
      plan={plan}
      placeName="Pune"
      nowHour={19}
      forecast={forecast}
      best={best}
      {...props}
    />,
  );

describe("Plan side panel", () => {
  it("greets by local time and shows the plan with the cleanest window marked", () => {
    renderSheet();
    const dialog = screen.getByRole("dialog", { name: "Keep the morning indoors" });
    expect(within(dialog).getByText(/good evening\./i)).toBeTruthy();
    expect(within(dialog).getByText(/written by gemini/i)).toBeTruthy();
    const walk = within(dialog).getByText("Walk to the park").closest("li")!;
    expect(within(walk).getByText("Cleanest window today")).toBeTruthy();
    expect(within(dialog).getByText("Fan filter")).toBeTruthy();
    expect(within(dialog).getByText("Metro")).toBeTruthy();
  });

  it("shares the whole plan on WhatsApp and copies it to the clipboard", async () => {
    const writeText = vi.fn(async () => {});
    const user = userEvent.setup();
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    renderSheet();

    const share = screen.getByRole("link", { name: /share on whatsapp/i });
    const text = decodeURIComponent(share.getAttribute("href")!.replace("https://wa.me/?text=", ""));
    expect(text).toContain("SaafSaans plan for today in Pune");
    expect(text).toContain("• 2 pm: Walk to the park.");
    expect(share.getAttribute("rel")).toContain("noopener");

    await user.click(screen.getByRole("button", { name: "Copy" }));
    expect(writeText).toHaveBeenCalledWith(text);
    expect(await screen.findByText("Plan copied to the clipboard.")).toBeTruthy();
  });

  it("hands over to the wizard to edit details and closes on request", async () => {
    const onEdit = vi.fn();
    const onClose = vi.fn();
    const user = userEvent.setup();
    renderSheet({ onEdit, onClose });
    await user.click(screen.getByRole("button", { name: /edit details/i }));
    expect(onEdit).toHaveBeenCalledOnce();
    await user.click(screen.getByRole("button", { name: "Close plan" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("names the rule-based fallback honestly", () => {
    renderSheet({ plan: { ...plan, source: "rules" } });
    expect(screen.getByText(/built from our rule set/i)).toBeTruthy();
  });
});
