---
paths:
  - "components/**"
  - "app/**"
  - "styles/**"
  - "lib/fonts.ts"
---

# Styling — responsive, scaling, fonts, states (CLAUDE.md §7)

## Responsive — fluid tokens, not breakpoint jumps

For anything that visibly scales (spacing, font size, icon size):

- Define a `clamp()` token in `tokens.css` — generate it with `pnpm token:clamp <minPx> <maxPx> <minVw> <maxVw> --name=--token`, don't hand-calculate. The maths: `slope = (max−min)/(vMax−vMin)`, `intercept = min − slope×vMin`, value = `clamp(min, intercept + slope×100vw, max)`. Comment the range: `/* 14px @1400 → 18px (Figma) @1920 */`
- Apply via `var()`: `px-[var(--spacing-nav-item-x)]`, `text-[length:var(--text-nav-item)]`. Never inline the clamp string in a component.
- Hard collapse points (desktop nav → drawer) get a named breakpoint token (`--breakpoint-nav: 87.5rem` → `nav:` variant), set after measuring overflow in the browser (`scrollWidth` vs `clientWidth`) with a safety margin — don't guess `lg`/`xl`.
- Simple on/off switches (`hidden nav:flex`) can use plain breakpoint classes.
- Minimum test width 320px, in every locale.

## Laptop scaling — one rule, not a media query per screen

- Display scaling narrows the viewport: a 1920 laptop at 125% is **1536** CSS px, 150% → **1280**, 175% → ~1097, 200% → 960. Fixed sizes from a 1920 design then look oversized.
- `styles/scaling.css` (imported by `app/globals.css`) scales the **root font size** 16 px @1920 → 13 px @1280, 13 px floor down to 1024, normal 100% below that. Tailwind sizes text, spacing and gaps in `rem`, so they all follow. **Never add per-screen media queries to shrink sizes** — fix the scale instead.
- Units: **`rem`** for page-level sizes (text, spacing, layout) · **`em`** for padding / icons inside a component that should follow its own text size · **`px`** only for hairlines (1 px borders, outlines). ⚙ Raw `px` in Tailwind brackets is already blocked — it wouldn't scale.
- Never shrink by `devicePixelRatio`, CSS `zoom`, `transform: scale()` or a viewport meta trick. People choose 175–200% because they need it; browser zoom must still enlarge everything (WCAG 1.4.4 / 1.4.10, Mada). 200% scaling (960 px) correctly gets the tablet layout at full size.
- Sizes that need their own curve (a 64 px hero title) get a `clamp()` token on top. Expect a step at 1024 px — that's where tablet layout becomes desktop.
- Different design frames (e.g. a 1440 laptop frame)? Recalculate the range with `pnpm token:clamp`, in `styles/scaling.css` only.

## Fonts

- Files in `public/fonts/`, loaded in `lib/fonts.ts` with `next/font/local`, using a `-local` variable name (`--font-brand-local`).
- Bridge in `tokens.css`: `--font-brand: var(--font-brand-local, system-ui), system-ui, sans-serif;` — keep the fallback inside `var()`: until a font is wired `--font-brand-local` is undefined, which would make the whole stack invalid
- Apply the font's `.variable` on `<html>` in the root/locale layout — not `<body>`.
- If a section uses one weight, set it once on the section root, not per text node.

## Icons — SVG files, not SVG code

- ⚙ Icons are **files** in `public/icons/<name>.svg` (lowercase-with-dashes), rendered with `<Icon name="…" />` from `components/ui/Icon.tsx` — never `<svg><path …/></svg>` pasted into a component. Files are cached by the browser, keep components readable, and can be swapped without touching code.
- `<Icon>` fills the file with the **current text colour** (CSS mask), so colour comes from `text-*`, `group-hover:` / `group-focus-visible:` and active states like text — never a colour inside the component. Size is `1em` (follows the text); override with a size token: `className="size-[var(--size-icon-nav)]"`.
- Decorative next to text → `<Icon name="home" />` (hidden from screen readers). Meaningful on its own (icon-only button or link) → put the name on the control (`aria-label` on the `<button>`/`<a>`) or `<Icon name="search" label={t("search")} />` — never both.
- Directional icons (arrows, chevrons, back / next) → `flip` mirrors them in Arabic. Logos, checkmarks, media controls and charts are never flipped.
- The SVG file: one colour (any — the colour is replaced), a `viewBox`, no `width`/`height`, no `<script>`, event handlers, external links or embedded images (`tests/unit/icons.test.ts` checks, and that every `<Icon name>` used has a file).
- **Multi-colour artwork** (logos, illustrations, flags) is not an icon: keep the SVG file in `public/assets/` and show it with `next/image` + `unoptimized` + `alt` (empty `alt=""` if decorative).
- **Inline SVG only when the developer asks for it** — an animated icon, a chart, a multi-colour icon whose parts change colour on hover. It then lives in `components/svg/`, the one folder the lint rule allows it.

## Container width

Width lives only in `--container-max-w` (`tokens.css`) and `components/ui/Container.tsx`. Use `<Container>` for a plain wrapper; when a component owns its wrapper element, merge `CONTAINER_CLASSNAME` via `cn()`.

## Interactive states

- Hover, focus and open states are built once in shared primitives and reused — never hand-rolled per component.
- Drive them from one `group` on the `<a>`/`<button>`: children use `group-hover:` **and** `group-focus-visible:` (plus `group-aria-expanded:` for triggers that open a panel), so keyboard users get the same feedback as mouse users.
- Indicators (underlines, bars, fills) must contrast with the surface they sit on — never the surface's own colour.
- Animate transform/opacity only; respect `prefers-reduced-motion` in the shared animation config.
- **Stretched-button cards:** put the focus style on the card with `has-[:focus-visible]:` (shows for keyboard focus, not for a mouse click) — not `focus-within:`, which also fires on click. When focus is moved back to the card on purpose (closing a modal returns focus to its trigger — required), the browser may show the focus style even after a mouse click; keep it — soften a hard ring into a glow if it reads as a border, never remove it.
- **Portals don't inherit page classes.** Content rendered with `createPortal(…, document.body)` (modals, toasts) sits outside the page's wrappers — re-apply the font class and theme classes on the portal's root element.

## Grid heights

- Grid items stretch to the tallest item in the row by default. Columns of different length that should end at their own height → `self-start` on the item.
- Equal height across a row → keep the default stretch and add `h-full` on **every** nested level down to the element that draws the box — one `h-full` on the outer item isn't enough.
- A percentage height (`h-full`) against a parent whose height is `auto` is ignored — that's why `self-start` and an inner `h-full` don't fight.
- Equal height for one inner piece only (e.g. just the coloured header of each column) can't come from the grid row — use a `min-height` token sized for the longest content, in both languages.
