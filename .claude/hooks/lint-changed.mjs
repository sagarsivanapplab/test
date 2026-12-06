// Claude Code PostToolUse hook: lint the file Claude just edited. Plain Node — runs the same on macOS,
// Linux and Windows. .claude/settings.json starts it with a `node -e` loader that contains no `$VAR`:
// hook commands run in bash on macOS / Linux / Git Bash but in PowerShell on Windows without Git Bash,
// and the two expand variables differently. (Exec form with `args` would be cleaner, but isn't
// supported by every Claude Code version the team uses — tested on 2.1.92.)
// On ESLint errors: exit 2, so the output goes back to Claude to fix before it moves on.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const LINTED = /\.(ts|tsx|js|jsx|mjs)$/;

let input = {};
try {
  input = JSON.parse(readFileSync(0, "utf8"));
} catch {
  process.exit(0);
}

const projectDir = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
const file = input.tool_input?.file_path;
if (!file || !LINTED.test(file) || !existsSync(file)) process.exit(0);

// Unscaffolded template: nothing to lint with yet. Call ESLint's JS entry with node directly —
// node_modules/.bin/eslint is a .cmd shim on Windows, which can't be spawned without a shell.
const eslint = path.join(projectDir, "node_modules", "eslint", "bin", "eslint.js");
if (!existsSync(eslint)) process.exit(0);

const result = spawnSync(process.execPath, [eslint, "--no-warn-ignored", path.resolve(projectDir, file)], {
  cwd: projectDir,
  encoding: "utf8",
});

if (result.status !== 0) {
  process.stderr.write(`ESLint failed for ${file} — fix before continuing (CLAUDE.md §3):\n${result.stdout}${result.stderr}`);
  process.exit(2);
}
process.exit(0);
