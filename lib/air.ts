import { computeAqi, findWindows, type Category, type ForecastHour, type PollutantKey, type Pollutants, type TimeWindow } from "./aqi";

export interface AirReport {
  source: "Google Air Quality API" | "Open-Meteo (CAMS)";
  observedAt: string;
  timezone: string;
  pollutants: Pollutants;
  aqi: number;
  category: Category;
  dominant: PollutantKey;
  forecast: ForecastHour[];
  bestWindow: TimeWindow | null;
  worstWindow: TimeWindow | null;
  /** Surface wind. `directionDeg` is where the wind blows from (0 = north, 90 = east). */
  wind: { speedKmh: number; directionDeg: number } | null;
  weather: { temperatureC: number; humidityPct: number } | null;
}

export interface PlaceResult {
  name: string;
  region: string;
  lat: number;
  lon: number;
}

export class UpstreamError extends Error {
  readonly status = 502;
  constructor(message: string) {
    super(message);
    this.name = "UpstreamError";
  }
}

const TTL_MS = 10 * 60 * 1000;
const MAX_ENTRIES = 500;
const TIMEOUT_MS = 8000;
const cache = new Map<string, { expires: number; value: unknown }>();

/** How long an expired entry may still be served when the upstream service is down (stale-if-error). */
const STALE_MS = 6 * 60 * 60 * 1000;

/** Small TTL cache so repeat lookups for the same area do not hit upstream APIs. */
async function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.value as T;
  let value: T;
  try {
    value = await load();
  } catch (err) {
    // A slightly old reading beats an error page while the upstream service recovers.
    if (hit && hit.expires + STALE_MS > Date.now()) return hit.value as T;
    throw err;
  }
  if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value as string);
  cache.set(key, { expires: Date.now() + TTL_MS, value });
  return value;
}

export function clearAirCache(): void {
  cache.clear();
}

/** Fetch JSON with a timeout, retrying once when the service times out or fails on its side. */
async function getJson<T>(url: string, init?: RequestInit, attempts = 2): Promise<T> {
  let res: Response | null = null;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      res = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
    } catch {
      res = null;
    }
    if (res && res.status < 500) break;
  }
  if (!res) throw new UpstreamError("The air quality service did not respond. Please try again.");
  if (!res.ok) throw new UpstreamError(`The air quality service returned an error (${res.status}).`);
  return (await res.json()) as T;
}

interface OpenMeteoAir {
  timezone?: string;
  current?: Record<string, number | string | null>;
  hourly?: { time?: string[]; pm2_5?: (number | null)[]; pm10?: (number | null)[] };
}

const num = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) ? v : undefined);

async function fromOpenMeteo(lat: number, lon: number) {
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current: "pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone",
    hourly: "pm2_5,pm10",
    forecast_days: "2",
    timezone: "auto",
  });
  const data = await getJson<OpenMeteoAir>(`https://air-quality-api.open-meteo.com/v1/air-quality?${params}`);
  const cur = data.current ?? {};
  const co = num(cur.carbon_monoxide);
  const pollutants: Pollutants = {
    pm2_5: num(cur.pm2_5),
    pm10: num(cur.pm10),
    no2: num(cur.nitrogen_dioxide),
    o3: num(cur.ozone),
    so2: num(cur.sulphur_dioxide),
    co: co === undefined ? undefined : co / 1000, // µg/m³ to mg/m³
  };

  const observedAt = typeof cur.time === "string" ? cur.time : new Date().toISOString().slice(0, 16);
  const times = data.hourly?.time ?? [];
  const startAt = Math.max(0, times.findIndex((t) => t.slice(0, 13) >= observedAt.slice(0, 13)));
  const forecast: ForecastHour[] = [];
  for (let i = startAt; i < times.length && forecast.length < 24; i += 1) {
    const pm25 = num(data.hourly?.pm2_5?.[i]);
    const result = computeAqi({ pm2_5: pm25, pm10: num(data.hourly?.pm10?.[i]) });
    if (!result || pm25 === undefined) continue;
    forecast.push({
      time: times[i],
      hour: Number(times[i].slice(11, 13)),
      aqi: result.aqi,
      level: result.category.level,
      pm2_5: Math.round(pm25),
    });
  }
  return { pollutants, observedAt, timezone: data.timezone ?? "UTC", forecast };
}

interface OpenMeteoWeather {
  current?: Record<string, number | string | null>;
}

