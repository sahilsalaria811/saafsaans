# Decisions

The choices that shaped SaafSaans, with what was considered and why. Newest last.

## 1. Next.js with server-side API routes

The Gemini key must never reach the browser, so every model and upstream call runs in a route under `app/api/`. The page itself is prerendered and served from the CDN. A single framework covers both, with one language and one type system end to end.

## 2. Numbers from code, words from the model

The model writes the plan, but it never computes impact. [lib/impact.ts](../lib/impact.ts) computes the dose and CO₂ effect of every change, and the prompt hands those numbers to Gemini to explain. This keeps figures consistent between the plan, the impact lab and the chat, and it makes them testable.

## 3. A rule-based plan as the floor

Without a key, when the model is overloaded, or when its output fails validation, [lib/rulesPlan.ts](../lib/rulesPlan.ts) produces the same plan shape from the same data. The app always answers, and the interface says which source wrote the plan.

## 4. India's NAQI, not the US AQI

The audience lives in Indian cities and reads CPCB bands in the news. NAQI breakpoints and band names drive the gauge, colours, advice and prompts from one table.

## 5. One page, no tabs

An earlier version split the tools into tabs. People missed the plan and the impact lab behind them, so the page now reads top to bottom: the air now, three actions, the forecast, the plan, the impact lab, and a closing band with the FAQ. A menu jumps to each section.

## 6. Plan in a wizard and a side panel

Building a plan is a four-step native dialog, so focus, Escape and the inert page come from the browser. The finished plan opens in a side panel instead of growing the page, and it can be shared on WhatsApp in one tap.

## 7. Prompt layout for caching

The system instruction is constant (per language for chat) and comes first, followed by the history. The live data travels in the latest user turn, which makes the prefix stable for Gemini's automatic prompt caching. A test checks that the instruction is identical across places.

## 8. Netlify for hosting

Firebase App Hosting needs a paid plan, and static hosting cannot run the API routes. Netlify runs the routes as serverless functions on the free tier. Two lessons came from running there:

- Its CDN ignores the query string unless told otherwise, so responses send `Netlify-Vary: query`.
- Gemini rejects request deadlines under 10 seconds, so `MODEL_TIMEOUT_MS` is clamped to that minimum.

## 9. Small modules, enforced

After the first review, the code was split so that every function stays under a complexity of 12 and every file under 250 lines. Lint now enforces those limits, and [tests/conventions.test.ts](../tests/conventions.test.ts) enforces the architecture: layers, server-only imports, where environment variables are read, and documented exports.

## 10. Accessibility checked in a real browser

The jsdom scans cannot measure colour contrast, so the production build is also scanned with axe-core in Chromium across themes, widths and every interactive state. That scan found a Label-in-Name problem and an unfocusable scrolling table, and both are now fixed and covered by tests.

## 11. Headline paints without JavaScript

Lighthouse showed the largest paint, the headline, waiting about 3.6 seconds for JavaScript to fade it in. It now slides in without a fade, and its fonts use `display: optional`. Lighthouse Performance went from 76 to 90.
