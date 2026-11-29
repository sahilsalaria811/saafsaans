"use client";

import { useMemo, useState } from "react";
import { compare, suggestSwaps, type Profile } from "@/lib/impact";
import { ResultPanel } from "./impact/ResultPanel";
import { SwapList } from "./impact/SwapList";
import { usePledges } from "./impact/usePledges";

/** Tick changes and watch the day's numbers move, then pledge them anonymously for the city. */
export function ImpactLab({ profile, pm25, city }: { profile: Profile; pm25: number; city: string }) {
  const swaps = useMemo(() => suggestSwaps(profile, pm25), [profile, pm25]);
  const [picked, setPicked] = useState<string[]>([]);
  const pledges = usePledges(city);

  // Ticks for changes that no longer apply (after a profile edit) are ignored rather than cleared.
  const active = useMemo(() => picked.filter((id) => swaps.some((s) => s.id === id)), [picked, swaps]);
  const result = useMemo(() => compare(profile, active, pm25), [profile, active, pm25]);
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

  const toggle = (id: string) => setPicked((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,25rem)] lg:items-start lg:gap-8">
      <SwapList
        swaps={swaps}
        picked={active}
        pm25={pm25}
        onToggle={toggle}
        onPickAll={(all) => setPicked(all ? swaps.map((s) => s.id) : [])}
      />
      <ResultPanel city={city} available={swaps.length} picked={active} result={result} potential={potential} pledges={pledges} />
    </div>
  );
}
