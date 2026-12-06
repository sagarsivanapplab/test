// The view models every reference adapter must produce from its fixture in lib/mocks/fixtures/<backend>/.
// Used by each adapter's test; /scaffold keeps this file with the project's adapter.
import type { NewsItem } from "./types";

export const MEDIA_BASE_URL = "https://cms.example.qa";

export const EXPECTED_NEWS: Omit<NewsItem, "id">[] = [
  {
    slug: "ministers-visit-doha-schools",
    title: "Minister’s visit to Doha schools",
    summary: "The minister visited three schools to review the new curriculum.",
    bodyHtml: "<p>The minister visited three schools to review the new curriculum.</p>",
    publishedAt: "2026-10-01T08:00:00.000Z",
    image: { url: "https://cms.example.qa/media/visit.jpg", alt: "The minister talking with students" },
  },
  {
    slug: "new-term-dates",
    title: "New term dates announced",
    summary: "",
    bodyHtml: "<p>Term starts on 4 January.</p>",
    publishedAt: "2026-09-28T06:30:00.000Z",
    image: null,
  },
];
