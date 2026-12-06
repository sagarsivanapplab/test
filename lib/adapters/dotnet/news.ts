// .NET (ASP.NET Core) adapter — reference example for a news list. Copy the pattern for each endpoint.
// System.Text.Json defaults to camelCase; if the API is configured for PascalCase, change the keys here
// (or better: generate types from its OpenAPI spec with `pnpm gen:types` and keep only the mapping).
import { z } from "zod";
import { absoluteUrl, toIsoUtc } from "../text";
import type { AdapterContext, NewsItem, Page } from "../types";

export const NEWS_LIST_PATH = "/api/news?page=1&pageSize=10";

const RawNews = z.object({
  id: z.union([z.number(), z.string()]),
  slug: z.string(),
  title: z.string(),
  summary: z.string().nullable(),
  body: z.string(),
  publishedAtUtc: z.string(),
  image: z.object({ url: z.string(), altText: z.string().nullable() }).nullable(),
});

export const RawNewsList = z.object({
  items: z.array(RawNews),
  totalCount: z.number(),
  page: z.number(),
  pageSize: z.number(),
});

/** Pass to getPublic: validates the raw response and returns view models. */
export const newsList = (ctx: AdapterContext) =>
  RawNewsList.transform(
    (raw): Page<NewsItem> => ({
      items: raw.items.map((n) => ({
        id: String(n.id),
        slug: n.slug,
        title: n.title,
        summary: n.summary ?? "",
        bodyHtml: n.body.trim(),
        publishedAt: toIsoUtc(n.publishedAtUtc),
        image: n.image ? { url: absoluteUrl(n.image.url, ctx.mediaBaseUrl), alt: n.image.altText ?? "" } : null,
      })),
      total: raw.totalCount,
      hasMore: raw.page * raw.pageSize < raw.totalCount,
    }),
  );
