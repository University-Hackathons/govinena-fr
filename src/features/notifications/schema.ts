import { z } from "zod";

const timestamp = z.iso.datetime({ offset: true });
const uuid = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
// Only in-app routes for known resources; anything else is rejected rather than followed.
const safeLink = z.string().regex(new RegExp(`^(?:/recommendations/${uuid}|/produce/${uuid}|/monitoring)$`, "i"));

export const categories = ["recommendation_created", "better_market", "deadline_approaching", "monitoring_completed", "data_unavailable"] as const;
export type Category = (typeof categories)[number];

export const notificationSchema = z.object({
  id: z.uuid(),
  category: z.enum(categories),
  severity: z.enum(["info", "success", "warning", "critical"]),
  title: z.string().max(120),
  message: z.string().max(500),
  entity_type: z.enum(["agent_run", "monitor", "produce_batch"]),
  entity_id: z.uuid(),
  produce_batch_id: z.uuid().nullable(),
  link: safeLink,
  created_at: timestamp,
  read_at: timestamp.nullable(),
  read: z.boolean(),
});

export const pageSchema = z.object({
  items: z.array(notificationSchema),
  total: z.number().int().nonnegative(),
  unread_count: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  page_size: z.number().int().positive(),
});
export const unreadSchema = z.object({ unread_count: z.number().int().nonnegative() });
export const markAllSchema = z.object({ updated: z.number().int().nonnegative(), unread_count: z.number().int().nonnegative() });

export const preferencesUpdateSchema = z.object({
  recommendation_created: z.boolean(),
  better_market: z.boolean(),
  deadline_approaching: z.boolean(),
  monitoring_completed: z.boolean(),
  data_unavailable: z.boolean(),
  deadline_lead_hours: z.number().int().min(1, "Enter at least 1 hour.").max(168, "Enter at most 168 hours (7 days)."),
  external_enabled: z.boolean(),
}).strict();
export const preferencesSchema = preferencesUpdateSchema.extend({
  available_external_channels: z.array(z.string()),
  updated_at: timestamp.nullable(),
});

export type Notification = z.infer<typeof notificationSchema>;
export type NotificationPage = z.infer<typeof pageSchema>;
export type Preferences = z.infer<typeof preferencesSchema>;
export type PreferencesUpdate = z.infer<typeof preferencesUpdateSchema>;

export const categoryLabels: Record<Category, string> = {
  recommendation_created: "Recommendation created",
  better_market: "Better market detected",
  deadline_approaching: "Selling deadline approaching",
  monitoring_completed: "Monitoring completed",
  data_unavailable: "Data unavailable",
};

export const categoryDescriptions: Record<Category, string> = {
  recommendation_created: "When a recommendation you requested is ready.",
  better_market: "When monitoring finds a meaningfully more profitable market.",
  deadline_approaching: "When an available batch nears its latest acceptable sale time.",
  monitoring_completed: "When monitoring ends because the batch sold or the deadline passed.",
  data_unavailable: "When no candidate market has fresh, complete data for a monitored batch.",
};

export function badgeText(count: number) {
  return count > 99 ? "99+" : String(count);
}

export function preferencesPayload(value: Preferences): PreferencesUpdate {
  const { available_external_channels: _channels, updated_at: _updated, ...rest } = value;
  void _channels; void _updated;
  return preferencesUpdateSchema.parse(rest);
}
