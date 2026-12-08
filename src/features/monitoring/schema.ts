import { z } from "zod";

const decimal = z.string().regex(/^-?\d+(?:\.\d+)?$/);
const timestamp = z.iso.datetime({ offset: true });

export const monitorStatuses = ["active", "paused", "completed", "expired", "cancelled"] as const;

export const snapshotSchema = z.object({
  market_id: z.string(),
  market_name: z.string(),
  expected_net_proceeds_lkr: decimal,
  observation_id: z.uuid().nullable().optional(),
  price_per_kg: decimal.nullable().optional(),
  observed_at: timestamp.nullable().optional(),
  arrival_at: timestamp.nullable().optional(),
  assessed_at: timestamp.nullable().optional(),
  source: z.enum(["original_run", "revision"]),
  revision_id: z.uuid().nullable().optional(),
});

export const revisionSchema = z.object({
  id: z.uuid(),
  number: z.number().int().positive(),
  status: z.enum(["proposed", "accepted", "rejected", "superseded"]),
  trigger_reason: z.enum(["price_change", "periodic", "manual"]),
  previous: snapshotSchema,
  proposed: snapshotSchema,
  baseline_net_lkr: decimal,
  improvement_lkr: decimal,
  improvement_pct: decimal.nullable(),
  explanation: z.string(),
  reasoning_source: z.enum(["agent", "deterministic"]),
  agent_run_id: z.uuid().nullable(),
  created_at: timestamp,
  decided_at: timestamp.nullable(),
});

export const eventSchema = z.object({
  id: z.uuid(),
  kind: z.string().max(40),
  message: z.string(),
  details: z.record(z.string(), z.unknown()),
  created_at: timestamp,
});

export const monitorSchema = z.object({
  id: z.uuid(),
  produce_batch_id: z.uuid(),
  original_run_id: z.uuid(),
  crop_id: z.string(),
  quantity_kg: decimal,
  status: z.enum(monitorStatuses),
  version: z.number().int().nonnegative(),
  data_status: z.enum(["ok", "unavailable"]),
  candidate_market_ids: z.array(z.string()),
  monitor_until: timestamp,
  check_interval_minutes: z.number().int().min(5).max(1440),
  min_improvement_lkr: decimal,
  min_improvement_pct: decimal,
  last_checked_at: timestamp.nullable(),
  next_check_at: timestamp.nullable(),
  current_recommendation: snapshotSchema,
  pending_revision: revisionSchema.nullable(),
  consecutive_failures: z.number().int().nonnegative(),
  created_at: timestamp,
  updated_at: timestamp,
  ended_at: timestamp.nullable(),
});

export const monitorDetailSchema = monitorSchema.extend({
  events: z.array(eventSchema),
  revisions: z.array(revisionSchema),
});

export const checkSchema = z.object({ monitor_id: z.uuid(), job_id: z.uuid().nullable(), queued: z.boolean() });

export const startMonitoringSchema = z.object({
  agent_run_id: z.uuid(),
  check_interval_minutes: z.number().int().min(5).max(1440).optional(),
  min_improvement_lkr: decimal.optional(),
  min_improvement_pct: decimal.optional(),
}).strict();

export type Monitor = z.infer<typeof monitorSchema>;
export type MonitorDetail = z.infer<typeof monitorDetailSchema>;
export type Revision = z.infer<typeof revisionSchema>;
export type MonitorAction = "pause" | "resume" | "stop";

export const statusLabels: Record<Monitor["status"], string> = {
  active: "Monitoring",
  paused: "Paused",
  completed: "Completed (sale finalized)",
  expired: "Expired (deadline reached)",
  cancelled: "Stopped",
};

export const eventLabels: Record<string, string> = {
  started: "Monitoring started",
  paused: "Paused",
  resumed: "Resumed",
  stopped: "Stopped",
  expired: "Expired",
  completed: "Completed",
  evaluated: "Re-evaluated · no change",
  below_threshold: "Re-evaluated · below threshold",
  revision_proposed: "Updated recommendation proposed",
  revision_accepted: "Update accepted",
  revision_rejected: "Update rejected",
  data_unavailable: "Data unavailable",
  data_restored: "Data available again",
  check_failed: "Check failed",
};

export function isLive(status: Monitor["status"]) {
  return status === "active" || status === "paused";
}

/** Actions a farmer can take for each status. Ended monitors have none. */
export function availableActions(status: Monitor["status"]): MonitorAction[] {
  if (status === "active") return ["pause", "stop"];
  if (status === "paused") return ["resume", "stop"];
  return [];
}

/** Exact decimal difference in cents, without floating point. */
export function differenceLKR(oldValue: string, newValue: string): string {
  const cents = (value: string) => {
    const negative = value.startsWith("-");
    const [whole, fraction = ""] = value.replace(/^-/, "").split(".");
    const amount = BigInt(whole) * BigInt(100) + BigInt((fraction + "00").slice(0, 2));
    return negative ? -amount : amount;
  };
  const diff = cents(newValue) - cents(oldValue);
  const negative = diff < BigInt(0);
  const absolute = negative ? -diff : diff;
  const whole = absolute / BigInt(100);
  const fraction = (absolute % BigInt(100)).toString().padStart(2, "0");
  return `${negative ? "-" : ""}${whole}.${fraction}`;
}
