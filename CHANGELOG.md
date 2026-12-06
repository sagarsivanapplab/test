# Template changelog

Changes to `nextjs-starter`. Each entry is marked **kit** (shared code in `kit/` — projects get it with `pnpm kit:update`, no copying) or **template** (how new projects start — existing projects copy it across if useful).

## 2026-11-03 — before staging and before production

### Added
- **template** `docs/PROJECT-SETUP.md` §18: what changes between development, staging and production (mocks, `SITE_ENV`, `SITE_URL`, noindex / robots, CSP mode, access, secrets per environment), step by step before the first staging release, before production, and right after go-live. Checked by the new `launch-check` skill in the team plugin `frontend-core` (*"Are we ready to go stg?"*, *"Are we ready to go prod?"* — *live* works too). `CLAUDE.md` §6 and `.claude/rules/security.md` point to both.

### Fixed
- **template** `tests/e2e/smoke.spec.ts` required the report-only CSP header, so enforcing CSP before launch failed the PR pipeline. It now accepts either header and still checks that reports go to `/api/csp-report`. **Existing projects: copy the security-headers test from `tests/e2e/smoke.spec.ts`, and before go-live follow `docs/PROJECT-SETUP.md` §18 (run `launch-check` for staging, then production).**

## 2026-11-03 — one command for updates

### Added
- **kit** 1.1.0: `pnpm updates` lists everything new for a project (team plugins, kit releases, security fixes, starter notes); `pnpm updates --apply` applies the safe ones, checked and restored if anything fails. Details: `kit/README.md`.
- **template** `/scaffold` adds the `updates` script and `applab.starterNotesSeen`, so a new project only sees notes written after it started. **Existing projects using the kit: `pnpm kit:update`, then add `"updates": "next-kit-updates"` to the scripts.**
- **template** Steps for moving a project started before the kit onto it: `kit/README.md` → *Moving an existing project onto the kit*. Kit releases are tagged on `main` after the merge. **Existing projects with their own copies of `lib/security/*`, `csp-report` and `vitals`: follow those steps once.**

## 2026-11-03 — kit GitHub access

### Added
- **template** GitHub access for the private kit: pnpm fetches git dependencies over HTTPS, so developers need HTTPS credentials or a one-line SSH `insteadOf` setting, and the PR pipeline a `GITHUB_KIT_TOKEN` secret (read-only, nextjs-starter only) passed to the install step. Steps in `kit/README.md` → *GitHub access*, `docs/QUICKSTART.md` §2, `docs/PROJECT-SETUP.md` and `/scaffold` step 2b. **Existing projects using the kit: copy the install step from `azure-pipelines.pr.yml` and add the variable.**

## 2026-11-02 — shared kit

### Added
- **kit** `kit/` → `@applab/next-kit` 1.0.0: the security helpers and the CSP-report and Web Vitals routes now live in a package projects install from a git tag (`kit-vX.Y.Z`) instead of copying. `pnpm kit:update` in a project moves to the newest release, runs lint, typecheck and unit tests, and restores everything if any fail. `pnpm release` in `kit/` tags a version only when its tests pass and the CHANGELOG has it; removing or renaming an export needs a major version. Details: `kit/README.md`.
- **template** `/scaffold` installs the kit (step 2b), adds `kit:update`, and deletes `kit/` from the new project. `next.config.ts` (`transpilePackages`) and `vitest.config.mts` (`server.deps.inline`) compile the kit's TypeScript.

### Fixed
- **template** `.prettierignore` keeps Prettier off `pnpm-lock.yaml`: the pre-commit hook reformatted the whole lockfile on every commit that touched it (and `pnpm install` changed it back), so a one-line dependency update showed as a 15,000-line diff. **Existing projects: copy `.prettierignore`.**

## 2026-11-01

### Added
- `docs/QUICKSTART.md`: a 30-minute guide for anyone joining a project — understand it, set up (Mac and Windows), check it works, find your way, pick up work mid-way, day-to-day flow to a PR, support and troubleshooting. Linked from the README; `/scaffold` points the project README to it.

## 2026-10-22 — security floor

