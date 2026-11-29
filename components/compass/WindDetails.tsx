import { X } from "@phosphor-icons/react";
import { motion, useReducedMotion } from "motion/react";
import type { Wind } from "@/lib/air";
import { compassPoint } from "@/lib/aqi";
import { EASE } from "../ui";
import { STRENGTHS, scalePosition, strengthIndex, windMeaning } from "./windModel";

/** Label alignment under the four-step strength scale. */
const ALIGN = ["", "text-center", "text-center", "text-right"];

/** Where today's wind sits on a still-to-strong scale. Decorative: the sentence above says the same. */
function StrengthScale({ speedKmh }: { speedKmh: number }) {
  const reduce = useReducedMotion();
  const current = strengthIndex(speedKmh);
  return (
    <div className="mt-4" aria-hidden="true">
      <div className="relative h-1.5 rounded-full bg-gradient-to-r from-surface-3 via-mint to-accent">
        <motion.span
          className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-forest shadow-card"
          initial={reduce ? false : { left: "0%" }}
          animate={{ left: `${scalePosition(speedKmh)}%` }}
          transition={{ duration: 0.7, ease: EASE, delay: 0.1 }}
        />
      </div>
      <div className="mt-2 grid grid-cols-4 text-[0.68rem] text-muted">
        {STRENGTHS.map((s, i) => (
          <span key={s.label} className={`${ALIGN[i]} ${i === current ? "font-semibold text-accent" : ""}`}>
            {s.label}
          </span>
        ))}
      </div>
    </div>
  );
}

/** The card the compass opens: speed and direction, what it means for smog, and where it sits on the scale. */
export function WindDetails({ id, wind, placeName, onClose }: { id: string; wind: Wind; placeName: string; onClose: () => void }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      id={id}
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
          onClick={onClose}
          aria-label="Close wind details"
          className="-mr-1.5 -mt-1.5 grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-muted transition-colors duration-200 hover:bg-surface-2 hover:text-ink"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
      <p className="tabular mt-1 text-lg font-semibold leading-tight tracking-tight">
        {Math.round(wind.speedKmh)} km/h from the {compassPoint(wind.directionDeg)}
      </p>
      <p className="mt-2 text-sm leading-relaxed text-ink/80">{windMeaning(wind.speedKmh)}</p>
      <StrengthScale speedKmh={wind.speedKmh} />
      <p className="mt-3 border-t border-line pt-3 text-xs leading-relaxed text-muted">
        The white lines over the photo at the top move with this wind.
      </p>
    </motion.div>
  );
}
