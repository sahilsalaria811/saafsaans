"use client";

import { ArrowLeft, ArrowRight, Check, Sparkle, X } from "@phosphor-icons/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useRef, useState } from "react";
import type { Profile } from "@/lib/impact";
import type { Language } from "@/lib/validate";
import { CommuteStep, DetailsStep, HomeStep, HouseholdStep } from "./ProfileForm";
import { Button, EASE } from "./ui";

const STEPS = ["Household", "Commute", "At home", "Details"] as const;

/**
 * What is happening while Gemini writes, one line at a time, so the wait reads as progress.
 * The lines describe real steps of the request; the last one stays active until the plan arrives.
 */
function Writing({ bestLabel }: { bestLabel: string }) {
  const lines = [
    "Reading today's air and forecast",
    `Planning around your cleanest window, ${bestLabel}`,
    "Adding the impact of every step",
  ];
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setShown((n) => Math.min(n + 1, lines.length - 1)), 1400);
    return () => clearInterval(t);
  }, [lines.length]);
  return (
    <div className="grid min-h-[15rem] content-center">
      <p className="text-lg font-semibold tracking-tight">Writing your plan</p>
      <p className="mt-1 text-sm text-muted">Gemini is reading the live readings for your household. This takes a few seconds.</p>
      <ol className="mt-6 grid gap-3">
        {lines.map((line, i) => (
          <li
            key={line}
            className={`flex items-center gap-3 text-sm transition-opacity duration-300 ${i <= shown ? "opacity-100" : "opacity-35"}`}
          >
            <span
              className={`grid size-6 shrink-0 place-items-center rounded-full ${i < shown ? "bg-accent text-accent-ink" : "border border-line-strong"}`}
              aria-hidden="true"
            >
              {i < shown ? (
                <Check className="size-3.5" weight="bold" />
              ) : i === shown ? (
                <span className="size-3 animate-spin rounded-full border-2 border-accent border-r-transparent motion-reduce:animate-none" />
              ) : null}
            </span>
            {line}
          </li>
        ))}
      </ol>
      <p role="status" aria-live="polite" className="sr-only">
        Writing your plan.
      </p>
    </div>
  );
}

/**
 * Four short steps in a modal dialog. Uses the native <dialog> so focus is trapped, the page behind is inert
 * and Escape closes it. Answers are kept in the page's profile state, so closing never loses them.
 */
export function PlanWizard({
  open,
  onClose,
  profile,
  language,
  busy,
  error,
  hasPlan,
  bestLabel,
  onProfile,
  onLanguage,
  onBuild,
}: {
  open: boolean;
  onClose: () => void;
  profile: Profile;
  language: Language;
  busy: boolean;
  error: string;
  hasPlan: boolean;
  /** Today's cleanest window, named in the progress lines while the plan is written. */
  bestLabel: string;
  onProfile: (profile: Profile) => void;
  onLanguage: (language: Language) => void;
  onBuild: () => Promise<boolean>;
}) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      setStep(0);
    } else if (!open && dialog.open) dialog.close();
  }, [open]);

  const go = (next: number) => {
    setDirection(next > step ? 1 : -1);
    setStep(next);
  };
  const last = step === STEPS.length - 1;

  async function submit() {
    if (!last) return go(step + 1);
    if (await onBuild()) onClose();
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(e) => {
        if (busy) e.preventDefault();
      }}
      className="m-auto max-h-[92dvh] w-[min(40rem,calc(100%-1.5rem))] overflow-hidden rounded-card border border-line bg-surface p-0 text-ink shadow-float backdrop:bg-forest/45 backdrop:backdrop-blur-sm"
    >
      <form
        method="dialog"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
        className="flex max-h-[92dvh] flex-col"
      >
        <header className="border-b border-line px-5 pb-4 pt-5 sm:px-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-accent">
                Step {step + 1} of {STEPS.length}
              </p>
              <h2 id={titleId} className="mt-0.5 text-xl font-semibold tracking-tight">
                {hasPlan ? "Update your household" : "Build your plan"}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              aria-label="Close"
              className="-mr-2 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-muted transition-colors duration-200 hover:bg-surface-2 hover:text-ink disabled:opacity-40"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>
          <ol className="mt-4 grid grid-cols-4 gap-1.5" aria-label="Progress">
            {STEPS.map((label, i) => (
              <li key={label} className="min-w-0">
                <span
                  className={`block h-1.5 rounded-full transition-colors duration-300 ${i <= step ? "bg-accent" : "bg-surface-3"}`}
                  aria-hidden="true"
                />
                <span className={`mt-1.5 hidden truncate text-xs sm:block ${i === step ? "font-medium text-ink" : "text-muted"}`}>
                  {label}
                  {i < step && <span className="sr-only"> (done)</span>}
                  {i === step && <span className="sr-only"> (current step)</span>}
                </span>
              </li>
            ))}
          </ol>
        </header>

        <div className="relative min-h-[17rem] flex-1 overflow-y-auto px-5 py-6 sm:px-7">
          {busy ? (
            <Writing bestLabel={bestLabel} />
          ) : (
            <AnimatePresence mode="wait" initial={false} custom={direction}>
              <motion.div
                key={step}
                custom={direction}
                initial={reduce ? { opacity: 0 } : { opacity: 0, x: 24 * direction }}
                animate={{ opacity: 1, x: 0, transition: { duration: 0.28, ease: EASE } }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, x: -16 * direction, transition: { duration: 0.16, ease: "easeIn" } }}
              >
                {step === 0 && <HouseholdStep profile={profile} onChange={onProfile} />}
                {step === 1 && <CommuteStep profile={profile} onChange={onProfile} />}
                {step === 2 && <HomeStep profile={profile} onChange={onProfile} />}
                {step === 3 && <DetailsStep profile={profile} onChange={onProfile} language={language} onLanguage={onLanguage} />}
              </motion.div>
            </AnimatePresence>
          )}
          {error && (
            <p role="alert" className="mt-4 text-sm text-danger">
              {error}
            </p>
          )}
        </div>

        <footer className="flex items-center justify-between gap-3 border-t border-line bg-surface-2/60 px-5 py-4 sm:px-7">
          {step > 0 && !busy ? (
            <Button type="button" variant="quiet" onClick={() => go(step - 1)}>
              <ArrowLeft className="size-4" aria-hidden="true" />
              Back
            </Button>
          ) : (
            <span className="text-xs text-muted">Takes under a minute</span>
          )}
          <Button type="submit" busy={busy} className="px-6">
            {last ? (
              <>
                {!busy && <Sparkle className="size-5" weight="fill" aria-hidden="true" />}
                {busy ? "Writing your plan" : hasPlan ? "Rebuild my plan" : "Build my plan"}
              </>
            ) : (
              <>
                Next
                <ArrowRight className="size-4" aria-hidden="true" />
              </>
            )}
          </Button>
        </footer>
      </form>
    </dialog>
  );
}
