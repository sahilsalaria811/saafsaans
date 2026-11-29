"use client";

import { Clock, Sun, Table, Warning } from "@phosphor-icons/react";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject } from "react";
import type { AirReport } from "@/lib/air";
import { CATEGORIES, categoryFor, formatHour, formatWindow } from "@/lib/aqi";
import { buildBars } from "./forecastGeometry";
import { EASE, LevelChip } from "./ui";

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

/** The same 24 hours as a table: the accessible alternative to the chart, and handy for exact numbers. */
function ForecastTable({ air, id }: { air: AirReport; id: string }) {
  return (
    <div id={id} className="mt-4 max-h-80 overflow-auto rounded-card border border-line">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">Hourly air quality forecast</caption>
        <thead className="sticky top-0 z-10 bg-surface-2 text-xs text-muted">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">Hour</th>
            <th scope="col" className="px-4 py-3 font-medium">AQI</th>
            <th scope="col" className="px-4 py-3 font-medium">Category</th>
            <th scope="col" className="px-4 py-3 text-right font-medium">PM2.5 (µg/m³)</th>
          </tr>
        </thead>
        <tbody className="tabular">
          {air.forecast.map((h, i) => {
            const best = air.bestWindow && (h.time === air.bestWindow.start || air.forecast[i - 1]?.time === air.bestWindow.start);
            return (
              <tr key={h.time} className={`border-t border-line ${best ? "bg-accent-soft/60" : "odd:bg-surface even:bg-bg"}`}>
                <td className="px-4 py-2.5 font-medium">
                  {i === 0 ? "Now" : formatHour(h.hour)}
                  {best && <span className="ml-2 rounded-full bg-accent px-2 py-0.5 text-[0.65rem] font-semibold text-accent-ink">Best</span>}
                </td>
                <td className="px-4 py-2.5 font-semibold">{h.aqi}</td>
                <td className="px-4 py-2.5">
                  <span className="inline-flex items-center gap-2">
                    <LevelChip level={h.level} />
                    {categoryFor(h.aqi).label}
                  </span>
                </td>
                <td className="px-4 py-2.5 text-right text-muted">{h.pm2_5}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** One of the three numbers that answer "when should we go out?" before anyone reads the chart. */
function SummaryTile({ icon, label, time, aqi, tone }: { icon: ReactNode; label: string; time: string; aqi: number | null; tone: "now" | "best" | "worst" }) {
  const level = aqi === null ? null : categoryFor(aqi).level;
  return (
    <li className={`flex items-center gap-3.5 rounded-card border p-4 ${tone === "best" ? "border-accent/30 bg-accent-soft/60" : "border-line bg-surface"}`}>
      <span className={`grid size-10 shrink-0 place-items-center rounded-full ${tone === "best" ? "bg-accent text-accent-ink" : "bg-surface-2 text-ink"}`} aria-hidden="true">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-medium text-muted">{label}</span>
        <span className="tabular block font-semibold leading-tight">{time}</span>
      </span>
      {aqi !== null && level !== null && (
        <span className="shrink-0 text-right">
          <span className="tabular block text-xl font-semibold leading-none tracking-tight">
            <span className="sr-only">AQI </span>
            {aqi}
          </span>
          <span className="mt-1 inline-flex items-center gap-1 text-[0.7rem] text-muted">
            <LevelChip level={level} className="size-2" />
            {categoryFor(aqi).label}
          </span>
        </span>
      )}
    </li>
  );
}

/** A small pill above the chart naming a two-hour window. */
function Tag({ cx, y, text, tone, width }: { cx: number; y: number; text: string; tone: "best" | "worst"; width: number }) {
  const w = text.length * 6.4 + 18;
  const x = Math.min(Math.max(cx - w / 2, 2), width - w - 2);
  return (
    <g aria-hidden="true">
      <rect x={x} y={y - 18} width={w} height={20} rx={10} className={tone === "best" ? "fill-accent" : "fill-ink"} />
      <text x={x + w / 2} y={y - 4.5} textAnchor="middle" className="fill-surface text-[10.5px] font-semibold">
        {text}
      </text>
    </g>
  );
}

/** 24 hourly bars coloured by NAQI band, with the cleanest and dirtiest windows tagged, and a pointer, touch and keyboard scrubber. */
export function Forecast({ air }: { air: AirReport }) {
  const reduce = useReducedMotion();
  const summaryId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const width = useWidth(wrapRef);
  const [active, setActive] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);
  const tableId = useId();
  const hours = air.forecast;
  const height = width < 480 ? 220 : 270;
  const geo = useMemo(
    () => (width > 0 && hours.length > 1 ? buildBars(hours, air.bestWindow, air.worstWindow, width, height) : null),
    [hours, air.bestWindow, air.worstWindow, width, height],
  );

  if (hours.length < 2) return <p className="text-muted">No hourly forecast is available for this location yet.</p>;

  const current = active === null ? null : Math.min(active, hours.length - 1);
  const summary = `AQI over the next ${hours.length} hours, from ${Math.min(...hours.map((h) => h.aqi))} to ${Math.max(...hours.map((h) => h.aqi))}. Cleanest window ${formatWindow(air.bestWindow)} at AQI ${air.bestWindow?.aqi ?? "unknown"}. Most polluted ${formatWindow(air.worstWindow)} at AQI ${air.worstWindow?.aqi ?? "unknown"}.`;
  const describe = (i: number) => {
    const h = hours[i];
    return `${i === 0 ? "Now" : formatHour(h.hour)}, AQI ${h.aqi}, ${categoryFor(h.aqi).label}, PM2.5 ${h.pm2_5} micrograms per cubic metre`;
  };

  const onPointer = (event: PointerEvent<SVGSVGElement>) => {
    if (!geo) return;
    const x = event.clientX - event.currentTarget.getBoundingClientRect().left;
    const i = Math.max(0, Math.min(hours.length - 1, Math.floor((x - geo.left) / geo.step)));
    if (i !== active) setActive(i);
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const last = hours.length - 1;
    const from = current ?? 0;
    const next = { ArrowRight: Math.min(last, from + 1), ArrowLeft: Math.max(0, from - 1), Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setActive(next);
  };

  const bar = geo && current !== null ? geo.bars[current] : null;
  const hour = current !== null ? hours[current] : null;
  const tipX = bar && geo ? Math.max(0, Math.min(geo.width - TOOLTIP_W, bar.cx - TOOLTIP_W / 2)) : 0;
  const tipY = bar && geo ? Math.max(0, bar.y - TOOLTIP_H - 10) : 0;

  return (
    <div>
      <ul className="grid gap-3 md:grid-cols-3">
        <SummaryTile tone="now" icon={<Clock className="size-5" aria-hidden="true" />} label="Right now" time={formatHour(hours[0].hour)} aqi={hours[0].aqi} />
        <SummaryTile tone="best" icon={<Sun className="size-5" weight="bold" aria-hidden="true" />} label="Cleanest two hours" time={formatWindow(air.bestWindow)} aqi={air.bestWindow?.aqi ?? null} />
        <SummaryTile tone="worst" icon={<Warning className="size-5" weight="bold" aria-hidden="true" />} label="Most polluted" time={formatWindow(air.worstWindow)} aqi={air.worstWindow?.aqi ?? null} />
      </ul>

      <p id={summaryId} className="sr-only">
        {summary}
      </p>
      <div
        ref={wrapRef}
        role="slider"
        tabIndex={0}
        aria-label="Hourly AQI forecast. Use the arrow keys to move between hours."
        aria-describedby={summaryId}
        aria-valuemin={0}
        aria-valuemax={hours.length - 1}
        aria-valuenow={current ?? 0}
        aria-valuetext={describe(current ?? 0)}
        onKeyDown={onKey}
        onFocus={() => active === null && setActive(0)}
        onBlur={() => setActive(null)}
        className="relative mt-6 rounded-field"
        style={{ height }}
      >
        {geo && (
          <svg
            width={geo.width}
            height={geo.height}
            viewBox={`0 0 ${geo.width} ${geo.height}`}
            className="block touch-pan-y select-none"
            onPointerMove={onPointer}
            onPointerDown={onPointer}
            onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
            aria-hidden="true"
          >
            {geo.gridlines.map((g) => (
              <g key={g.value}>
                <line x1={geo.left} x2={geo.right} y1={g.y} y2={g.y} className="stroke-line" strokeWidth={1} strokeDasharray="3 5" />
                <text x={geo.left - 8} y={g.y + 3.5} textAnchor="end" className="tabular fill-muted font-mono text-[10px]">
                  {g.value}
                </text>
              </g>
            ))}
            <line x1={geo.left} x2={geo.right} y1={geo.bottom} y2={geo.bottom} className="stroke-line-strong" strokeWidth={1} />

            {geo.best && <rect x={geo.best.x0} y={geo.top - 6} width={geo.best.x1 - geo.best.x0} height={geo.bottom - geo.top + 6} rx={8} className="fill-accent" opacity={0.08} />}

            {geo.bars.map((b, i) => (
              <motion.rect
                key={hours[i].time}
                x={b.x}
                y={b.y}
                width={b.w}
                height={b.h}
                rx={Math.min(5, b.w / 2.5)}
                style={{ fill: `var(--aqi-${b.level})`, originY: 1, transformBox: "fill-box" }}
                opacity={current === null ? (b.inBest || b.inWorst ? 1 : 0.78) : current === i ? 1 : 0.35}
                initial={reduce ? false : { scaleY: 0 }}
                whileInView={{ scaleY: 1 }}
                viewport={{ once: true, amount: 0.4 }}
                transition={{ duration: 0.5, delay: reduce ? 0 : i * 0.018, ease: EASE }}
              />
            ))}

            {geo.best && <Tag cx={geo.best.cx} y={geo.top - 10} text="Best" tone="best" width={geo.width} />}
            {geo.worst && <Tag cx={geo.worst.cx} y={geo.top - 10} text="Worst" tone="worst" width={geo.width} />}

            {geo.ticks.map((t) => (
              <text key={t.x} x={t.x} y={geo.height - 6} textAnchor="middle" className={`tabular font-mono text-[10px] ${t.label === "Now" ? "fill-ink font-semibold" : "fill-muted"}`}>
                {t.label}
              </text>
            ))}

            {/* Transparent hit area so pointer and touch work in the gaps between bars too. */}
            <rect x={0} y={0} width={geo.width} height={geo.height} fill="transparent" />
          </svg>
        )}

        {bar && hour && current !== null && (
          <div
            className="pointer-events-none absolute left-0 top-0 rounded-field border border-line bg-surface p-3 shadow-float transition-transform duration-100 ease-out motion-reduce:transition-none"
            style={{ width: TOOLTIP_W, transform: `translate(${tipX}px, ${tipY}px)` }}
            aria-hidden="true"
          >
            <p className="text-xs text-muted">{current === 0 ? "Now" : formatHour(hour.hour)}</p>
            <p className="mt-0.5 flex items-baseline gap-1.5">
              <span className="tabular text-2xl font-semibold tracking-tight">{hour.aqi}</span>
              <span className="text-xs text-muted">AQI</span>
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-sm font-medium">
              <LevelChip level={hour.level} />
              {categoryFor(hour.aqi).label}
            </p>
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted" aria-label="AQI bands">
          {CATEGORIES.map((c) => (
            <li key={c.level} className="inline-flex items-center gap-1.5">
              <LevelChip level={c.level} className="size-2" />
              {c.label}
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => setShowTable((v) => !v)}
          aria-expanded={showTable}
          aria-controls={tableId}
          className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border border-line-strong px-4 text-sm font-medium transition-colors duration-200 hover:bg-surface-2"
        >
          <Table className="size-4" aria-hidden="true" />
          {showTable ? "Hide table" : "View as table"}
        </button>
      </div>

      {showTable && <ForecastTable air={air} id={tableId} />}
    </div>
  );
}
