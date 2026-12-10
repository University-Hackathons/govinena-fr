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
import { useTranslations } from "next-intl";
import { useFormat } from "@/i18n/use-format";
import { PriceTrendChart } from "./price-trend-chart";
import { dashboardSchema, isNewAccount, type DashboardSummary } from "../schema";


function Shortcuts() {
  const t = useTranslations("dashboard");
  return (
    <div className="flex flex-wrap gap-2">
      <Button asChild><Link href="/produce/new"><Plus aria-hidden="true" /> {t("addProduce")}</Link></Button>
      <Button asChild variant="outline"><Link href="/recommendations"><Sparkles aria-hidden="true" /> {t("generate")}</Link></Button>
    </div>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const t = useTranslations("dashboard");
  const query = useQuery({
    queryKey: ["dashboard", user.id],
    retry: false,
    queryFn: async ({ signal }) => {
      const response = await fetch("/api/dashboard/summary", { signal, cache: "no-store" });
      if (!response.ok) throw new Error(response.status === 401 ? t("sessionExpired") : t("loadFailed"));
      return dashboardSchema.parse(await response.json());
    },
  });
  return (
    <article className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("title")}</h1>
          <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>
        <Shortcuts />
      </header>
      {query.isPending ? <DashboardSkeleton /> : query.isError ? (
        <ErrorState title={t("unavailable")} description={query.error.message} onRetry={() => { void query.refetch(); }} />
      ) : <DashboardContent summary={query.data} />}
    </article>
  );
}

function DashboardSkeleton() {
  const t = useTranslations("dashboard");
  return (
    <div className="space-y-6" role="status" aria-label={t("loading")}>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((key) => <Skeleton key={key} className="h-28" />)}</div>
      <div className="grid gap-4 lg:grid-cols-2"><Skeleton className="h-64" /><Skeleton className="h-64" /></div>
      <Skeleton className="h-72" />
      <span className="sr-only">{t("loading")}</span>
    </div>
  );
}

function StatCard({ id, title, value, detail, icon: Icon, href }: { id: string; title: string; value: string; detail: string; icon: typeof Sprout; href: string }) {
  const tc = useTranslations("common");
  return (
    <Card className="gap-2">
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <Icon className="size-4 text-primary" aria-hidden="true" />
      </CardHeader>
      <CardContent className="space-y-1">
        <p className="text-2xl font-semibold" data-testid={`stat-${id}`}>{value}</p>
        <p className="text-xs text-muted-foreground">{detail}</p>
        <Link href={href} className="text-xs underline">{tc("view")}</Link>
      </CardContent>
    </Card>
  );
}

