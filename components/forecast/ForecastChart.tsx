"use client";

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from "react";
import type { AirReport } from "@/lib/air";
import { categoryFor, formatHour, formatWindow, type ForecastHour } from "@/lib/aqi";
import { buildBars, type Bar } from "../forecastGeometry";
import { LevelChip } from "../ui";
import { ChartBars } from "./ChartBars";

const TOOLTIP_W = 168;
const TOOLTIP_H = 92;

/** Rendered width of an element, so the SVG can draw at 1:1 and text stays legible at any size. */
function useWidth(ref: RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

/** The hour a key press moves to, or undefined for keys the slider ignores. */
export function nextHour(key: string, from: number, last: number): number | undefined {
  const moves: Record<string, number> = { ArrowRight: Math.min(last, from + 1), ArrowLeft: Math.max(0, from - 1), Home: 0, End: last };
  return moves[key];
}

/** One-sentence description of the whole forecast, for screen readers. */
export function forecastSummary(air: AirReport): string {
  const values = air.forecast.map((h) => h.aqi);
  return `AQI over the next ${values.length} hours, from ${Math.min(...values)} to ${Math.max(...values)}. Cleanest window ${formatWindow(air.bestWindow)} at AQI ${air.bestWindow?.aqi ?? "unknown"}. Most polluted ${formatWindow(air.worstWindow)} at AQI ${air.worstWindow?.aqi ?? "unknown"}.`;
}

/** One hour read aloud as the slider's value. */
export function describeHour(hours: readonly ForecastHour[], index: number): string {
  const h = hours[index];
  return `${index === 0 ? "Now" : formatHour(h.hour)}, AQI ${h.aqi}, ${categoryFor(h.aqi).label}, PM2.5 ${h.pm2_5} micrograms per cubic metre`;
}

/** The card that follows the active bar. Decorative: the slider's value text carries the same facts. */
function HourTooltip({ bar, hour, index, chartWidth }: { bar: Bar; hour: ForecastHour; index: number; chartWidth: number }) {
  const x = Math.max(0, Math.min(chartWidth - TOOLTIP_W, bar.cx - TOOLTIP_W / 2));
  const y = Math.max(0, bar.y - TOOLTIP_H - 10);
  return (
    <div
      className="pointer-events-none absolute left-0 top-0 rounded-field border border-line bg-surface p-3 shadow-float transition-transform duration-100 ease-out motion-reduce:transition-none"
      style={{ width: TOOLTIP_W, transform: `translate(${x}px, ${y}px)` }}
      aria-hidden="true"
    >
      <p className="text-xs text-muted">{index === 0 ? "Now" : formatHour(hour.hour)}</p>
      <p className="mt-0.5 flex items-baseline gap-1.5">
        <span className="tabular text-2xl font-semibold tracking-tight">{hour.aqi}</span>
        <span className="text-xs text-muted">AQI</span>
      </p>
      <p className="mt-1 flex items-center gap-1.5 text-sm font-medium">
        <LevelChip level={hour.level} />
        {categoryFor(hour.aqi).label}
      </p>
    </div>
  );
}

/** 24 hourly bars as a keyboard slider (arrow keys, Home, End) that also follows pointer and touch. */
export function ForecastChart({ air }: { air: AirReport }) {
  const summaryId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const width = useWidth(wrapRef);
  const [active, setActive] = useState<number | null>(null);
  const hours = air.forecast;
  const height = width < 480 ? 220 : 270;
  const geo = useMemo(
    () => (width > 0 ? buildBars(hours, { best: air.bestWindow, worst: air.worstWindow }, { width, height }) : null),
    [hours, air.bestWindow, air.worstWindow, width, height],
  );
  const last = hours.length - 1;
  const current = active === null ? null : Math.min(active, last);

  const onPointer = (event: PointerEvent<SVGSVGElement>) => {
    if (!geo) return;
    const x = event.clientX - event.currentTarget.getBoundingClientRect().left;
    const i = Math.max(0, Math.min(last, Math.floor((x - geo.left) / geo.step)));
    if (i !== active) setActive(i);
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const next = nextHour(event.key, current ?? 0, last);
    if (next === undefined) return;
    event.preventDefault();
    setActive(next);
  };
  const bar = geo && current !== null ? geo.bars[current] : null;

  return (
    <>
      <p id={summaryId} className="sr-only">
        {forecastSummary(air)}
      </p>
      <div
        ref={wrapRef}
        role="slider"
        tabIndex={0}
        aria-label="Hourly AQI forecast. Use the arrow keys to move between hours."
        aria-describedby={summaryId}
        aria-valuemin={0}
        aria-valuemax={last}
        aria-valuenow={current ?? 0}
        aria-valuetext={describeHour(hours, current ?? 0)}
        onKeyDown={onKey}
        onFocus={() => active === null && setActive(0)}
        onBlur={() => setActive(null)}
        className="relative mt-6 rounded-field"
        style={{ height }}
      >
        {geo && <ChartBars geo={geo} hours={hours} current={current} onPointer={onPointer} onLeave={() => setActive(null)} />}
        {geo && bar && current !== null && <HourTooltip bar={bar} hour={hours[current]} index={current} chartWidth={geo.width} />}
      </div>
    </>
  );
}
