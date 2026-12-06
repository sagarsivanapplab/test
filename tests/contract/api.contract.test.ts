// @vitest-environment node
// Checks the REAL backend against our adapters — run before switching mocks off, and whenever the
// backend team ships a change:   pnpm test:contract
// API_BASE_URL (and any credentials) come from .env.local, so the command is the same on every OS.
// Skipped in normal test runs (needs network and a reachable API). Lists every field that doesn't match.
import { existsSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { backendAuthHeaders } from "@/lib/api/backend-auth";
import { CONTRACTS } from "./endpoints";

const enabled = process.env.API_CONTRACT === "1";
// Variables already set in the shell win; .env.local fills in the rest (Node's built-in loader).
if (enabled && existsSync(".env.local")) process.loadEnvFile(".env.local");
const fill = (path: string) => path.replace(/\$\{(\w+)\}/g, (_, name: string) => process.env[name] ?? `\${${name}}`);

describe.skipIf(!enabled)("API contract — real backend", () => {
  test("is configured", () => {
    expect(process.env.API_BASE_URL, "set API_BASE_URL in .env.local to the real (staging) API").toBeTruthy();
    expect(CONTRACTS.length, "add the endpoints to tests/contract/endpoints.ts").toBeGreaterThan(0);
  });

  test.each(CONTRACTS)("$name matches its adapter", async ({ path, schema }) => {
    const filled = fill(path);
    expect(filled, "a ${VAR} in the path isn't set in the environment").not.toMatch(/\$\{\w+\}/);
    const response = await fetch(`${process.env.API_BASE_URL?.replace(/\/$/, "")}${filled}`, {
      headers: { Accept: "application/json", ...(await backendAuthHeaders()) },
      signal: AbortSignal.timeout(15_000),
    });
    expect(response.status, `GET ${filled}`).toBe(200);
    const result = schema.safeParse(await response.json());
    const problems = result.success ? [] : result.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`);
    expect(problems, "fields the real API returns differently from the adapter").toEqual([]);
  });
});
