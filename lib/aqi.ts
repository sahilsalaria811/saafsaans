/**
 * India National Air Quality Index (NAQI, CPCB) helpers.
 * Concentrations are µg/m³, except CO which is mg/m³.
 */
export type PollutantKey = "pm2_5" | "pm10" | "no2" | "o3" | "so2" | "co";
/** Concentrations by pollutant: µg/m³, except CO in mg/m³. Missing pollutants are left out. */
export type Pollutants = Partial<Record<PollutantKey, number>>;

/** Each row: [concLow, concHigh, indexLow, indexHigh]. */
type Row = readonly [number, number, number, number];

const BREAKPOINTS: Record<PollutantKey, readonly Row[]> = {
  pm2_5: [
    [0, 30, 0, 50],
    [30, 60, 51, 100],
    [60, 90, 101, 200],
    [90, 120, 201, 300],
    [120, 250, 301, 400],
    [250, 500, 401, 500],
  ],
  pm10: [
    [0, 50, 0, 50],
    [50, 100, 51, 100],
    [100, 250, 101, 200],
    [250, 350, 201, 300],
    [350, 430, 301, 400],
    [430, 600, 401, 500],
  ],
  no2: [
    [0, 40, 0, 50],
    [40, 80, 51, 100],
    [80, 180, 101, 200],
    [180, 280, 201, 300],
    [280, 400, 301, 400],
    [400, 600, 401, 500],
  ],
  o3: [
    [0, 50, 0, 50],
    [50, 100, 51, 100],
    [100, 168, 101, 200],
    [168, 208, 201, 300],
    [208, 748, 301, 400],
    [748, 1000, 401, 500],
  ],
  so2: [
    [0, 40, 0, 50],
    [40, 80, 51, 100],
    [80, 380, 101, 200],
    [380, 800, 201, 300],
    [800, 1600, 301, 400],
    [1600, 2400, 401, 500],
  ],
  co: [
    [0, 1, 0, 50],
    [1, 2, 51, 100],
    [2, 10, 101, 200],
    [10, 17, 201, 300],
    [17, 34, 301, 400],
    [34, 50, 401, 500],
  ],
};

/** The six pollutants on the India NAQI scale. */
export const POLLUTANT_KEYS = Object.keys(BREAKPOINTS) as PollutantKey[];

/** Display names for the pollutants, with subscripts. */
export const POLLUTANT_LABELS: Record<PollutantKey, string> = {
  pm2_5: "PM2.5",
  pm10: "PM10",
  no2: "NO₂",
  o3: "Ozone",
  so2: "SO₂",
  co: "CO",
};

/** One NAQI band: its level (0 to 5), name, upper AQI bound and health advice. */
export interface Category {
  level: 0 | 1 | 2 | 3 | 4 | 5;
  max: number;
  label: string;
  advice: string;
}

/** The six India NAQI bands, from Good to Severe, as published by CPCB. */
export const CATEGORIES: readonly Category[] = [
  { level: 0, max: 50, label: "Good", advice: "Air is clean. Enjoy outdoor time and air out your home." },
  { level: 1, max: 100, label: "Satisfactory", advice: "Fine for most people. Sensitive people may feel minor discomfort." },
  { level: 2, max: 200, label: "Moderate", advice: "People with asthma, heart or lung disease should limit long outdoor exertion." },
  { level: 3, max: 300, label: "Poor", advice: "Long exposure causes discomfort for most people. Cut outdoor exertion and mask up." },
  {
    level: 4,
    max: 400,
    label: "Very Poor",
    advice: "Prolonged exposure can cause respiratory illness. Stay indoors where you can and wear an N95 outside.",
  },
  {
    level: 5,
    max: 500,
    label: "Severe",
    advice: "Affects even healthy people. Avoid going out, keep windows shut and clean the air indoors.",
  },
];

