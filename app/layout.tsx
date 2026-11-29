import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import { SITE } from "@/lib/site";
import "./globals.css";

// The headline fonts are preloaded and "optional": on a normal connection they arrive before first paint; on a slow one
// the size-matched fallback stays for that visit instead of swapping late, which would repaint the headline (the LCP).
const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"], display: "optional" });
// The monospace face only sets small labels, so it is not preloaded and swaps in when ready.
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"], display: "swap", preload: false });
const serif = Instrument_Serif({
  variable: "--font-instrument-serif",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  display: "optional",
});

/** Title, description, canonical URL, Open Graph and Twitter cards, and robots directives for the page. */
export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: SITE.title, template: `%s | ${SITE.name}` },
  description: SITE.description,
  applicationName: SITE.name,
  keywords: [
    "AQI today",
    "air quality index India",
    "Delhi AQI",
    "smog",
    "PM2.5",
    "NAQI",
    "air pollution health advice",
    "low emission routine",
    "indoor air quality tips",
    "Gemini",
  ],
  authors: [{ name: SITE.name }],
  creator: SITE.name,
  category: "health",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: "/",
    siteName: SITE.name,
    title: SITE.title,
    description: `${SITE.tagline} ${SITE.description}`,
  },
  twitter: { card: "summary_large_image", title: SITE.title, description: `${SITE.tagline} ${SITE.description}` },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
  formatDetection: { telephone: false, address: false, email: false },
};

/** Theme colours for the browser UI in light and dark mode. */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f5f4" },
    { media: "(prefers-color-scheme: dark)", color: "#090e0d" },
  ],
};

/** Root HTML shell: language, fonts, the skip link and the page content. */
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-IN" className={`${geistSans.variable} ${geistMono.variable} ${serif.variable} antialiased`}>
      <body className="min-h-dvh">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-accent focus:px-4 focus:py-2 focus:text-accent-ink"
        >
          Skip to main content
        </a>
        {children}
      </body>
    </html>
  );
}
