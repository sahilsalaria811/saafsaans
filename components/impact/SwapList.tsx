import { Barbell, Car, Check, Door, Fan, Flame, Lightning, ShieldCheck, Train } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import type { SwapEffect } from "@/lib/impact";
import { effectTags } from "./impactText";

const ICONS: Record<string, ReactNode> = {
  commute_metro: <Train className="size-5" aria-hidden="true" />,
  commute_carpool: <Car className="size-5" aria-hidden="true" />,
  mask: <ShieldCheck className="size-5" aria-hidden="true" />,
  exercise_indoor: <Barbell className="size-5" aria-hidden="true" />,
  windows: <Door className="size-5" aria-hidden="true" />,
  purifier: <Fan className="size-5" aria-hidden="true" />,
  cook_clean: <Flame className="size-5" aria-hidden="true" />,
  cook_induction: <Lightning className="size-5" aria-hidden="true" />,
};

/** One change as a large checkbox card, with its saving as tags. */
function SwapCard({ swap, checked, onToggle }: { swap: SwapEffect; checked: boolean; onToggle: () => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-4 rounded-card border border-line bg-surface p-4 transition-colors duration-200 hover:border-accent/60 has-checked:border-accent has-checked:bg-accent-soft/60 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent sm:p-5">
      <input type="checkbox" className="peer sr-only" checked={checked} onChange={onToggle} />
      <span className="grid size-11 shrink-0 place-items-center rounded-field bg-surface-2 text-accent">{ICONS[swap.id]}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium leading-snug">{swap.label}</span>
        <span className="mt-2 flex flex-wrap gap-1.5">
          {effectTags(swap).map((t) => (
            <span key={t} className="tabular rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-medium text-accent">
              {t}
            </span>
          ))}
        </span>
      </span>
      <span
        className="grid size-6 shrink-0 place-items-center rounded-full border border-line-strong text-transparent transition-colors duration-150 peer-checked:border-accent peer-checked:bg-accent peer-checked:text-accent-ink"
        aria-hidden="true"
      >
        <Check className="size-3.5" weight="bold" />
      </span>
    </label>
  );
}

/** The changes that apply to this household, with a shortcut to try them all at once. */
export function SwapList({
  swaps,
  picked,
  pm25,
  onToggle,
  onPickAll,
}: {
  swaps: SwapEffect[];
  picked: string[];
  pm25: number;
  onToggle: (id: string) => void;
  onPickAll: (all: boolean) => void;
}) {
  const allPicked = swaps.length > 0 && picked.length === swaps.length;
  return (
    <fieldset className="min-w-0">
      <div className="mb-3 flex items-center justify-between gap-4">
        <legend className="text-base font-semibold">Changes you could make today</legend>
        {swaps.length > 1 && (
          <button
            type="button"
            onClick={() => onPickAll(!allPicked)}
            className="min-h-10 shrink-0 cursor-pointer rounded-full px-3 text-sm font-medium text-accent transition-colors duration-200 hover:bg-accent-soft"
          >
            {allPicked ? "Clear all" : `Try all ${swaps.length}`}
          </button>
        )}
      </div>
      {swaps.length === 0 ? (
        <p className="text-muted">You are already doing everything on our list. Share your plan with a neighbour.</p>
      ) : (
        <ul className="grid gap-3">
          {swaps.map((swap) => (
            <li key={swap.id}>
              <SwapCard swap={swap} checked={picked.includes(swap.id)} onToggle={() => onToggle(swap.id)} />
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-xs leading-relaxed text-muted">
        Estimates from a simple exposure model using today&apos;s PM2.5 of {Math.round(pm25)} µg/m³. Pledges are anonymous counts only.
      </p>
    </fieldset>
  );
}
