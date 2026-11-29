"use client";

import { ArrowRight } from "@phosphor-icons/react";
import { MotionConfig } from "motion/react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import type { AirReport } from "@/lib/air";
import { formatWindow } from "@/lib/aqi";
import type { Plan } from "@/lib/assistant";
import { DEFAULT_PROFILE, type Profile } from "@/lib/impact";
import { LANGUAGES, parseProfile, type Language, type Place } from "@/lib/validate";
import { AssistantDock } from "./AssistantDock";
import { WindCompass } from "./WindCompass";
import { ClosingBand } from "./ClosingBand";
import { Forecast } from "./Forecast";
import { Hero } from "./Hero";
import { ImpactLab } from "./ImpactLab";
import { PlanTab } from "./PlanTab";
import { PlanSheet } from "./PlanSheet";
import { PlanWizard } from "./PlanWizard";
import { Section } from "./Section";
import { SiteHeader } from "./SiteHeader";
import { Steps } from "./Steps";
import { api, post } from "./ui";

const DEFAULT_PLACE: Place = { name: "New Delhi", lat: 28.6139, lon: 77.209 };
const STORAGE_KEY = "saafsaans:v1";

interface Saved {
  place?: Place;
  profile?: unknown;
  language?: string;
}

function loadSaved(): Saved {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as Saved;
  } catch {
    return {};
  }
}

/** Placeholder for a panel whose data depends on the live reading. */
function AwaitingAir({ error }: { error: string }) {
  if (error) return <p className="text-muted">This needs the live reading. Retry from the air card at the top of the page.</p>;
  return (
    <div className="grid gap-3" aria-busy="true" aria-label="Loading">
      <div className="skeleton h-6 w-48" />
      <div className="skeleton h-64 w-full" />
    </div>
  );
}

/**
 * Page orchestrator: owns place, household, air and plan state, and lays out the hero, the three numbered
 * tools, the plan wizard and the assistant. The footer is server-rendered and passed in.
 */
