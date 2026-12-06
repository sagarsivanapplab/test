// Drupal reference adapter: fixture → view models. Copy this test for every new endpoint.
import { describe, expect, test } from "vitest";
import fixture from "@/lib/mocks/fixtures/drupal/news-list.json";
import { EXPECTED_NEWS, MEDIA_BASE_URL } from "../expected-news";
import { newsList } from "./news";

const schema = newsList({ mediaBaseUrl: MEDIA_BASE_URL });

describe("Drupal news adapter", () => {
  test("maps the fixture to the shared view model", () => {
    const page = schema.parse(fixture);
    const ids = ["6f2b1c8e-6b8a-4f8e-9a3e-1d2c3b4a5f60", "7a3c2d9f-7c9b-4a9f-8b4f-2e3d4c5b6a71"];
    expect(page.items).toEqual(EXPECTED_NEWS.map((item, i) => ({ id: ids[i], ...item })));
    expect(page.total).toBe(null);
    expect(page.hasMore).toBe(false);
  });

  test("rejects a response that doesn't match the contract", () => {
    expect(schema.safeParse({ unexpected: true }).success).toBe(false);
  });
});
