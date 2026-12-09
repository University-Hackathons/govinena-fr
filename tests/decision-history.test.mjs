import test from "node:test";
import assert from "node:assert/strict";
import { detailSchema, filterSchema, historyPageSchema, outcomeDefaults, outcomeFormSchema, outcomePayload, outcomePayloadSchema } from "../src/features/decision-history/schema.ts";

const id = "00000000-0000-4000-8000-000000000001";
const at = "2026-12-08T01:00:00Z";
const empty = { kind: "reported_actual", status: "not_recorded", missing_fields: [], version: null, sold_at: null, market_id: null, market_name: null, quantity_sold_kg: null, price_per_kg: null, transport_cost_lkr: null, other_costs_lkr: null, notes: null, actual_gross_lkr: null, actual_total_cost_lkr: null, actual_net_lkr: null, difference_lkr: null, difference_pct: null, followed_recommendation: null, updated_at: null };
const record = { id, produce_batch_id: id, source_type: "agent_run", agent_run_id: id, revision_id: null, monitor_id: null, crop_id: "tomato", crop_name: "Tomato", quantity_kg: "100.000", decision: "accepted", decision_note: null, decided_at: at, superseded_by_id: null, previous_record_id: null, estimate: { kind: "estimate", market_id: "dambulla-dec", market_name: "Dambulla", expected_net_proceeds_lkr: "19700.00", expected_gross_revenue_lkr: "20000.00", total_cost_lkr: "300.00", price_per_kg: "200.000000", assessed_at: at }, outcome: empty, snapshot_verified: true, captured_at: at };
const form = { sold_at: "", market_id: "", market_name_other: "", quantity_sold_kg: "", price_per_kg: "", transport_cost_lkr: "", other_costs_lkr: "", notes: "" };

test("estimates and reported actuals are distinct, typed shapes", () => {
  const page = historyPageSchema.parse({ items: [record], total: 1, page: 1, page_size: 10, disclosure: "No automatic learning." });
  assert.equal(page.items[0].estimate.kind, "estimate");
  assert.equal(page.items[0].outcome.kind, "reported_actual");
  assert.equal(historyPageSchema.safeParse({ ...page, items: [{ ...record, outcome: { ...empty, kind: "estimate" } }] }).success, false);
  assert.equal(detailSchema.parse({ ...record, snapshot: { recommended: {} }, events: [], disclosure: "x" }).snapshot_verified, true);
});

test("partial outcomes are allowed and blank fields become null", () => {
  assert.equal(outcomeFormSchema.safeParse(form).success, true);
  const payload = outcomePayload({ ...form, price_per_kg: "230" }, null, () => at);
  assert.deepEqual(payload, { expected_version: null, sold_at: null, market_id: null, market_name_other: null, quantity_sold_kg: null, price_per_kg: "230", transport_cost_lkr: null, other_costs_lkr: null, notes: null });
  assert.equal(outcomePayload({ ...form, sold_at: "2026-12-08T10:00" }, 2, () => at).sold_at, at);
});

test("outcome form rejects invalid values and conflicting markets", () => {
  for (const bad of [{ quantity_sold_kg: "0" }, { quantity_sold_kg: "1.2345" }, { price_per_kg: "-5" }, { price_per_kg: "1.234" }, { transport_cost_lkr: "abc" }, { market_id: "dambulla-dec", market_name_other: "Roadside" }, { market_name_other: "a\nb" }]) {
    assert.equal(outcomeFormSchema.safeParse({ ...form, ...bad }).success, false, JSON.stringify(bad));
  }
  assert.equal(outcomePayloadSchema.safeParse({ ...outcomePayload(form, null, () => at), actual_net_lkr: "1" }).success, false);
});

test("existing outcome prefills the form", () => {
  const values = outcomeDefaults({ ...empty, status: "incomplete", version: 1, market_name: "Village collector", price_per_kg: "230.00" }, (value) => value);
  assert.equal(values.market_name_other, "Village collector");
  assert.equal(values.price_per_kg, "230.00");
  assert.equal(outcomeDefaults({ ...empty, market_id: "dambulla-dec", market_name: "Dambulla" }, (value) => value).market_name_other, "");
});

test("history filters validate ids, dates and order", () => {
  assert.equal(filterSchema.safeParse({ crop_id: "tomato", date_from: "2026-12-01", date_to: "2026-12-08", page: "2" }).success, true);
  for (const bad of [{ crop_id: "Bad Id" }, { date_from: "2026-12-09", date_to: "2026-12-01" }, { date_from: "yesterday" }, { decision: "sold" }, { page_size: "51" }, { user_id: id }]) {
    assert.equal(filterSchema.safeParse(bad).success, false, JSON.stringify(bad));
  }
});
