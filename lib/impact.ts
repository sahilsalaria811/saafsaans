/**
 * Transparent, deterministic impact model shared by the server and the browser.
 * It turns lifestyle choices into numbers a family can act on:
 *   - PM2.5 actually inhaled per day (µg) and a "cigarettes per day" equivalent
 *   - CO₂ emitted by the daily commute (kg)
 * All factors are rounded approximations from published ranges. See README, "Impact model".
 */

export type CommuteMode = "car" | "carpool" | "ev" | "two_wheeler" | "auto" | "bus" | "metro" | "walk_cycle" | "wfh";
/** Cooking fuels the model knows, from cleanest to smokiest. */
export type CookingFuel = "induction" | "lpg" | "kerosene" | "biomass";
/** Household members who need extra care in smog. */
export type HouseholdFlag = "children" | "elderly" | "respiratory" | "heart" | "pregnant";

/** The household answers the plan and the impact model use. */
export interface Profile {
  household: HouseholdFlag[];
  commuteMode: CommuteMode;
  /** Round trip per day, km. */
  commuteKm: number;
  /** Round trip per day, minutes. */
  commuteMinutes: number;
  cookingFuel: CookingFuel;
  purifier: boolean;
  mask: boolean;
  windowsClosed: boolean;
  exerciseIndoor: boolean;
  outdoorExerciseMin: number;
  notes: string;
}

interface ModeFactors {
  label: string;
  /** g CO₂ per passenger-km. */
  co2: number;
  /** In-transit PM2.5 relative to ambient. */
  exposure: number;
  /** m³ of air breathed per hour. */
  breath: number;
  /** Open to roadside air, so a mask helps. */
  open: boolean;
}

/** Exposure and CO₂ factors per commute mode. */
export const COMMUTE_MODES: Record<CommuteMode, ModeFactors> = {
  car: { label: "Car, petrol or diesel", co2: 170, exposure: 0.6, breath: 0.6, open: false },
  carpool: { label: "Carpool", co2: 85, exposure: 0.6, breath: 0.6, open: false },
  ev: { label: "Electric car", co2: 60, exposure: 0.6, breath: 0.6, open: false },
  two_wheeler: { label: "Scooter or motorbike", co2: 45, exposure: 1.3, breath: 0.8, open: true },
  auto: { label: "Auto-rickshaw", co2: 70, exposure: 1.2, breath: 0.6, open: true },
  bus: { label: "Bus", co2: 30, exposure: 0.9, breath: 0.6, open: true },
  metro: { label: "Metro or train", co2: 20, exposure: 0.5, breath: 0.6, open: false },
  walk_cycle: { label: "Walk or cycle", co2: 0, exposure: 1.1, breath: 1.5, open: true },
  wfh: { label: "Home today", co2: 0, exposure: 0, breath: 0, open: false },
};

/** extra: added PM2.5 (µg/m³) near the stove while cooking. */
export const COOKING_FUELS: Record<CookingFuel, { label: string; extra: number }> = {
  induction: { label: "Induction or electric", extra: 5 },
  lpg: { label: "LPG or piped gas", extra: 25 },
  kerosene: { label: "Kerosene", extra: 150 },
  biomass: { label: "Wood, dung or coal", extra: 300 },
};

/** Shared factors of the exposure model: breathing rates, indoor ratios, mask and purifier effects, the cigarette equivalent. */
export const MODEL = {
  restBreath: 0.5,
  exerciseBreath: 2.5,
  cookingBreath: 0.6,
  cookingHours: 1.5,
  /** Indoor/outdoor PM2.5 ratio with windows open. */
  infiltrationOpen: 0.7,
  /** Windows shut and gaps sealed. */
  infiltrationClosed: 0.5,
  /** HEPA purifier or DIY fan-filter in the room you sit and sleep in. */
  purifierFactor: 0.4,
  /** Well-fitted N95 in real-world use. */
  maskFactor: 0.3,
  /** 22 µg/m³ over 24 hours is roughly one cigarette (Berkeley Earth). */
  cigarettePm: 22,
  /** Days in a typical north-Indian smog season. */
  seasonDays: 90,
} as const;

