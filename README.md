# Next.js team starter

The team's standard setup for new frontend projects: **Next.js (App Router) consuming any backend API** (.NET, Laravel, WordPress, Drupal…). It gives every project the same rules, folder structure, rendering approach and quality gates, and makes Claude Code follow them automatically.

## What's in here

| File | Purpose |
|---|---|
| `CLAUDE.md` | The project rulebook. Claude Code reads it every session. Starts as a template with `{{placeholders}}` |
| `docs/QUICKSTART.md` | For anyone joining a project: understand it, set up, pick up work mid-way, day-to-day flow, support and troubleshooting — about 30 minutes |
| `docs/ARCHITECTURE.md` | One-page overview for the team and leads: architecture diagram, how to start a project, open decisions |
| `docs/PROJECT-SETUP.md` | The why behind the rules: stack, rendering & caching, backend integration, a11y, SEO, performance, security |
| `docs/known-issues.md` | Incident log. Starts with two stack-level issues carried over from earlier projects |
| `eslint.project-rules.mjs` | Key rules enforced by ESLint (no mock imports, no `fetch` in components, no CDN libraries, `next/image` only, logical RTL classes, no raw hex/px, no hardcoded text, strict `jsx-a11y`, `server-only` in `lib/api`/`lib/auth`…) |
| `lib/i18n/messages.test.ts` | Vitest: every locale has every translation key, none empty |
| `styles/contrast.test.ts` | Vitest: every colour pair the design uses meets 4.5:1 / 3:1 |
| `scripts/clamp.mjs` | `pnpm token:clamp 14 18 1400 1920` → a ready-to-paste fluid `clamp()` token |
| `azure-pipelines.pr.yml` | PR gate: lint, typecheck, Vitest, `pnpm audit`, Playwright + axe. Make it a required branch-policy build per project |
| `.azuredevops/pull_request_template.md` | PR checklist — the manual checks CI can't do |
| `.husky/pre-commit` + `lint-staged.config.mjs` | Pre-commit: ESLint fix + Prettier on staged files, translation and contrast checks when those files change |
| `tests/e2e/layout.spec.ts` | Playwright: every locale × 320/768/1280/1536/1920 (phone, tablet, laptop at 150% / 125% scaling, desktop) — no horizontal overflow, no axe violations, opt-in visual snapshots |
| `tests/e2e/markup.spec.ts` | Playwright: every template's server HTML passes `html-validate` in every locale (page list shared in `tests/e2e/pages.ts`) |
| `.husky/commit-msg` + `.secretlintrc.json` | Git hooks: reject AI attribution in commit messages; block committed secrets |
| `tests/unit/stories.test.ts` + `.storybook/` | Every `components/ui` primitive must have a story; Storybook has an LTR / RTL toolbar switch and runs axe on every story |
| `kit/` → `@applab/next-kit` | **Shared code projects keep updated**: security helpers, CSP-report and Web Vitals routes. Projects install it from a git tag and update with `pnpm kit:update` (checks run, restored if anything fails); `pnpm updates` checks kit, plugins, security fixes and starter notes at once. See `kit/README.md` |
| `lib/security/` + `app/api/revalidate/route.ts` | Constant-time secret check and rate limiter (re-exported from the kit), and a hardened CMS webhook — tested by the kit and `revalidate.test.ts` |
| `lib/adapters/` + `lib/mocks/fixtures/` | Reference backend adapters (.NET, Laravel, WordPress, Drupal, SharePoint) with sample responses and tests; `/scaffold` keeps the project's one |
| `tests/contract/` | `pnpm test:contract` — checks the real API against the adapters (skipped in normal runs) |
| `app/api/revalidate/sharepoint/` + `lib/adapters/sharepoint/token.ts` | SharePoint / Graph webhook (validation handshake, `clientState`) and Entra ID app token |
| `CHANGELOG.md` | What changed in the template, so existing projects can pick up improvements |
| `lib/api/client.ts` + `errors.ts`, `lib/mocks/server.ts` | The API client (`getPublic` / `getPrivate`, timeouts, Zod, typed errors) — answers from the MSW handlers when mocks are on (dev, `next build` and `next start` alike) |
| `playwright.config.ts`, `vitest.config.mts`, `next.config.ts`, `.storybook/`, `.prettierrc.json`, `.env.example` | Tested configs: e2e on a prod build with mocks (port 3100), unit tests, Next config (`agentRules: false` keeps Next out of `CLAUDE.md`), Storybook, Tailwind class sorting |
| `.claude/settings.json` + `.claude/hooks/lint-changed.mjs` | After every file Claude edits, ESLint runs on it; failures go back to Claude to fix |
| `.claude/rules/` | Detailed rules (backend, accessibility, performance, security, i18n/RTL, styling, design → code) that load only when Claude works on matching files — keeps `CLAUDE.md` short |
| `.claude/settings.json` → team plugins | `frontend-core` always (accessibility, W3C, headings, WebP, design QA, wireframe → page, go-live check `launch-check`, `pr-reviewer` and the other review agents); `frontend-gov` (Mada) and `frontend-public` (SEO) when the project needs them (see **Team plugins** below) |
| `components/ui/Icon.tsx` + `public/icons/` | Icons as SVG **files**, not SVG code: `<Icon name="home" />` takes the text colour (hover, active, focus), `flip` for RTL, `label` when meaningful; lint blocks inline `<svg>` outside `components/svg/` |
| `app/api/csp-report/` · `app/api/vitals/` + `components/ui/WebVitals.tsx` | CSP violation reports and real-user Core Web Vitals, logged as JSON lines for the monitoring dashboard |
| `.claude/commands/scaffold.md` | The `/scaffold` command that turns this template into a real project |

