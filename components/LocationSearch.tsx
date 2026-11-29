"use client";

import { Crosshair, MapPin } from "@phosphor-icons/react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import type { PlaceResult } from "@/lib/geocode";
import type { Place } from "@/lib/validate";
import { api } from "./ui";

const QUICK: Place[] = [
  { name: "New Delhi", lat: 28.6139, lon: 77.209 },
  { name: "Mumbai", lat: 19.076, lon: 72.8777 },
  { name: "Kolkata", lat: 22.5726, lon: 88.3639 },
  { name: "Lucknow", lat: 26.8467, lon: 80.9462 },
  { name: "Bengaluru", lat: 12.9716, lon: 77.5946 },
];

const DEBOUNCE_MS = 260;

/**
 * Place picker. The field always shows the place being read, offers suggestions as you type
 * (an ARIA combobox), and "Near me" names your area from device coordinates.
 */
export function LocationSearch({
  current,
  onSelect,
  autoLocate = false,
  tone = "default",
}: {
  current: Place;
  onSelect: (place: Place) => void;
  /** Locate silently on mount when the browser has already granted location access. */
  autoLocate?: boolean;
  tone?: "default" | "onPhoto";
}) {
  const inputId = useId();
  const listId = useId();
  const statusId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [busy, setBusy] = useState<"search" | "locate" | null>(null);
  const [message, setMessage] = useState("");
  const tried = useRef(false);

  const value = draft ?? current.name;

  // Suggestions follow the draft, debounced, and stale responses are dropped.
  useEffect(() => {
    const q = draft?.trim() ?? "";
    if (q.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setBusy("search");
      api<{ results: PlaceResult[] }>(`/api/geocode?q=${encodeURIComponent(q)}`, { signal: controller.signal })
        .then((data) => {
          setResults(data.results);
          setOpen(true);
          setActiveIndex(data.results.length ? 0 : -1);
          setMessage(
            data.results.length
              ? `${data.results.length} places found. Use the arrow keys to choose.`
              : "No places found. Try a nearby city.",
          );
        })
        .catch((err: Error) => {
          if (err.name !== "AbortError") setMessage(err.message);
        })
        .finally(() => setBusy((b) => (b === "search" ? null : b)));
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [draft]);

  function choose(place: Place) {
    setDraft(null);
    setOpen(false);
    setResults([]);
    setActiveIndex(-1);
    setMessage("");
    onSelect(place);
  }

  function reset() {
    setDraft(null);
    setOpen(false);
    setActiveIndex(-1);
  }

  function locate(silent = false) {
    if (!("geolocation" in navigator)) {
      if (!silent) setMessage("Location is not available in this browser. Search for your city instead.");
      return;
    }
    setBusy("locate");
    setMessage(silent ? "" : "Finding your area");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(4));
        const lon = Number(pos.coords.longitude.toFixed(4));
        let name = "Your location";
        try {
          const data = await api<{ place: PlaceResult }>(`/api/geocode?lat=${lat}&lon=${lon}`);
          name = data.place.name;
        } catch {
          // The reading still works without an area name.
        }
        setBusy(null);
        choose({ name, lat, lon });
        setMessage(`Showing air for ${name}.`);
      },
      () => {
        setBusy(null);
        if (!silent) setMessage("Location permission was not given. Search for your city instead.");
        else setMessage("");
      },
      { timeout: 10000, maximumAge: 300000 },
    );
  }

  // Only when the visitor has already allowed location for this site: no surprise permission prompt.
  useEffect(() => {
    if (!autoLocate || tried.current) return;
    tried.current = true;
    navigator.permissions
      ?.query({ name: "geolocation" })
      .then((status) => status.state === "granted" && locate(true))
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once when auto-location becomes allowed
  }, [autoLocate]);

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      reset();
      return;
    }
    if (!open || results.length === 0) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActiveIndex((i) => (i + step + results.length) % results.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const r = results[Math.max(0, activeIndex)];
      choose({ name: r.name, lat: r.lat, lon: r.lon });
      inputRef.current?.blur();
    }
  }

  const showList = open && draft !== null && results.length > 0;
  const onPhoto = tone === "onPhoto";

  return (
    <div>
      <div className="relative z-20 flex gap-2">
        <div
          className={`relative min-w-0 flex-1 rounded-full border shadow-soft transition-colors duration-200 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/30 ${onPhoto ? "border-line bg-surface/80 backdrop-blur-md" : "border-line-strong bg-surface"}`}
        >
          <label htmlFor={inputId} className="sr-only">
            City or area
          </label>
          <MapPin
            className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-accent"
            weight="fill"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            id={inputId}
            type="text"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={showList}
            aria-controls={listId}
            aria-activedescendant={showList && activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
            aria-describedby={statusId}
            value={value}
            onChange={(e) => {
              setDraft(e.target.value);
              if (e.target.value.trim().length < 2) setOpen(false);
            }}
            onFocus={(e) => e.currentTarget.select()}
            onBlur={() => setTimeout(reset, 120)}
            onKeyDown={onKeyDown}
            placeholder="Search a city or area"
            autoComplete="off"
            spellCheck={false}
            maxLength={80}
            className="min-h-13 w-full truncate rounded-full bg-transparent pl-11 pr-10 text-base font-medium text-ink outline-none placeholder:font-normal placeholder:text-muted"
          />
          {busy === "search" && (
            <span
              className="absolute right-4 top-1/2 size-4 -translate-y-1/2 animate-spin rounded-full border-2 border-muted border-r-transparent motion-reduce:animate-none"
              aria-hidden="true"
            />
          )}

          {showList && (
            <ul
              id={listId}
              role="listbox"
              aria-label="Matching places"
              className="absolute inset-x-0 top-[calc(100%+0.5rem)] z-30 max-h-80 overflow-auto rounded-card border border-line bg-surface p-1.5 shadow-float"
            >
              {results.map((r, i) => (
                <li
                  key={`${r.lat},${r.lon}`}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === activeIndex}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setActiveIndex(i)}
                  onClick={() => choose({ name: r.name, lat: r.lat, lon: r.lon })}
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
          )}
        </div>

        <button
          type="button"
          onClick={() => locate(false)}
          disabled={busy === "locate"}
          aria-busy={busy === "locate" || undefined}
          className={`inline-flex min-h-13 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border px-4 text-[0.95rem] font-medium text-ink shadow-soft transition duration-200 hover:border-accent active:scale-[0.98] disabled:cursor-wait sm:px-5 ${onPhoto ? "border-line bg-surface/80 backdrop-blur-md" : "border-line-strong bg-surface"}`}
        >
          {busy === "locate" ? (
            <span
              className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none"
              aria-hidden="true"
            />
          ) : (
            <Crosshair className="size-5 text-accent" weight="bold" aria-hidden="true" />
          )}
          {/* Visible words lead the accessible name (WCAG 2.5.3); phones show only the icon. */}
          <span className="sr-only sm:not-sr-only">Near me</span>
          <span className="sr-only">: use my current location</span>
        </button>
      </div>

      <p id={statusId} role="status" aria-live="polite" className="mt-2 min-h-5 px-1 text-sm text-muted">
        {message}
      </p>

      <ul
        className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
        aria-label="Popular cities"
      >
        {QUICK.map((p) => (
          <li key={p.name} className="shrink-0">
            <button
              type="button"
              onClick={() => choose(p)}
              aria-pressed={current.name === p.name}
              className={`min-h-10 cursor-pointer rounded-full border px-4 text-sm font-medium text-muted transition-colors duration-200 hover:border-accent hover:text-ink aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-accent-ink ${onPhoto ? "border-line bg-surface/80 backdrop-blur-md" : "border-line-strong bg-surface"}`}
            >
              {p.name}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
