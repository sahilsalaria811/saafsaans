import { COMMUTE_MODES, COOKING_FUELS, DEFAULT_PROFILE, SWAP_IDS, type HouseholdFlag, type Profile } from "./impact";

const HOUSEHOLD_FLAGS: readonly HouseholdFlag[] = ["children", "elderly", "respiratory", "heart", "pregnant"];

/** Languages plans and answers can be written in. */
export const LANGUAGES = {
  en: "English",
  hi: "Hindi",
  bn: "Bengali",
  mr: "Marathi",
  ta: "Tamil",
  te: "Telugu",
  pa: "Punjabi",
} as const;
/** A supported language code. */
export type Language = keyof typeof LANGUAGES;

/** Bad input from the client. Routes turn it into a 400 with this message. */
export class ValidationError extends Error {
  readonly status = 400;
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

/** Strip control characters, collapse whitespace and cap length. */
export function cleanText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function numberIn(value: unknown, min: number, max: number, name: string): number {
  const n = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  if (typeof n !== "number" || !Number.isFinite(n) || n < min || n > max) {
    throw new ValidationError(`${name} must be a number between ${min} and ${max}.`);
  }
  return n;
}

/** Latitude and longitude from a request, each checked to be a number within range. */
export function parseCoords(lat: unknown, lon: unknown): { lat: number; lon: number } {
  return { lat: numberIn(lat, -90, 90, "lat"), lon: numberIn(lon, -180, 180, "lon") };
}

/** A place search query, trimmed and bounded. */
export function parseQuery(q: unknown): string {
  const text = cleanText(q, 80);
  if (text.length < 2) throw new ValidationError("Enter at least 2 characters to search for a place.");
  return text;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

/** A household profile from untrusted input. Unknown values fall back to defaults. */
export function parseProfile(input: unknown): Profile {
  const src = isRecord(input) ? input : {};
  const household = Array.isArray(src.household) ? HOUSEHOLD_FLAGS.filter((flag) => (src.household as unknown[]).includes(flag)) : [];
  return {
    household,
    commuteMode:
      typeof src.commuteMode === "string" && Object.hasOwn(COMMUTE_MODES, src.commuteMode)
        ? (src.commuteMode as Profile["commuteMode"])
        : DEFAULT_PROFILE.commuteMode,
    commuteKm: numberIn(src.commuteKm ?? DEFAULT_PROFILE.commuteKm, 0, 200, "commuteKm"),
    commuteMinutes: numberIn(src.commuteMinutes ?? DEFAULT_PROFILE.commuteMinutes, 0, 300, "commuteMinutes"),
    cookingFuel:
      typeof src.cookingFuel === "string" && Object.hasOwn(COOKING_FUELS, src.cookingFuel)
        ? (src.cookingFuel as Profile["cookingFuel"])
        : DEFAULT_PROFILE.cookingFuel,
    purifier: src.purifier === true,
    mask: src.mask === true,
    windowsClosed: src.windowsClosed === true,
    exerciseIndoor: src.exerciseIndoor === true,
    outdoorExerciseMin: numberIn(src.outdoorExerciseMin ?? DEFAULT_PROFILE.outdoorExerciseMin, 0, 240, "outdoorExerciseMin"),
    notes: cleanText(src.notes, 300),
  };
}

/** A named point. */
export interface Place {
  name: string;
  lat: number;
  lon: number;
}

/** A validated request for a plan. */
export interface PlanRequest {
  place: Place;
  profile: Profile;
  language: Language;
}

/** Validate a plan request body. */
export function parsePlanRequest(body: unknown): PlanRequest {
  const src = isRecord(body) ? body : {};
  const place = isRecord(src.place) ? src.place : {};
  return {
    place: { name: cleanText(place.name, 80) || "your area", ...parseCoords(place.lat, place.lon) },
    profile: parseProfile(src.profile),
    language: typeof src.language === "string" && Object.hasOwn(LANGUAGES, src.language) ? (src.language as Language) : "en",
  };
}

/** One message in the chat history. */
export interface ChatTurn {
  role: "user" | "model";
  text: string;
}

/** A validated chat request: the plan inputs plus the question and recent history. */
export interface ChatRequest extends PlanRequest {
  message: string;
  history: ChatTurn[];
}

/** Validate a chat request body, keeping only recent, well-formed history. */
export function parseChatRequest(body: unknown): ChatRequest {
  const base = parsePlanRequest(body);
  const src = isRecord(body) ? body : {};
  const message = cleanText(src.message, 500);
  if (!message) throw new ValidationError("Type a question first.");
  const history = (Array.isArray(src.history) ? src.history : [])
    .slice(-8)
    .map((turn): ChatTurn => {
      const t = isRecord(turn) ? turn : {};
      return { role: t.role === "model" ? "model" : "user", text: cleanText(t.text, 1000) };
    })
    .filter((turn) => turn.text);
  return { ...base, message, history };
}

/** A validated pledge: the city and the known swaps chosen. */
export interface PledgeRequest {
  city: string;
  swaps: string[];
}

/** Validate a pledge body, keeping only known swaps. */
export function parsePledgeRequest(body: unknown): PledgeRequest {
  const src = isRecord(body) ? body : {};
  const city = cleanText(src.city, 60);
  if (!city) throw new ValidationError("A city is required.");
  const swaps = Array.isArray(src.swaps) ? SWAP_IDS.filter((id) => (src.swaps as unknown[]).includes(id)) : [];
  if (swaps.length === 0) throw new ValidationError("Pick at least one change to pledge.");
  return { city, swaps };
}

/** Stable, URL-safe key for a city name. */
export function citySlug(city: string): string {
  return (
    cleanText(city, 60)
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "unknown"
  );
}
