"use client";

import { Sparkle } from "@phosphor-icons/react";
import type { TimeWindow } from "@/lib/aqi";
import type { Profile } from "@/lib/impact";
import type { Plan } from "@/lib/plan";
import { PlanPreview } from "./plan/PlanPreview";
import { PlanReady } from "./plan/PlanReady";
import { TodayEstimate } from "./plan/TodayEstimate";
import { Reveal } from "./Section";
import { Button } from "./ui";

/** Section 02: what today costs, a live preview of the plan and one button to start. The written plan opens in a side panel. */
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
  const where = placeName === "Your location" ? "where you are" : `in ${placeName}`;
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
          {pm25 === null ? (
            <Button onClick={onOpen} busy={busy} className="min-h-13 self-start px-7 text-base">
              <Sparkle className="size-5" weight="fill" aria-hidden="true" />
              Build my plan
            </Button>
          ) : (
            <TodayEstimate
              where={where}
              profile={profile}
              pm25={pm25}
              hasPlan={plan !== null}
              busy={busy}
              onOpen={onOpen}
              onView={onView}
            />
          )}
        </Reveal>
      </div>
    </section>
  );
}
