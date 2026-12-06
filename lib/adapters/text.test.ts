import { describe, expect, test } from "vitest";
import { absoluteUrl, decodeEntities, toIsoUtc, toPlainText } from "./text";

describe("adapter text helpers", () => {
  test("decodeEntities: numeric, hex and named entities; unknown ones left alone", () => {
    expect(decodeEntities("Minister&#8217;s &#x2014; Q&amp;A &hellip;")).toBe("Minister’s — Q&A …");
    expect(decodeEntities("&notanentity; &#0;")).toBe("&notanentity; &#0;");
  });

  test("toPlainText: strips tags, decodes, collapses whitespace", () => {
    expect(toPlainText("<p>Hello <strong>world</strong></p>\n<p>&amp; more</p>")).toBe("Hello world & more");
    expect(toPlainText("")).toBe("");
  });

  test("toIsoUtc: every backend's date format → the same ISO string", () => {
    const iso = "2026-10-01T08:00:00.000Z";
    expect(toIsoUtc("2026-10-01T08:00:00")).toBe(iso); // WordPress date_gmt (no zone = UTC)
    expect(toIsoUtc("2026-10-01T08:00:00Z")).toBe(iso); // .NET, Graph
    expect(toIsoUtc("2026-10-01T08:00:00.000000Z")).toBe(iso); // Laravel (microseconds)
    expect(toIsoUtc("2026-10-01T11:00:00+03:00")).toBe(iso); // Drupal with a Doha offset
    expect(() => toIsoUtc("not a date")).toThrow();
  });

  test("absoluteUrl: relative media paths resolve against the media host", () => {
    expect(absoluteUrl("/media/a.jpg", "https://cms.example.qa")).toBe("https://cms.example.qa/media/a.jpg");
    expect(absoluteUrl("https://cdn.example.qa/a.jpg", "https://cms.example.qa")).toBe("https://cdn.example.qa/a.jpg");
  });
});
