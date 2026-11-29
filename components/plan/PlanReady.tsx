import { ArrowRight, CalendarCheck } from "@phosphor-icons/react";
import type { Plan } from "@/lib/plan";
import { nextStep, windowStart } from "./schedule";

const ROWS = 4;

/** Once written, the plan lives in the side panel; the page keeps this short card with what comes next. */
export function PlanReady({ plan, nowHour, onView }: { plan: Plan; nowHour: number | null; onView: () => void }) {
  // nowHour comes from the live reading, in the place's own timezone, not the device clock.
  const { next, dayOver } = nextStep(plan.routine, nowHour);
  const start = windowStart(next, plan.routine.length, ROWS);
  const shown = plan.routine.slice(start, start + ROWS).map((step, i) => ({ step, index: start + i }));
  return (
    <div className="flex h-full flex-col rounded-card border border-accent/30 bg-accent-soft/50 p-5 sm:p-6">
      <p className="inline-flex items-center gap-2 text-sm font-semibold text-accent">
        <CalendarCheck className="size-5" weight="fill" aria-hidden="true" />
        Your plan for today is ready
      </p>
      <p className="mt-2 text-xl font-semibold leading-snug tracking-tight text-balance">{plan.headline}</p>
      <ol className="mt-4 grid gap-2">
        {shown.map(({ step, index }) => (
          <li
            key={`${step.time}-${index}`}
            className={`flex items-center gap-3.5 rounded-field border bg-surface px-3.5 py-3 ${index === next ? "border-accent/40 shadow-soft" : "border-line"} ${index < next ? "opacity-55" : ""}`}
          >
            <span className="tabular min-w-[4.75rem] shrink-0 whitespace-nowrap text-sm font-semibold text-accent">{step.time}</span>
            <span className="min-w-0 flex-1 text-[0.95rem] font-medium leading-snug">{step.activity}</span>
            {index === next && (
              <span className="shrink-0 rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-accent-ink">
                {dayOver ? "Tomorrow" : "Next"}
              </span>
            )}
          </li>
        ))}
      </ol>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-4">
        <p className="text-sm text-muted">
          {plan.routine.length} steps, {plan.indoorHacks.length} fixes indoors and {plan.alternatives.length} swaps
        </p>
        <button
          type="button"
          onClick={onView}
          aria-haspopup="dialog"
          className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-accent transition-colors duration-200 hover:bg-accent-soft"
        >
          See the whole plan
          <ArrowRight className="size-4" weight="bold" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