## New to a project? Start with the quick start

**`docs/QUICKSTART.md`** gets anyone joining a project from zero to running in about **30 minutes** — whether they're starting new work, picking up someone's work in the middle, or supporting a live site. Every project created with `/scaffold` has it, and the project README points to it.

**What it does for you:**

| Step | Time | You end up with |
|---|---|---|
| 1. Understand the project | 5 min | Know what it does, the backend, the pages, and where data comes from |
| 2. Set up your machine | 15 min | Node 24.22.1 + pnpm 12, packages installed, the site running on mock data in English and Arabic (Mac and Windows commands) |
| 3. Check everything works | 5 min | lint, typecheck and unit tests passing; Claude Code trusted with the team skills loaded |
| 4–5. Find your way / pick up mid-way | as needed | Where everything lives; what changed recently, what's in review, what's undecided |
| 6–7. Day to day / support | reference | Task → pull request; how to reproduce and narrow down a bug |

**How to use it:**
1. Open the project folder and read `docs/QUICKSTART.md` top to bottom once — it's short.
2. Run the commands in sections 2 and 3 as written. If something fails, its **Troubleshooting** table lists the usual errors and fixes.
3. Open Claude Code in the project folder and use the example prompts in each section, e.g. *"Explain this project in 10 lines"* or *"Summarise the last 2 weeks of commits and what's still open"*.
4. Keep it open as a reference — sections 6 and 7 cover daily work and support.

It's generic, so it stays correct for every project; project-specific details live in that project's `README.md` and `CLAUDE.md`.

## Starting a new project

