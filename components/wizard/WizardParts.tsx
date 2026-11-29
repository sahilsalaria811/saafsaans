"use client";

import { ArrowLeft, ArrowRight, Check, Sparkle, X } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { Button } from "../ui";

/** The four steps, in order. */
export const STEPS = ["Household", "Commute", "At home", "Details"] as const;

/** Label of the primary button for a step. */
export function primaryLabel({ last, busy, hasPlan }: { last: boolean; busy: boolean; hasPlan: boolean }): string {
  if (!last) return "Next";
  if (busy) return "Writing your plan";
  return hasPlan ? "Rebuild my plan" : "Build my plan";
}

/** Step counter, title, close button and a labelled progress track. */
export function WizardHeader({
  step,
  titleId,
  hasPlan,
  busy,
  onClose,
}: {
  step: number;
  titleId: string;
  hasPlan: boolean;
  busy: boolean;
  onClose: () => void;
}) {
  return (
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
  );
}

/** Back (from step 2) and the primary Next or Build button. */
export function WizardFooter({ step, busy, hasPlan, onBack }: { step: number; busy: boolean; hasPlan: boolean; onBack: () => void }) {
  const last = step === STEPS.length - 1;
  return (
    <footer className="flex items-center justify-between gap-3 border-t border-line bg-surface-2/60 px-5 py-4 sm:px-7">
      {step > 0 && !busy ? (
        <Button type="button" variant="quiet" onClick={onBack}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back
        </Button>
      ) : (
        <span className="text-xs text-muted">Takes under a minute</span>
      )}
      <Button type="submit" busy={busy} className="px-6">
        {last && !busy && <Sparkle className="size-5" weight="fill" aria-hidden="true" />}
        {primaryLabel({ last, busy, hasPlan })}
        {!last && <ArrowRight className="size-4" aria-hidden="true" />}
      </Button>
    </footer>
  );
}

/** One progress line: done, in progress, or still to come. */
function WritingLine({ line, state }: { line: string; state: "done" | "active" | "waiting" }) {
  return (
    <li className={`flex items-center gap-3 text-sm transition-opacity duration-300 ${state === "waiting" ? "opacity-35" : "opacity-100"}`}>
      <span
        className={`grid size-6 shrink-0 place-items-center rounded-full ${state === "done" ? "bg-accent text-accent-ink" : "border border-line-strong"}`}
        aria-hidden="true"
      >
        {state === "done" && <Check className="size-3.5" weight="bold" />}
        {state === "active" && (
          <span className="size-3 animate-spin rounded-full border-2 border-accent border-r-transparent motion-reduce:animate-none" />
        )}
      </span>
      {line}
    </li>
  );
}

/**
 * What is happening while Gemini writes, one line at a time, so the wait reads as progress.
 * The lines describe real steps of the request; the last one stays active until the plan arrives.
 */
export function Writing({ bestLabel }: { bestLabel: string }) {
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
          <WritingLine key={line} line={line} state={i < shown ? "done" : i === shown ? "active" : "waiting"} />
        ))}
      </ol>
      <p role="status" aria-live="polite" className="sr-only">
        Writing your plan.
      </p>
    </div>
  );
}
