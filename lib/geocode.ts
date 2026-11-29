/**
 * @fileoverview Place search and human-readable names for coordinates.
 * Search uses Open-Meteo geocoding; area names use the Google Geocoding API when a Maps key is set, then OpenStreetMap.
 */
import { UpstreamError, cached, finiteNumber, getJson } from "./upstream";

/** A place the visitor can pick: display name, region line and coordinates. */
export interface PlaceResult {
  name: string;
  region: string;
  lat: number;
  lon: number;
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
  const squash = (v: string) =>
    v
      .toLowerCase()
      .replace(/[^a-z]/g, "")
      .replace(/(.)\1+/g, "$1");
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
  const name = areaLabel(
    pick("sublocality_level_1", "sublocality", "neighborhood"),
    pick("locality", "administrative_area_level_3", "administrative_area_level_2"),
  );
  if (!name) return null;
  return { name, region: [pick("administrative_area_level_1"), pick("country")].filter(Boolean).join(", "), lat, lon };
}

/** Area name for a point from OpenStreetMap Nominatim, used when no Maps key is configured. */
async function reverseFromNominatim(lat: number, lon: number): Promise<PlaceResult | null> {
  const params = new URLSearchParams({ format: "jsonv2", lat: String(lat), lon: String(lon), zoom: "14", "accept-language": "en" });
  const data = await getJson<NominatimReverse>(`https://nominatim.openstreetmap.org/reverse?${params}`, {
    // Nominatim's usage policy asks for an identifying User-Agent.
    headers: { "User-Agent": "SaafSaans/1.0 (urban air quality assistant)" },
  });
  const a = data.address ?? {};
  const name = areaLabel(
    a.suburb ?? a.neighbourhood ?? a.city_district ?? a.quarter,
    a.city ?? a.town ?? a.village ?? a.state_district ?? a.county,
  );
  if (!name) return null;
  return { name, region: [a.state, a.country].filter(Boolean).join(", "), lat, lon };
}

/**
 * Human-readable area for device coordinates. Prefers the Google Geocoding API when a Maps key is set,
 * then OpenStreetMap. Cached at about 100 m so repeat lookups never reach upstream.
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

/** Places matching a typed query, Indian matches first, at most six. */
export async function geocode(query: string): Promise<PlaceResult[]> {
  return cached(`geo:${query.toLowerCase()}`, async () => {
    const params = new URLSearchParams({ name: query, count: "12", language: "en", format: "json" });
    const data = await getJson<GeoResponse>(`https://geocoding-api.open-meteo.com/v1/search?${params}`);
    const places: PlaceResult[] = [];
    for (const r of data.results ?? []) {
      const lat = finiteNumber(r.latitude);
      const lon = finiteNumber(r.longitude);
      if (!r.name || lat === undefined || lon === undefined) continue;
      places.push({ name: r.name, region: [r.admin1, r.country].filter(Boolean).join(", "), lat, lon });
    }
    // SaafSaans is built for Indian cities, so Indian matches come first; the upstream order is kept otherwise.
    return places.sort((a, b) => Number(b.region.endsWith("India")) - Number(a.region.endsWith("India"))).slice(0, 6);
  });
}
