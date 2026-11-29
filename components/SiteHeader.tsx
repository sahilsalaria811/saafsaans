"use client";

import { ChatCircleText, List, X } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useId, useState } from "react";
import { NAV } from "@/lib/site";
import { Logo } from "./Logo";
import { EASE } from "./ui";


/** Tracks which section is in the middle of the viewport, for the active nav state. */
function useActiveSection(): string {
  const [active, setActive] = useState("air");
  useEffect(() => {
    const els = NAV.map((n) => document.getElementById(n.id)).filter((el): el is HTMLElement => el !== null);
    const observer = new IntersectionObserver(
      (entries) => {
        const hit = entries.find((e) => e.isIntersecting);
        if (hit) setActive(hit.target.id);
      },
      { rootMargin: "-40% 0px -55% 0px" },
    );
    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);
  return active;
}

function useScrolled(threshold = 16): boolean {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > threshold);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [threshold]);
  return scrolled;
}

/** Floating site navigation with section links, the assistant shortcut and a compact menu on small screens. */
export function SiteHeader({ onAsk }: { onAsk: () => void }) {
  const active = useActiveSection();
  const scrolled = useScrolled();
  const [open, setOpen] = useState(false);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="fixed inset-x-0 top-0 z-40 px-3 pt-3 sm:px-5 sm:pt-4">
      <nav
        aria-label="Main"
        className={`glass mx-auto flex h-14 max-w-6xl items-center gap-2 rounded-full border pl-4 pr-2 transition-[box-shadow,border-color] duration-300 sm:pl-5 ${scrolled || open ? "border-line shadow-card" : "border-transparent"}`}
      >
        <a href="#air" className="mr-auto inline-flex min-h-11 items-center rounded-full" aria-label="SaafSaans, back to top">
          <Logo />
        </a>

        <ul className="hidden items-center gap-1 md:flex">
          {NAV.map((item) => (
            <li key={item.id}>
              <a
                href={`#${item.id}`}
                aria-current={active === item.id ? "true" : undefined}
                className="relative inline-flex min-h-10 items-center rounded-full px-3.5 text-sm font-medium text-muted transition-colors duration-200 hover:text-ink aria-[current]:text-accent"
              >
                {/* Green glass pill that glides to the section in view. */}
                {active === item.id && (
                  <motion.span
                    layoutId="nav-pill"
                    className="absolute inset-0 -z-10 rounded-full bg-gradient-to-b from-mint/45 to-accent/15 shadow-[inset_0_1px_0_rgb(255_255_255/0.75),0_1px_2px_rgb(6_58_46/0.08)] ring-1 ring-inset ring-accent/25 backdrop-blur-md"
                    transition={{ type: "spring", stiffness: 420, damping: 36 }}
                    aria-hidden="true"
                  />
                )}
                {item.label}
              </a>
            </li>
          ))}
        </ul>

        <button
          type="button"
          onClick={onAsk}
          className="hidden min-h-10 cursor-pointer items-center gap-2 rounded-full bg-accent px-4 text-sm font-medium text-accent-ink transition duration-200 hover:brightness-110 active:scale-[0.98] sm:inline-flex md:ml-2"
        >
          <ChatCircleText className="size-4.5" weight="fill" aria-hidden="true" />
          Ask SaafSaans
        </button>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls={menuId}
          aria-label={open ? "Close menu" : "Open menu"}
          className="grid size-11 cursor-pointer place-items-center rounded-full text-ink transition-colors duration-200 hover:bg-surface-2 md:hidden"
        >
          {open ? <X className="size-5" aria-hidden="true" /> : <List className="size-5" aria-hidden="true" />}
        </button>
      </nav>

      <AnimatePresence>
        {open && (
          <motion.div
            id={menuId}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.22, ease: EASE } }}
            exit={{ opacity: 0, y: -6, transition: { duration: 0.14, ease: "easeIn" } }}
            className="glass mx-auto mt-2 max-w-6xl rounded-card border border-line p-2 shadow-card md:hidden"
          >
            <ul className="grid">
              {NAV.map((item) => (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    onClick={() => setOpen(false)}
                    aria-current={active === item.id ? "true" : undefined}
                    className="flex min-h-12 items-center rounded-field px-4 text-base font-medium text-muted aria-[current]:bg-gradient-to-b aria-[current]:from-mint/45 aria-[current]:to-accent/15 aria-[current]:text-accent aria-[current]:ring-1 aria-[current]:ring-inset aria-[current]:ring-accent/25"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onAsk();
              }}
              className="mt-1 flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-field bg-accent font-medium text-accent-ink"
            >
              <ChatCircleText className="size-5" weight="fill" aria-hidden="true" />
              Ask SaafSaans
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
