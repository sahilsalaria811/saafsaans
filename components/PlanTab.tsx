"use client";

import { ArrowRight, Bed, CalendarCheck, Sparkle, Sun, Warning } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { categoryFor, formatWindow, type TimeWindow } from "@/lib/aqi";
import type { Plan } from "@/lib/plan";
import { estimateDay, type Profile } from "@/lib/impact";
import { hourOf } from "./planText";
import { Reveal } from "./Section";
import { Button, LevelChip, Num } from "./ui";

/** Once written, the plan lives in the side panel; the page keeps this short card with what comes next. */
function PlanReady({ plan, nowHour, onView }: { plan: Plan; nowHour: number | null; onView: () => void }) {
  const ROWS = 4;
  const hours = plan.routine.map((step) => hourOf(step.time));
  // nowHour comes from the live reading, in the place's own timezone, not the device clock.
  const found = nowHour === null ? -1 : hours.findIndex((h) => h !== null && h >= nowHour);
  const dayOver = nowHour !== null && found === -1 && hours.some((h) => h !== null);
  const next = found === -1 ? 0 : found;
  // A window of four steps around the next one, so the card always shows the shape of the day.
  const start = Math.max(0, Math.min(next - 1, plan.routine.length - ROWS));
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

/** The reason to build a plan, and the button to build it, in one place. Updates with every answer. */
function TodayEstimate({
  placeName,
  profile,
  pm25,
  hasPlan,
  busy,
  onOpen,
  onView,
}: {
  placeName: string;
  profile: Profile;
  pm25: number;
  hasPlan: boolean;
  busy: boolean;
  onOpen: () => void;
  onView: () => void;
}) {
  const today = estimateDay(profile, pm25);
  const where = placeName === "Your location" ? "where you are" : `in ${placeName}`;
  return (
    <aside
      aria-label="Today's estimate for your household"
      className="flex h-full flex-col rounded-card bg-gradient-to-br from-forest via-[#07463a] to-[#0a5c48] p-6 text-white shadow-card sm:p-7"
    >
      <p className="text-sm text-white/70">If today goes as usual {where}, your household breathes</p>
      <p className="mt-3 flex items-baseline gap-2">
        <Num value={today.cigarettes} digits={1} className="text-6xl font-semibold leading-none tracking-tight" />
        <span className="text-sm text-white/75">cigarettes worth of smoke</span>
      </p>
      <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-white/15 pt-4 text-sm">
        <div>
          <dt className="text-white/65">PM2.5 inhaled</dt>
          <dd className="mt-0.5 text-xl font-semibold tracking-tight">
            <Num value={today.doseUg} /> <span className="text-xs font-normal text-white/65">µg</span>
          </dd>
        </div>
        <div>
          <dt className="text-white/65">Commute CO₂</dt>
          <dd className="mt-0.5 text-xl font-semibold tracking-tight">
            <Num value={today.co2Kg} digits={2} /> <span className="text-xs font-normal text-white/65">kg</span>
          </dd>
        </div>
      </dl>
      <p className="mt-5 text-sm leading-relaxed text-mint">
        {hasPlan
          ? "Your plan shows how to bring this down, step by step."
          : "A plan for today can bring this down. It takes four quick steps."}
      </p>
      <div className="flex-1" aria-hidden="true" />
      <button
        type="button"
        onClick={hasPlan ? onView : onOpen}
        disabled={busy}
        aria-haspopup="dialog"
        aria-busy={busy || undefined}
        className="mt-4 inline-flex min-h-13 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-white px-6 text-base font-semibold text-forest transition duration-200 hover:bg-mint active:scale-[0.98] disabled:cursor-wait disabled:opacity-80"
      >
        {busy ? (
          <span
            className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none"
            aria-hidden="true"
          />
        ) : (
          <Sparkle className="size-5" weight="fill" aria-hidden="true" />
        )}
        {busy ? "Writing your plan" : hasPlan ? "View my plan" : "Build my plan"}
      </button>
      {hasPlan ? (
        <button
          type="button"
          onClick={onOpen}
          aria-haspopup="dialog"
          className="mt-2 min-h-10 w-full cursor-pointer rounded-full text-center text-sm text-white/75 underline-offset-4 transition-colors duration-200 hover:text-white hover:underline"
        >
          Rebuild with new details
        </button>
      ) : (
        <p className="mt-2.5 text-center text-xs text-white/60">Written by Gemini in any of 7 languages</p>
      )}
    </aside>
  );
}

interface PreviewRow {
  key: string;
  time: string;
  title: string;
  note: string;
  icon: ReactNode;
  level: number | null;
  order: number;
}

/** A taste of the plan, built from today's real forecast, so it is clear what building one gives you. */
function PlanPreview({ best, worst, profile }: { best: TimeWindow | null; worst: TimeWindow | null; profile: Profile }) {
  const rows: PreviewRow[] = [];
  if (best) {
    rows.push({
      key: "best",
      time: formatWindow(best),
      title: profile.household.includes("children") ? "Outdoor play and the walk home" : "Step out, walk or exercise",
      note: `Cleanest air of the day, AQI ${best.aqi}`,
      icon: <Sun className="size-4.5" weight="bold" aria-hidden="true" />,
      level: categoryFor(best.aqi).level,
      order: best.startHour,
    });
  }
  if (worst) {
    rows.push({
      key: "worst",
      time: formatWindow(worst),
      title: "Stay in with the windows shut",
      note: `Most polluted hours, AQI ${worst.aqi}`,
      icon: <Warning className="size-4.5" weight="bold" aria-hidden="true" />,
      level: categoryFor(worst.aqi).level,
      order: worst.startHour,
    });
  }
  rows.sort((a, b) => a.order - b.order);
  rows.push({
    key: "night",
    time: "Before bed",
    title: profile.purifier ? "Purifier on in the bedroom" : "A fan-filter where you sleep",
    note: "Eight hours of cleaner breathing",
    icon: <Bed className="size-4.5" weight="bold" aria-hidden="true" />,
    level: null,
    order: 99,
  });

  return (
    <div className="flex h-full flex-col rounded-card border border-line bg-bg p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold">A preview of today&apos;s plan</p>
        <p className="text-xs text-muted">From the live forecast</p>
      </div>
      <ol className="mt-4 grid gap-2.5">
        {rows.map((r) => (
          <li key={r.key} className="flex items-center gap-4 rounded-field border border-line bg-surface p-3.5 last:opacity-70">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">{r.icon}</span>
            <span className="min-w-0 flex-1">
              <span className="block font-medium leading-snug">{r.title}</span>
              <span className="mt-0.5 flex items-center gap-1.5 text-sm text-muted">
                {r.level !== null && <LevelChip level={r.level} className="size-2" />}
                {r.note}
              </span>
            </span>
            <span className="tabular shrink-0 text-right text-sm font-medium text-accent">{r.time}</span>
          </li>
        ))}
      </ol>
      <p className="mt-auto pt-4 text-sm text-muted">
        Your full plan adds an hour-by-hour routine, cheap fixes indoors and swaps, each with the impact it has.
      </p>
    </div>
  );
}

/** Step 2 of the page: what today costs, a live preview of the plan and one button to start. The written plan opens in a side panel. */
export function PlanTab({
  placeName,
  pm25,
  bestWindow,
  worstWindow,
  nowHour,
  profile,
  plan,
  busy,
  onOpen,
  onView,
}: {
  placeName: string;
  pm25: number | null;
  bestWindow: TimeWindow | null;
  worstWindow: TimeWindow | null;
  nowHour: number | null;
  profile: Profile;
  plan: Plan | null;
  busy: boolean;
  onOpen: () => void;
  onView: () => void;
}) {
  return (
    <section id="plan" aria-labelledby="plan-title" className="border-y border-line bg-surface">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <Reveal className="max-w-3xl">
          <p className="eyebrow flex items-center gap-3 text-accent">
            <span className="tabular">02</span>
            <span className="h-px w-8 bg-current opacity-50" aria-hidden="true" />
            My plan
          </p>
          <h2 id="plan-title" className="mt-4 text-4xl font-semibold leading-[1.05] tracking-[-0.035em] text-balance sm:text-5xl">
            A day built around <span className="accent-word">your air</span>
          </h2>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
            The air changes hour by hour. Tell us a little about your household and Gemini plans today around the live readings, so your
            family breathes less of the worst of it.
          </p>
        </Reveal>

        {/* Two equal-height columns: what a plan looks like, and why and where to build one. */}
        <Reveal delay={0.06} className="mt-10 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:items-stretch lg:gap-8">
          {plan ? (
            <PlanReady plan={plan} nowHour={nowHour} onView={onView} />
          ) : (
            <PlanPreview best={bestWindow} worst={worstWindow} profile={profile} />
          )}
          {pm25 !== null ? (
            <TodayEstimate
              placeName={placeName}
              profile={profile}
              pm25={pm25}
              hasPlan={plan !== null}
              busy={busy}
              onOpen={onOpen}
              onView={onView}
            />
          ) : (
            <Button onClick={onOpen} busy={busy} className="min-h-13 self-start px-7 text-base">
              <Sparkle className="size-5" weight="fill" aria-hidden="true" />
              Build my plan
            </Button>
          )}
        </Reveal>
      </div>
    </section>
  );
}
