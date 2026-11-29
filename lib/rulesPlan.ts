/**
 * @fileoverview The deterministic plan used when Gemini is not configured or fails, so the app always answers.
 * Built from the same live readings and impact model as the AI plan.
 */
import { POLLUTANT_LABELS, formatWindow } from "./aqi";
import { COMMUTE_MODES, describeEffect, suggestSwaps, type SwapEffect } from "./impact";
import type { AssistantContext, Plan, RoutineItem } from "./plan";

/** AQI band (0 to 5) from which windows stay shut in the morning. */
const SHUT_WINDOWS_LEVEL = 3;
/** AQI band from which only essential trips are advised, even in the cleanest window. */
const ESSENTIAL_ONLY_LEVEL = 4;

/** The computed effect of swap `id` as a sentence, or `fallback` when that swap does not apply to the household. */
function effectOf(swaps: SwapEffect[], id: string, fallback: string): string {
  const swap = swaps.find((s) => s.id === id);
  if (!swap) return fallback;
  const sentence = describeEffect(swap);
  return `${sentence.charAt(0).toUpperCase()}${sentence.slice(1)}.`;
}

/** The hour-by-hour routine, anchored to the day's cleanest and dirtiest windows. */
function routineFor(ctx: AssistantContext, effect: (id: string, fallback: string) => string): RoutineItem[] {
  const { air, profile } = ctx;
  const level = air.category.level;
  const commuting = profile.commuteMode !== "wfh";
  const morningShut = level >= SHUT_WINDOWS_LEVEL;
  const routine: RoutineItem[] = [
    {
      time: "On waking",
      activity: morningShut ? "Keep windows shut and wet-mop floors" : "Air the house for 15 minutes",
      why: morningShut ? "Early winter air traps overnight smoke near the ground." : "Outdoor air is clean enough to flush indoor fumes.",
      impact: effect("windows", "Wet mopping removes settled dust that sweeping would lift back into the air."),
    },
    {
      time: formatWindow(air.bestWindow),
      activity: level >= ESSENTIAL_ONLY_LEVEL ? "Do only essential errands, masked" : "Schedule walks, play and exercise here",
      why: `This is today's cleanest two-hour window (AQI near ${air.bestWindow?.aqi ?? air.aqi}).`,
      impact: "Hard breathing pulls in up to five times more air, so timing exercise matters more than anything else you do outside.",
    },
  ];
  if (commuting) {
    routine.push({
      time: "Commute",
      activity: COMMUTE_MODES[profile.commuteMode].open ? "Wear a fitted N95 and avoid arterial roads" : "Keep the cabin on recirculation",
      why: "Roadside air is the dirtiest air of your day.",
      impact: effect("mask", "Recirculation keeps most roadside particles out of the cabin."),
    });
  }
  routine.push(
    {
      time: "Cooking",
      activity: "Run the exhaust fan or open the kitchen window only while cooking",
      why: "Frying and tadka release their own fine particles indoors.",
      impact: effect("cook_induction", "Venting at the stove stops smoke from spreading to bedrooms."),
    },
    {
      time: formatWindow(air.worstWindow),
      activity:
        profile.household.length > 0 ? "Keep children, elders and anyone with breathing trouble indoors" : "Stay indoors if you can",
      why: `Pollution peaks around this time (AQI near ${air.worstWindow?.aqi ?? air.aqi}).`,
      impact: effect("exercise_indoor", "Skipping the peak avoids the highest dose of the day."),
    },
    {
      time: "Bedtime",
      activity: profile.purifier
        ? "Run the purifier in the bedroom with the door shut"
        : "Sleep in the room farthest from the road, door shut",
      why: "You spend a third of the day asleep in one room.",
      impact: effect("purifier", "A closed, filtered bedroom gives your lungs eight hours of recovery."),
    },
  );
  return routine;
}

/** A complete plan from rules alone, in the same shape Gemini returns. */
export function rulesPlan(ctx: AssistantContext): Plan {
  const { air, profile, place } = ctx;
  const swaps = suggestSwaps(profile, air.pollutants.pm2_5 ?? 0);
  const effect = (id: string, fallback: string) => effectOf(swaps, id, fallback);
  const commuting = profile.commuteMode !== "wfh";

  return {
    headline: `${air.category.label} air in ${place.name} today: here is a calmer way through it`,
    riskSummary: `AQI is ${air.aqi} on the India NAQI scale, driven by ${POLLUTANT_LABELS[air.dominant]}. ${air.category.advice}`,
    routine: routineFor(ctx, effect),
    indoorHacks: [
      {
        title: "Build a fan-filter",
        how: "Strap a HEPA or MERV-13 filter to the back of a box or pedestal fan and run it in the bedroom.",
        impact: effect("purifier", "Cuts indoor particles in one room for a fraction of a purifier's price."),
      },
      {
        title: "Seal the leaks",
        how: "Use tape, door sweeps or a rolled towel on window and door gaps during peak hours.",
        impact: effect("windows", "Less outdoor smoke leaks inside."),
      },
      {
        title: "Wet-mop, do not sweep",
        how: "Mop with a damp cloth daily and dust with a wet rag.",
        impact: "Sweeping re-suspends settled dust that you then breathe for hours.",
      },
      {
        title: "No incense, coils or candles",
        how: "Skip agarbatti, mosquito coils and candles on smog days.",
        impact: "One coil can release as much fine particulate as dozens of cigarettes in a closed room.",
      },
    ],
    alternatives: [
      {
        insteadOf: commuting ? COMMUTE_MODES[profile.commuteMode].label : "Short car trips",
        tryThis: "Metro, bus or a shared ride",
        impact: effect("commute_metro", "Fewer tailpipes on the road for everyone on your route."),
      },
      {
        insteadOf: "Burning leaves or waste",
        tryThis: "Compost or hand it to municipal collection",
        impact: "Open burning is a major local source of winter PM2.5 and hits your own lane first.",
      },
      {
        insteadOf: "A wood or coal fire for warmth",
        tryThis: "Layered clothing or an electric heater",
        impact: "Removes the largest smoke source inside a home.",
      },
    ],
    community: [
      {
        title: "Start a carpool or walking-bus group",
        how: "Pool school and office runs with three neighbours.",
        impact: effect("commute_carpool", "Each shared car takes two or three vehicles off the peak-hour road."),
      },
      {
        title: "Stop waste burning in the lane",
        how: "Agree a no-burning rule and give security guards a heater.",
        impact: "Removes smoke at breathing height for the whole street.",
      },
    ],
    caution: "See a doctor for breathlessness, chest tightness or wheezing. These are estimates to guide choices, not medical advice.",
    source: "rules",
  };
}