/** A typical household, used until the visitor answers. */
export const DEFAULT_PROFILE: Profile = {
  household: [],
  commuteMode: "two_wheeler",
  commuteKm: 16,
  commuteMinutes: 60,
  cookingFuel: "lpg",
  purifier: false,
  mask: false,
  windowsClosed: false,
  exerciseIndoor: false,
  outdoorExerciseMin: 30,
  notes: "",
};

const round = (n: number, digits = 0) => Math.round(n * 10 ** digits) / 10 ** digits;

/** A day's estimated inhaled PM2.5, cigarette equivalent and commute CO₂. */
export interface DayEstimate {
  doseUg: number;
  cigarettes: number;
  co2Kg: number;
  breakdown: { commute: number; exercise: number; cooking: number; indoor: number };
}

/** Estimate one day's inhaled PM2.5 dose and commute CO₂ at a given ambient PM2.5 (µg/m³). */
export function estimateDay(profile: Profile, pm25: number): DayEstimate {
  const mode = COMMUTE_MODES[profile.commuteMode] ?? COMMUTE_MODES.wfh;
  const fuel = COOKING_FUELS[profile.cookingFuel] ?? COOKING_FUELS.lpg;
  const ambient = Math.max(0, Number(pm25) || 0);

  const commuteH = profile.commuteMode === "wfh" ? 0 : Math.max(0, profile.commuteMinutes) / 60;
  const exerciseH = Math.max(0, profile.outdoorExerciseMin) / 60;
  const indoorRestH = Math.max(0, 24 - commuteH - exerciseH);

  const indoorPm =
    ambient * (profile.windowsClosed ? MODEL.infiltrationClosed : MODEL.infiltrationOpen) * (profile.purifier ? MODEL.purifierFactor : 1);
  const maskOnCommute = profile.mask && mode.open ? MODEL.maskFactor : 1;

  const breakdown = {
    commute: ambient * mode.exposure * maskOnCommute * mode.breath * commuteH,
    exercise: (profile.exerciseIndoor ? indoorPm : ambient) * MODEL.exerciseBreath * exerciseH,
    cooking: fuel.extra * MODEL.cookingBreath * MODEL.cookingHours,
    indoor: indoorPm * MODEL.restBreath * indoorRestH,
  };
  const doseUg = breakdown.commute + breakdown.exercise + breakdown.cooking + breakdown.indoor;
  const airM3 = mode.breath * commuteH + MODEL.exerciseBreath * exerciseH + MODEL.restBreath * indoorRestH;
  const averagePm = airM3 > 0 ? doseUg / airM3 : 0;

  return {
    doseUg: round(doseUg),
    cigarettes: round(averagePm / MODEL.cigarettePm, 1),
    co2Kg: round((mode.co2 * Math.max(0, profile.commuteKm)) / 1000, 2),
    breakdown: {
      commute: round(breakdown.commute),
      exercise: round(breakdown.exercise),
      cooking: round(breakdown.cooking),
      indoor: round(breakdown.indoor),
    },
  };
}

/** A change the household could make, and how it alters the profile. */
export interface Swap {
  id: string;
  label: string;
  when: (p: Profile) => boolean;
  apply: (p: Profile) => Profile;
}

