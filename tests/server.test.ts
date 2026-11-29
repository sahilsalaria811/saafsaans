import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as airRoute } from "@/app/api/air/route";
import { POST as chatRoute } from "@/app/api/chat/route";
import { GET as geocodeRoute } from "@/app/api/geocode/route";
import { GET as healthRoute } from "@/app/api/health/route";
import { POST as planRoute } from "@/app/api/plan/route";
import { GET as pledgesGet, POST as pledgesPost } from "@/app/api/pledges/route";
import { getAir } from "@/lib/air";
import { clearCache } from "@/lib/upstream";
import { rateLimited, readJson, resetRateLimits } from "@/lib/http";
import { memoryStore } from "@/lib/pledges";

const hours = Array.from({ length: 48 }, (_, i) => `2026-11-${i < 24 ? 29 : 30}T${String(i % 24).padStart(2, "0")}:00`);
const openMeteo = {
  timezone: "Asia/Kolkata",
  current: {
    time: "2026-11-29T18:30",
    pm2_5: 163,
    pm10: 165,
    carbon_monoxide: 1800,
    nitrogen_dioxide: 106,
    sulphur_dioxide: 95,
    ozone: 68,
  },
  hourly: { time: hours, pm2_5: hours.map((_, i) => (i % 24 === 14 || i % 24 === 15 ? 40 : 170)), pm10: hours.map(() => 150) },
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
/** A POST the way the page sends it: same origin, JSON content type. */
const post = (url: string, body: unknown, headers: Record<string, string> = {}) =>
  new Request(url, {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
    headers: { "Content-Type": "application/json", ...headers },
  });

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  clearCache();
  resetRateLimits();
  fetchMock = vi.fn(async (url: string | URL) => {
    const href = String(url);
    if (href.includes("air-quality-api.open-meteo.com")) return json(openMeteo);
    if (href.includes("api.open-meteo.com/v1/forecast")) {
      return json({ current: { wind_speed_10m: 7.6, wind_direction_10m: 312, temperature_2m: 13.4, relative_humidity_2m: 81 } });
    }
    if (href.includes("geocoding-api.open-meteo.com")) {
      return json({
        results: [{ name: "Delhi", admin1: "Delhi", country: "India", latitude: 28.65, longitude: 77.23 }, { name: "Broken" }],
      });
    }
    if (href.includes("nominatim.openstreetmap.org/reverse")) {
      return json({ address: { suburb: "Lajpat Nagar", city: "New Delhi", state: "Delhi", country: "India" } });
    }
    if (href.includes("maps.googleapis.com/maps/api/geocode")) {
      return json({
        status: "OK",
        results: [
          {
            address_components: [
              { long_name: "Koramangala", types: ["sublocality_level_1", "sublocality"] },
              { long_name: "Bengaluru", types: ["locality"] },
              { long_name: "Karnataka", types: ["administrative_area_level_1"] },
              { long_name: "India", types: ["country"] },
            ],
          },
        ],
      });
    }
    return json({}, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("getAir", () => {
  it("builds a report with NAQI, forecast and windows", async () => {
    const air = await getAir(28.61, 77.2);
    expect(air.aqi).toBe(334);
    expect(air.category.label).toBe("Very Poor");
    expect(air.dominant).toBe("pm2_5");
    expect(air.pollutants.co).toBeCloseTo(1.8);
    expect(air.forecast).toHaveLength(24);
    expect(air.forecast[0].hour).toBe(18);
    expect(air.bestWindow).toMatchObject({ startHour: 14, endHour: 16 });
    expect(air.source).toBe("Open-Meteo (CAMS)");
    expect(air.wind).toEqual({ speedKmh: 8, directionDeg: 312 });
    expect(air.weather).toEqual({ temperatureC: 13, humidityPct: 81 });
  });

  it("still reports air quality when the weather service fails", async () => {
    fetchMock.mockImplementation(async (url: string | URL) => (String(url).includes("air-quality-api") ? json(openMeteo) : json({}, 503)));
    const air = await getAir(26.84, 80.94);
    expect(air.aqi).toBe(334);
    expect(air.wind).toBeNull();
    expect(air.weather).toBeNull();
  });

  it("caches repeat lookups for nearby points", async () => {
    await getAir(28.611, 77.201);
    await getAir(28.612, 77.202);
    expect(fetchMock).toHaveBeenCalledTimes(2); // one air call and one weather call, then cached
  });

  it("retries a failed upstream call once, then serves the last reading while the service is down", async () => {
    const first = await getAir(28.61, 77.2);
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.now() + 11 * 60 * 1000);
    fetchMock.mockClear();
    fetchMock.mockImplementation(async () => json({}, 503));
    const stale = await getAir(28.61, 77.2);
    expect(stale.aqi).toBe(first.aqi);
    // Two attempts for each of the air and weather calls.
    expect(fetchMock.mock.calls.length).toBe(4);
    vi.useRealTimers();
  });

  it("prefers Google Air Quality readings when a key is set, converting units", async () => {
    vi.stubEnv("GOOGLE_MAPS_API_KEY", "test-key");
    fetchMock.mockImplementation(async (url: string | URL, init?: RequestInit) => {
      if (String(url).includes("airquality.googleapis.com")) {
        expect((init?.headers as Record<string, string>)["X-Goog-Api-Key"]).toBe("test-key");
        return json({
          pollutants: [
            { code: "pm25", concentration: { value: 200, units: "MICROGRAMS_PER_CUBIC_METER" } },
            { code: "no2", concentration: { value: 50, units: "PARTS_PER_BILLION" } },
            { code: "xyz", concentration: { value: 1 } },
          ],
        });
      }
      return json(openMeteo);
    });
    const air = await getAir(19.07, 72.87);
    expect(air.source).toBe("Google Air Quality API");
    expect(air.pollutants.pm2_5).toBe(200);
    expect(air.pollutants.no2).toBeCloseTo(94);
  });

  it("keeps working when the Google source fails", async () => {
    vi.stubEnv("GOOGLE_MAPS_API_KEY", "test-key");
    fetchMock.mockImplementation(async (url: string | URL) => (String(url).includes("googleapis") ? json({}, 500) : json(openMeteo)));
    expect((await getAir(12.97, 77.59)).source).toBe("Open-Meteo (CAMS)");
  });
});

describe("API routes", () => {
  it("GET /api/health", async () => {
    const body = await healthRoute().json();
    expect(body.status).toBe("ok");
    // Reports whether the model is configured, never the key itself.
    expect(["configured", "rules-only"]).toContain(body.ai);
    expect(JSON.stringify(body)).not.toMatch(/AIza|AQ\./);
  });

  it("GET /api/air returns a cacheable report", async () => {
    const res = await airRoute(new Request("http://x/api/air?lat=28.61&lon=77.2"));
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toContain("max-age=300");
    expect((await res.json()).aqi).toBe(334);
  });

  it("GET /api/air validates coordinates", async () => {
    const res = await airRoute(new Request("http://x/api/air?lat=999&lon=0"));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toContain("lat");
  });

  it("GET /api/air reports upstream failure without leaking details", async () => {
    fetchMock.mockRejectedValue(new Error("ECONNRESET secret-host"));
    const res = await airRoute(new Request("http://x/api/air?lat=1&lon=1"));
    expect(res.status).toBe(502);
    expect((await res.json()).error).not.toContain("secret-host");
  });

  it("GET /api/geocode lists Indian matches first", async () => {
    fetchMock.mockImplementation(async () =>
      json({
        results: [
          { name: "Chandi", country: "China", latitude: 1, longitude: 1 },
          { name: "Chandigarh", admin1: "Chandigarh", country: "India", latitude: 30.73, longitude: 76.78 },
        ],
      }),
    );
    const { results } = await (await geocodeRoute(new Request("http://x/api/geocode?q=Chandi"))).json();
    expect(results.map((r: { name: string }) => r.name)).toEqual(["Chandigarh", "Chandi"]);
  });

  it("GET /api/geocode returns only usable places", async () => {
    const res = await geocodeRoute(new Request("http://x/api/geocode?q=Delhi"));
    expect((await res.json()).results).toEqual([{ name: "Delhi", region: "Delhi, India", lat: 28.65, lon: 77.23 }]);
    expect((await geocodeRoute(new Request("http://x/api/geocode?q=a"))).status).toBe(400);
  });

  it("GET /api/geocode with coordinates names the area from OpenStreetMap, privately cached", async () => {
    const res = await geocodeRoute(new Request("http://x/api/geocode?lat=28.5677&lon=77.2433"));
    expect(res.status).toBe(200);
    expect((await res.json()).place).toEqual({ name: "Lajpat Nagar, New Delhi", region: "Delhi, India", lat: 28.5677, lon: 77.2433 });
    expect(res.headers.get("Cache-Control")).toBe("private, max-age=3600");
    const [, init] = fetchMock.mock.calls.find(([url]) => String(url).includes("nominatim"))!;
    expect((init as RequestInit).headers).toMatchObject({ "User-Agent": expect.stringContaining("SaafSaans") });
  });

  it("GET /api/geocode with coordinates prefers Google Geocoding when a Maps key is set", async () => {
    vi.stubEnv("GOOGLE_MAPS_API_KEY", "test-key");
    const res = await geocodeRoute(new Request("http://x/api/geocode?lat=12.9352&lon=77.6245"));
    expect((await res.json()).place).toEqual({ name: "Koramangala, Bengaluru", region: "Karnataka, India", lat: 12.9352, lon: 77.6245 });
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes("nominatim"))).toBe(false);
  });

  it("GET /api/geocode with coordinates still answers when lookups fail, and validates input", async () => {
    fetchMock.mockImplementation(async () => json({}, 503));
    const res = await geocodeRoute(new Request("http://x/api/geocode?lat=10&lon=10"));
    expect((await res.json()).place).toEqual({ name: "Your location", region: "", lat: 10, lon: 10 });
    // The fallback is not cached: once the service recovers, the next lookup names the area.
    fetchMock.mockImplementation(async () => json({ address: { suburb: "Mattaur", city: "Mataur", state: "Punjab", country: "India" } }));
    const again = await geocodeRoute(new Request("http://x/api/geocode?lat=10&lon=10"));
    expect((await again.json()).place.name).toBe("Mattaur");
    expect((await geocodeRoute(new Request("http://x/api/geocode?lat=95&lon=10"))).status).toBe(400);
    expect((await geocodeRoute(new Request("http://x/api/geocode?lat=10"))).status).toBe(400);
  });

  it("POST /api/plan returns a plan even with no AI key", async () => {
    const res = await planRoute(post("http://x/api/plan", { place: { name: "Delhi", lat: 28.61, lon: 77.2 }, profile: {} }));
    expect(res.status).toBe(200);
    const { plan } = await res.json();
    expect(plan.source).toBe("rules");
    expect(plan.routine.length).toBeGreaterThan(3);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });

  it("POST /api/chat answers from the live reading even with no AI key", async () => {
    const res = await chatRoute(
      post("http://x/api/chat", { place: { name: "Delhi", lat: 28.61, lon: 77.2 }, message: "Can I go for a run?" }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.source).toBe("rules");
    expect(body.reply).toMatch(/AQI in Delhi is \d+/);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });

  it("POST /api/chat rejects an empty question", async () => {
    const res = await chatRoute(post("http://x/api/chat", { place: { name: "Delhi", lat: 28.61, lon: 77.2 }, message: "   " }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("Type a question first.");
  });

  it("tells CDNs to cache each place separately", async () => {
    const res = await airRoute(new Request("http://x/api/air?lat=28.61&lon=77.2&name=Delhi"));
    expect(res.headers.get("Netlify-Vary")).toBe("query");
  });

  it("POST /api/plan rejects bad JSON and oversized bodies", async () => {
    expect((await planRoute(post("http://x/api/plan", "not json"))).status).toBe(400);
    expect((await planRoute(post("http://x/api/plan", JSON.stringify({ pad: "x".repeat(20000) })))).status).toBe(413);
  });

  it("rate limits bursts per client", async () => {
    const call = () => planRoute(post("http://x/api/plan", "{}", { "x-forwarded-for": "9.9.9.9" }));
    const statuses = [];
    for (let i = 0; i < 10; i += 1) statuses.push((await call()).status);
    expect(statuses.slice(0, 8).every((s) => s === 400)).toBe(true);
    expect(statuses.slice(8)).toEqual([429, 429]);
  });

  it("pledges round trip with anonymous counts", async () => {
    const city = `Testville ${Math.random()}`;
    const res = await pledgesPost(post("http://x/api/pledges", { city, swaps: ["mask", "purifier", "evil"] }));
    expect(await res.json()).toEqual({ city, households: 1, swaps: { mask: 1, purifier: 1 } });
    const read = await pledgesGet(new Request(`http://x/api/pledges?city=${encodeURIComponent(city)}`));
    expect((await read.json()).households).toBe(1);
    expect((await pledgesGet(new Request("http://x/api/pledges"))).status).toBe(400);
    expect((await pledgesPost(post("http://x/api/pledges", { city, swaps: [] }))).status).toBe(400);
  });
});

describe("helpers", () => {
  it("counts one client by its proxy-added address, so a forged X-Forwarded-For prefix cannot dodge the limit", async () => {
    const statuses = [];
    for (let i = 0; i < 9; i += 1) {
      // Each request claims a different first hop; the last hop (added by the proxy) is the same caller.
      statuses.push((await planRoute(post("http://x/api/plan", "{}", { "x-forwarded-for": `10.0.0.${i}, 7.7.7.7` }))).status);
    }
    expect(statuses.at(-1)).toBe(429);
  });

  it("prefers the edge's client IP header over X-Forwarded-For", async () => {
    const statuses = [];
    for (let i = 0; i < 9; i += 1) {
      statuses.push(
        (await planRoute(post("http://x/api/plan", "{}", { "x-nf-client-connection-ip": "8.8.4.4", "x-forwarded-for": `10.1.0.${i}` })))
          .status,
      );
    }
    expect(statuses.at(-1)).toBe(429);
  });

  it("rejects writes that another website triggers (CSRF)", async () => {
    const body = { place: { name: "Delhi", lat: 28.61, lon: 77.2 }, message: "Hi?" };
    const crossOrigin = await chatRoute(post("http://x/api/chat", body, { Origin: "https://evil.example" }));
    expect(crossOrigin.status).toBe(403);
    expect((await chatRoute(post("http://x/api/chat", body, { "Sec-Fetch-Site": "cross-site" }))).status).toBe(403);
    expect((await chatRoute(post("http://x/api/chat", body, { Origin: "not a url" }))).status).toBe(403);
    // A plain HTML form can only send form or text bodies.
    const form = new Request("http://x/api/chat", {
      method: "POST",
      body: "message=hi",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
    });
    expect((await chatRoute(form)).status).toBe(403);
    // The page itself, on the same origin, is allowed.
    expect((await chatRoute(post("http://x/api/chat", body, { Origin: "http://x", "Sec-Fetch-Site": "same-origin" }))).status).toBe(200);
  });

  it("rateLimited opens again after the window", () => {
    expect(rateLimited("k", 2, 0)).toBe(false);
    expect(rateLimited("k", 2, 1)).toBe(false);
    expect(rateLimited("k", 2, 2)).toBe(true);
    expect(rateLimited("k", 2, 61_000)).toBe(false);
  });

  it("readJson parses small valid bodies", async () => {
    expect(await readJson(post("http://x", { a: 1 }))).toEqual({ a: 1 });
  });

  it("memory store aggregates per city slug", async () => {
    const store = memoryStore();
    await store.add("New Delhi", ["mask"]);
    const total = await store.add("new delhi", ["mask", "windows"]);
    expect(total).toEqual({ city: "new delhi", households: 2, swaps: { mask: 2, windows: 1 } });
    expect(await store.get("Nowhere")).toEqual({ city: "Nowhere", households: 0, swaps: {} });
  });
});
