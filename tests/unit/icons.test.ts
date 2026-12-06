// @vitest-environment node
// Icons are SVG files in public/icons/ (CLAUDE.md §7, .claude/rules/styling.md Icons). This keeps them safe and present:
// an SVG served from our own origin can run script if opened directly, and a missing file is an invisible icon.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";

const root = process.cwd();
const ICONS = path.join(root, "public", "icons");

const iconFiles = existsSync(ICONS) ? readdirSync(ICONS).filter((f) => f.endsWith(".svg")) : [];

function sourceFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return name === "node_modules" ? [] : sourceFiles(full);
    return /\.(tsx|ts|jsx|js)$/.test(name) && !/\.(test|spec)\./.test(name) ? [full] : [];
  });
}

describe("icon files (public/icons)", () => {
  test.each(iconFiles)("%s is a plain, safe SVG", (file) => {
    const svg = readFileSync(path.join(ICONS, file), "utf8");
    expect(file, "file names are lowercase-with-dashes").toMatch(/^[a-z0-9]+(-[a-z0-9]+)*\.svg$/);
    expect(svg, "must be an <svg> with a viewBox (so it scales)").toMatch(/<svg[^>]*\sviewBox=/);
    expect(svg, "no <script>").not.toMatch(/<script/i);
    expect(svg, "no event handlers (onload=…)").not.toMatch(/\son[a-z]+\s*=/i);
    expect(svg, "no external links or embedded images").not.toMatch(/(href|src)\s*=\s*["'](https?:|\/\/|data:)/i);
    expect(svg, "no <foreignObject>").not.toMatch(/<foreignObject/i);
  });
});

describe("<Icon name> usage", () => {
  const used = [...new Set(
    [...sourceFiles(path.join(root, "components")), ...sourceFiles(path.join(root, "app"))].flatMap((file) =>
      [...readFileSync(file, "utf8").matchAll(/<Icon\b[^>]*?\bname=["']([^"']+)["']/g)].map((m) => m[1]),
    ),
  )];

  test("every icon name used in code has a file in public/icons", () => {
    const missing = used.filter((name) => !existsSync(path.join(ICONS, `${name}.svg`)));
    expect(missing, "add the SVG file (exported from the design) to public/icons/").toEqual([]);
  });
});
