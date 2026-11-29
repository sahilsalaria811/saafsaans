import { Drop, Thermometer } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import type { AirReport } from "@/lib/air";
import { TrendLine } from "./TrendLine";

const PANEL = "glass grid overflow-hidden rounded-card border border-line shadow-card sm:grid-cols-[auto_minmax(0,1fr)]";
const PAIR =
  "grid grid-cols-2 border-b border-line sm:grid-cols-[auto_auto] sm:border-b-0 sm:border-r sm:divide-x sm:divide-line max-sm:divide-x max-sm:divide-line";

/** One labelled reading in the stats strip. */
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

/** Placeholder with the same footprint as the loaded strip, so nothing shifts when data arrives. */
function StatsSkeleton() {
  return (
    <div className={PANEL} aria-hidden="true">
      <div className={PAIR}>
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

/** Temperature, humidity and the day's AQI line, on one solid panel so they read over the photo. Wind lives in the floating compass. */
export function HeroStats({ air }: { air: AirReport | null }) {
  if (!air) return <StatsSkeleton />;
  const weather = air.weather;
  return (
    <div className={PANEL}>
      <dl className={PAIR}>
        <Stat label="Temperature" icon={<Thermometer className="size-3.5 text-accent" aria-hidden="true" />}>
          {weather ? `${Math.round(weather.temperatureC)}°C` : "n/a"}
        </Stat>
        <Stat label="Humidity" icon={<Drop className="size-3.5 text-accent" aria-hidden="true" />}>
          {weather ? `${Math.round(weather.humidityPct)}%` : "n/a"}
        </Stat>
      </dl>
      {air.forecast.length > 1 ? <TrendLine air={air} /> : <div />}
    </div>
  );
}
