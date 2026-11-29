import { getAir } from "@/lib/air";
import { answer } from "@/lib/assistant";
import { handle, readJson } from "@/lib/http";
import { parseChatRequest } from "@/lib/validate";

/** POST /api/chat : follow-up questions, grounded in the same live data. */
export async function POST(req: Request) {
  return handle(req, { bucket: "chat", limit: 12 }, async () => {
    const { message, history, ...input } = parseChatRequest(await readJson(req));
    const air = await getAir(input.place.lat, input.place.lon);
    return answer({ ...input, air }, message, history);
  });
}
