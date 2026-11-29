import { Bed, Sun, Warning } from "@phosphor-icons/react";
import type { TimeWindow } from "@/lib/aqi";
import type { Profile } from "@/lib/impact";
import { LevelChip } from "../ui";
import { previewRows, type PreviewRow } from "./schedule";

const ICONS: Record<PreviewRow["kind"], typeof Sun> = { best: Sun, worst: Warning, night: Bed };

/** A taste of the plan, built from today's real forecast, so it is clear what building one gives you. */
export function PlanPreview({ best, worst, profile }: { best: TimeWindow | null; worst: TimeWindow | null; profile: Profile }) {
  return (
    <div className="flex h-full flex-col rounded-card border border-line bg-bg p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold">A preview of today&apos;s plan</p>
        <p className="text-xs text-muted">From the live forecast</p>
      </div>
      <ol className="mt-4 grid gap-2.5">
        {previewRows(best, worst, profile).map((r) => {
          const Icon = ICONS[r.kind];
          return (
            <li key={r.kind} className="flex items-center gap-4 rounded-field border border-line bg-surface p-3.5 last:opacity-70">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
                <Icon className="size-4.5" weight="bold" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium leading-snug">{r.title}</span>
                <span className="mt-0.5 flex items-center gap-1.5 text-sm text-muted">
                  {r.level !== null && <LevelChip level={r.level} className="size-2" />}
                  {r.note}
                </span>
              </span>
              <span className="tabular shrink-0 text-right text-sm font-medium text-accent">{r.time}</span>
            </li>
          );
        })}
      </ol>
      <p className="mt-auto pt-4 text-sm text-muted">
        Your full plan adds an hour-by-hour routine, cheap fixes indoors and swaps, each with the impact it has.
      </p>
    </div>
  );
}
