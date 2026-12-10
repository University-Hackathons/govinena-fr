"use client";

import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatComparisonLKR } from "@/features/comparisons/schema";
import { chartRows, type TrendSeries } from "../schema";

export function PriceTrendChart({ series, startDate, endDate }: { series: TrendSeries; startDate: string; endDate: string }) {
  if (!series.points.length)
    return <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground" data-testid="trend-empty">No verified wholesale prices for {series.crop_name} in this period. Nothing is shown rather than an estimate.</p>;
  const rows = chartRows(series, startDate, endDate);
  return (
    <figure className="min-w-0" data-testid="trend-chart">
      <div className="h-56 min-w-0 sm:h-64" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 320, height: 224 }}>
          <ComposedChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="label" axisLine={false} tickLine={false} minTickGap={24} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} />
            <YAxis width={48} axisLine={false} tickLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} domain={["auto", "auto"]} />
            <Tooltip
              formatter={(value, name) => (Array.isArray(value) ? [`${formatComparisonLKR(value[0])} – ${formatComparisonLKR(value[1])}`, "Range"] : [formatComparisonLKR(Number(value)), name === "median" ? "Median" : String(name)])}
              labelFormatter={(label, payload) => `${label} · ${payload?.[0]?.payload?.observations ?? 0} observation(s)`}
            />
            <Area dataKey="range" stroke="none" fill="var(--chart-1)" fillOpacity={0.15} connectNulls={false} isAnimationActive={false} />
            <Line dataKey="median" stroke="var(--chart-1)" strokeWidth={2} dot={{ r: 2.5 }} connectNulls={false} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <table className="sr-only">
        <caption>Verified wholesale price per kg for {series.crop_name}, by day. Days without observations are omitted.</caption>
        <thead><tr><th>Date</th><th>Median</th><th>Lowest</th><th>Highest</th><th>Observations</th></tr></thead>
        <tbody>{series.points.map((point) => <tr key={point.date}><td>{point.date}</td><td>{point.median_price_per_kg}</td><td>{point.min_price_per_kg}</td><td>{point.max_price_per_kg}</td><td>{point.observations}</td></tr>)}</tbody>
      </table>
      <figcaption className="mt-2 text-xs leading-5 text-muted-foreground">
        Median (line) and lowest–highest range (shaded) of verified wholesale observations across {series.markets} market{series.markets === 1 ? "" : "s"}, all qualities. Prices were observed on {series.observation_days} of the days shown; gaps mean no observation, not a zero price.
      </figcaption>
    </figure>
  );
}
