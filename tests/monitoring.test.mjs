import test from "node:test";
import assert from "node:assert/strict";
import { availableActions, differenceLKR, isLive, monitorDetailSchema, monitorSchema, startMonitoringSchema } from "../src/features/monitoring/schema.ts";

const id = "00000000-0000-4000-8000-000000000001";
const at = "2026-12-08T01:00:00Z";
const snapshot = { market_id: "dambulla-dec", market_name: "Dambulla", expected_net_proceeds_lkr: "19700.00", observation_id: id, price_per_kg: "200.000000", observed_at: at, arrival_at: at, assessed_at: at, source: "original_run", revision_id: null };
const revision = { id, number: 1, status: "proposed", trigger_reason: "price_change", previous: snapshot, proposed: { ...snapshot, market_id: "meegoda-dec", market_name: "Meegoda", expected_net_proceeds_lkr: "25700.00", source: "revision" }, baseline_net_lkr: "19700.00", improvement_lkr: "6000.00", improvement_pct: "30.457", explanation: "Verified scenario.", reasoning_source: "agent", agent_run_id: id, created_at: at, decided_at: null };
const monitor = { id, produce_batch_id: id, original_run_id: id, crop_id: "tomato", quantity_kg: "100.000", status: "active", version: 0, data_status: "ok", candidate_market_ids: ["dambulla-dec", "meegoda-dec"], monitor_until: at, check_interval_minutes: 60, min_improvement_lkr: "500.00", min_improvement_pct: "2.000", last_checked_at: null, next_check_at: at, current_recommendation: snapshot, pending_revision: revision, consecutive_failures: 0, created_at: at, updated_at: at, ended_at: null };

test("monitor schema keeps exact decimal proceeds and pending revision", () => {
  const parsed = monitorSchema.parse(monitor);
  assert.equal(parsed.pending_revision.proposed.expected_net_proceeds_lkr, "25700.00");
  assert.equal(monitorDetailSchema.parse({ ...monitor, events: [{ id, kind: "revision_proposed", message: "Revision 1", details: {}, created_at: at }], revisions: [revision] }).events.length, 1);
});

test("schema rejects unknown statuses, actions and malformed money", () => {
  for (const invalid of [{ status: "selling" }, { data_status: "guessed" }, { version: -1 }, { check_interval_minutes: 1 }, { current_recommendation: { ...snapshot, expected_net_proceeds_lkr: "lots" } }]) {
    assert.equal(monitorSchema.safeParse({ ...monitor, ...invalid }).success, false);
  }
  assert.equal(startMonitoringSchema.safeParse({ agent_run_id: id, user_id: id }).success, false);
  assert.equal(startMonitoringSchema.safeParse({ agent_run_id: "x" }).success, false);
});

test("controls follow status and ended monitors have none", () => {
  assert.deepEqual(availableActions("active"), ["pause", "stop"]);
  assert.deepEqual(availableActions("paused"), ["resume", "stop"]);
  for (const status of ["completed", "expired", "cancelled"]) { assert.deepEqual(availableActions(status), []); assert.equal(isLive(status), false); }
});

test("old versus new difference uses exact cents", () => {
  assert.equal(differenceLKR("19700.00", "25700.00"), "6000.00");
  assert.equal(differenceLKR("0.10", "0.30"), "0.20");
  assert.equal(differenceLKR("100.50", "-20.25"), "-120.75");
  assert.equal(differenceLKR("1000000000000000.01", "1000000000000000.02"), "0.01");
});
