"use client";

import { ArrowClockwise, Leaf } from "@phosphor-icons/react";
import { motion, useReducedMotion } from "motion/react";
import type { AirReport } from "@/lib/air";
import { POLLUTANT_KEYS, POLLUTANT_LABELS, categoryFor, formatClock, subIndex } from "@/lib/aqi";
import { SCALE_MAX, angleFor, arcPath, bandArcs, polar } from "./gaugeGeometry";
import { Button, EASE, LevelChip, Num } from "./ui";

const panel = "glass rounded-card border border-line shadow-float";
const UNITS: Record<string, string> = { co: "mg/m³" };
const formatValue = (v: number) => (v < 10 ? v.toFixed(1) : String(Math.round(v)));

// Gauge canvas, in SVG units.
const W = 260;
const H = 168;
const CX = W / 2;
const CY = 132;
const R = 104;
const DIAL = { cx: CX, cy: CY, r: R };

/**
 * Speedometer for the India NAQI scale: six band arcs around the rim, a thick arc filled to the reading
 * in its band colour, a marker at the tip and the number in the centre.
 */
function AqiGauge({ aqi, level, label }: { aqi: number; level: number; label: string }) {
  const reduce = useReducedMotion();
  const end = angleFor(aqi);
  const tip = polar(CX, CY, R, end);
  const start = polar(CX, CY, R + 20, -120);
  const stop = polar(CX, CY, R + 20, 120);
  return (
    <div className="relative mx-auto w-full max-w-[17rem]">
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img" aria-label={`AQI ${aqi} of ${SCALE_MAX}, ${label}`}>
        {bandArcs(CX, CY, R + 15, 2).map((b) => (
          <path key={b.level} d={b.d} fill="none" strokeWidth={4} strokeLinecap="butt" style={{ stroke: `var(--aqi-${b.level})` }} />
        ))}
        <path d={arcPath(DIAL, -120, 120)} fill="none" strokeWidth={13} strokeLinecap="round" className="stroke-surface-3" />
        <motion.path
          d={arcPath(DIAL, -120, Math.max(-119.5, end))}
          fill="none"
          strokeWidth={13}
          strokeLinecap="round"
          style={{ stroke: `var(--aqi-${level})` }}
          initial={reduce ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.1, ease: EASE }}
          key={`${aqi}-${level}`}
        />
        <motion.circle
          r={9}
          strokeWidth={4}
          className="fill-surface"
          style={{ stroke: `var(--aqi-${level})` }}
          initial={reduce ? false : { cx: polar(CX, CY, R, -120).x, cy: polar(CX, CY, R, -120).y, opacity: 0 }}
          animate={{ cx: tip.x, cy: tip.y, opacity: 1 }}
          transition={{ duration: 1.1, ease: EASE }}
        />
        <text x={start.x + 4} y={start.y + 18} textAnchor="middle" className="tabular fill-muted font-mono text-[10px]">
          0
        </text>
        <text x={stop.x - 4} y={stop.y + 18} textAnchor="middle" className="tabular fill-muted font-mono text-[10px]">
          {SCALE_MAX}
        </text>
      </svg>
      <div className="pointer-events-none absolute inset-x-0 top-[38%] text-center" aria-hidden="true">
        <Num value={aqi} className="block text-[4.25rem] font-semibold leading-none tracking-[-0.05em]" />
        <span className="mt-1 block font-mono text-[0.7rem] uppercase tracking-[0.14em] text-muted">AQI</span>
      </div>
    </div>
  );
}

