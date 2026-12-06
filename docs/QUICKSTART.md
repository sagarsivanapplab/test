# Quick start — joining a project built from the starter

For anyone new to the project: to start developing, to pick up work in the middle, or to support it. About **30 minutes** from zero to running.

> In this repo, Claude Code knows the rules (`CLAUDE.md` + `.claude/rules/`). When in doubt, **ask Claude** — example prompts are in each section.

---

## 1. Understand the project (5 min)

Read in this order:

1. **`README.md`** — what this project is and how to run it.
2. **`CLAUDE.md` → "Project"** (top) — backend, languages, audience, design source, acceptance bar.
3. **`CLAUDE.md` §2 route table** — every page, and how it renders and caches.
4. **`docs/ARCHITECTURE.md`** — the big picture: backend adapter, security, what's automated.

The one idea to keep in mind: **this repo is the frontend only.** All data comes from the backend API through `getPublic` (shared, cached) or `getPrivate` (per user, never cached), and is mapped by the adapter in `lib/adapters/`. Pages never call the API directly.

> Ask Claude: *"Explain this project in 10 lines: what it does, the backend, the main pages and where the data comes from."*

---

## 2. Set up your machine (15 min)

**You need:** Node **24.22.1** · pnpm **12** · Git · Claude Code · access to **this repo** and to **[`mani-applab/frontend-skills`](https://github.com/mani-applab/frontend-skills)** (the team plugins — ask the repo owner).

Mac:
```bash
nvm install 24.22.1 && nvm alias default 24.22.1 && npm i -g pnpm@12
```

Windows (PowerShell):
```powershell
nvm install 24.22.1; nvm use 24.22.1; npm i -g pnpm@12
```

The shared kit (`@applab/next-kit`) installs from the private **nextjs-starter** repo, so you also need read access to it, and Git must reach GitHub over HTTPS (pnpm always uses HTTPS):

- Windows: Git for Windows asks you to sign in to GitHub on the first install — that's all.
- Mac, if you use SSH keys for GitHub — run once:
  ```bash
  git config --global url."git@github.com:mani-applab/".insteadOf "https://github.com/mani-applab/"
  ```
  (Or sign in over HTTPS with `gh auth login` instead.)

Then, in the project folder:
```bash
pnpm install
```

If it fails with `Repository not found`, it's the GitHub access above — see *GitHub access* in the kit README.

Create your local settings file from the example — it starts in **mock mode** (fake data, no backend needed):

- Mac: `cp .env.example .env.local`
- Windows: `Copy-Item .env.example .env.local`

Start it:
```bash
pnpm dev
```

Open **http://localhost:3000/en** and **/ar** — both languages should load.

> ⚠️ **pnpm only** — never `npm install` in this project. On Windows PowerShell, `&&` doesn't work: run commands one per line, or use Git Bash.

---

## 3. Check everything works (5 min)

```bash
pnpm lint
pnpm typecheck
pnpm exec vitest run
```

All three should pass on a fresh checkout. (`pnpm test` does the same but keeps watching for changes — handy while coding, stop it with `q`.) If one fails, see **Troubleshooting** below before changing code.

Then open Claude Code **in the project folder**, choose **Trust this folder**, and check the team plugins loaded:

> Ask Claude: *"Which skills and agents do you have in this project?"* — you should see `a11y-audit`, `w3c-validate`, `pr-reviewer` and others.

---

## 4. Find your way around

| Looking for… | It's in |
|---|---|
| A page | `app/[locale]/…` (public) or `app/[locale]/(app)/…` (logged-in) |
| What a page looks like | `components/templates/` → `components/sections/` → `components/ui/` |
| Buttons, inputs, cards (shared pieces) | `components/ui/` — each has a Storybook story: `pnpm storybook` |
| Where data comes from | `lib/api/client.ts` (calls) · `lib/adapters/<backend>/` (mapping) |
| Fake data used in mock mode | `lib/mocks/` |
| Text in English / Arabic | `messages/en.json`, `messages/ar.json` |
| Colours, sizes, spacing | `styles/tokens.css` |
| Rules Claude follows | `CLAUDE.md` + `.claude/rules/*.md` |
| Tests | `tests/unit/`, `tests/e2e/`, and `*.test.ts` next to the code |

---

## 5. Picking up work in the middle

```bash
git pull
git log --oneline -15
git branch -a
```

Then check:

- **Open pull requests** in Azure DevOps (*Repos → Pull requests*) — what's in review.
- **`CLAUDE.md` §10 Open decisions** — what's not decided yet (don't build around it without asking).
- **`CLAUDE.md` §11 Status & TODO** — what's built and what's not.
- **`docs/known-issues.md`** — known problems and their workarounds, before you debug something "new".
- **Updates — kit, team plugins, security fixes, starter notes:** `pnpm updates` lists what's new and changes nothing. `pnpm updates --apply` applies the safe ones, runs the checks, and puts everything back if anything fails; commit the changed files in their own PR. Anything it can't do safely (major versions, starter notes) it lists with what to do.