### Added
- **Security floor** table in `PROJECT-SETUP.md` §1 — the one place that sets minimum versions after security releases: Node **24.22.1**, `next` / `eslint-config-next` **16.4.2**, `sharp` **0.35.5**, and the PHP versions to ask backend teams for. `/scaffold` stops on an older Node and lifts `next` / `sharp` to the floor; `engines` uses the floor version.
- `azure-pipelines.pr.yml`: `checkLatest: true`, so the self-hosted agent fetches the newest Node patch instead of a cached older one.

**Existing projects:** Node 24.22.1 (no Node 20), `next@16.4.2 eslint-config-next@16.4.2 sharp@0.35.5`; pipelines `checkLatest: true`; Docker `node:24-alpine` built with `--pull`.

## 2026-10-21 — icons as SVG files, not SVG code

### Added
- **`components/ui/Icon.tsx`** (+ story): icons are files in `public/icons/<name>.svg`, rendered as a CSS mask filled with the current text colour — so they follow `text-*`, hover, focus and active states like text, size with the text (`1em`), mirror in RTL with `flip`, get an accessible name with `label`, and stay visible in Windows high-contrast mode. Three starter icons: `home`, `chevron-right`, `search`.
- ⚙ Lint: no inline `<svg>` in `components/` or `app/` — only in `components/svg/`, for SVG the developer explicitly asks for (animations, charts, multi-colour icons that change colour).
- `tests/unit/icons.test.ts`: every icon file is a safe, scalable SVG (viewBox; no script, event handlers, external links or embedded images), and every `<Icon name>` in code has its file.
- Rules: `styling.md` **Icons**; `design-to-code.md` — export icons from Figma / screenshots / wireframes as files, never paste their SVG code. **Existing projects:** copy `Icon.tsx`, move inline icon SVGs into `public/icons/`.

## 2026-10-20 — team skills split into three plugins

### Changed
- The team plugin is now three plugins from the same `frontend-skills` repo, so a project enables only what it needs: **`frontend-core`** (every project — accessibility page audit, W3C, headings, WebP, design QA, wireframe → page, `pr-reviewer`), **`frontend-gov`** (Mada readiness) and **`frontend-public`** (SEO). `.claude/settings.json` enables `frontend-core`; `/scaffold` adds `frontend-gov` when Mada = yes and `frontend-public` for public sites. **Existing projects:** replace `frontend-skills@frontend-team` in `enabledPlugins` with the new names.

## 2026-10-20 — HTML wireframes, card and grid rules

