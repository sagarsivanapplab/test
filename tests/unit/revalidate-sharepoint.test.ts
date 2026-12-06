// @vitest-environment node
// SharePoint / Graph webhook: echoes the validation token safely, and refreshes only for notifications
// carrying our clientState (CLAUDE.md §6). Not a SharePoint project? /scaffold deletes this with the route.
import { beforeEach, describe, expect, test, vi } from "vitest";

const revalidateTag = vi.fn();
vi.mock("next/cache", () => ({ revalidateTag }));

const { POST } = await import("@/app/api/revalidate/sharepoint/route");
const { resetRateLimits } = await import("@/lib/security/rate-limit");

const CLIENT_STATE = "test-client-state-value";
const NEWS_LIST = "b7f3c2a1-1111-4222-8333-944455566677";

const notification = (overrides: Record<string, unknown> = {}) => ({
  subscriptionId: "sub-1",
  clientState: CLIENT_STATE,
  resource: NEWS_LIST,
  tenantId: "t",
  siteUrl: "/sites/news",
  ...overrides,
});

function post({ query = "", body = JSON.stringify({ value: [notification()] }) as string, contentType = "application/json", ip = "203.0.113.9" } = {}) {
  return POST(
    new Request(`http://localhost/api/revalidate/sharepoint${query}`, {
      method: "POST",
      headers: { "content-type": contentType, "x-forwarded-for": ip },
      body,
    }),
  );
}

describe("POST /api/revalidate/sharepoint", () => {
  beforeEach(() => {
    vi.stubEnv("SHAREPOINT_CLIENT_STATE", CLIENT_STATE);
    vi.stubEnv("SHAREPOINT_LIST_TAGS", JSON.stringify({ [NEWS_LIST.toUpperCase()]: ["news"] }));
    revalidateTag.mockClear();
    resetRateLimits();
  });

  test("validation handshake: echoes the token as plain text (SharePoint and Graph casing)", async () => {
    for (const param of ["validationtoken", "validationToken"]) {
      const res = await post({ query: `?${param}=abc%20123`, body: "" });
      expect(res.status).toBe(200);
      expect(await res.text()).toBe("abc 123");
      expect(res.headers.get("content-type")).toContain("text/plain");
      expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    }
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  test("validation token that's empty or over 1 KB → 400", async () => {
    expect((await post({ query: "?validationtoken=", body: "" })).status).toBe(400);
    expect((await post({ query: `?validationtoken=${"a".repeat(1025)}`, body: "" })).status).toBe(400);
  });

  test("valid notification refreshes the tags mapped to that list (case-insensitive id)", async () => {
    const res = await post();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ revalidated: ["news"] });
    expect(revalidateTag).toHaveBeenCalledWith("news", { expire: 0 });
  });

  test("Graph-style resource path is matched by its last segment", async () => {
    const res = await post({ body: JSON.stringify({ value: [notification({ resource: `sites/abc/lists/${NEWS_LIST}` })] }) });
    expect(await res.json()).toEqual({ revalidated: ["news"] });
  });

  test("wrong, missing, or unset clientState → 401, nothing refreshed", async () => {
    expect((await post({ body: JSON.stringify({ value: [notification({ clientState: "guess" })] }) })).status).toBe(401);
    expect((await post({ body: JSON.stringify({ value: [notification({ clientState: undefined })] }) })).status).toBe(401);
    vi.stubEnv("SHAREPOINT_CLIENT_STATE", "");
    expect((await post()).status).toBe(401);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  test("one bad notification in a batch rejects the whole batch", async () => {
    const body = JSON.stringify({ value: [notification(), notification({ clientState: "guess" })] });
    expect((await post({ body })).status).toBe(401);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  test("unknown list → 200 with nothing refreshed", async () => {
    const res = await post({ body: JSON.stringify({ value: [notification({ resource: "00000000-0000-0000-0000-000000000000" })] }) });
    expect(await res.json()).toEqual({ revalidated: [] });
  });

  test("not JSON → 415; oversized → 413; malformed → 400", async () => {
    expect((await post({ contentType: "text/plain" })).status).toBe(415);
    expect((await post({ body: JSON.stringify({ value: [notification({ pad: "x".repeat(70_000) })] }) })).status).toBe(413);
    expect((await post({ body: "{nope" })).status).toBe(400);
    expect((await post({ body: JSON.stringify({ value: [] }) })).status).toBe(400);
  });

  test("more than 60 calls a minute from one IP → 429", async () => {
    for (let i = 0; i < 60; i++) await post({ body: "{nope" });
    expect((await post()).status).toBe(429);
  });

  test("only POST is exported", async () => {
    expect(Object.keys(await import("@/app/api/revalidate/sharepoint/route"))).toEqual(["POST"]);
  });
});
