"use client";

import { CaretRight, Drop, Thermometer } from "@phosphor-icons/react";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import Image from "next/image";
import { useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { AirReport } from "@/lib/air";
import { formatHour, formatWindow } from "@/lib/aqi";
import type { Place } from "@/lib/validate";
import heroPhoto from "@/public/images/hero-city-green.jpg";
import { AqiHero } from "./AqiHero";
import { conditionsOf } from "./Conditions";
import { buildSpark, daySummary } from "./forecastGeometry";
import { LocationSearch } from "./LocationSearch";
import { EASE } from "./ui";
import { WindField } from "./WindField";

/** Airflow over the photograph is drawn in white so it reads as moving air. */
const AIR: [number, number, number] = [255, 255, 255];

function Stat({ label, icon, children }: { label: string; icon: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col justify-center px-4 py-3.5 sm:px-5">
      <dt className="flex items-center gap-1.5 text-xs font-medium text-muted">
        {icon}
        {label}
      </dt>
      <dd className="tabular mt-1.5 text-2xl font-semibold leading-none tracking-tight">{children}</dd>
    </div>
  );
}

const SPARK_W = 300;
const SPARK_H = 48;

/**
 * The next 24 hours as one line coloured by AQI band, with the cleanest window shaded and labelled.
 * Hover or drag along it to read any hour. The full chart, with keyboard control, is in the forecast section.
 */
function TrendCell({ air }: { air: AirReport }) {
  const gradientId = useId();
  const [active, setActive] = useState<number | null>(null);
  const hours = air.forecast;
  const spark = buildSpark(hours, air.bestWindow, SPARK_W, SPARK_H, 5);
  const summary = daySummary(air.aqi, air.bestWindow, air.worstWindow);
  const last = hours.length - 1;
  const pct = (i: number) => (last > 0 ? (i / last) * 100 : 0);
  const ticks = hours
    .map((h, i) => ({ i, label: i === 0 ? "Now" : formatHour(h.hour) }))
    .filter(({ i }) => i === 0 || (hours[i].hour % 6 === 0 && i >= 3 && i <= last - 2));
  const shown = active ?? 0;
  const point = spark.points[shown];

  function scrub(e: React.PointerEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width));
    setActive(Math.round(ratio * last));
  }

  return (
    <div className="min-w-0 px-4 pb-3 pt-3.5 sm:px-5">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 text-xs font-medium leading-snug text-muted">
          Next 24 hours
          <span className="mt-0.5 block whitespace-nowrap text-sm font-semibold text-ink">{summary}</span>
        </p>
        <a href="#forecast" className="group inline-flex shrink-0 items-center gap-0.5 text-xs font-semibold text-accent">
          Forecast
          <CaretRight className="size-3 transition-transform duration-200 group-hover:translate-x-0.5" weight="bold" aria-hidden="true" />
        </a>
      </div>

      <div
        role="img"
        aria-label={`AQI over the next 24 hours. ${summary}. Cleanest ${formatWindow(air.bestWindow)}.`}
        onPointerMove={scrub}
        onPointerDown={scrub}
        onPointerLeave={() => setActive(null)}
        className="relative mt-2 h-12 cursor-crosshair touch-pan-y"
      >
        <svg viewBox={`0 0 ${SPARK_W} ${SPARK_H}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden="true">
          <defs>
            <linearGradient id={gradientId} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={SPARK_W} y2="0">
              {spark.points.map((p, i) => (
                <stop key={i} offset={p.x / SPARK_W} style={{ stopColor: `var(--aqi-${p.level})` }} />
              ))}
            </linearGradient>
          </defs>
          {spark.best && <rect x={spark.best.x} y="0" width={spark.best.w} height={SPARK_H} className="fill-accent/10" />}
          <path d={`${spark.path} L${SPARK_W} ${SPARK_H} L0 ${SPARK_H} Z`} fill={`url(#${gradientId})`} opacity="0.14" />
          <path d={spark.path} fill="none" stroke={`url(#${gradientId})`} strokeWidth="2.25" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          {active !== null && point && (
            <line x1={point.x} x2={point.x} y1="0" y2={SPARK_H} className="stroke-ink/25" strokeWidth="1" strokeDasharray="2 2" vectorEffect="non-scaling-stroke" />
          )}
        </svg>

        {spark.best && (
          <span
            className="pointer-events-none absolute -top-0.5 -translate-x-1/2 whitespace-nowrap text-[0.65rem] font-semibold text-accent"
            style={{ left: `${((spark.best.x + spark.best.w / 2) / SPARK_W) * 100}%` }}
            aria-hidden="true"
          >
            Best
          </span>
        )}

        {point && (
          <span
            className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-surface transition-[left,top] duration-100"
            style={{ left: `${pct(shown)}%`, top: `${(point.y / SPARK_H) * 100}%`, background: `var(--aqi-${point.level})` }}
            aria-hidden="true"
          />
        )}

        {active !== null && point && (
          <span
            className="tabular pointer-events-none absolute bottom-full mb-1 -translate-x-1/2 whitespace-nowrap rounded-full bg-ink px-2 py-0.5 text-[0.7rem] font-semibold text-surface shadow-card"
            style={{ left: `${Math.min(92, Math.max(8, pct(shown)))}%` }}
            aria-hidden="true"
          >
            {active === 0 ? "Now" : formatHour(hours[active].hour)} · AQI {hours[active].aqi}
          </span>
        )}
      </div>

      <div className="relative mt-1 h-4 text-[0.65rem] text-muted" aria-hidden="true">
        {ticks.map(({ i, label }) => (
          <span key={i} className={`absolute whitespace-nowrap ${i === 0 ? "" : "-translate-x-1/2"}`} style={{ left: `${pct(i)}%` }}>
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Temperature, humidity and the day's AQI line, on one solid panel so they read over the photo. Wind lives in the floating compass. */
function HeroStats({ air }: { air: AirReport | null }) {
  const { weather } = conditionsOf(air);
  const panel = "glass grid overflow-hidden rounded-card border border-line shadow-card sm:grid-cols-[auto_minmax(0,1fr)]";
  const pair = "grid grid-cols-2 border-b border-line sm:grid-cols-[auto_auto] sm:border-b-0 sm:border-r sm:divide-x sm:divide-line max-sm:divide-x max-sm:divide-line";
  if (!air) {
    return (
      <div className={panel} aria-hidden="true">
        <div className={pair}>
          {[0, 1].map((i) => (
            <div key={i} className="px-5 py-4">
              <div className="skeleton h-3 w-16" />
              <div className="skeleton mt-2 h-5 w-14" />
            </div>
          ))}
        </div>
        <div className="px-5 py-4">
          <div className="skeleton h-3 w-40" />
          <div className="skeleton mt-3 h-10 w-full" />
        </div>
      </div>
    );
  }
  return (
    <div className={panel}>
      <dl className={pair}>
        <Stat label="Temperature" icon={<Thermometer className="size-3.5 text-accent" aria-hidden="true" />}>
          {weather ? `${Math.round(weather.temperatureC)}°C` : "n/a"}
        </Stat>
        <Stat label="Humidity" icon={<Drop className="size-3.5 text-accent" aria-hidden="true" />}>
          {weather ? `${Math.round(weather.humidityPct)}%` : "n/a"}
        </Stat>
      </dl>
      {air.forecast.length > 1 ? <TrendCell air={air} /> : <div />}
    </div>
  );
}

/**
 * Full-bleed photograph of a green city. Its haze follows the live AQI band, and white airflow lines
 * move with the real wind on top. The reading and the place search sit on it.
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

  const level = air?.category.level ?? null;
  const { wind } = conditionsOf(air);
  const enter = (delay: number) => ({
    initial: reduce ? false : ({ opacity: 0, y: 18 } as const),
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.6, delay, ease: EASE },
  });

  return (
    <section ref={ref} id="air" aria-labelledby="hero-title" className="relative isolate overflow-hidden">
      <div className="absolute inset-0 -z-10" aria-hidden="true">
        <motion.div className="absolute inset-x-0 -top-[4%] h-[110%]" style={{ y: photoY }}>
          <Image
            src={heroPhoto}
            alt=""
            fill
            loading="eager"
            fetchPriority="high"
            placeholder="blur"
            sizes="100vw"
            className="hero-photo -scale-x-100 object-cover object-[50%_60%]"
            style={{ "--level": level ?? 0 } as CSSProperties}
          />
        </motion.div>
        <motion.div
          className="hero-haze absolute inset-0"
          style={{ "--haze": level === null ? "transparent" : `var(--aqi-${level})` } as CSSProperties}
          initial={{ opacity: 0 }}
          animate={{ opacity: level === null ? 0 : 0.04 + level * 0.07 }}
          transition={{ duration: reduce ? 0 : 1.6, ease: EASE }}
        />
        <div className="hero-scrim absolute inset-0" />
        <div className="absolute inset-0 opacity-80 dark:opacity-40">
          <WindField level={level ?? 1} speedKmh={wind?.speedKmh ?? null} directionDeg={wind?.directionDeg ?? null} color={AIR} />
        </div>
      </div>

      <div className="mx-auto grid min-h-[100svh] max-w-6xl content-center gap-8 px-4 pb-10 pt-24 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,25rem)] lg:items-center lg:gap-12 lg:pb-12 lg:pt-24">
        <div className="min-w-0">
          <motion.h1 {...enter(0)} id="hero-title" className="text-[2.75rem] font-semibold leading-[1.02] tracking-[-0.045em] text-balance sm:text-6xl lg:text-[4.25rem]">
            Know your air.
            <br />
            Breathe <span className="accent-word text-accent">easier.</span>
          </motion.h1>
          <motion.p {...enter(0.06)} className="mt-4 max-w-md text-base leading-relaxed text-ink/75 sm:text-lg">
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
