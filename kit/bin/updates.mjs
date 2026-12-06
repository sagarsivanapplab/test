#!/usr/bin/env node
// pnpm updates — one place to see (and safely apply) everything new for this project.
//
//   pnpm updates            check only, changes nothing
//   pnpm updates --apply    apply the safe ones: team plugins, kit minor / patch, security fixes within the same
//                           major — each code change checked by install, lint, typecheck and unit tests, and
//                           put back exactly as before if any check fails. Nothing is committed.
//   pnpm updates --full     with --apply: also a production build
//   pnpm updates --seen     mark the starter notes below as handled (stores the date in package.json)
//
// Four sources:
//   Kit       @applab/next-kit releases (git tags on nextjs-starter)            → pnpm kit:update
//   Plugins   the team Claude Code plugins in .claude/settings.json, per machine → claude plugin update
//   Security  pnpm audit, with the newest fixed version in the same major       → pnpm add <pkg>@<version>
//   Starter   "Existing projects: …" notes in the starter's CHANGELOG.md        → a person / Claude applies them
// Never applied automatically: major versions (kit or packages) and starter notes — they need a look first.
// Runs the same on macOS, Windows and Linux (Node only, no shell syntax).
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { backup, cmp, gitUrls, kitReleases, kitSpec, log, major, quiet, readJson, removeDir, run, runChecks, samePath, satisfies, setJsonField, write } from "./lib.mjs";

const root = process.cwd();
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const apply = flag("--apply");
const pkgPath = path.join(root, "package.json");
const pkg = readJson(pkgPath);
if (!pkg) { log("✖ No package.json here — run this in the project folder."); process.exit(2); }

const kit = kitSpec(pkg);
const claudeDir = process.env.CLAUDE_CONFIG_DIR ?? path.join(os.homedir(), ".claude");

if (flag("--seen")) { markSeen(); process.exit(0); }

log(`\nUpdates for ${pkg.name ?? path.basename(root)}${apply ? " — applying the safe ones" : ""}\n`);
let pending = 0; // things the developer still has to do or look at
let safe = 0; // of those, what --apply can do

// ── Plugins (machine-level, not project code: nothing to roll back) ──────────────────────────────────────
const plugins = pluginStatus();
section("Plugins");
if (!plugins.length) log("  No team plugins enabled in .claude/settings.json.");
for (const p of plugins) {
  if (p.state === "current") { log(`  ✔ ${p.id} is up to date`); continue; }
  if (p.state === "unknown") { log(`  ? ${p.id}: couldn't reach ${p.repo} — check GitHub access`); continue; }
  const what = p.state === "missing" ? "not installed on this machine" : "new version on GitHub";
  if (!apply) { log(`  • ${p.id}: ${what}`); log(`      run: pnpm updates --apply  (or: claude plugin marketplace update ${p.mk})`); pending++; safe++; continue; }
  const ok = applyPlugin(p) && pluginStatus().find((x) => x.id === p.id)?.state === "current";
  log(ok ? `  ✔ ${p.id}: ${p.state === "missing" ? "installed" : "updated"} — restart Claude Code to use it` : `  ✖ ${p.id}: not updated — run it by hand: claude plugin marketplace update ${p.mk}, then claude plugin update ${p.id}`);
  if (!ok) pending++;
}

// ── Kit ──────────────────────────────────────────────────────────────────────────────────────────────────
section("Kit");
if (!kit) log("  Not connected — this project doesn't use @applab/next-kit yet.");
else if (!kit.current) { log(`  ? Unexpected entry "${kit.spec}" — expected "<repo>#kit-vX.Y.Z&path:/kit".`); pending++; }
else {
  const { tags, latestSafe, latestAny } = kitReleases(kit.repoSpec, kit.current);
  if (!tags.length) { log("  ? Couldn't list kit releases — check GitHub access (kit/README.md → GitHub access)."); pending++; }
  else {
    if (!latestAny) log(`  ✔ ${kit.current} is the newest release`);
    if (latestSafe) {
      if (!apply) { log(`  • ${kit.current} → ${latestSafe} available`); log("      run: pnpm updates --apply  (or: pnpm kit:update)"); pending++; safe++; }
      else {
        const r = spawnSync(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), "kit-update.mjs"), ...(flag("--full") ? ["--full"] : [])], { cwd: root, stdio: "inherit", windowsHide: true });
        if (r.status !== 0) { log("  ✖ Kit update not applied (see above) — the project is as before."); pending++; }
      }
    }
    if (latestAny && latestAny !== latestSafe) { log(`  • New MAJOR ${latestAny} — read its notes first, then: pnpm kit:update --major`); pending++; }
  }
}

