import { geocode, reverseGeocode } from "@/lib/geocode";
import { handle } from "@/lib/http";
import { parseCoords, parseQuery } from "@/lib/validate";

/**
 * GET /api/geocode?q=Delhi : place search.
 * GET /api/geocode?lat=28.6&lon=77.2 : the area name for device coordinates.
 */
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  if (params.has("lat") || params.has("lon")) {
    // Coordinates are personal: never let a shared cache keep them.
    return handle(req, { bucket: "reverse", limit: 20, cache: "private, max-age=3600" }, async () => {
      const { lat, lon } = parseCoords(params.get("lat"), params.get("lon"));
      return { place: await reverseGeocode(lat, lon) };
    });
  }
  return handle(req, { bucket: "geocode", limit: 60, cache: "public, max-age=3600" }, async () => {
    return { results: await geocode(parseQuery(params.get("q"))) };
  });
}
