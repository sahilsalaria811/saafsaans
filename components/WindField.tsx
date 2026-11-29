"use client";

import { useEffect, useRef } from "react";

/** What drives the airflow animation: the AQI band, the live wind and an optional line colour. */
export interface WindInput {
  /** AQI band 0 (Good) to 5 (Severe). */
  level: number;
  speedKmh: number | null;
  /** Meteorological bearing the wind blows from, 0 = north, 90 = east. */
  directionDeg: number | null;
  /** Fixed streak colour, for drawing over a photograph. Defaults to the theme's muted ink tinted by the AQI band. */
  color?: [number, number, number];
}

/** Parameters of the flow field for one reading. */
export interface Params {
  dirX: number;
  dirY: number;
  speed: number;
  density: number;
  fade: number;
  alpha: number;
  r: number;
  g: number;
  b: number;
  /** How far the flow bends from the wind bearing, in radians per unit of noise. */
  curl: number;
}

/** Gentle drift used when the live wind is unknown: a light north-westerly, common in north Indian winters. */
const FALLBACK = { speedKmh: 6, directionDeg: 315 };
const CAP_DESKTOP = 520;
const CAP_MOBILE = 170;
/** One particle per this many CSS px² of canvas, before the cap. */
const AREA_PER_PARTICLE = 2000;
const STATIC_STEPS = 16;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function hexToRgb(value: string): [number, number, number] | null {
  const hex = value.trim().replace("#", "");
  if (!/^[0-9a-f]{6}$/i.test(hex)) return null;
  return [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
}

/** Maps the live air to field parameters. Clean air is sparse, quick and cool; severe air is dense, slow and tinted. */
export function targetFor(input: WindInput): Params {
  const level = clamp(Math.round(input.level), 0, 5);
  const from = input.directionDeg ?? FALLBACK.directionDeg;
  const kmh = input.speedKmh ?? FALLBACK.speedKmh;
  const toward = ((from + 180) * Math.PI) / 180;
  const styles = getComputedStyle(document.documentElement);
  const cool = input.color ?? hexToRgb(styles.getPropertyValue("--muted")) ?? [74, 90, 85];
  const tint = input.color ?? hexToRgb(styles.getPropertyValue(`--aqi-${level}`)) ?? cool;
  const mix = 0.5 + level * 0.1;
  // Same frame as the floating wind compass: north is up and the flow heads the way the wind blows,
  // so the lines over the photo and the compass arrow always agree.
  return {
    dirX: Math.sin(toward),
    dirY: -Math.cos(toward),
    // Over the photo the bend stays small so the heading reads clearly; elsewhere it can swirl more.
    curl: input.color ? 0.07 : 0.45,
    speed: clamp(1.3 + kmh * 0.11, 1.3, 4.2) * (1 - level * 0.06),
    density: input.color ? 0.28 + level * 0.06 : 0.4 + level * 0.12,
    // Trail fade per frame. Kept at or above 0.04 so 8-bit alpha residue stays a faint veil, not a smear.
    fade: 0.045 - level * 0.001,
    alpha: input.color ? 0.55 : 0.85 - level * 0.02,
    r: cool[0] + (tint[0] - cool[0]) * mix,
    g: cool[1] + (tint[1] - cool[1]) * mix,
    b: cool[2] + (tint[2] - cool[2]) * mix,
  };
}

/**
 * Imperative particle engine. Lives outside React so the frame loop never triggers renders.
 * Returns a handle to retarget the field and to tear everything down.
 */
function createField(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return { setInput: () => undefined, destroy: () => undefined };

  const xs = new Float32Array(CAP_DESKTOP);
  const ys = new Float32Array(CAP_DESKTOP);
  const life = new Float32Array(CAP_DESKTOP);
  const motionQuery = matchMedia("(prefers-reduced-motion: reduce)");
  const darkQuery = matchMedia("(prefers-color-scheme: dark)");
  let width = 0;
  let height = 0;
  let maxCount = 0;
  let input: WindInput = { level: 1, speedKmh: null, directionDeg: null };
  let target: Params | null = null;
  let current: Params | null = null;
  let frame = 0;
  let last = 0;
  let pageVisible = document.visibilityState === "visible";
  let onScreen = true;

  const respawn = (i: number) => {
    xs[i] = Math.random() * width;
    ys[i] = Math.random() * height;
    life[i] = 80 + Math.random() * 160;
  };

  /** Flow direction at a point: the wind bearing bent by a cheap layered-sine curl. */
  const angleAt = (p: Params, x: number, y: number, t: number) =>
    Math.atan2(p.dirY, p.dirX) +
    p.curl * (Math.sin(x * 0.004 + t * 0.00021) + Math.cos(y * 0.005 - t * 0.00016) + Math.sin((x + y) * 0.0025));

  const stroke = (p: Params, alpha: number) => {
    ctx.strokeStyle = `rgba(${p.r | 0}, ${p.g | 0}, ${p.b | 0}, ${alpha})`;
    ctx.lineWidth = 1.4;
    ctx.lineCap = "round";
  };

  /** Reduced motion: one still frame of short streamlines, no loop. */
  const drawStatic = () => {
    if (!current) return;
    ctx.clearRect(0, 0, width, height);
    stroke(current, current.alpha * 0.8);
    ctx.beginPath();
    const n = Math.round(maxCount * current.density);
    for (let i = 0; i < n; i += 1) {
      let x = xs[i];
      let y = ys[i];
      ctx.moveTo(x, y);
      for (let s = 0; s < STATIC_STEPS; s += 1) {
        const a = angleAt(current, x, y, 0);
        x += Math.cos(a) * 3;
        y += Math.sin(a) * 3;
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
  };

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    if (!current || !target) return;
    const dt = last ? Math.min(48, now - last) : 16.7;
    last = now;
    const k = 1 - Math.pow(0.97, dt / 16.7);
    for (const key of Object.keys(target) as (keyof Params)[]) current[key] += (target[key] - current[key]) * k;

    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = `rgba(0, 0, 0, ${current.fade})`;
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = "source-over";
    stroke(current, current.alpha);
    ctx.beginPath();
    const step = current.speed * (dt / 16.7);
    const n = Math.round(maxCount * current.density);
    for (let i = 0; i < n; i += 1) {
      const a = angleAt(current, xs[i], ys[i], now);
      const nx = xs[i] + Math.cos(a) * step;
      const ny = ys[i] + Math.sin(a) * step;
      ctx.moveTo(xs[i], ys[i]);
      ctx.lineTo(nx, ny);
      life[i] -= 1;
      if (life[i] <= 0 || nx < -8 || ny < -8 || nx > width + 8 || ny > height + 8) respawn(i);
      else {
        xs[i] = nx;
        ys[i] = ny;
      }
    }
    ctx.stroke();
  };

  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
  };

  const sync = () => {
    if (motionQuery.matches) {
      stop();
      drawStatic();
    } else if (pageVisible && onScreen && width > 0) {
      if (!frame) frame = requestAnimationFrame(tick);
    } else stop();
  };

  const resize = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    maxCount = Math.min(width < 640 ? CAP_MOBILE : CAP_DESKTOP, Math.round((width * height) / AREA_PER_PARTICLE));
    for (let i = 0; i < CAP_DESKTOP; i += 1) respawn(i);
    sync();
  };

  const retarget = () => {
    target = targetFor(input);
    // First paint and reduced motion snap; otherwise the loop eases toward the new air.
    if (!current || motionQuery.matches) current = { ...target };
    sync();
  };

  const onVisibility = () => {
    pageVisible = document.visibilityState === "visible";
    sync();
  };
  const resizeObserver = new ResizeObserver(resize);
  const intersection = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    sync();
  });

  resizeObserver.observe(canvas);
  intersection.observe(canvas);
  document.addEventListener("visibilitychange", onVisibility);
  motionQuery.addEventListener("change", sync);
  darkQuery.addEventListener("change", retarget);

  return {
    setInput(next: WindInput) {
      input = next;
      retarget();
    },
    destroy() {
      stop();
      resizeObserver.disconnect();
      intersection.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      motionQuery.removeEventListener("change", sync);
      darkQuery.removeEventListener("change", retarget);
    },
  };
}

/** Full-bleed, decorative flow field of particle streaks that follows the live wind and AQI. */
export function WindField({ level, speedKmh, directionDeg, color }: WindInput) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<ReturnType<typeof createField> | null>(null);

  useEffect(() => {
    if (!canvasRef.current) return;
    const engine = createField(canvasRef.current);
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setInput({ level, speedKmh, directionDeg, color });
    // The colour is a fixed tuple per call site; compare by value so a new array literal does not retarget.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level, speedKmh, directionDeg, color?.join(",")]);

  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 size-full" />;
}
