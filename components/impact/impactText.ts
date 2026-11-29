/**
 * @fileoverview Wording and ratios for the impact lab, kept pure so every branch is unit tested.
 */
import type { SwapEffect } from "@/lib/impact";
import type { CityPledges } from "@/lib/pledges";

/** "1 change", "3 changes". */
export function countOf(n: number, word: string): string {
  return `${n} ${n === 1 ? word : `${word}s`}`;
}

/** Short effect tags for a swap card, so the saving is the first thing the eye lands on. */
export function effectTags(swap: SwapEffect): string[] {
  const tags: string[] = [];
  if (swap.doseCutPct > 0) tags.push(`${swap.doseCutPct}% less PM2.5`);
  if (swap.co2SavedKg > 0) tags.push(`${swap.co2SavedKg} kg less CO₂ a day`);
  return tags.length > 0 ? tags : ["Cleaner air for the street"];
}

/** Lead-in above the headline percentage. With nothing ticked, it shows the ceiling of every change together. */
export function resultLead(picked: number, available: number): string {
  return picked === 0 ? `Make all ${available} changes and you could breathe in` : `With ${countOf(picked, "change")}, you breathe in`;
}

/** Bar length for the "after" dose relative to "before", kept visible even when the cut is near total. */
export function doseRatio(afterUg: number, beforeUg: number): number {
  return beforeUg > 0 ? Math.max(0.02, Math.min(1, afterUg / beforeUg)) : 1;
}

/** The pledge button's label for its three states. */
export function pledgeLabel({ pledged, picked }: { pledged: boolean; picked: number }): string {
  if (pledged) return "Pledged, thank you";
  if (picked === 0) return "Tick a change to pledge";
  return `Pledge ${countOf(picked, "change")}`;
}

/** The line above the pledge button: the city's count, and the season's CO₂ saving when there is one. */
export function pledgeSummary(pledges: CityPledges | null, city: string, co2SeasonKg: number): string {
  const count =
    pledges && pledges.households > 0
      ? `${countOf(pledges.households, "household")} in ${city} pledged so far.`
      : `Be the first household in ${city} to pledge.`;
  return co2SeasonKg > 0 ? `${count} Your changes keep ${co2SeasonKg} kg of CO₂ out of the air this smog season.` : count;
}
