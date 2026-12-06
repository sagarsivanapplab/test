// `pnpm secrets`: run secretlint on every file git tracks (dotfiles included). Plain Node instead of
// `git ls-files | xargs …`, so it runs on Windows too — files are passed in batches to stay under
// Windows' command-line length limit.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

const listed = spawnSync("git", ["ls-files", "-z"], { encoding: "utf8" });
if (listed.status !== 0) {
  console.error("pnpm secrets: not a git repository (or git is not installed).");
  process.exit(1);
}
const files = listed.stdout.split("\0").filter((f) => f && existsSync(f));
if (files.length === 0) {
  console.log("pnpm secrets: no tracked files yet — commit first, or the pre-commit hook scans staged files.");
  process.exit(0);
}

const secretlint = path.join("node_modules", "secretlint", "bin", "secretlint.js");
const BATCH = 200;
let failed = false;
for (let i = 0; i < files.length; i += BATCH) {
  const run = spawnSync(process.execPath, [secretlint, ...files.slice(i, i + BATCH)], { stdio: "inherit" });
  if (run.status !== 0) failed = true;
}
process.exit(failed ? 1 : 0);
