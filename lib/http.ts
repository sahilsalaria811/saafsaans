import { NextResponse } from "next/server";

const WINDOW_MS = 60_000;
const MAX_TRACKED = 5000;
const hits = new Map<string, number[]>();

/** Sliding-window limiter, per instance. Returns true when the caller is over the limit. */
export function rateLimited(key: string, limit: number, now = Date.now()): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return true;
  }
  recent.push(now);
  if (!hits.has(key) && hits.size >= MAX_TRACKED) hits.delete(hits.keys().next().value as string);
  hits.set(key, recent);
  return false;
}

export function resetRateLimits(): void {
  hits.clear();
}

function clientKey(req: Request, bucket: string): string {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return `${bucket}:${forwarded || "local"}`;
}

const MAX_BODY_BYTES = 10_000;

/** Read a small JSON body, rejecting oversized or malformed payloads. */
export async function readJson(req: Request): Promise<unknown> {
  const raw = await req.text();
  if (raw.length > MAX_BODY_BYTES) throw Object.assign(new Error("Request is too large."), { status: 413 });
  try {
    return JSON.parse(raw);
  } catch {
    throw Object.assign(new Error("Request body must be valid JSON."), { status: 400 });
  }
}

/**
 * Wrap a route handler with rate limiting and uniform JSON errors.
 * Known errors carry a numeric `status`; anything else becomes a generic 500 with no internals leaked.
 */
export async function handle(
  req: Request,
  { bucket, limit, cache }: { bucket: string; limit: number; cache?: string },
  run: () => Promise<unknown>,
): Promise<NextResponse> {
  if (rateLimited(clientKey(req, bucket), limit)) {
    return NextResponse.json(
      { error: "Too many requests. Please wait a minute and try again." },
      { status: 429, headers: { "Retry-After": "60" } },
    );
  }
  try {
    const data = await run();
    // Responses depend on the query (place, coordinates), so CDNs must key their cache on it.
    // Netlify ignores the query string unless told otherwise with Netlify-Vary.
    return NextResponse.json(data, { headers: { "Cache-Control": cache ?? "no-store", "Netlify-Vary": "query" } });
  } catch (err) {
    const status = typeof (err as { status?: unknown })?.status === "number" ? (err as { status: number }).status : 500;
    const message = status === 500 ? "Something went wrong on our side. Please try again." : (err as Error).message;
    if (status === 500) console.error(`[${bucket}]`, err);
    return NextResponse.json({ error: message }, { status });
  }
}
