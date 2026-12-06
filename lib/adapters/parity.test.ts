// Template-only: proves every reference adapter turns its backend's response into the same view
// models, so components never depend on the backend. /scaffold deletes this file with the unused adapters.
import { expect, test } from "vitest";
import dotnet from "@/lib/mocks/fixtures/dotnet/news-list.json";
import drupal from "@/lib/mocks/fixtures/drupal/news-list.json";
import laravel from "@/lib/mocks/fixtures/laravel/news-list.json";
import sharepoint from "@/lib/mocks/fixtures/sharepoint/news-list.json";
import wordpress from "@/lib/mocks/fixtures/wordpress/news-list.json";
import { newsList as dotnetNews } from "./dotnet/news";
import { newsList as drupalNews } from "./drupal/news";
import { MEDIA_BASE_URL } from "./expected-news";
import { newsList as laravelNews } from "./laravel/news";
import { newsList as sharepointNews } from "./sharepoint/news";
import { newsList as wordpressNews } from "./wordpress/news";

test("all five backends produce identical view models (ids aside)", () => {
  const ctx = { mediaBaseUrl: MEDIA_BASE_URL };
  const results = [
    dotnetNews(ctx).parse(dotnet),
    laravelNews(ctx).parse(laravel),
    wordpressNews(ctx).parse(wordpress),
    drupalNews(ctx).parse(drupal),
    sharepointNews(ctx).parse(sharepoint),
  ].map((page) => page.items.map((item) => ({ ...item, id: "" })));
  for (const r of results) expect(r).toEqual(results[0]);
});
