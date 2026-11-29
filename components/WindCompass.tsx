"use client";

import { X } from "@phosphor-icons/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useRef, useState } from "react";
import type { AirReport } from "@/lib/air";
import { compassPoint } from "@/lib/aqi";
import { useOverFooter } from "./AssistantDock";
import { conditionsOf } from "./Conditions";
import { EASE } from "./ui";

/** Below this speed smog does not disperse. Matches the hint the assistant gives the model. */
export const STILL_KMH = 6;

/** Wind strength bands as they matter for smog, with the speed (km/h) each one starts at. */
export const STRENGTHS = [
  { from: 0, label: "Still" },
  { from: STILL_KMH, label: "Light" },
  { from: 15, label: "Breezy" },
  { from: 30, label: "Strong" },
] as const;
/** Top of the strength scale; faster winds pin to the end. */
const SCALE_KMH = 40;

/** What the wind means for smog, in one plain sentence. */
export function windMeaning(speedKmh: number): string {
  if (speedKmh < STILL_KMH) return "Still air. Smog settles and lingers near the ground.";
  if (speedKmh < 15) return "Light breeze. It thins the smog a little.";
  if (speedKmh < 30) return "Breezy. Smog moves on, so the air may clear.";
  return "Strong wind. It clears smog but can raise dust.";
}

const SHORT: Record<string, string> = {
  north: "N",
  "north-east": "NE",
  east: "E",
  "south-east": "SE",
  south: "S",
  "south-west": "SW",
  west: "W",
  "north-west": "NW",
};

const TICKS = Array.from({ length: 24 }, (_, i) => i * 15);

/** Swing past the bearing and settle, like a real compass needle finding its heading. */
const settle = (b: number) => [b - 70, b + 34, b - 18, b + 8, b - 3, b];

/**
 * A small compass that stays on screen while you scroll, above the Ask button. The arrowhead on the rim points
 * where the wind is blowing to, the hollow dot shows where it comes from, and the speed sits in the middle.
 * The needle settles in on load and again on hover, then sways gently, more in a stronger wind.
 * Tap it for what the wind means for smog today.
 */
