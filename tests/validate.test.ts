import { describe, expect, it } from "vitest";
import { DEFAULT_PROFILE } from "@/lib/impact";
import {
  ValidationError,
  citySlug,
  cleanText,
  parseChatRequest,
  parseCoords,
  parsePlanRequest,
  parsePledgeRequest,
  parseProfile,
  parseQuery,
} from "@/lib/validate";

describe("cleanText", () => {
  it("strips control characters, collapses whitespace and caps length", () => {
    expect(cleanText("  a\u0000b\n\n c  ", 10)).toBe("a b c");
    expect(cleanText("x".repeat(50), 5)).toBe("xxxxx");
    expect(cleanText(42, 5)).toBe("");
  });
});

describe("parseCoords", () => {
  it("accepts numbers and numeric strings", () => {
    expect(parseCoords("28.6", 77.2)).toEqual({ lat: 28.6, lon: 77.2 });
  });

  it.each([
    [91, 0],
    [0, 181],
    ["abc", 0],
    [null, 0],
    ["", 0],
    [Number.POSITIVE_INFINITY, 0],
  ])("rejects %s, %s", (lat, lon) => {
    expect(() => parseCoords(lat, lon)).toThrow(ValidationError);
  });
});

describe("parseQuery", () => {
  it("needs two characters", () => {
    expect(parseQuery(" Delhi ")).toBe("Delhi");
    expect(() => parseQuery("x")).toThrow(ValidationError);
    expect(() => parseQuery(null)).toThrow(ValidationError);
  });
});

describe("parseProfile", () => {
  it("falls back to defaults for missing or unknown values", () => {
    expect(parseProfile(null)).toEqual(DEFAULT_PROFILE);
    const p = parseProfile({ commuteMode: "rocket", cookingFuel: "plasma", household: ["children", "dragons"], purifier: "yes" });
    expect(p.commuteMode).toBe(DEFAULT_PROFILE.commuteMode);
    expect(p.cookingFuel).toBe(DEFAULT_PROFILE.cookingFuel);
    expect(p.household).toEqual(["children"]);
    expect(p.purifier).toBe(false);
  });

  it("rejects out-of-range numbers", () => {
    expect(() => parseProfile({ commuteKm: -5 })).toThrow(ValidationError);
    expect(() => parseProfile({ commuteMinutes: 9999 })).toThrow(ValidationError);
  });

  it("does not let prototype keys through as enum values", () => {
    expect(parseProfile({ commuteMode: "constructor" }).commuteMode).toBe(DEFAULT_PROFILE.commuteMode);
  });

  it("caps free-text notes", () => {
    expect(parseProfile({ notes: "n".repeat(900) }).notes).toHaveLength(300);
  });
});

describe("requests", () => {
  const place = { name: "Delhi", lat: 28.6, lon: 77.2 };

  it("parses a plan request and defaults the language", () => {
    const r = parsePlanRequest({ place, language: "xx" });
    expect(r.language).toBe("en");
    expect(r.place.name).toBe("Delhi");
    expect(parsePlanRequest({ place: { lat: 1, lon: 2 }, language: "hi" })).toMatchObject({ language: "hi", place: { name: "your area" } });
  });

  it("requires coordinates", () => {
    expect(() => parsePlanRequest({})).toThrow(ValidationError);
    expect(() => parsePlanRequest("nope")).toThrow(ValidationError);
  });

  it("parses chat, trimming history to the last 8 turns", () => {
    const history = Array.from({ length: 12 }, (_, i) => ({ role: i % 2 ? "model" : "user", text: `m${i}` }));
    const r = parseChatRequest({ place, message: " hi ", history: [...history, { role: "system", text: "" }] });
    expect(r.message).toBe("hi");
    expect(r.history).toHaveLength(7);
    expect(r.history.every((t) => t.role === "user" || t.role === "model")).toBe(true);
    expect(() => parseChatRequest({ place, message: "  " })).toThrow(ValidationError);
  });

  it("parses pledges, keeping only known swaps", () => {
    expect(parsePledgeRequest({ city: "Delhi", swaps: ["mask", "evil"] })).toEqual({ city: "Delhi", swaps: ["mask"] });
    expect(() => parsePledgeRequest({ city: "Delhi", swaps: ["evil"] })).toThrow(ValidationError);
    expect(() => parsePledgeRequest({ swaps: ["mask"] })).toThrow(ValidationError);
  });

  it("makes safe city slugs", () => {
    expect(citySlug("New Delhi")).toBe("new-delhi");
    expect(citySlug("../../etc")).toBe("etc");
    expect(citySlug("???")).toBe("unknown");
  });
});
