import { aiConfigured } from "@/lib/assistant";

/** GET /api/health : liveness probe. Reports whether the AI model is configured, never any key. */
export function GET() {
  return Response.json({ status: "ok", ai: aiConfigured() ? "configured" : "rules-only" });
}
