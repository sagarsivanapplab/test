// SharePoint reference adapter: fixture → view models. Copy this test for every new endpoint.
import { describe, expect, test } from "vitest";
import fixture from "@/lib/mocks/fixtures/sharepoint/news-list.json";
import { EXPECTED_NEWS, MEDIA_BASE_URL } from "../expected-news";
import { newsList } from "./news";

const schema = newsList({ mediaBaseUrl: MEDIA_BASE_URL });

describe("SharePoint news adapter", () => {
  test("maps the fixture to the shared view model", () => {
    const page = schema.parse(fixture);
    const ids = ["7", "8"];
    expect(page.items).toEqual(EXPECTED_NEWS.map((item, i) => ({ id: ids[i], ...item })));
    expect(page.total).toBe(null);
    expect(page.hasMore).toBe(false);
  });

  test("rejects a response that doesn't match the contract", () => {
    expect(schema.safeParse({ unexpected: true }).success).toBe(false);
  });
});
