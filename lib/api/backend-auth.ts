import "server-only";

/**
 * Headers every backend call needs, added by lib/api/client.ts (CLAUDE.md §1 Backend adapter).
 * Default: none — public CMS APIs (.NET, Laravel, WordPress, Drupal) usually need no server credential.
 *
 * SharePoint / Microsoft Graph: every call needs an app token —
 *   import { getGraphToken } from "@/lib/adapters/sharepoint/token";
 *   return { Authorization: `Bearer ${await getGraphToken()}` };
 * An API key: return { "X-Api-Key": process.env.API_KEY ?? "" } — server-only env var, never NEXT_PUBLIC_.
 */
export async function backendAuthHeaders(): Promise<Record<string, string>> {
  return {};
}