export function Assistant({ footer }: { footer: ReactNode }) {
  const [place, setPlace] = useState<Place>(DEFAULT_PLACE);
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [language, setLanguage] = useState<Language>("en");
  const [ready, setReady] = useState(false);
  const [hadSavedPlace, setHadSavedPlace] = useState(false);
  const [airState, setAirState] = useState<{ key: string; air: AirReport | null; error: string }>({ key: "", air: null, error: "" });
  const [reload, setReload] = useState(0);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [planBusy, setPlanBusy] = useState(false);
  const [planError, setPlanError] = useState("");
  const [askOpen, setAskOpen] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  // Results are keyed by request, so a new place or a retry shows the loading state without resetting state in an effect.
  const airKey = `${place.lat},${place.lon},${reload}`;
  const air = airState.key === airKey ? airState.air : null;
  const airError = airState.key === airKey ? airState.error : "";

  // Restore the last place and household from this device.
  useEffect(() => {
    const saved = loadSaved();
    /* eslint-disable react-hooks/set-state-in-effect -- one-time hydration from localStorage after mount, to keep server and client markup identical */
    try {
      if (saved.place && Number.isFinite(saved.place.lat) && Number.isFinite(saved.place.lon)) {
        setPlace(saved.place);
        setHadSavedPlace(true);
      }
      if (saved.profile) setProfile(parseProfile(saved.profile));
      if (saved.language && saved.language in LANGUAGES) setLanguage(saved.language as Language);
    } catch {
      // Ignore a corrupted saved state and keep defaults.
    }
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

  useEffect(() => {
    if (!ready) return;
    const controller = new AbortController();
    api<AirReport>(`/api/air?lat=${place.lat}&lon=${place.lon}`, { signal: controller.signal })
      .then((data) => setAirState({ key: airKey, air: data, error: "" }))
      .catch((err: Error) => {
        if (err.name !== "AbortError") setAirState({ key: airKey, air: null, error: err.message });
      });
    return () => controller.abort();
  }, [ready, place, airKey]);

  const selectPlace = useCallback((next: Place) => {
    setPlace(next);
    setPlan(null);
    setPlanError("");
  }, []);

  async function buildPlan(): Promise<boolean> {
    setPlanBusy(true);
    setPlanError("");
    try {
      const data = await post<{ plan: Plan }>("/api/plan", { place, profile, language });
      setPlan(data.plan);
      // The wizard closes and the finished plan slides in.
      setPlanOpen(false);
      setSheetOpen(true);
      return true;
    } catch (err) {
      setPlanError((err as Error).message);
      return false;
    } finally {
      setPlanBusy(false);
    }
  }

  const pm25 = air ? (air.pollutants.pm2_5 ?? 0) : null;

  return (
    <MotionConfig reducedMotion="user">
      <SiteHeader onAsk={() => setAskOpen(true)} />

      <main id="main" tabIndex={-1} className="outline-none">
        <Hero
          place={place}
          air={air}
          error={airError}
          autoLocate={ready && !hadSavedPlace}
          onSelect={selectPlace}
          onRetry={() => setReload((n) => n + 1)}
        />

        <Steps onPlan={() => setPlanOpen(true)} />

        <Section
          id="forecast"
          step="01"
          label="Forecast"
          title="When to"
          accent="step out"
          lede={`The next 24 hours ${place.name === "Your location" ? "where you are" : `in ${place.name}`}, hour by hour. Hover, drag or use the arrow keys to read any hour.`}
          aside={
            <button
              type="button"
              onClick={() => setPlanOpen(true)}
              aria-haspopup="dialog"
              className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-accent px-5 text-[0.95rem] font-medium text-accent-ink transition duration-200 hover:brightness-110 active:scale-[0.98]"
            >
              Make my plan
              <ArrowRight className="size-4" aria-hidden="true" />
            </button>
          }
        >
          {air ? <Forecast air={air} /> : <AwaitingAir error={airError} />}
        </Section>

        <PlanTab
          placeName={place.name}
          pm25={pm25}
          bestWindow={air?.bestWindow ?? null}
          worstWindow={air?.worstWindow ?? null}
          nowHour={air?.forecast[0]?.hour ?? null}
          profile={profile}
          plan={plan}
          busy={planBusy}
          onOpen={() => setPlanOpen(true)}
          onView={() => setSheetOpen(true)}
        />

        <Section
          id="impact"
          step="03"
          label="Impact"
          title="What each change"
          accent="does"
          lede="Tick the swaps you could make today and watch your numbers move. Then pledge them, anonymously, with your city."
          bare
        >
          {pm25 !== null ? <ImpactLab profile={profile} pm25={pm25} city={place.name} /> : <AwaitingAir error={airError} />}
        </Section>

        <ClosingBand onPlan={() => setPlanOpen(true)} onAsk={() => setAskOpen(true)} />
      </main>

      {footer}

      <PlanWizard
        open={planOpen}
        onClose={() => setPlanOpen(false)}
        profile={profile}
        language={language}
        busy={planBusy}
        error={planError}
        hasPlan={plan !== null}
        bestLabel={formatWindow(air?.bestWindow ?? null)}
        onProfile={setProfile}
        onLanguage={setLanguage}
        onBuild={buildPlan}
      />

      <PlanSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        onEdit={() => {
          setSheetOpen(false);
          setPlanOpen(true);
        }}
        plan={plan}
        placeName={place.name}
        nowHour={air?.forecast[0]?.hour ?? null}
        forecast={air?.forecast ?? []}
        best={air?.bestWindow ?? null}
      />

      <WindCompass air={air} placeName={place.name} hidden={askOpen} />
      <AssistantDock place={place} profile={profile} language={language} open={askOpen} setOpen={setAskOpen} />
    </MotionConfig>
  );
}
