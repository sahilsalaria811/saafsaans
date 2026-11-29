"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { EASE } from "./ui";

/** Fades content up once as it enters the viewport. Reduced motion shows it in place. */
export function Reveal({
  children,
  delay = 0,
  className,
  as = "div",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  as?: "div" | "li";
}) {
  const reduce = useReducedMotion();
  const Tag = as === "li" ? motion.li : motion.div;
  return (
    <Tag
      className={className}
      initial={reduce ? false : { opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.6, delay, ease: EASE }}
    >
      {children}
    </Tag>
  );
}

/** A numbered step of the page: eyebrow, title with one accent word, a short lede, then the tool itself. */
export function Section({
  id,
  step,
  label,
  title,
  accent,
  lede,
  aside,
  bare = false,
  children,
}: {
  id: string;
  step: string;
  label: string;
  title: string;
  accent: string;
  lede: string;
  aside?: ReactNode;
  /** Render the children directly instead of inside a card. */
  bare?: boolean;
  children: ReactNode;
}) {
  const titleId = `${id}-title`;
  return (
    <section id={id} aria-labelledby={titleId} className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
      <Reveal className="mb-8 flex flex-col gap-6 sm:mb-10 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <p className="eyebrow flex items-center gap-3 text-accent">
            <span className="tabular">{step}</span>
            <span className="h-px w-8 bg-current opacity-50" aria-hidden="true" />
            {label}
          </p>
          <h2 id={titleId} className="mt-4 text-4xl font-semibold leading-[1.05] tracking-[-0.035em] text-balance sm:text-5xl">
            {title} <span className="accent-word">{accent}</span>
          </h2>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-muted sm:text-lg">{lede}</p>
        </div>
        {aside && <div className="shrink-0">{aside}</div>}
      </Reveal>
      <Reveal delay={0.08}>
        {bare ? children : <div className="rounded-card border border-line bg-surface p-5 shadow-card sm:p-8">{children}</div>}
      </Reveal>
    </section>
  );
}
