import { z } from "zod";
import { clientIp, rateLimit } from "./security/rate-limit";

// Real-user Core Web Vitals from components/ui/WebVitals.tsx (CLAUDE.md §5). Each measurement becomes one
// JSON log line (`type: "web-vital"`) on stdout → the project's log store (Azure: App Service console logs
// in Log Analytics / Application Insights). p75 per page and locale: the query in docs/PROJECT-SETUP.md §10.
//
// Public, unauthenticated by nature (browsers send it), so: rate-limited, tiny body cap, strict schema,
// only the path is kept (never the query string — it can carry tokens or personal data), no IP logged.

const MAX_BODY_BYTES = 2_048;

const MetricSchema = z.object({
  name: z.enum(["LCP", "INP", "CLS", "TTFB", "FCP"]),
  value: z.number().finite().min(0).max(600_000),
  rating: z.enum(["good", "needs-improvement", "poor"]),
  navigationType: z.string().max(32).optional(),
  path: z.string().startsWith("/").max(300),
});

export async function POST(request: Request) {
  const limit = rateLimit(`vitals:${clientIp(request.headers)}`, { limit: 120, windowMs: 60_000 });
  if (!limit.ok) return new Response(null, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });

  // sendBeacon sends the Blob's type; a few browsers fall back to text/plain.
  const type = request.headers.get("content-type") ?? "";
  if (!/application\/json|text\/plain/.test(type)) return new Response(null, { status: 415 });

  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_BODY_BYTES) return new Response(null, { status: 413 });
  const raw = await request.text();
  if (Buffer.byteLength(raw) > MAX_BODY_BYTES) return new Response(null, { status: 413 });

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return new Response(null, { status: 400 });
  }
  const parsed = MetricSchema.safeParse(json);
  if (!parsed.success) return new Response(null, { status: 400 });

  const { name, value, rating, navigationType, path } = parsed.data;
  console.info(
    JSON.stringify({
      type: "web-vital",
      name,
      value: name === "CLS" ? Math.round(value * 1000) / 1000 : Math.round(value),
      rating,
      path: path.split(/[?#]/)[0],
      ...(navigationType ? { navigationType } : {}),
    }),
  );
  return new Response(null, { status: 204 });
}
