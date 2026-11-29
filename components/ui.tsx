"use client";

import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { useEffect, type ComponentProps } from "react";

/** Shared easing curve for entrances and transitions. */
export const EASE = [0.16, 1, 0.3, 1] as const;

/** Fetch JSON from our API and surface its error message. */
export async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error || "Something went wrong. Please try again.");
  return data;
}

/** POST JSON to one of the app's own API routes and return the parsed response, or throw its error message. */
export const post = <T,>(url: string, body: unknown, signal?: AbortSignal) =>
  api<T>(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal });

/** A number that tweens to its new value, with a static copy for screen readers. */
export function Num({ value, digits = 0, className }: { value: number; digits?: number; className?: string }) {
  const reduce = useReducedMotion();
  const mv = useMotionValue(value);
  const text = useTransform(mv, (v) => v.toFixed(digits));
  useEffect(() => {
    if (reduce) {
      mv.set(value);
      return;
    }
    const controls = animate(mv, value, { duration: 0.6, ease: EASE });
    return () => controls.stop();
  }, [value, reduce, mv]);
  return (
    <span className={`tabular ${className ?? ""}`}>
      <motion.span aria-hidden="true">{text}</motion.span>
      <span className="sr-only">{value.toFixed(digits)}</span>
    </span>
  );
}

type ButtonProps = ComponentProps<"button"> & { variant?: "primary" | "ghost" | "quiet"; busy?: boolean };

const BUTTON_STYLES = {
  primary: "bg-accent text-accent-ink shadow-soft hover:brightness-110",
  ghost: "border border-line-strong bg-surface text-ink hover:bg-surface-2",
  quiet: "text-ink hover:bg-surface-2",
} as const;

/** The app's button in its three variants, with a busy state that keeps the label for screen readers. */
export function Button({ variant = "primary", busy = false, className = "", children, disabled, ...rest }: ButtonProps) {
  return (
    <button
      {...rest}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={`inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 text-[0.95rem] font-medium transition duration-200 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${BUTTON_STYLES[variant]} ${className}`}
    >
      {busy && (
        <span
          className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none"
          aria-hidden="true"
        />
      )}
      {children}
    </button>
  );
}

/** Small colour chip for an AQI band. Always paired with a text label. */
export function LevelChip({ level, className = "" }: { level: number; className?: string }) {
  return (
    <span
      className={`inline-block size-2.5 shrink-0 rounded-full ${className}`}
      style={{ background: `var(--aqi-${level})` }}
      aria-hidden="true"
    />
  );
}

/** Class names for a raised card. */
export const card = "rounded-card border border-line bg-surface shadow-card";
/** Class names for a text field. */
export const field =
  "min-h-11 w-full rounded-field border border-line-strong bg-surface px-3.5 text-base text-ink placeholder:text-muted/70 transition-colors duration-200 hover:border-muted focus-visible:border-accent";
