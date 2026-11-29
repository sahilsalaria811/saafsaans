# Testing

## Result

`npm run coverage` runs **221 tests in 21 files**, all passing, with these coverage results:

| Metric     | Coverage | CI floor |
| ---------- | -------- | -------- |
| Lines      | 97.1%    | 95%      |
| Statements | 95.2%    | 93%      |
| Functions  | 94.2%    | 92%      |
| Branches   | 85.5%    | 83%      |

`lib/` (all business logic) is at 99% of lines. The floors live in [vitest.config.mts](vitest.config.mts), so CI fails if coverage drops. The only excluded file is `app/layout.tsx`: it loads fonts through `next/font`, which runs only inside the Next.js compiler, and `npm run build` exercises it instead.

## How the suite is built

- **Vitest** for everything. Logic and route tests run in Node. Interface tests opt into **jsdom** with a `@vitest-environment jsdom` comment and use **React Testing Library**.
- **Tests use the interface the way people do.** Elements are found by role and accessible name (`getByRole("button", { name: "Near me: use my current location" })`), never by class or test id. A broken label therefore fails a test.
- **The network is mocked at the boundary** (`fetch`). Upstream services, Gemini and the browser APIs jsdom lacks (dialog, canvas, observers, geolocation) are faked in [tests/setup.ts](tests/setup.ts) or in the test itself. No test needs a key or the internet.

## Layers

| Layer                    | Files                                                                                                                                                                                                                                                                        | Tests |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| Domain logic             | [aqi](tests/aqi.test.ts), [impact](tests/impact.test.ts), [validate](tests/validate.test.ts), [forecastGeometry](tests/forecastGeometry.test.ts), [gaugeGeometry](tests/gaugeGeometry.test.ts), [planText](tests/planText.test.ts), [windCompass](tests/windCompass.test.ts) | 84    |
| AI and upstream modules  | [assistant](tests/assistant.test.ts), [modules](tests/modules.test.ts)                                                                                                                                                                                                       | 25    |
| API routes               | [server](tests/server.test.ts)                                                                                                                                                                                                                                               | 28    |
| Pure interface helpers   | [helpers](tests/helpers.test.ts)                                                                                                                                                                                                                                             | 18    |
| Components               | [components](tests/components.test.tsx), [sections](tests/sections.test.tsx), [forms](tests/forms.test.tsx), [plan-ui](tests/plan-ui.test.tsx), [windField](tests/windField.test.tsx)                                                                                        | 36    |
| User journeys            | [journeys](tests/journeys.test.tsx), [page](tests/page.test.tsx)                                                                                                                                                                                                             | 9     |
| Accessibility (axe-core) | [a11y](tests/a11y.test.tsx)                                                                                                                                                                                                                                                  | 9     |
| SEO files                | [seo](tests/seo.test.ts)                                                                                                                                                                                                                                                     | 4     |
| Architecture conventions | [conventions](tests/conventions.test.ts)                                                                                                                                                                                                                                     | 8     |

[tests/page.test.tsx](tests/page.test.tsx) renders the whole page, end to end:

- the live reading loads and the chart draws;
- a household builds a plan through all four wizard steps, and it opens in the side panel;
- the assistant answers;
- picking a city fetches a new reading and saves it on the device;
- a failed reading shows an error and recovers on retry.

## Failure paths that are tested

- **Upstream:** timeouts and 5xx are retried once, 4xx is not, and a stale reading is served for up to 6 hours when a provider is down ([modules](tests/modules.test.ts), [server](tests/server.test.ts)).
- **Gemini:** no key, model errors, empty and malformed output, and failover across the model chain. The rule set always answers ([assistant](tests/assistant.test.ts)).
- **Bad input:** invalid JSON, oversized bodies, out-of-range coordinates, unknown enums and empty questions ([server](tests/server.test.ts), [validate](tests/validate.test.ts)).
- **Abuse:**
  - Per-client rate limits.
  - A forged `X-Forwarded-For` prefix that tries to dodge them.
  - Cross-site writes: a foreign `Origin`, `Sec-Fetch-Site: cross-site`, and HTML-form bodies ([server](tests/server.test.ts)).
- **Interface states:**
  - Loading, error and retry on the AQI card.
  - The chat's rate-limit alert and the wizard's error.
  - Search with no matching places.
  - Location refused, unsupported, or lacking an area name.
  - A plan arriving after every step of the day has passed (labelled "Tomorrow").

## Proving properties, not just paths

- The airflow over the photo moves in the same direction as the compass arrow for all eight wind directions ([windField](tests/windField.test.tsx)).
- The chat's system instruction is identical across places, so it is a stable prefix for Gemini's prompt caching ([assistant](tests/assistant.test.ts)).
- The axe scan has a control test with deliberately broken markup, which proves it catches real violations ([a11y](tests/a11y.test.tsx)).

## Measured outside the suite

- **Real-browser accessibility:** axe-core (WCAG 2.2 AA plus best practice, colour contrast included) in Chromium found **0 violations across 22 scans**:
  - light and dark themes, at 1440 px and 390 px;
  - the page, the forecast table, the compass card, the plan wizard, the chat and the mobile menu.

  See [ACCESSIBILITY.md](ACCESSIBILITY.md).

- **Lighthouse** (mobile emulation with simulated slow 4G and a 4x slower CPU, on the production build):
  - **Performance 90, Accessibility 100, Best Practices 100, SEO 100.**
  - First Contentful Paint 1.1 s, Largest Contentful Paint 3.0 s, Total Blocking Time 210 ms, Cumulative Layout Shift 0.057.
- **CI:** [.github/workflows/ci.yml](.github/workflows/ci.yml) runs these steps on every push and pull request:
  1. `npm audit`
  2. typecheck
  3. lint (zero warnings)
  4. format check
  5. tests with coverage floors
  6. a production build

## Commands

```bash
npm test               # all tests
npm run coverage       # tests with the coverage report and floors
npm run check          # typecheck, lint, format check and tests, as CI does
```