/** Current wind and weather. Optional context: any failure yields nulls rather than an error. */
async function fromWeather(lat: number, lon: number): Promise<Pick<AirReport, "wind" | "weather">> {
  try {
    const params = new URLSearchParams({
      latitude: String(lat),
      longitude: String(lon),
      current: "wind_speed_10m,wind_direction_10m,temperature_2m,relative_humidity_2m",
    });
    const data = await getJson<OpenMeteoWeather>(`https://api.open-meteo.com/v1/forecast?${params}`);
    const cur = data.current ?? {};
    const speed = num(cur.wind_speed_10m);
    const direction = num(cur.wind_direction_10m);
    const temperature = num(cur.temperature_2m);
    const humidity = num(cur.relative_humidity_2m);
    return {
      wind: speed === undefined || direction === undefined ? null : { speedKmh: Math.round(speed), directionDeg: Math.round(direction) % 360 },
      weather: temperature === undefined || humidity === undefined ? null : { temperatureC: Math.round(temperature), humidityPct: Math.round(humidity) },
    };
  } catch {
    return { wind: null, weather: null };
  }
}

interface GoogleConditions {
  pollutants?: { code?: string; concentration?: { value?: number; units?: string } }[];
}

/** ppb to µg/m³ at 25 °C. CO is converted to mg/m³. */
const PPB_FACTORS: Record<string, { key: PollutantKey; factor: number }> = {
  no2: { key: "no2", factor: 1.88 },
  o3: { key: "o3", factor: 1.96 },
  so2: { key: "so2", factor: 2.62 },
  co: { key: "co", factor: 1.145 / 1000 },
  pm25: { key: "pm2_5", factor: 1 },
  pm10: { key: "pm10", factor: 1 },
};

/** Current pollutant concentrations from the Google Air Quality API. */
async function fromGoogle(lat: number, lon: number, apiKey: string): Promise<Pollutants> {
  const data = await getJson<GoogleConditions>("https://airquality.googleapis.com/v1/currentConditions:lookup", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": apiKey },
    body: JSON.stringify({
      location: { latitude: lat, longitude: lon },
      extraComputations: ["POLLUTANT_CONCENTRATION"],
      languageCode: "en",
    }),
  });
  const pollutants: Pollutants = {};
  for (const p of data.pollutants ?? []) {
    const map = PPB_FACTORS[p.code ?? ""];
    const value = num(p.concentration?.value);
    if (!map || value === undefined) continue;
    const isPpb = p.concentration?.units === "PARTS_PER_BILLION";
    pollutants[map.key] = isPpb ? value * map.factor : map.key === "co" ? value / 1000 : value;
  }
  return pollutants;
}

/**
 * Live air quality for a point. Hourly forecast comes from Open-Meteo (CAMS);
 * current conditions prefer the Google Air Quality API when a key is configured.
 */
export async function getAir(lat: number, lon: number): Promise<AirReport> {
  const key = `air:${lat.toFixed(2)},${lon.toFixed(2)}`;
  return cached(key, async () => {
    const [base, conditions] = await Promise.all([fromOpenMeteo(lat, lon), fromWeather(lat, lon)]);
    let pollutants = base.pollutants;
    let source: AirReport["source"] = "Open-Meteo (CAMS)";

    const mapsKey = process.env.GOOGLE_MAPS_API_KEY;
    if (mapsKey) {
      try {
        const google = await fromGoogle(lat, lon, mapsKey);
        if (google.pm2_5 !== undefined) {
          pollutants = { ...pollutants, ...google };
          source = "Google Air Quality API";
        }
      } catch {
        // Keep the Open-Meteo reading: a secondary source failing must not break the page.
      }
    }

    const result = computeAqi(pollutants);
    if (!result) throw new UpstreamError("No air quality data is available for this location yet.");
    const { best, worst } = findWindows(base.forecast);
    return {
      source,
      observedAt: base.observedAt,
      timezone: base.timezone,
      pollutants,
      aqi: result.aqi,
      category: result.category,
      dominant: result.dominant,
      forecast: base.forecast,
      bestWindow: best,
      worstWindow: worst,
      ...conditions,
    };
  });
}

interface GeoResponse {
  results?: { name?: string; admin1?: string; country?: string; latitude?: number; longitude?: number }[];
}

interface GoogleGeocode {
  status?: string;
  results?: { address_components?: { long_name?: string; types?: string[] }[] }[];
}

interface NominatimReverse {
  address?: Record<string, string | undefined>;
}