**Needs:**
- Node 24 LTS, **24.22.1 or newer** (`nvm install 24 && nvm alias default 24`; `node -v` to check) — minimum versions are in the **Security floor** table, `docs/PROJECT-SETUP.md` §1
- pnpm 12 (`npm install -g pnpm@12` — re-run after switching Node versions; the PR pipeline uses the same major)
- Claude Code — desktop app, terminal or VS Code extension. Terminal: check `claude --version` works (see Troubleshooting if not)
- Access to this repo (it's private — ask the owner to add you), and your SSH key added to GitHub

**Folder and repo names:** lowercase with hyphens, no spaces — `unified-education-record`, not `Unified Education Record`.

### 1. Create the project from the template

Pick one:

- **GitHub:** on this repo click **Use this template → Create a new repository**, then clone your new repo.
- **Azure DevOps** (where most projects live): **Repos → Import repository**, paste this repo's GitHub URL, sign in with a GitHub personal access token when asked, then clone from Azure.
- **Local copy with degit** (then push it wherever the project lives) — needs an SSH key on your GitHub account, because plain `npx degit owner/repo` can't see a private repo. degit leaves out the template's `.git` folder for you:
  ```bash
  npx degit git@github.com:mani-applab/nextjs-starter my-project --mode=git && cd my-project && git init
  ```
- **Local copy with `git clone`** — works over HTTPS with a normal GitHub sign-in (no SSH key needed), and gives clearer errors.
  macOS / Linux / Git Bash / PowerShell 7:
  ```bash
  git clone --depth 1 https://github.com/mani-applab/nextjs-starter my-project && cd my-project && rm -rf .git && git init
  ```
  Windows PowerShell 5.1 (the one built into Windows — it has no `&&` and no `rm -rf`):
  ```powershell
  git clone --depth 1 https://github.com/mani-applab/nextjs-starter my-project; if ($?) { Set-Location my-project; Remove-Item -Recurse -Force .git; git init }
  ```
  > ⚠️ **Deleting `.git` is mandatory.** `git clone` copies the template's `.git` folder, which keeps the project linked to `nextjs-starter`: its history, and `origin` pointing at the template. Leave it and a `git push` from the project would go **into the template**. `rm -rf .git` removes that link; `git init` starts the project's own history. Run it **inside `my-project`** only — check with `pwd` first.
  >
  > Check it worked: `git remote -v` must print **nothing**, and `git log` must say *"does not have any commits yet"*.

  Copying by hand instead? Include the hidden folders — `cp -R nextjs-starter/. my-project/` — then delete `my-project/.git` the same way.

**Before any of these:** you need access to this private repo — the owner adds you under *Settings → Collaborators*, and you accept the invite (email or github.com/notifications). The `&&` in the commands stops at the first failure, so `git init` never runs in the wrong folder.

### 2. Run `/scaffold` — in a fresh Claude Code session, inside the project folder

`/scaffold` lives in the project's `.claude/commands/`, so Claude only finds it when the session **starts in the project folder**.

- **Desktop app:** start a new Code session and choose the project folder.
- **Terminal:**
  ```bash
  cd my-project
  claude
  ```

Then type `/scaffold`. Use a **fresh** session — one that has seen another project may reuse its answers (`/clear` first if needed).

Claude asks 15 questions — name, backend and owner, spec URL, audience, login, languages, Mada, redirects, rich text, webhooks, monitoring, forms, design source (Figma, existing HTML, or "other: screenshots only") — shows a plan, and after you approve it creates the app, installs everything and runs every check. Approve the project's lint hook if Claude Code asks. It **won't commit** without asking you.

### 3. After scaffolding

1. **Commit** (Claude asks first), then push to the project's repo.
2. **Azure DevOps, once per project** (needs portal access): register `azure-pipelines.pr.yml` and make it a **required Build validation** on `main` — steps at the top of the file. Until then PR checks don't block merges.
3. **Fill the plan:** real routes in the `CLAUDE.md` §2 route table and `docs/PROJECT-SETUP.md` §16 page inventory; real design tokens in `styles/tokens.css`; the API spec URL in `gen:types` once the backend has one.
4. Start building — ask Claude in plain language, e.g. *"Build the home page from `docs/design/home.png`"*.

### Works on every OS — macOS, Linux, Windows

Everything you run day to day is a `pnpm` script or `node` — the same command in Terminal, Git Bash, cmd and PowerShell: `pnpm dev`, `pnpm lint`, `pnpm test`, `pnpm test:e2e`, `pnpm preview:mock`, `pnpm test:contract`, `pnpm secrets`. The Claude Code hook and the git hooks are Node scripts too, and `.gitattributes` keeps line endings identical on every machine.

**Windows:**
- Install **Git for Windows** (includes Git Bash — Claude Code and the git hooks use it) and **Node 24**, then `npm install -g pnpm@12`.
- Any terminal works for `pnpm` commands. For the one-off shell commands in this README (cloning, deleting `.git`), use the PowerShell lines where given, or open **Git Bash** in the folder.
- Never write `VAR=value command` in a script or doc — it fails on Windows. Use `cross-env` or a `pnpm` script; `tests/unit/cross-platform.test.ts` enforces this.

### Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `npx degit …` → `could not fetch https://github.com/…` / `could not find commit hash for HEAD` | The repo is private; plain degit downloads without signing in | Use the SSH form above (`git@github.com:… --mode=git`), or *Use this template* |
| PowerShell: `The token '&&' is not a valid statement separator in this version` | Windows PowerShell 5.1 has no `&&` (and no `rm -rf`) | Use the **Windows PowerShell 5.1** line in step 1, or open **Git Bash** / PowerShell 7 |
| `npx degit …` → `SSH authentication failed for https://github.com/…` | Your machine's SSH key isn't on your GitHub account, belongs to a **different** GitHub account, or isn't loaded. (Or you haven't accepted the repo invite yet.) | Run `ssh -T git@github.com` — it must say *"Hi <your-username>!"*. Otherwise add your key under GitHub *Settings → SSH and GPG keys*, or use the **`git clone` over HTTPS** option above |
| `git clone …` → `Repository not found` / `403` | No access yet, or signed in as another GitHub account | Accept the collaborator invite; sign in as the invited account (`gh auth login`, or remove the old github.com entry in Keychain Access) |
| `cd: no such file or directory: my-project`, then a `.git` appears in the wrong folder | The copy command failed but `git init` ran anyway (commands on separate lines) | Use the one-line `&&` commands above. In the wrong folder — and only if `git init` just created it there — `rm -rf .git` |
| `git push` from the project shows `nextjs-starter` | The template's `.git` wasn't deleted after `git clone` | In the project: `rm -rf .git && git init`, then add the project's own remote |
| Project folder ends up named `Unified` | Spaces in the name split it into separate arguments | Use a hyphenated name: `unified-education-record` |
| `/scaffold` → "no /scaffold command in this session" | Claude was started outside the project folder (e.g. your home folder) | Start a new session **in the project folder** |
| `zsh: command not found: claude` | Claude Code's folder `~/.local/bin` isn't on your PATH | Run `~/.local/bin/claude` once, or fix permanently: `echo 'export PATH="$HOME/.local/bin:$PATH"' >> ~/.zshrc && source ~/.zshrc` — or use the desktop app |
| `/scaffold` says the folder "isn't a fresh template" | It was already scaffolded, or has `package.json` / `node_modules` from elsewhere | Start again from a clean copy of the template |
| Install stops with `ERR_PNPM_IGNORED_BUILDS` | pnpm blocks dependency build scripts | `/scaffold` handles it; manually, set each listed package to `false` under `allowBuilds` in `pnpm-workspace.yaml` and re-run |
| `claude` asks to approve a hook | The project's lint-on-edit hook (`.claude/settings.json`) | Approve it — it's what makes Claude fix lint errors as it writes |

