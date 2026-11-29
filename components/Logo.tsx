/**
 * Brand mark: three strokes of moving air, the middle one curling into a breath. Matches app/icon.svg.
 * `tone="light"` draws a white tile with green strokes, for dark green backgrounds such as the footer.
 */
export function LogoMark({ className = "size-8", tone = "brand" }: { className?: string; tone?: "brand" | "light" }) {
  const light = tone === "light";
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" focusable="false">
      <rect width="32" height="32" rx="7.5" className={light ? "fill-white" : "fill-accent"} />
      <g fill="none" strokeLinecap="round" strokeWidth="2.1" className={light ? "stroke-accent" : "stroke-accent-ink"}>
        <path d="M7.3 10.9H17.4C20.6 10.9 22.9 9.9 23.9 8.1" />
        <path d="M5.3 15.7H17.6C20.4 15.7 21.9 18 24.6 18A2.45 2.45 0 1 0 22.3 14.6" />
        <path d="M7.7 20.6H17.4C20.6 20.6 22.9 21.6 23.9 23.4" />
      </g>
    </svg>
  );
}

/** The brand mark with the SaafSaans wordmark. */
export function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5 text-[1.05rem] font-semibold tracking-tight">
      <LogoMark />
      SaafSaans
    </span>
  );
}
