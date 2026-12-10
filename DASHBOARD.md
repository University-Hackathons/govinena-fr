# Dashboard (frontend)

- `/dashboard` replaces the earlier local preview fixtures (deleted) with `GET /api/dashboard/summary` (BFF at `src/app/api/dashboard/summary/route.ts`, zod-validated).
- Summary cards, available quantity by crop, next sell-by dates, monitored recommendations, recent recommendations, recorded outcomes, and a Recharts verified-price chart (median line plus min–max band, gaps for missing days, crop selector, screen-reader table).
- Shortcuts: Add produce (`/produce/new`) and Generate recommendation (`/recommendations/new`).
- States: skeleton loading, error with retry, profile onboarding, a getting-started card for empty accounts, and per-section empty states. Values the backend reports as `null` are shown as "Not enough data to calculate".
- Tests:
  - `tests/dashboard.test.mjs`
  - `e2e/dashboard.spec.ts`: the main flow needs `E2E_FARMER_EMAIL` and `E2E_FARMER_PASSWORD`. The API test always runs.
