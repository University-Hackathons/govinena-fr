# Feature 10 — Monitoring UI

- `/monitoring` lists live (active/paused) and ended monitors. Each card shows the current recommendation and estimated net, last/next check, deadline and thresholds, plus data-unavailable, expired and check-failure states. Controls: Check now, Pause/Resume, and Stop (confirmed). A proposed update shows old vs new estimated net proceeds with an exact-cents difference and Accept/Reject buttons. "Show timeline" loads revisions and activity events.
- Recommendation detail (`/recommendations/{id}`) has **Start monitoring** for completed, unrejected runs.
- The BFF route `src/app/api/monitoring/[[...path]]/route.ts` allowlists the backend operations. It requires a same-origin POST, caps bodies at 16 KB, validates the status filter, and zod-validates every response.

Tests: `npm test` (`tests/monitoring.test.mjs`) and `npx playwright test e2e/monitoring.spec.ts`. The main-flow e2e needs `E2E_FARMER_EMAIL`, `E2E_FARMER_PASSWORD`, `E2E_MONITOR_RUN_ID`, and optionally `E2E_MONITOR_EXPECT_REVISION=1` after importing a better verified price.
