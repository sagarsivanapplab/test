# {{PROJECT_NAME}} — frontend

> **Team template.** Run `/scaffold` in Claude Code to fill every `{{…}}`, create the project and delete this note. Until then, never assume a `{{…}}` value — ask.

Rules Claude must follow in this repo. Rationale and onboarding: `docs/PROJECT-SETUP.md`. Incident history: `docs/known-issues.md`. Where they differ, this file wins.

**Detailed rules live in `.claude/rules/`** and load automatically when Claude reads or edits matching files (`backend`, `accessibility`, `performance`, `security`, `i18n-rtl`, `styling`, `design-to-code`). This file keeps what applies everywhere. Before work that the matching files wouldn't trigger — e.g. planning a page from Figma before any file is opened — read the relevant rule file.

## Project

- **What:** {{ONE_LINE_DESCRIPTION}}
- **Architecture:** this repo is the **frontend only** — Next.js → {{BACKEND}} API ({{API_STYLE}}). We consume the API; we don't own it. Backend owner: {{BACKEND_OWNER}}.
- **Audience:** {{AUDIENCE}} <!-- public site | logged-in portal | both -->
- **Languages:** {{LOCALES}} (default `{{DEFAULT_LOCALE}}`)
- **Design source:** {{DESIGN_SOURCE}} <!-- Figma link | existing HTML | screenshots only | a mix -->
- **Acceptance bar:** WCAG 2.2 AA{{MADA}}, the §5 performance targets{{SEO_PARITY}}. <!-- MADA: " + Mada certification" for Qatar government; SEO_PARITY: ", SEO parity with the old site" when replacing a site -->

## 1. Stack & structure — locked, don't relitigate

- Next.js 16 (App Router) · React 19 · TypeScript (strict) · pnpm
- **Tailwind CSS v4 only — no Bootstrap.** Design tokens in `styles/tokens.css` via `@theme`
- i18n: `next-intl`, routes under `app/[locale]/...`. (Single-language project: no `[locale]` segment and no next-intl — decided at scaffold.)
- API: typed client in `lib/api`. Types from **{{TYPES_SOURCE}}** (see `PROJECT-SETUP.md` §4). Runtime validation: Zod. Mocks: MSW v2, toggled by `NEXT_PUBLIC_USE_MOCKS`
- URL state (filters, search, pagination): `nuqs`. TanStack Query only for logged-in, client-interactive surfaces (§2)
- Forms: React Hook Form + Zod resolver, submitted via {{FORM_SUBMIT}} <!-- Server Actions | route handlers — one choice for the whole project -->
- Request interception: **`proxy.ts`** (Next 16 name; `middleware.ts` is deprecated)
- Error monitoring: {{MONITORING}} <!-- e.g. Sentry, or "none — console.error in error boundaries" -->
- Import aliases: `@/components/*`, `@/lib/*`, `@/styles/*`

### Backend adapter — the only backend-specific layer

- Every API response is validated **and mapped** by an adapter in `lib/adapters/<backend>/` to a view model; components never see raw API shapes. Backend specifics, new-endpoint steps and contract tests: `.claude/rules/backend.md`.

### Folder structure — put new files here

```
app/[locale]/(public)/...    # public routes — layout sets lang + dir, skip link
app/[locale]/(app)/...       # logged-in routes, if any
app/api/revalidate/          # protected webhook → revalidateTag() (only if the backend can call it)
app/sitemap.ts · robots.ts   # public sites: generated from live API data
proxy.ts                     # locale negotiation, auth redirects, security headers
redirects.ts                 # old URL → new URL map, when replacing an existing site

components/ui/               # primitives (Button, Container…) — only place with Storybook stories
components/sections/         # composed blocks built from ui/
components/templates/        # page templates, 1:1 with the API's content types

lib/api/                     # client.ts (getPublic / getPrivate), backend-auth.ts + generated types (never hand-edit)
lib/adapters/                # backend adapter: raw-response schemas + mapping → view models (types.ts)
lib/schemas/                 # Zod schemas validating API responses at the boundary
lib/mocks/                   # MSW handlers + fixtures/ — ALL mock data, nowhere else
lib/content/                 # rehype pipeline for CMS rich-text HTML (only if the API returns HTML)
lib/auth/                    # session helpers (only if there's login)
lib/security/                # secretMatches (constant-time), rateLimit + clientIp — re-exported from @applab/next-kit, server-only
lib/seo/                     # metadata builders + JSON-LD component
lib/i18n/                    # next-intl config + routing
lib/utils/                   # dates, numbers, slugs, formatting — Vitest targets
lib/fonts.ts                 # next/font/local setup

messages/{{LOCALE_FILES}}    # translations — every key in every locale
styles/tokens.css            # Tailwind v4 @theme — design tokens from Figma
public/assets/ · fonts/      # downloaded design assets, subsetted woff2
tests/e2e/                   # Playwright specs (every locale, redirects, axe)
docs/                        # PROJECT-SETUP.md, known-issues.md, ARCHITECTURE.md
docs/design/                 # screenshots, when there's no Figma (§7 Screenshots → code)
```

