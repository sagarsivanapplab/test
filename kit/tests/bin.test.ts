// The helpers behind `pnpm kit:update` and `pnpm updates` (bin/lib.mjs): reading the kit entry, git URLs, the
// version-range check that picks a security fix within the same major, and the macOS / Windows differences —
// tested for both platforms on any machine.
import { describe, expect, test } from "vitest";

const libPath = "../bin/lib.mjs"; // plain JS run by Node in projects; imported by path so typecheck doesn't need types for it
const { cmp, gitUrls, kitSpec, major, plain, quoteWin, samePath, satisfies, setJsonField, toolCommand } = await import(libPath);

describe("satisfies — advisory ranges", () => {
  test.each([
    ["16.4.3", ">=16.4.1", true],
    ["16.4.0", ">=16.0.0 <=16.4.0", true],
    ["16.4.1", ">=16.0.0 <=16.4.0", false],
    ["16.3.8", ">=15.5.9 <16.0.0 || >=16.3.8", true],
    ["16.1.0", ">=15.5.9 <16.0.0 || >=16.3.8", false],
    ["15.6.0", ">=15.5.9 <16.0.0 || >=16.3.8", true],
    ["1.2.3", "1.2.3", true],
    ["1.2.4", "=1.2.3", false],
    ["2.0.0", ">= 1.0.0 < 3.0.0", true],
    ["0.0.1", "<0.0.0", false],
    ["1.0.0", "", false],
  ])("%s in %j → %s", (v, range, expected) => {
    expect(satisfies(v, range)).toBe(expected);
  });
});

describe("cmp / major", () => {
  test("compares numerically, not as text", () => {
    expect(["1.10.0", "1.2.0", "1.9.9"].sort(cmp)).toEqual(["1.2.0", "1.9.9", "1.10.0"]);
    expect(major("16.4.3")).toBe("16");
  });
});

describe("kitSpec", () => {
  test("reads the release from the package.json entry", () => {
    expect(kitSpec({ dependencies: { "@applab/next-kit": "github:mani-applab/nextjs-starter#kit-v1.2.3&path:/kit" } })).toEqual({
      spec: "github:mani-applab/nextjs-starter#kit-v1.2.3&path:/kit",
      repoSpec: "github:mani-applab/nextjs-starter",
      current: "1.2.3",
    });
  });
  test("an unexpected entry has no version; a missing one is null", () => {
    expect(kitSpec({ dependencies: { "@applab/next-kit": "link:../kit" } })).toEqual({ spec: "link:../kit" });
    expect(kitSpec({ dependencies: {} })).toBeNull();
  });
});

describe("gitUrls", () => {
  test("github: tries SSH first, then HTTPS", () => {
    expect(gitUrls("github:mani-applab/nextjs-starter")).toEqual([
      "git@github.com:mani-applab/nextjs-starter.git",
      "https://github.com/mani-applab/nextjs-starter.git",
    ]);
  });
  test("other git specs are used as they are", () => {
    expect(gitUrls("git+file:///tmp/starter")).toEqual(["file:///tmp/starter"]);
  });
});

describe("toolCommand — starting pnpm and claude", () => {
  const node = "/usr/bin/node";
  test("pnpm: the pnpm running this script, through node, no shell — on every platform", () => {
    for (const platform of ["darwin", "win32"]) {
      expect(toolCommand("pnpm", ["install"], { platform, node, env: { npm_execpath: "C:\\Users\\a\\pnpm\\bin\\pnpm.cjs" } })).toEqual({
        file: node, args: ["C:\\Users\\a\\pnpm\\bin\\pnpm.cjs", "install"], shell: false,
      });
    }
  });
  test("pnpm as a standalone binary (@pnpm/exe) is started directly", () => {
    expect(toolCommand("pnpm", ["lint"], { platform: "win32", node, env: { npm_execpath: "C:\\pnpm\\pnpm.exe" } })).toEqual({ file: "C:\\pnpm\\pnpm.exe", args: ["lint"], shell: false });
  });
  test("started by npm or directly: Windows goes through cmd.exe (finds .cmd and .exe), macOS runs it as is", () => {
    const npm = { npm_execpath: "C:\\npm\\bin\\npm-cli.js" };
    expect(toolCommand("pnpm", ["lint"], { platform: "win32", node, env: npm })).toEqual({ file: "pnpm", args: ["lint"], shell: true });
    expect(toolCommand("claude", ["plugin", "update", "frontend-core@frontend-team"], { platform: "win32", node, env: {} })).toEqual({
      file: "claude", args: ["plugin", "update", "frontend-core@frontend-team"], shell: true,
    });
    expect(toolCommand("claude", ["plugin", "list"], { platform: "darwin", node, env: {} })).toEqual({ file: "claude", args: ["plugin", "list"], shell: false });
  });
});

describe("quoteWin", () => {
  test("plain arguments stay as they are; spaces, quotes and cmd symbols are quoted", () => {
    expect(quoteWin("next@16.4.3")).toBe("next@16.4.3");
    expect(quoteWin("--scope")).toBe("--scope");
    expect(quoteWin("C:/My Projects/app")).toBe('"C:/My Projects/app"');
    expect(quoteWin('say "hi"')).toBe('"say ""hi"""');
    expect(quoteWin("a&b")).toBe('"a&b"');
  });
});

describe("plain — symbols in the old Windows console", () => {
  test("ASCII in cmd / PowerShell, symbols in Windows Terminal, VS Code and on macOS", () => {
    expect(plain("✔ done — next → 1.2 … ✖ • ℹ", "win32", {})).toBe("OK done - next -> 1.2 ... X * i");
    expect(plain("✔ done", "win32", { WT_SESSION: "1" })).toBe("✔ done");
    expect(plain("✔ done", "win32", { TERM_PROGRAM: "vscode" })).toBe("✔ done");
    expect(plain("✔ done", "darwin", {})).toBe("✔ done");
  });
});

describe("samePath", () => {
  test("Windows ignores letter case; macOS compares exactly", () => {
    expect(samePath("C:\\Users\\Dev\\App", "c:\\users\\dev\\app", "win32")).toBe(true);
    expect(samePath("C:\\Users\\Dev\\App\\", "C:/Users/Dev/App", "win32")).toBe(true);
    expect(samePath("C:\\Users\\Dev\\App", "D:\\Users\\Dev\\App", "win32")).toBe(false);
    expect(samePath("/Users/dev/App", "/Users/dev/app", "linux")).toBe(false);
    expect(samePath("/tmp/../tmp/x", "/tmp/x", "darwin")).toBe(true);
  });
});

describe("setJsonField — package.json keeps its format", () => {
  test("CRLF (Windows checkout), tab indent and final newline are kept", () => {
    const crlf = '{\r\n\t"name": "app",\r\n\t"version": "1.0.0"\r\n}\r\n';
    expect(setJsonField(crlf, "applab", { starterNotesSeen: "2026-11-03" })).toBe(
      '{\r\n\t"name": "app",\r\n\t"version": "1.0.0",\r\n\t"applab": {\r\n\t\t"starterNotesSeen": "2026-11-03"\r\n\t}\r\n}\r\n',
    );
  });
  test("LF, two spaces; an existing field is replaced in place", () => {
    const lf = '{\n  "name": "app",\n  "applab": { "starterNotesSeen": "2026-01-01" },\n  "x": 1\n}\n';
    expect(setJsonField(lf, "applab", { starterNotesSeen: "2026-11-03" })).toBe(
      '{\n  "name": "app",\n  "applab": {\n    "starterNotesSeen": "2026-11-03"\n  },\n  "x": 1\n}\n',
    );
  });
});
