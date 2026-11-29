"use client";

import { useState } from "react";
import type { Profile } from "@/lib/impact";
import type { Plan } from "@/lib/plan";
import type { Language, Place } from "@/lib/validate";
import { post } from "../ui";

/** Today's plan for the household, written on request by `/api/plan`. */
export function usePlan() {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  /** Ask for a plan. Resolves true when one arrived, false (with `error` set) when it did not. */
  async function build(request: { place: Place; profile: Profile; language: Language }): Promise<boolean> {
    setBusy(true);
    setError("");
    try {
      setPlan((await post<{ plan: Plan }>("/api/plan", request)).plan);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "The plan could not be written. Please try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  /** Forget the plan, for example when the place changes. */
  function reset() {
    setPlan(null);
    setError("");
  }

  return { plan, busy, error, build, reset };
}
