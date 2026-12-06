---
paths:
  - "components/**"
  - "app/**"
  - "styles/**"
  - "docs/design/**"
  - "public/assets/**"
---

# Design → code: Figma, screenshots or HTML wireframe (CLAUDE.md §7)

The design source varies per project — Figma, screenshots, an HTML wireframe / prototype, or a mix (CLAUDE.md "Design source"). Build from an HTML wireframe with the **`wireframe-to-page`** skill; check any built page against its design with **`design-qa`**.

## Figma → code

- Tokens first, then `components/ui` primitives, then pages.
- Read one node at a time (file key + node ID of the specific frame).
- Figma gives layout, not semantics — add heading levels, landmarks, alt text, RTL and keyboard behaviour yourself.
- HTML-sourced pages are rebuilt, not pasted: extract content, reuse existing `components/ui` / `sections`, rebuild the rest against tokens.
- Figma asset URLs expire (~7 days). Download to `public/assets/` immediately; never ship a Figma URL.
- **Icons come out of the design as files, not code.** Figma's code output inlines icons as `<svg>` — export / download each one to `public/icons/<name>.svg` instead and render it with `<Icon name>` (`.claude/rules/styling.md` Icons). Same for an HTML wireframe's inline `<svg>` icons: save each as a file. Name icons by meaning (`search`, `chevron-right`), not by Figma layer name, and reuse an existing file before adding a new one.

## HTML wireframe → code

- Use the **`wireframe-to-page`** skill. Wireframe exports are often self-unpacking single-file bundles: a static read shows only a loader — render them first (the skill's script does), then read the rendered DOM and the embedded content data.
- Content (both languages) comes from the wireframe's data, copied verbatim into fixtures — never retyped from a screenshot, never hardcoded in components.
- Exact sizes, colours and shadows come from the wireframe's computed styles, then map to the nearest existing token; a new token only when nothing is close, and say so.
- The wireframe's markup is not reused: rebuild with `components/ui` primitives, valid semantics and the project's pipeline.

## Screenshots → code (no Figma)

- Screenshots live in `docs/design/` — one file per page and breakpoint (`home-desktop.png`, `home-mobile.png`). Read one at a time, like a Figma node.
- Tokens first: propose `tokens.css` from the screenshots, mark every value `/* estimated from screenshot */`, and list them for the developer to confirm with the client. Exact brand colours and fonts from a brand guide always win over estimates.
- What a screenshot doesn't show — RTL, missing breakpoints, hover / focus / open / error states — is designed from the shared primitives, not invented per page. Say what you assumed.
- Never crop images or icons out of a screenshot for the build; ask for the original files and use a reserved-space placeholder until they arrive.
