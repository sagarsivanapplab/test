// @vitest-environment node
// CSP violation reports reach the server log in a fixed, privacy-safe shape; abuse is capped (CLAUDE.md §6).
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const { POST, toViolations } = await import("../src/csp-report");
const { resetRateLimits } = await import("../src/security/rate-limit");

const LEGACY = {
  "csp-report": {
    "document-uri": "https://example.qa/en/news?token=secret#top",
    "blocked-uri": "https://evil.example/x.js?id=1",
    "effective-directive": "script-src-elem",
    disposition: "report",
    "source-file": "https://example.qa/_next/static/chunks/app.js",
    "line-number": 12,
  },
};
const REPORTING_API = [
  {
    type: "csp-violation",
    body: { documentURL: "https://example.qa/ar", blockedURL: "inline", effectiveDirective: "style-src-attr", disposition: "report" },
  },
  { type: "deprecation", body: { message: "ignored" } },
];

function call(body: unknown, { contentType = "application/csp-report", ip = "203.0.113.9" } = {}) {
  const headers = new Headers({ "content-type": contentType, "x-forwarded-for": ip });
  return POST(new Request("http://localhost/api/csp-report", { method: "POST", headers, body: typeof body === "string" ? body : JSON.stringify(body) }));
}

describe("POST /api/csp-report", () => {
  let warn: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    resetRateLimits();
    warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => warn.mockRestore());

  test("legacy report-uri body → 204 and one log line without query strings", async () => {
    const res = await call(LEGACY);
    expect(res.status).toBe(204);
    expect(warn).toHaveBeenCalledTimes(1);
    const logged = JSON.parse(warn.mock.calls[0][0] as string);
    expect(logged).toEqual({
      type: "csp-violation",
      documentURL: "https://example.qa/en/news",
      blockedURL: "https://evil.example/x.js",
      directive: "script-src-elem",
      disposition: "report",
      sourceFile: "https://example.qa/_next/static/chunks/app.js",
      line: 12,
    });
    expect(warn.mock.calls[0][0]).not.toContain("secret");
  });

  test("Reporting API body: only csp-violation entries are logged", async () => {
    const res = await call(REPORTING_API, { contentType: "application/reports+json" });
    expect(res.status).toBe(204);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(JSON.parse(warn.mock.calls[0][0] as string)).toMatchObject({ blockedURL: "inline", directive: "style-src-attr" });
  });

  test("browser-extension noise is dropped", async () => {
    await call({ "csp-report": { ...LEGACY["csp-report"], "blocked-uri": "chrome-extension://abc/inject.js" } });
    expect(warn).not.toHaveBeenCalled();
  });

  test("Safari's masked extension URLs are dropped too", async () => {
    await call({ "csp-report": { ...LEGACY["csp-report"], "blocked-uri": "webkit-masked-url://hidden/" } });
    expect(warn).not.toHaveBeenCalled();
  });

  test("wrong content type → 415; oversized → 413; not JSON → 400; unknown shape → 204, nothing logged", async () => {
    expect((await call(LEGACY, { contentType: "text/plain" })).status).toBe(415);
    expect((await call({ "csp-report": { "blocked-uri": "x".repeat(20_000) } })).status).toBe(413);
    expect((await call("{not json")).status).toBe(400);
    expect((await call({ hello: "world" })).status).toBe(204);
    expect(warn).not.toHaveBeenCalled();
  });

  test("more than 60 reports a minute from one IP → 429", async () => {
    for (let i = 0; i < 60; i++) expect((await call(LEGACY)).status).toBe(204);
    const res = await call(LEGACY);
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBeTruthy();
  });

  test("toViolations caps field length", () => {
    const [v] = toViolations({ "csp-report": { "document-uri": "https://a.qa/" + "x".repeat(1_000) } });
    expect(v.documentURL.length).toBeLessThanOrEqual(300);
  });
});
