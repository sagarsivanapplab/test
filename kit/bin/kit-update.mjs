#!/usr/bin/env node
// pnpm kit:update — moves this project to a newer @applab/next-kit and proves nothing broke.
//
//   pnpm kit:update               newest minor / patch release (safe updates only)
//   pnpm kit:update --major       also allow a new major version (may need code changes — read the notes)
//   pnpm kit:update --to 1.4.0    a specific version
//   pnpm kit:update --check       only say whether an update exists (exit 10 if one does)
//   pnpm kit:update --full        also run a production build (slower, closest to the PR pipeline)
//
// Steps: find the kit releases (git tags kit-vX.Y.Z on nextjs-starter) → change the version in package.json →
// pnpm install → lint, typecheck, unit tests (+ build with --full). If ANY step fails, package.json and
// pnpm-lock.yaml are restored and re-installed: the project is exactly as before. Nothing is committed.
// Runs the same on macOS, Windows and Linux (Node only, no shell syntax).
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { PKG, backup, cmp, fail, kitReleases, kitSpec, log, major, runChecks } from "./lib.mjs";

const root = process.cwd();
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const toIndex = args.indexOf("--to");
const target = toIndex >= 0 ? args[toIndex + 1] : null;

const pkgPath = path.join(root, "package.json");
const pkgText = readFileSync(pkgPath, "utf8");
const kit = kitSpec(JSON.parse(pkgText));
if (!kit) fail(`${PKG} is not in package.json — this project isn't connected to the kit yet.`);
if (!kit.current) fail(`Unexpected ${PKG} entry "${kit.spec}" — expected "<repo>#kit-vX.Y.Z&path:/kit".`);
const { repoSpec, current } = kit;

const { tags, latestSafe, latestAny } = kitReleases(repoSpec, current);
if (!tags.length) fail("No kit releases found (git tags kit-vX.Y.Z). Do you have git access to nextjs-starter? See kit/README.md → GitHub access.");
const next = target ?? (flag("--major") ? latestAny : latestSafe);

if (flag("--check")) {
  if (!latestAny) { log(`✔ ${PKG} ${current} is the newest release.`); process.exit(0); }
  log(`Update available: ${current} → ${latestSafe ?? "(no minor/patch)"}${latestAny !== latestSafe ? `; new major ${latestAny} (pnpm kit:update --major)` : ""}`);
  process.exit(10);
}
if (target && !tags.includes(target)) fail(`kit-v${target} doesn't exist. Releases: ${tags.sort(cmp).join(", ")}`);
if (!next) {
  log(latestAny ? `✔ No minor/patch update. A new MAJOR version ${latestAny} exists — read its notes, then: pnpm kit:update --major` : `✔ ${PKG} ${current} is the newest release.`);
  process.exit(0);
}

log(`\n${PKG}: ${current} → ${next}${major(next) !== major(current) ? "  (MAJOR — may need code changes)" : ""}\n`);

const saved = backup(root, ["package.json", "pnpm-lock.yaml"]);
writeFileSync(pkgPath, pkgText.replace(`#kit-v${current}&path:/kit`, `#kit-v${next}&path:/kit`));

const failed = runChecks(root, { full: flag("--full") });
if (failed) {
  saved.restore();
  log(`\n✖ ${next} did not pass "${failed}". The project is back on ${current}, exactly as before.`);
  log(`  Read the kit notes for ${next} (node_modules/${PKG}/CHANGELOG.md after updating, or nextjs-starter/kit/CHANGELOG.md).`);
  process.exit(1);
}
saved.discard();
log(`\n✔ ${PKG} is now ${next}; every check passed.`);
printNotes(current, next);
log(`\nNext: run the app if the notes mention something visible, then commit package.json + pnpm-lock.yaml and open a PR.`);

function printNotes(from, to) {
  const file = path.join(root, "node_modules", ...PKG.split("/"), "CHANGELOG.md");
  if (!existsSync(file)) return;
  const sections = readFileSync(file, "utf8").split(/^(?=## )/m).filter((s) => {
    const v = s.match(/^## (\d+\.\d+\.\d+)/)?.[1];
    return v && cmp(v, from) > 0 && cmp(v, to) <= 0;
  });
  if (sections.length) log(`\nWhat changed:\n\n${sections.join("").trim()}`);
}