/** Sub-index (0-500) for one pollutant, or null when the value is unusable. */
export function subIndex(pollutant: PollutantKey, concentration: unknown): number | null {
  const rows = BREAKPOINTS[pollutant];
  if (!rows || typeof concentration !== "number" || !Number.isFinite(concentration) || concentration < 0) return null;
  for (const [cLo, cHi, iLo, iHi] of rows) {
    if (concentration <= cHi) {
      return Math.round(iLo + ((concentration - cLo) / (cHi - cLo)) * (iHi - iLo));
    }
  }
  return 500;
}

/** The NAQI band an AQI value falls in. */
export function categoryFor(aqi: number): Category {
  return CATEGORIES.find((c) => aqi <= c.max) ?? CATEGORIES[CATEGORIES.length - 1];
}

/** An overall AQI with its band and the pollutant that set it. */
export interface AqiResult {
  aqi: number;
  dominant: PollutantKey;
  subIndices: Partial<Record<PollutantKey, number>>;
  category: Category;
}

/** Overall AQI is the worst pollutant sub-index. */
export function computeAqi(pollutants: Pollutants): AqiResult | null {
  let aqi = -1;
  let dominant: PollutantKey | null = null;
  const subIndices: Partial<Record<PollutantKey, number>> = {};
  for (const key of POLLUTANT_KEYS) {
    const value = subIndex(key, pollutants?.[key]);
    if (value === null) continue;
    subIndices[key] = value;
    if (value > aqi) {
      aqi = value;
      dominant = key;
    }
  }
  if (dominant === null) return null;
  return { aqi, dominant, subIndices, category: categoryFor(aqi) };
}

/** One hour of the forecast: local time, AQI, band and PM2.5. */
export interface ForecastHour {
  time: string;
  hour: number;
  aqi: number;
  level: number;
  pm2_5: number;
}

/** A two-hour window of the forecast and its average AQI. */
export interface TimeWindow {
  start: string;
  startHour: number;
  endHour: number;
  aqi: number;
}

/** Cleanest and dirtiest two-hour waking-hours windows in an hourly forecast. */
export function findWindows(
  forecast: readonly ForecastHour[],
  { from = 5, to = 21 }: { from?: number; to?: number } = {},
): { best: TimeWindow | null; worst: TimeWindow | null } {
  let best: TimeWindow | null = null;
  let worst: TimeWindow | null = null;
  for (let i = 0; i < forecast.length - 1; i += 1) {
    const a = forecast[i];
    const b = forecast[i + 1];
    if (a.hour < from || a.hour > to) continue;
    const window: TimeWindow = {
      start: a.time,
      startHour: a.hour,
      endHour: (a.hour + 2) % 24,
      aqi: Math.round((a.aqi + b.aqi) / 2),
    };
    if (!best || window.aqi < best.aqi) best = window;
    if (!worst || window.aqi > worst.aqi) worst = window;
  }
  return { best, worst };
}

/** "6 am - 8 am" style label for a window. */
export function formatHour(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  const suffix = h < 12 ? "am" : "pm";
  const twelve = h % 12 === 0 ? 12 : h % 12;
  return `${twelve} ${suffix}`;
}

/** Clock time from a local ISO timestamp such as "2026-11-29T22:30", in 12-hour form: "10:30 pm". */
export function formatClock(iso: string): string {
  const m = iso.match(/T(\d{2}):(\d{2})/);
  if (!m) return iso;
  const h = Number(m[1]);
  return `${h % 12 === 0 ? 12 : h % 12}:${m[2]} ${h < 12 ? "am" : "pm"}`;
}

/** A window as "2 pm to 4 pm", or "not available". */
export function formatWindow(window: TimeWindow | null): string {
  return window ? `${formatHour(window.startHour)} to ${formatHour(window.endHour)}` : "not available";
}

const COMPASS = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"] as const;

/** Below this wind speed (km/h) smog does not disperse. Shared by the compass and the prompts. */
export const STILL_AIR_KMH = 6;

/** Compass name for a bearing in degrees, for example 315 gives "north-west". */
export function compassPoint(degrees: number): (typeof COMPASS)[number] {
  return COMPASS[Math.round((((degrees % 360) + 360) % 360) / 45) % 8];
}
