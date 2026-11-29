# Accessibility

The target is WCAG 2.2 AA. This page lists what is tested and how, the design decisions behind it, and the limits of the evidence.

## What is tested, and how

| Check                                                                                           | Where                                                                                                                                                          | Result                                                                                                                                                                 |
| ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| axe-core in a real browser (Chromium), WCAG 2.2 AA plus best practice, colour contrast included | Production build, by hand before release                                                                                                                       | **0 violations in 22 scans**: light and dark, at 1440 px and 390 px, for the page, the forecast table, the compass card, the plan wizard, the chat and the mobile menu |
| Lighthouse Accessibility                                                                        | Production build                                                                                                                                               | **100**                                                                                                                                                                |
| axe-core on components in jsdom                                                                 | [tests/a11y.test.tsx](tests/a11y.test.tsx), on every push                                                                                                      | 0 violations across nine components in their key states, plus a control test with deliberately broken markup that the scan must catch                                  |
| Interaction by role and accessible name                                                         | Every interface test                                                                                                                                           | Tests find controls the way assistive technology does. A broken label or role fails the build                                                                          |
| Keyboard paths                                                                                  | [tests/sections.test.tsx](tests/sections.test.tsx), [tests/journeys.test.tsx](tests/journeys.test.tsx), [tests/components.test.tsx](tests/components.test.tsx) | Forecast slider (arrows, Home, End), place search (arrows, Enter, Escape), compass card and chat (Escape), wizard steps                                                |

The real-browser scan found three issues while the app was built, and each is fixed and covered by a test:

1. **Label in Name (2.5.3).** The "Near me" and compass buttons were announced with names that did not contain their visible text. Their visible words now lead the accessible name, so voice-control users can say what they see.
2. **Keyboard access to a scrolling region (2.1.1).** The hourly forecast table scrolls. Its container is now a focusable, named region.
3. **Contrast during a hover transition.** Text on the action cards stayed readable as their green fill fades in.

## Success criteria

| Criterion                              | How it is met                                                                                                                                                                             |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1.1.1 Non-text content                 | Decorative photographs, the airflow canvas and chart drawings are hidden from assistive technology. Each chart has a text equivalent: a slider value, a summary sentence and a full table |
| 1.3.1 Info and relationships           | Landmarks (header, main, footer, navigation), one `h1`, ordered headings, real lists, labelled fieldsets, and table headers with `scope`                                                  |
| 1.4.1 Use of colour                    | Every AQI colour comes with its band name in text                                                                                                                                         |
| 1.4.3 Contrast                         | Measured in a real browser for light and dark themes, with 0 violations                                                                                                                   |
| 2.1.1 Keyboard                         | Everything works by keyboard: an ARIA combobox for search, a slider for the chart, native modal dialogs for the plan builder and plan panel, and a focus-managed chat                     |
| 2.3.3 / reduced motion                 | `prefers-reduced-motion` stops the airflow (one still frame), the compass sway, chart growth and slides. Content and order stay the same                                                  |
| 2.4.1 Bypass blocks                    | A skip link to the main content                                                                                                                                                           |
| 2.4.3 Focus order, 2.4.7 Focus visible | Dialogs trap focus and return it. The plan panel focuses its title on open, so it is announced without a stray focus ring                                                                 |
| 2.5.3 Label in name                    | Visible text leads every accessible name (fixed and tested, see above)                                                                                                                    |
| 2.5.8 Target size                      | Interactive targets are at least 44 px (the Ask button is exactly 44 px)                                                                                                                  |
| 3.3.1 / 3.3.3 Errors                   | Server errors are shown in plain words in an alert, with a way to retry. Form values are bounded instead of rejected                                                                      |
| 4.1.3 Status messages                  | Live regions announce search results, location status, pledges, plan writing and the impact of ticked changes                                                                             |

## Design decisions

- Native `<dialog>` for the plan builder and plan panel, so focus trapping, the inert page behind and Escape come from the browser.
- The forecast is a single `role="slider"`, whose value text reads the hour, AQI, band and PM2.5, instead of 24 focusable bars.
- Times use a 12-hour clock with "am" and "pm", in the place's own timezone.
- Plans and answers can be written in seven Indian languages.

## Limits of this evidence

- The real-browser scans are a manual step before release, not part of CI. CI runs the jsdom scans, where colour contrast cannot be computed.
- No study with screen-reader users has been run. Names, roles and announcements were checked through the accessibility tree and tests.