// ── Security ─────────────────────────────────────────────────────────────────────────────────────────────
section("Security");
let audit = securityStatus();
let securityFailed = null; // the check that failed when --apply tried the fixes
if (!audit) { log("  ? pnpm audit didn't run — check the network and try again."); pending++; }
else if (!audit.items.length) log("  ✔ pnpm audit found nothing");
else {
  const fixes = audit.items.filter((i) => i.fix);
  if (apply && fixes.length) {
    log(`  Applying ${fixes.map((f) => `${f.fix.name}@${f.fix.version}`).join(", ")}:`);
    const saved = backup(root, ["package.json", "pnpm-lock.yaml", "pnpm-workspace.yaml"]);
    const prod = fixes.filter((f) => !f.fix.dev).map((f) => `${f.fix.name}@${f.fix.version}`);
    const dev = fixes.filter((f) => f.fix.dev).map((f) => `${f.fix.name}@${f.fix.version}`);
    let failed = null;
    for (const [list, extra] of [[prod, []], [dev, ["-D"]]]) {
      if (failed || !list.length) continue;
      write(`• pnpm add ${extra.join(" ")}${extra.length ? " " : ""}${list.join(" ")} … `);
      const r = run("pnpm", ["add", ...extra, ...list], root);
      if (r.status !== 0) { log("✖ failed\n"); log(((r.stdout ?? "") + (r.stderr ?? "")).trim().split("\n").slice(-15).join("\n")); failed = "Install"; }
      else log("✔");
    }
    failed ??= runChecks(root, { full: flag("--full"), install: false });
    if (failed) { securityFailed = failed; saved.restore(); log(`  ✖ The security updates did not pass "${failed}" — the project is back exactly as before.`); pending++; }
    else { saved.discard(); log("  ✔ Applied; every check passed."); audit = securityStatus() ?? audit; }
  }
  // Developer-tool-only findings with no fix to run are folded into one line: nothing to do, and they don't reach the site.
  const quietDev = audit.items.filter((i) => i.dev && !i.fix);
  const shown = audit.items.filter((i) => !quietDev.includes(i));
  if (!shown.length) log("  ✔ Nothing in the app's production dependencies, and nothing to update");
  for (const i of shown) {
    const where = i.direct ? i.name : `${i.name} (through ${i.parents.join(", ")})`;
    log(`  • ${i.severity.toUpperCase()} ${where} ${i.installed}${i.dev ? " — developer tools only" : " — in the app's production dependencies"}`);
    log(`      ${i.title}${i.url ? ` — ${i.url}` : ""}`);
    if (i.fix && securityFailed) log(`      ${i.fix.name}@${i.fix.version} breaks "${securityFailed}" here — ask Claude: "update ${i.fix.name} to ${i.fix.version} and fix what breaks".`);
    else if (i.fix) { log(`      run: pnpm updates --apply  (or: pnpm add ${i.fix.dev ? "-D " : ""}${i.fix.name}@${i.fix.version})`); safe++; }
    else log(`      ${i.advice}`);
    pending++;
  }
  if (quietDev.length) {
    const via = [...new Set(quietDev.flatMap((i) => i.parents))];
    log(`  ℹ ${quietDev.length} more only in developer tools (through ${via.join(", ")}) — not part of the live site,`);
    log("      and there's nothing to run until those packages release fixes. Details: pnpm audit");
  }
}

// ── Starter notes (never applied automatically) ─────────────────────────────────────────────────────────
section("Starter");
const notes = starterNotes();
if (notes === null) log(kit ? "  ? Couldn't read the starter's CHANGELOG — check GitHub access." : "  Connect the kit to see notes from the starter.");
else if (!notes.items.length) log(`  ✔ No new notes for running projects${notes.since ? ` since ${notes.since}` : ""}`);
else {
  log(`  ${notes.items.length} note(s) for running projects${notes.since ? ` since ${notes.since}` : " (none marked as handled yet)"}:`);
  for (const n of notes.items.slice(0, 8)) log(`    - ${n.date}: ${n.text}`);
  if (notes.items.length > 8) log(`    … and ${notes.items.length - 8} older — the starter's CHANGELOG.md has them all`);
  log("      Ask Claude: \"apply the starter note: …\" — then: pnpm updates --seen");
  pending++;
}

