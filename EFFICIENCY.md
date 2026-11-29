# Efficiency

What a visit costs the visitor, the server and the model, and how each cost is kept down. All figures were measured on the production build (`npm run build && npm start`).

## Measured

| Measure                                                           | Result                                                  |
| ----------------------------------------------------------------- | ------------------------------------------------------- |
| Lighthouse Performance (mobile, simulated slow 4G, 4x slower CPU) | **90**                                                  |
| First Contentful Paint / Largest Contentful Paint                 | 1.1 s / 3.0 s                                           |
| Total Blocking Time / Cumulative Layout Shift                     | 210 ms / 0.057                                          |
| HTML of the page, compressed                                      | 16 KB                                                   |
| JavaScript loaded by the page, compressed                         | 295 KB in 8 files (React, the animation library, icons) |
| Hero photograph sent to a phone                                   | about 73 KB WebP at 640 px, from a 2400 px source       |

The largest paint is the headline. It is visible in the server HTML and only slides in, so it never waits for JavaScript. Its fonts are preloaded with `display: optional`, so a slow connection keeps the size-matched fallback rather than repainting the headline late. Moving the fade off the headline took Lighthouse Performance from 76 to 90.

## Request path

1. **The page is static.** `/` is prerendered at build time and served from the CDN. Only the five API routes run on demand.
2. **One request for the air.** `/api/air` returns the current reading, the 24-hour forecast, the cleanest and dirtiest windows, wind and weather in one response.
3. **Upstream calls run in parallel.** Open-Meteo air quality, Open-Meteo weather and (when a Maps key is set) the Google Air Quality API are fetched together ([lib/air.ts](lib/air.ts)).
4. **Every upstream call is bounded.** An 8-second timeout, one retry on a timeout or a 5xx, and no retry on a 4xx ([lib/upstream.ts](lib/upstream.ts)).

## Caching

| Layer         | What                                                   | For how long                                                       |
| ------------- | ------------------------------------------------------ | ------------------------------------------------------------------ |
| Server memory | Air reading per ~1 km cell, place searches, area names | 10 minutes; served stale for up to 6 hours if the provider is down |
| CDN           | `/api/air` (keyed on the query with `Netlify-Vary`)    | 5 minutes (`public, max-age=300`)                                  |
| CDN           | Place search                                           | 1 hour                                                             |
| Browser only  | Area names for device coordinates                      | 1 hour, `private`, never in a shared cache                         |
| Build assets  | Scripts, styles and fonts with content hashes          | Immutable                                                          |

## Model cost and latency

- **One call per plan and one per chat message.** No chains of calls and no agents.
- **Prompts are built for caching.** System instructions are constant (per language for chat) and sent first, followed by the conversation history. The live data travels last, in one compact JSON block. Gemini's automatic prompt caching can therefore reuse the stable prefix, and a test proves the instruction is identical across places ([lib/prompts.ts](lib/prompts.ts), [tests/assistant.test.ts](tests/assistant.test.ts)).
- **Output is bounded:**
  - plans follow a JSON schema with item limits;
  - chat replies are capped at 120 words;
  - `maxOutputTokens` is 4096 for plans and 1024 for chat.
- **Numbers come from code.** The impact of every change is computed in [lib/impact.ts](lib/impact.ts) and handed to the model, so the model explains it and spends no tokens estimating it.
- **Bounded waits.** Each model has a deadline (`MODEL_TIMEOUT_MS`, at least 10 s), and an overloaded model fails over to the next. The rule-based plan answers if all of them fail.

## In the browser

- **Images.** Photographs are WebP sources served by Next.js as AVIF or WebP at the size each screen needs, with blur placeholders. Only the hero loads eagerly.
- **The airflow animation:**
  - runs on a canvas outside React, so it never triggers a re-render;
  - caps its particle count (170 on phones, 520 on desktop);
  - pauses when the tab is hidden or the hero is off-screen;
  - draws one still frame under reduced motion.
- **Animation cost.** Animations use transform and opacity only, and charts are sized with a `ResizeObserver` to draw at 1:1.
- **No layout shift on load.** Skeletons keep their final size while data loads.

## Known limits

- JavaScript is the largest cost: 295 KB compressed, mostly React and the animation library. Splitting the plan wizard and side panel into lazily loaded chunks is the next step.
- Server caches live in memory per instance, so each serverless instance warms its own cache.
