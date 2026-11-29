// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AssistantDock } from "@/components/AssistantDock";
import { LocationSearch } from "@/components/LocationSearch";
import { CommuteStep, DetailsStep, HomeStep } from "@/components/ProfileForm";
import { DEFAULT_PROFILE, type Profile } from "@/lib/impact";
import type { Language } from "@/lib/validate";

afterEach(() => vi.unstubAllGlobals());

/** Renders a form step with real state and reports every change. */
function StepHarness({ step, onChange }: { step: "commute" | "home" | "details"; onChange: (p: Profile, l: Language) => void }) {
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [language, setLanguage] = useState<Language>("en");
  const update = (p: Profile) => {
    setProfile(p);
    onChange(p, language);
  };
  const updateLanguage = (l: Language) => {
    setLanguage(l);
    onChange(profile, l);
  };
  if (step === "commute") return <CommuteStep profile={profile} onChange={update} />;
  if (step === "home") return <HomeStep profile={profile} onChange={update} />;
  return <DetailsStep profile={profile} onChange={update} language={language} onLanguage={updateLanguage} />;
}

describe("household form steps", () => {
  it("records the commute, keeping numbers within range", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<StepHarness step="commute" onChange={onChange} />);
    await user.selectOptions(screen.getByLabelText("How you travel"), "carpool");
    expect(onChange.mock.lastCall?.[0].commuteMode).toBe("carpool");
    const km = screen.getByLabelText("Round trip, km");
    await user.clear(km);
    await user.type(km, "9999");
    expect(onChange.mock.lastCall?.[0].commuteKm).toBeLessThanOrEqual(200);
    const minutes = screen.getByLabelText("Round trip, minutes");
    await user.clear(minutes);
    await user.type(minutes, "45");
    expect(onChange.mock.lastCall?.[0].commuteMinutes).toBe(45);
  });

  it("records cooking fuel, exercise and the home's air habits", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<StepHarness step="home" onChange={onChange} />);
    await user.selectOptions(screen.getByLabelText("Cooking fuel"), "biomass");
    expect(onChange.mock.lastCall?.[0].cookingFuel).toBe("biomass");
    const exercise = screen.getByLabelText("Outdoor exercise or play, minutes");
    await user.clear(exercise);
    await user.type(exercise, "30");
    expect(onChange.mock.lastCall?.[0].outdoorExerciseMin).toBe(30);
    await user.click(screen.getByRole("checkbox", { name: "We run an air purifier" }));
    expect(onChange.mock.lastCall?.[0].purifier).toBe(!DEFAULT_PROFILE.purifier);
  });

  it("records free-text notes and the plan's language", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<StepHarness step="details" onChange={onChange} />);
    await user.type(screen.getByLabelText("Anything else we should plan around?"), "School run at 7:30");
    expect(onChange.mock.lastCall?.[0].notes).toBe("School run at 7:30");
    await user.selectOptions(screen.getByLabelText("Write my plan in"), "hi");
    expect(onChange.mock.lastCall?.[1]).toBe("hi");
  });
});

describe("assistant dock", () => {
  it("opens a labelled chat that takes focus, and closes with Escape", async () => {
    const setOpen = vi.fn();
    const place = { name: "Pune", lat: 18.5, lon: 73.8 };
    const { rerender } = render(<AssistantDock place={place} profile={DEFAULT_PROFILE} language="en" open={false} setOpen={setOpen} />);
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Ask SaafSaans" }));
    expect(setOpen).toHaveBeenCalledWith(true);

    rerender(<AssistantDock place={place} profile={DEFAULT_PROFILE} language="en" open setOpen={setOpen} />);
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByLabelText("Your question"));
    await user.keyboard("{Escape}");
    expect(setOpen).toHaveBeenLastCalledWith(false);
  });
});

describe("Near me", () => {
  const place = { name: "New Delhi", lat: 28.61, lon: 77.21 };
  const position = (lat: number, lon: number) => ({
    ...navigator,
    geolocation: {
      getCurrentPosition: (ok: (p: { coords: { latitude: number; longitude: number } }) => void) =>
        ok({ coords: { latitude: lat, longitude: lon } }),
    },
  });

  it("names the area from rounded device coordinates", async () => {
    vi.stubGlobal("navigator", position(28.612345, 77.209876));
    const fetchMock = vi.fn(async () =>
      Response.json({ place: { name: "Lajpat Nagar, New Delhi", region: "Delhi, India", lat: 28.6123, lon: 77.2099 } }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const onSelect = vi.fn();
    render(<LocationSearch current={place} onSelect={onSelect} />);
    await act(() => userEvent.click(screen.getByRole("button", { name: "Near me: use my current location" })));
    await vi.waitFor(() => expect(onSelect).toHaveBeenCalled());
    // Coordinates leave the device rounded to four decimals (about 11 m).
    expect(String((fetchMock.mock.calls[0] as unknown[])[0])).toBe("/api/geocode?lat=28.6123&lon=77.2099");
    expect(onSelect).toHaveBeenCalledWith({ name: "Lajpat Nagar, New Delhi", lat: 28.6123, lon: 77.2099 });
    expect(screen.getByRole("status").textContent).toBe("Showing air for Lajpat Nagar, New Delhi.");
  });

  it("still reads the air when the area has no name", async () => {
    vi.stubGlobal("navigator", position(10, 10));
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ error: "down" }, { status: 502 })),
    );
    const onSelect = vi.fn();
    render(<LocationSearch current={place} onSelect={onSelect} />);
    await act(() => userEvent.click(screen.getByRole("button", { name: "Near me: use my current location" })));
    await vi.waitFor(() => expect(onSelect).toHaveBeenCalledWith({ name: "Your location", lat: 10, lon: 10 }));
  });

  it("explains when the browser has no location support", async () => {
    // A browser without the Geolocation API.
    vi.stubGlobal("navigator", { userAgent: navigator.userAgent });
    render(<LocationSearch current={place} onSelect={() => {}} />);
    await act(() => userEvent.click(screen.getByRole("button", { name: "Near me: use my current location" })));
    expect(screen.getByRole("status").textContent).toContain("Location is not available in this browser");
  });
});
