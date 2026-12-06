// @vitest-environment node
// The project must work the same on macOS, Linux and Windows (cmd / PowerShell / Git Bash).
// This fails when shell-specific syntax sneaks into anything people or tools run (README "Windows").
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";

const root = process.cwd();
const read = (f: string) => readFileSync(path.join(root, f), "utf8");

// `VAR=value cmd` (not after cross-env), and POSIX-only commands.
const ENV_PREFIX = /(^|&&|;|\|\|)\s*[A-Z_][A-Z0-9_]*=\S/;
const POSIX_ONLY = [/\bxargs\b/, /\brm\s+-/, /\bcp\s+-/, /\bexport\s+\w+=/, /\$\(/, /`/, /\bchmod\b/, /\bsed\s+-i\b/, /\s&\s*$/];

function problems(command: string): string[] {
  const found: string[] = [];
  const withoutCrossEnv = command.replace(/cross-env(\s+[A-Z_][A-Z0-9_]*=\S+)+/g, "cross-env");
  if (ENV_PREFIX.test(withoutCrossEnv)) found.push("`VAR=value cmd` — use cross-env, or the tool's own env option");
  for (const p of POSIX_ONLY) if (p.test(command)) found.push(`POSIX-only syntax ${p} — use a Node script in scripts/`);
  return found;
}

describe("cross-platform", () => {
  test("package.json scripts use no shell-specific syntax", () => {
    if (!existsSync(path.join(root, "package.json"))) return; // unscaffolded template
    const scripts: Record<string, string> = JSON.parse(read("package.json")).scripts ?? {};
    const bad = Object.entries(scripts).flatMap(([name, cmd]) => problems(cmd).map((p) => `${name}: ${p}`));
    expect(bad).toEqual([]);
  });

  test("Playwright's webServer command sets env through `env`, not inline", () => {
    if (!existsSync(path.join(root, "playwright.config.ts"))) return;
    const command = read("playwright.config.ts").match(/command:\s*`([^`]*)`|command:\s*"([^"]*)"/);
    expect(command, "webServer.command not found").not.toBeNull();
    expect(problems((command?.[1] ?? command?.[2] ?? "").replace(/\$\{[^}]+\}/g, "X"))).toEqual([]);
  });

  test("Claude Code hooks run a Node script, with no shell variables", () => {
    const settings = JSON.parse(read(".claude/settings.json"));
    const hooks = Object.values(settings.hooks ?? {}).flatMap((groups) =>
      (groups as { hooks: { command: string }[] }[]).flatMap((g) => g.hooks),
    );
    for (const h of hooks) {
      // Hooks run in bash (macOS / Linux / Git Bash) or PowerShell (Windows without Git Bash):
      // `$VAR` means different things in each, so the command must not use one.
      expect(h.command, "hook must start with node").toMatch(/^node /);
      expect(h.command, "no $VAR in hook commands — read process.env inside Node instead").not.toMatch(/\$/);
      expect(h.command).toMatch(/\.mjs/);
    }
  });

  test("git hooks only call node / pnpm", () => {
    for (const hook of readdirSync(path.join(root, ".husky")).filter((f) => !f.startsWith("_"))) {
      const lines = read(`.husky/${hook}`).split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
      for (const line of lines) expect(line, `.husky/${hook}`).toMatch(/^(node|pnpm) /);
    }
  });

  test("no shell scripts in the repo, and LF line endings are pinned", () => {
    const shell = readdirSync(path.join(root, ".claude", "hooks")).filter((f) => f.endsWith(".sh"));
    expect(shell).toEqual([]);
    expect(read(".gitattributes")).toMatch(/^\*\s+text=auto\s+eol=lf/m);
  });
});
