"use client";
import { useState } from "react";
import Link from "next/link";
import { z } from "zod";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { LoadingState } from "@/components/states/loading-state";
import { ErrorState } from "@/components/states/error-state";
import { EmptyState } from "@/components/states/empty-state";
import { runSchema } from "../schema";
import { useTranslations } from "next-intl";
import { useFormat } from "@/i18n/use-format";
export function RecommendationsPage() {
  const t = useTranslations("recommendation"); const tc = useTranslations("common"); const format = useFormat();
  const { user } = useAuth(); const [page, setPage] = useState(1);
  const query = useQuery({ queryKey: ["agent-runs", user.id, page], retry: false, queryFn: async ({ signal }) => { const response = await fetch(`/api/agent/runs?page=${page}`, { signal, cache: "no-store" }); if (!response.ok) throw new Error("Recommendation runs could not be loaded."); return z.array(runSchema).parse(await response.json()); } });
  return <article className="mx-auto max-w-4xl space-y-6"><header className="space-y-2"><h1 className="text-2xl font-semibold">{t("listTitle")}</h1><p className="text-sm text-muted-foreground">{t("listIntro")}</p><Button asChild><Link href="/produce">{t("chooseBatch")}</Link></Button></header>{query.isPending ? <LoadingState label={t("loadingRuns")} /> : query.isError ? <ErrorState title={t("listUnavailable")} description={query.error.message} onRetry={() => { void query.refetch(); }} /> : !query.data.length ? <EmptyState title={t("noRuns")} description={t("noRunsHint")} /> : <ul className="space-y-3">{query.data.map((run) => <li key={run.id} className="space-y-2 rounded-lg border p-4"><Link href={`/recommendations/${run.id}`} className="font-semibold underline">{run.recommendation?.market_name ?? t("runFallback")}</Link><p className="text-sm">{t(`status.${run.status}`)} · {t(`approval.${run.approval}`)}</p><p className="text-xs text-muted-foreground">{format.date(run.created_at)} {tc("sriLankaTime")}</p></li>)}</ul>}<nav aria-label={t("pages")} className="flex justify-between gap-3"><Button variant="outline" disabled={page === 1 || query.isFetching} onClick={() => setPage((old) => old-1)}>{t("previous")}</Button><span className="text-sm">{t("page", { page })}</span><Button variant="outline" disabled={!query.data || query.data.length < 20 || query.isFetching} onClick={() => setPage((old) => old+1)}>{t("next")}</Button></nav></article>;
}
