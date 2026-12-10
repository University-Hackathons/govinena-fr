"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Activity, Bell, ClipboardCheck, Plus, Sparkles, Sprout } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { NativeSelect } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/states/empty-state";
import { ErrorState } from "@/components/states/error-state";
import { formatComparisonLKR } from "@/features/comparisons/schema";
import { formatBatchDate } from "@/features/produce/schema";
import { PriceTrendChart } from "./price-trend-chart";
import { dashboardSchema, formatKg, isNewAccount, type DashboardSummary } from "../schema";

const approvalLabels: Record<string, string> = { accepted: "Accepted", rejected: "Rejected", pending: "Awaiting decision" };
const statusLabels: Record<string, string> = { queued: "Queued", running: "Running", needs_input: "Needs input", completed: "Completed", failed: "Failed" };

function Shortcuts() {
  return (
    <div className="flex flex-wrap gap-2">
      <Button asChild><Link href="/produce/new"><Plus aria-hidden="true" /> Add produce</Link></Button>
      <Button asChild variant="outline"><Link href="/recommendations/new"><Sparkles aria-hidden="true" /> Generate recommendation</Link></Button>
    </div>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: ["dashboard", user.id],
    retry: false,
    queryFn: async ({ signal }) => {
      const response = await fetch("/api/dashboard/summary", { signal, cache: "no-store" });
      if (!response.ok) throw new Error(response.status === 401 ? "Your session expired. Sign in again." : "Dashboard figures could not be loaded. Please retry.");
      return dashboardSchema.parse(await response.json());
    },
  });
  return (
    <article className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Dashboard</h1>
          <p className="text-sm text-muted-foreground">Your produce, recommendations and verified market prices in one place.</p>
        </div>
        <Shortcuts />
      </header>
      {query.isPending ? <DashboardSkeleton /> : query.isError ? (
        <ErrorState title="Dashboard unavailable" description={query.error.message} onRetry={() => { void query.refetch(); }} />
      ) : <DashboardContent summary={query.data} />}
    </article>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading dashboard">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((key) => <Skeleton key={key} className="h-28" />)}</div>
      <div className="grid gap-4 lg:grid-cols-2"><Skeleton className="h-64" /><Skeleton className="h-64" /></div>
      <Skeleton className="h-72" />
      <span className="sr-only">Loading dashboard…</span>
    </div>
  );
}

function StatCard({ title, value, detail, icon: Icon, href }: { title: string; value: string; detail: string; icon: typeof Sprout; href: string }) {
  return (
    <Card className="gap-2">
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <Icon className="size-4 text-primary" aria-hidden="true" />
      </CardHeader>
      <CardContent className="space-y-1">
        <p className="text-2xl font-semibold" data-testid={`stat-${title.toLowerCase().replaceAll(" ", "-")}`}>{value}</p>
        <p className="text-xs text-muted-foreground">{detail}</p>
        <Link href={href} className="text-xs underline">View</Link>
      </CardContent>
    </Card>
  );
}

