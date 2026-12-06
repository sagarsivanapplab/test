# Known issues & incident history

Background for the one-line rules in `CLAUDE.md` §9. When something breaks and you find the cause, add an entry here and a one-line rule there. When it's resolved, mark it **Resolved** with the date and remove the `CLAUDE.md` line.

Entries #1–#7 are **stack-level** — found on projects using the same stack (Next.js 16 + Turbopack + next-intl + nuqs + MSW) and carried into the template. Re-test them after each Next.js upgrade; project-specific entries start at #8.

### Entry format

```
## N. Short title
**Status:** Open | Fixed — rule remains | Resolved YYYY-MM-DD · **Found:** YYYY-MM-DD
**Symptom:** what you see
**Cause / trigger:** what actually causes it, if known
**Tried:** what didn't work (so nobody repeats it)
**Rule:** what to do or avoid — mirrored as one line in CLAUDE.md §9
**Lift when:** the condition that makes the rule unnecessary
```

---

## 1. `app/[locale]/loading.tsx` hangs the route

**Status:** Open — framework bug (stack-level)

**Symptom:** With `loading.tsx` present, the route's implicit Suspense boundary shows the fallback and never swaps it for the real page. No console error.

**Scope:** Reproduced in both `next dev` and production (`next build && next start`).

**Trigger (bisected):** Next.js 16 + Turbopack + next-intl (`next/root-params`), with a `"use client"` component calling `useTranslations` while rendering 5+ mapped items, each containing nested `<span>`s. Fewer items or a shallower structure didn't reproduce it.

**Root cause:** Inside Next.js/Turbopack's handling of that boundary — not fixable from application code.

**Rule:** No `loading.tsx` at `app/[locale]`. Render loading states inside the page/component tree (`<Suspense>` around the slow section).

**Lift when:** A Next.js 16.x release note confirms the fix and the trigger above no longer reproduces in this project.

---

## 2. `nuqs` Suspense boundary renders empty in dev

**Status:** Open — dev-only (stack-level)

**Symptom:** A client component using `nuqs` (wrapped in the `<Suspense fallback={null}>` that `useSearchParams` requires) renders as an empty area in `next dev`. No console error.

**Relation to #1:** Same underlying boundary issue, narrower trigger.

**Scope:** Dev only — production builds render correctly.

**Rule:** Before treating an empty `nuqs`-driven section as a bug, check a production build.

**Lift when:** It no longer reproduces in `next dev` after a Next.js or nuqs upgrade.

---

## 3. TypeScript 7 and ESLint 10 break the lint setup

**Status:** Open (stack-level) · **Found:** 2026-10-08

**Symptom:** `pnpm lint` crashes before checking anything:
- TypeScript 7 → `typescript-eslint does not support TS 7.0`
- ESLint 10 → `Error while loading rule 'react/display-name': contextOrFilename.getFilename is not a function`

**Cause / trigger:** `pnpm add -D typescript` or `eslint` without a version installs the newest major. `typescript-eslint` (used by `eslint-config-next`) doesn't support TS 7 yet, and `eslint-plugin-react` doesn't support ESLint 10 yet. `create-next-app` (Next 16.3) installs TypeScript 5.9 and ESLint 9, which work.

**Tried:** TypeScript 6 with ESLint 10 — still fails on the React plugin.

**Rule:** Keep the TypeScript and ESLint majors `create-next-app` installs (TS 5.9, ESLint 9). Never upgrade either major on its own — check that `typescript-eslint` and `eslint-plugin-react` support it first.

**Lift when:** `typescript-eslint` supports TS 7 and `eslint-plugin-react` supports ESLint 10, and `pnpm lint` passes on a test project with both.

---

## 4. MSW 3 renames the server option the API client uses

**Status:** Open (stack-level) · **Found:** 2026-10-12

**Symptom:** `pnpm typecheck` fails wherever `server.listen({ onUnhandledRequest })` is called (the API client did until 2026-10-15; Vitest setups still may): `'onUnhandledRequest' does not exist in type …`.

**Cause / trigger:** `pnpm add -D msw` without a version installs MSW 3, which renamed `onUnhandledRequest` to `onUnhandledFrame` (and may change more). The template is built and tested on MSW 2.

**Rule:** Install `msw@2` (`docs/PROJECT-SETUP.md` §13). Don't upgrade MSW on its own.

**Lift when:** the template is migrated to MSW 3 deliberately — check `getResponse` in `lib/api/client.ts` (#7), `lib/mocks/server.ts`, `handlers.ts` and `browser.ts` against the MSW 3 migration guide, and re-run unit + e2e tests.

---

## 5. Lightning CSS turns pseudo-element selector lists into invalid `:is()`

**Status:** Open (stack-level) · **Found:** 2026-10-15

**Symptom:** A CSS Module rule like `.a::before, .b::after { … }` silently does nothing in the browser.

**Cause / trigger:** Turbopack's CSS compiler (Lightning CSS) rewrites the list as `:is(.a::before, .b::after)`. Pseudo-elements aren't allowed inside `:is()`, so browsers drop the whole rule.

**Rule:** In CSS Modules, write one selector per rule when it has a pseudo-element. When CSS behaves differently from its source, compare the *compiled* CSS (`.next/static/chunks/*.css`) — Lightning CSS also rewrites invalid declarations rather than dropping them.

**Lift when:** Lightning CSS stops folding pseudo-element lists into `:is()` (re-test after Next.js upgrades).

---

## 6. `next/script` `beforeInteractive` doesn't run before first paint (App Router)

**Status:** Open (stack-level) · **Found:** 2026-10-15

**Symptom:** A saved preference (e.g. dark mode) applied late — a flash of the default theme — and the script showed up as a late task in Lighthouse.

**Cause / trigger:** In the App Router, `beforeInteractive` scripts are injected by Next's client runtime, not parsed with the `<head>`.

**Rule:** Pre-paint scripts (theme / preferences) are a plain `<script>{CODE}</script>` in the root layout's `<head>`. React emits the text verbatim — no `dangerouslySetInnerHTML` needed. Before enforcing CSP (`CLAUDE.md` §6), allow it by hash.

**Lift when:** Next.js runs `beforeInteractive` before first paint in the App Router.

---

## 7. MSW fetch interception lost after edits in `next dev`

**Status:** Fixed — rule remains (stack-level) · **Found:** 2026-10-15

**Symptom:** After any code edit in `next dev`, mocked API calls failed with `fetch failed: ENOTFOUND api.mock.invalid`.

**Cause / trigger:** On reload Next re-wraps `globalThis.fetch` around the native fetch it captured first, bypassing MSW's interceptor; MSW won't re-patch.

**Tried:** Starting MSW once per process with `setupServer().listen()` in `lib/api/client.ts` (the template before 2026-10-15) — works for the first request only.

**Fix / rule:** `lib/api/client.ts` answers mock calls with MSW `getResponse(handlers, request)` instead of patching `fetch`; unmatched requests fall through to the real `fetch`. Don't reintroduce `server.listen()` in app code — `lib/mocks/server.ts` is for Vitest.

**Lift when:** Never needed as long as the client uses `getResponse`.
