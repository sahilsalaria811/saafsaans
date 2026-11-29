"use client";

import { useEffect, useState } from "react";
import { DEFAULT_PROFILE, type Profile } from "@/lib/impact";
import { LANGUAGES, parseProfile, type Language, type Place } from "@/lib/validate";

/** Where the page starts before the visitor picks a place. */
export const DEFAULT_PLACE: Place = { name: "New Delhi", lat: 28.6139, lon: 77.209 };
const STORAGE_KEY = "saafsaans:v1";

/** What this device remembers between visits. */
export interface Preferences {
  place: Place | null;
  profile: Profile | null;
  language: Language | null;
}

/** Read saved preferences, keeping only well-formed values. Never throws. */
export function readPreferences(raw: string | null): Preferences {
  const none: Preferences = { place: null, profile: null, language: null };
  try {
    const saved = JSON.parse(raw ?? "{}") as { place?: Place; profile?: unknown; language?: string };
    const place = saved.place && Number.isFinite(saved.place.lat) && Number.isFinite(saved.place.lon) ? saved.place : null;
    return {
      place,
      profile: saved.profile ? parseProfile(saved.profile) : null,
      language: saved.language && saved.language in LANGUAGES ? (saved.language as Language) : null,
    };
  } catch {
    // A corrupted saved state falls back to defaults.
    return none;
  }
}

/**
 * Place, household and language, restored from this device after mount (so server and client markup match)
 * and saved on every change. Storage may be unavailable, for example in private mode; the page works without it.
 */
export function usePreferences() {
  const [place, setPlace] = useState<Place>(DEFAULT_PLACE);
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [language, setLanguage] = useState<Language>("en");
  const [ready, setReady] = useState(false);
  const [hadSavedPlace, setHadSavedPlace] = useState(false);

  useEffect(() => {
    let saved: Preferences = { place: null, profile: null, language: null };
    try {
      saved = readPreferences(localStorage.getItem(STORAGE_KEY));
    } catch {
      // Storage blocked: keep defaults.
    }
    /* eslint-disable react-hooks/set-state-in-effect -- one-time hydration from localStorage after mount, to keep server and client markup identical */
    if (saved.place) setPlace(saved.place);
    if (saved.profile) setProfile(saved.profile);
    if (saved.language) setLanguage(saved.language);
    setHadSavedPlace(saved.place !== null);
    setReady(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ place, profile, language }));
    } catch {
      // Storage can be unavailable in private mode. The app works without it.
    }
  }, [ready, place, profile, language]);

  return { place, setPlace, profile, setProfile, language, setLanguage, ready, hadSavedPlace };
}
