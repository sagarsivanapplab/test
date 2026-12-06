// The kit's public API: what projects import. Removing or renaming a name breaks every project that uses it,
// so a release that does so must be a MAJOR version (the release check enforces it) with migration notes.
// Adding a name: run `pnpm exports:record` so it's protected too.
import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";

const pkg = JSON.parse(readFileSync("package.json", "utf8"));
const recorded: { major: number; exports: Record<string, string[]> } = JSON.parse(readFileSync("exports.json", "utf8"));

describe("public API", () => {
  for (const [subpath, file] of Object.entries(pkg.exports as Record<string, string>)) {
    test(`${subpath}: nothing removed or renamed`, async () => {
      const mod = await import(`../${file}`);
      const now = Object.keys(mod).sort();
      const missing = (recorded.exports[subpath] ?? []).filter((name) => !now.includes(name));
      const major = Number(String(pkg.version).split(".")[0]);
      if (major === recorded.major) {
        expect(missing, `removed from ${subpath} — that needs a MAJOR version and migration notes`).toEqual([]);
      }
    });
  }
});
