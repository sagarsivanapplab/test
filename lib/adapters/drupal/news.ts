// Drupal (headless, JSON:API) adapter — /jsonapi/node/article with `include=field_image`.
// JSON:API puts related entities in a separate `included` array: the mapper joins them by id.
// Always request `include=` (no N+1 calls) and sparse fieldsets (`fields[node--article]=…`) in production.
import { z } from "zod";
import { absoluteUrl, toIsoUtc } from "../text";
import type { AdapterContext, NewsItem, Page } from "../types";

export const NEWS_LIST_PATH = "/jsonapi/node/article?include=field_image&sort=-created&page[limit]=10";

const RawNode = z.object({
  type: z.string(),
  id: z.string(),
  attributes: z.object({
    title: z.string(),
    created: z.string(),
    path: z.object({ alias: z.string().nullable() }),
    body: z.object({ processed: z.string(), summary: z.string().nullable() }).nullable(),
  }),
  relationships: z.object({
    field_image: z
      .object({ data: z.object({ id: z.string(), meta: z.object({ alt: z.string().nullable() }).optional() }).nullable() })
      .optional(),
  }),
});

const RawFile = z.object({ type: z.literal("file--file"), id: z.string(), attributes: z.object({ uri: z.object({ url: z.string() }) }) });

export const RawNewsList = z.object({
  data: z.array(RawNode),
  included: z.array(z.union([RawFile, z.object({ type: z.string(), id: z.string() })])).optional(),
  links: z.object({ next: z.object({ href: z.string() }).optional() }).optional(),
  meta: z.object({ count: z.number() }).optional(),
});

/** Pass to getPublic: validates the raw response and returns view models. */
export const newsList = (ctx: AdapterContext) =>
  RawNewsList.transform((raw): Page<NewsItem> => {
    const files = new Map<string, string>();
    for (const entity of raw.included ?? []) {
      const file = RawFile.safeParse(entity);
      if (file.success) files.set(file.data.id, file.data.attributes.uri.url);
    }
    return {
      items: raw.data.map((n) => {
        const ref = n.relationships.field_image?.data;
        const fileUrl = ref ? files.get(ref.id) : undefined;
        return {
          id: n.id,
          slug: n.attributes.path.alias?.split("/").filter(Boolean).pop() ?? n.id,
          title: n.attributes.title,
          summary: n.attributes.body?.summary ?? "",
          bodyHtml: (n.attributes.body?.processed ?? "").trim(),
          publishedAt: toIsoUtc(n.attributes.created),
          image: ref && fileUrl ? { url: absoluteUrl(fileUrl, ctx.mediaBaseUrl), alt: ref.meta?.alt ?? "" } : null,
        };
      }),
      total: raw.meta?.count ?? null,
      hasMore: Boolean(raw.links?.next),
    };
  });
