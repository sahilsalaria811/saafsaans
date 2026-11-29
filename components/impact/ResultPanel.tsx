import { ArrowRight, HandHeart } from "@phosphor-icons/react";
import { motion } from "motion/react";
import type { compare } from "@/lib/impact";
import { EASE, Num } from "../ui";
import { doseRatio, pledgeLabel, pledgeSummary, resultLead } from "./impactText";
import type { usePledges } from "./usePledges";

type Comparison = ReturnType<typeof compare>;

/** A before and after pair. The old value is struck through only when it actually changes. */
function BeforeAfter({
  label,
  before,
  after,
  digits,
  unit,
}: {
  label: string;
  before: number;
  after: number;
  digits: number;
  unit: string;
}) {
  return (
    <div>
      <dt className="text-sm text-white/70">{label}</dt>
      <dd className="mt-1 flex flex-wrap items-baseline gap-x-2">
        {before.toFixed(digits) !== after.toFixed(digits) && (
          <>
            <span className="tabular text-lg text-white/60 line-through decoration-white/40">{before.toFixed(digits)}</span>
            <ArrowRight className="size-4 shrink-0 self-center text-mint" aria-hidden="true" />
            <span className="sr-only">becomes</span>
          </>
        )}
        <Num value={after} digits={digits} className="text-3xl font-semibold tracking-tight text-white" />
        <span className="text-sm text-white/70">{unit}</span>
      </dd>
    </div>
  );
}

/** Two bars: today's dose as things are, and with the changes. Decorative; the numbers are in the text. */
function DoseBars({ shown, preview }: { shown: Comparison; preview: boolean }) {
  return (
    <div className="mt-6 grid gap-3" aria-hidden="true">
      <div>
        <div className="flex justify-between text-xs text-white/70">
          <span>As things are</span>
          <span className="tabular">{Math.round(shown.before.doseUg)} µg</span>
        </div>
        <div className="mt-1.5 h-2.5 rounded-full bg-white/25" />
      </div>
      <div>
        <div className="flex justify-between text-xs text-white/70">
          <span>{preview ? "With all changes" : "With your changes"}</span>
          <span className="tabular">{Math.round(shown.after.doseUg)} µg</span>
        </div>
        <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-white/10">
          <motion.div
            className="h-full origin-left rounded-full bg-mint"
            initial={false}
            animate={{ scaleX: doseRatio(shown.after.doseUg, shown.before.doseUg), opacity: preview ? 0.45 : 1 }}
            transition={{ duration: 0.6, ease: EASE }}
          />
        </div>
      </div>
    </div>
  );
}

/** Anonymous pledge for the ticked changes, with the city's running count. */
function PledgeBox({
  city,
  picked,
  result,
  pledges,
}: {
  city: string;
  picked: string[];
  result: Comparison;
  pledges: ReturnType<typeof usePledges>;
}) {
  return (
    <div className="mt-6 border-t border-white/15 pt-5">
      <p className="text-sm text-white/75">{pledgeSummary(pledges.pledges, city, result.co2SavedSeasonKg)}</p>
      <button
        type="button"
        onClick={() => pledges.pledge(picked)}
        disabled={picked.length === 0 || pledges.pledged || pledges.busy}
        aria-busy={pledges.busy || undefined}
        className="mt-4 inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-white px-6 font-semibold text-forest transition duration-200 hover:bg-mint active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-white/20 disabled:text-white/60"
      >
        {pledges.busy ? (
          <span
            className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none"
            aria-hidden="true"
          />
        ) : (
          <HandHeart className="size-5" aria-hidden="true" />
        )}
        {pledgeLabel({ pledged: pledges.pledged, picked: picked.length })}
      </button>
      <p role="status" aria-live="polite" className="mt-2 min-h-5 text-center text-sm text-mint">
        {pledges.message}
      </p>
    </div>
  );
}

/**
 * The result of the ticked changes. With nothing ticked it previews every change together, faded, so the panel
 * is never empty. Stays beside the list on wide screens, so every tick visibly moves the numbers.
 */
export function ResultPanel({
  city,
  available,
  picked,
  result,
  potential,
  pledges,
}: {
  city: string;
  available: number;
  picked: string[];
  result: Comparison;
  potential: Comparison;
  pledges: ReturnType<typeof usePledges>;
}) {
  const preview = picked.length === 0;
  const shown = preview ? potential : result;
  return (
    <aside aria-label="Effect of your changes" className="lg:sticky lg:top-24">
      <div className="overflow-hidden rounded-card bg-gradient-to-br from-forest via-[#08503f] to-accent p-6 text-white shadow-card sm:p-7">
        <p className="text-sm text-white/75">{resultLead(picked.length, available)}</p>
        <p className="mt-2 flex items-baseline gap-1">
          {preview && <span className="mr-1 text-2xl font-semibold text-white/70">up to</span>}
          <Num value={shown.doseCutPct} className="text-7xl font-semibold leading-none tracking-[-0.04em]" />
          <span className="text-4xl font-semibold">%</span>
        </p>
        <p className="mt-1 text-lg text-mint">less PM2.5 today</p>
        <DoseBars shown={shown} preview={preview} />
        <dl className="mt-6 grid grid-cols-2 gap-5 border-t border-white/15 pt-5">
          <BeforeAfter
            label="Like smoking"
            before={result.before.cigarettes}
            after={result.after.cigarettes}
            digits={1}
            unit="cigarettes"
          />
          <BeforeAfter label="Commute CO₂" before={result.before.co2Kg} after={result.after.co2Kg} digits={2} unit="kg a day" />
        </dl>
        <PledgeBox city={city} picked={picked} result={result} pledges={pledges} />
        <p role="status" aria-live="polite" className="sr-only">
          {preview ? "No changes ticked." : `With these changes you breathe in ${result.doseCutPct}% less PM2.5.`}
        </p>
      </div>
    </aside>
  );
}