/** True when two place names are the same apart from case, punctuation or doubled letters ("Mattaur", "Mataur"). */
function sameName(a: string, b: string): boolean {
  const squash = (v: string) => v.toLowerCase().replace(/[^a-z]/g, "").replace(/(.)\1+/g, "$1");
  return squash(a) === squash(b);
}

/** "Area, City", or just one of them when they name the same place. */
function areaLabel(area: string | undefined, city: string | undefined): string | undefined {
  if (area && city && !sameName(area, city)) return `${area}, ${city}`;
  return area ?? city;
}

/** Area name for a point from the Google Geocoding API (Maps Platform key). */
async function reverseFromGoogle(lat: number, lon: number, apiKey: string): Promise<PlaceResult | null> {
  const params = new URLSearchParams({ latlng: `${lat},${lon}`, language: "en", key: apiKey });
  const data = await getJson<GoogleGeocode>(`https://maps.googleapis.com/maps/api/geocode/json?${params}`);
  if (data.status !== "OK") return null;
  const parts = data.results?.[0]?.address_components ?? [];
  const pick = (...types: string[]) => parts.find((p) => types.some((t) => p.types?.includes(t)))?.long_name;
  const area = pick("sublocality_level_1", "sublocality", "neighborhood");
  const city = pick("locality", "administrative_area_level_3", "administrative_area_level_2");
  const state = pick("administrative_area_level_1");
  const country = pick("country");
  const name = areaLabel(area, city);
  if (!name) return null;
  return { name, region: [state, country].filter(Boolean).join(", "), lat, lon };
}

/** Area name for a point from OpenStreetMap Nominatim, used when no Maps key is configured. */
async function reverseFromNominatim(lat: number, lon: number): Promise<PlaceResult | null> {
  const params = new URLSearchParams({ format: "jsonv2", lat: String(lat), lon: String(lon), zoom: "14", "accept-language": "en" });
  const data = await getJson<NominatimReverse>(`https://nominatim.openstreetmap.org/reverse?${params}`, {
    // Nominatim's usage policy asks for an identifying User-Agent.
    headers: { "User-Agent": "SaafSaans/1.0 (urban air quality assistant)" },
  });
  const a = data.address ?? {};
  const area = a.suburb ?? a.neighbourhood ?? a.city_district ?? a.quarter;
  const city = a.city ?? a.town ?? a.village ?? a.state_district ?? a.county;
  const name = areaLabel(area, city);
  if (!name) return null;
  return { name, region: [a.state, a.country].filter(Boolean).join(", "), lat, lon };
}

/**
 * Human-readable area for device coordinates. Prefers the Google Geocoding API when a Maps key is set,
 * then OpenStreetMap. Cached at ~100 m so repeat lookups never reach upstream.
 */
export async function reverseGeocode(lat: number, lon: number): Promise<PlaceResult> {
  try {
    // Only real names are cached; a failed lookup is retried on the next request.
    return await cached(`rev:${lat.toFixed(3)},${lon.toFixed(3)}`, async () => {
      const mapsKey = process.env.GOOGLE_MAPS_API_KEY;
      if (mapsKey) {
        try {
          const google = await reverseFromGoogle(lat, lon, mapsKey);
          if (google) return google;
        } catch {
          // Fall through to OpenStreetMap.
        }
      }
      const osm = await reverseFromNominatim(lat, lon);
      if (!osm) throw new UpstreamError("No area name for this point.");
      return osm;
    });
  } catch {
    // A missing area name must not block the reading itself.
    return { name: "Your location", region: "", lat, lon };
  }
}

export async function geocode(query: string): Promise<PlaceResult[]> {
  return cached(`geo:${query.toLowerCase()}`, async () => {
    const params = new URLSearchParams({ name: query, count: "12", language: "en", format: "json" });
    const data = await getJson<GeoResponse>(`https://geocoding-api.open-meteo.com/v1/search?${params}`);
    return (data.results ?? [])
      .filter((r) => r.name && num(r.latitude) !== undefined && num(r.longitude) !== undefined)
      // SaafSaans is built for Indian cities, so Indian matches come first; the upstream order is kept otherwise.
      .sort((a, b) => Number(b.country === "India") - Number(a.country === "India"))
      .slice(0, 6)
      .map((r) => ({
        name: r.name as string,
        region: [r.admin1, r.country].filter(Boolean).join(", "),
        lat: r.latitude as number,
        lon: r.longitude as number,
      }));
  });
}
