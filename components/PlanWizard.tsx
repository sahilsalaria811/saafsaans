"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { Profile } from "@/lib/impact";
import type { Language } from "@/lib/validate";
import { CommuteStep, DetailsStep, HomeStep, HouseholdStep } from "./ProfileForm";
import { EASE } from "./ui";
import { STEPS, WizardFooter, WizardHeader, Writing } from "./wizard/WizardParts";

/** The form for one step. */
function StepBody({
  step,
  profile,
  language,
  onProfile,
  onLanguage,
}: {
  step: number;
  profile: Profile;
  language: Language;
  onProfile: (profile: Profile) => void;
  onLanguage: (language: Language) => void;
}) {
  const steps = [
    <HouseholdStep key="household" profile={profile} onChange={onProfile} />,
    <CommuteStep key="commute" profile={profile} onChange={onProfile} />,
    <HomeStep key="home" profile={profile} onChange={onProfile} />,
    <DetailsStep key="details" profile={profile} onChange={onProfile} language={language} onLanguage={onLanguage} />,
  ];
  return steps[step];
}

/** Opens and closes the native dialog to match `open`, starting at step 1 each time it opens. */
function useModal(open: boolean, onOpen: () => void) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      onOpen();
    } else if (!open && dialog.open) dialog.close();
  }, [open, onOpen]);
  return ref;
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
  const titleId = useId();
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const ref = useModal(
    open,
    useCallback(() => setStep(0), []),
  );

  const go = (next: number) => {
    setDirection(next > step ? 1 : -1);
    setStep(next);
  };

  async function submit() {
    if (step < STEPS.length - 1) return go(step + 1);
    if (await onBuild()) onClose();
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(e) => busy && e.preventDefault()}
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
        <WizardHeader step={step} titleId={titleId} hasPlan={hasPlan} busy={busy} onClose={onClose} />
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
                <StepBody step={step} profile={profile} language={language} onProfile={onProfile} onLanguage={onLanguage} />
              </motion.div>
            </AnimatePresence>
          )}
          {error && (
            <p role="alert" className="mt-4 text-sm text-danger">
              {error}
            </p>
          )}
        </div>
        <WizardFooter step={step} busy={busy} hasPlan={hasPlan} onBack={() => go(step - 1)} />
      </form>
    </dialog>
  );
}