function DashboardContent({ summary }: { summary: DashboardSummary }) {
  const { produce, monitoring, recommendations, notifications, outcomes, price_trends: trends } = summary;
  if (!summary.has_profile)
    return <EmptyState title="Complete your farmer profile" description="Add your district, town and transport details so your produce and recommendations can be set up." action={<Button asChild><Link href="/onboarding">Set up profile</Link></Button>} />;
  const fresh = isNewAccount(summary);
  return (
    <div className="space-y-6">
      {fresh && (
        <Card className="border-primary/30 bg-accent/30" data-testid="onboarding">
          <CardHeader>
            <CardTitle>Get started</CardTitle>
            <CardDescription>Your dashboard fills in from your own records. Nothing is shown until there is real data.</CardDescription>
          </CardHeader>
          <CardContent>
            <ol className="list-decimal space-y-1 pl-5 text-sm">
              <li><Link className="underline" href="/produce/new">Add a produce batch</Link> with its quantity and sell-by date.</li>
              <li><Link className="underline" href="/recommendations/new">Generate a market recommendation</Link> for that batch.</li>
              <li>Accept it and start monitoring, then record the sale outcome in History.</li>
            </ol>
          </CardContent>
        </Card>
      )}

      <section aria-label="Summary" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Active produce" value={String(produce.active_batches)} detail={produce.past_sell_by ? `${produce.past_sell_by} past sell-by date` : `batch${produce.active_batches === 1 ? "" : "es"} available or reserved`} icon={Sprout} href="/produce" />
        <StatCard title="Monitoring" value={String(monitoring.active)} detail="active or paused jobs" icon={Activity} href="/monitoring" />
        <StatCard title="Recommendations" value={String(recommendations.total)} detail={`${recommendations.accepted} accepted`} icon={Sparkles} href="/recommendations" />
        <StatCard title="Unread alerts" value={String(notifications.unread)} detail={`${notifications.last_7_days} in the last 7 days`} icon={Bell} href="/notifications" />
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="min-w-0">
          <CardHeader><CardTitle className="text-base">Available quantity by crop</CardTitle><CardDescription>Active batches only (available or reserved).</CardDescription></CardHeader>
          <CardContent>
            {produce.by_crop.length ? (
              <ul className="space-y-2 text-sm" aria-label="Quantity by crop">
                {produce.by_crop.map((row) => (
                  <li key={row.crop_id} className="flex flex-wrap justify-between gap-2 border-b pb-2 last:border-0">
                    <span className="font-medium">{row.crop_name} <span className="text-xs font-normal text-muted-foreground">({row.batches} batch{row.batches === 1 ? "" : "es"})</span></span>
                    <span>{formatKg(row.available_kg)} available{Number(row.reserved_kg) > 0 ? ` · ${formatKg(row.reserved_kg)} reserved` : ""}</span>
                  </li>
                ))}
              </ul>
            ) : <EmptyState title="No active produce" description="Add a batch to track quantities and sell-by dates." action={<Button asChild size="sm"><Link href="/produce/new">Add produce</Link></Button>} />}
            {!!produce.next_sell_by.length && (
              <div className="mt-4 space-y-2">
                <h3 className="text-sm font-medium">Next sell-by dates</h3>
                <ul className="space-y-1.5 text-sm">
                  {produce.next_sell_by.map((batch) => (
                    <li key={batch.id} className="flex flex-wrap justify-between gap-2">
                      <Link href={`/produce/${batch.id}`} className="underline">{batch.crop_name} · {formatKg(batch.quantity_kg)}</Link>
                      <span className={batch.past_sell_by ? "text-destructive" : "text-muted-foreground"}>{batch.past_sell_by ? "Past " : ""}{formatBatchDate(batch.sell_by)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader><CardTitle className="text-base">Monitored recommendations</CardTitle><CardDescription>Recommendations being re-checked as prices change.</CardDescription></CardHeader>
          <CardContent>
            {monitoring.items.length ? (
              <ul className="space-y-3 text-sm" aria-label="Monitored recommendations">
                {monitoring.items.map((item) => (
                  <li key={item.id} className="space-y-1 border-b pb-3 last:border-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium">{item.crop_name} → {item.market_name ?? "Market unavailable"}</span>
                      <div className="flex gap-1.5">
                        {item.status === "paused" && <Badge variant="outline">Paused</Badge>}
                        {item.data_status !== "ok" && <Badge variant="outline">Data {item.data_status}</Badge>}
                        {item.has_pending_revision && <Badge>Update proposed</Badge>}
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground">Estimated net {item.expected_net_proceeds_lkr ? formatComparisonLKR(item.expected_net_proceeds_lkr) : "unavailable"} · until {formatBatchDate(item.monitor_until)}{item.last_checked_at ? ` · checked ${formatBatchDate(item.last_checked_at)}` : " · not checked yet"}</p>
                  </li>
                ))}
              </ul>
            ) : <EmptyState title="Nothing is being monitored" description="Accept a recommendation, then start monitoring to be alerted about better markets." />}
            {monitoring.active > monitoring.items.length && <Link href="/monitoring" className="mt-2 inline-block text-sm underline">View all {monitoring.active}</Link>}
          </CardContent>
        </Card>
      </div>

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle className="text-base">Verified wholesale price trends</CardTitle>
          <CardDescription>Last {trends.series.length ? "30 days" : "period"} ({trends.start_date} to {trends.end_date}) for crops in your active produce. Only verified imported observations are used.</CardDescription>
        </CardHeader>
        <CardContent>
          {trends.series.length ? <TrendTabs trends={trends} /> : <EmptyState title="No crops to chart" description="Price trends appear for crops in your active produce batches." />}
          {trends.truncated && <p className="mt-2 text-xs text-muted-foreground">Showing the earliest observations only; the period has more data than the dashboard loads.</p>}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="min-w-0">
          <CardHeader><CardTitle className="text-base">Recent recommendations</CardTitle></CardHeader>
          <CardContent>
            {recommendations.recent.length ? (
              <ul className="space-y-3 text-sm" aria-label="Recent recommendations">
                {recommendations.recent.map((run) => (
                  <li key={run.id} className="flex flex-wrap items-start justify-between gap-2 border-b pb-3 last:border-0">
                    <div>
                      <Link href={`/recommendations/${run.id}`} className="font-medium underline">{run.crop_name}{run.market_name ? ` → ${run.market_name}` : ""}</Link>
                      <p className="text-xs text-muted-foreground">{formatBatchDate(run.created_at)}{run.expected_net_proceeds_lkr ? ` · estimated net ${formatComparisonLKR(run.expected_net_proceeds_lkr)}` : ""}</p>
                    </div>
                    <Badge variant={run.approval === "accepted" ? "default" : "outline"}>{run.status === "completed" ? approvalLabels[run.approval] ?? run.approval : statusLabels[run.status] ?? run.status}</Badge>
                  </li>
                ))}
              </ul>
            ) : <EmptyState title="No recommendations yet" description="Generate a recommendation for a produce batch to compare markets." action={<Button asChild size="sm"><Link href="/recommendations/new">Generate recommendation</Link></Button>} />}
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader><CardTitle className="text-base flex items-center gap-2"><ClipboardCheck className="size-4 text-primary" aria-hidden="true" /> Recorded sale outcomes</CardTitle><CardDescription>Figures you reported, kept separate from estimates.</CardDescription></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {outcomes.recorded ? (
              <dl className="grid gap-2">
                <Row term="Outcomes recorded" value={`${outcomes.recorded} (${outcomes.complete} complete, ${outcomes.incomplete} incomplete)`} />
                <Row term="Total reported net" value={outcomes.total_reported_net_lkr ? `${formatComparisonLKR(outcomes.total_reported_net_lkr)} from ${outcomes.with_calculated_net} sale${outcomes.with_calculated_net === 1 ? "" : "s"}` : "Not enough data to calculate"} testId="outcome-total" />
                <Row term="Average actual − estimate" value={outcomes.average_difference_lkr ? `${formatComparisonLKR(outcomes.average_difference_lkr)} over ${outcomes.with_calculated_net}` : "Not enough data to calculate"} />
                <Row term="Sold at recommended market" value={outcomes.with_market_reported ? `${outcomes.followed_recommendation} of ${outcomes.with_market_reported} with a market entered` : "No market entered yet"} />
              </dl>
            ) : <EmptyState title="No outcomes recorded" description="After selling, record what you received in History to compare it with the estimate." action={<Button asChild size="sm" variant="outline"><Link href="/history">Open history</Link></Button>} />}
          </CardContent>
        </Card>
      </div>
      <p className="text-xs text-muted-foreground">Updated {formatBatchDate(summary.as_of)} (Sri Lanka time).</p>
    </div>
  );
}

function TrendTabs({ trends }: { trends: DashboardSummary["price_trends"] }) {
  const [cropId, setCropId] = useState(trends.series[0].crop_id);
  const series = trends.series.find((row) => row.crop_id === cropId) ?? trends.series[0];
  return (
    <div className="space-y-3">
      {trends.series.length > 1 && (
        <div className="grid max-w-xs gap-1.5">
          <label htmlFor="trend-crop" className="text-sm font-medium">Crop</label>
          <NativeSelect id="trend-crop" value={series.crop_id} onChange={(event) => setCropId(event.target.value)}>
            {trends.series.map((row) => <option key={row.crop_id} value={row.crop_id}>{row.crop_name}</option>)}
          </NativeSelect>
        </div>
      )}
      <PriceTrendChart series={series} startDate={trends.start_date} endDate={trends.end_date} />
    </div>
  );
}

function Row({ term, value, testId }: { term: string; value: string; testId?: string }) {
  return <div className="flex flex-wrap justify-between gap-2"><dt className="text-muted-foreground">{term}</dt><dd className="font-medium" data-testid={testId}>{value}</dd></div>;
}
