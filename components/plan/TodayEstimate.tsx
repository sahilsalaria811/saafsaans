import { Sparkle } from "@phosphor-icons/react";
import { estimateDay, type Profile } from "@/lib/impact";
import { Num } from "../ui";

/** Label of the main button: build, view, or busy writing. */
export function estimateAction({ busy, hasPlan }: { busy: boolean; hasPlan: boolean }): string {
  if (busy) return "Writing your plan";
  return hasPlan ? "View my plan" : "Build my plan";
}

/** The main button, and under it either "rebuild" (once a plan exists) or a line about Gemini. */
function EstimateActions({ hasPlan, busy, onOpen, onView }: { hasPlan: boolean; busy: boolean; onOpen: () => void; onView: () => void }) {
  return (
    <>
      <button
        type="button"
        onClick={hasPlan ? onView : onOpen}
        disabled={busy}
        aria-haspopup="dialog"
        aria-busy={busy || undefined}
        className="mt-4 inline-flex min-h-13 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-white px-6 text-base font-semibold text-forest transition duration-200 hover:bg-mint active:scale-[0.98] disabled:cursor-wait disabled:opacity-80"
      >
        {busy ? (
          <span
            className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none"
            aria-hidden="true"
          />
        ) : (
          <Sparkle className="size-5" weight="fill" aria-hidden="true" />
        )}
        {estimateAction({ busy, hasPlan })}
      </button>
      {hasPlan ? (
        <button
          type="button"
          onClick={onOpen}
          aria-haspopup="dialog"
          className="mt-2 min-h-10 w-full cursor-pointer rounded-full text-center text-sm text-white/75 underline-offset-4 transition-colors duration-200 hover:text-white hover:underline"
        >
          Rebuild with new details
        </button>
      ) : (
        <p className="mt-2.5 text-center text-xs text-white/60">Written by Gemini in any of 7 languages</p>
      )}
    </>
  );
}

/** The reason to build a plan, and the button to build it, in one place. Updates with every answer. */
export function TodayEstimate({
  where,
  profile,
  pm25,
  hasPlan,
  busy,
  onOpen,
  onView,
}: {
  /** "in Pune" or "where you are". */
  where: string;
  profile: Profile;
  pm25: number;
  hasPlan: boolean;
  busy: boolean;
  onOpen: () => void;
  onView: () => void;
}) {
  const today = estimateDay(profile, pm25);
  return (
    <aside
      aria-label="Today's estimate for your household"
      className="flex h-full flex-col rounded-card bg-gradient-to-br from-forest via-[#07463a] to-[#0a5c48] p-6 text-white shadow-card sm:p-7"
    >
      <p className="text-sm text-white/70">If today goes as usual {where}, your household breathes</p>
      <p className="mt-3 flex items-baseline gap-2">
        <Num value={today.cigarettes} digits={1} className="text-6xl font-semibold leading-none tracking-tight" />
        <span className="text-sm text-white/75">cigarettes worth of smoke</span>
      </p>
      <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-white/15 pt-4 text-sm">
        <div>
          <dt className="text-white/65">PM2.5 inhaled</dt>
          <dd className="mt-0.5 text-xl font-semibold tracking-tight">
            <Num value={today.doseUg} /> <span className="text-xs font-normal text-white/65">µg</span>
          </dd>
        </div>
        <div>
          <dt className="text-white/65">Commute CO₂</dt>
          <dd className="mt-0.5 text-xl font-semibold tracking-tight">
            <Num value={today.co2Kg} digits={2} /> <span className="text-xs font-normal text-white/65">kg</span>
          </dd>
        </div>
      </dl>
      <p className="mt-5 text-sm leading-relaxed text-mint">
        {hasPlan
          ? "Your plan shows how to bring this down, step by step."
          : "A plan for today can bring this down. It takes four quick steps."}
      </p>
      <div className="flex-1" aria-hidden="true" />
      <EstimateActions hasPlan={hasPlan} busy={busy} onOpen={onOpen} onView={onView} />
    </aside>
  );
}
