"use client";

import { ArrowRight, Barbell, Car, Check, Door, Fan, Flame, HandHeart, Lightning, ShieldCheck, Train } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { compare, suggestSwaps, type Profile, type SwapEffect } from "@/lib/impact";
import type { CityPledges } from "@/lib/pledges";
import { EASE, Num, api, post } from "./ui";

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

/** Short effect tags for a swap card, so the saving is the first thing the eye lands on. */
function EffectTags({ swap }: { swap: SwapEffect }) {
  const tags: string[] = [];
  if (swap.doseCutPct > 0) tags.push(`${swap.doseCutPct}% less PM2.5`);
  if (swap.co2SavedKg > 0) tags.push(`${swap.co2SavedKg} kg less CO₂ a day`);
  if (tags.length === 0) tags.push("Cleaner air for the street");
  return (
    <span className="mt-2 flex flex-wrap gap-1.5">
      {tags.map((t) => (
        <span key={t} className="tabular rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-medium text-accent">
          {t}
        </span>
      ))}
    </span>
  );
}

/** A before and after pair on the result panel. */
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

/** Step 3: tick swaps and watch the day's numbers move, then pledge them anonymously. */
export function ImpactLab({ profile, pm25, city }: { profile: Profile; pm25: number; city: string }) {
  const swaps = useMemo(() => suggestSwaps(profile, pm25), [profile, pm25]);
  const [picked, setPicked] = useState<string[]>([]);
  const [pledgeState, setPledges] = useState<CityPledges | null>(null);
  const [pledging, setPledging] = useState(false);
  const [pledgedCity, setPledgedCity] = useState("");
  const [message, setMessage] = useState("");
  const pledges = pledgeState?.city === city ? pledgeState : null;
  const pledged = pledgedCity === city;

  const active = useMemo(() => picked.filter((id) => swaps.some((s) => s.id === id)), [picked, swaps]);
  const result = useMemo(() => compare(profile, active, pm25), [profile, active, pm25]);

  useEffect(() => {
    const controller = new AbortController();
    api<CityPledges>(`/api/pledges?city=${encodeURIComponent(city)}`, { signal: controller.signal })
      .then((data) => setPledges({ ...data, city }))
      .catch(() => undefined);
    return () => controller.abort();
  }, [city]);

  const toggle = (id: string) => setPicked((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  async function pledge() {
    setPledging(true);
    setMessage("");
    try {
      setPledges({ ...(await post<CityPledges>("/api/pledges", { city, swaps: active })), city });
      setPledgedCity(city);
      setMessage("Pledge counted. Thank you for cleaner air on your street.");
    } catch (err) {
      setMessage((err as Error).message);
    } finally {
      setPledging(false);
    }
  }

  const { before, after } = result;
  const ratio = before.doseUg > 0 ? Math.max(0.02, Math.min(1, after.doseUg / before.doseUg)) : 1;
  // The ceiling: what every relevant change together would do. Shown before anything is ticked.
  const potential = useMemo(
    () =>
      compare(
        profile,
        swaps.map((s) => s.id),
        pm25,
      ),
    [profile, swaps, pm25],
  );
  const potentialRatio = before.doseUg > 0 ? Math.max(0.02, Math.min(1, potential.after.doseUg / before.doseUg)) : 1;
  const allPicked = swaps.length > 0 && active.length === swaps.length;
  const none = active.length === 0;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,25rem)] lg:items-start lg:gap-8">
      <fieldset className="min-w-0">
        <div className="mb-3 flex items-center justify-between gap-4">
          <legend className="text-base font-semibold">Changes you could make today</legend>
          {swaps.length > 1 && (
            <button
              type="button"
              onClick={() => setPicked(allPicked ? [] : swaps.map((s) => s.id))}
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
                <label className="flex min-h-11 cursor-pointer items-center gap-4 rounded-card border border-line bg-surface p-4 transition-colors duration-200 hover:border-accent/60 has-checked:border-accent has-checked:bg-accent-soft/60 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent sm:p-5">
                  <input type="checkbox" className="peer sr-only" checked={active.includes(swap.id)} onChange={() => toggle(swap.id)} />
                  <span className="grid size-11 shrink-0 place-items-center rounded-field bg-surface-2 text-accent">{ICONS[swap.id]}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium leading-snug">{swap.label}</span>
                    <EffectTags swap={swap} />
                  </span>
                  <span
                    className="grid size-6 shrink-0 place-items-center rounded-full border border-line-strong text-transparent transition-colors duration-150 peer-checked:border-accent peer-checked:bg-accent peer-checked:text-accent-ink"
                    aria-hidden="true"
                  >
                    <Check className="size-3.5" weight="bold" />
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-4 text-xs leading-relaxed text-muted">
          Estimates from a simple exposure model using today&apos;s PM2.5 of {Math.round(pm25)} µg/m³. Pledges are anonymous counts only.
        </p>
      </fieldset>

      {/* The result stays beside the list on wide screens, so every tick visibly moves the numbers. */}
      <aside aria-label="Effect of your changes" className="lg:sticky lg:top-24">
        <div className="overflow-hidden rounded-card bg-gradient-to-br from-forest via-[#08503f] to-accent p-6 text-white shadow-card sm:p-7">
          <p className="text-sm text-white/75">
            {none
              ? `Make all ${swaps.length} changes and you could breathe in`
              : `With ${active.length} ${active.length === 1 ? "change" : "changes"}, you breathe in`}
          </p>
          <p className="mt-2 flex items-baseline gap-1">
            {none && <span className="mr-1 text-2xl font-semibold text-white/70">up to</span>}
            <Num
              value={none ? potential.doseCutPct : result.doseCutPct}
              className="text-7xl font-semibold leading-none tracking-[-0.04em]"
            />
            <span className="text-4xl font-semibold">%</span>
          </p>
          <p className="mt-1 text-lg text-mint">less PM2.5 today</p>

          <div className="mt-6 grid gap-3" aria-hidden="true">
            <div>
              <div className="flex justify-between text-xs text-white/70">
                <span>As things are</span>
                <span className="tabular">{Math.round(before.doseUg)} µg</span>
              </div>
              <div className="mt-1.5 h-2.5 rounded-full bg-white/25" />
            </div>
            <div>
              <div className="flex justify-between text-xs text-white/70">
                <span>{none ? "With all changes" : "With your changes"}</span>
                <span className="tabular">{Math.round(none ? potential.after.doseUg : after.doseUg)} µg</span>
              </div>
              <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-white/10">
                <motion.div
                  className="h-full origin-left rounded-full bg-mint"
                  initial={false}
                  animate={{ scaleX: none ? potentialRatio : ratio, opacity: none ? 0.45 : 1 }}
                  transition={{ duration: 0.6, ease: EASE }}
                />
              </div>
            </div>
          </div>

          <dl className="mt-6 grid grid-cols-2 gap-5 border-t border-white/15 pt-5">
            <BeforeAfter label="Like smoking" before={before.cigarettes} after={after.cigarettes} digits={1} unit="cigarettes" />
            <BeforeAfter label="Commute CO₂" before={before.co2Kg} after={after.co2Kg} digits={2} unit="kg a day" />
          </dl>

          <div className="mt-6 border-t border-white/15 pt-5">
            <p className="text-sm text-white/75">
              {pledges && pledges.households > 0
                ? `${pledges.households} ${pledges.households === 1 ? "household" : "households"} in ${city} pledged so far.`
                : `Be the first household in ${city} to pledge.`}
              {result.co2SavedSeasonKg > 0 && ` Your changes keep ${result.co2SavedSeasonKg} kg of CO₂ out of the air this smog season.`}
            </p>
            <button
              type="button"
              onClick={pledge}
              disabled={none || pledged || pledging}
              aria-busy={pledging || undefined}
              className="mt-4 inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-white px-6 font-semibold text-forest transition duration-200 hover:bg-mint active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-white/20 disabled:text-white/60"
            >
              {pledging ? (
                <span
                  className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none"
                  aria-hidden="true"
                />
              ) : (
                <HandHeart className="size-5" aria-hidden="true" />
              )}
              {pledged
                ? "Pledged, thank you"
                : none
                  ? "Tick a change to pledge"
                  : `Pledge ${active.length} ${active.length === 1 ? "change" : "changes"}`}
            </button>
            <p role="status" aria-live="polite" className="mt-2 min-h-5 text-center text-sm text-mint">
              {message}
            </p>
          </div>

          <p role="status" aria-live="polite" className="sr-only">
            {none ? "No changes ticked." : `With these changes you breathe in ${result.doseCutPct}% less PM2.5.`}
          </p>
        </div>
      </aside>
    </div>
  );
}
