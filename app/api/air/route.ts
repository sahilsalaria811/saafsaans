import { getAir } from "@/lib/air";
import { handle } from "@/lib/http";
import { parseCoords } from "@/lib/validate";

/** GET /api/air?lat=..&lon=.. : live AQI, pollutants and a 24-hour forecast. */
export async function GET(req: Request) {
  return handle(req, { bucket: "air", limit: 40, cache: "public, max-age=300" }, async () => {
    const params = new URL(req.url).searchParams;
    const { lat, lon } = parseCoords(params.get("lat"), params.get("lon"));
    return getAir(lat, lon);
  });
}
