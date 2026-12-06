import { revalidateTag } from "next/cache";
import { z } from "zod";
import { clientIp, rateLimit } from "@/lib/security/rate-limit";
import { secretMatches } from "@/lib/security/secret";

// SharePoint list webhooks / Microsoft Graph change notifications → refresh cached data by tag
// (CLAUDE.md §6 Webhooks, PROJECT-SETUP §4 SharePoint). SharePoint can't send our X-Revalidate-Secret
// header, so this route follows its protocol instead, with the same protections:
//   1. Validation: on subscribe, SharePoint / Graph POSTs ?validationtoken=… (Graph: validationToken)
//      and expects the token echoed back as text/plain within a few seconds.
//   2. Notifications: POST { "value": [{ subscriptionId, clientState, resource, … }] }. Each must carry
//      our secret clientState (compared in constant time). They say WHICH LIST changed, not which item,
//      so each list id maps to cache tags via SHAREPOINT_LIST_TAGS, e.g. {"<list-guid>":["news"]}.
// Subscriptions expire (SharePoint: max 180 days) — renewing them is a scheduled job (CLAUDE.md §11).
// Only POST is exported, so other methods get 405. Never log clientState or headers.

const MAX_BODY_BYTES = 65_536;
const MAX_VALIDATION_TOKEN = 1_024;
const TAG = /^[a-z0-9][a-z0-9:_-]{0,63}$/; // same pattern as app/api/revalidate

const Notification = z.object({
  subscriptionId: z.string(),
  clientState: z.string().optional(),
  resource: z.string(),
});
const BodySchema = z.object({ value: z.array(Notification).min(1).max(100) });
const TagMapSchema = z.record(z.string(), z.array(z.string().regex(TAG)));

function listTags(): Record<string, string[]> {
  try {
    const parsed = TagMapSchema.safeParse(JSON.parse(process.env.SHAREPOINT_LIST_TAGS ?? "{}"));
    if (!parsed.success) return {};
    return Object.fromEntries(Object.entries(parsed.data).map(([k, v]) => [k.toLowerCase(), v]));
  } catch {
    return {};
  }
}

export async function POST(request: Request) {
  const limit = rateLimit(`revalidate-sharepoint:${clientIp(request.headers)}`, { limit: 60, windowMs: 60_000 });
  if (!limit.ok) {
    return new Response(null, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });
  }

  const params = new URL(request.url).searchParams;
  const validationToken = params.get("validationtoken") ?? params.get("validationToken");
  if (validationToken !== null) {
    if (validationToken.length === 0 || validationToken.length > MAX_VALIDATION_TOKEN) {
      return new Response(null, { status: 400 });
    }
    // Plain text + nosniff: the echo can't be interpreted as HTML or script.
    return new Response(validationToken, {
      status: 200,
      headers: { "Content-Type": "text/plain; charset=utf-8", "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store" },
    });
  }

  if (!request.headers.get("content-type")?.includes("application/json")) {
    return new Response(null, { status: 415 });
  }
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) return new Response(null, { status: 413 });
  const raw = await request.text();
  if (Buffer.byteLength(raw) > MAX_BODY_BYTES) return new Response(null, { status: 413 });

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return new Response(null, { status: 400 });
  }
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) return new Response(null, { status: 400 });

  const expected = process.env.SHAREPOINT_CLIENT_STATE;
  if (!parsed.data.value.every((n) => secretMatches(n.clientState, expected))) {
    return new Response(null, { status: 401 });
  }

  // SharePoint sends the list GUID as `resource`; Graph sends a path ending in the list id.
  const map = listTags();
  const tags = [
    ...new Set(
      parsed.data.value.flatMap((n) => {
        const key = n.resource.toLowerCase();
        return map[key] ?? map[key.split("/").filter(Boolean).pop() ?? ""] ?? [];
      }),
    ),
  ];
  for (const tag of tags) revalidateTag(tag, { expire: 0 });

  return Response.json({ revalidated: tags });
}
