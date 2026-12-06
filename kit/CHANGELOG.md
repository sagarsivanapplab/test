# @applab/next-kit — changes

Each release is a git tag `kit-vX.Y.Z` on nextjs-starter, made with `pnpm release` in `kit/`. Projects update with `pnpm kit:update`.
**Patch** (1.0.x) = a fix · **minor** (1.x.0) = something new, nothing breaks · **major** (x.0.0) = projects may need code changes — say exactly which, step by step.

## 1.1.0

- **`pnpm updates`** — one check for everything new in a project: team Claude Code plugins, kit releases, security fixes (`pnpm audit`) and the starter's "Existing projects" notes. Changes nothing.
- **`pnpm updates --apply`** — applies the safe ones: plugins, the kit's newest minor / patch, and security fixes within the same major (only versions old enough for the supply-chain guard). Every code change runs install, lint, typecheck and unit tests, and is put back exactly as before if any fail. Majors and starter notes are only listed.
- **`pnpm updates --seen`** — marks the starter notes as handled (`applab.starterNotesSeen` in `package.json`).
- macOS and Windows: pnpm is started the way the project's own `pnpm` runs (no shell), `claude` is found whether it's an npm or a native install, Windows paths compare without letter case, `package.json` keeps its line endings (CRLF on Windows), and git never waits on a password prompt.
- **To use it in a project:** add `"updates": "next-kit-updates"` to the `package.json` scripts.

## 1.0.0

- First release, moved from the template so projects get updates without copying files: `security/rate-limit`, `security/secret`, the CSP-report route (`csp-report`) and the Web Vitals route (`vitals`).
- CSP reports from Safari's `webkit-masked-url://` (browser extensions) are dropped as noise, like other extension reports.
- `rateLimit()` throws a clear error when `limit` or `windowMs` is 0 or negative, instead of silently blocking every request.
- `pnpm kit:update` in a project: moves to the newest kit release, runs lint, typecheck and unit tests, and puts everything back if any fail.
- `pnpm release` here: tags a version only when tests and typecheck pass and the CHANGELOG has it; removing or renaming an export needs a major version.
