import { z } from "zod";

const decimal = z.string().regex(/^-?\d+(?:\.\d+)?$/);
const timestamp = z.iso.datetime({ offset: true });
const catalogID = z.string().regex(/^[a-z0-9][a-z0-9_-]{0,63}$/);

export const decisions = ["pending", "accepted", "rejected", "modified"] as const;
export const outcomeStatuses = ["not_recorded", "incomplete", "complete"] as const;

export const estimateSchema = z.object({
  kind: z.literal("estimate"),
  market_id: z.string(),
  market_name: z.string(),
  expected_net_proceeds_lkr: decimal,
  expected_gross_revenue_lkr: decimal.nullable(),
  total_cost_lkr: decimal.nullable(),
  price_per_kg: decimal.nullable(),
  assessed_at: timestamp,
});

export const outcomeSchema = z.object({
  kind: z.literal("reported_actual"),
  status: z.enum(outcomeStatuses),
  missing_fields: z.array(z.string()),
  version: z.number().int().positive().nullable(),
  sold_at: timestamp.nullable(),
  market_id: z.string().nullable(),
  market_name: z.string().nullable(),
  quantity_sold_kg: decimal.nullable(),
  price_per_kg: decimal.nullable(),
  transport_cost_lkr: decimal.nullable(),
  other_costs_lkr: decimal.nullable(),
  notes: z.string().nullable(),
  actual_gross_lkr: decimal.nullable(),
  actual_total_cost_lkr: decimal.nullable(),
  actual_net_lkr: decimal.nullable(),
  difference_lkr: decimal.nullable(),
  difference_pct: decimal.nullable(),
  followed_recommendation: z.boolean().nullable(),
  updated_at: timestamp.nullable(),
});

export const recordSchema = z.object({
  id: z.uuid(),
  produce_batch_id: z.uuid(),
  source_type: z.enum(["agent_run", "monitor_revision"]),
  agent_run_id: z.uuid().nullable(),
  revision_id: z.uuid().nullable(),
  monitor_id: z.uuid().nullable(),
  crop_id: z.string(),
  crop_name: z.string(),
  quantity_kg: decimal,
  decision: z.enum(decisions),
  decision_note: z.string().nullable(),
  decided_at: timestamp.nullable(),
  superseded_by_id: z.uuid().nullable(),
  previous_record_id: z.uuid().nullable(),
  estimate: estimateSchema,
  outcome: outcomeSchema,
  snapshot_verified: z.boolean(),
  captured_at: timestamp,
});

export const eventSchema = z.object({ id: z.uuid(), kind: z.string(), actor: z.string(), details: z.record(z.string(), z.unknown()), created_at: timestamp });
export const detailSchema = recordSchema.extend({ snapshot: z.record(z.string(), z.unknown()), events: z.array(eventSchema), disclosure: z.string() });
export const historyPageSchema = z.object({ items: z.array(recordSchema), total: z.number().int().nonnegative(), page: z.number().int().positive(), page_size: z.number().int().positive(), disclosure: z.string() });

const money = (max: number) => z.string().trim().regex(/^\d+(?:\.\d{1,2})?$/, "Enter an amount with up to 2 decimals.").refine((value) => Number(value) <= max, `Enter at most ${max.toLocaleString("en-LK")}.`);
/** Form values: every field optional, so partial outcomes can be saved and completed later. */
export const outcomeFormSchema = z.object({
  sold_at: z.string(),
  market_id: z.string(),
  market_name_other: z.string().trim().max(120, "Use at most 120 characters.").refine((value) => !/[\u0000-\u001f\u007f]/.test(value), "Remove control characters."),
  quantity_sold_kg: z.union([z.literal(""), z.string().trim().regex(/^\d+(?:\.\d{1,3})?$/, "Enter kg with up to 3 decimals.").refine((value) => Number(value) > 0, "Quantity must be more than 0.")]),
  price_per_kg: z.union([z.literal(""), money(1_000_000)]),
  transport_cost_lkr: z.union([z.literal(""), money(100_000_000)]),
  other_costs_lkr: z.union([z.literal(""), money(100_000_000)]),
  notes: z.string().max(1000, "Use at most 1000 characters."),
}).refine((value) => !(value.market_id && value.market_name_other.trim()), { message: "Choose a listed market or enter another market, not both.", path: ["market_name_other"] });
export type OutcomeFormValues = z.infer<typeof outcomeFormSchema>;

