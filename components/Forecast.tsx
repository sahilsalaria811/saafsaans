"use client";

import { Table } from "@phosphor-icons/react";
import { useId, useState } from "react";
import type { AirReport } from "@/lib/air";
import { CATEGORIES } from "@/lib/aqi";
import { ForecastChart } from "./forecast/ForecastChart";
import { ForecastSummary } from "./forecast/ForecastSummary";
import { ForecastTable } from "./forecast/ForecastTable";
import { LevelChip } from "./ui";

/** The next 24 hours: three headline numbers, a bar chart coloured by NAQI band, a legend and a table alternative. */
export function Forecast({ air }: { air: AirReport }) {
  const [showTable, setShowTable] = useState(false);
  const tableId = useId();

  if (air.forecast.length < 2) return <p className="text-muted">No hourly forecast is available for this location yet.</p>;

  return (
    <div>
      <ForecastSummary air={air} />
      <ForecastChart air={air} />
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
