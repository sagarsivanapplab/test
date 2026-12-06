---
paths:
  - "components/**"
  - "app/**"
  - "messages/**"
  - "lib/i18n/**"
  - "lib/utils/**"
---

# i18n & RTL — details (CLAUDE.md §7)

- ⚙ Logical properties only (`ps-`, `pe-`, `ms-`, `me-`, `start-`, `end-`, `text-start`, `rounded-s`, `border-e`), never `pl-`/`pr-`/`left-`/`right-`/`text-left`. `dir` + `lang` set on `<html>` per locale.
- Every translation key goes into every `messages/*.json` (`lib/i18n/messages.test.ts` checks). ⚙ No hardcoded UI strings. Keys are typed — a wrong `t()` key fails `pnpm typecheck`.
- `lang` on inline opposite-language runs. Dates and numbers through `lib/utils` formatters (numeral system and calendar decided once — CLAUDE.md §10).
- Minimum test width 320px, in every locale.
