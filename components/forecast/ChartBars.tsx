import { motion, useReducedMotion } from "motion/react";
import type { PointerEvent } from "react";
import type { ForecastHour } from "@/lib/aqi";
import type { BarChart } from "../forecastGeometry";
import { EASE } from "../ui";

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

/** Bar opacity: tagged windows stand out at rest; while scrubbing, the active hour does. */
function barOpacity(current: number | null, index: number, emphasised: boolean): number {
  if (current === null) return emphasised ? 1 : 0.78;
  return current === index ? 1 : 0.35;
}

/** Horizontal gridlines with their AQI labels, and the baseline. */
function Grid({ geo }: { geo: BarChart }) {
  return (
    <>
      {geo.gridlines.map((g) => (
        <g key={g.value}>
          <line x1={geo.left} x2={geo.right} y1={g.y} y2={g.y} className="stroke-line" strokeWidth={1} strokeDasharray="3 5" />
          <text x={geo.left - 8} y={g.y + 3.5} textAnchor="end" className="tabular fill-muted font-mono text-[10px]">
            {g.value}
          </text>
        </g>
      ))}
      <line x1={geo.left} x2={geo.right} y1={geo.bottom} y2={geo.bottom} className="stroke-line-strong" strokeWidth={1} />
    </>
  );
}

/** The drawn chart: grid, cleanest-window band, one bar per hour, window tags and hour ticks. Decorative to assistive tech. */
export function ChartBars({
  geo,
  hours,
  current,
  onPointer,
  onLeave,
}: {
  geo: BarChart;
  hours: readonly ForecastHour[];
  current: number | null;
  onPointer: (event: PointerEvent<SVGSVGElement>) => void;
  onLeave: () => void;
}) {
  const reduce = useReducedMotion();
  return (
    <svg
      width={geo.width}
      height={geo.height}
      viewBox={`0 0 ${geo.width} ${geo.height}`}
      className="block touch-pan-y select-none"
      onPointerMove={onPointer}
      onPointerDown={onPointer}
      onPointerLeave={(e) => e.pointerType === "mouse" && onLeave()}
      aria-hidden="true"
    >
      <Grid geo={geo} />
      {geo.best && (
        <rect
          x={geo.best.x0}
          y={geo.top - 6}
          width={geo.best.x1 - geo.best.x0}
          height={geo.bottom - geo.top + 6}
          rx={8}
          className="fill-accent"
          opacity={0.08}
        />
      )}
      {geo.bars.map((b, i) => (
        <motion.rect
          key={hours[i].time}
          x={b.x}
          y={b.y}
          width={b.w}
          height={b.h}
          rx={Math.min(5, b.w / 2.5)}
          style={{ fill: `var(--aqi-${b.level})`, originY: 1, transformBox: "fill-box" }}
          opacity={barOpacity(current, i, b.inBest || b.inWorst)}
          initial={reduce ? false : { scaleY: 0 }}
          whileInView={{ scaleY: 1 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.5, delay: reduce ? 0 : i * 0.018, ease: EASE }}
        />
      ))}
      {geo.best && <Tag cx={geo.best.cx} y={geo.top - 10} text="Best" tone="best" width={geo.width} />}
      {geo.worst && <Tag cx={geo.worst.cx} y={geo.top - 10} text="Worst" tone="worst" width={geo.width} />}
      {geo.ticks.map((t) => (
        <text
          key={t.x}
          x={t.x}
          y={geo.height - 6}
          textAnchor="middle"
          className={`tabular font-mono text-[10px] ${t.label === "Now" ? "fill-ink font-semibold" : "fill-muted"}`}
        >
          {t.label}
        </text>
      ))}
      {/* Transparent hit area so pointer and touch work in the gaps between bars too. */}
      <rect x={0} y={0} width={geo.width} height={geo.height} fill="transparent" />
    </svg>
  );
}
