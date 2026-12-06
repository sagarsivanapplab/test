// View models: the only shapes components see, whatever the backend (CLAUDE.md §1 Backend adapter).
// Each adapter in lib/adapters/<backend>/ validates the raw API response and maps it to these.

export type NewsItem = {
  id: string;
  slug: string;
  /** Plain text — entities decoded, no HTML. */
  title: string;
  /** Plain text — may be empty. */
  summary: string;
  /** Untrusted CMS HTML. Render only through the lib/content pipeline, never dangerouslySetInnerHTML. */
  bodyHtml: string;
  /** ISO 8601, UTC (`2026-10-01T08:00:00.000Z`). Format for display with lib/utils, per locale. */
  publishedAt: string;
  image: { url: string; alt: string } | null;
};

export type Page<T> = {
  items: T[];
  /** Total across all pages, when the backend says so in the body (WordPress sends it as a header). */
  total: number | null;
  hasMore: boolean;
};

/** What a mapper may need beyond the response: backends that return relative media URLs. */
export type AdapterContext = { mediaBaseUrl: string };
