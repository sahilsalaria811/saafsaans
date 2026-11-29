"use client";

import { useId } from "react";
import { COMMUTE_MODES, COOKING_FUELS, type CommuteMode, type CookingFuel, type HouseholdFlag, type Profile } from "@/lib/impact";
import { LANGUAGES, type Language } from "@/lib/validate";
import { field } from "./ui";

const HOUSEHOLD: { id: HouseholdFlag; label: string }[] = [
  { id: "children", label: "Children" },
  { id: "elderly", label: "Elders" },
  { id: "respiratory", label: "Asthma or lung condition" },
  { id: "heart", label: "Heart condition" },
  { id: "pregnant", label: "Pregnancy" },
];

const HABITS: { id: "purifier" | "mask" | "windowsClosed"; label: string }[] = [
  { id: "purifier", label: "We run an air purifier" },
  { id: "mask", label: "I wear an N95 outside" },
  { id: "windowsClosed", label: "Windows stay shut in peak hours" },
];

const chip =
  "inline-flex min-h-11 cursor-pointer items-center rounded-full border border-line-strong bg-surface px-4 text-sm font-medium text-muted transition-colors duration-200 hover:border-accent hover:text-ink has-checked:border-accent has-checked:bg-accent has-checked:text-accent-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent";

const clamp = (value: string, min: number, max: number) => Math.min(max, Math.max(min, Number(value) || 0));

interface StepProps {
  profile: Profile;
  onChange: (profile: Profile) => void;
}

function useSetter({ profile, onChange }: StepProps) {
  return <K extends keyof Profile>(key: K, value: Profile[K]) => onChange({ ...profile, [key]: value });
}

/** Step 1: who needs extra care. */
export function HouseholdStep(props: StepProps) {
  const { profile } = props;
  const set = useSetter(props);
  const toggle = (flag: HouseholdFlag) =>
    set("household", profile.household.includes(flag) ? profile.household.filter((f) => f !== flag) : [...profile.household, flag]);
  return (
    <fieldset>
      <legend className="text-lg font-semibold tracking-tight">Who is at home?</legend>
      <p className="mt-1 text-sm text-muted">Pick anyone who needs extra care. Skip this if none apply.</p>
      <div className="mt-5 flex flex-wrap gap-2">
        {HOUSEHOLD.map((h) => (
          <label key={h.id} className={chip}>
            <input type="checkbox" className="sr-only" checked={profile.household.includes(h.id)} onChange={() => toggle(h.id)} />
            {h.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Step 2: how the household travels. */
export function CommuteStep(props: StepProps) {
  const { profile } = props;
  const set = useSetter(props);
  const id = useId();
  const home = profile.commuteMode === "wfh";
  return (
    <fieldset className="grid gap-4">
      <legend className="text-lg font-semibold tracking-tight">Your daily commute</legend>
      <p className="-mt-2 text-sm text-muted">Time on the road is often the dirtiest part of the day.</p>
      <div className="grid gap-2">
        <label htmlFor={`${id}-mode`} className="text-sm font-medium">
          How you travel
        </label>
        <select
          id={`${id}-mode`}
          className={field}
          value={profile.commuteMode}
          onChange={(e) => set("commuteMode", e.target.value as CommuteMode)}
        >
          {Object.entries(COMMUTE_MODES).map(([key, mode]) => (
            <option key={key} value={key}>
              {mode.label}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <label htmlFor={`${id}-km`} className="text-sm font-medium">
            Round trip, km
          </label>
          <input
            id={`${id}-km`}
            type="number"
            inputMode="numeric"
            min={0}
            max={200}
            disabled={home}
            className={`${field} disabled:opacity-50`}
            value={profile.commuteKm}
            onChange={(e) => set("commuteKm", clamp(e.target.value, 0, 200))}
          />
        </div>
        <div className="grid gap-2">
          <label htmlFor={`${id}-min`} className="text-sm font-medium">
            Round trip, minutes
          </label>
          <input
            id={`${id}-min`}
            type="number"
            inputMode="numeric"
            min={0}
            max={300}
            disabled={home}
            className={`${field} disabled:opacity-50`}
            value={profile.commuteMinutes}
            onChange={(e) => set("commuteMinutes", clamp(e.target.value, 0, 300))}
          />
        </div>
      </div>
    </fieldset>
  );
}

/** Step 3: cooking, exercise and the habits already in place. */
export function HomeStep(props: StepProps) {
  const { profile } = props;
  const set = useSetter(props);
  const id = useId();
  return (
    <fieldset className="grid gap-4">
      <legend className="text-lg font-semibold tracking-tight">At home</legend>
      <p className="-mt-2 text-sm text-muted">Tick what you already do, so the plan suggests something new.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <label htmlFor={`${id}-fuel`} className="text-sm font-medium">
            Cooking fuel
          </label>
          <select
            id={`${id}-fuel`}
            className={field}
            value={profile.cookingFuel}
            onChange={(e) => set("cookingFuel", e.target.value as CookingFuel)}
          >
            {Object.entries(COOKING_FUELS).map(([key, fuel]) => (
              <option key={key} value={key}>
                {fuel.label}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-2">
          <label htmlFor={`${id}-ex`} className="text-sm font-medium">
            Outdoor exercise or play, minutes
          </label>
          <input
            id={`${id}-ex`}
            type="number"
            inputMode="numeric"
            min={0}
            max={240}
            className={field}
            value={profile.outdoorExerciseMin}
            onChange={(e) => set("outdoorExerciseMin", clamp(e.target.value, 0, 240))}
          />
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {HABITS.map((h) => (
          <label key={h.id} className={chip}>
            <input type="checkbox" className="sr-only" checked={profile[h.id]} onChange={(e) => set(h.id, e.target.checked)} />
            {h.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Step 4: anything else, and the language to write in. */
export function DetailsStep({
  profile,
  onChange,
  language,
  onLanguage,
}: StepProps & { language: Language; onLanguage: (l: Language) => void }) {
  const set = useSetter({ profile, onChange });
  const id = useId();
  return (
    <fieldset className="grid gap-4">
      <legend className="text-lg font-semibold tracking-tight">Last details</legend>
      <div className="grid gap-2">
        <label htmlFor={`${id}-notes`} className="text-sm font-medium">
          Anything else we should plan around?
        </label>
        <input
          id={`${id}-notes`}
          type="text"
          maxLength={300}
          className={field}
          value={profile.notes}
          onChange={(e) => set("notes", e.target.value)}
          placeholder="For example: school run at 7:30, flat near a main road"
          aria-describedby={`${id}-notes-help`}
        />
        <p id={`${id}-notes-help`} className="text-sm text-muted">
          Optional. Please leave out names and contact details.
        </p>
      </div>
      <div className="grid gap-2 sm:max-w-xs">
        <label htmlFor={`${id}-lang`} className="text-sm font-medium">
          Write my plan in
        </label>
        <select id={`${id}-lang`} className={field} value={language} onChange={(e) => onLanguage(e.target.value as Language)}>
          {Object.entries(LANGUAGES).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </div>
    </fieldset>
  );
}
