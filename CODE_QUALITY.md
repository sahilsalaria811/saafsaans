# Code Quality

How the code is organised, the rules it is held to, and where each rule is enforced. Everything here is checked by `npm run check` and by CI on every push.

## Structure

One responsibility per module, named in its opening comment. Server logic lives in `lib/`, routes in `app/api/`, and the interface in `components/`, grouped by feature.

| Layer         | Folder                                                                                                                                                                   | What lives there                                                                                                                                                                                                                                                                                              |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Domain (pure) | [lib/aqi.ts](lib/aqi.ts), [lib/impact.ts](lib/impact.ts), [lib/validate.ts](lib/validate.ts)                                                                             | India NAQI maths and clean/dirty windows; the exposure and CO₂ model; validation of every request                                                                                                                                                                                                             |
| AI            | [lib/gemini.ts](lib/gemini.ts), [lib/prompts.ts](lib/prompts.ts), [lib/plan.ts](lib/plan.ts), [lib/rulesPlan.ts](lib/rulesPlan.ts), [lib/assistant.ts](lib/assistant.ts) | The model client and failover; what the model is told; the plan's shape and output guards; the offline fallback planner; plan and chat orchestration                                                                                                                                                          |
| Upstream data | [lib/upstream.ts](lib/upstream.ts), [lib/air.ts](lib/air.ts), [lib/geocode.ts](lib/geocode.ts)                                                                           | Fetch with timeout and retry, the stale-if-error cache; air and weather readings; place search and area names                                                                                                                                                                                                 |
| HTTP          | [lib/http.ts](lib/http.ts), [app/api/](app/api)                                                                                                                          | One shared handler for rate limits, the cross-site guard, bounded bodies and safe errors; thin route files                                                                                                                                                                                                    |
| Page state    | [components/hooks/](components/hooks)                                                                                                                                    | `usePreferences` (saved on this device), `useAirReport` (the live reading), `usePlan` (building a plan)                                                                                                                                                                                                       |
| Interface     | [components/](components) and its feature folders                                                                                                                        | `hero/`, `forecast/`, `plan/`, `impact/`, `compass/`, `wizard/`, `search/`. Each feature splits pure helpers (for example [impactText.ts](components/impact/impactText.ts), [schedule.ts](components/plan/schedule.ts), [windModel.ts](components/compass/windModel.ts)) from the components that render them |
| Orchestration | [components/Assistant.tsx](components/Assistant.tsx)                                                                                                                     | Composes the three hooks and the sections; owns which overlay is open                                                                                                                                                                                                                                         |

## Rules enforced by lint

[eslint.config.mjs](eslint.config.mjs) fails the build on any warning (`--max-warnings 0`), on top of the Next.js, React hooks and TypeScript recommended sets.

| Rule                                                                            | Limit                    | Why                                                                     |
| ------------------------------------------------------------------------------- | ------------------------ | ----------------------------------------------------------------------- |
| `complexity`                                                                    | 12 per function          | Every function can be read and tested in one go                         |
| `max-lines`                                                                     | 250 per file (code only) | Files stay single-purpose                                               |
| `max-params`                                                                    | 4                        | Longer signatures take an options object                                |
| `max-depth`                                                                     | 3                        | Early returns instead of nesting                                        |
| `@typescript-eslint/no-explicit-any`, `no-non-null-assertion`, `ban-ts-comment` | none allowed             | Types are narrowed, never asserted away (Google TypeScript style guide) |
| `consistent-type-imports`                                                       | always                   | Type-only imports are visible and erased                                |
| `eqeqeq`, `no-var`, `prefer-const`, `no-console` (except `error` and `warn`)    | always                   | Google TypeScript style guide                                           |

TypeScript runs in `strict` mode. Prettier ([.prettierrc.json](.prettierrc.json)) formats everything, and CI checks it (`npm run format:check`).

## Rules enforced by tests

[tests/conventions.test.ts](tests/conventions.test.ts) reads the source and fails with the offending paths if:

- `lib/` imports anything from `components/` or `app/`;
- interface code imports a server-only module (`air`, `gemini`, `http`, `upstream` and the rest) for anything but its types, so no server code or secret can reach the browser;
- any module other than the four configuration modules reads `process.env`;
- an API route (other than the health probe) skips the shared handler;
- a component or library module uses a default export (Next.js requires them only in `app/`);
- raw HTML is injected anywhere except the escaped JSON-LD in [app/page.tsx](app/page.tsx);
- an export has no doc comment above it;
- a source file passes 300 lines.

## One source of truth

- **NAQI bands** live in `CATEGORIES` in [lib/aqi.ts](lib/aqi.ts) and drive the gauge, chart colours, legend, advice and prompts.
- **The still-air threshold** (`STILL_AIR_KMH`) is shared by the compass and the prompt.
- **Exposure factors** live in `MODEL` and `COMMUTE_MODES` in [lib/impact.ts](lib/impact.ts). The AI is given numbers computed from them, so it explains impact rather than inventing it.
- **Site copy, FAQ and navigation** live in [lib/site.ts](lib/site.ts) and feed the page, metadata, sitemap and structured data.

## Style

The code follows the [Google TypeScript Style Guide](https://google.github.io/styleguide/tsguide.html):

- named exports;
- `const` by default;
- strict equality;
- `Error` objects only;
- no `any` and no non-null assertions;
- interfaces for object shapes;
- `CONSTANT_CASE` for module-level constants;
- a doc comment on every export, enforced by test.

Comments explain why, not what.
