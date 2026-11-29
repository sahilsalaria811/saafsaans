# SaafSaans: Urban Air Quality Assistant

[![CI](https://github.com/sahilsalaria811/saafsaans/actions/workflows/ci.yml/badge.svg)](https://github.com/sahilsalaria811/saafsaans/actions/workflows/ci.yml) · Live: https://saaf-saans.netlify.app

**PromptWars Virtual, Challenge 6.** A GenAI assistant that helps families and communities get through severe winter smog. It reads the live air for your street, builds a low-emission day plan around it with Gemini, and shows the direct impact of every choice in numbers.

"Saaf saans" means "clean breath" in Hindi.

## Chosen vertical

Urban air quality and public health for Indian cities during smog season. The persona is a household decision-maker (parent, carer, working commuter) who needs to know three things each morning: how bad is it, what should we do differently today, and does it actually make a difference.

## How the solution works

One page that reads top to bottom, with a menu that jumps to each part and an assistant that is always one tap away:

- **Air now.** A full-bleed photograph of a green city whose haze follows the live AQI band, with white airflow lines that move with the real wind. On it sit a speedometer-style AQI gauge, the six pollutants, temperature, humidity and a 24-hour AQI line coloured by band, with the cleanest window shaded and an hour readout on hover. A floating wind compass stays in the corner as you scroll: it points the way the wind blows, sways with its strength and, when tapped, says what the wind means for smog. Search with suggestions as you type, or tap **Near me** to read the air for your exact area (the field fills in with your neighbourhood's name).
- **Three actions.** Cards that jump to the forecast, open the plan builder or go to the impact lab.

1. **Forecast.** A 24-hour chart with the cleanest and most polluted two-hour windows marked.
2. **My plan.** The section shows what today costs your household as things stand (in cigarettes, PM2.5 and CO₂). **Build my plan** opens four short steps in a dialog. Gemini then writes today's routine, indoor fixes, cleaner swaps and neighbour actions, each with its impact. The plan opens in a side panel: a timeline coloured by the forecast for each hour, with the cleanest window highlighted, and one tap to share it on WhatsApp or copy it. The page keeps a short card with the next steps, so it never grows long.
3. **Impact.** Tick the changes you could make and watch your inhaled PM2.5, cigarette-equivalent and commute CO₂ change. Pledge them with your city.

- **Clear sky.** The "after" picture, with the calls to act and plain answers on data sources, the AQI maths, how the plan is written and privacy.

**Ask SaafSaans** (in the menu and as a floating button) opens a chat grounded in the same live readings.

## What it does

| Challenge requirement              | How SaafSaans meets it                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tailored to location               | Search any city with as-you-type suggestions (Indian places first), or use device location, which is named down to the neighbourhood. If location access was already granted, the page reads your area on arrival without a prompt. Live AQI on the India NAQI scale, six pollutants, live wind and weather, a 24-hour forecast chart, and the cleanest and dirtiest two-hour windows. The hero photograph's haze thickens with the AQI band and its airflow follows the real wind. |
| Tailored to lifestyle              | A short household form: who is at home (children, elders, asthma, heart, pregnancy), commute mode and distance, cooking fuel, exercise, purifier, mask.                                                                                                                                                                                                                                                                                                                             |
| Low-emission daily routines        | Gemini writes an hour-by-hour routine anchored to the day's real clean and dirty windows.                                                                                                                                                                                                                                                                                                                                                                                           |
| Indoor air quality hacks           | Low-cost fixes that work in Indian homes: fan-filter, sealing gaps, wet mopping, cooking exhaust.                                                                                                                                                                                                                                                                                                                                                                                   |
| Sustainable alternatives           | "Swap this for that" suggestions for commute, cooking, heating and waste.                                                                                                                                                                                                                                                                                                                                                                                                           |
| Clearly explains the direct impact | Every recommendation carries an **Impact** line. The Impact Lab lets you tick changes and watch inhaled PM2.5, cigarette-equivalent and commute CO₂ update live.                                                                                                                                                                                                                                                                                                                    |
| Families and communities           | Sensitive-member aware advice, neighbour actions, and an anonymous city pledge counter.                                                                                                                                                                                                                                                                                                                                                                                             |
| Language access                    | Plans and chat answers in English, Hindi, Bengali, Marathi, Tamil, Telugu or Punjabi.                                                                                                                                                                                                                                                                                                                                                                                               |

## Approach and logic

```
Browser (Next.js, React 19)
   |  /api/air      -> lib/air.ts        Google Air Quality API (current) + Open-Meteo CAMS (forecast, wind, weather)
   |  /api/geocode  -> lib/air.ts        place search (Open-Meteo) and area names for coordinates (Google Geocoding, then OpenStreetMap)
   |                   lib/aqi.ts        India NAQI sub-indices, category, clean/dirty windows
   |  /api/plan     -> lib/assistant.ts  Gemini with a JSON schema, grounded in a DATA block
   |  /api/chat     -> lib/assistant.ts  Gemini follow-ups with the same grounding
   |  /api/pledges  -> lib/pledges.ts    anonymous per-city counters
   |
   +- lib/impact.ts  one deterministic exposure model shared by server and browser
```

Built with Next.js 16 (App Router), React 19, TypeScript in strict mode, Tailwind CSS 4 and Motion. All model and upstream calls run on the server.

1. **Measure.** The server fetches pollutant concentrations and converts them to India's NAQI (the worst pollutant sub-index wins). It scans the forecast for the cleanest and dirtiest two-hour windows in waking hours.
2. **Quantify.** `lib/impact.ts` estimates the household's inhaled PM2.5 dose and commute CO₂, then computes the effect of each relevant change (metro instead of scooter, N95, purifier, sealed windows, indoor exercise, cleaner cooking fuel).
3. **Generate.** Gemini receives the readings (including whether the air is still and trapping smog), the household profile and those _pre-computed_ impact numbers, and returns a plan that conforms to a JSON schema. Because the numbers come from code, the model explains them instead of inventing them.
4. **Verify and degrade gracefully.** Model output is parsed, bounded and sanitised. Requests fail over across a chain of Gemini models with a per-model timeout when one is overloaded. If every model is unavailable or returns something malformed, a deterministic rules engine produces the same plan shape, so the app always answers.
5. **Act together.** Households can pledge their chosen changes. Only anonymous per-city counters are stored.

### Impact model

A simple, transparent exposure model, stated in the UI as an estimate:

`dose = Σ (PM2.5 concentration where you are × breathing rate × hours)` across commute, exercise, cooking and time indoors.

- Indoor PM2.5 is 70% of outdoor with windows open, 50% when shut and sealed, and 40% of that with a HEPA purifier or fan-filter.
- In-transit exposure and CO₂ per passenger-km vary by mode (for example scooter 1.3× ambient and 45 g/km, metro 0.5× and 20 g/km, solo car 170 g/km).
- A fitted N95 passes about 30% of particles in real-world use.
- 22 µg/m³ of PM2.5 over 24 hours is roughly one cigarette (Berkeley Earth).

All factors live in one file (`lib/impact.ts`) with unit tests.

## Google services

| Service                                    | Use                                                                                                                                          |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| **Gemini API** (`@google/genai`)           | Structured plan generation with `responseJsonSchema`, multilingual output, grounded follow-up chat.                                          |
| **Google Air Quality API** (Maps Platform) | Current pollutant concentrations when `GOOGLE_MAPS_API_KEY` is set.                                                                          |
| **Google Geocoding API** (Maps Platform)   | Names the neighbourhood for **Near me** when the same key is set. OpenStreetMap Nominatim is the fallback.                                   |
| **Netlify**                                | Hosting: the page is prerendered and served from the CDN; API routes run as serverless functions with the key kept in environment variables. |

Open-Meteo (CAMS) provides the hourly forecast and is the automatic fallback for current readings.

## Run it

```bash
npm install
cp .env.example .env.local   # add GEMINI_API_KEY
npm run dev
```

Open http://localhost:3000. Without a Gemini key the app still works using the rules engine.

```bash
npm run check     # typecheck, lint and all 145 tests (Vitest)
npm run coverage  # the same tests with a coverage report
npm run build
```

Every push and pull request to `main` runs the same checks plus a production build in GitHub Actions (`.github/workflows/ci.yml`), with a read-only token and no secrets.

### Deploy to Netlify

`netlify.toml` is included and the Next.js runtime is detected automatically.

```bash
npx netlify-cli login
npx netlify-cli deploy --prod
```

Set `GEMINI_API_KEY` (scope: Functions), `SITE_URL` and `MODEL_TIMEOUT_MS=10000` in the site's environment variables. Gemini needs a deadline of at least 10 seconds; if it is slower, the rule-based answer is used instead. `GET /api/health` reports whether the AI model is configured.

## Quality notes

- **Security.** API keys stay on the server and are read from environment variables at runtime, never bundled. A Content Security Policy limits scripts, styles, images, fonts and connections to this origin (inline scripts are allowed because Next.js needs them for hydration; no third-party script runs), plus `nosniff`, frame denial, HSTS, `Referrer-Policy`, `Permissions-Policy` and `Cross-Origin-Opener-Policy` headers. Images are served only from local files. Device coordinates are rounded, rate limited more tightly and returned with a `private` cache header so no shared cache keeps them. Every input is validated and bounded on the server (enums, numeric ranges, text length, body size). Per-client rate limits on every route. User notes are passed to the model as data with an explicit instruction not to follow them. Model output is rendered as text only and normalised to the house style (no em or en dashes). Errors never leak internals; when Gemini fails, only its error message is logged on the server, never request data or keys. `npm audit` reports no known vulnerabilities in production dependencies.
- **Efficiency.** Statically prerendered page with client islands. Air data is cached on the server for ten minutes per rounded location and at the CDN for five minutes, keyed on the query so each place gets its own reading; place search is cached for an hour. Responses are compressed (Brotli or gzip). Photographs are served as AVIF or WebP at the right size with blur placeholders, and only the hero loads eagerly. The airflow canvas caps its particle count, runs outside React, pauses when the tab is hidden or the hero is off-screen, and draws one still frame under reduced motion. Upstream calls time out, retry once, and fall back to the last good reading for up to six hours if a provider is down. Gemini calls stay small: the fixed system prompt is sent first so Gemini's automatic prompt caching can reuse it, live data follows as one compact block, and chat answers are capped at 120 words.
- **Testing.** 145 Vitest tests in 14 files, about 99% line coverage of `lib/` (all business logic). Unit and route tests cover NAQI maths, gauge and chart geometry, the impact model, validation, Gemini prompt grounding, model failover and fallbacks, upstream failures, caching headers, rate limiting, every API route and the SEO files, with all network calls mocked. Component and journey tests (React Testing Library in jsdom) drive the real UI by role and accessible name: the AQI card's loading, error and retry states, the wind compass, the forecast table, the chat and its error alert, all four steps of the plan wizard, the location search's suggestions, keyboard choice and empty results, and the plan side panel's WhatsApp share and copy. GitHub Actions runs typecheck, lint, tests and a production build on every push.
- **Accessibility.** Semantic landmarks, skip link, labelled controls, visible focus, 44 px targets, live regions for results, an ARIA combobox for place search, native modal dialogs for the plan builder (with a labelled step indicator) and the plan panel, a keyboard-operable chart with a table alternative, an FAQ accordion built on buttons with `aria-expanded`, a focus-managed assistant dialog, colour never used alone, light and dark themes designed for AA contrast, and full `prefers-reduced-motion` support. Automated axe-core checks run on nine components in their key states (with a control test that proves the scan catches real violations); colour contrast is checked by hand because jsdom cannot compute it.
- **SEO and AI search.** Title, description, canonical, Open Graph and Twitter cards with a share image and alt text, `robots.txt` (crawlers and named AI answer engines may read the site, not the API), `sitemap.xml`, `llms.txt` describing the app for AI agents, a web manifest with SVG and Apple icons, `en-IN` language, and JSON-LD for the web app and the FAQ.

## Assumptions

- AQI uses current concentrations with NAQI breakpoints, so it is indicative rather than the official 24-hour average.
- The impact model uses rounded factors from published ranges. It is for comparing choices, not for medical or regulatory use.
- Pledge counts are held in memory per server instance (counts only, no personal data). `lib/pledges.ts` defines a `PledgeStore` interface so a database can be plugged in for durable counts.
- Rate limits and server caches are held in memory per server instance. That suits this scale; a shared store (for example Redis) would be needed for strict limits across many instances.
- This is guidance, not medical advice.

## Credits

Photographs from [Unsplash](https://unsplash.com) under the Unsplash License, served from `public/images`.
