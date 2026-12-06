// @vitest-environment node
// Real-user Web Vitals reach the log in a fixed shape; junk and floods are refused (CLAUDE.md §5, §6).
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const { POST } = await import("../src/vitals");
const { resetRateLimits } = await import("../src/security/rate-limit");

const LCP = { name: "LCP", value: 2134.7, rating: "good", navigationType: "navigate", path: "/ar/news" };

function call(body: unknown, { contentType = "application/json", ip = "203.0.113.20" } = {}) {
  const headers = new Headers({ "content-type": contentType, "x-forwarded-for": ip });
  return POST(new Request("http://localhost/api/vitals", { method: "POST", headers, body: typeof body === "string" ? body : JSON.stringify(body) }));
}

describe("POST /api/vitals", () => {
  let info: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    resetRateLimits();
    info = vi.spyOn(console, "info").mockImplementation(() => {});
  });
  afterEach(() => info.mockRestore());

  test("valid metric → 204 and one rounded log line, no IP", async () => {
    const res = await call(LCP);
    expect(res.status).toBe(204);
    expect(info).toHaveBeenCalledTimes(1);
    const line = info.mock.calls[0][0] as string;
    expect(JSON.parse(line)).toEqual({ type: "web-vital", name: "LCP", value: 2135, rating: "good", path: "/ar/news", navigationType: "navigate" });
    expect(line).not.toContain("203.0.113.20");
  });

  test("CLS keeps three decimals; query strings never reach the log", async () => {
    await call({ name: "CLS", value: 0.04567, rating: "good", path: "/en/search?q=private#x" });
    expect(JSON.parse(info.mock.calls[0][0] as string)).toMatchObject({ value: 0.046, path: "/en/search" });
  });

  test("text/plain from older browsers is accepted", async () => {
    expect((await call(LCP, { contentType: "text/plain;charset=UTF-8" })).status).toBe(204);
  });

  test("unknown metric, bad value or bad path → 400; wrong type → 415; oversized → 413", async () => {
    expect((await call({ ...LCP, name: "FID" })).status).toBe(400);
    expect((await call({ ...LCP, value: -1 })).status).toBe(400);
    expect((await call({ ...LCP, path: "https://evil.example/" })).status).toBe(400);
    expect((await call("{not json")).status).toBe(400);
    expect((await call(LCP, { contentType: "application/xml" })).status).toBe(415);
    expect((await call({ ...LCP, path: "/" + "x".repeat(3_000) })).status).toBe(413);
    expect(info).not.toHaveBeenCalled();
  });

  test("more than 120 metrics a minute from one IP → 429", async () => {
    for (let i = 0; i < 120; i++) await call(LCP);
    expect((await call(LCP)).status).toBe(429);
  });
});
