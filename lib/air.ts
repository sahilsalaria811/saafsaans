/**
 * @fileoverview Live air quality for a point: current pollutants, a 24-hour AQI forecast, wind and weather.
 * Open-Meteo (CAMS) supplies the forecast and is the fallback for current readings; the Google Air Quality API
 * supplies current readings when a Maps key is configured.
 */
import { computeAqi, findWindows, type Category, type ForecastHour, type PollutantKey, type Pollutants, type TimeWindow } from "./aqi";
import { UpstreamError, cached, finiteNumber, getJson } from "./upstream";

/** Surface wind. `directionDeg` is where the wind blows from (0 = north, 90 = east). */
export interface Wind {
  speedKmh: number;
  directionDeg: number;
}

/** Current temperature and relative humidity. */
export interface Weather {
  temperatureC: number;
  humidityPct: number;
}

/** Everything the page shows about the air at one place, as returned by `/api/air`. */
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
  wind: Wind | null;
  weather: Weather | null;
}

interface OpenMeteoAir {
  timezone?: string;
  current?: Record<string, number | string | null>;
  hourly?: { time?: string[]; pm2_5?: (number | null)[]; pm10?: (number | null)[] };
}

interface OpenMeteoWeather {
  current?: Record<string, number | string | null>;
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

/** Up to 24 hourly AQI values starting at the observation hour. Hours without PM2.5 are skipped. */
function hourlyForecast(data: OpenMeteoAir, observedAt: string): ForecastHour[] {
  const times = data.hourly?.time ?? [];
  const startAt = Math.max(
    0,
    times.findIndex((t) => t.slice(0, 13) >= observedAt.slice(0, 13)),
  );
  const forecast: ForecastHour[] = [];
  for (let i = startAt; i < times.length && forecast.length < 24; i += 1) {
    const pm25 = finiteNumber(data.hourly?.pm2_5?.[i]);
    const result = computeAqi({ pm2_5: pm25, pm10: finiteNumber(data.hourly?.pm10?.[i]) });
    if (!result || pm25 === undefined) continue;
    forecast.push({
      time: times[i],
      hour: Number(times[i].slice(11, 13)),
      aqi: result.aqi,
      level: result.category.level,
      pm2_5: Math.round(pm25),
    });
  }
  return forecast;
}

/** Current pollutants and the hourly forecast from Open-Meteo's CAMS model. */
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
  const co = finiteNumber(cur.carbon_monoxide);
  const pollutants: Pollutants = {
    pm2_5: finiteNumber(cur.pm2_5),
    pm10: finiteNumber(cur.pm10),
    no2: finiteNumber(cur.nitrogen_dioxide),
    o3: finiteNumber(cur.ozone),
    so2: finiteNumber(cur.sulphur_dioxide),
    co: co === undefined ? undefined : co / 1000, // µg/m³ to mg/m³
  };
  const observedAt = typeof cur.time === "string" ? cur.time : new Date().toISOString().slice(0, 16);
  return { pollutants, observedAt, timezone: data.timezone ?? "UTC", forecast: hourlyForecast(data, observedAt) };
}

/** Current wind and weather. Optional context: any failure yields nulls rather than an error. */
async function fromWeather(lat: number, lon: number): Promise<{ wind: Wind | null; weather: Weather | null }> {
  try {
    const params = new URLSearchParams({
      latitude: String(lat),
      longitude: String(lon),
      current: "wind_speed_10m,wind_direction_10m,temperature_2m,relative_humidity_2m",
    });
    const cur = (await getJson<OpenMeteoWeather>(`https://api.open-meteo.com/v1/forecast?${params}`)).current ?? {};
    const speed = finiteNumber(cur.wind_speed_10m);
    const direction = finiteNumber(cur.wind_direction_10m);
    const temperature = finiteNumber(cur.temperature_2m);
    const humidity = finiteNumber(cur.relative_humidity_2m);
    return {
      wind:
        speed === undefined || direction === undefined ? null : { speedKmh: Math.round(speed), directionDeg: Math.round(direction) % 360 },
      weather:
        temperature === undefined || humidity === undefined
          ? null
          : { temperatureC: Math.round(temperature), humidityPct: Math.round(humidity) },
    };
  } catch {
    return { wind: null, weather: null };
  }
}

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
    const value = finiteNumber(p.concentration?.value);
    if (!map || value === undefined) continue;
    const isPpb = p.concentration?.units === "PARTS_PER_BILLION";
    pollutants[map.key] = isPpb ? value * map.factor : map.key === "co" ? value / 1000 : value;
  }
  return pollutants;
}

/** Google's current readings when a Maps key is set and they include PM2.5; otherwise null. Never throws. */
async function googleReading(lat: number, lon: number): Promise<Pollutants | null> {
  const mapsKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!mapsKey) return null;
  try {
    const google = await fromGoogle(lat, lon, mapsKey);
    return google.pm2_5 === undefined ? null : google;
  } catch {
    // Keep the Open-Meteo reading: a secondary source failing must not break the page.
    return null;
  }
}

/**
 * Live air quality for a point, cached per ~1 km. Hourly forecast comes from Open-Meteo (CAMS);
 * current conditions prefer the Google Air Quality API when a key is configured.
 */
export async function getAir(lat: number, lon: number): Promise<AirReport> {
  return cached(`air:${lat.toFixed(2)},${lon.toFixed(2)}`, async () => {
    const [base, conditions, google] = await Promise.all([fromOpenMeteo(lat, lon), fromWeather(lat, lon), googleReading(lat, lon)]);
    const pollutants = google ? { ...base.pollutants, ...google } : base.pollutants;
    const result = computeAqi(pollutants);
    if (!result) throw new UpstreamError("No air quality data is available for this location yet.");
    const { best, worst } = findWindows(base.forecast);
    return {
      source: google ? "Google Air Quality API" : "Open-Meteo (CAMS)",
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
