// Shared by kit-update.mjs and updates.mjs. Node only, no shell syntax — runs the same on macOS, Windows and Linux.
// The Windows-specific parts are pure functions (toolCommand, quoteWin, plain, samePath, setJsonField) so the
// kit's tests check both platforms from any machine.
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, readFileSync, realpathSync, rmSync } from "node:fs";
import path from "node:path";

export const PKG = "@applab/next-kit";

// Never wait for a password or host-key prompt nobody can answer: HTTPS (GIT_TERMINAL_PROMPT) and SSH (BatchMode).
// A developer's own SSH setup (GIT_SSH_COMMAND / GIT_SSH, e.g. PuTTY on Windows) is left alone.
const gitEnv = { ...process.env, GIT_TERMINAL_PROMPT: "0", ...(process.env.GIT_SSH_COMMAND || process.env.GIT_SSH ? {} : { GIT_SSH_COMMAND: "ssh -o BatchMode=yes" }) };
export const quiet = { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], env: gitEnv };

// The old Windows console (cmd / PowerShell outside Windows Terminal and VS Code) can't draw ✔ ✖ • ℹ — use plain text there.
const ASCII = { "✔": "OK", "✖": "X", "•": "*", "ℹ": "i", "→": "->", "—": "-", "…": "...", "⚠": "!" };
export function plain(s, platform = process.platform, env = process.env) {
  if (platform !== "win32" || env.WT_SESSION || env.TERM_PROGRAM === "vscode") return s;
  return s.replace(/[✔✖•ℹ→—…⚠]/g, (c) => ASCII[c]);
}
export const write = (s) => process.stdout.write(plain(s));
export const log = (s = "") => write(s + "\n");
export function fail(s) { log(`✖ ${s}`); process.exit(2); }

export const cmp = (a, b) => { const x = a.split(".").map(Number), y = b.split(".").map(Number); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; };
export const major = (v) => v.split(".")[0];

/** Enough of semver ranges for advisories: "a || b", each part space-separated comparators (>=, >, <=, <, =). */
export function satisfies(v, range) {
  return range.split("||").some((part) => {
    const comparators = part.replace(/([<>=]+)\s+/g, "$1").trim().split(/\s+/).filter(Boolean);
    return comparators.length > 0 && comparators.every((c) => {
      const m = c.match(/^(>=|<=|>|<|=)?v?(\d+\.\d+\.\d+)/);
      if (!m) return false;
      const d = cmp(v, m[2]);
      return { ">=": d >= 0, "<=": d <= 0, ">": d > 0, "<": d < 0, "=": d === 0 }[m[1] ?? "="];
    });
  });
}

/** One argument for cmd.exe: left alone when it's plain, otherwise double-quoted. */
export function quoteWin(arg) {
  return /^[\w@./:=+,-]+$/.test(arg) ? arg : `"${arg.replace(/"/g, '""')}"`;
}

/**
 * How to start `pnpm` or `claude` on this platform → { file, args, shell }.
 * pnpm: the same pnpm that runs this script (npm_execpath) — no shell, on every platform.
 * Otherwise on Windows: through cmd.exe, which finds both `x.cmd` (npm installs) and `x.exe` (native installers).
 */
export function toolCommand(name, args, { platform = process.platform, env = process.env, node = process.execPath } = {}) {
  const exec = env.npm_execpath ?? "";
  if (name === "pnpm" && /pnpm/i.test(path.win32.basename(exec))) { // win32.basename splits on both / and \
    if (/\.[cm]?js$/i.test(exec)) return { file: node, args: [exec, ...args], shell: false };
    return { file: exec, args, shell: false };
  }
  if (platform === "win32") return { file: name, args: args.map(quoteWin), shell: true };
  return { file: name, args, shell: false };
}

export function run(name, args, cwd, extra = {}) {
  const c = toolCommand(name, args);
  return spawnSync(c.file, c.args, { cwd, encoding: "utf8", shell: c.shell, windowsHide: true, ...extra });
}

