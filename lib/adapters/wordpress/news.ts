// WordPress (headless, REST API) adapter — /wp/v2/posts with `_embed` for the featured image.
// Quirks handled here: titles arrive HTML-encoded (`&#8217;`), excerpts are HTML, `date_gmt` has no
// time zone, and the total count is in the X-WP-Total header, not the body. ACF fields: add them to
// RawPost under `acf`, one by one — their shape depends on the field group.
import { z } from "zod";
import { absoluteUrl, decodeEntities, toIsoUtc, toPlainText } from "../text";
import type { AdapterContext, NewsItem, Page } from "../types";

export const NEWS_LIST_PATH = "/wp-json/wp/v2/posts?_embed=wp:featuredmedia&per_page=10";

const Rendered = z.object({ rendered: z.string() });

const RawPost = z.object({
  id: z.number(),
  slug: z.string(),
  date_gmt: z.string(),
  title: Rendered,
  excerpt: Rendered,
  content: Rendered,
  _embedded: z
    .object({ "wp:featuredmedia": z.array(z.object({ source_url: z.string(), alt_text: z.string() })).optional() })
    .optional(),
});

export const RawNewsList = z.array(RawPost);

/** Pass to getPublic: validates the raw response and returns view models. */
export const newsList = (ctx: AdapterContext) =>
  RawNewsList.transform(
    (raw): Page<NewsItem> => ({
      items: raw.map((p) => {
        const media = p._embedded?.["wp:featuredmedia"]?.[0];
        return {
          id: String(p.id),
          slug: p.slug,
          title: decodeEntities(p.title.rendered),
          summary: toPlainText(p.excerpt.rendered),
          bodyHtml: p.content.rendered.trim(),
          publishedAt: toIsoUtc(p.date_gmt),
          image: media ? { url: absoluteUrl(media.source_url, ctx.mediaBaseUrl), alt: media.alt_text } : null,
        };
      }),
      total: null,
      hasMore: false, // read X-WP-TotalPages from the response headers when paginating
    }),
  );
