"use client";

import { ArrowRight, ChartLineDown, ClockCountdown, Sparkle } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { Reveal } from "./Section";

interface Action {
  key: string;
  n: string;
  icon: ReactNode;
  title: string;
  body: string;
  cta: string;
}

const ACTIONS: Action[] = [
  {
    key: "forecast",
    n: "01",
    icon: <ClockCountdown className="size-6" aria-hidden="true" />,
    title: "Find the cleanest hours",
    body: "See the next 24 hours and the best two-hour window for the school run or a walk.",
    cta: "See the forecast",
  },
  {
    key: "plan",
    n: "02",
    icon: <Sparkle className="size-6" weight="fill" aria-hidden="true" />,
    title: "Get a plan for your family",
    body: "Answer four quick questions. Gemini writes today's routine around the live air.",
    cta: "Build my plan",
  },
  {
    key: "impact",
    n: "03",
    icon: <ChartLineDown className="size-6" aria-hidden="true" />,
    title: "See what each change saves",
    body: "Tick a swap and watch the PM2.5 you breathe and your commute CO₂ fall.",
    cta: "Try the impact lab",
  },
];

/** Three clear entry points into the page's tools. The whole card is the button. */
export function Steps({ onPlan }: { onPlan: () => void }) {
  const go = (key: string) => {
    if (key === "plan") return onPlan();
    document.getElementById(key)?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  return (
    <section aria-labelledby="actions-title" className="mx-auto max-w-6xl px-4 pt-14 sm:px-6 sm:pt-16">
      <h2 id="actions-title" className="sr-only">
        What would you like to do?
      </h2>
      <ul className="grid gap-4 md:grid-cols-3">
        {ACTIONS.map((a, i) => (
          <Reveal key={a.key} as="li" delay={i * 0.06}>
            <button
              type="button"
              onClick={() => go(a.key)}
              aria-haspopup={a.key === "plan" ? "dialog" : undefined}
              className="group relative isolate flex h-full w-full cursor-pointer flex-col overflow-hidden rounded-card border border-line bg-surface p-6 text-left shadow-soft transition duration-300 hover:-translate-y-0.5 hover:border-transparent hover:shadow-float focus-visible:border-transparent active:translate-y-0 motion-reduce:hover:translate-y-0"
            >
              {/* Green fill fades in on hover or keyboard focus; opacity only, so it never repaints the layout. */}
              <span
                className="absolute inset-0 -z-10 bg-gradient-to-br from-accent to-forest opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100"
                aria-hidden="true"
              />
              <span className="flex items-center justify-between">
                <span className="grid size-12 place-items-center rounded-field bg-accent-soft text-accent transition-colors duration-300 group-hover:bg-white/15 group-hover:text-white group-focus-visible:bg-white/15 group-focus-visible:text-white">
                  {a.icon}
                </span>
                <span className="font-mono text-xs text-muted transition-colors duration-300 group-hover:text-white/85 group-focus-visible:text-white/85">
                  {a.n}
                </span>
              </span>
              <span className="mt-6 block text-xl font-semibold tracking-tight transition-colors duration-300 group-hover:text-white group-focus-visible:text-white">
                {a.title}
              </span>
              <span className="mt-2 block flex-1 text-[0.95rem] leading-relaxed text-muted transition-colors duration-300 group-hover:text-white/95 group-focus-visible:text-white/95">
                {a.body}
              </span>
              <span className="mt-6 inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-full bg-accent px-5 text-sm font-semibold text-accent-ink transition-colors duration-300 group-hover:bg-white group-hover:text-forest group-focus-visible:bg-white group-focus-visible:text-forest">
                {a.cta}
                <ArrowRight
                  className="size-4 transition-transform duration-200 group-hover:translate-x-0.5"
                  weight="bold"
                  aria-hidden="true"
                />
              </span>
            </button>
          </Reveal>
        ))}
      </ul>
    </section>
  );
}
