import type { AirReport } from "@/lib/air";

type Wind = { speedKmh: number; directionDeg: number };
type Weather = { temperatureC: number; humidityPct: number };

/** Reads the optional wind and weather fields defensively, so older cached reports still render. */
export function conditionsOf(air: AirReport | null): { wind: Wind | null; weather: Weather | null } {
  const extra = air as (AirReport & { wind?: Wind | null; weather?: Weather | null }) | null;
  return { wind: extra?.wind ?? null, weather: extra?.weather ?? null };
}
