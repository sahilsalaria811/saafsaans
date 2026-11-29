import { getAir } from "@/lib/air";
import { buildPlan } from "@/lib/assistant";
import { handle, readJson } from "@/lib/http";
import { parsePlanRequest } from "@/lib/validate";

/** POST /api/plan : today's personalised plan from Gemini, grounded in live air data. */
export async function POST(req: Request) {
  return handle(req, { bucket: "plan", limit: 8 }, async () => {
    const input = parsePlanRequest(await readJson(req));
    const air = await getAir(input.place.lat, input.place.lon);
    return { plan: await buildPlan({ ...input, air }) };
  });
}