export const outcomePayloadSchema = z.object({
  expected_version: z.number().int().nonnegative().nullable(),
  sold_at: timestamp.nullable(),
  market_id: catalogID.nullable(),
  market_name_other: z.string().max(120).nullable(),
  quantity_sold_kg: decimal.nullable(),
  price_per_kg: decimal.nullable(),
  transport_cost_lkr: decimal.nullable(),
  other_costs_lkr: decimal.nullable(),
  notes: z.string().max(1000).nullable(),
}).strict();
export const modifiedSchema = z.object({ decision: z.literal("modified"), note: z.string().trim().min(3).max(500) }).strict();

export type HistoryRecord = z.infer<typeof recordSchema>;
export type HistoryDetail = z.infer<typeof detailSchema>;
export type Outcome = z.infer<typeof outcomeSchema>;

export const decisionLabels: Record<HistoryRecord["decision"], string> = { pending: "No decision", accepted: "Accepted", rejected: "Rejected", modified: "Modified" };
export const outcomeLabels: Record<Outcome["status"], string> = { not_recorded: "Outcome not recorded", incomplete: "Outcome incomplete", complete: "Outcome recorded" };
export const fieldLabels: Record<string, string> = { sold_at: "sale date", market: "market", quantity_sold_kg: "quantity sold", price_per_kg: "price per kg", transport_cost_lkr: "transport cost" };
export const eventLabels: Record<string, string> = {
  recommendation_recorded: "Recommendation recorded",
  decision_accepted: "Accepted",
  decision_rejected: "Rejected",
  decision_modified: "Marked as modified",
  superseded: "Replaced by an updated recommendation",
  outcome_recorded: "Sale outcome recorded",
  outcome_updated: "Sale outcome updated",
};

const blank = (value: string) => (value.trim() ? value.trim() : null);
export function outcomePayload(values: OutcomeFormValues, version: number | null, toISO: (value: string) => string) {
  return outcomePayloadSchema.parse({
    expected_version: version,
    sold_at: values.sold_at ? toISO(values.sold_at) : null,
    market_id: blank(values.market_id),
    market_name_other: blank(values.market_name_other),
    quantity_sold_kg: blank(values.quantity_sold_kg),
    price_per_kg: blank(values.price_per_kg),
    transport_cost_lkr: blank(values.transport_cost_lkr),
    other_costs_lkr: blank(values.other_costs_lkr),
    notes: blank(values.notes),
  });
}

export function outcomeDefaults(outcome: Outcome, toInput: (value: string) => string): OutcomeFormValues {
  return {
    sold_at: outcome.sold_at ? toInput(outcome.sold_at) : "",
    market_id: outcome.market_id ?? "",
    market_name_other: outcome.market_id ? "" : outcome.market_name ?? "",
    quantity_sold_kg: outcome.quantity_sold_kg ?? "",
    price_per_kg: outcome.price_per_kg ?? "",
    transport_cost_lkr: outcome.transport_cost_lkr ?? "",
    other_costs_lkr: outcome.other_costs_lkr ?? "",
    notes: outcome.notes ?? "",
  };
}

export const filterSchema = z.object({
  crop_id: catalogID.optional(),
  market_id: catalogID.optional(),
  date_from: z.iso.date().optional(),
  date_to: z.iso.date().optional(),
  decision: z.enum(decisions).optional(),
  outcome_status: z.enum(outcomeStatuses).optional(),
  page: z.coerce.number().int().min(1).max(100000).optional(),
  page_size: z.coerce.number().int().min(1).max(50).optional(),
}).strict().refine((value) => !value.date_from || !value.date_to || value.date_from <= value.date_to, { message: "The start date must be on or before the end date.", path: ["date_to"] });
