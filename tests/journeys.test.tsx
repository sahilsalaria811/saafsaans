// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LocationSearch } from "@/components/LocationSearch";
import { PlanWizard } from "@/components/PlanWizard";
import { DEFAULT_PROFILE, type Profile } from "@/lib/impact";
import type { Language, Place } from "@/lib/validate";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** The wizard with real profile state, the way the page wires it. */
function WizardHarness({ onBuild, error = "" }: { onBuild: (profile: Profile) => Promise<boolean>; error?: string }) {
  const [open, setOpen] = useState(true);
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [language, setLanguage] = useState<Language>("en");
  return (
    <>
      <p>{open ? "wizard open" : "wizard closed"}</p>
      <PlanWizard
        open={open}
        onClose={() => setOpen(false)}
        profile={profile}
        language={language}
        busy={false}
        error={error}
        hasPlan={false}
        bestLabel="2 pm to 4 pm"
        onProfile={setProfile}
        onLanguage={setLanguage}
        onBuild={() => onBuild(profile)}
      />
    </>
  );
}

describe("Plan wizard journey", () => {
  it("walks the four steps and builds a plan with the household's answers", async () => {
    const user = userEvent.setup();
    const onBuild = vi.fn(async (profile: Profile) => profile.household.length >= 0);
    render(<WizardHarness onBuild={onBuild} />);

    expect(screen.getByText("Step 1 of 4")).toBeTruthy();
    await user.click(screen.getByRole("checkbox", { name: "Children" }));
    await user.click(screen.getByRole("checkbox", { name: "Asthma or lung condition" }));
    await user.click(screen.getByRole("button", { name: /next/i }));
    expect(await screen.findByText("Step 2 of 4")).toBeTruthy();

    // Back keeps the answers already given.
    await user.click(screen.getByRole("button", { name: /back/i }));
    expect(((await screen.findByRole("checkbox", { name: "Children" })) as HTMLInputElement).checked).toBe(true);

    for (const step of [2, 3, 4]) {
      await user.click(screen.getByRole("button", { name: /next/i }));
      expect(await screen.findByText(`Step ${step} of 4`)).toBeTruthy();
    }
    await user.click(screen.getByRole("button", { name: /build my plan/i }));

    expect(onBuild).toHaveBeenCalledOnce();
    expect(onBuild.mock.calls[0]?.[0].household).toEqual(["children", "respiratory"]);
    expect(screen.getByText("wizard closed")).toBeTruthy();
  });

  it("stays open and shows the error when the plan cannot be built", async () => {
    const user = userEvent.setup();
    render(<WizardHarness onBuild={async () => false} error="The planner is busy. Please try again." />);
    for (let i = 0; i < 3; i++) await user.click(screen.getByRole("button", { name: /next/i }));
    await user.click(await screen.findByRole("button", { name: /build my plan/i }));

    expect(screen.getByRole("alert").textContent).toContain("The planner is busy");
    expect(screen.getByText("wizard open")).toBeTruthy();
  });
});

describe("Location search journey", () => {
  const results = [
    { name: "Pune", region: "Maharashtra, India", lat: 18.52, lon: 73.85 },
    { name: "Puducherry", region: "Puducherry, India", lat: 11.94, lon: 79.81 },
  ];

  it("suggests places as you type and picks one with the keyboard", async () => {
    const fetchMock = vi.fn(async () => Response.json({ results }));
    vi.stubGlobal("fetch", fetchMock);
    const onSelect = vi.fn();
    const user = userEvent.setup();
    render(<LocationSearch current={{ name: "New Delhi", lat: 28.61, lon: 77.21 }} onSelect={onSelect} />);

    const box = screen.getByRole("combobox", { name: "City or area" });
    expect((box as HTMLInputElement).value).toBe("New Delhi");
    await user.clear(box);
    await user.type(box, "Pu");

    const list = await screen.findByRole("listbox", { name: "Matching places" });
    expect(list.querySelectorAll('[role="option"]')).toHaveLength(2);
    expect(box.getAttribute("aria-expanded")).toBe("true");
    expect(String((fetchMock.mock.calls[0] as unknown[])[0])).toBe("/api/geocode?q=Pu");
    expect(screen.getByRole("status").textContent).toContain("2 places found");

    await user.keyboard("{ArrowDown}{Enter}");
    expect(onSelect).toHaveBeenCalledWith({ name: "Puducherry", lat: 11.94, lon: 79.81 } satisfies Place);
  });

  it("tells the user when nothing matches", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ results: [] })),
    );
    const user = userEvent.setup();
    render(<LocationSearch current={{ name: "Pune", lat: 18.52, lon: 73.85 }} onSelect={() => {}} />);
    const box = screen.getByRole("combobox", { name: "City or area" });
    await user.clear(box);
    await user.type(box, "Zzqx");
    expect(await screen.findByText("No places found. Try a nearby city.")).toBeTruthy();
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("switches city from the quick picks and marks the current one", async () => {
    const onSelect = vi.fn();
    const user = userEvent.setup();
    render(<LocationSearch current={{ name: "New Delhi", lat: 28.6139, lon: 77.209 }} onSelect={onSelect} />);
    expect(screen.getByRole("button", { name: "New Delhi" }).getAttribute("aria-pressed")).toBe("true");
    await user.click(screen.getByRole("button", { name: "Mumbai" }));
    expect(onSelect.mock.calls[0][0].name).toBe("Mumbai");
  });

  it("explains when location access is refused", async () => {
    vi.stubGlobal("navigator", {
      ...navigator,
      geolocation: { getCurrentPosition: (_ok: unknown, fail: () => void) => fail() },
    });
    const user = userEvent.setup();
    render(<LocationSearch current={{ name: "Pune", lat: 18.52, lon: 73.85 }} onSelect={() => {}} />);
    await act(() => user.click(screen.getByRole("button", { name: "Near me: use my current location" })));
    expect(screen.getByRole("status").textContent).toContain("Location permission was not given");
  });
});
