// pnpm release — the only way to release the kit. Refuses unless everything is safe for projects:
//   clean git tree · version higher than the last kit tag · a CHANGELOG section for it · tests + typecheck pass
//   (the tests include the public-API check: removing/renaming an export needs a MAJOR version).
// Then creates the tag kit-vX.Y.Z locally. Pushing the tag is a separate, explicit step.
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const pkg = JSON.parse(readFileSync("package.json", "utf8"));
const v = pkg.version;
const pnpm = process.platform === "win32" ? "pnpm.cmd" : "pnpm";
const git = (...a) => execFileSync("git", a, { encoding: "utf8" }).trim();
const stop = (msg) => { console.log(`✖ ${msg}`); process.exit(1); };
const cmp = (a, b) => { const x = a.split(".").map(Number), y = b.split(".").map(Number); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; };

if (git("status", "--porcelain")) stop("Commit your kit changes first — the tag must point at exactly what was tested.");
const tags = git("tag", "--list", "kit-v*").split("\n").filter(Boolean).map((t) => t.slice(5));
if (tags.includes(v)) stop(`kit-v${v} already exists — raise the version in package.json.`);
// Compared within the same major, so a fix for projects still on 1.x can follow a 2.0.0.
const major = v.split(".")[0];
const last = tags.filter((t) => t.split(".")[0] === major).sort(cmp).at(-1);
if (last && cmp(v, last) <= 0) stop(`package.json version ${v} must be higher than the last ${major}.x release ${last}.`);
if (!new RegExp(`^## ${v.replace(/\./g, "\\.")}\\b`, "m").test(readFileSync("CHANGELOG.md", "utf8"))) stop(`CHANGELOG.md has no "## ${v}" section — say what changed (and for a major: what projects must change).`);
for (const [name, cmd] of [["Tests", ["test"]], ["Typecheck", ["typecheck"]]]) {
  const r = spawnSync(pnpm, cmd, { stdio: "inherit", shell: process.platform === "win32" });
  if (r.status !== 0) stop(`${name} failed — not released.`);
}
git("tag", `kit-v${v}`);
console.log(`\n✔ Tagged kit-v${v}. Publish it (needs the OK to push):  git push origin kit-v${v}`);