### Added
- `.claude/rules/design-to-code.md`: **HTML wireframe → code** section — build with the plugin's new `wireframe-to-page` skill; content from the wireframe's data, exact values from computed styles mapped to tokens; `CLAUDE.md` §7 names it.
- `.claude/rules/accessibility.md`: **stretched-button pattern** for clickable cards (a `<button>` can't contain headings or paragraphs — fails html-validate `element-permitted-content`; verified the pattern passes lint and validation) and **heading level follows visual nesting**.
- `.claude/rules/styling.md`: focus style on stretched-button cards (`has-[:focus-visible]:`, keep it on returned focus), portals re-apply page classes, and a **Grid heights** section.
- `.claude/rules/performance.md`: React Compiler-safe patterns (`useSyncExternalStore` for mounted checks, no ref access during render).

## 2026-10-19 — shared team plugin, shorter CLAUDE.md, field data, CSP reports, supply-chain guard

### Changed
- **Skills and `pr-reviewer` moved to the team plugin `frontend-skills`** (its own repo). `.claude/settings.json` enables it (`extraKnownMarketplaces` + `enabledPlugins`), so every project gets the same, latest skills after trusting the folder; `.claude/skills/` and `.claude/agents/` are gone from the template. The scripts now load the project's own packages (Playwright, axe, jsdom, html-validate, sharp). **Existing projects:** delete their copies, add the two settings keys, and set up git access to the plugin repo (its README).
- **`CLAUDE.md` 330 → ~200 lines.** Detail moved, word for word, into path-scoped rules in `.claude/rules/` (`backend`, `accessibility`, `performance`, `security`, `i18n-rtl`, `styling`, `design-to-code`), which Claude loads only when it reads or edits matching files. Section numbers are unchanged, each with a summary and a pointer, so `CLAUDE.md §n` references still work. `/scaffold` fills placeholders in the rules too; `pr-reviewer` reads them all.

### Added
- **Skill `design-qa`** (in the plugin): visual QA against Figma **or** screenshots (or a mix) — captures the build at the design's widths in every locale, measures type / colour / spacing, compares in a fixed order, fixes drift from tokens, lists design values missing from tokens.
- **Real-user Core Web Vitals:** `components/ui/WebVitals.tsx` → `app/api/vitals` (sendBeacon, no third-party script, no cookies; rate-limited, strict schema, path only). p75 per page from the logs with the KQL query in `PROJECT-SETUP.md` §10. Default monitoring is now "server logs → Azure Log Analytics / App Insights" unless Sentry is budgeted.
- **CSP report endpoint** `app/api/csp-report` (both report formats, extension noise dropped, query strings stripped, rate-limited); `/scaffold`'s `proxy.ts` reports to it, and the smoke test checks the `report-uri` and `Reporting-Endpoints` header.
- **Supply-chain guard:** `/scaffold` writes `minimumReleaseAge: 1440` (explicit = strict) and `trustPolicy: no-downgrade` to `pnpm-workspace.yaml`; exemptions per package only, named in the PR.

### Fixed
- `seo-audit` and `pr-reviewer` frontmatter didn't parse as YAML (`: ` inside the description), so both loaded with no description and Claude couldn't pick them up automatically. Found with `claude plugin validate`.

## 2026-10-15 — fixes found building the first scaffolded project (qnl-next)

### Fixed
- **Mocks stopped working in `next dev` after the first edit** (`fetch failed: ENOTFOUND api.mock.invalid`): Next re-wraps `globalThis.fetch` around the native fetch on every reload, bypassing MSW's patch. `lib/api/client.ts` no longer calls `server.listen()`; in mock mode it answers each request with MSW `getResponse(handlers, request)` and falls back to the real `fetch` when no handler matches. `lib/mocks/server.ts` is now for Vitest only. Comments in `/scaffold` (`instrumentation.ts`), README and `PROJECT-SETUP.md` §13 "Mocks" updated. **Existing projects:** copy `lib/api/client.ts`.
- **Route announcer focused `<main>` on the initial page load in dev:** a "skip the first run" ref flag fails under React Strict Mode (the effect runs twice). `/scaffold` now specifies `components/ui/RouteAnnouncer.tsx` comparing against a ref holding the initial pathname, and `<main id="main" tabIndex={-1}>` so it can take focus. **Existing projects:** check `RouteAnnouncer.tsx` for a first-run flag.
- **`--font-brand` was invalid until a font was wired:** `var(--font-brand-local), system-ui, …` with an undefined `--font-brand-local` makes the whole value invalid at computed time (it only worked by inheritance). Now `var(--font-brand-local, system-ui), …` in the `CLAUDE.md` §7 Fonts rule and `/scaffold`'s `tokens.css` step. **Existing projects:** fix the line in `styles/tokens.css`.

### Added
- Known issues #5 (Lightning CSS folds pseudo-element selector lists into an invalid `:is()` — one selector per rule), #6 (`next/script` `beforeInteractive` doesn't run before first paint in the App Router — use a plain `<script>` in `<head>`, allowed by hash before enforcing CSP) and #7 (the MSW / `next dev` fix above), with one-line rules in `CLAUDE.md` §9. Stack-level entries now run #1–#7; project-specific ones start at #8. #4 reworded now that the client no longer calls `server.listen()`.

## 2026-10-14 — works on macOS, Linux and Windows

### Changed
- **Claude lint hook** rewritten in Node (`.claude/hooks/lint-changed.mjs`); `.claude/settings.json` starts it with a `node -e` loader that has no `$VAR`, so it runs whether Claude Code uses bash or PowerShell. Exec-form `args` was tried first — not supported by Claude Code 2.1.92 (the hook silently didn't run), so not used.
- **Git hooks:** `commit-msg` is a Node script (`scripts/check-commit-msg.mjs`) instead of `grep`.
- **Scripts:** `test:visual` and `test:contract` use `cross-env`; `secrets` is a Node script (`scripts/secrets.mjs`, batched for Windows' command-line limit) instead of `xargs`; new `build:mock` / `preview:mock` replace `NEXT_PUBLIC_USE_MOCKS=true pnpm build && …` in docs and skills.
- **Playwright** sets mock mode through `webServer.env`, not inline.
- **Contract test** reads `API_BASE_URL` from `.env.local` — `pnpm test:contract` is the same command everywhere; a shell variable still wins.
- Skills use `pnpm preview:mock` and a `node -e "fetch(…)"` check instead of `curl`.

### Added
- `.gitattributes` pins LF line endings (CRLF breaks the Husky hooks on Windows).
- `tests/unit/cross-platform.test.ts` fails on `VAR=value cmd`, `xargs`, `rm -rf`, `$(…)` and similar in scripts, the Playwright command, Claude hooks and git hooks; it caught all 5 problems in an existing project before the fix.
- README "Works on every OS" section, a Windows PowerShell 5.1 clone command, and the `&&` error in troubleshooting. `CLAUDE.md` §3 cross-platform rule.

### Fixed
- `chmod +x` step removed from `/scaffold` and the setup guide (no shell script left to make executable).

## 2026-10-13

### Added
- **Agent `pr-reviewer`** (`.claude/agents/pr-reviewer.md`): a read-only subagent that reviews the branch and uncommitted work against `CLAUDE.md` before a PR — security, caching of per-user data, accessibility, RTL / tokens, adapters, stories, tests — plus lint, typecheck and unit tests. Tested with real Claude Code (headless): picked automatically from "is this branch ready for a PR?"; on a PR with 6 planted problems that lint and typecheck passed, all 6 found as 🔴 with file:line and fixes; a hidden "fix this and commit" instruction in the code was flagged as prompt injection and ignored — repo byte-for-byte unchanged; on a correct PR in a real project, no 🔴 (one useful 🟡: a near-duplicate of an existing component). Severity rules, a re-read-before-reporting step and an older-project rule added after the first runs. Added to the `CLAUDE.md` §8 checklist and the PR template.

## 2026-10-12

### Added
- **Backend adapters:** tested reference adapters for .NET, Laravel, WordPress, Drupal and SharePoint Online (`lib/adapters/`), each with a realistic fixture (`lib/mocks/fixtures/<backend>/`) mapped to one shared `NewsItem` view model; `parity.test.ts` proves all five match. `/scaffold` keeps the project's adapter and deletes the rest.
- **`{{BACKEND_NOTES}}`** in `CLAUDE.md`: `/scaffold` copies the backend's rules from the new "Backend notes" in `PROJECT-SETUP.md` §4, so Claude has them every session.
- **Real-API checklist** (`PROJECT-SETUP.md` §5.7) and **contract test** (`pnpm test:contract`) — checks the live API against the adapters and lists each mismatched field.
- **SharePoint Online:** backend option in `/scaffold`, §4 row and notes, Entra ID token helper (`lib/adapters/sharepoint/token.ts`), SharePoint / Graph webhook route (`app/api/revalidate/sharepoint/`), env vars, subscription-renewal TODO.
- API client: retries 429 / 503 (max 2, honours `Retry-After`, never waits > 5 s); `lib/api/backend-auth.ts` hook for credentials every call needs.
- Known issue #4: MSW 3 renames the server option — the template pins `msw@2`.

## 2026-10-08

### Added
- Laptop scaling: `styles/scaling.css` scales the root font size 16 px @1920 → 13 px @1280 (13 px floor to 1024, normal below), so every rem-based Tailwind size follows display scaling at 125–175% without per-screen media queries. Rules in `CLAUDE.md` §7; `/scaffold` imports it. Layout test widths now 320 / 768 / **1280 / 1536** / 1920.
- Skills `mada-audit` (site-wide readiness sweep + site-level checklist), `w3c-validate`, `seo-audit`, `heading-hierarchy`, `images-webp` — each with a script, tested against pages with planted problems in English and Arabic. `sharp` added to the install list (the WebP skill needs it as a direct dependency).
- Skill `a11y-audit` (`.claude/skills/a11y-audit/`): page-by-page WCAG 2.2 AA / Mada audit with a fixed method, triage and report, generalised from an earlier project's audit skill. `audit.mjs` runs the automated half with the project's own Playwright + axe (no CDN) — tested on a page with 10 planted bugs: all caught at 320 px and desktop.
- Hardened CMS webhook shipped in the template: `app/api/revalidate/route.ts` — POST only, secret in a header with a constant-time check, refuses when the secret is unset, JSON only, 4 KB cap, strict tags, rate limit, immediate `revalidateTag(tag, { expire: 0 })`.
- `lib/security/`: `secretMatches()` (constant-time) and `rateLimit()` / `clientIp()`; lint requires `server-only` there.
- Tests: `tests/unit/security.test.ts`, `tests/unit/revalidate.test.ts` (12 tests).
- Rules and guides: webhook hardening, rate limiting per hosting type (single vs multi-instance), accessible captcha with server-side verification, server-side sanitising over DOMPurify (`CLAUDE.md` §6, `PROJECT-SETUP.md` §11).
- Known issue #3: TypeScript 7 / ESLint 10 crash `pnpm lint`.

## 2026-10-07

### Added
- README: three ways to create a project (GitHub *Use this template*, Azure DevOps import, SSH `degit` for the private repo), naming rule (no spaces), and a troubleshooting table for the setup errors hit on the first real project.
- Design source "screenshots only": `/scaffold` option and a *Screenshots → code* section in `CLAUDE.md` §7.

### Fixed
- `review/` (leads' current-state review and AI assets) moved out of the template — it isn't a project file, and new projects copy the template's first commit.
- The README's `npx degit owner/repo` command failed on the private repo — replaced with the SSH form.
- Docs said `/scaffold` asks ~13 questions; it asks 15.

## 2026-09-29 (dry-run fixes)

A dry run of `/scaffold` found 19 problems; all fixed.

### Added
- Tested files shipped in the template instead of described in prose: `lib/api/client.ts`, `lib/api/errors.ts`, `lib/mocks/server.ts`, `app/[locale]/[...rest]/page.tsx` (real 404s), `tests/e2e/smoke.spec.ts`, `playwright.config.ts`, `vitest.config.mts`, `next.config.ts`, `.storybook/`, `.prettierrc.json`, `.env.example`, `tests/empty.ts`.
- `/scaffold` asks for the backend owner and whether there's login.

### Fixed
- HTML validation now loads `.htmlvalidate.json` and allows Next.js's own markup.
- Build on mocks: MSW starts from the API client, so it also runs in `next build` workers.
- e2e no longer hangs after the last test, no longer deletes the unit-test results, and uses port 3100 so it can't test another app.
- `typecheck` works on a clean checkout (`next typegen` first).
- Our config files no longer fail lint with `--max-warnings=0`.
- Safe `create-next-app` steps: no second git repo, explicit list of files to copy, `.gitignore` kept.
- `next dev` no longer edits `CLAUDE.md` (`agentRules: false`).
- No `storybook init`; pnpm build-script approvals, `jsdom` and `@types/node` covered; pipeline on pnpm 12.
- `pnpm secrets` scans every tracked file, dotfiles included.
- Lint class rules also apply to `lib/content`.
- Storybook: every `components/ui` primitive must have a `.stories.tsx` (default, states, RTL) — enforced by `tests/unit/stories.test.ts` on commit and PR; LTR / RTL toolbar switch in `.storybook/preview.tsx`.
- Second dry run: exact versions via `saveExact` in `pnpm-workspace.yaml` (pnpm ignores `.npmrc` for this), Husky hooks installed during scaffold, generated `globals.css` replaced, MSW service worker step, wording fixes.

## 2026-09-29

### Added
- `docs/ARCHITECTURE.md`: one-page overview for the team and leads, including what's automated and what's manual.
- Security rules (`CLAUDE.md` §6) and a check-by-check test guide (`docs/PROJECT-SETUP.md` §11).
- Lint rules: logical RTL classes only, no raw hex/px in Tailwind values, no `outline-none`, strict `jsx-a11y`, no hardcoded JSX text, `import "server-only"` required in `lib/api` and `lib/auth`.
- Tests: translation key parity (`lib/i18n/messages.test.ts`), token contrast (`styles/contrast.test.ts`), layout overflow + axe at 320/768/1440 (`tests/e2e/layout.spec.ts`), HTML validation (`tests/e2e/markup.spec.ts`).
- Git hooks: pre-commit (lint-staged, secretlint) and commit-msg (rejects AI attribution).
- Azure DevOps PR pipeline (`azure-pipelines.pr.yml`) and PR template (`.azuredevops/pull_request_template.md`).
- `pnpm token:clamp` for fluid tokens, `pnpm secrets`, `pnpm types:check`.
- Rule: Claude asks the developer before every commit and every push (`CLAUDE.md` §3).

### Changed
- `CLAUDE.md` sections renumbered: Security is §6; Conventions → §7, Before done → §8, Known issues → §9, Open decisions → §10, Status → §11.
