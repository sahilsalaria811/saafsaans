import { motion } from "motion/react";
import type { needleMotion } from "./windModel";

const TICKS = Array.from({ length: 24 }, (_, i) => i * 15).filter((deg) => deg !== 0); // the N label takes the top

/** Colour classes for the dial on the page and over the green footer. */
const THEMES = {
  light: {
    ring: "stroke-line",
    tick: "stroke-line-strong",
    north: "fill-muted",
    head: "fill-accent stroke-accent",
    tail: "fill-surface stroke-accent",
  },
  dark: {
    ring: "stroke-white/25",
    tick: "stroke-white/45",
    north: "fill-white/80",
    head: "fill-mint stroke-mint",
    tail: "fill-forest stroke-mint",
  },
} as const;

/**
 * The compass face: ring, tick marks, "N", and a needle whose arrowhead shows where the wind blows to and whose
 * hollow dot shows where it comes from. Decorative; the button's text carries the reading.
 */
export function CompassDial({
  needle,
  initialRotate,
  dark,
  onSettled,
}: {
  needle: ReturnType<typeof needleMotion>;
  initialRotate: number;
  dark: boolean;
  onSettled: () => void;
}) {
  const theme = THEMES[dark ? "dark" : "light"];
  return (
    <svg viewBox="0 0 64 64" className="absolute inset-0 size-full" aria-hidden="true">
      <circle cx="32" cy="32" r="22.5" fill="none" strokeWidth="0.8" className={theme.ring} />
      {TICKS.map((deg) => {
        const major = deg % 90 === 0;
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
            className={theme.tick}
          />
        );
      })}
      <text x="32" y="9.2" textAnchor="middle" className={`text-[5.5px] font-bold ${theme.north}`}>
        N
      </text>
      <motion.g initial={{ rotate: initialRotate }} animate={needle.animate} transition={needle.transition} onAnimationComplete={onSettled}>
        {/* Full-size invisible disc keeps the group's box centred, so it turns about the dial's centre. */}
        <circle cx="32" cy="32" r="32" fill="none" />
        <path d="M32 1.6 L37.2 11 L32 8.9 L26.8 11 Z" strokeLinejoin="round" strokeWidth="1" className={theme.head} />
        <circle cx="32" cy="58" r="2.1" strokeWidth="1.4" className={theme.tail} />
      </motion.g>
    </svg>
  );
}
