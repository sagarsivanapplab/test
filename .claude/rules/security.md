---
paths:
  - "app/**"
  - "lib/**"
  - "proxy.ts"
  - "next.config.ts"
  - ".env*"
---

# Security — details (CLAUDE.md §6)

How to test each rule: `docs/PROJECT-SETUP.md` §11.

## Forms & anything that writes

- Every Server Action and write route handler validates input **on the server** with the same Zod schema as the client, and checks the session and permission **inside the action itself**. A Server Action is a public POST endpoint — a hidden page or button protects nothing.
- Route handlers that accept cookie-authenticated writes check the `Origin` header (Server Actions do this automatically).
- Public forms (contact, login, sign-up, password reset) get abuse protection: `rateLimit()` per IP (`lib/security/rate-limit.ts`) plus a honeypot field, and a captcha only if that isn't enough.
- Captcha, when needed: one with **no visual challenge** — reCAPTCHA v3, Cloudflare Turnstile or similar — never image puzzles, which fail WCAG and Mada (CLAUDE.md §4). The token is **verified on the server** inside the action, with the provider's secret key; a low score falls back to the honeypot + rate limit, never to a puzzle. The token format is agreed with the backend before building.
- Errors shown to users are generic; details go to {{MONITORING}}. Never render a stack trace, SQL or raw backend message. Login and reset errors never reveal whether an account exists.
- File uploads: allowlist of types and a max size, checked on the server (not just `accept=`). Never serve an upload back from our own origin as-is.
- Every Server Action and write route handler gets a test that calls it **logged out** and **with invalid input** and expects a refusal — written with the action, not later.

## Webhooks (`app/api/revalidate`, and any endpoint a backend calls)

- Use the template's `app/api/revalidate/route.ts` — don't write a new one. It: accepts **POST only**; reads the secret from the `X-Revalidate-Secret` **header** (never a query string — URLs get logged); compares with `secretMatches()` (constant-time — never `===`); refuses when the env secret is unset; requires JSON; caps the body at 4 KB; validates tags against a strict pattern; rate-limits per IP; never logs the secret or headers. `tests/unit/revalidate.test.ts` checks each of these.
- Any other inbound webhook follows the same list.

## Rate limiting — decide per project

- `rateLimit()` is **in-memory, per instance**. Fine on one server or container. On several containers or serverless instances each keeps its own count — use the CDN / WAF's rate limiting, or back `rateLimit()` with a shared store (Redis, a KV). Record the choice in CLAUDE.md §10 (hosting).
- `clientIp()` trusts `X-Forwarded-For`, which is only safe when the platform / CDN overwrites it.

## Login & sessions (only if there's login)

- Session in an httpOnly + `Secure` + `SameSite` cookie set by the server. Never tokens in `localStorage`, `sessionStorage` or `NEXT_PUBLIC_*`.
- `proxy.ts` redirects logged-out users, but every private page and action still checks the session itself — the proxy is not the only guard.
- Redirect targets (`?next=`, `returnUrl`) must be relative paths on our own site; reject anything else.
- Never decide ownership from an ID in the URL or form. The backend must enforce it — raise any endpoint that doesn't with the backend owner.
- Logout clears the cookie server-side and ends the session with the backend.

## Every page

- ⚙ No `dangerouslySetInnerHTML` (CLAUDE.md §3). URL params and search terms render as text, never as HTML.
- Security headers set in `proxy.ts`: CSP (report-only first, enforced before launch), HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `frame-ancestors`.
- CSP reports go to `app/api/csp-report` (shipped by the template — don't remove it). Before switching CSP to enforcing, review a week or two of `csp-violation` log lines on staging: allow each legitimate source in the policy (by host or hash), fix the code for the rest. Never enforce a CSP nobody has watched in report-only. The switch, and every other staging / production setting: `docs/PROJECT-SETUP.md` §18; check with the `launch-check` skill.
- Private pages send `Cache-Control: private, no-store`.
- Staging is behind a login or IP allowlist, and `noindex`.

## Code & secrets

- ⚙ `import "server-only"` at the top of `lib/api/*`, `lib/auth/*`, `lib/security/*` (lint-enforced) and any other module that reads a secret env var.
- Secrets never in `NEXT_PUBLIC_*` and never committed; `.env.local` stays gitignored. ⚙ secretlint blocks them at commit (`pnpm secrets` scans every tracked file).
- New dependency: maintained, and `pnpm audit --prod` clean. No `eval`, `new Function` or HTML built from strings.
- No public source maps in production (`productionBrowserSourceMaps` stays off).