/** Candidate changes. `when` decides relevance, `apply` returns the changed profile. */
const SWAPS: readonly Swap[] = [
  {
    id: "commute_metro",
    label: "Take the metro or bus instead of a private vehicle",
    when: (p) => ["car", "two_wheeler", "auto"].includes(p.commuteMode),
    apply: (p) => ({ ...p, commuteMode: "metro" }),
  },
  {
    id: "commute_carpool",
    label: "Share the car ride with a colleague or neighbour",
    when: (p) => p.commuteMode === "car",
    apply: (p) => ({ ...p, commuteMode: "carpool" }),
  },
  {
    id: "mask",
    label: "Wear a well-fitted N95 on the commute",
    when: (p) => !p.mask && COMMUTE_MODES[p.commuteMode].open,
    apply: (p) => ({ ...p, mask: true }),
  },
  {
    id: "exercise_indoor",
    label: "Move today's workout or play time indoors",
    when: (p) => !p.exerciseIndoor && p.outdoorExerciseMin > 0,
    apply: (p) => ({ ...p, exerciseIndoor: true }),
  },
  {
    id: "windows",
    label: "Shut windows in peak hours and seal door gaps",
    when: (p) => !p.windowsClosed,
    apply: (p) => ({ ...p, windowsClosed: true }),
  },
  {
    id: "purifier",
    label: "Run a HEPA purifier or DIY fan-filter where you sleep",
    when: (p) => !p.purifier,
    apply: (p) => ({ ...p, purifier: true }),
  },
  {
    id: "cook_clean",
    label: "Switch from solid fuel or kerosene to LPG",
    when: (p) => p.cookingFuel === "biomass" || p.cookingFuel === "kerosene",
    apply: (p) => ({ ...p, cookingFuel: "lpg" }),
  },
  {
    id: "cook_induction",
    label: "Cook on induction instead of gas",
    when: (p) => p.cookingFuel === "lpg",
    apply: (p) => ({ ...p, cookingFuel: "induction" }),
  },
];

/** Every swap's id, for validating pledges. */
export const SWAP_IDS = SWAPS.map((s) => s.id);

/** Apply a set of swap ids to a profile in a stable order. */
export function applySwaps(profile: Profile, ids: readonly string[]): Profile {
  const wanted = new Set(ids);
  return SWAPS.filter((s) => wanted.has(s.id)).reduce((p, s) => (s.when(p) ? s.apply(p) : p), profile);
}

/** The day before and after a set of swaps, with the savings. */
export interface Comparison {
  before: DayEstimate;
  after: DayEstimate;
  doseCutUg: number;
  doseCutPct: number;
  cigarettesAvoided: number;
  co2SavedKg: number;
  co2SavedSeasonKg: number;
}

/** Before and after for a set of swaps. */
export function compare(profile: Profile, ids: readonly string[], pm25: number): Comparison {
  const before = estimateDay(profile, pm25);
  const after = estimateDay(applySwaps(profile, ids), pm25);
  const doseCutUg = before.doseUg - after.doseUg;
  const co2SavedKg = round(before.co2Kg - after.co2Kg, 2);
  return {
    before,
    after,
    doseCutUg,
    doseCutPct: before.doseUg > 0 ? round((doseCutUg / before.doseUg) * 100) : 0,
    cigarettesAvoided: round(before.cigarettes - after.cigarettes, 1),
    co2SavedKg,
    co2SavedSeasonKg: round(co2SavedKg * MODEL.seasonDays),
  };
}

/** The effect of one swap on its own. */
export interface SwapEffect {
  id: string;
  label: string;
  doseCutPct: number;
  doseCutUg: number;
  co2SavedKg: number;
}

/** Relevant swaps for this household, each with its own effect, biggest first. */
export function suggestSwaps(profile: Profile, pm25: number): SwapEffect[] {
  return SWAPS.filter((s) => s.when(profile))
    .map((s) => {
      const c = compare(profile, [s.id], pm25);
      return { id: s.id, label: s.label, doseCutPct: c.doseCutPct, doseCutUg: c.doseCutUg, co2SavedKg: c.co2SavedKg };
    })
    .sort((a, b) => b.doseCutPct - a.doseCutPct || b.co2SavedKg - a.co2SavedKg);
}

/** One plain sentence describing a swap's effect. */
export function describeEffect({ doseCutPct, co2SavedKg }: Pick<SwapEffect, "doseCutPct" | "co2SavedKg">): string {
  const parts: string[] = [];
  if (doseCutPct > 0) parts.push(`about ${doseCutPct}% less PM2.5 inhaled per day`);
  if (doseCutPct < 0) parts.push(`about ${-doseCutPct}% more PM2.5 inhaled per day`);
  if (co2SavedKg > 0) parts.push(`${co2SavedKg} kg less CO₂ per day`);
  if (co2SavedKg < 0) parts.push(`${-co2SavedKg} kg more CO₂ per day`);
  return parts.length ? parts.join(" and ") : "little change for you today, but cleaner air for the street";
}
