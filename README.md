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
Browser (Next.js, React 19)                        every route goes through lib/http.ts (rate limit, CSRF guard, safe errors)
   |  /api/air      -> lib/air.ts         Google Air Quality API (current) + Open-Meteo CAMS (forecast, wind, weather)
   |  /api/geocode  -> lib/geocode.ts     place search (Open-Meteo) and area names (Google Geocoding, then OpenStreetMap)
   |                   lib/upstream.ts    fetch with timeout and one retry, cache with stale-if-error
   |                   lib/aqi.ts         India NAQI sub-indices, band, cleanest and dirtiest windows
   |  /api/plan     -> lib/assistant.ts   plan: Gemini with a JSON schema (lib/prompts.ts, lib/gemini.ts),
   |                                      output guards (lib/plan.ts), rule-based fallback (lib/rulesPlan.ts)
   |  /api/chat     -> lib/assistant.ts   follow-up answers with the same grounding
   |  /api/pledges  -> lib/pledges.ts     anonymous per-city counters
   |
   +- lib/impact.ts  one deterministic exposure model shared by server and browser
   +- components/    page state in hooks/, features in hero/, forecast/, plan/, impact/, compass/, wizard/, search/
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
npm run check     # typecheck, lint (zero warnings), format check and all 221 tests
npm run coverage  # the same tests with coverage (97% of lines) and CI floors
npm run build
```

GitHub Actions runs `npm audit`, the checks, coverage and a production build on every push and pull request ([ci.yml](.github/workflows/ci.yml)). CodeQL scans for security issues ([codeql.yml](.github/workflows/codeql.yml)), and dependency review guards pull requests ([dependency-review.yml](.github/workflows/dependency-review.yml)).

### Deploy to Netlify

`netlify.toml` is included and the Next.js runtime is detected automatically.

```bash
npx netlify-cli login
npx netlify-cli deploy --prod
```

Set `GEMINI_API_KEY` (scope: Functions), `SITE_URL` and `MODEL_TIMEOUT_MS=10000` in the site's environment variables. Gemini needs a deadline of at least 10 seconds; if it is slower, the rule-based answer is used instead. `GET /api/health` reports whether the AI model is configured.

## Quality

Each evaluation area has its own page with the evidence: file paths, tests and measured numbers.

| Area                                      | Summary                                                                                                                                                                                             |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Code quality](CODE_QUALITY.md)           | Single-purpose modules grouped by feature, strict TypeScript, and lint limits on complexity (12), file length (250) and parameters (4) with zero warnings. Architecture rules are enforced by tests |
| [Security](SECURITY.md)                   | Server-only key, validated and bounded input, CSRF guard on writes, spoof-resistant rate limits, CSP and six more security headers, CodeQL, `npm audit` and dependency review                       |
| [Efficiency](EFFICIENCY.md)               | Prerendered page, one request per reading, parallel upstream calls, server and CDN caching, prompts laid out for caching, WebP photos. Lighthouse Performance 90                                    |
| [Testing](TESTING.md)                     | 221 tests in 21 files: unit, route, component, full-page journey, accessibility and architecture. 97% line coverage with floors enforced in CI                                                      |
| [Accessibility](ACCESSIBILITY.md)         | WCAG 2.2 AA. 0 axe-core violations in 22 real-browser scans across themes, widths and states. Lighthouse Accessibility 100                                                                          |
| [Problem alignment](PROBLEM_ALIGNMENT.md) | Every challenge requirement mapped to the feature, the code and the tests                                                                                                                           |

Design decisions are recorded in [docs/DECISIONS.md](docs/DECISIONS.md).

**SEO and AI search.** Title, description, canonical, Open Graph and Twitter cards with a share image and alt text, `robots.txt` (crawlers and named AI answer engines may read the site, not the API), `sitemap.xml`, `llms.txt` for AI agents, a web manifest with SVG and Apple icons, `en-IN` language, and JSON-LD for the web app and the FAQ. Lighthouse SEO and Best Practices are both 100.

## Assumptions

- AQI uses current concentrations with NAQI breakpoints, so it is indicative rather than the official 24-hour average.
- The impact model uses rounded factors from published ranges. It is for comparing choices, not for medical or regulatory use.
- Pledge counts are held in memory per server instance (counts only, no personal data). `lib/pledges.ts` defines a `PledgeStore` interface so a database can be plugged in for durable counts.
- Rate limits and server caches are held in memory per server instance. That suits this scale; a shared store (for example Redis) would be needed for strict limits across many instances.
- This is guidance, not medical advice.

## Credits

Photographs from [Unsplash](https://unsplash.com) under the Unsplash License, served from `public/images`.

## Licence

[MIT](LICENSE)
