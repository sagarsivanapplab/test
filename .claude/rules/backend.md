---
paths:
  - "lib/api/**"
  - "lib/adapters/**"
  - "lib/schemas/**"
  - "lib/mocks/**"
  - "tests/contract/**"
  - "app/**/page.tsx"
  - "app/**/layout.tsx"
  - "app/**/route.ts"
---

# Backend adapter — the only backend-specific layer (CLAUDE.md §1)

- Every API response is validated **and mapped** by an adapter in `lib/adapters/{{BACKEND_ADAPTER}}/`: a Zod schema of the raw response with a `.transform()` to a view model from `lib/adapters/types.ts`. Pass the adapter's schema to `getPublic` / `getPrivate` — components only ever receive view models, never raw API shapes.
- New endpoint = raw schema + mapping + a fixture in `lib/mocks/fixtures/{{BACKEND_ADAPTER}}/` + a test, copied from the news example; then add it to `tests/contract/endpoints.ts`.
- Before switching mocks off, and after every backend release: set `API_BASE_URL` in `.env.local`, then `pnpm test:contract` checks the real API against the adapters (`docs/PROJECT-SETUP.md` §5.7).
- The client retries 429 / 503 (max 2, honouring `Retry-After`, never waiting more than 5 s). Credentials the backend needs on every call go in `lib/api/backend-auth.ts` — server-only, never `NEXT_PUBLIC_*`.
- **{{BACKEND}} specifics** (from `docs/PROJECT-SETUP.md` §4 — keep them true as the project learns more):
{{BACKEND_NOTES}}

## API payloads — raise with the backend team if violated (CLAUDE.md §5)

- Only the fields the UI uses. Shared objects referenced by ID, not repeated. Related records in one call — no N+1.