function DashboardContent({ summary }: { summary: DashboardSummary }) {
  const { produce, monitoring, recommendations, notifications, outcomes, price_trends: trends } = summary;
  const t = useTranslations("dashboard"); const tr = useTranslations("recommendation"); const format = useFormat();
  if (!summary.has_profile)
    return <EmptyState title={t("profileTitle")} description={t("profileDescription")} action={<Button asChild><Link href="/onboarding">{t("profileAction")}</Link></Button>} />;
  const fresh = isNewAccount(summary);
  return (
    <div className="space-y-6">
      {fresh && (
        <Card className="border-primary/30 bg-accent/30" data-testid="onboarding">
          <CardHeader>
            <CardTitle>{t("startTitle")}</CardTitle>
            <CardDescription>{t("startDescription")}</CardDescription>
          </CardHeader>
          <CardContent>
            <ol className="list-decimal space-y-1 pl-5 text-sm">
              <li><Link className="underline" href="/produce/new">{t("startStep1")}</Link></li>
              <li><Link className="underline" href="/recommendations">{t("startStep2")}</Link></li>
              <li>{t("startStep3")}</li>
            </ol>
          </CardContent>
        </Card>
      )}

      <section aria-label={t("summary")} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard id="active-produce" title={t("activeProduce")} value={format.number(produce.active_batches)} detail={produce.past_sell_by ? t("pastSellBy", { count: produce.past_sell_by }) : t("activeBatches", { count: produce.active_batches })} icon={Sprout} href="/produce" />
        <StatCard id="monitoring" title={t("monitoringCard")} value={format.number(monitoring.active)} detail={t("monitoringDetail")} icon={Activity} href="/monitoring" />
        <StatCard id="recommendations" title={t("recommendations")} value={format.number(recommendations.total)} detail={t("acceptedCount", { count: recommendations.accepted })} icon={Sparkles} href="/recommendations" />
        <StatCard id="unread-alerts" title={t("unreadAlerts")} value={format.number(notifications.unread)} detail={t("lastWeek", { count: notifications.last_7_days })} icon={Bell} href="/notifications" />
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="min-w-0">
          <CardHeader><CardTitle className="text-base">{t("byCrop")}</CardTitle><CardDescription>{t("byCropHint")}</CardDescription></CardHeader>
          <CardContent>
            {produce.by_crop.length ? (
              <ul className="space-y-2 text-sm" aria-label={t("byCrop")}>
                {produce.by_crop.map((row) => (
                  <li key={row.crop_id} className="flex flex-wrap justify-between gap-2 border-b pb-2 last:border-0">
                    <span className="font-medium">{row.crop_name} <span className="text-xs font-normal text-muted-foreground">({t("batchCount", { count: row.batches })})</span></span>
                    <span>{t("available", { quantity: format.kg(row.available_kg) })}{Number(row.reserved_kg) > 0 ? ` · ${t("reserved", { quantity: format.kg(row.reserved_kg) })}` : ""}</span>
                  </li>
                ))}
              </ul>
            ) : <EmptyState title={t("noProduce")} description={t("noProduceHint")} action={<Button asChild size="sm"><Link href="/produce/new">{t("addProduce")}</Link></Button>} />}
            {!!produce.next_sell_by.length && (
              <div className="mt-4 space-y-2">
                <h3 className="text-sm font-medium">{t("nextSellBy")}</h3>
                <ul className="space-y-1.5 text-sm">
                  {produce.next_sell_by.map((batch) => (
                    <li key={batch.id} className="flex flex-wrap justify-between gap-2">
                      <Link href={`/produce/${batch.id}`} className="underline">{batch.crop_name} · {format.kg(batch.quantity_kg)}</Link>
                      <span className={batch.past_sell_by ? "text-destructive" : "text-muted-foreground"}>{batch.past_sell_by ? t("past", { date: format.date(batch.sell_by) }) : format.date(batch.sell_by)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader><CardTitle className="text-base">{t("monitored")}</CardTitle><CardDescription>{t("monitoredHint")}</CardDescription></CardHeader>
          <CardContent>
            {monitoring.items.length ? (
              <ul className="space-y-3 text-sm" aria-label={t("monitored")}>
                {monitoring.items.map((item) => (
                  <li key={item.id} className="space-y-1 border-b pb-3 last:border-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium">{item.crop_name} → {item.market_name ?? t("marketUnavailable")}</span>
                      <div className="flex gap-1.5">
                        {item.status === "paused" && <Badge variant="outline">{t("paused")}</Badge>}
                        {item.data_status !== "ok" && <Badge variant="outline">{t("dataStatus", { status: item.data_status })}</Badge>}
                        {item.has_pending_revision && <Badge>{t("updateProposed")}</Badge>}
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground">{t("monitorLine", { net: item.expected_net_proceeds_lkr ? format.lkr(item.expected_net_proceeds_lkr) : t("netUnavailable"), date: format.date(item.monitor_until) })} · {item.last_checked_at ? t("checked", { date: format.date(item.last_checked_at) }) : t("notChecked")}</p>
                  </li>
                ))}
              </ul>
            ) : <EmptyState title={t("noMonitoring")} description={t("noMonitoringHint")} />}
            {monitoring.active > monitoring.items.length && <Link href="/monitoring" className="mt-2 inline-block text-sm underline">{t("viewAllCount", { count: monitoring.active })}</Link>}
          </CardContent>
        </Card>
      </div>

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle className="text-base">{t("trends")}</CardTitle>
          <CardDescription>{t("trendsHint", { start: trends.start_date, end: trends.end_date })}</CardDescription>
        </CardHeader>
        <CardContent>
          {trends.series.length ? <TrendTabs trends={trends} /> : <EmptyState title={t("noCrops")} description={t("noCropsHint")} />}
          {trends.truncated && <p className="mt-2 text-xs text-muted-foreground">{t("truncated")}</p>}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="min-w-0">
          <CardHeader><CardTitle className="text-base">{t("recent")}</CardTitle></CardHeader>
          <CardContent>
            {recommendations.recent.length ? (
              <ul className="space-y-3 text-sm" aria-label={t("recent")}>
                {recommendations.recent.map((run) => (
                  <li key={run.id} className="flex flex-wrap items-start justify-between gap-2 border-b pb-3 last:border-0">
                    <div>
                      <Link href={`/recommendations/${run.id}`} className="font-medium underline">{run.crop_name}{run.market_name ? ` → ${run.market_name}` : ""}</Link>
                      <p className="text-xs text-muted-foreground">{format.date(run.created_at)}{run.expected_net_proceeds_lkr ? ` · ${t("estimatedNet", { net: format.lkr(run.expected_net_proceeds_lkr) })}` : ""}</p>
                    </div>
                    <Badge variant={run.approval === "accepted" ? "default" : "outline"}>{run.status === "completed" ? (t.has(`approval.${run.approval}`) ? t(`approval.${run.approval}`) : run.approval) : tr.has(`status.${run.status}`) ? tr(`status.${run.status}`) : run.status}</Badge>
                  </li>
                ))}
              </ul>
            ) : <EmptyState title={t("noRecommendations")} description={t("noRecommendationsHint")} action={<Button asChild size="sm"><Link href="/recommendations">{t("generate")}</Link></Button>} />}
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader><CardTitle className="text-base flex items-center gap-2"><ClipboardCheck className="size-4 text-primary" aria-hidden="true" /> {t("outcomes")}</CardTitle><CardDescription>{t("outcomesHint")}</CardDescription></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {outcomes.recorded ? (
              <dl className="grid gap-2">
                <Row term={t("outcomesRecorded")} value={t("outcomesCount", { count: outcomes.recorded, complete: outcomes.complete, incomplete: outcomes.incomplete })} />
                <Row term={t("totalNet")} value={outcomes.total_reported_net_lkr ? t("totalNetValue", { net: format.lkr(outcomes.total_reported_net_lkr), count: outcomes.with_calculated_net }) : t("notEnoughData")} testId="outcome-total" />
                <Row term={t("averageDifference")} value={outcomes.average_difference_lkr ? t("averageDifferenceValue", { net: format.lkr(outcomes.average_difference_lkr), count: outcomes.with_calculated_net }) : t("notEnoughData")} />
                <Row term={t("followed")} value={outcomes.with_market_reported ? t("followedValue", { count: outcomes.followed_recommendation, total: outcomes.with_market_reported }) : t("noMarketEntered")} />
              </dl>
            ) : <EmptyState title={t("noOutcomes")} description={t("noOutcomesHint")} action={<Button asChild size="sm" variant="outline"><Link href="/history">{t("openHistory")}</Link></Button>} />}
          </CardContent>
        </Card>
      </div>
      <p className="text-xs text-muted-foreground">{t("updated", { date: format.date(summary.as_of) })}</p>
    </div>
  );
}

function TrendTabs({ trends }: { trends: DashboardSummary["price_trends"] }) {
  const t = useTranslations("dashboard");
  const [cropId, setCropId] = useState(trends.series[0].crop_id);
  const series = trends.series.find((row) => row.crop_id === cropId) ?? trends.series[0];
  return (
    <div className="space-y-3">
      {trends.series.length > 1 && (
        <div className="grid max-w-xs gap-1.5">
          <label htmlFor="trend-crop" className="text-sm font-medium">{t("crop")}</label>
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
