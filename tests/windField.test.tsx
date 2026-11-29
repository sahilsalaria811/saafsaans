// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { blowingTowards } from "@/components/compass/windModel";
import { targetFor } from "@/components/WindField";

const WHITE: [number, number, number] = [255, 255, 255];

describe("airflow over the photo", () => {
  it("moves the same way the compass arrow points, for every wind direction", () => {
    for (const from of [0, 45, 90, 135, 180, 225, 270, 315]) {
      const flow = targetFor({ level: 2, speedKmh: 10, directionDeg: from, color: WHITE });
      // The compass needle is rotated clockwise from "up" by the bearing the wind blows towards.
      const needle = (blowingTowards(from) * Math.PI) / 180;
      expect(flow.dirX).toBeCloseTo(Math.sin(needle), 6);
      expect(flow.dirY).toBeCloseTo(-Math.cos(needle), 6);
    }
  });

  it("drifts gently from the north-west when the live wind is unknown", () => {
    const flow = targetFor({ level: 1, speedKmh: null, directionDeg: null, color: WHITE });
    // A north-westerly blows towards the south-east: right and down on screen.
    expect(flow.dirX).toBeGreaterThan(0);
    expect(flow.dirY).toBeGreaterThan(0);
  });

  it("thickens and slows as the air gets worse, and speeds up with the wind within limits", () => {
    const clean = targetFor({ level: 0, speedKmh: 10, directionDeg: 0, color: WHITE });
    const severe = targetFor({ level: 5, speedKmh: 10, directionDeg: 0, color: WHITE });
    expect(severe.density).toBeGreaterThan(clean.density);
    expect(severe.speed).toBeLessThan(clean.speed);
    expect(targetFor({ level: 0, speedKmh: 200, directionDeg: 0, color: WHITE }).speed).toBe(4.2);
    expect(targetFor({ level: 0, speedKmh: 0, directionDeg: 0, color: WHITE }).speed).toBe(1.3);
  });

  it("keeps the lines nearly straight over the photo so the heading reads clearly, and clamps the band", () => {
    expect(targetFor({ level: 2, speedKmh: 5, directionDeg: 90, color: WHITE }).curl).toBeLessThan(0.1);
    expect(targetFor({ level: 9, speedKmh: 5, directionDeg: 90, color: WHITE })).toEqual(
      targetFor({ level: 5, speedKmh: 5, directionDeg: 90, color: WHITE }),
    );
    const themed = targetFor({ level: 3, speedKmh: 5, directionDeg: 90 });
    expect([themed.r, themed.g, themed.b].every(Number.isFinite)).toBe(true);
  });
});

describe("airflow engine", () => {
  type Ctx = Record<string, ReturnType<typeof vi.fn> | string | number>;
  let ctx: Ctx;
  let frames: FrameRequestCallback[];
  let onScreen: IntersectionObserverCallback | null;
  let disconnects: number;
  const restore: (() => void)[] = [];

  beforeEach(() => {
    ctx = {};
    for (const m of ["clearRect", "fillRect", "beginPath", "moveTo", "lineTo", "stroke", "setTransform"]) ctx[m] = vi.fn();
    frames = [];
    onScreen = null;
    disconnects = 0;
    const proto = HTMLCanvasElement.prototype;
    const getContext = proto.getContext;
    proto.getContext = (() => ctx) as unknown as typeof proto.getContext;
    Object.defineProperty(proto, "clientWidth", { configurable: true, get: () => 900 });
    Object.defineProperty(proto, "clientHeight", { configurable: true, get: () => 600 });
    restore.push(() => {
      proto.getContext = getContext;
      delete (proto as unknown as Record<string, unknown>).clientWidth;
      delete (proto as unknown as Record<string, unknown>).clientHeight;
    });
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => frames.push(cb));
    vi.stubGlobal("cancelAnimationFrame", vi.fn());
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(private readonly cb: ResizeObserverCallback) {}
        observe() {
          this.cb([], this as unknown as ResizeObserver);
        }
        disconnect() {
          disconnects += 1;
        }
      },
    );
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(cb: IntersectionObserverCallback) {
          onScreen = cb;
        }
        observe() {}
        disconnect() {
          disconnects += 1;
        }
      },
    );
  });

  afterEach(() => {
    restore.splice(0).forEach((fn) => fn());
    vi.unstubAllGlobals();
  });

  const matchMediaFor = (reduce: boolean) =>
    ((query: string) => ({
      matches: reduce && query.includes("reduce"),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })) as unknown as typeof matchMedia;

  const runFrames = (n: number) => {
    for (let i = 1; i <= n; i++) frames.splice(0).forEach((cb) => cb(i * 16));
  };

  it("draws moving streaks that fade, then stops and cleans up on unmount", async () => {
    vi.stubGlobal("matchMedia", matchMediaFor(false));
    const { WindField } = await import("@/components/WindField");
    const { render } = await import("@testing-library/react");
    const { unmount } = render(<WindField level={4} speedKmh={12} directionDeg={315} color={WHITE} />);
    expect(frames.length).toBeGreaterThan(0);
    runFrames(3);
    expect((ctx.stroke as ReturnType<typeof vi.fn>).mock.calls.length).toBeGreaterThan(0);
    expect((ctx.fillRect as ReturnType<typeof vi.fn>).mock.calls.length).toBeGreaterThan(0);
    expect(ctx.lineWidth).toBe(1.4);

    // Scrolled out of view: the loop stops.
    onScreen?.([{ isIntersecting: false } as IntersectionObserverEntry], {} as IntersectionObserver);
    expect(cancelAnimationFrame).toHaveBeenCalled();

    unmount();
    expect(disconnects).toBe(2);
  });

  it("draws one still frame and no loop under reduced motion", async () => {
    vi.stubGlobal("matchMedia", matchMediaFor(true));
    const { WindField } = await import("@/components/WindField");
    const { render } = await import("@testing-library/react");
    render(<WindField level={2} speedKmh={8} directionDeg={90} />);
    expect(frames).toHaveLength(0);
    expect((ctx.clearRect as ReturnType<typeof vi.fn>).mock.calls.length).toBeGreaterThan(0);
    expect((ctx.stroke as ReturnType<typeof vi.fn>).mock.calls.length).toBeGreaterThan(0);
  });
});