> Ask Claude: *"Summarise the last 2 weeks of commits and what's still open in CLAUDE.md §10 and §11."*
>
> Continuing someone's branch: *"Check out `feature/xyz`, summarise what it changes, and what looks unfinished."*

---

## 6. Day-to-day: from task to pull request

1. **Branch** from `main` (or `development`): `git checkout -b feature/short-name`
2. **Build with Claude** — describe the task in plain language. It follows the rules and fixes its own lint errors.
   - New page → its row in the `CLAUDE.md` §2 route table first.
   - From a design: *"Build the news page from this Figma frame: <link>"* or *"…from docs/design/news.png"*.
3. **Check:** `pnpm lint`, `pnpm typecheck`, `pnpm exec vitest run` — plus `pnpm test:e2e` for page or layout changes.
4. **Review:** ask *"Is this ready for a PR?"* — the `pr-reviewer` agent reports 🔴 must-fix / 🟡 should-fix. Fix the 🔴s.
   - Before a release to staging or production: *"Are we ready to go stg?"* / *"Are we ready to go prod?"* — the `launch-check` skill lists what blocks it and how to fix each item (`docs/PROJECT-SETUP.md` §18).
5. **Commit and push** — Claude always asks you first. Git hooks check secrets, lint and the message on every commit.
6. **Open the PR** — the template fills in the checklist; tick what applies. The pipeline runs all the tests.

---

## 7. Support and bug fixing

1. **Reproduce in a production build, not only `pnpm dev`** — some issues exist only in dev (`docs/known-issues.md` #2, #7):
   ```bash
   pnpm preview:mock
   ```
   → http://localhost:3300/en
2. **Mock data or the real API?** In `.env.local`, mock mode is `NEXT_PUBLIC_USE_MOCKS=true`. To test against the real backend, set `API_BASE_URL` and turn mocks off. If the API itself changed shape: `pnpm test:contract` lists every field that's different.
3. **Backend problem?** If the API returns wrong or missing data, that's for the backend team — note the endpoint, the request and the response, and pass it on.
4. **Accessibility, HTML or SEO issue reported?** Ask Claude to run the matching skill: *"Check /news for accessibility"*, *"Validate the HTML of /about"*, *"Check SEO on the home page"*.
5. **Write down what you learned** — the cause of a tricky bug goes into `docs/known-issues.md`, with a one-line rule in `CLAUDE.md` §9, so nobody hits it twice.

> Ask Claude: *"Users report <problem> on <page>. Find the likely cause, without changing anything yet."*

---

## 8. Rules that matter most

- **pnpm only** — never `npm install`.
- **No secrets in code** or in `NEXT_PUBLIC_*` variables; `.env.local` is never committed.
- **Every text in every language** — no hardcoded text; add keys to all `messages/*.json`.
- **RTL-safe styles** — `ps-`/`pe-`/`ms-`/`me-`, never `pl-`/`pr-`/`ml-`/`mr-` (lint enforces it).
- **Commits and pushes need your OK** — Claude asks every time; no AI attribution in commit messages.
- **Works on Mac and Windows** — no `VAR=value` commands in scripts; use the `pnpm` scripts.

---

## Troubleshooting — the usual suspects

| Problem | Fix |
|---|---|
| PowerShell: `The token '&&' is not a valid statement separator` | Run commands one per line, or use Git Bash |
| `pnpm build` / `typecheck` fail with `SWC native addon` or `Failed to load native binding` (Mac) | Your home folder is group-writable: run `chmod g-w ~` once |
| `pnpm install` stops with `ERR_PNPM_IGNORED_BUILDS` | In `pnpm-workspace.yaml`, set the listed package to `false` under `allowBuilds`, then re-run |
| Claude doesn't show the team skills | Open Claude Code **in the project folder**, trust it, and check you have access to `mani-applab/frontend-skills` |
| Port 3000 already in use | Another project is running — stop it, or `pnpm dev --port 3001` |
| Page looks empty in `pnpm dev` but fine elsewhere | Known dev-only issue — check with `pnpm preview:mock` first |
| Anything else | `README.md` → Troubleshooting, and `docs/known-issues.md` |
