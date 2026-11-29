import type { AirReport } from "@/lib/air";
import { categoryFor, formatHour } from "@/lib/aqi";
import { LevelChip } from "../ui";

/** The same 24 hours as a table: the accessible alternative to the chart, and handy for exact numbers. */
export function ForecastTable({ air, id }: { air: AirReport; id: string }) {
  const bestStart = air.bestWindow?.start;
  return (
    // The table scrolls, so its container takes focus and has a name: keyboard users can scroll it (WCAG 2.1.1).
    <div
      id={id}
      role="region"
      aria-label="Hourly forecast table"
      tabIndex={0}
      className="mt-4 max-h-80 overflow-auto rounded-card border border-line"
    >
      <table className="w-full text-left text-sm">
        <caption className="sr-only">Hourly air quality forecast</caption>
        <thead className="sticky top-0 z-10 bg-surface-2 text-xs text-muted">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">
              Hour
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              AQI
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Category
            </th>
            <th scope="col" className="px-4 py-3 text-right font-medium">
              PM2.5 (µg/m³)
            </th>
          </tr>
        </thead>
        <tbody className="tabular">
          {air.forecast.map((h, i) => {
            // The cleanest window covers this hour and the next one.
            const best = bestStart !== undefined && (h.time === bestStart || air.forecast[i - 1]?.time === bestStart);
            return (
              <tr key={h.time} className={`border-t border-line ${best ? "bg-accent-soft/60" : "odd:bg-surface even:bg-bg"}`}>
                <td className="px-4 py-2.5 font-medium">
                  {i === 0 ? "Now" : formatHour(h.hour)}
                  {best && (
                    <span className="ml-2 rounded-full bg-accent px-2 py-0.5 text-[0.65rem] font-semibold text-accent-ink">Best</span>
                  )}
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