- A new page = a route in `app/[locale]/…` rendering a template from `components/templates/`, **plus a row in the §2 route table.**
- Promote to `components/ui/` once it's reused in 3+ places (rule of three) with content-agnostic props. Until then keep it in the section.
- Pure logic (formatting, API → view-model mapping) lives in `lib/` (`lib/utils`, `lib/adapters`), never inside a component.

## 2. Rendering & data

**Rule: SSR by default. Cache every API response that is the same for all users. Never cache per-user or per-request data.**

- `getPublic(path, { schema, tags, revalidate })` — data identical for every visitor (content, menus, footer, settings, lookups). Cached with tags + a time limit; shared across requests.
- `getPrivate(path, { schema })` — per-user or per-request data. Never cached; forwards the session/auth.
- ⚙ Components never call `fetch` directly, so every data call is one of these two — the caching choice is explicit and reviewable.
- Stream slow sections with `<Suspense>`; don't `await` everything at the top of a page.
- Independent fetches run in parallel (`Promise.all`). Dedupe calls repeated in `generateMetadata` and the page with React `cache()`.
- Every API call has a timeout and an error/empty fallback — one slow endpoint must not hang the page.
- Static rendering only for pages with no API data (privacy, terms). `force-dynamic` is never applied globally.
- Content refresh: {{REFRESH_STRATEGY}} <!-- "backend webhook → /api/revalidate by tag" | "time-based revalidate only" -->

### Route table — fill as pages are planned; Claude builds each route to its row

| Route | Mode | Data (cache) | Refreshed by |
|---|---|---|---|
| *example* `/` | SSR | public: 10 min, tag `home` | webhook `home` |
| *example* `/news/[slug]` | SSR | public: 1 h, tags `news`, `news:{id}` | webhook `news:{id}` |
| *example* `/search` | SSR | results uncached; filter lookups public 1 h | — |
| *example* `/account` | SSR + client | private only (TanStack Query for interactions) | — |
| *example* `/privacy` | Static | none | redeploy |

Modes: **SSR** (default) · **SSR + client** (logged-in, interactive) · **Static** (no API data). Delete the example rows once real ones exist.

## 3. Hard rules

⚙ = enforced by ESLint (`eslint.project-rules.mjs`). Run `pnpm lint` and fix — don't disable.

