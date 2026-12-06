import "server-only";

// Microsoft Entra ID (Azure AD) app-only token for Microsoft Graph — client-credentials flow.
// Needs an app registration with the Graph application permission it reads with (prefer
// Sites.Selected, granted to just this site, over Sites.Read.All) and these server-only env vars:
//   SHAREPOINT_TENANT_ID, SHAREPOINT_CLIENT_ID, SHAREPOINT_CLIENT_SECRET
// Production: prefer a certificate credential over a client secret (@azure/msal-node supports both).
// Wire it in lib/api/backend-auth.ts so every getPublic / getPrivate call sends the token.

const SCOPE = "https://graph.microsoft.com/.default";
/** Refresh this long before expiry so a token never runs out mid-request. */
const REFRESH_MARGIN_MS = 5 * 60_000;

let cached: { token: string; expiresAt: number } | null = null;
let inflight: Promise<string> | null = null;

export async function getGraphToken(now: () => number = Date.now): Promise<string> {
  if (cached && cached.expiresAt - REFRESH_MARGIN_MS > now()) return cached.token;
  // One request at a time, even when many pages render in parallel.
  inflight ??= fetchToken(now).finally(() => {
    inflight = null;
  });
  return inflight;
}

async function fetchToken(now: () => number): Promise<string> {
  const tenant = process.env.SHAREPOINT_TENANT_ID;
  const clientId = process.env.SHAREPOINT_CLIENT_ID;
  const secret = process.env.SHAREPOINT_CLIENT_SECRET;
  if (!tenant || !clientId || !secret) {
    throw new Error("SharePoint auth is not configured (SHAREPOINT_TENANT_ID / _CLIENT_ID / _CLIENT_SECRET)");
  }

  const response = await fetch(`https://login.microsoftonline.com/${encodeURIComponent(tenant)}/oauth2/v2.0/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "client_credentials", client_id: clientId, client_secret: secret, scope: SCOPE }),
    signal: AbortSignal.timeout(8_000),
    cache: "no-store",
  });
  // Never include the response body or the secret in the error — it ends up in logs.
  if (!response.ok) throw new Error(`SharePoint token request failed: HTTP ${response.status}`);

  const body = (await response.json()) as { access_token?: string; expires_in?: number };
  if (!body.access_token || !body.expires_in) throw new Error("SharePoint token response had no access_token");
  cached = { token: body.access_token, expiresAt: now() + body.expires_in * 1000 };
  return body.access_token;
}

/** Test helper. */
export function resetGraphTokenCache() {
  cached = null;
  inflight = null;
}
