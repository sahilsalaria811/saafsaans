"use client";

import { ArrowRight } from "@phosphor-icons/react";
import { MotionConfig } from "motion/react";
import { useState, type ReactNode } from "react";
import type { AirReport } from "@/lib/air";
import type { Profile } from "@/lib/impact";
import type { Place } from "@/lib/validate";
import { AssistantDock } from "./AssistantDock";
import { ClosingBand } from "./ClosingBand";
import { Forecast } from "./Forecast";
import { Hero } from "./Hero";
import { airView, useAirReport } from "./hooks/useAirReport";
import { usePlan } from "./hooks/usePlan";
import { usePreferences } from "./hooks/usePreferences";
import { ImpactLab } from "./ImpactLab";
import { PlanSheet } from "./PlanSheet";
import { PlanTab } from "./PlanTab";
import { PlanWizard } from "./PlanWizard";
import { Section } from "./Section";
import { SiteHeader } from "./SiteHeader";
import { Steps } from "./Steps";
import { WindCompass } from "./WindCompass";

/** "in Pune", or "where you are" for a device location without a name. */
export function placePhrase(name: string): string {
  return name === "Your location" ? "where you are" : `in ${name}`;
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

/** Section 01: the 24-hour forecast, with a shortcut into the plan builder. */
function ForecastSection({ place, air, error, onPlan }: { place: Place; air: AirReport | null; error: string; onPlan: () => void }) {
  return (
    <Section
      id="forecast"
      step="01"
      label="Forecast"
      title="When to"
      accent="step out"
      lede={`The next 24 hours ${placePhrase(place.name)}, hour by hour. Hover, drag or use the arrow keys to read any hour.`}
      aside={
        <button
          type="button"
          onClick={onPlan}
          aria-haspopup="dialog"
          className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-accent px-5 text-[0.95rem] font-medium text-accent-ink transition duration-200 hover:brightness-110 active:scale-[0.98]"
        >
          Make my plan
          <ArrowRight className="size-4" aria-hidden="true" />
        </button>
      }
    >
      {air ? <Forecast air={air} /> : <AwaitingAir error={error} />}
    </Section>
  );
}

/** Section 03: tick changes and see their effect. */
function ImpactSection({ place, profile, pm25, error }: { place: Place; profile: Profile; pm25: number | null; error: string }) {
  return (
    <Section
      id="impact"
      step="03"
      label="Impact"
      title="What each change"
      accent="does"
      lede="Tick the swaps you could make today and watch your numbers move. Then pledge them, anonymously, with your city."
      bare
    >
      {pm25 === null ? <AwaitingAir error={error} /> : <ImpactLab profile={profile} pm25={pm25} city={place.name} />}
    </Section>
  );
}

/**
 * Page orchestrator: owns place, household, air and plan state, and lays out the hero, the three numbered
 * tools, the plan wizard and the assistant. The footer is server-rendered and passed in.
 */
export function Assistant({ footer }: { footer: ReactNode }) {
  const prefs = usePreferences();
  const { place, profile, language } = prefs;
  const reading = useAirReport(place, prefs.ready);
  const view = airView(reading.air);
  const planner = usePlan();
  const [askOpen, setAskOpen] = useState(false);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  const selectPlace = (next: Place) => {
    prefs.setPlace(next);
    planner.reset();
  };
  const buildPlan = async () => {
    const ok = await planner.build({ place, profile, language });
    // The wizard closes and the finished plan slides in.
    if (ok) setSheetOpen(true);
    return ok;
  };
  const openWizard = () => setWizardOpen(true);

  return (
    <MotionConfig reducedMotion="user">
      <SiteHeader onAsk={() => setAskOpen(true)} />
      <main id="main" tabIndex={-1} className="outline-none">
        <Hero
          place={place}
          air={reading.air}
          error={reading.error}
          autoLocate={prefs.ready && !prefs.hadSavedPlace}
          onSelect={selectPlace}
          onRetry={reading.retry}
        />
        <Steps onPlan={openWizard} />
        <ForecastSection place={place} air={reading.air} error={reading.error} onPlan={openWizard} />
        <PlanTab
          placeName={place.name}
          pm25={view.pm25}
          bestWindow={view.best}
          worstWindow={view.worst}
          nowHour={view.nowHour}
          profile={profile}
          plan={planner.plan}
          busy={planner.busy}
          onOpen={openWizard}
          onView={() => setSheetOpen(true)}
        />
        <ImpactSection place={place} profile={profile} pm25={view.pm25} error={reading.error} />
        <ClosingBand onPlan={openWizard} onAsk={() => setAskOpen(true)} />
      </main>
      {footer}

      <PlanWizard
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        profile={profile}
        language={language}
        busy={planner.busy}
        error={planner.error}
        hasPlan={planner.plan !== null}
        bestLabel={view.bestLabel}
        onProfile={prefs.setProfile}
        onLanguage={prefs.setLanguage}
        onBuild={buildPlan}
      />
      <PlanSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        onEdit={() => {
          setSheetOpen(false);
          openWizard();
        }}
        plan={planner.plan}
        placeName={place.name}
        nowHour={view.nowHour}
        forecast={view.forecast}
        best={view.best}
      />
      <WindCompass air={reading.air} placeName={place.name} hidden={askOpen} />
      <AssistantDock place={place} profile={profile} language={language} open={askOpen} setOpen={setAskOpen} />
    </MotionConfig>
  );
}
