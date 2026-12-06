---
paths:
  - "components/**"
  - "app/**"
  - "styles/**"
---

# Accessibility — details (CLAUDE.md §4)

- Semantics: landmarks, one `<h1>` per page, no skipped heading levels, `<button>`/`<a>` — never `<div onClick>`.
- Any change to `components/sections` or `components/templates`: Tab / Shift+Tab through everything it touches before calling it done.
- Anything revealed on hover (accordion, dropdown, tooltip, panel group) must work on focus alone, and its ARIA pattern is decided when it's built — `aria-expanded` on a disclosure trigger, `role="tab"` + `aria-selected` for tabs — not retrofitted.
- The **first instance** of a reusable interactive pattern gets a full keyboard + screen-reader check before it's copied anywhere else.
- **Clickable cards use the stretched-button pattern.** A `<button>` may only contain phrasing content (text, `<span>`, inline icons) — never `<h2>`–`<h6>`, `<p>` or `<div>`; wrapping a card in a button renders fine but is invalid HTML and fails the W3C gate. Card = a plain `<div className="relative">` with its real heading and paragraph, plus one empty `<button type="button" aria-label="<title — context>" className="absolute inset-0" />` over it: one click target, one Tab stop, valid markup. Same for links (`<a>` may wrap blocks, but one stretched link keeps one Tab stop when the card also holds other controls). `<span>` is for inline or decorative content only, never a stand-in for a heading or paragraph.
- **Heading level follows visual nesting**: a card inside a group or under a parent card is one level deeper than its parent (`h3` group → `h4` card), never flattened to the same level. Reusable blocks take the level from a prop.
- Page audits use the **`a11y-audit` skill** (plugin `frontend-core`); whole-site Mada readiness uses **`mada-audit`** (plugin `frontend-gov`, enabled for Mada projects). Same steps, triage and report every time; never change a design token to fix contrast (record it in `docs/a11y-findings.md` for the designer). Neither is Mada certification.
- Visible focus on everything: one focus-ring token and `focus-ring` utility, consumed by every primitive. ⚙ Never `outline-none` — use `focus-ring`.
- ⚙ `jsx-a11y` strict runs on `components/` and `app/`.
- Route changes move focus to the `<h1>`/`<main>` and announce via an `aria-live` region; skip link is the first focusable element.
- Forms: associated `<label>`, errors via `aria-describedby` + `aria-invalid`, an error summary on submit, never colour alone.
- Contrast checked when tokens are defined: 4.5:1 text, 3:1 large text and UI boundaries — every colour pair the design uses is a row in `styles/contrast.test.ts`. Raise failures with the designer immediately.
- W3C markup validation (`html-validate`) is a CI gate; check a page on demand with the **`w3c-validate`** skill. CMS rich-text is the most likely source of invalid markup. Heading problems: **`heading-hierarchy`** skill — reusable blocks take their heading level from a prop, never hardcode it.
