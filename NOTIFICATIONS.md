# Feature 11 — Notifications UI

- **Header bell** (`features/notifications/components/notification-bell.tsx`, used by `workspace-shell.tsx`) polls every 30 s and shows an unread badge (capped at 99+). Its accessible name includes the count. The dropdown lists the latest 8 items with category, relative time (absolute Sri Lanka time on hover) and message. Opening an item marks it read and goes to its linked page. It also offers "Mark all read" and "View all".
- **`/notifications`**: All/Unread toggle, category filter, Open / Mark read per item, Mark all read, pagination, and loading/empty/error states.
- **Settings → Notification preferences**: category toggles, deadline lead time (1–168 h, validated before submit), and an external-channel opt-in that is disabled when the server has none configured.
- The sidebar user menu now links to Notifications.
- BFF `src/app/api/notifications/[[...path]]/route.ts`: allowlisted operations, same-origin writes, validated query and preference bodies, zod-parsed responses. Links must match `/recommendations/{uuid}`, `/produce/{uuid}` or `/monitoring`.

Tests: `npm test` (`tests/notifications.test.mjs`) and `npx playwright test e2e/notifications.spec.ts`. The main flow needs `E2E_FARMER_EMAIL`, `E2E_FARMER_PASSWORD` and `E2E_NOTIFICATIONS_SEEDED=1` (at least one unread notification).