/** Same folder? Windows paths ignore letter case, and either side may be a symlink. */
export function samePath(a, b, platform = process.platform) {
  const p = platform === "win32" ? path.win32 : path.posix;
  const norm = (x) => { let r = p.resolve(x); try { r = realpathSync(r); } catch { /* keep resolved */ } return platform === "win32" ? r.toLowerCase() : r; };
  return norm(a) === norm(b);
}

/** Set a top-level JSON field, keeping the file's indent, line endings (CRLF on Windows checkouts) and final newline. */
export function setJsonField(text, key, value) {
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const indent = text.match(/^[ \t]+(?=")/m)?.[0] ?? "  ";
  const out = JSON.stringify({ ...JSON.parse(text), [key]: value }, null, indent).replace(/\n/g, eol);
  return out + (/\r?\n$/.test(text) ? eol : "");
}

/** Remove a temp folder; git marks its object files read-only and Windows may hold a lock for a moment. */
export function removeDir(dir) {
  try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* temp folder — the OS cleans it up */ }
}

/** The kit entry in package.json: "<repo>#kit-vX.Y.Z&path:/kit" → { repoSpec, current }, or null. */
export function kitSpec(pkg) {
  const spec = pkg.dependencies?.[PKG] ?? pkg.devDependencies?.[PKG];
  const m = spec?.match(/^(.*)#kit-v(\d+\.\d+\.\d+)&path:\/kit$/);
  return m ? { spec, repoSpec: m[1], current: m[2] } : spec ? { spec } : null;
}

/** Git URLs to try for a package.json repo spec — SSH first for github:, then HTTPS. */
export function gitUrls(repo) {
  const gh = repo.match(/^github:([^/]+\/[^/#]+)$/);
  if (gh) return [`git@github.com:${gh[1]}.git`, `https://github.com/${gh[1]}.git`];
  return [repo.replace(/^git\+/, "")];
}

/** Kit releases (tags kit-vX.Y.Z) on the starter repo. */
export function listTags(repo) {
  for (const url of gitUrls(repo)) {
    try {
      const out = execFileSync("git", ["ls-remote", "--tags", url], quiet);
      return [...out.matchAll(/refs\/tags\/kit-v(\d+\.\d+\.\d+)\r?$/gm)].map((t) => t[1]);
    } catch { /* try the next URL form */ }
  }
  return [];
}

/** { latestSafe, latestAny } newer than current; "safe" = same major. */
export function kitReleases(repoSpec, current) {
  const tags = listTags(repoSpec);
  const newer = tags.filter((v) => cmp(v, current) > 0).sort(cmp);
  return { tags, latestSafe: newer.filter((v) => major(v) === major(current)).at(-1), latestAny: newer.at(-1) };
}

/** Back up files, and give back a function that puts them back exactly and re-installs from the lockfile. */
export function backup(root, files) {
  const saved = files.map((f) => path.join(root, f)).filter(existsSync).map((f) => { copyFileSync(f, f + ".updates.bak"); return f; });
  return {
    restore() {
      for (const f of saved) { copyFileSync(f + ".updates.bak", f); rmSync(f + ".updates.bak"); }
      run("pnpm", ["install", "--frozen-lockfile"], root);
    },
    discard() { for (const f of saved) rmSync(f + ".updates.bak", { force: true }); },
  };
}

/** Install, lint, typecheck, unit tests (+ build). Returns the name of the failed step, or null. */
export function runChecks(root, { full = false, install = true } = {}) {
  const steps = [
    ...(install ? [["Install", ["install"]]] : []),
    ["Lint", ["lint"]],
    ["Typecheck", ["typecheck"]],
    ["Unit tests", ["exec", "vitest", "run"]],
    ...(full ? [["Production build", ["build"]]] : []),
  ];
  for (const [name, cmd] of steps) {
    write(`• ${name} … `);
    const r = run("pnpm", cmd, root);
    if (r.status !== 0) {
      log("✖ failed\n");
      log(((r.stdout ?? "") + (r.stderr ?? "")).trim().split(/\r?\n/).slice(-25).join("\n"));
      return name;
    }
    log("✔");
  }
  return null;
}

export function readJson(file) {
  try { return JSON.parse(readFileSync(file, "utf8")); } catch { return null; }
}
