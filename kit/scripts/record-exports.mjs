// pnpm exports:record — writes exports.json: every name each kit entry point exports, plus the major version.
// Run after adding exports, and when releasing a new major (after writing its migration notes).
import { readFileSync, writeFileSync } from "node:fs";
import { createServer } from "vite";

const pkg = JSON.parse(readFileSync("package.json", "utf8"));
const vite = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent", resolve: { alias: { "server-only": new URL("../tests/empty.ts", import.meta.url).pathname } } });
const exports = {};
for (const [subpath, file] of Object.entries(pkg.exports)) exports[subpath] = Object.keys(await vite.ssrLoadModule(file)).sort();
await vite.close();
writeFileSync("exports.json", JSON.stringify({ major: Number(pkg.version.split(".")[0]), exports }, null, 2) + "\n");
console.log("exports.json updated:", Object.entries(exports).map(([k, v]) => `${k} (${v.length})`).join(", "));
