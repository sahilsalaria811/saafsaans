import { Crosshair, MapPin } from "@phosphor-icons/react";
import type { PlaceResult } from "@/lib/geocode";
import type { Place } from "@/lib/validate";

/** One-tap cities, for visitors who would rather not type. */
const QUICK: Place[] = [
  { name: "New Delhi", lat: 28.6139, lon: 77.209 },
  { name: "Mumbai", lat: 19.076, lon: 72.8777 },
  { name: "Kolkata", lat: 22.5726, lon: 88.3639 },
  { name: "Lucknow", lat: 26.8467, lon: 80.9462 },
  { name: "Bengaluru", lat: 12.9716, lon: 77.5946 },
];

/** A small spinner for busy states. */
export function Spinner({ className = "" }: { className?: string }) {
  return (
    <span
      className={`size-4 animate-spin rounded-full border-2 border-r-transparent motion-reduce:animate-none ${className}`}
      aria-hidden="true"
    />
  );
}

/** The combobox's popup: matching places, the active one highlighted, chosen by click or Enter. */
export function SuggestionList({
  id,
  results,
  activeIndex,
  onHover,
  onChoose,
}: {
  id: string;
  results: PlaceResult[];
  activeIndex: number;
  onHover: (index: number) => void;
  onChoose: (place: Place) => void;
}) {
  return (
    <ul
      id={id}
      role="listbox"
      aria-label="Matching places"
      className="absolute inset-x-0 top-[calc(100%+0.5rem)] z-30 max-h-80 overflow-auto rounded-card border border-line bg-surface p-1.5 shadow-float"
    >
      {results.map((r, i) => (
        <li
          key={`${r.lat},${r.lon}`}
          id={`${id}-${i}`}
          role="option"
          aria-selected={i === activeIndex}
          // Keep focus in the field so the choice is not lost to a blur.
          onMouseDown={(e) => e.preventDefault()}
          onMouseEnter={() => onHover(i)}
          onClick={() => onChoose({ name: r.name, lat: r.lat, lon: r.lon })}
          className="flex min-h-12 cursor-pointer items-center gap-3 rounded-field px-3 py-2 aria-selected:bg-surface-2"
        >
          <MapPin className="size-4.5 shrink-0 text-muted" aria-hidden="true" />
          <span className="min-w-0">
            <span className="block truncate font-medium leading-tight">{r.name}</span>
            {r.region && <span className="block truncate text-sm text-muted">{r.region}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** "Near me": reads the device location. Its visible words lead the accessible name (WCAG 2.5.3); phones show only the icon. */
export function NearMeButton({ busy, surface, onClick }: { busy: boolean; surface: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      aria-busy={busy || undefined}
      className={`inline-flex min-h-13 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border px-4 text-[0.95rem] font-medium text-ink shadow-soft transition duration-200 hover:border-accent active:scale-[0.98] disabled:cursor-wait sm:px-5 ${surface}`}
    >
      {busy ? <Spinner className="border-current" /> : <Crosshair className="size-5 text-accent" weight="bold" aria-hidden="true" />}
      <span className="sr-only sm:not-sr-only">Near me</span>
      <span className="sr-only">: use my current location</span>
    </button>
  );
}

/** Popular cities as toggle buttons; the one being read is pressed. */
export function QuickCities({ current, surface, onPick }: { current: Place; surface: string; onPick: (place: Place) => void }) {
  return (
    <ul
      className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
      aria-label="Popular cities"
    >
      {QUICK.map((p) => (
        <li key={p.name} className="shrink-0">
          <button
            type="button"
            onClick={() => onPick(p)}
            aria-pressed={current.name === p.name}
            className={`min-h-10 cursor-pointer rounded-full border px-4 text-sm font-medium text-muted transition-colors duration-200 hover:border-accent hover:text-ink aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-accent-ink ${surface}`}
          >
            {p.name}
          </button>
        </li>
      ))}
    </ul>
  );
}
