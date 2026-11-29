import { CATEGORIES } from "@/lib/aqi";

/** The gauge sweeps 240 degrees, from lower left (-120) over the top (0) to lower right (+120). */
const SWEEP = 240;
/** Top of the India NAQI scale, where the gauge ends. */
export const SCALE_MAX = 500;

/** Angle in degrees (0 at the top, clockwise) for an AQI value, clamped to the scale. */
export function angleFor(aqi: number): number {
  const t = Math.min(1, Math.max(0, aqi / SCALE_MAX));
  return -SWEEP / 2 + t * SWEEP;
}

/** Point on a circle for an angle measured clockwise from the top. */
export function polar(cx: number, cy: number, r: number, deg: number): { x: number; y: number } {
  const rad = (deg * Math.PI) / 180;
  return { x: cx + r * Math.sin(rad), y: cy - r * Math.cos(rad) };
}

/** A circle in SVG coordinates. */
export interface Circle {
  cx: number;
  cy: number;
  r: number;
}

/** SVG path for a clockwise arc of `circle` between two angles. */
export function arcPath({ cx, cy, r }: Circle, from: number, to: number): string {
  const a = polar(cx, cy, r, from);
  const b = polar(cx, cy, r, to);
  const large = to - from > 180 ? 1 : 0;
  return `M ${a.x.toFixed(2)} ${a.y.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${b.x.toFixed(2)} ${b.y.toFixed(2)}`;
}

/** One arc per NAQI band, sized by its range, with a small gap between bands. */
export function bandArcs(cx: number, cy: number, r: number, gapDeg = 1.6): { level: number; d: string }[] {
  return CATEGORIES.map((c, i) => {
    const lo = i === 0 ? 0 : CATEGORIES[i - 1].max;
    const from = angleFor(lo) + (i === 0 ? 0 : gapDeg / 2);
    const to = angleFor(c.max) - (i === CATEGORIES.length - 1 ? 0 : gapDeg / 2);
    return { level: c.level, d: arcPath({ cx, cy, r }, from, to) };
  });
}
