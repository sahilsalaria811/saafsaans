/** Site-wide identity and SEO copy, shared by metadata, the manifest, the sitemap and structured data. */
export const SITE = {
  name: "SaafSaans",
  url: (process.env.SITE_URL || "http://localhost:3000").replace(/\/+$/, ""),
  title: "SaafSaans: Live AQI and a Cleaner-Air Day Plan for Your Family",
  description:
    "Check live AQI for your area on India's NAQI scale, find the cleanest hours to step out, and get a Gemini-written day plan that cuts your family's smog exposure.",
  short: "Know your air. Breathe easier.",
  tagline: "Breathe better. Live healthier.",
} as const;

/** Questions people ask before trusting an air quality tool. Rendered on the page and as FAQPage structured data. */
export const FAQ: { q: string; a: string }[] = [
  {
    q: "Where does the air quality data come from?",
    a: "Current readings come from the Google Air Quality API when it is configured, and from Open-Meteo's CAMS model otherwise. The 24-hour forecast, wind and weather come from Open-Meteo. Readings refresh every ten minutes.",
  },
  {
    q: "How is the AQI calculated?",
    a: "SaafSaans converts each pollutant's concentration into a sub-index using India's National Air Quality Index (NAQI) breakpoints. The worst sub-index becomes the AQI. Because it uses current concentrations rather than a 24-hour average, treat it as indicative.",
  },
  {
    q: "How is my day plan written?",
    a: "Gemini receives today's readings, the cleanest and dirtiest hours, your household details and impact numbers calculated in code. It explains those numbers rather than inventing them. If the model is unavailable, a rules engine writes the same kind of plan.",
  },
  {
    q: "What happens to my household details and location?",
    a: "They are saved only in your browser. They are sent to the server to fetch your air and write your plan, and are not stored there. Pledges are counted anonymously per city.",
  },
  {
    q: "Which languages are supported?",
    a: "Plans and answers are available in English, Hindi, Bengali, Marathi, Tamil, Telugu and Punjabi.",
  },
  {
    q: "Is this medical advice?",
    a: "No. SaafSaans is guidance to help you plan around polluted air. If you or someone at home has trouble breathing or chest pain, seek medical help. In an emergency call 112.",
  },
];

/** In-page sections, in order. Used by the header, the footer and the sitemap. */
export const NAV = [
  { id: "air", label: "Air now" },
  { id: "forecast", label: "Forecast" },
  { id: "plan", label: "My plan" },
  { id: "impact", label: "Impact" },
  { id: "faq", label: "FAQ" },
] as const;
