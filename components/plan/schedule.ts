/**
 * @fileoverview Pure scheduling rules for the plan cards: which step comes next at the place's local hour,
 * which steps to show around it, and the preview rows built from the live forecast.
 */
import { categoryFor, formatWindow, type TimeWindow } from "@/lib/aqi";
import type { Profile } from "@/lib/impact";
import type { RoutineItem } from "@/lib/plan";
import { hourOf } from "../planText";

/** The next step at `nowHour`, and whether the day's steps are all behind us (so the first one is tomorrow's). */
export function nextStep(routine: readonly RoutineItem[], nowHour: number | null): { next: number; dayOver: boolean } {
  const hours = routine.map((step) => hourOf(step.time));
  const found = nowHour === null ? -1 : hours.findIndex((h) => h !== null && h >= nowHour);
  const dayOver = nowHour !== null && found === -1 && hours.some((h) => h !== null);
  return { next: Math.max(0, found), dayOver };
}

/** Index of the first step to show, so a window of `rows` steps sits around the next one. */
export function windowStart(next: number, total: number, rows: number): number {
  return Math.max(0, Math.min(next - 1, total - rows));
}

/** One row of the plan preview. `kind` picks its icon. */
export interface PreviewRow {
  kind: "best" | "worst" | "night";
  time: string;
  title: string;
  note: string;
  level: number | null;
}

/** The preview: the cleanest and dirtiest windows in time order, then bedtime. Tailored to children and a purifier. */
export function previewRows(best: TimeWindow | null, worst: TimeWindow | null, profile: Profile): PreviewRow[] {
  const timed: { order: number; row: PreviewRow }[] = [];
  if (best) {
    timed.push({
      order: best.startHour,
      row: {
        kind: "best",
        time: formatWindow(best),
        title: profile.household.includes("children") ? "Outdoor play and the walk home" : "Step out, walk or exercise",
        note: `Cleanest air of the day, AQI ${best.aqi}`,
        level: categoryFor(best.aqi).level,
      },
    });
  }
  if (worst) {
    timed.push({
      order: worst.startHour,
      row: {
        kind: "worst",
        time: formatWindow(worst),
        title: "Stay in with the windows shut",
        note: `Most polluted hours, AQI ${worst.aqi}`,
        level: categoryFor(worst.aqi).level,
      },
    });
  }
  const night: PreviewRow = {
    kind: "night",
    time: "Before bed",
    title: profile.purifier ? "Purifier on in the bedroom" : "A fan-filter where you sleep",
    note: "Eight hours of cleaner breathing",
    level: null,
  };
  return [...timed.sort((a, b) => a.order - b.order).map((t) => t.row), night];
}
