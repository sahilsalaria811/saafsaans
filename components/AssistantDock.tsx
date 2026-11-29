"use client";

import { ChatCircleText, X } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { Profile } from "@/lib/impact";
import type { Language, Place } from "@/lib/validate";
import { Chat, useChat } from "./Chat";
import { EASE } from "./ui";

/**
 * True while the bottom-right corner of the viewport, where the floating button sits, is over the green footer.
 * A thin observer band at the bottom of the viewport keeps this cheap: no scroll listener.
 */
export function useOverFooter(): boolean {
  const [over, setOver] = useState(false);
  useEffect(() => {
    const footer = document.getElementById("site-footer");
    if (!footer) return;
    const observer = new IntersectionObserver(([entry]) => setOver(entry.isIntersecting), { rootMargin: "-88% 0px 0px 0px" });
    observer.observe(footer);
    return () => observer.disconnect();
  }, []);
  return over;
}

/**
 * Floating "Ask SaafSaans" button and a non-modal chat dialog.
 * Focus moves into the dialog on open and back to the button on close; Escape closes it.
 */
export function AssistantDock({
  place,
  profile,
  language,
  open,
  setOpen,
}: {
  place: Place;
  profile: Profile;
  language: Language;
  open: boolean;
  setOpen: (open: boolean) => void;
}) {
  const chat = useChat(place, profile, language);
  const titleId = useId();
  const panelId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const overFooter = useOverFooter();

  const close = useCallback(() => {
    const focusWasInside = panelRef.current?.contains(document.activeElement) ?? false;
    setOpen(false);
    if (focusWasInside) buttonRef.current?.focus();
  }, [setOpen]);

  useEffect(() => {
    if (!open) return;
    panelRef.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, close]);

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            ref={panelRef}
            id={panelId}
            role="dialog"
            aria-modal="false"
            aria-labelledby={titleId}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.26, ease: EASE } }}
            exit={{ opacity: 0, y: 12, transition: { duration: 0.16, ease: "easeIn" } }}
            className="fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] min-h-[60dvh] flex-col rounded-t-card border border-line bg-surface pb-[env(safe-area-inset-bottom)] shadow-float sm:inset-x-auto sm:bottom-20 sm:right-4 sm:h-[min(38rem,calc(100dvh-8rem))] sm:max-h-none sm:min-h-0 sm:w-[25rem] sm:rounded-card sm:pb-0"
          >
            <div className="flex items-start justify-between gap-3 border-b border-line py-3 pl-5 pr-2">
              <div className="pt-1.5">
                <h2 id={titleId} className="font-semibold">
                  Ask SaafSaans
                </h2>
                <p className="text-xs text-muted">Live air in {place.name}, tailored to your household</p>
              </div>
              <button
                type="button"
                onClick={close}
                aria-label="Close assistant"
                className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-muted transition-colors duration-200 hover:bg-surface-2 hover:text-ink"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
            <Chat chat={chat} placeName={place.name} />
          </motion.div>
        )}
      </AnimatePresence>

      <button
        ref={buttonRef}
        type="button"
        onClick={() => (open ? close() : setOpen(true))}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-haspopup="dialog"
        aria-label={open ? "Close assistant" : "Ask SaafSaans"}
        className={`safe-bottom safe-right fixed z-40 inline-flex h-11 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-full px-3 text-sm font-medium shadow-float transition duration-300 hover:brightness-110 active:scale-[0.97] sm:px-5 ${overFooter ? "bg-white text-forest" : "bg-accent text-accent-ink"} ${open ? "max-sm:hidden" : ""}`}
      >
        {open ? (
          <X className="size-5" weight="bold" aria-hidden="true" />
        ) : (
          <ChatCircleText className="size-5" weight="fill" aria-hidden="true" />
        )}
        <span className="hidden sm:inline">{open ? "Close" : "Ask SaafSaans"}</span>
      </button>
    </>
  );
}