log("");
if (apply) log(pending ? "Done. The items above still need you — see each \"run:\" line." : "✔ Everything is up to date.");
else if (safe) log(`Nothing was changed. ${safe} safe update(s) — apply them with: pnpm updates --apply`);
else log(pending ? "Nothing was changed, and nothing can be applied automatically — the items above need a person (see each line)." : "✔ Everything is up to date.");
if (apply) log("Commit package.json + pnpm-lock.yaml if they changed, and open a PR — the pipeline runs e2e and axe.");
process.exit(0);

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────

function section(name) { log(`${name}`); }

function pluginStatus() {
  const settings = readJson(path.join(root, ".claude", "settings.json")) ?? {};
  const markets = settings.extraKnownMarketplaces ?? {};
  const installed = readJson(path.join(claudeDir, "plugins", "installed_plugins.json"))?.plugins ?? {};
  const heads = {};
  return Object.entries(settings.enabledPlugins ?? {}).filter(([id, on]) => on && markets[id.split("@")[1]]).map(([id]) => {
    const mk = id.split("@")[1];
    const repo = markets[mk].source?.repo;
    heads[mk] ??= repo ? remoteHead(`github:${repo}`) : null;
    const entry = (installed[id] ?? []).find((e) => e.scope === "user" || e.scope === "managed" || (e.projectPath && samePath(e.projectPath, root)));
    // Claude Code versions a plugin without its own "version" by the marketplace commit (12 characters) — compare the same way
    const installedAt = /^[0-9a-f]{12}$/.test(entry?.version ?? "") ? entry.version : entry?.gitCommitSha?.slice(0, 12);
    const state = !entry ? "missing" : !heads[mk] ? "unknown" : installedAt === heads[mk].slice(0, 12) ? "current" : "outdated";
    return { id, mk, repo, scope: entry?.scope ?? "project", state };
  });
}

function applyPlugin(p) {
  const env = { ...process.env, GIT_TERMINAL_PROMPT: "0" };
  const call = (a) => run("claude", a, root, { env }).status === 0;
  if (!call(["plugin", "marketplace", "update", p.mk])) return false;
  if (p.state !== "missing") return call(["plugin", "update", p.id, "--scope", p.scope]);
  // install --scope project re-writes .claude/settings.json; keep the file byte-for-byte when its content is unchanged
  const file = path.join(root, ".claude", "settings.json");
  const before = readFileSync(file, "utf8");
  const ok = call(["plugin", "install", p.id, "--scope", "project"]);
  if (sameJson(before, readFileSync(file, "utf8"))) writeFileSync(file, before);
  return ok;
}

function securityStatus() {
  const r = run("pnpm", ["audit", "--json"], root);
  let data;
  try { data = JSON.parse(r.stdout); } catch { return null; }
  if (!data?.advisories) return null;
  const direct = { ...pkg.dependencies, ...pkg.devDependencies };
  const age = minimumReleaseAge();
  const byModule = new Map();
  for (const a of Object.values(data.advisories)) {
    for (const f of a.findings ?? []) {
      const key = `${a.module_name}@${f.version}`;
      const item = byModule.get(key) ?? { name: a.module_name, installed: f.version, severity: a.severity, title: a.title, url: a.url, patched: [], paths: new Set(), dev: true };
      item.patched.push(a.patched_versions);
      if (rank(a.severity) > rank(item.severity)) Object.assign(item, { severity: a.severity, title: a.title, url: a.url });
      for (const p of f.paths ?? []) item.paths.add(p);
      if (!f.dev) item.dev = false;
      byModule.set(key, item);
    }
  }
  const items = [...byModule.values()].map((i) => {
    const segs = [...i.paths].map((p) => p.split(">"));
    i.direct = segs.some((s) => s.length === 2) && i.name in direct;
    const all = [...new Set(segs.map((s) => s[1]))];
    const prod = all.filter((n) => n in (pkg.dependencies ?? {}));
    i.parents = !i.dev && prod.length ? prod : all;
    if (i.patched.some((p) => /<0\.0\.0/.test(p))) { i.advice = "No fixed version exists yet — check the advisory for a workaround."; return i; }
    if (i.direct) {
      const v = newestVersion(i.name, (x) => major(x) === major(i.installed) && i.patched.every((p) => satisfies(x, p)), age);
      if (v) i.fix = { name: i.name, version: v, dev: !(i.name in (pkg.dependencies ?? {})) };
      else i.advice = `The fix needs a new major version of ${i.name} — plan it as its own change (ask Claude to run security-update-scout).`;
    } else {
      i.advice = `Comes through ${i.parents.join(", ")} — fixed when ${i.parents.length > 1 ? "they ship" : "it ships"} a release with the patched ${i.name}. Ask Claude to run security-update-scout for options.`;
    }
    return i;
  });
  return { items: items.sort((a, b) => rank(b.severity) - rank(a.severity) || Number(a.dev) - Number(b.dev)) };
}

