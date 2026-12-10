import { z } from "zod";

const decimal = z.string().regex(/^-?\d+(?:\.\d+)?$/);
const timestamp = z.iso.datetime({ offset: true });
const day = z.iso.date();
const count = z.number().int().nonnegative();

export const dashboardSchema = z.object({
  as_of: timestamp,
  has_profile: z.boolean(),
  produce: z.object({
    active_batches: count,
    past_sell_by: count,
    by_crop: z.array(z.object({ crop_id: z.string(), crop_name: z.string(), batches: count, available_kg: decimal, reserved_kg: decimal })),
    next_sell_by: z.array(z.object({ id: z.uuid(), crop_name: z.string(), quantity_kg: decimal, status: z.enum(["available", "reserved"]), sell_by: timestamp, past_sell_by: z.boolean() })),
  }),
  monitoring: z.object({
    active: count,
    items: z.array(z.object({
      id: z.uuid(), produce_batch_id: z.uuid(), crop_name: z.string(), status: z.enum(["active", "paused"]), data_status: z.string(),
      market_name: z.string().nullable(), expected_net_proceeds_lkr: decimal.nullable(), monitor_until: timestamp, last_checked_at: timestamp.nullable(), has_pending_revision: z.boolean(),
    })),
  }),
  recommendations: z.object({
    total: count,
    accepted: count,
    recent: z.array(z.object({ id: z.uuid(), crop_name: z.string(), status: z.string(), approval: z.string(), market_name: z.string().nullable(), expected_net_proceeds_lkr: decimal.nullable(), created_at: timestamp })),
  }),
  notifications: z.object({ unread: count, last_7_days: count }),
  outcomes: z.object({
    recorded: count, complete: count, incomplete: count, with_calculated_net: count,
    total_reported_net_lkr: decimal.nullable(), average_difference_lkr: decimal.nullable(),
    followed_recommendation: count, with_market_reported: count,
  }),
  price_trends: z.object({
    start_date: day, end_date: day, price_type: z.literal("wholesale"), truncated: z.boolean(),
    series: z.array(z.object({
      crop_id: z.string(), crop_name: z.string(), markets: count, observation_days: count,
      points: z.array(z.object({ date: day, median_price_per_kg: decimal, min_price_per_kg: decimal, max_price_per_kg: decimal, observations: z.number().int().positive() })),
    })),
  }),
});
export type DashboardSummary = z.infer<typeof dashboardSchema>;
export type TrendSeries = DashboardSummary["price_trends"]["series"][number];

export type ChartRow = { date: string; label: string; median: number | null; range: [number, number] | null; observations: number };

/** One row per calendar day. Days without verified observations stay null so the chart shows a gap. */
export function chartRows(series: TrendSeries, startDate: string, endDate: string, locale: "en" | "si" | "ta" = "en"): ChartRow[] {
  const byDate = new Map(series.points.map((point) => [point.date, point]));
  const rows: ChartRow[] = [];
  const end = new Date(`${endDate}T00:00:00Z`);
  for (let cursor = new Date(`${startDate}T00:00:00Z`); cursor <= end; cursor.setUTCDate(cursor.getUTCDate() + 1)) {
    const date = cursor.toISOString().slice(0, 10);
    const point = byDate.get(date);
    rows.push({
      date,
      label: new Intl.DateTimeFormat(`${locale}-LK`, { day: "numeric", month: "short", timeZone: "UTC" }).format(cursor),
      median: point ? Number(point.median_price_per_kg) : null,
      range: point ? [Number(point.min_price_per_kg), Number(point.max_price_per_kg)] : null,
      observations: point?.observations ?? 0,
    });
    if (rows.length > 400) break;
  }
  return rows;
}

export function isNewAccount(summary: DashboardSummary) {
  return summary.produce.active_batches === 0 && summary.recommendations.total === 0 && summary.monitoring.active === 0 && summary.outcomes.recorded === 0;
}

export function formatKg(value: string | number) {
  return `${Number(value).toLocaleString("en-LK", { maximumFractionDigits: 3 })} kg`;
}
