/**
 * @fileoverview Pure wind helpers for the floating compass: what a wind speed means for smog, where it sits on a
 * still-to-strong scale, and how the needle should move. No React, so every rule is unit tested.
 */
import { STILL_AIR_KMH } from "@/lib/aqi";

/** Wind strength bands as they matter for smog, with the speed (km/h) each one starts at. */
export const STRENGTHS = [
  { from: 0, label: "Still" },
  { from: STILL_AIR_KMH, label: "Light" },
  { from: 15, label: "Breezy" },
  { from: 30, label: "Strong" },
] as const;

/** Top of the strength scale; faster winds pin to the end. */
const SCALE_KMH = 40;

const SHORT_POINTS: Record<string, string> = {
  north: "N",
  "north-east": "NE",
  east: "E",
  "south-east": "SE",
  south: "S",
  "south-west": "SW",
  west: "W",
  "north-west": "NW",
};

/** What the wind means for smog, in one plain sentence. */
export function windMeaning(speedKmh: number): string {
  if (speedKmh < STILL_AIR_KMH) return "Still air. Smog settles and lingers near the ground.";
  if (speedKmh < 15) return "Light breeze. It thins the smog a little.";
  if (speedKmh < 30) return "Breezy. Smog moves on, so the air may clear.";
  return "Strong wind. It clears smog but can raise dust.";
}

/** Index into `STRENGTHS` for a speed. */
export function strengthIndex(speedKmh: number): number {
  return STRENGTHS.findLastIndex((s) => speedKmh >= s.from);
}

/** Marker position on the strength scale, as a percentage from 0 to 100. */
export function scalePosition(speedKmh: number): number {
  return Math.min(1, Math.max(0, speedKmh / SCALE_KMH)) * 100;
}

/** "NE" for "north-east". */
export function shortPoint(point: string): string {
  return SHORT_POINTS[point] ?? point;
}

/** The bearing the wind blows towards, from the meteorological bearing it comes from. */
export function blowingTowards(fromDeg: number): number {
  return (fromDeg + 180) % 360;
}

type Needle = { animate: { rotate: number | number[] }; transition: Record<string, unknown> };

/**
 * How the needle moves. Still under reduced motion; otherwise it swings past the heading and settles, like a real
 * compass, then sways gently, more in a stronger wind.
 */
export function needleMotion(bearing: number, speedKmh: number, { reduce, settling }: { reduce: boolean; settling: boolean }): Needle {
  if (reduce) return { animate: { rotate: bearing }, transition: { duration: 0 } };
  if (settling) {
    return {
      animate: { rotate: [bearing - 70, bearing + 34, bearing - 18, bearing + 8, bearing - 3, bearing] },
      transition: { duration: 1.4, ease: "easeOut" },
    };
  }
  const sway = Math.min(7, Math.max(1.5, speedKmh / 3));
  return {
    animate: { rotate: [bearing, bearing + sway, bearing - sway, bearing] },
    transition: { duration: 5, ease: "easeInOut", repeat: Infinity },
  };
}