## Backends — one template, any API

Everything is the same for every backend except one layer, the **adapter** (`lib/adapters/<backend>/`). It validates the API's raw response and maps it to a shared view model (`lib/adapters/types.ts`), so pages and components never know which backend they're talking to.

```
Pages · components · tests · rules · skills           ← same for every project
        │  getPublic() / getPrivate() + adapter schema
        ▼
lib/adapters/<backend>  — raw shape → NewsItem, …     ← the only backend-specific code
        ▼
.NET · Laravel · WordPress · Drupal · SharePoint Online · other
```

- The template ships a **tested reference adapter for each backend** (a news list): a realistic sample response, its schema and mapping, and a test. A parity test proves all five produce identical view models.
- `/scaffold` asks for the backend, keeps that adapter, deletes the others, and copies the backend's rules ("Backend notes", `docs/PROJECT-SETUP.md` §4) into the project's `CLAUDE.md`.
- **Before switching mocks off:** set `API_BASE_URL` in `.env.local`, then `pnpm test:contract` checks the real API against the adapters and lists every field that differs (`docs/PROJECT-SETUP.md` §5.7).
- **SharePoint Online** adds an Entra ID token helper, a webhook route for SharePoint / Graph notifications, and notes on throttling, image auth and renewing subscriptions.

## Team plugins — skills and the PR reviewer

The team's skills and the `pr-reviewer` agent live in shared plugins from **[`mani-applab/frontend-skills`](https://github.com/mani-applab/frontend-skills)**, not in each project — so a fix to a skill reaches every project at once. Each project enables only the plugins it needs in `.claude/settings.json` (`/scaffold` sets them from your answers); open the project in Claude Code, **trust the folder**, and they load. You need read access to the repo with git set up (SSH key, or `gh auth login` + `gh auth setup-git`) — see its README.

| Plugin | Enabled for | Skills · ask Claude, for example |
|---|---|---|
| `frontend-core` | **Every project** | `a11y-audit` *"Check /news for accessibility"* · `w3c-validate` *"Validate the HTML"* · `heading-hierarchy` *"Fix the heading order"* · `images-webp` *"Convert the images to WebP"* · `wireframe-to-page` *"Build this page from docs/wireframes/about.html"* · `design-qa` *"Does /news match the Figma?"* · `launch-check` *"Are we ready to go stg / prod?"* · `pr-reviewer` agent *"Review my changes"* |
| `frontend-gov` | Qatar government (Mada) | `mada-audit` *"Are we ready for the Mada audit?"* |
| `frontend-public` | Public websites | `seo-audit` *"Check SEO on these pages"* |

To change a project's plugins later: edit `enabledPlugins` in `.claude/settings.json` and commit. What each skill does, updating, and adding a skill: the plugin repo's README. A skill only one project needs can still live in that project's `.claude/skills/`.

## Working in a project

- Just give Claude Code tasks — it follows `CLAUDE.md` and fixes its own lint errors.
- New page → add its row to the §2 route table first; that decides how it renders and caches.
- Found the cause of a bug → entry in `docs/known-issues.md`, one-line rule in `CLAUDE.md` §9.
- Decision made → move it from §10 Open decisions into the rules. TODO done → tick it in §11.
- Keep `CLAUDE.md` for rules only; stories and explanations go in `docs/`.

## Maintaining the template

Improvements that apply to every project (a new lint rule, a better convention, a new stack-level known issue) go into **this template repo**, not only into the project where they were found — so the next project starts with them.
