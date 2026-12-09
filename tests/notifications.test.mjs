import test from "node:test";
import assert from "node:assert/strict";
import { badgeText, categories, categoryLabels, notificationSchema, pageSchema, preferencesPayload, preferencesSchema, preferencesUpdateSchema } from "../src/features/notifications/schema.ts";

const id = "00000000-0000-4000-8000-000000000001";
const at = "2026-12-08T01:00:00Z";
const base = { id, category: "better_market", severity: "success", title: "Better market detected", message: "Meegoda now estimates more.", entity_type: "monitor", entity_id: id, produce_batch_id: id, link: "/monitoring", created_at: at, read_at: null, read: false };

test("only links to known in-app resources are accepted", () => {
  for (const link of ["/monitoring", `/recommendations/${id}`, `/produce/${id}`]) assert.equal(notificationSchema.safeParse({ ...base, link }).success, true);
  for (const link of ["https://evil.example", "//evil.example", "/recommendations/x", `/produce/${id}/edit`, "javascript:alert(1)", "/settings"]) assert.equal(notificationSchema.safeParse({ ...base, link }).success, false, link);
});

test("categories and labels cover every backend category", () => {
  assert.deepEqual([...categories].sort(), ["better_market", "data_unavailable", "deadline_approaching", "monitoring_completed", "recommendation_created"]);
  for (const category of categories) assert.ok(categoryLabels[category]);
  assert.equal(notificationSchema.safeParse({ ...base, category: "sale_completed" }).success, false);
  assert.equal(notificationSchema.safeParse({ ...base, severity: "panic" }).success, false);
});

test("page carries unread count and badge caps at 99+", () => {
  const page = pageSchema.parse({ items: [base], total: 1, unread_count: 1, page: 1, page_size: 20 });
  assert.equal(page.unread_count, 1);
  assert.equal(badgeText(0), "0");
  assert.equal(badgeText(7), "7");
  assert.equal(badgeText(100), "99+");
});

test("preferences validate lead time and strip server-only fields", () => {
  const prefs = { recommendation_created: true, better_market: true, deadline_approaching: true, monitoring_completed: false, data_unavailable: true, deadline_lead_hours: 24, external_enabled: false };
  const full = preferencesSchema.parse({ ...prefs, available_external_channels: [], updated_at: null });
  assert.deepEqual(preferencesPayload(full), prefs);
  for (const lead of [0, 169, 1.5]) assert.equal(preferencesUpdateSchema.safeParse({ ...prefs, deadline_lead_hours: lead }).success, false);
  assert.equal(preferencesUpdateSchema.safeParse({ ...prefs, sms: true }).success, false);
});
