# @applab/next-kit

Shared code every project built from nextjs-starter **uses and keeps updated** — instead of a copy that drifts.
Projects install it from a git tag (`kit-vX.Y.Z`) and never edit it.

| Import | What |
|---|---|
| `@applab/next-kit/security/rate-limit` | `rateLimit()`, `clientIp()`, `resetRateLimits()` — in-memory, per instance |
| `@applab/next-kit/security/secret` | `secretMatches()` — constant-time secret comparison |
| `@applab/next-kit/csp-report` | `POST` handler for `app/api/csp-report/route.ts` |
| `@applab/next-kit/vitals` | `POST` handler for `app/api/vitals/route.ts` |

In a project these are re-exported once (`lib/security/*.ts`, the two route files), so project code imports
`@/lib/security/...` as before.

## In a project

One command shows everything new — plugins, kit, security fixes and starter notes — and one applies the safe part:

```bash
pnpm updates               # check only, changes nothing
pnpm updates --apply       # plugins + kit minor/patch + security fixes in the same major — checked, restored if anything fails
pnpm updates --seen        # after handling the starter notes it lists
```

Never applied automatically: major versions (kit or packages) and starter notes — each line says what to do.
Plugin updates are per machine (they need the `claude` command); restart Claude Code afterwards.
Same commands on macOS and Windows (PowerShell, cmd, Git Bash), with Claude Code installed by npm or the native installer. In the old Windows console the symbols print as plain text (OK, X, *).

Just the kit:

```bash
pnpm kit:update            # newest minor / patch: install, lint, typecheck, unit tests — restored if anything fails
pnpm kit:update --check    # is there an update?
pnpm kit:update --major    # also a new major (read its CHANGELOG notes first)
pnpm kit:update --full     # also a production build
```

Then commit `package.json` + `pnpm-lock.yaml` and open a PR — the PR pipeline runs everything else (e2e, axe).

## Moving an existing project onto the kit

For a project started before the kit, which has its own copies of `lib/security/*`, `app/api/csp-report/route.ts` and `app/api/vitals/route.ts`. Once, in its own branch and PR:

1. **GitHub access** on your machine and in the project's pipeline — see the next section.
2. **Compare the copies with the kit** (`kit/src/` on nextjs-starter). A project-only change in a copy is lost in step 4: if every project should have it, add it to the kit and release first; if only this project needs it, keep that file as it is and move only the others.
3. **Install the newest release** (highest tag from `git ls-remote --tags git@github.com:mani-applab/nextjs-starter.git "kit-v*"`):
   ```bash
   pnpm add "github:mani-applab/nextjs-starter#kit-vX.Y.Z&path:/kit"
   ```
4. **Replace the copies with one-line re-exports** — the same files as in nextjs-starter, so imports elsewhere don't change:

   | File | Content |
   |---|---|
   | `lib/security/rate-limit.ts` | `import "server-only";` + `export * from "@applab/next-kit/security/rate-limit";` |
   | `lib/security/secret.ts` | `import "server-only";` + `export * from "@applab/next-kit/security/secret";` |
   | `app/api/csp-report/route.ts` | `export { POST } from "@applab/next-kit/csp-report";` |
   | `app/api/vitals/route.ts` | `export { POST } from "@applab/next-kit/vitals";` |

   Copy the files from nextjs-starter to get their "never edit it here" comment too.
5. **Let Next and Vitest compile the kit** (it ships TypeScript): `transpilePackages: ["@applab/next-kit"]` in `next.config.ts`, and `server: { deps: { inline: ["@applab/next-kit"] } }` under `test` in `vitest.config.mts`.
6. **Remove the project's tests of the copied code** (`tests/unit/csp-report.test.ts`, `security.test.ts`, `vitals.test.ts`) — they live in the kit now. Keep any test of the project's own use of them.
7. **`package.json`:** add the scripts `"kit:update": "next-kit-update"` and `"updates": "next-kit-updates"`, and a top-level `"applab": { "starterNotesSeen": "<date>" }`. Use the date of the newest starter CHANGELOG entry the project has already taken over — `pnpm updates` lists the notes after it.
8. **Check:** `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, then `pnpm updates`. Commit and open a PR; the PR pipeline needs `GITHUB_KIT_TOKEN` before it can install.

## GitHub access — once per machine and per pipeline

nextjs-starter is private, and pnpm always fetches git dependencies over **HTTPS** — even for `github:` or `git+ssh:` specs. Without access, `pnpm install` fails with `ERR_PNPM_GIT_RESOLVE_FAILED … Repository not found`.

- **Developers** (read access to `mani-applab/nextjs-starter` needed), one of:
  - Git signed in to GitHub over HTTPS — Git for Windows' credential manager prompts on the first install; on Mac, `gh auth login`.
  - Already using SSH keys: send only `mani-applab` repos over SSH, once:
    ```bash
    git config --global url."git@github.com:mani-applab/".insteadOf "https://github.com/mani-applab/"
    ```
- **Pipeline:** a fine-grained GitHub token with **Contents: read-only** on `nextjs-starter` only, stored as the secret pipeline variable `GITHUB_KIT_TOKEN`. `azure-pipelines.pr.yml` passes it to the install step for that step only — nothing is written to the agent's git config.

## Changing the kit

Rule of thumb: **should projects already running get this?** Yes → it belongs here. Only about starting a project → the template.

1. Change `src/`, add or update a test in `tests/`.
2. Raise `version` in `package.json` — patch = fix, minor = new and compatible, **major = projects must change code**.
3. Add a `## X.Y.Z` section to `CHANGELOG.md`. For a major, list exactly what projects must change.
4. New export? `pnpm exports:record`, so it's protected from accidental removal.
5. Get the change onto `main` first (merged PR), and release from an up-to-date `main` — a tag made on a feature branch points at a commit `main` may never contain. Then `pnpm release` — it refuses unless the tree is clean, the version is new, the CHANGELOG has it and tests + typecheck pass. It creates the tag locally; pushing the tag (`git push origin kit-vX.Y.Z`) publishes it.

Setup once: `pnpm install` in this folder (its own dev dependencies; `node_modules/` is git-ignored).
