// SharePoint Online adapter — a news list read through Microsoft Graph:
//   GET /v1.0/sites/{site-id}/lists/{list-id}/items?expand=fields
// Quirks handled here: list columns live under `fields` with their internal names; rich-text columns
// are wrapped in <div class="ExternalClass…">; Image columns come back as a JSON *string*; there is no
// total count, only @odata.nextLink. Images need a Graph token, so they're served through our own
// media route — `mediaBaseUrl` points at it (PROJECT-SETUP §4, SharePoint).
import { z } from "zod";
import { absoluteUrl, toIsoUtc } from "../text";
import type { AdapterContext, NewsItem, Page } from "../types";

export const NEWS_LIST_PATH =
  "/v1.0/sites/${SHAREPOINT_SITE_ID}/lists/${SHAREPOINT_NEWS_LIST_ID}/items?expand=fields&$top=10";

const ImageColumn = z.object({ serverRelativeUrl: z.string() });

const RawItem = z.object({
  id: z.string(),
  fields: z.object({
    Title: z.string(),
    Slug: z.string(),
    Summary: z.string().optional(),
    Body: z.string().optional(),
    PublishedDate: z.string(),
    Image: z.union([z.string(), ImageColumn]).optional(),
    ImageAlt: z.string().optional(),
  }),
});

export const RawNewsList = z.object({ value: z.array(RawItem), "@odata.nextLink": z.string().optional() });

const unwrapExternalClass = (html: string) =>
  html.trim().replace(/^<div class="ExternalClass[^"]*">([\s\S]*)<\/div>$/, "$1").trim();

function imagePath(value: string | z.infer<typeof ImageColumn> | undefined): string | null {
  if (!value) return null;
  if (typeof value !== "string") return value.serverRelativeUrl;
  const parsed = ImageColumn.safeParse((() => { try { return JSON.parse(value); } catch { return null; } })());
  return parsed.success ? parsed.data.serverRelativeUrl : null;
}

/** Pass to getPublic: validates the raw response and returns view models. */
export const newsList = (ctx: AdapterContext) =>
  RawNewsList.transform(
    (raw): Page<NewsItem> => ({
      items: raw.value.map((item) => {
        const f = item.fields;
        const path = imagePath(f.Image);
        return {
          id: item.id,
          slug: f.Slug,
          title: f.Title,
          summary: f.Summary ?? "",
          bodyHtml: unwrapExternalClass(f.Body ?? ""),
          publishedAt: toIsoUtc(f.PublishedDate),
          image: path ? { url: absoluteUrl(path, ctx.mediaBaseUrl), alt: f.ImageAlt ?? "" } : null,
        };
      }),
      total: null,
      hasMore: Boolean(raw["@odata.nextLink"]),
    }),
  );
