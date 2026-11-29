"use client";

import { CaretRight } from "@phosphor-icons/react";
import { useId, useState, type PointerEvent } from "react";
import type { AirReport } from "@/lib/air";
import { formatHour, formatWindow, type ForecastHour } from "@/lib/aqi";
import { buildSpark, daySummary, type Spark } from "../forecastGeometry";

const SPARK_W = 300;
const SPARK_H = 48;

/** Hour labels under the line: "Now", then every six hours away from the edges. */
export function trendTicks(hours: readonly ForecastHour[]): { i: number; label: string }[] {
  const last = hours.length - 1;
  return hours
    .map((h, i) => ({ i, label: i === 0 ? "Now" : formatHour(h.hour) }))
    .filter(({ i }) => i === 0 || (hours[i].hour % 6 === 0 && i >= 3 && i <= last - 2));
}

/** The line itself: band-coloured stroke, soft fill, the cleanest window shaded, and a guide at the scrubbed hour. */
function TrendGraph({ spark, guideX }: { spark: Spark; guideX: number | null }) {
  const gradientId = useId();
  return (
    <svg
      viewBox={`0 0 ${SPARK_W} ${SPARK_H}`}
      preserveAspectRatio="none"
      className="absolute inset-0 size-full overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradientId} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={SPARK_W} y2="0">
          {spark.points.map((p, i) => (
            <stop key={i} offset={p.x / SPARK_W} style={{ stopColor: `var(--aqi-${p.level})` }} />
          ))}
        </linearGradient>
      </defs>
      {spark.best && <rect x={spark.best.x} y="0" width={spark.best.w} height={SPARK_H} className="fill-accent/10" />}
      <path d={`${spark.path} L${SPARK_W} ${SPARK_H} L0 ${SPARK_H} Z`} fill={`url(#${gradientId})`} opacity="0.14" />
      <path
        d={spark.path}
        fill="none"
        stroke={`url(#${gradientId})`}
        strokeWidth="2.25"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
      {guideX !== null && (
        <line
          x1={guideX}
          x2={guideX}
          y1="0"
          y2={SPARK_H}
          className="stroke-ink/25"
          strokeWidth="1"
          strokeDasharray="2 2"
          vectorEffect="non-scaling-stroke"
        />
      )}
    </svg>
  );
}

/** The dot on the line, and the hour and AQI readout while scrubbing. Decorative: the figure's label carries the summary. */
function TrendMarker({ spark, hours, active }: { spark: Spark; hours: readonly ForecastHour[]; active: number | null }) {
  const shown = active ?? 0;
  const point = spark.points[shown];
  if (!point) return null;
  const last = hours.length - 1;
  const pct = last > 0 ? (shown / last) * 100 : 0;
  return (
    <>
      <span
        className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-surface transition-[left,top] duration-100"
        style={{ left: `${pct}%`, top: `${(point.y / SPARK_H) * 100}%`, background: `var(--aqi-${point.level})` }}
        aria-hidden="true"
      />
      {active !== null && (
        <span
          className="tabular pointer-events-none absolute bottom-full mb-1 -translate-x-1/2 whitespace-nowrap rounded-full bg-ink px-2 py-0.5 text-[0.7rem] font-semibold text-surface shadow-card"
          style={{ left: `${Math.min(92, Math.max(8, pct))}%` }}
          aria-hidden="true"
        >
          {active === 0 ? "Now" : formatHour(hours[active].hour)} · AQI {hours[active].aqi}
        </span>
      )}
    </>
  );
}

/**
 * The next 24 hours as one line coloured by AQI band, with the cleanest window shaded and labelled.
 * Hover or drag along it to read any hour. The full chart, with keyboard control, is in the forecast section.
 */
export function TrendLine({ air }: { air: AirReport }) {
  const [active, setActive] = useState<number | null>(null);
  const hours = air.forecast;
  const spark = buildSpark(hours, air.bestWindow, { width: SPARK_W, height: SPARK_H, pad: 5 });
  const summary = daySummary(air.aqi, air.bestWindow, air.worstWindow);
  const last = hours.length - 1;

  function scrub(e: PointerEvent<HTMLDivElement>) {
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
        <TrendGraph spark={spark} guideX={active === null ? null : (spark.points[active]?.x ?? null)} />
        {spark.best && (
          <span
            className="pointer-events-none absolute -top-0.5 -translate-x-1/2 whitespace-nowrap text-[0.65rem] font-semibold text-accent"
            style={{ left: `${((spark.best.x + spark.best.w / 2) / SPARK_W) * 100}%` }}
            aria-hidden="true"
          >
            Best
          </span>
        )}
        <TrendMarker spark={spark} hours={hours} active={active} />
      </div>

      <div className="relative mt-1 h-4 text-[0.65rem] text-muted" aria-hidden="true">
        {trendTicks(hours).map(({ i, label }) => (
          <span
            key={i}
            className={`absolute whitespace-nowrap ${i === 0 ? "" : "-translate-x-1/2"}`}
            style={{ left: `${last > 0 ? (i / last) * 100 : 0}%` }}
          >
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}
