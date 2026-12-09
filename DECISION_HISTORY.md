# Decision history (frontend)

- `/history`: a paginated list of recommendations showing decision, outcome status, estimated net, reported actual net and the difference. Filters cover crop, market, date range, decision and outcome. There are separate empty states for "no history" and "no matches", and the missing outcome fields are listed.
- `/history/[id]`: estimate and reported-actual cards side by side, the **Record Sale Outcome** form (all fields optional, prefilled for updates, versioned), a "Mark as modified" form, recorded assumptions and alternatives, a snapshot integrity warning, links to the recommendation, monitoring, batch and previous/replacing records, and the audit trail.
- BFF: `src/app/api/decision-history/[[...path]]/route.ts`. It allowlists methods and paths, requires same-origin writes, caps bodies at 8 KB, zod-validates both requests and responses, and maps errors.
- Schema and helpers: `src/features/decision-history/schema.ts`.
- Tests:
  - `tests/decision-history.test.mjs`
  - `e2e/decision-history.spec.ts`: the main flow needs `E2E_FARMER_EMAIL`, `E2E_FARMER_PASSWORD` and `E2E_HISTORY_SEEDED=1` (a recommendation with no outcome). The API-security test always runs.
