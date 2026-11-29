"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useId, useRef, useState } from "react";
import type { AirReport, Wind } from "@/lib/air";
import { compassPoint } from "@/lib/aqi";
import { useOverFooter } from "./AssistantDock";
import { CompassDial } from "./compass/CompassDial";
import { WindDetails } from "./compass/WindDetails";
import { blowingTowards, needleMotion, shortPoint } from "./compass/windModel";
import { EASE } from "./ui";
import { useDismiss } from "./useDismiss";

/** Colour classes for the button and its hover label, on the page and over the green footer. */
const THEMES = {
  light: { button: "border-line bg-surface/85 text-ink", unit: "text-muted", label: "bg-ink text-surface" },
  dark: { button: "border-white/25 bg-white/12 text-white", unit: "text-white/70", label: "bg-white text-forest" },
} as const;

/** Entrance, hover and press motion for the dial button; none under reduced motion. */
function buttonMotion(reduce: boolean) {
  if (reduce) return { initial: false as const };
  return { initial: { opacity: 0, scale: 0.85 }, whileHover: { scale: 1.06 }, whileTap: { scale: 0.95 } };
}

/** A label that slides out on hover or keyboard focus, so the dial reads as a control. Pointer devices only. */
function HoverLabel({ point, className }: { point: string; className: string }) {
  return (
    <span
      className={`pointer-events-none absolute right-full top-1/2 mr-3 -translate-y-1/2 translate-x-2 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium opacity-0 shadow-card transition duration-200 group-hover:translate-x-0 group-hover:opacity-100 group-has-[:focus-visible]:translate-x-0 group-has-[:focus-visible]:opacity-100 ${className}`}
      aria-hidden="true"
    >
      Wind from {shortPoint(point)} · tap for more
    </span>
  );
}

/** True for one render after the wind direction changes, so the needle swings to its new heading. */
function useSettling(bearingKey: number): [boolean, (value: boolean) => void] {
  const [settling, setSettling] = useState(true);
  // Adjusted during render rather than in an effect, as React recommends for state derived from props.
  const [seenKey, setSeenKey] = useState(bearingKey);
  if (bearingKey !== seenKey) {
    setSeenKey(bearingKey);
    setSettling(true);
  }
  return [settling, setSettling];
}

type Theme = (typeof THEMES)[keyof typeof THEMES];

/** The round button: the dial, the speed as visible text, and the rest of its name for screen readers. */
function DialButton({
  wind,
  open,
  panelId,
  theme,
  onToggle,
}: {
  wind: Wind;
  open: boolean;
  panelId: string;
  theme: Theme;
  onToggle: () => void;
}) {
  const reduce = useReducedMotion() ?? false;
  const [settling, setSettling] = useSettling(Math.round(wind.directionDeg));
  const bearing = blowingTowards(wind.directionDeg);
  return (
    <motion.button
      type="button"
      onClick={onToggle}
      onHoverStart={() => !reduce && setSettling(true)}
      aria-expanded={open}
      aria-controls={open ? panelId : undefined}
      {...buttonMotion(reduce)}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.4, ease: EASE, delay: 0.3 }}
      className={`relative grid size-14 cursor-pointer place-items-center rounded-full border shadow-float backdrop-blur-md sm:size-[5.25rem] ${theme.button} ${open ? "ring-2 ring-accent/40" : ""}`}
    >
      <CompassDial
        needle={needleMotion(bearing, wind.speedKmh, { reduce, settling })}
        initialRotate={reduce ? bearing : bearing - 90}
        dark={theme === THEMES.dark}
        onSettled={() => setSettling(false)}
      />
      {/* The visible speed is the start of the accessible name (WCAG 2.5.3); the rest is for screen readers. */}
      <span className="relative flex flex-col items-center leading-none">
        <span className="tabular text-lg font-semibold tracking-tight sm:text-2xl">{Math.round(wind.speedKmh)}</span>{" "}
        <span className={`mt-0.5 text-[0.6rem] font-medium ${theme.unit}`}>km/h</span>
      </span>{" "}
      <span className="sr-only">
        wind from the {compassPoint(wind.directionDeg)}. {open ? "Hide" : "Show"} what it means.
      </span>
    </motion.button>
  );
}

/**
 * A small compass that stays on screen while you scroll, above the Ask button. The arrowhead on the rim points
 * where the wind is blowing to, and the speed sits in the middle. Tap it for what the wind means for smog today.
 */
export function WindCompass({ air, placeName, hidden }: { air: AirReport | null; placeName: string; hidden: boolean }) {
  const theme = THEMES[useOverFooter() ? "dark" : "light"];
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, rootRef, close);
  // The chat panel covers this corner; close the card while it is open.
  if (hidden && open) setOpen(false);

  const wind = air?.wind;
  if (!wind || hidden) return null;
  return (
    <div
      ref={rootRef}
      // Sits just above the bottom-right Ask button (2.75rem tall, with a 0.75rem gap).
      style={{ bottom: "calc(max(1rem, env(safe-area-inset-bottom)) + 3.5rem)" }}
      className="safe-right group fixed z-40 flex justify-end max-sm:-mr-1.5"
    >
      <AnimatePresence>{open && <WindDetails id={panelId} wind={wind} placeName={placeName} onClose={close} />}</AnimatePresence>
      {!open && <HoverLabel point={compassPoint(wind.directionDeg)} className={theme.label} />}
      <DialButton wind={wind} open={open} panelId={panelId} theme={theme} onToggle={() => setOpen((v) => !v)} />
    </div>
  );
}
