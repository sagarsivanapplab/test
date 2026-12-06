// Laravel adapter — API Resource collection (`data` + `links` + `meta`, snake_case).
// With an OpenAPI spec (Scramble / L5-Swagger), generate the raw types and keep only the mapping.
import { z } from "zod";
import { absoluteUrl, toIsoUtc } from "../text";
import type { AdapterContext, NewsItem, Page } from "../types";

export const NEWS_LIST_PATH = "/api/news?page=1";

const RawNews = z.object({
  id: z.union([z.number(), z.string()]),
  slug: z.string(),
  title: z.string(),
  excerpt: z.string().nullable(),
  body: z.string(),
  published_at: z.string(),
  featured_image: z.object({ url: z.string(), alt: z.string().nullable() }).nullable(),
});

export const RawNewsList = z.object({
  data: z.array(RawNews),
  meta: z.object({ current_page: z.number(), last_page: z.number(), total: z.number() }),
});

/** Pass to getPublic: validates the raw response and returns view models. */
export const newsList = (ctx: AdapterContext) =>
  RawNewsList.transform(
    (raw): Page<NewsItem> => ({
      items: raw.data.map((n) => ({
        id: String(n.id),
        slug: n.slug,
        title: n.title,
        summary: n.excerpt ?? "",
        bodyHtml: n.body.trim(),
        publishedAt: toIsoUtc(n.published_at),
        image: n.featured_image ? { url: absoluteUrl(n.featured_image.url, ctx.mediaBaseUrl), alt: n.featured_image.alt ?? "" } : null,
      })),
      total: raw.meta.total,
      hasMore: raw.meta.current_page < raw.meta.last_page,
    }),
  );
