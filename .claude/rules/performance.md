---
paths:
  - "components/**"
  - "app/**"
  - "lib/fonts.ts"
  - "next.config.ts"
  - "public/**"
---

# Performance — details (CLAUDE.md §5)

## Loading & bundles

- ⚙ No CDN-hosted libraries (jsDelivr, cdnjs, unpkg). Install with pnpm so they're bundled and self-hosted.
- ⚙ No raw `<script src>`. Third-party scripts go through `next/script` with `strategy="lazyOnload"` or `"afterInteractive"`.
- Heavy client-only components (sliders, maps, video players, charts) via `next/dynamic`, imported by the page that uses them — not from a shared layout.
- Each library is imported once. Check a new dependency's cost with `ANALYZE=true pnpm build` and prefer a lighter option or a native API.

## Images & media

- ⚙ `next/image` only, never a raw `<img>`. Never serve original uploads. Large PNG / JPEG sources in `public/assets` → **`images-webp`** skill (never social-share images, icons or SVG).
- **LCP / hero image: `priority`, never lazy.** Everything below the fold stays lazy (the default). One or two `priority` images per page at most.
- Always reserve space: `width` + `height`, or `fill` inside a parent with a fixed `aspect-ratio`. Same for iframes, video, maps and banners.
- Always set `sizes`. AVIF/WebP via `images.formats` in `next.config.ts`. API image hosts registered in `images.remotePatterns`.
- Video: `preload="none"` (or `"metadata"`) plus a `poster`; never autoplay a heavy file above the fold.

## Fonts

- Self-hosted via `next/font/local` only (`.claude/rules/styling.md` Fonts) — no Google Fonts / Typekit `<link>`s.
- `woff2`, subset to the glyphs used (Arabic families especially), only the weights the design uses, `display: "swap"`, `preload` only above-the-fold weights.

## Client JavaScript

- Keep work on the server; `"use client"` only for real interaction.
- Never build hundreds of DOM nodes at once — paginate, virtualise, or render in batches (e.g. 20 per `requestAnimationFrame`).
- No nested loops over large data: compute lookups once, on the server or with `useMemo`.
- Effects run once: correct dependencies plus cleanup (Strict Mode double-runs effects in dev — cleanup must make that harmless).
- React Compiler-safe patterns (the `react-hooks` lint rules enforce them): no `setState` written directly in an effect body to detect "mounted in the browser" — use `useSyncExternalStore` with a no-op `subscribe`, `getSnapshot` → `true`, `getServerSnapshot` → `false`; no reading or writing `ref.current` during render — do it in effects or event handlers.
- Scroll / resize / pointer: prefer CSS or `IntersectionObserver`. If a listener is unavoidable: attach once, `{ passive: true }`, throttle to one run per `requestAnimationFrame`.
- Wait for the element or data (ref callback, effect, promise) — never a fixed `setTimeout`.
- Keep INP low: split any input-driven task over ~50ms (heavy filtering, sorting) — move it to the server or yield between chunks.
