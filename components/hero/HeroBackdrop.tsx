"use client";

import { motion, useReducedMotion, type MotionValue } from "motion/react";
import Image from "next/image";
import type { CSSProperties } from "react";
import type { Wind } from "@/lib/air";
import heroPhoto from "@/public/images/hero-city-green.webp";
import { EASE } from "../ui";
import { WindField } from "../WindField";

/** Airflow over the photograph is drawn in white so it reads as moving air. */
const AIR: [number, number, number] = [255, 255, 255];

/**
 * The photograph behind the hero. Its haze thickens with the AQI band (`level`, 0 to 5, or null while loading),
 * and white airflow lines move with the real wind on top. Purely decorative.
 */
export function HeroBackdrop({ level, wind, photoY }: { level: number | null; wind: Wind | null; photoY: MotionValue<string> }) {
  const reduce = useReducedMotion();
  return (
    <div className="absolute inset-0 -z-10" aria-hidden="true">
      <motion.div className="absolute inset-x-0 -top-[4%] h-[110%]" style={{ y: photoY }}>
        <Image
          src={heroPhoto}
          alt=""
          fill
          loading="eager"
          fetchPriority="high"
          placeholder="blur"
          sizes="100vw"
          className="hero-photo -scale-x-100 object-cover object-[50%_60%]"
          style={{ "--level": level ?? 0 } as CSSProperties}
        />
      </motion.div>
      <motion.div
        className="hero-haze absolute inset-0"
        style={{ "--haze": level === null ? "transparent" : `var(--aqi-${level})` } as CSSProperties}
        initial={{ opacity: 0 }}
        animate={{ opacity: level === null ? 0 : 0.04 + level * 0.07 }}
        transition={{ duration: reduce ? 0 : 1.6, ease: EASE }}
      />
      <div className="hero-scrim absolute inset-0" />
      <div className="absolute inset-0 opacity-80 dark:opacity-40">
        <WindField level={level ?? 1} speedKmh={wind?.speedKmh ?? null} directionDeg={wind?.directionDeg ?? null} color={AIR} />
      </div>
    </div>
  );
}
