import { describe, expect, it } from "vitest";
import { greetingFor, hourOf, planToText } from "@/components/planText";
import type { Plan } from "@/lib/assistant";

describe("hourOf", () => {
  it("reads 12-hour times in the forms the model writes", () => {
    expect(hourOf("08:00 AM")).toBe(8);
    expect(hourOf("2 pm to 4 pm")).toBe(14);
    expect(hourOf("12 pm")).toBe(12);
    expect(hourOf("12:30 a.m.")).toBe(0);
    expect(hourOf("9pm")).toBe(21);
  });

  it("reads 24-hour clock times", () => {
    expect(hourOf("14:30")).toBe(14);
    expect(hourOf("07:15 school run")).toBe(7);
  });

  it("returns null when there is no clock reading", () => {
    expect(hourOf("On waking")).toBeNull();
    expect(hourOf("Commute")).toBeNull();
    expect(hourOf("13 pm")).toBeNull();
  });
});

describe("planToText", () => {
  const plan: Plan = {
    headline: "Keep the morning indoors",
    riskSummary: "Very poor air until afternoon.",
    routine: [{ time: "2 pm", activity: "Walk", why: "Cleanest hours", impact: "Less PM2.5 inhaled" }],
    indoorHacks: [{ title: "Fan filter", how: "Strap a filter to a fan", impact: "Cleaner bedroom" }],
    alternatives: [{ insteadOf: "Scooter", tryThis: "Metro", impact: "Half the exposure" }],
    community: [],
    caution: "Not medical advice.",
    source: "rules",
  };

  it("lists every section that has content, in reading order", () => {
    const text = planToText(plan, "Delhi");
    expect(text.startsWith("SaafSaans plan for today in Delhi")).toBe(true);
    expect(text).toContain("• 2 pm: Walk. Less PM2.5 inhaled");
    expect(text).toContain("• Scooter → Metro. Half the exposure");
    expect(text).not.toContain("With your neighbours");
    expect(text.indexOf("Your day")).toBeLessThan(text.indexOf("Cleaner air indoors"));
  });
});

describe("greetingFor", () => {
  it("follows the local hour", () => {
    expect(greetingFor(7)).toBe("Good morning");
    expect(greetingFor(12)).toBe("Good afternoon");
    expect(greetingFor(21)).toBe("Good evening");
    expect(greetingFor(2)).toBe("Hello");
    expect(greetingFor(null)).toBe("Hello");
  });
});
