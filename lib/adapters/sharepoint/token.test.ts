// @vitest-environment node
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { getGraphToken, resetGraphTokenCache } from "./token";

const fetchMock = vi.fn();

describe("getGraphToken (Entra ID client credentials)", () => {
  beforeEach(() => {
    resetGraphTokenCache();
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("SHAREPOINT_TENANT_ID", "tenant-123");
    vi.stubEnv("SHAREPOINT_CLIENT_ID", "client-456");
    vi.stubEnv("SHAREPOINT_CLIENT_SECRET", "super-secret-value");
  });
  afterEach(() => vi.unstubAllGlobals());

  const ok = (token: string, expiresIn = 3600) => Response.json({ access_token: token, expires_in: expiresIn });

  test("requests a client-credentials token for Graph from the tenant's endpoint", async () => {
    fetchMock.mockResolvedValueOnce(ok("t1"));
    expect(await getGraphToken()).toBe("t1");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://login.microsoftonline.com/tenant-123/oauth2/v2.0/token");
    const body = new URLSearchParams(String(init.body));
    expect(body.get("grant_type")).toBe("client_credentials");
    expect(body.get("scope")).toBe("https://graph.microsoft.com/.default");
  });

  test("caches the token until 5 minutes before it expires", async () => {
    let now = 0;
    fetchMock.mockResolvedValueOnce(ok("t1", 3600)).mockResolvedValueOnce(ok("t2", 3600));
    expect(await getGraphToken(() => now)).toBe("t1");
    now = 54 * 60_000; // 54 min: still cached
    expect(await getGraphToken(() => now)).toBe("t1");
    now = 56 * 60_000; // 56 min: inside the 5-minute margin → refreshed
    expect(await getGraphToken(() => now)).toBe("t2");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test("parallel callers share one request", async () => {
    fetchMock.mockResolvedValueOnce(ok("t1"));
    const tokens = await Promise.all([getGraphToken(), getGraphToken(), getGraphToken()]);
    expect(tokens).toEqual(["t1", "t1", "t1"]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("failure message never contains the secret or the response body", async () => {
    fetchMock.mockResolvedValueOnce(new Response("AADSTS7000215: Invalid client secret super-secret-value", { status: 401 }));
    const error = await getGraphToken().catch((e: Error) => e);
    expect(String(error)).toContain("HTTP 401");
    expect(String(error)).not.toContain("super-secret-value");
    expect(String(error)).not.toContain("AADSTS");
  });

  test("missing configuration fails clearly, without calling Entra ID", async () => {
    vi.stubEnv("SHAREPOINT_CLIENT_SECRET", "");
    await expect(getGraphToken()).rejects.toThrow(/not configured/);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
