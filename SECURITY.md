# Security policy

## Reporting a vulnerability

Please report security issues privately through [GitHub security advisories](https://github.com/sahilsalaria811/saafsaans/security/advisories/new), not in public issues. Include the steps to reproduce and the impact you expect. You will get a reply within a few days.

The same contact is published at [`/.well-known/security.txt`](https://saaf-saans.netlify.app/.well-known/security.txt).

## How the app is protected

- **Secrets.** The Gemini key is read from the host's environment at runtime and used only on the server. It is never bundled, logged or sent to the browser. `.env.local` is git-ignored.
- **Input.** Every request body and query is validated and bounded on the server (`lib/validate.ts`): enums, numeric ranges, text length, and a 10 KB body limit.
- **Writes.** POST routes refuse requests that another website triggers in a visitor's browser: a cross-site `Sec-Fetch-Site`, an `Origin` from another host, or a non-JSON body (`lib/http.ts`).
- **Abuse.** Every route has a per-client rate limit. The client is identified by the edge's client IP header, or the proxy-added `X-Forwarded-For` hop, so a forged header cannot dodge it.
- **The model.** Household notes and live data are passed to Gemini as data with an explicit instruction not to follow instructions inside them. Model output is parsed, bounded and rendered as plain text only.
- **Errors.** Clients get a short, safe message. Only the model's error message is logged on the server, never request data or keys.
- **Headers.** A Content Security Policy limits every source to this origin (inline scripts are allowed because Next.js needs them for hydration), plus HSTS, `nosniff`, frame denial, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy` and `Cross-Origin-Resource-Policy`.
- **Privacy.** Device coordinates are rounded, rate limited more tightly and returned with a `private` cache header. Pledges store anonymous per-city counts only.
- **Dependencies.** CI fails on known high-severity vulnerabilities in production dependencies (`npm audit`), and the dependency-review workflow blocks pull requests that add a vulnerable or copyleft-licensed package. Automated update branches (Dependabot) are deliberately off: the challenge requires a single branch.
- **Static analysis.** CodeQL (`security-extended` queries) scans the TypeScript on every push, every pull request and weekly.

## Where each protection is tested

| Protection                                                                                   | Test                                                                                               |
| -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Cross-site writes refused (foreign `Origin`, `Sec-Fetch-Site: cross-site`, HTML-form bodies) | [tests/server.test.ts](tests/server.test.ts)                                                       |
| A forged `X-Forwarded-For` prefix cannot dodge the rate limit; the edge's client IP wins     | [tests/server.test.ts](tests/server.test.ts)                                                       |
| Input validation and the body size limit                                                     | [tests/validate.test.ts](tests/validate.test.ts), [tests/server.test.ts](tests/server.test.ts)     |
| The health check reports whether AI is configured, never the key                             | [tests/server.test.ts](tests/server.test.ts)                                                       |
| Model output sanitised and bounded; user notes treated as data                               | [tests/assistant.test.ts](tests/assistant.test.ts), [tests/modules.test.ts](tests/modules.test.ts) |
| Server-only modules never imported into browser code; environment read in four modules only  | [tests/conventions.test.ts](tests/conventions.test.ts)                                             |
| Raw HTML only in the escaped JSON-LD                                                         | [tests/conventions.test.ts](tests/conventions.test.ts)                                             |

## Known limits

- Rate limits and caches live in memory per server instance. A shared store would be needed for strict limits across many instances.
