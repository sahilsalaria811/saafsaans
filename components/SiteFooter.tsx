import { ArrowRight, ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { NAV, SITE } from "@/lib/site";
import { LogoMark } from "./Logo";

const SOURCES = [
  { label: "Google Air Quality API", href: "https://developers.google.com/maps/documentation/air-quality" },
  { label: "Open-Meteo (CAMS)", href: "https://open-meteo.com/en/docs/air-quality-api" },
  { label: "India NAQI, CPCB", href: "https://cpcb.nic.in/National-Air-Quality-Index/" },
  { label: "Photography, Unsplash", href: "https://unsplash.com" },
];

const link = "inline-flex min-h-9 items-center gap-1 text-white/75 transition-colors duration-200 hover:text-white";

/** Deep green footer: one last call to act, then navigation, sources and the health note. */
export function SiteFooter() {
  return (
    <footer id="site-footer" className="bg-gradient-to-br from-forest via-[#07463a] to-accent text-white">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col gap-6 border-b border-white/15 py-12 md:flex-row md:items-center md:justify-between">
          <p className="max-w-xl text-3xl font-semibold leading-tight tracking-[-0.03em] sm:text-4xl">
            Check the air before you <span className="accent-word text-mint">step out.</span>
          </p>
          <a
            href="#air"
            className="inline-flex min-h-12 shrink-0 items-center gap-2 self-start rounded-full bg-white px-6 font-semibold text-forest transition duration-200 hover:bg-mint md:self-auto"
          >
            Check my air
            <ArrowRight className="size-4" weight="bold" aria-hidden="true" />
          </a>
        </div>

        <div className="grid gap-10 py-12 md:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))]">
          <div className="max-w-xs">
            <p className="inline-flex items-center gap-2.5 text-lg font-semibold tracking-tight">
              <LogoMark tone="light" />
              SaafSaans
            </p>
            <p className="accent-word mt-3 text-2xl leading-tight text-mint">{SITE.tagline}</p>
            <p className="mt-3 text-sm leading-relaxed text-white/75">
              Live air quality, a day plan for your family and the direct impact of every choice, for Indian cities in smog season.
            </p>
          </div>

          <nav aria-label="Footer">
            <h2 className="eyebrow text-mint">Explore</h2>
            <ul className="mt-4 grid gap-1 text-sm">
              {NAV.map((item) => (
                <li key={item.id}>
                  <a href={`#${item.id}`} className={link}>
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <h2 className="eyebrow text-mint">Data and credits</h2>
            <ul className="mt-4 grid gap-1 text-sm">
              {SOURCES.map((s) => (
                <li key={s.href}>
                  <a href={s.href} target="_blank" rel="noopener noreferrer" className={link}>
                    {s.label}
                    <ArrowUpRight className="size-3.5" aria-hidden="true" />
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="eyebrow text-mint">Health</h2>
            <p className="mt-4 text-sm leading-relaxed text-white/75">Guidance only, not medical advice.</p>
            <p className="mt-2 text-sm leading-relaxed text-white/75">
              In an emergency call{" "}
              <a href="tel:112" className="font-semibold text-white underline-offset-4 hover:underline">
                112
              </a>
              .
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2 border-t border-white/15 py-6 pb-24 text-xs text-white/65 md:flex-row md:justify-between md:pb-6 md:pr-56">
          <p>© {new Date().getFullYear()} SaafSaans. Built with Gemini on Google Cloud.</p>
          <p>AQI on the India NAQI scale. Estimates are indicative.</p>
        </div>
      </div>
    </footer>
  );
}
