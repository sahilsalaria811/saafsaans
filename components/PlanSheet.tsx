"use client";

import { CheckCircle, Copy, Info, PencilSimple, Sparkle, WhatsappLogo, X } from "@phosphor-icons/react";
import { useEffect, useId, useRef, useState } from "react";
import type { ForecastHour, TimeWindow } from "@/lib/aqi";
import type { Plan } from "@/lib/plan";
import { greetingFor, planToText } from "./planText";
import { PlanView } from "./PlanView";

/**
 * The written plan in a panel that slides in from the right (full screen on phones), so a long plan never
 * stretches the page. Native <dialog>: focus is trapped, the page behind is inert and Escape closes it.
 */
export function PlanSheet({
  open,
  onClose,
  onEdit,
  plan,
  placeName,
  nowHour,
  forecast,
  best,
}: {
  open: boolean;
  onClose: () => void;
  onEdit: () => void;
  plan: Plan | null;
  placeName: string;
  /** Current hour at the place, from the live reading, so the greeting matches its local time. */
  nowHour: number | null;
  forecast: ForecastHour[];
  best: TimeWindow | null;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      dialog.querySelector<HTMLElement>("[data-scroll]")?.scrollTo({ top: 0 });
      // Start on the plan's title, so screen readers announce it and no button shows a focus ring.
      titleRef.current?.focus();
    } else if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(t);
  }, [copied]);

  const text = plan ? planToText(plan, placeName) : "";

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      // Clipboard can be blocked; the WhatsApp share still works.
    }
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      // Clicking the dimmed page outside the panel closes it.
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="sheet fixed inset-0 m-0 ml-auto h-dvh max-h-none w-full max-w-[38rem] border-l border-line bg-surface p-0 text-ink shadow-float backdrop:bg-forest/45 backdrop:backdrop-blur-sm"
    >
      {plan && (
        <div className="flex h-full flex-col">
          <header className="border-b border-line bg-surface px-5 pb-5 pt-5 sm:px-7">
            <div className="flex items-start justify-between gap-4">
              <p className="pt-1.5 text-sm text-muted">
                <span className="font-semibold text-accent">{greetingFor(nowHour)}.</span> Here&apos;s today&apos;s plan for{" "}
                <span className="font-medium text-ink">{placeName === "Your location" ? "where you are" : placeName}</span>.
              </p>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close plan"
                className="-mr-2 -mt-1 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-muted transition-colors duration-200 hover:bg-surface-2 hover:text-ink"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
            <h2
              ref={titleRef}
              id={titleId}
              tabIndex={-1}
              className="mt-2 text-2xl font-semibold leading-tight tracking-tight text-balance outline-none"
            >
              {plan.headline}
            </h2>
            <p className="mt-2 text-[0.95rem] leading-relaxed text-muted">{plan.riskSummary}</p>
            <p className="mt-3 inline-flex items-center gap-2 rounded-full border border-line px-3 py-1 text-xs text-muted">
              {plan.source === "gemini" ? (
                <Sparkle className="size-3.5 text-accent" weight="fill" aria-hidden="true" />
              ) : (
                <Info className="size-3.5" aria-hidden="true" />
              )}
              {plan.source === "gemini"
                ? "Written by Gemini from live readings and your household"
                : "Built from our rule set while the AI model was unavailable"}
            </p>
          </header>

          <div data-scroll className="flex-1 overflow-y-auto overscroll-contain px-5 py-7 sm:px-7">
            <PlanView plan={plan} forecast={forecast} best={best} />
          </div>

          <footer className="flex flex-wrap items-center gap-2 border-t border-line bg-surface-2/70 px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-7">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(text)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-5 text-sm font-semibold text-accent-ink transition duration-200 hover:brightness-110 active:scale-[0.98]"
            >
              <WhatsappLogo className="size-5" weight="fill" aria-hidden="true" />
              Share on WhatsApp
              <span className="sr-only">(opens in a new tab)</span>
            </a>
            <button
              type="button"
              onClick={copy}
              className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-line-strong bg-surface px-4 text-sm font-medium transition-colors duration-200 hover:bg-surface-2"
            >
              {copied ? (
                <CheckCircle className="size-4.5 text-accent" weight="fill" aria-hidden="true" />
              ) : (
                <Copy className="size-4.5" aria-hidden="true" />
              )}
              {copied ? "Copied" : "Copy"}
            </button>
            <button
              type="button"
              onClick={onEdit}
              className="ml-auto inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-4 text-sm font-medium text-muted transition-colors duration-200 hover:bg-surface hover:text-ink"
            >
              <PencilSimple className="size-4.5" aria-hidden="true" />
              Edit details
            </button>
            <p role="status" aria-live="polite" className="sr-only">
              {copied ? "Plan copied to the clipboard." : ""}
            </p>
          </footer>
        </div>
      )}
    </dialog>
  );
}
