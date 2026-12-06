// Small, dependency-free helpers shared by the adapters. Pure functions — tested in text.test.ts.

const NAMED: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  hellip: "…", ndash: "–", mdash: "—", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”",
};

/** Decode HTML entities (`&#8217;`, `&#x2019;`, `&amp;` …) — WordPress titles arrive encoded. */
export function decodeEntities(input: string): string {
  return input.replace(/&(#\d+|#x[\da-f]+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === "#") {
      const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : match;
    }
    return NAMED[code.toLowerCase()] ?? match;
  });
}

/** HTML → plain text for summaries and titles. Not a sanitiser: never use the result as HTML. */
export function toPlainText(html: string): string {
  return decodeEntities(html.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
}

/** Any backend date string → ISO 8601 UTC. Strings without a zone (WordPress `date_gmt`) are UTC. */
export function toIsoUtc(value: string): string {
  const withZone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(value) ? value : `${value}Z`;
  const date = new Date(withZone);
  if (Number.isNaN(date.getTime())) throw new Error(`Unparseable date: ${value}`);
  return date.toISOString();
}

/** Relative media path (`/sites/default/files/a.jpg`) → absolute URL on the media host. */
export function absoluteUrl(url: string, base: string): string {
  return new URL(url, base.endsWith("/") ? base : `${base}/`).toString();
}
