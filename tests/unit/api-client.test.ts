// @vitest-environment node
// lib/api/client.ts: retries throttled responses within limits, sends backend auth headers, validates.
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { z } from "zod";

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
const authHeaders = vi.fn(async (): Promise<Record<string, string>> => ({}));
vi.mock("@/lib/api/backend-auth", () => ({ backendAuthHeaders: authHeaders }));

const fetchMock = vi.fn();
const schema = z.object({ ok: z.boolean() });

const load = async () => {
  vi.resetModules();
  return import("@/lib/api/client");
};

describe("API client", () => {
  beforeEach(() => {
    vi.stubEnv("API_BASE_URL", "https://api.example.qa");
    vi.stubEnv("NEXT_PUBLIC_USE_MOCKS", "false");
    fetchMock.mockReset();
    authHeaders.mockReset().mockResolvedValue({});
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  const throttled = (retryAfter: string) => new Response(null, { status: 429, headers: { "Retry-After": retryAfter } });

  test("retries 429 / 503 and succeeds", async () => {
    const { getPublic } = await load();
    fetchMock.mockResolvedValueOnce(throttled("0")).mockResolvedValueOnce(new Response(null, { status: 503, headers: { "Retry-After": "0" } })).mockResolvedValueOnce(Response.json({ ok: true }));
    await expect(getPublic("/x", { schema, tags: ["x"], revalidate: 60 })).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  test("gives up after 2 retries with a typed http error", async () => {
    const { getPublic } = await load();
    fetchMock.mockResolvedValue(throttled("0"));
    await expect(getPublic("/x", { schema, tags: ["x"], revalidate: 60 })).rejects.toMatchObject({ kind: "http", status: 429 });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  test("doesn't wait when the backend asks for longer than 5 s", async () => {
    const { getPublic } = await load();
    fetchMock.mockResolvedValue(throttled("120"));
    await expect(getPublic("/x", { schema, tags: ["x"], revalidate: 60 })).rejects.toMatchObject({ status: 429 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("other errors aren't retried", async () => {
    const { getPublic } = await load();
    fetchMock.mockResolvedValue(new Response(null, { status: 500 }));
    await expect(getPublic("/x", { schema, tags: ["x"], revalidate: 60 })).rejects.toMatchObject({ status: 500 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("sends the backend auth headers on every call", async () => {
    const { getPublic } = await load();
    authHeaders.mockResolvedValue({ Authorization: "Bearer graph-token" });
    fetchMock.mockResolvedValue(Response.json({ ok: true }));
    await getPublic("/x", { schema, tags: ["x"], revalidate: 60 });
    expect(fetchMock.mock.calls[0][1].headers).toMatchObject({ Authorization: "Bearer graph-token", Accept: "application/json" });
  });

  test("retryDelayMs: seconds, HTTP date, exponential default, and the 5 s cap", async () => {
    const { retryDelayMs } = await load();
    expect(retryDelayMs("2", 0)).toBe(2000);
    expect(retryDelayMs(new Date(10_000 + 3000).toUTCString(), 0, 10_000)).toBeGreaterThanOrEqual(2000);
    expect(retryDelayMs(null, 0)).toBe(500);
    expect(retryDelayMs(null, 1)).toBe(1000);
    expect(retryDelayMs("6", 0)).toBeNull();
  });
});
