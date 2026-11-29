"use client";

import { ArrowRight, House, Lightning, UsersThree, Warning } from "@phosphor-icons/react";
import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import type { ForecastHour, TimeWindow } from "@/lib/aqi";
import type { Plan } from "@/lib/plan";
import { hourOf } from "./planText";
import { EASE, LevelChip } from "./ui";

/** The direct effect of a step, as a small green tag under it. */
function Impact({ children }: { children: string }) {
  return (
    <p className="mt-2.5 inline-flex max-w-full items-start gap-1.5 rounded-field bg-accent-soft px-2.5 py-1.5 text-[0.82rem] leading-snug text-ink">
      <Lightning className="mt-0.5 size-3.5 shrink-0 text-accent" weight="fill" aria-hidden="true" />
      <span>
        <span className="sr-only">Impact: </span>
        {children}
      </span>
    </p>
  );
}

function Heading({ id, icon, children }: { id: string; icon: ReactNode; children: string }) {
  return (
    <h3 id={id} className="flex scroll-mt-4 items-center gap-2.5 text-lg font-semibold tracking-tight">
      <span className="grid size-8 place-items-center rounded-field bg-accent-soft text-accent" aria-hidden="true">
        {icon}
      </span>
      {children}
    </h3>
  );
}

/** The written plan: a timeline coloured by the forecast for each hour, then fixes, swaps and neighbour actions. */
export function PlanView({ plan, forecast, best }: { plan: Plan; forecast: ForecastHour[]; best: TimeWindow | null }) {
  const reduce = useReducedMotion();
  const item = (i: number) => ({
    initial: reduce ? false : ({ opacity: 0, y: 10 } as const),
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.35, delay: Math.min(i, 8) * 0.04, ease: EASE },
  });
  const levelAt = (hour: number | null) => (hour === null ? null : (forecast.find((h) => h.hour === hour)?.level ?? null));
  const inBest = (hour: number | null) => hour !== null && best !== null && hour >= best.startHour && hour < best.endHour;
  const last = plan.routine.length - 1;

  return (
    <div className="grid gap-10">
      <section aria-labelledby="plan-day">
        <Heading id="plan-day" icon={<Lightning className="size-4.5" weight="fill" />}>
          Your day, hour by hour
        </Heading>
        <ol className="mt-5">
          {plan.routine.map((step, i) => {
            const hour = hourOf(step.time);
            const level = levelAt(hour);
            const clean = inBest(hour);
            return (
              <motion.li key={`${step.time}-${i}`} {...item(i)} className="grid grid-cols-[4.75rem_1.25rem_minmax(0,1fr)] gap-x-3">
                <p className="tabular pt-3 text-right text-sm font-semibold leading-tight text-accent">{step.time}</p>
                <div className="relative flex justify-center" aria-hidden="true">
                  {level !== null ? (
                    <span
                      className="relative z-10 mt-4 size-3 rounded-full ring-4 ring-surface"
                      style={{ background: `var(--aqi-${level})` }}
                    />
                  ) : (
                    <span className="relative z-10 mt-4 size-3 rounded-full border-2 border-accent bg-surface ring-4 ring-surface" />
                  )}
                  {i < last && <span className="absolute bottom-0 top-4 w-px bg-line-strong" />}
                </div>
                <div className={`mb-3 min-w-0 rounded-card p-3 ${clean ? "bg-accent-soft/60 ring-1 ring-accent/25" : ""}`}>
                  {clean && <p className="mb-1 text-xs font-semibold text-accent">Cleanest window today</p>}
                  <p className="font-medium leading-snug">{step.activity}</p>
                  <p className="mt-1 text-sm leading-relaxed text-muted">{step.why}</p>
                  <Impact>{step.impact}</Impact>
                </div>
              </motion.li>
            );
          })}
        </ol>
        {forecast.length > 0 && (
          <p className="mt-1 flex items-center gap-1.5 pl-[6.75rem] text-xs text-muted">
            <LevelChip level={forecast[0].level} className="size-2" />
            Dots show the forecast AQI band for that hour.
          </p>
        )}
      </section>

      {plan.indoorHacks.length > 0 && (
        <section aria-labelledby="plan-home">
          <Heading id="plan-home" icon={<House className="size-4.5" />}>
            Cleaner air indoors
          </Heading>
          <ul className="mt-5 grid gap-3">
            {plan.indoorHacks.map((hack, i) => (
              <motion.li key={hack.title} {...item(i)} className="rounded-card border border-line bg-surface p-4">
                <p className="font-medium">{hack.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted">{hack.how}</p>
                <Impact>{hack.impact}</Impact>
              </motion.li>
            ))}
          </ul>
        </section>
      )}

      {plan.alternatives.length > 0 && (
        <section aria-labelledby="plan-swaps">
          <Heading id="plan-swaps" icon={<ArrowRight className="size-4.5" weight="bold" />}>
            Swap this for that
          </Heading>
          <ul className="mt-5 grid gap-3">
            {plan.alternatives.map((alt, i) => (
              <motion.li key={`${alt.insteadOf}-${i}`} {...item(i)} className="rounded-card border border-line bg-surface p-4">
                <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <span className="text-muted line-through decoration-1">{alt.insteadOf}</span>
                  <ArrowRight className="size-4 shrink-0 text-accent" weight="bold" aria-hidden="true" />
                  <span className="sr-only">try instead: </span>
                  <span className="font-medium">{alt.tryThis}</span>
                </p>
                <Impact>{alt.impact}</Impact>
              </motion.li>
            ))}
          </ul>
        </section>
      )}

      {plan.community.length > 0 && (
        <section aria-labelledby="plan-street">
          <Heading id="plan-street" icon={<UsersThree className="size-4.5" />}>
            With your neighbours
          </Heading>
          <ul className="mt-5 grid gap-4">
            {plan.community.map((c, i) => (
              <motion.li key={c.title} {...item(i)} className="border-l-2 border-accent/40 pl-4">
                <p className="font-medium">{c.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted">{c.how}</p>
                <Impact>{c.impact}</Impact>
              </motion.li>
            ))}
          </ul>
        </section>
      )}

      {plan.caution && (
        <p className="flex items-start gap-3 rounded-card border border-line bg-surface-2 p-4 text-sm leading-relaxed text-muted">
          <Warning className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          {plan.caution}
        </p>
      )}
    </div>
  );
}
