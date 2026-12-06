import "server-only";
import { cookies } from "next/headers";
import type { z } from "zod";
import { backendAuthHeaders } from "./backend-auth";
import { ApiError } from "./errors";

// The only place fetch is called (CLAUDE.md §2–3). Every data call is one of:
//   getPublic  — identical for every visitor → cached with tags + a time limit
//   getPrivate — per-user / per-request      → never cached, forwards the session

const DEFAULT_TIMEOUT_MS = 8_000;
/** Base URL MSW intercepts when NEXT_PUBLIC_USE_MOCKS=true and no API_BASE_URL is set (CI, first run). */
export const MOCK_API_BASE_URL = "https://api.mock.invalid";
/** Name of the httpOnly session cookie forwarded by getPrivate. Decided with the auth design (CLAUDE.md §10). */
const SESSION_COOKIE = "session";

const USE_MOCKS = process.env.NEXT_PUBLIC_USE_MOCKS === "true";

// Mock mode: requests are answered by the MSW handlers directly (msw getResponse) instead of by
// patching globalThis.fetch. Patching broke under `next dev`: on every edit Next re-wraps fetch around
// the native one it captured first, silently bypassing MSW ("fetch failed: ENOTFOUND api.mock.invalid").
// Works the same in `next build` workers. Unmatched requests fall through to the real fetch.
async function mockedFetch(url: string, init: RequestInit): Promise<Response | undefined> {
  const [{ getResponse }, { handlers }] = await Promise.all([import("msw"), import("@/lib/mocks/handlers")]);
  return getResponse(handlers, new Request(url, init));
}

function baseUrl(path: string): string {
  const configured = process.env.API_BASE_URL;
  if (configured) return configured.replace(/\/$/, "");
  if (USE_MOCKS) return MOCK_API_BASE_URL;
  throw new ApiError("config", path, "API_BASE_URL is not set");
}

/** Encode each path segment once, here — never in callers (PROJECT-SETUP §5.2). */
function buildUrl(path: string): string {
  const [pathname, query] = path.split("?", 2);
  const encoded = pathname
    .split("/")
    .map((segment) => encodeURIComponent(decodeURIComponent(segment)))
    .join("/");
  return `${baseUrl(path)}${encoded.startsWith("/") ? "" : "/"}${encoded}${query ? `?${query}` : ""}`;
}

// Throttling: 429 / 503 are retried (GET only — these helpers never write), honouring Retry-After.
// Never wait longer than MAX_RETRY_WAIT_MS: a page must not hang on a busy backend (CLAUDE.md §2).
const RETRY_STATUSES = new Set([429, 503]);
const MAX_RETRIES = 2;
const MAX_RETRY_WAIT_MS = 5_000;

/** Milliseconds to wait before retrying, or null when the backend asks for longer than we'll wait. */
export function retryDelayMs(retryAfter: string | null, attempt: number, now: number = Date.now()): number | null {
  if (retryAfter !== null) {
    const seconds = Number(retryAfter);
    const ms = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(retryAfter) - now;
    if (Number.isFinite(ms)) return ms > MAX_RETRY_WAIT_MS ? null : Math.max(0, ms);
  }
  return Math.min(500 * 2 ** attempt, MAX_RETRY_WAIT_MS);
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function request<T extends z.ZodType>(
  path: string,
  schema: T,
  init: RequestInit & { next?: { tags?: string[]; revalidate?: number | false } },
  timeoutMs: number,
): Promise<z.infer<T>> {
  const url = buildUrl(path);
  const headers = { Accept: "application/json", ...(await backendAuthHeaders()), ...init.headers };
  let response: Response;
  for (let attempt = 0; ; attempt++) {
    try {
      const requestInit = { ...init, headers, signal: AbortSignal.timeout(timeoutMs) };
      response = (USE_MOCKS ? await mockedFetch(url, requestInit) : undefined) ?? (await fetch(url, requestInit));
    } catch (error) {
      if (error instanceof ApiError) throw error;
      const timedOut = error instanceof DOMException && error.name === "TimeoutError";
      throw new ApiError(timedOut ? "timeout" : "network", path, `${path}: ${String(error)}`);
    }
    if (!RETRY_STATUSES.has(response.status) || attempt >= MAX_RETRIES) break;
    const wait = retryDelayMs(response.headers.get("retry-after"), attempt);
    if (wait === null) break;
    await sleep(wait);
  }

  if (!response.ok) {
    throw new ApiError("http", path, `${path}: HTTP ${response.status}`, response.status);
  }

  const parsed = schema.safeParse(await response.json().catch(() => undefined));
  if (!parsed.success) {
    throw new ApiError("invalid-response", path, `${path}: response failed validation — ${parsed.error.message}`);
  }
  return parsed.data;
}

type PublicOptions<T extends z.ZodType> = {
  schema: T;
  /** Cache tags, e.g. ["news", "news:123"] — revalidated by app/api/revalidate. */
  tags: string[];
  /** Seconds before the cached response is refreshed even without a webhook. */
  revalidate: number;
  timeoutMs?: number;
};

/** Data identical for every visitor. Cached and shared across requests. Never pass per-user data here. */
export function getPublic<T extends z.ZodType>(path: string, options: PublicOptions<T>) {
  const { schema, tags, revalidate, timeoutMs = DEFAULT_TIMEOUT_MS } = options;
  return request(path, schema, { next: { tags, revalidate } }, timeoutMs);
}

type PrivateOptions<T extends z.ZodType> = { schema: T; timeoutMs?: number };

/** Per-user or per-request data. Never cached; forwards the session cookie. */
export async function getPrivate<T extends z.ZodType>(path: string, options: PrivateOptions<T>) {
  const { schema, timeoutMs = DEFAULT_TIMEOUT_MS } = options;
  const session = (await cookies()).get(SESSION_COOKIE)?.value;
  return request(
    path,
    schema,
    {
      cache: "no-store",
      headers: session ? { Authorization: `Bearer ${session}` } : {},
    },
    timeoutMs,
  );
}
