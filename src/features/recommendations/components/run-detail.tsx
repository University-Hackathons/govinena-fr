"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { LoadingState } from "@/components/states/loading-state";
import { ErrorState } from "@/components/states/error-state";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { comparisonSchema } from "@/features/comparisons/schema";
import { ComparisonResults } from "@/features/comparisons/components/market-comparison";
import { runSchema, isProcessing } from "../schema";
import { useTranslations } from "next-intl";
import { useFormat } from "@/i18n/use-format";

export function RunDetail({ id }: { id: string }) {
  const { user } = useAuth(); const router = useRouter(); const [busy, setBusy] = useState(false);
  const t = useTranslations("recommendation"); const format = useFormat();
  const query = useQuery({ queryKey: ["agent-run", user.id, id], retry: false, queryFn: async ({ signal }) => {
    const response = await fetch(`/api/agent/runs/${encodeURIComponent(id)}`, { signal, cache: "no-store" });
    if (!response.ok) throw new Error(response.status === 404 ? t("notFound") : t("loadFailed"));
    return runSchema.parse(await response.json());
  }, refetchInterval: (query) => query.state.data && isProcessing(query.state.data.status) ? 1500 : false });
  async function action(name: "accept" | "reject" | "resume") {
    if (!query.data) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/agent/runs/${id}/${name === "resume" ? "resume" : "decision"}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ revision: query.data.revision, ...(name !== "resume" ? { action: name } : {}) }) });
      if (!response.ok) throw new Error(response.status === 409 ? t("conflict") : t("actionFailed"));
      await query.refetch(); toast.success(name === "resume" ? t("resumed") : name === "accept" ? t("accepted") : t("rejected"));
    } catch (error) { toast.error(error instanceof Error ? error.message : t("actionFailed")); } finally { setBusy(false); }
  }
  async function startMonitoring() {
    setBusy(true);
    try {
      const response = await fetch("/api/monitoring", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ agent_run_id: id }) });
      if (!response.ok) throw new Error(response.status === 409 ? t("monitorConflict") : response.status === 422 ? t("monitorDeadline") : t("monitorFailed"));
      toast.success(t("monitorStarted"));
      router.push("/monitoring");
    } catch (error) { toast.error(error instanceof Error ? error.message : t("monitorFailed")); } finally { setBusy(false); }
  }
  if (query.isPending) return <LoadingState label={t("loading")} />;
  if (query.isError) return <ErrorState title={t("unavailable")} description={query.error.message} onRetry={() => { void query.refetch(); }} />;
  const run = query.data; const comparison = comparisonSchema.safeParse(run.comparison);
  return <article className="mx-auto max-w-4xl space-y-6"><Link href="/recommendations" className="text-sm underline">{t("back")}</Link>
    <header className="space-y-3"><h1 className="text-2xl font-semibold">{t("title")}</h1><Badge variant={run.status === "failed" ? "destructive" : "secondary"}>{t(`status.${run.status}`)}</Badge><p className="text-sm text-muted-foreground">{run.mode === "mock" ? t("modeMock") : t("modeLlm")}</p><p className="text-sm">{t("approvalUpdated", { approval: t(`approval.${run.approval}`), date: format.date(run.updated_at) })}</p></header>
    {isProcessing(run.status) && <><LoadingState label={t("checking")} /><p className="text-sm text-muted-foreground">{t("checkpointHelp")}</p><Button variant="outline" disabled={busy} onClick={() => { void action("resume"); }}>{t("recover")}</Button></>}
    {!!run.missing_inputs.length && <Card><CardHeader><CardTitle>{t("informationNeeded")}</CardTitle></CardHeader><CardContent className="space-y-3"><ul className="list-disc space-y-2 pl-5 text-sm">{run.missing_inputs.map((text) => <li key={text}>{text}</li>)}</ul><p className="text-sm text-muted-foreground">{t("informationHelp")}</p></CardContent></Card>}
    {!!run.warnings.length && <div role="status" className="rounded-lg border p-4"><ul className="list-disc space-y-2 pl-5 text-sm">{run.warnings.map((warning, index) => <li key={index}>{warning}</li>)}</ul></div>}
    {run.recommendation && <Card><CardHeader><CardTitle>{run.recommendation.market_name}</CardTitle></CardHeader><CardContent className="space-y-4"><p className="text-sm text-muted-foreground">{t("estimatedNet")}</p><p className="text-3xl font-semibold" data-testid="recommendation-net">{format.lkr(run.recommendation.expected_net_proceeds_lkr)}</p><p className="text-sm leading-7" lang={run.recommendation.explanation_language} data-testid="recommendation-explanation">{run.recommendation.explanation}</p>{run.recommendation.explanation_language !== format.locale && format.locale !== "en" && <p className="text-xs text-muted-foreground">{t("explanationFallback")}</p>}{run.status === "completed" && run.approval === "pending" && <div className="flex flex-wrap gap-3"><Button disabled={busy} onClick={() => { void action("accept"); }}>{t("accept")}</Button><Button variant="outline" disabled={busy} onClick={() => { void action("reject"); }}>{t("reject")}</Button></div>}{run.status === "completed" && run.approval !== "rejected" && <div className="space-y-2 rounded-lg border p-3"><p className="text-sm">{t("monitorHelp")}</p><Button variant="secondary" disabled={busy} onClick={() => { void startMonitoring(); }}>{t("startMonitoring")}</Button></div>}<p className="text-xs text-muted-foreground">{t("decisionOnly")}</p></CardContent></Card>}
    <div className="flex flex-wrap gap-3"><Button variant="outline" asChild><Link href={`/recommendations/new?batch=${run.produce_batch_id}&from=${run.id}${["needs_input", "failed"].includes(run.status) ? "&resume=1" : ""}`}>{t("modifyConstraints")}</Link></Button>{["needs_input", "failed"].includes(run.status) && <Button variant="outline" disabled={busy} onClick={() => { void action("resume"); }}>{t("retry")}</Button>}<Button variant="ghost" asChild><Link href={`/produce/${run.produce_batch_id}`}>{t("viewBatch")}</Link></Button></div>
    <Card><CardHeader><CardTitle>{t("activity")}</CardTitle></CardHeader><CardContent className="space-y-4"><p className="text-sm text-muted-foreground">{t("activityHelp")}</p>{!run.tool_outcomes.length ? <p className="text-sm">{t("noToolCalls")}</p> : <ol className="space-y-4 border-l pl-4">{run.tool_outcomes.map((item, index) => <li key={index} className="space-y-1"><h3 className="font-medium">{t.has(`tool.${item.tool}`) ? t(`tool.${item.tool}`) : item.tool} · {t(`toolStatus.${item.status}`)}</h3><p className="text-sm">{item.summary}</p><p className="text-xs text-muted-foreground">{t("attempt", { attempt: item.attempt, date: format.date(item.completed_at) })}</p></li>)}</ol>}<details><summary className="cursor-pointer text-sm font-medium">{t("stages", { steps: run.steps })}</summary><ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">{run.decision_summaries.map((summary, index) => <li key={index}>{summary}</li>)}</ol></details></CardContent></Card>
    {comparison.success && <ComparisonResults result={comparison.data} />}
  </article>;
}