- ⚙ Never import `@/lib/mocks/*` from `components/` or `app/`. Fixtures reach the UI only through MSW.
- ⚙ Components never call `fetch`. Use `getPublic` / `getPrivate` from `@/lib/api`.
- ⚙ No `dangerouslySetInnerHTML`. CMS rich-text goes through the rehype pipeline in `lib/content`. Only exception: the JSON-LD component in `lib/seo`.
- ⚙ No hardcoded container widths (`max-w-[1440px]`). Use `<Container>` or `CONTAINER_CLASSNAME`.
- ⚙ Every file in `lib/api/` and `lib/auth/` starts with `import "server-only"`, so importing it into client code fails the build.
- Never hand-edit generated API types — regenerate with `pnpm gen:types`.
- **Shared kit code is never edited in a project.** `@applab/next-kit` (re-exported in `lib/security/*`, `app/api/csp-report/route.ts`, `app/api/vitals/route.ts`) comes from `nextjs-starter/kit`; update it with `pnpm kit:update`, and raise a needed change in the kit so every project gets it.
- `components/templates/*` map 1:1 to the API's content types.
- ⚙ Every `components/ui` primitive ships with a `<Name>.stories.tsx` next to it, written in the same change: one story per state (default, hover/focus, disabled, error/loading where they apply) plus an **RTL** story (`globals: { direction: "rtl" }`) with Arabic text. `tests/unit/stories.test.ts` fails if one is missing; opt out only with a `// no-story: <reason>` comment for primitives with nothing visual (e.g. a screen-reader-only announcer).
- Keep `"use client"` as low in the tree as possible. Templates and sections stay Server Components.
- ⚙ No hex, px or spacing values outside `tokens.css` (lint catches them in Tailwind arbitrary values like `p-[13px]`, `bg-[#fff]`). A design value missing from tokens is a design inconsistency to raise — not a value to hardcode.
- Secrets never go in `NEXT_PUBLIC_*` variables — those are shipped to the browser.
- **No `app/[locale]/loading.tsx`** until the stack issue in `docs/known-issues.md` #1 is re-tested on the current Next.js version.
- Figma asset URLs expire (~7 days). Download to `public/assets/` immediately; never ship a Figma URL.
- ⚙ **Cross-platform:** the team works on macOS, Linux and Windows. Every `package.json` script, Playwright command, Claude hook and git hook must run in cmd, PowerShell and bash: no `VAR=value cmd` (use `cross-env` or the tool's own `env` option), no `xargs`, `rm -rf`, `cp -r`, `sed -i`, `$(…)` — put logic in a Node script under `scripts/`. Docs give `pnpm` commands, and a PowerShell line for anything else. `tests/unit/cross-platform.test.ts` checks it.
- **Git: never `git commit` or `git push` without the developer's explicit OK for that specific commit or push.** Approving a change is not approval to commit it, and an earlier OK doesn't cover the next one. Commit, then stop and ask again before pushing.
- No AI attribution in commit messages or PR descriptions — no `Co-Authored-By: Claude…`, no "Generated with Claude Code". ⚙ The `commit-msg` hook rejects them in commit messages; PR descriptions are on you.

## 4. Accessibility — a per-PR gate, not a pre-launch phase

Target: **WCAG 2.2 AA**{{MADA_A11Y}}. An automated-clean report catches roughly a third of issues — it is not sign-off. <!-- MADA_A11Y: " + Mada Center certification — budget a real Mada audit before launch" -->

- Semantics and keyboard: landmarks, one `<h1>` per page, no skipped heading levels, `<button>`/`<a>` — never `<div onClick>`; anything revealed on hover works on focus alone. ⚙ `jsx-a11y` strict; ⚙ never `outline-none` — use `focus-ring`.
- The **first instance** of a reusable interactive pattern gets a full keyboard + screen-reader check before it's copied anywhere else.
- Full rules — focus management, forms, contrast, audits with the `a11y-audit` / `mada-audit` / `w3c-validate` / `heading-hierarchy` skills: `.claude/rules/accessibility.md`.

## 5. Performance — speed is a gate, like a11y

Targets at p75 on mid-range mobile: **LCP < 2.5s · INP < 200ms · CLS < 0.1 · TTFB < 800ms.** A regression is a bug, not a follow-up. (With SSR, server response time is part of the budget — see §2.)

- ⚙ No CDN libraries, no raw `<script src>`, `next/image` only. LCP image `priority`; every image / embed reserves its space; heavy client widgets via `next/dynamic`.
- Real-user speed is measured, not assumed: `<WebVitals />` in the locale layout reports to `app/api/vitals` (keep both); p75 per page comes from the logs (`docs/PROJECT-SETUP.md` §10).
- Full rules — bundles, images and media, fonts, client JavaScript, API payloads: `.claude/rules/performance.md`.

## 6. Security — a per-PR gate, like a11y

The backend owns authorisation, but our server and pages are attack surface too. How to test each rule: `docs/PROJECT-SETUP.md` §11.

- Every Server Action and write route handler validates input **on the server** and checks the session and permission **inside the action itself** — it's a public POST endpoint. Each one gets a test calling it logged out and with invalid input.
- ⚙ `import "server-only"` in `lib/api`, `lib/auth`, `lib/security`; secrets never in `NEXT_PUBLIC_*` or git (⚙ secretlint). Webhooks use the template's `app/api/revalidate/route.ts`.
- Dependencies: `pnpm audit --prod` clean; `pnpm-workspace.yaml` keeps `minimumReleaseAge: 1440` and `trustPolicy: no-downgrade` — never remove them to get a package installed; exempt one package with `minimumReleaseAgeExclude` / `trustPolicyExclude` and say why in the PR.
- Full rules — forms, uploads, captcha, webhooks, rate limiting, login and sessions, headers and CSP, secrets: `.claude/rules/security.md`.
- **Before staging and before production:** the settings that must change (CSP enforced, mocks off, `SITE_ENV` / `SITE_URL`, secrets per environment) are in `docs/PROJECT-SETUP.md` §18 — run the `launch-check` skill for that environment; a `fail` blocks the release.

## 7. Conventions

- ⚙ Logical properties only (`ps-`/`pe-`/`ms-`/`me-`/`start-`/`end-`); ⚙ no hardcoded UI strings — every key in every `messages/*.json`. Details: `.claude/rules/i18n-rtl.md`.
- Sizes scale with fluid `clamp()` tokens (`pnpm token:clamp`) and the root-font laptop scaling in `styles/scaling.css` — never per-screen media queries to shrink things. Fonts via `next/font/local`; width only via `<Container>`; hover/focus/open states only from shared primitives. ⚙ Icons are SVG **files** in `public/icons/` rendered with `<Icon name>` — never inline SVG code unless the developer asks (then in `components/svg/`). Details: `.claude/rules/styling.md`.
- Design source is Figma, screenshots, an HTML wireframe, or a mix: tokens first, then primitives, then pages. Build from a wireframe with **`wireframe-to-page`**; check any result with **`design-qa`**. Details: `.claude/rules/design-to-code.md`.

## 8. Before saying a task is done

- [ ] `pnpm lint`, `pnpm typecheck` and `pnpm test` pass; `pnpm test:e2e` for page/layout changes (add new templates to `PAGES` in `tests/e2e/pages.ts`)
- [ ] Checked in every locale, at 320px, tablet and desktop
- [ ] Keyboard pass on anything interactive (§4)
- [ ] No new raw hex / px / width values outside `tokens.css`
- [ ] Empty, loading and error states exist — not just the happy path
- [ ] New route: its §2 table row exists, and it uses `getPublic` / `getPrivate` accordingly
- [ ] New or changed page: LCP image has `priority`, every image/embed has reserved space, no new external domains in the Network tab
- [ ] Speed-related change: Lighthouse mobile (throttled) before and after, numbers in the PR
- [ ] Anything that writes (form, Server Action, route handler): server-side Zod validation and a session/permission check inside it — tested by calling it directly while logged out and with bad data (§6)
- [ ] No secrets or internal hostnames in the client bundle; new dependencies pass `pnpm audit --prod`
- [ ] Before opening the PR: run the **`pr-reviewer`** agent (team plugin `frontend-core`) and fix its 🔴 findings (it's read-only — it reports, you fix)

## 9. Known issues — details in `docs/known-issues.md`

One line per open issue: what to avoid, and when it can be lifted. Remove the line when resolved.

- **`loading.tsx` at `app/[locale]`** can hang the route on Next 16 + Turbopack + next-intl (#1). Re-test on the current version before adding one.
- **Empty `nuqs`-wrapped sections in `next dev` only** (#2). Check a production build before treating it as a bug.
- **TypeScript 7 / ESLint 10 crash `pnpm lint`** (#3). Keep the majors `create-next-app` installs (TS 5.9, ESLint 9); don't upgrade either until `typescript-eslint` and `eslint-plugin-react` support it.
- **MSW 3 breaks `lib/api/client.ts`** (#4). Install `msw@2`; don't upgrade it on its own.
- **CSS Modules: one selector per rule with a pseudo-element** (#5) — Lightning CSS folds lists into an invalid `:is()`. Compare compiled CSS when CSS misbehaves.
- **Pre-paint scripts are a plain `<script>` in `<head>`**, not `next/script` `beforeInteractive` (#6); allow it by hash before enforcing CSP.
- **Mock mode answers via MSW `getResponse`, never `server.listen()` in app code** (#7) — `next dev` re-wraps `fetch` on every edit and bypasses MSW.

## 10. Open decisions — flag if a task depends on one

- [ ] Supported browser matrix
- [ ] Hosting target (Node server / container / platform) and who owns the pipeline — and whether it runs one instance or several, which decides how rate limiting works (§6)
- [ ] Auth method and session storage (if there's login)
- [ ] Preview / draft-content workflow needed?
- [ ] Site search scope
- [ ] Numerals and calendar per locale (e.g. Western vs Eastern Arabic numerals, Gregorian vs Hijri)
- [ ] Who reviews each language's content
- [ ] Security requirements in the contract: pen test (who runs it, when), Qatar NIA compliance for government projects, abuse protection for public forms (rate limit vs captcha)

Move an item into the relevant rule section once it's decided.

## 11. Status & TODO

Built: nothing yet. The `app/` directory is the source of truth for what exists.

Not in place yet — don't assume these run:

- [ ] SharePoint projects: a scheduled job that renews the webhook subscription before it expires (max 180 days) — without it, publishing silently stops refreshing the site
- [ ] Per project, once the spec URL exists: add `pnpm types:check` to the PR pipeline (generated API types must match the backend's current spec)
- [ ] Lighthouse CI budgets (§5 targets + JS bundle size per route) on the main templates in the PR pipeline — warnings first (shared agents are noisy), failing only on large regressions
- [ ] Renovate for dependency updates (projects are on Azure DevOps, where Dependabot isn't built in)
- [ ] Per project: `azure-pipelines.pr.yml` registered and set as a **required** Build validation on `main`/`development` — until then the PR gate (lint, typecheck, Vitest, audit, Playwright + axe + html-validate) doesn't block anything
- [ ] If deployed as a container: `output: "standalone"` and a `HEALTHCHECK` that requests a real route
