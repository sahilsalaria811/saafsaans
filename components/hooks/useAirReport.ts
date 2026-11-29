"use client";

import { useEffect, useState } from "react";
import type { AirReport } from "@/lib/air";
import { formatWindow, type ForecastHour, type TimeWindow } from "@/lib/aqi";
import type { Place } from "@/lib/validate";
import { api } from "../ui";

/** The parts of a reading the page's sections need, with safe empty values while it loads. */
export interface AirView {
  pm25: number | null;
  forecast: ForecastHour[];
  best: TimeWindow | null;
  worst: TimeWindow | null;
  nowHour: number | null;
  bestLabel: string;
}

/** Flatten a reading (or none yet) into what the sections read. */
export function airView(air: AirReport | null): AirView {
  if (!air) return { pm25: null, forecast: [], best: null, worst: null, nowHour: null, bestLabel: formatWindow(null) };
  return {
    pm25: air.pollutants.pm2_5 ?? 0,
    forecast: air.forecast,
    best: air.bestWindow,
    worst: air.worstWindow,
    nowHour: air.forecast[0]?.hour ?? null,
    bestLabel: formatWindow(air.bestWindow),
  };
}

/**
 * The live reading for `place`, fetched once storage has been read (`enabled`). Results are keyed by request,
 * so a new place or a retry shows the loading state without resetting state in an effect.
 */
export function useAirReport(place: Place, enabled: boolean) {
  const [state, setState] = useState<{ key: string; air: AirReport | null; error: string }>({ key: "", air: null, error: "" });
  const [attempt, setAttempt] = useState(0);
  const key = `${place.lat},${place.lon},${attempt}`;

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    api<AirReport>(`/api/air?lat=${place.lat}&lon=${place.lon}`, { signal: controller.signal })
      .then((data) => setState({ key, air: data, error: "" }))
      .catch((err: Error) => {
        if (err.name !== "AbortError") setState({ key, air: null, error: err.message });
      });
    return () => controller.abort();
  }, [enabled, place, key]);

  const current = state.key === key;
  return { air: current ? state.air : null, error: current ? state.error : "", retry: () => setAttempt((n) => n + 1) };
}