function starterNotes() {
  if (!kit?.repoSpec) return null;
  const text = readRemoteFile(kit.repoSpec, "CHANGELOG.md");
  if (text === null) return null;
  const since = pkg.applab?.starterNotesSeen ?? null;
  const items = [];
  for (const s of text.split(/^(?=## )/m)) {
    const date = s.match(/^## (\d{4}-\d{2}-\d{2})/)?.[1];
    if (!date || (since && date <= since)) continue;
    for (const line of s.split(/\r?\n/)) {
      const at = line.indexOf("Existing projects");
      if (at < 0) continue;
      const t = line.slice(at).replace(/\*\*/g, "").trim();
      items.push({ date, text: t.length > 170 ? t.slice(0, 167) + "…" : t });
    }
  }
  return { since, newest: text.match(/^## (\d{4}-\d{2}-\d{2})/m)?.[1] ?? null, items };
}

function markSeen() {
  const notes = starterNotes();
  if (!notes?.newest) { log("✖ Couldn't read the starter's CHANGELOG — nothing changed."); process.exit(2); }
  writeFileSync(pkgPath, setJsonField(readFileSync(pkgPath, "utf8"), "applab", { ...pkg.applab, starterNotesSeen: notes.newest }));
  log(`✔ Starter notes up to ${notes.newest} marked as handled (package.json → applab.starterNotesSeen). Commit it with the changes.`);
}

// ── helpers ──────────────────────────────────────────────────────────────────────────────────────────────

function remoteHead(repo) {
  for (const url of gitUrls(repo)) {
    try { return execFileSync("git", ["ls-remote", url, "HEAD"], quiet).split(/\s/)[0] || null; } catch { /* next URL */ }
  }
  return null;
}

function readRemoteFile(repo, file) {
  for (const url of gitUrls(repo)) {
    const dir = mkdtempSync(path.join(os.tmpdir(), "applab-updates-"));
    try {
      execFileSync("git", ["clone", "--depth", "1", "--filter=blob:none", "--no-checkout", "--quiet", url, dir], quiet);
      return execFileSync("git", ["-C", dir, "show", `HEAD:${file}`], quiet);
    } catch { /* next URL */ } finally { removeDir(dir); }
  }
  return null;
}

/** Newest stable version of a package matching `ok`, published at least `ageMinutes` ago (the supply-chain guard). */
function newestVersion(name, ok, ageMinutes) {
  const r = run("pnpm", ["view", name, "time", "--json"], root);
  let times;
  try { times = JSON.parse(r.stdout); } catch { return null; }
  const cutoff = Date.now() - ageMinutes * 60_000;
  return Object.keys(times).filter((v) => /^\d+\.\d+\.\d+$/.test(v) && Date.parse(times[v]) <= cutoff && ok(v)).sort(cmp).at(-1) ?? null;
}

function minimumReleaseAge() {
  try { return Number(readFileSync(path.join(root, "pnpm-workspace.yaml"), "utf8").match(/^minimumReleaseAge:\s*(\d+)/m)?.[1] ?? 0); } catch { return 0; }
}

function rank(s) { return ["info", "low", "moderate", "high", "critical"].indexOf(s); }
/** Same JSON content, ignoring key order. */
function sameJson(a, b) {
  const canon = (v) => (Array.isArray(v) ? v.map(canon) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v);
  try { return JSON.stringify(canon(JSON.parse(a))) === JSON.stringify(canon(JSON.parse(b))); } catch { return false; }
}
