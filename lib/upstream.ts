/**
 * @fileoverview Shared plumbing for calls to third-party services: JSON fetch with a timeout and one retry,
 * and a small in-memory cache that can serve a recent value while the service is down.
 */

/** A third-party service failed or returned nothing usable. Routes turn this into a 502 with a safe message. */
export class UpstreamError extends Error {
  readonly status = 502;
  constructor(message: string) {
    super(message);
    this.name = "UpstreamError";
  }
}

const TTL_MS = 10 * 60 * 1000;
const MAX_ENTRIES = 500;
const TIMEOUT_MS = 8000;
/** How long an expired entry may still be served when the upstream service is down (stale-if-error). */
const STALE_MS = 6 * 60 * 60 * 1000;

const cache = new Map<string, { expires: number; value: unknown }>();

/** Return the cached value for `key`, loading it on a miss. Falls back to a stale value if loading fails. */
export async function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.value as T;
  let value: T;
  try {
    value = await load();
  } catch (err) {
    // A slightly old reading beats an error page while the upstream service recovers.
    if (hit && hit.expires + STALE_MS > Date.now()) return hit.value as T;
    throw err;
  }
  if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value as string);
  cache.set(key, { expires: Date.now() + TTL_MS, value });
  return value;
}

/** Empty the cache. Used by tests. */
export function clearCache(): void {
  cache.clear();
}

/** Fetch JSON with a timeout, retrying once when the service times out or fails on its side. */
export async function getJson<T>(url: string, init?: RequestInit, attempts = 2): Promise<T> {
  let res: Response | null = null;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      res = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
    } catch {
      // A network error or timeout counts as a failed attempt; the loop retries or reports below.
      res = null;
    }
    if (res && res.status < 500) break;
  }
  if (!res) throw new UpstreamError("The air quality service did not respond. Please try again.");
  if (!res.ok) throw new UpstreamError(`The air quality service returned an error (${res.status}).`);
  return (await res.json()) as T;
}

/** The value if it is a finite number, otherwise undefined. Upstream JSON often has nulls and strings. */
export function finiteNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}