/** Each pollutant with its own sub-index drawn as a tiny proportional bar. */
function Pollutants({ air }: { air: AirReport }) {
  return (
    <dl className="mt-5 grid grid-cols-3 gap-x-4 gap-y-3 border-t border-line pt-4">
      {POLLUTANT_KEYS.map((key) => {
        const value = air.pollutants[key];
        const sub = subIndex(key, value);
        return (
          <div key={key} className="min-w-0">
            <dt className={`text-xs ${key === air.dominant ? "font-semibold text-ink" : "text-muted"}`}>{POLLUTANT_LABELS[key]}</dt>
            <dd className="mt-0.5">
              <span className="tabular font-mono text-sm font-medium">
                {value === undefined ? "n/a" : formatValue(value)}
                <span className="ml-1 text-[0.7rem] font-normal text-muted">{UNITS[key] ?? "µg/m³"}</span>
              </span>
              <span className="mt-1 block h-1 overflow-hidden rounded-full bg-surface-3" aria-hidden="true">
                {sub !== null && (
                  <span
                    className="block h-full origin-left rounded-full"
                    style={{
                      transform: `scaleX(${Math.max(0.04, Math.min(1, sub / SCALE_MAX))})`,
                      background: `var(--aqi-${categoryFor(sub).level})`,
                    }}
                  />
                )}
              </span>
              {sub !== null && <span className="sr-only">Sub-index {sub}</span>}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

/** The live AQI card: a speedometer gauge, the band, health advice and the six pollutants, with loading and error states. */
export function AqiHero({
  placeName,
  air,
  error,
  onRetry,
}: {
  placeName: string;
  air: AirReport | null;
  error: string;
  onRetry: () => void;
}) {
  if (error) {
    return (
      <div className={`${panel} flex min-h-[30rem] flex-col items-start justify-center gap-4 p-8`} role="alert">
        <p className="text-lg font-medium">We could not load the air for {placeName}.</p>
        <p className="text-muted">{error}</p>
        <Button onClick={onRetry} variant="ghost">
          <ArrowClockwise className="size-5" aria-hidden="true" />
          Try again
        </Button>
      </div>
    );
  }

  if (!air) {
    return (
      <div className={`${panel} min-h-[30rem] p-6`} aria-busy="true" aria-label={`Loading air quality for ${placeName}`}>
        <div className="skeleton h-4 w-44" />
        <div className="skeleton mx-auto mt-8 h-40 w-64 rounded-full" />
        <div className="skeleton mx-auto mt-5 h-7 w-32" />
        <div className="skeleton mt-5 h-4 w-full" />
        <div className="mt-6 grid grid-cols-3 gap-4">
          {POLLUTANT_KEYS.map((k) => (
            <div key={k} className="skeleton h-9" />
          ))}
        </div>
      </div>
    );
  }

  const { level, label, advice } = air.category;

  return (
    <section aria-labelledby="aqi-title" className={`${panel} relative p-5 sm:p-6`}>
      <div className="flex items-start justify-between gap-4">
        <h2 id="aqi-title" className="text-sm font-medium text-muted">
          Air in <span className="text-ink">{placeName}</span> right now
        </h2>
        <p className="tabular shrink-0 text-right text-xs text-muted">Updated {formatClock(air.observedAt)}</p>
      </div>

      <div className="mt-3" aria-live="polite">
        <AqiGauge aqi={air.aqi} level={level} label={label} />
        <div className="mt-1 flex flex-col items-center gap-1.5 text-center">
          <p
            className="inline-flex items-center gap-2 rounded-full px-3.5 py-1 text-base font-semibold"
            style={{ background: `color-mix(in oklab, var(--aqi-${level}) 16%, transparent)` }}
          >
            {/* Clean air gets a leaf; every other band keeps its colour dot. */}
            {level <= 1 ? <Leaf className="size-4 text-accent" weight="fill" aria-hidden="true" /> : <LevelChip level={level} />}
            {label}
          </p>
          <p className="text-xs text-muted">
            India NAQI · mostly <span className="font-medium text-ink">{POLLUTANT_LABELS[air.dominant]}</span>
          </p>
        </div>
      </div>

      <p className="mt-4 text-center text-sm leading-relaxed text-pretty">{advice}</p>

      <Pollutants air={air} />

      <p className="mt-3 text-[0.7rem] text-muted">
        Source: {air.source}. Times are local to {placeName}.
      </p>
    </section>
  );
}
