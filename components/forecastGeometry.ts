import { CATEGORIES, formatHour, type ForecastHour, type TimeWindow } from "@/lib/aqi";

/** One hourly bar of the forecast chart, in SVG coordinates. */
export interface Bar {
  /** Left edge, width, top and height of the bar in pixels. */
  x: number;
  w: number;
  y: number;
  h: number;
  /** Centre of the bar, used for the scrubber and tooltip. */
  cx: number;
  level: number;
  inBest: boolean;
  inWorst: boolean;
}

/** Everything needed to draw the forecast chart at a given size. */
export interface BarChart {
  width: number;
  height: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
  /** Horizontal distance between bar centres. */
  step: number;
  yMax: number;
  bars: Bar[];
  gridlines: { value: number; y: number }[];
  ticks: { x: number; label: string }[];
  best: { x0: number; x1: number; cx: number } | null;
  worst: { x0: number; x1: number; cx: number } | null;
}

const BOUNDARIES = [0, ...CATEGORIES.map((c) => c.max)];

/** Smallest NAQI band boundary that leaves headroom above the peak, so gridlines double as category edges. */
export function niceMax(peak: number): number {
  return BOUNDARIES.find((b) => b >= 100 && peak * 1.1 <= b) ?? 500;
}

/** Index of a window's first hour in the forecast, or -1 when it is not in view. */
function indexOf(hours: readonly ForecastHour[], window: TimeWindow | null): number {
  return window ? hours.findIndex((h) => h.time === window.start) : -1;
}

/**
 * Hourly AQI as rounded bars, in pixel space for a given rendered size. Pure, so the component can memoise it.
 * Each two-hour window (cleanest and most polluted) is marked across its two bars.
 */
export function buildBars(
  hours: readonly ForecastHour[],
  { best, worst }: { best: TimeWindow | null; worst: TimeWindow | null },
  { width, height }: { width: number; height: number },
): BarChart {
  const left = 34;
  const right = width - 4;
  const top = 34;
  const bottom = height - 26;
  const n = Math.max(1, hours.length);
  const step = (right - left) / n;
  const gap = Math.max(2, Math.min(6, step * 0.28));
  const w = Math.max(2, step - gap);
  const yMax = niceMax(Math.max(0, ...hours.map((h) => h.aqi)));
  const y = (v: number) => bottom - (Math.min(Math.max(v, 0), yMax) / yMax) * (bottom - top);

  const bi = indexOf(hours, best);
  const wi = indexOf(hours, worst);
  const bars = hours.map((h, i) => {
    const x = left + i * step + gap / 2;
    // A visible stub even for very clean hours, so no hour looks missing.
    const yTop = Math.min(y(h.aqi), bottom - 4);
    return {
      x,
      w,
      y: yTop,
      h: bottom - yTop,
      cx: x + w / 2,
      level: h.level,
      inBest: bi >= 0 && (i === bi || i === bi + 1),
      inWorst: wi >= 0 && (i === wi || i === wi + 1),
    };
  });

  const region = (i: number) =>
    i >= 0 && i < hours.length
      ? { x0: left + i * step, x1: left + Math.min(hours.length, i + 2) * step, cx: left + (i + Math.min(2, hours.length - i) / 2) * step }
      : null;

  const gridlines = BOUNDARIES.filter((b) => b > 0 && b <= yMax && b % 100 === 0).map((value) => ({ value, y: y(value) }));
  const every = width < 520 ? 6 : 3;
  const ticks = hours.flatMap((h, i) =>
    i % every === 0 ? [{ x: left + i * step + step / 2, label: i === 0 ? "Now" : formatHour(h.hour).replace(" ", "") }] : [],
  );

  return { width, height, left, right, top, bottom, step, yMax, bars, gridlines, ticks, best: region(bi), worst: region(wi) };
}

/** A compact 24-hour line for the hero, with its points and the cleanest window's span. */
export interface Spark {
  /** Smooth line through every hour, in a width by height box with `pad` kept clear at top and bottom. */
  path: string;
  points: { x: number; y: number; level: number }[];
  /** Horizontal span of the cleanest window, if it falls inside the forecast. */
  best: { x: number; w: number } | null;
}

/** A compact 24-hour AQI line for the hero. The y scale fits the data so the shape of the day is visible. */
export function buildSpark(
  hours: ForecastHour[],
  best: TimeWindow | null,
  { width, height, pad = 3 }: { width: number; height: number; pad?: number },
): Spark {
  if (hours.length === 0) return { path: "", points: [], best: null };
  const values = hours.map((h) => h.aqi);
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo || 1;
  const step = hours.length > 1 ? width / (hours.length - 1) : 0;
  const points = hours.map((h, i) => ({
    x: i * step,
    y: hi === lo ? height / 2 : pad + (1 - (h.aqi - lo) / span) * (height - pad * 2),
    level: h.level,
  }));
  // Catmull-Rom to cubic Bezier at a low tension, so the line reads as a trend rather than a zigzag.
  let path = `M${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const t = 6;
    const c1y = Math.min(height - pad, Math.max(pad, p1.y + (p2.y - p0.y) / t));
    const c2y = Math.min(height - pad, Math.max(pad, p2.y - (p3.y - p1.y) / t));
    path += ` C${(p1.x + (p2.x - p0.x) / t).toFixed(1)} ${c1y.toFixed(1)} ${(p2.x - (p3.x - p1.x) / t).toFixed(1)} ${c2y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  let bestSpan: Spark["best"] = null;
  if (best) {
    const i = hours.findIndex((h) => h.time === best.start);
    if (i !== -1) bestSpan = { x: Math.max(0, i * step - step / 2), w: Math.min(width, step * 2) };
  }
  return { path, points, best: bestSpan };
}

/**
 * The day's biggest move from now, in a few plain words: "Easing to 112 by 2 pm", "Rising to 360 by 11 pm"
 * or "Steady through the day". Small drift (under 10% or 15 points) counts as steady.
 */
export function daySummary(now: number, best: TimeWindow | null, worst: TimeWindow | null): string {
  const margin = Math.max(15, now * 0.1);
  const drop = best ? now - best.aqi : 0;
  const rise = worst ? worst.aqi - now : 0;
  if (best && drop >= margin && drop >= rise) return `Easing to ${best.aqi} by ${formatHour(best.startHour)}`;
  if (worst && rise >= margin) return `Rising to ${worst.aqi} by ${formatHour(worst.startHour)}`;
  return "Steady through the day";
}
