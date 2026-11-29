"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";
import type { AirReport } from "@/lib/air";
import type { Place } from "@/lib/validate";
import { AqiHero } from "./AqiHero";
import { HeroBackdrop } from "./hero/HeroBackdrop";
import { HeroStats } from "./hero/HeroStats";
import { LocationSearch } from "./LocationSearch";
import { EASE } from "./ui";

/**
 * The first screen: a live photograph backdrop, the headline, place search, the day's stats strip and the AQI card.
 * Everything enters once, in a short stagger, and the photo drifts slightly as the page scrolls.
 */
export function Hero({
  place,
  air,
  error,
  autoLocate,
  onSelect,
  onRetry,
}: {
  place: Place;
  air: AirReport | null;
  error: string;
  autoLocate: boolean;
  onSelect: (place: Place) => void;
  onRetry: () => void;
}) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const photoY = useTransform(scrollYProgress, [0, 1], ["0%", reduce ? "0%" : "10%"]);
  const enter = (delay: number) => ({
    initial: reduce ? false : ({ opacity: 0, y: 18 } as const),
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.6, delay, ease: EASE },
  });
  // The headline is the page's largest paint. It is visible in the server HTML and only slides, so the browser can
  // paint it straight away instead of waiting for JavaScript to fade it in.
  const rise = (delay: number) => ({
    initial: reduce ? false : ({ y: 14 } as const),
    animate: { y: 0 },
    transition: { duration: 0.6, delay, ease: EASE },
  });

  return (
    <section ref={ref} id="air" aria-labelledby="hero-title" className="relative isolate overflow-hidden">
      <HeroBackdrop level={air?.category.level ?? null} wind={air?.wind ?? null} photoY={photoY} />

      <div className="mx-auto grid min-h-[100svh] max-w-6xl content-center gap-8 px-4 pb-10 pt-24 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,25rem)] lg:items-center lg:gap-12 lg:pb-12 lg:pt-24">
        <div className="min-w-0">
          <motion.h1
            {...rise(0)}
            id="hero-title"
            className="text-[2.75rem] font-semibold leading-[1.02] tracking-[-0.045em] text-balance sm:text-6xl lg:text-[4.25rem]"
          >
            Know your air.
            <br />
            Breathe <span className="accent-word text-accent">easier.</span>
          </motion.h1>
          <motion.p {...rise(0.06)} className="mt-4 max-w-md text-base leading-relaxed text-ink/75 sm:text-lg">
            Live air quality for your area, a day plan for your family, and the exact effect of every change you make.
          </motion.p>
          <motion.div {...enter(0.12)} className="mt-6 max-w-xl">
            <LocationSearch current={place} onSelect={onSelect} autoLocate={autoLocate} tone="onPhoto" />
          </motion.div>
          {!error && (
            <motion.div {...enter(0.18)} className="mt-5 max-w-xl">
              <HeroStats air={air} />
            </motion.div>
          )}
        </div>

        <motion.div {...enter(0.1)} className="min-w-0">
          <AqiHero placeName={place.name} air={air} error={error} onRetry={onRetry} />
        </motion.div>
      </div>
    </section>
  );
}
