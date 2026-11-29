/** GET /api/health : liveness probe for Cloud Run. */
export function GET() {
  return Response.json({ status: "ok" });
}
