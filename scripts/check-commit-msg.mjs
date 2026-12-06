// Git commit-msg hook (via .husky/commit-msg): reject AI attribution in commit messages (CLAUDE.md §3).
// Node instead of grep, so it behaves the same on macOS, Linux and Windows.
import { readFileSync } from "node:fs";

const file = process.argv[2];
if (!file) process.exit(0);

const message = readFileSync(file, "utf8")
  .split(/\r?\n/)
  .filter((line) => !line.startsWith("#")) // git's comment lines in the editor template
  .join("\n");

const ATTRIBUTION = /co-authored-by:.*(claude|anthropic)|generated with.*claude|noreply@anthropic\.com/i;
if (ATTRIBUTION.test(message)) {
  console.error("commit-msg: remove the Claude / AI attribution line from the commit message (CLAUDE.md §3).");
  process.exit(1);
}
