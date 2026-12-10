import test from "node:test";
import assert from "node:assert/strict";
import { chartRows, dashboardSchema, isNewAccount } from "../src/features/dashboard/schema.ts";

const at = "2026-12-10T01:00:00Z";
const empty = {
  as_of: at, has_profile: true,
  produce: { active_batches: 0, past_sell_by: 0, by_crop: [], next_sell_by: [] },
  monitoring: { active: 0, items: [] },
  recommendations: { total: 0, accepted: 0, recent: [] },
  notifications: { unread: 0, last_7_days: 0 },
  outcomes: { recorded: 0, complete: 0, incomplete: 0, with_calculated_net: 0, total_reported_net_lkr: null, average_difference_lkr: null, followed_recommendation: 0, with_market_reported: 0 },
  price_trends: { start_date: "2026-12-01", end_date: "2026-12-05", price_type: "wholesale", truncated: false, series: [] },
};
const series = { crop_id: "tomato", crop_name: "Tomato", markets: 2, observation_days: 2, points: [
  { date: "2026-12-02", median_price_per_kg: "120.00", min_price_per_kg: "100.00", max_price_per_kg: "140.00", observations: 3 },
  { date: "2026-12-05", median_price_per_kg: "130.00", min_price_per_kg: "130.00", max_price_per_kg: "130.00", observations: 1 },
] };

test("empty accounts parse and are treated as new", () => {
  const summary = dashboardSchema.parse(empty);
  assert.equal(isNewAccount(summary), true);
  assert.equal(summary.outcomes.total_reported_net_lkr, null);
  assert.equal(isNewAccount({ ...summary, produce: { ...summary.produce, active_batches: 1 } }), false);
});

test("schema rejects invented or malformed statistics", () => {
  assert.equal(dashboardSchema.safeParse({ ...empty, produce: { ...empty.produce, active_batches: -1 } }).success, false);
  assert.equal(dashboardSchema.safeParse({ ...empty, outcomes: { ...empty.outcomes, total_reported_net_lkr: "lots" } }).success, false);
  assert.equal(dashboardSchema.safeParse({ ...empty, price_trends: { ...empty.price_trends, price_type: "retail" } }).success, false);
  const zeroObservations = { ...series, points: [{ ...series.points[0], observations: 0 }] };
  assert.equal(dashboardSchema.safeParse({ ...empty, price_trends: { ...empty.price_trends, series: [zeroObservations] } }).success, false);
});

test("chart rows keep missing days as gaps, never zero", () => {
  const rows = chartRows(series, "2026-12-01", "2026-12-05");
  assert.deepEqual(rows.map((row) => row.date), ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"]);
  assert.deepEqual(rows.map((row) => row.median), [null, 120, null, null, 130]);
  assert.deepEqual(rows[1].range, [100, 140]);
  assert.equal(rows[0].range, null);
  assert.equal(rows[2].observations, 0);
  assert.equal(chartRows({ ...series, points: [] }, "2026-12-01", "2026-12-03").every((row) => row.median === null), true);
});
