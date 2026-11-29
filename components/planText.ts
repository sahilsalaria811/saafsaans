import type { Plan } from "@/lib/assistant";

/**
 * Hour of day (0 to 23) named at the start of a routine time such as "08:00 AM", "2 pm to 4 pm" or "14:30".
 * Returns null for times without a clock reading, such as "On waking" or "Commute".
 */
export function hourOf(time: string): number | null {
  const twelve = time.match(/\b(\d{1,2})(?::\d{2})?\s*([ap])\.?\s*m\b/i);
  if (twelve) {
    const h = Number(twelve[1]);
    if (h < 1 || h > 12) return null;
    return (h % 12) + (twelve[2].toLowerCase() === "p" ? 12 : 0);
  }
  const clock = time.match(/\b([01]?\d|2[0-3]):[0-5]\d\b/);
  return clock ? Number(clock[1]) : null;
}

/** A greeting for the local hour of the place being planned for, not the device clock. */
export function greetingFor(hour: number | null): string {
  if (hour === null || hour < 5) return "Hello";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/** The whole plan as plain text, for sharing in a message or copying. */
export function planToText(plan: Plan, placeName: string): string {
  const lines = [`SaafSaans plan for today in ${placeName}`, "", plan.headline, plan.riskSummary, "", "Your day"];
  for (const step of plan.routine) lines.push(`• ${step.time}: ${step.activity}. ${step.impact}`);
  if (plan.indoorHacks.length) {
    lines.push("", "Cleaner air indoors");
    for (const h of plan.indoorHacks) lines.push(`• ${h.title}: ${h.how}`);
  }
  if (plan.alternatives.length) {
    lines.push("", "Swap this for that");
    for (const a of plan.alternatives) lines.push(`• ${a.insteadOf} → ${a.tryThis}. ${a.impact}`);
  }
  if (plan.community.length) {
    lines.push("", "With your neighbours");
    for (const c of plan.community) lines.push(`• ${c.title}: ${c.how}`);
  }
  if (plan.caution) lines.push("", plan.caution);
  return lines.join("\n");
}
