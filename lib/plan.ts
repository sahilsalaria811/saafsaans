/**
 * @fileoverview The plan's shape and the guards applied to model output before anything reaches the page.
 */
import type { AirReport } from "./air";
import type { Profile } from "./impact";
import { cleanText, type Language, type Place } from "./validate";

/** One step of the day: when, what to do, why, and its direct effect. */
export interface RoutineItem {
  time: string;
  activity: string;
  why: string;
  impact: string;
}

/** An indoor fix or a neighbourhood action, with how to do it and its effect. */
export interface Hack {
  title: string;
  how: string;
  impact: string;
}

/** A swap: the current habit, the cleaner choice, and the effect of switching. */
export interface Alternative {
  insteadOf: string;
  tryThis: string;
  impact: string;
}

/** The day plan shown in the side panel. `source` says whether Gemini or the rule set wrote it. */
export interface Plan {
  headline: string;
  riskSummary: string;
  routine: RoutineItem[];
  indoorHacks: Hack[];
  alternatives: Alternative[];
  community: Hack[];
  caution: string;
  source: "gemini" | "rules";
}

/** Everything a plan or an answer is grounded in. */
export interface AssistantContext {
  place: Place;
  profile: Profile;
  language: Language;
  air: AirReport;
}

/** Model text in the house style: dashes used as punctuation become commas, ranges become "to". */
export function humanize(text: string): string {
  return text
    .replace(/(\d)\s*[–—]\s*(\d)/g, "$1 to $2")
    .replace(/\s*[–—]\s*/g, ", ")
    .replace(/,\s*([,.;:!?])/g, "$1");
}

const clip = (value: unknown, max: number) => humanize(cleanText(value, max));

/** Keep at most `max` items that have every key, each value cleaned and clipped. */
function sanitizeList<T extends Record<string, string>>(value: unknown, keys: (keyof T)[], max: number): T[] {
  if (!Array.isArray(value)) return [];
  return value
    .slice(0, max)
    .map((item) => Object.fromEntries(keys.map((k) => [k, clip((item as Record<string, unknown>)?.[k as string], 320)])) as T)
    .filter((item) => keys.every((k) => item[k]));
}

/** Parse and bound model output so the UI never renders malformed or oversized content. */
export function sanitizePlan(raw: unknown): Omit<Plan, "source"> | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const plan = {
    headline: clip(r.headline, 140),
    riskSummary: clip(r.riskSummary, 420),
    routine: sanitizeList<RoutineItem & Record<string, string>>(r.routine, ["time", "activity", "why", "impact"], 7),
    indoorHacks: sanitizeList<Hack & Record<string, string>>(r.indoorHacks, ["title", "how", "impact"], 5),
    alternatives: sanitizeList<Alternative & Record<string, string>>(r.alternatives, ["insteadOf", "tryThis", "impact"], 5),
    community: sanitizeList<Hack & Record<string, string>>(r.community, ["title", "how", "impact"], 3),
    caution: clip(r.caution, 320),
  };
  if (!plan.headline || plan.routine.length < 2 || plan.indoorHacks.length < 1) return null;
  return plan;
}