export function WindCompass({ air, placeName, hidden }: { air: AirReport | null; placeName: string; hidden: boolean }) {
  const reduce = useReducedMotion();
  const overFooter = useOverFooter();
  const [open, setOpen] = useState(false);
  const [settling, setSettling] = useState(true);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const { wind } = conditionsOf(air);
  const bearingKey = wind ? Math.round(wind.directionDeg) : null;

  // A new place or a new reading swings the needle to its new heading (state adjusted during render, not in an effect).
  const [seenKey, setSeenKey] = useState(bearingKey);
  if (bearingKey !== seenKey) {
    setSeenKey(bearingKey);
    setSettling(true);
  }
  // The chat panel covers this corner; close the card while it is open.
  if (hidden && open) setOpen(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onDown = (e: PointerEvent) => !rootRef.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  if (!wind || hidden) return null;

  const speed = Math.round(wind.speedKmh);
  const from = compassPoint(wind.directionDeg);
  const bearing = (wind.directionDeg + 180) % 360; // meteorological "from" turned into the way it blows
  const sway = Math.min(7, Math.max(1.5, wind.speedKmh / 3));
  const dark = overFooter;
  const strength = STRENGTHS.findLastIndex((s) => wind.speedKmh >= s.from);
  const marker = Math.min(1, wind.speedKmh / SCALE_KMH) * 100;

  const needle = reduce
    ? { animate: { rotate: bearing }, transition: { duration: 0 } }
    : settling
      ? { animate: { rotate: settle(bearing) }, transition: { duration: 1.4, ease: "easeOut" as const } }
      : { animate: { rotate: [bearing, bearing + sway, bearing - sway, bearing] }, transition: { duration: 5, ease: "easeInOut" as const, repeat: Infinity } };

  return (
    <div
      ref={rootRef}
      // Sits just above the bottom-right Ask button (which is 3.5rem up, 2.75rem tall, with a 0.75rem gap).
      style={{ bottom: "calc(max(1rem, env(safe-area-inset-bottom)) + 7rem)" }}
      className="safe-right group fixed z-40 flex justify-end max-sm:-mr-1.5"
    >
      <AnimatePresence>
        {open && (
          <motion.div
            id={panelId}
            role="region"
            aria-label="Wind right now"
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: 0.22, ease: EASE }}
            className="glass absolute bottom-full right-0 mb-3 w-[18rem] origin-bottom-right rounded-card border border-line p-4 text-ink shadow-float"
          >
            <div className="flex items-start justify-between gap-3">
              <p className="text-xs font-medium text-muted">Wind in {placeName === "Your location" ? "your area" : placeName}</p>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close wind details"
                className="-mr-1.5 -mt-1.5 grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-muted transition-colors duration-200 hover:bg-surface-2 hover:text-ink"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
            <p className="tabular mt-1 text-lg font-semibold leading-tight tracking-tight">
              {speed} km/h from the {from}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-ink/80">{windMeaning(wind.speedKmh)}</p>

            {/* Where today's wind sits on a still-to-strong scale. */}
            <div className="mt-4" aria-hidden="true">
              <div className="relative h-1.5 rounded-full bg-gradient-to-r from-surface-3 via-mint to-accent">
                <motion.span
                  className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-forest shadow-card"
                  initial={reduce ? false : { left: "0%" }}
                  animate={{ left: `${marker}%` }}
                  transition={{ duration: 0.7, ease: EASE, delay: 0.1 }}
                />
              </div>
              <div className="mt-2 grid grid-cols-4 text-[0.68rem] text-muted">
                {STRENGTHS.map((s, i) => (
                  <span key={s.label} className={`${i === 3 ? "text-right" : i > 0 ? "text-center" : ""} ${i === strength ? "font-semibold text-accent" : ""}`}>
                    {s.label}
                  </span>
                ))}
              </div>
            </div>

            <p className="mt-3 border-t border-line pt-3 text-xs leading-relaxed text-muted">The white lines over the photo at the top move with this wind.</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* A label slides out on hover or keyboard focus, so the dial reads as a control. Pointer devices only. */}
      {!open && (
        <span
          className={`pointer-events-none absolute right-full top-1/2 mr-3 -translate-y-1/2 translate-x-2 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium opacity-0 shadow-card transition duration-200 group-hover:translate-x-0 group-hover:opacity-100 group-has-[:focus-visible]:translate-x-0 group-has-[:focus-visible]:opacity-100 ${
            dark ? "bg-white text-forest" : "bg-ink text-surface"
          }`}
          aria-hidden="true"
        >
          Wind from {SHORT[from]} · tap for more
        </span>
      )}

      <motion.button
        type="button"
        onClick={() => setOpen((v) => !v)}
        onHoverStart={() => !reduce && !settling && setSettling(true)}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={`Wind ${speed} km/h from the ${from}. ${open ? "Hide" : "Show"} what it means.`}
        initial={reduce ? false : { opacity: 0, scale: 0.85 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4, ease: EASE, delay: 0.3 }}
        whileHover={reduce ? undefined : { scale: 1.06 }}
        whileTap={reduce ? undefined : { scale: 0.95 }}
        className={`relative grid size-14 cursor-pointer place-items-center rounded-full border shadow-float backdrop-blur-md sm:size-[5.25rem] ${
          dark ? "border-white/25 bg-white/12 text-white" : "border-line bg-surface/85 text-ink"
        } ${open ? "ring-2 ring-accent/40" : ""}`}
      >
        <svg viewBox="0 0 64 64" className="absolute inset-0 size-full" aria-hidden="true">
          <circle cx="32" cy="32" r="22.5" fill="none" strokeWidth="0.8" className={dark ? "stroke-white/25" : "stroke-line"} />
          {TICKS.map((deg) => {
            const major = deg % 90 === 0;
            if (deg === 0) return null; // the N label takes the top position
            return (
              <line
                key={deg}
                x1="32"
                y1={major ? 4 : 5}
                x2="32"
                y2={major ? 8.5 : 6.8}
                transform={`rotate(${deg} 32 32)`}
                strokeWidth={major ? 1.3 : 0.8}
                strokeLinecap="round"
                className={dark ? "stroke-white/45" : "stroke-line-strong"}
              />
            );
          })}
          <text x="32" y="9.2" textAnchor="middle" className={`text-[5.5px] font-bold ${dark ? "fill-white/80" : "fill-muted"}`}>
            N
          </text>
          <motion.g
            initial={{ rotate: reduce ? bearing : bearing - 90 }}
            animate={needle.animate}
            transition={needle.transition}
            onAnimationComplete={() => settling && setSettling(false)}
          >
            {/* Full-size invisible disc keeps the group's box centred, so it turns about the dial's centre. */}
            <circle cx="32" cy="32" r="32" fill="none" />
            {/* Where it blows to: a solid arrowhead on the outer rim. Where it comes from: a hollow dot opposite. */}
            <path d="M32 1.6 L37.2 11 L32 8.9 L26.8 11 Z" strokeLinejoin="round" strokeWidth="1" className={dark ? "fill-mint stroke-mint" : "fill-accent stroke-accent"} />
            <circle cx="32" cy="58" r="2.1" strokeWidth="1.4" className={dark ? "fill-forest stroke-mint" : "fill-surface stroke-accent"} />
          </motion.g>
        </svg>
        <span className="relative flex flex-col items-center leading-none" aria-hidden="true">
          <span className="tabular text-lg font-semibold tracking-tight sm:text-2xl">{speed}</span>
          <span className={`mt-0.5 text-[0.6rem] font-medium ${dark ? "text-white/70" : "text-muted"}`}>km/h</span>
        </span>
      </motion.button>
    </div>
  );
}
