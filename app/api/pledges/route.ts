import { handle, readJson } from "@/lib/http";
import { getPledgeStore } from "@/lib/pledges";
import { cleanText, parsePledgeRequest, ValidationError } from "@/lib/validate";

/** GET /api/pledges?city=Delhi : anonymous neighbourhood pledge totals. */
export async function GET(req: Request) {
  return handle(req, { bucket: "pledges-read", limit: 40 }, async () => {
    const city = cleanText(new URL(req.url).searchParams.get("city"), 60);
    if (!city) throw new ValidationError("A city is required.");
    return (await getPledgeStore()).get(city);
  });
}

/** POST /api/pledges : record one household's pledge. Stores counts only, never personal data. */
export async function POST(req: Request) {
  return handle(req, { bucket: "pledges-write", limit: 5 }, async () => {
    const { city, swaps } = parsePledgeRequest(await readJson(req));
    return (await getPledgeStore()).add(city, swaps);
  });
}
