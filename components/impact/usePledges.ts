"use client";

import { useEffect, useState } from "react";
import type { CityPledges } from "@/lib/pledges";
import { api, post } from "../ui";

/** The city's anonymous pledge count, and a way to add this household's pledge. State resets when the city changes. */
export function usePledges(city: string) {
  const [state, setState] = useState<CityPledges | null>(null);
  const [pledgedCity, setPledgedCity] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    api<CityPledges>(`/api/pledges?city=${encodeURIComponent(city)}`, { signal: controller.signal })
      .then((data) => setState({ ...data, city }))
      // The count is a nice-to-have; the lab works without it.
      .catch(() => undefined);
    return () => controller.abort();
  }, [city]);

  async function pledge(swaps: string[]) {
    setBusy(true);
    setMessage("");
    try {
      setState({ ...(await post<CityPledges>("/api/pledges", { city, swaps })), city });
      setPledgedCity(city);
      setMessage("Pledge counted. Thank you for cleaner air on your street.");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "The pledge did not go through. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return { pledges: state?.city === city ? state : null, pledged: pledgedCity === city, busy, message, pledge };
}
