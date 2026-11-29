import { Clock, Sun, Warning } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import type { AirReport } from "@/lib/air";
import { categoryFor, formatHour, formatWindow } from "@/lib/aqi";
import { LevelChip } from "../ui";

type Tone = "now" | "best" | "worst";

/** One of the three numbers that answer "when should we go out?" before anyone reads the chart. */
function SummaryTile({ icon, label, time, aqi, tone }: { icon: ReactNode; label: string; time: string; aqi: number | null; tone: Tone }) {
  const best = tone === "best";
  return (
    <li
      className={`flex items-center gap-3.5 rounded-card border p-4 ${best ? "border-accent/30 bg-accent-soft/60" : "border-line bg-surface"}`}
    >
      <span
        className={`grid size-10 shrink-0 place-items-center rounded-full ${best ? "bg-accent text-accent-ink" : "bg-surface-2 text-ink"}`}
        aria-hidden="true"
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-medium text-muted">{label}</span>
        <span className="tabular block font-semibold leading-tight">{time}</span>
      </span>
      {aqi !== null && <TileReading aqi={aqi} />}
    </li>
  );
}

/** The AQI and its band, right-aligned in a tile. */
function TileReading({ aqi }: { aqi: number }) {
  const { level, label } = categoryFor(aqi);
  return (
    <span className="shrink-0 text-right">
      <span className="tabular block text-xl font-semibold leading-none tracking-tight">
        <span className="sr-only">AQI </span>
        {aqi}
      </span>
      <span className="mt-1 inline-flex items-center gap-1 text-[0.7rem] text-muted">
        <LevelChip level={level} className="size-2" />
        {label}
      </span>
    </span>
  );
}

/** Right now, the cleanest two hours and the most polluted two hours. */
export function ForecastSummary({ air }: { air: AirReport }) {
  const now = air.forecast[0];
  return (
    <ul className="grid gap-3 md:grid-cols-3">
      <SummaryTile
        tone="now"
        icon={<Clock className="size-5" aria-hidden="true" />}
        label="Right now"
        time={formatHour(now.hour)}
        aqi={now.aqi}
      />
      <SummaryTile
        tone="best"
        icon={<Sun className="size-5" weight="bold" aria-hidden="true" />}
        label="Cleanest two hours"
        time={formatWindow(air.bestWindow)}
        aqi={air.bestWindow?.aqi ?? null}
      />
      <SummaryTile
        tone="worst"
        icon={<Warning className="size-5" weight="bold" aria-hidden="true" />}
        label="Most polluted"
        time={formatWindow(air.worstWindow)}
        aqi={air.worstWindow?.aqi ?? null}
      />
    </ul>
  );
}
