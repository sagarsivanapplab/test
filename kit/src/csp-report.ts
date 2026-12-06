import { clientIp, rateLimit } from "./security/rate-limit";

// CSP violation reports (CLAUDE.md §6 Every page). proxy.ts sends CSP in report-only mode first; browsers
// POST here what the policy WOULD have blocked. Watch these for a week or two, fix or allow each real
// source, then switch to the enforcing header. Without this endpoint report-only mode is blind.
//
// proxy.ts wiring:   Content-Security-Policy-Report-Only: …; report-uri /api/csp-report; report-to csp
//                    Reporting-Endpoints: csp="/api/csp-report"
//
// Browsers can't send a secret, so anyone can POST here: the endpoint is rate-limited, size-capped,
// only ever logs a small fixed set of fields, and strips query strings (they can carry tokens or PII).
// Reports go to the server log as one JSON line each (`type: "csp-violation"`) → the project's monitoring.

const MAX_BODY_BYTES = 16_384;
const MAX_REPORTS = 20;
// Extensions inject scripts and styles into pages; their reports are noise, not our policy's problem.
// Safari hides an extension's real URL behind webkit-masked-url://hidden/.
const EXTENSION = /^((chrome|moz|safari|safari-web|ms-browser)-extension|webkit-masked-url):/i;

type Violation = {
  documentURL: string;
  blockedURL: string;
  directive: string;
  disposition: string;
  sourceFile?: string;
  line?: number;
};

export async function POST(request: Request) {
  const limit = rateLimit(`csp-report:${clientIp(request.headers)}`, { limit: 60, windowMs: 60_000 });
  if (!limit.ok) return new Response(null, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });

  const type = request.headers.get("content-type") ?? "";
  if (!/application\/(csp-report|reports\+json|json)/.test(type)) return new Response(null, { status: 415 });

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

  for (const violation of toViolations(json).slice(0, MAX_REPORTS)) {
    if (EXTENSION.test(violation.blockedURL) || EXTENSION.test(violation.sourceFile ?? "")) continue;
    console.warn(JSON.stringify({ type: "csp-violation", ...violation }));
  }
  return new Response(null, { status: 204 });
}

/** Both formats: legacy `report-uri` ({ "csp-report": {…} }) and the Reporting API ([{ type, body }]). */
export function toViolations(json: unknown): Violation[] {
  if (Array.isArray(json)) {
    return json
      .filter((r): r is { type: string; body: Record<string, unknown> } => isObject(r) && r.type === "csp-violation" && isObject(r.body))
      .map((r) =>
        violation(r.body.documentURL, r.body.blockedURL, r.body.effectiveDirective, r.body.disposition, r.body.sourceFile, r.body.lineNumber),
      );
  }
  if (isObject(json) && isObject(json["csp-report"])) {
    const r = json["csp-report"];
    return [
      violation(
        r["document-uri"],
        r["blocked-uri"],
        r["effective-directive"] ?? r["violated-directive"],
        r.disposition,
        r["source-file"],
        r["line-number"],
      ),
    ];
  }
  return [];
}

function violation(doc: unknown, blocked: unknown, directive: unknown, disposition: unknown, source: unknown, line: unknown): Violation {
  return {
    documentURL: clean(doc),
    blockedURL: clean(blocked),
    directive: text(directive),
    disposition: text(disposition) || "report",
    ...(source ? { sourceFile: clean(source) } : {}),
    ...(typeof line === "number" ? { line } : {}),
  };
}

/** Drop query string and fragment, cap length. Keeps keywords like "inline" / "eval" as they are. */
function clean(value: unknown): string {
  return text(value).split(/[?#]/)[0].slice(0, 300);
}

function text(value: unknown): string {
  return typeof value === "string" ? value.slice(0, 300) : "";
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
