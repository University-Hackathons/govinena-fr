"use client";

import { useState } from "react";
import Link from "next/link";
import { z } from "zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CircleAlert, Clock, RefreshCw } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { EmptyState } from "@/components/states/empty-state";
import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { formatComparisonLKR } from "@/features/comparisons/schema";
import { formatBatchDate } from "@/features/produce/schema";
import {
  availableActions,
  differenceLKR,
  eventLabels,
  isLive,
  monitorDetailSchema,
  monitorSchema,
  statusLabels,
  type Monitor,
  type MonitorAction,
  type Revision,
} from "../schema";

const actionLabels: Record<MonitorAction, string> = { pause: "Pause", resume: "Resume", stop: "Stop monitoring" };

async function post(path: string, body: unknown) {
  const response = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(data?.error?.message ?? "The action could not be saved. Please retry.");
  }
  return response.json();
}

function when(value: string | null, fallback: string) {
  return value ? `${formatBatchDate(value)}` : fallback;
}

export function MonitoringPage() {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: ["monitors", user.id],
    retry: false,
    refetchInterval: 30000,
    queryFn: async ({ signal }) => {
      const response = await fetch("/api/monitoring", { signal, cache: "no-store" });
      if (!response.ok) throw new Error(response.status === 503 ? "The monitoring service is temporarily unavailable." : "Monitored recommendations could not be loaded.");
      return z.array(monitorSchema).parse(await response.json());
    },
  });
  const live = query.data?.filter((row) => isLive(row.status)) ?? [];
  const ended = query.data?.filter((row) => !isLive(row.status)) ?? [];
  return (
    <article className="mx-auto max-w-4xl space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold">Monitoring</h1>
        <p className="text-sm leading-6 text-muted-foreground">
          Accepted recommendations are re-checked when relevant verified prices change, with periodic checks as a fallback, until the selling deadline. When another market becomes meaningfully more profitable, an updated recommendation is proposed for your decision. Nothing is sold or booked automatically.
        </p>
      </header>
      {query.isPending ? (
        <LoadingState label="Loading monitored recommendations…" />
      ) : query.isError ? (
        <ErrorState title="Monitoring unavailable" description={query.error.message} onRetry={() => { void query.refetch(); }} />
      ) : !query.data.length ? (
        <EmptyState
          title="No monitored batches"
          description="Open a completed recommendation and choose Start monitoring to keep it up to date automatically."
          action={<Button asChild><Link href="/recommendations">View recommendations</Link></Button>}
        />
      ) : (
        <>
          <section aria-labelledby="live-heading" className="space-y-3">
            <h2 id="live-heading" className="text-lg font-semibold">Active and paused ({live.length})</h2>
            {live.length ? live.map((row) => <MonitorCard key={row.id} monitor={row} />) : <p className="text-sm text-muted-foreground">No batches are being monitored right now.</p>}
          </section>
          {!!ended.length && (
            <section aria-labelledby="ended-heading" className="space-y-3">
              <h2 id="ended-heading" className="text-lg font-semibold">Ended ({ended.length})</h2>
              {ended.map((row) => <MonitorCard key={row.id} monitor={row} />)}
            </section>
          )}
        </>
      )}
    </article>
  );
}

function MonitorCard({ monitor }: { monitor: Monitor }) {
  const { user } = useAuth();
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [showTimeline, setShowTimeline] = useState(false);
  const current = monitor.current_recommendation;
  const refresh = () => Promise.all([
    client.invalidateQueries({ queryKey: ["monitors", user.id] }),
    client.invalidateQueries({ queryKey: ["monitor", user.id, monitor.id] }),
  ]);

  async function run(label: string, path: string, body: unknown, success: string) {
    setBusy(true);
    try {
      await post(path, body);
      toast.success(success);
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : `${label} unavailable.`);
      return false;
    } finally {
      await refresh();
      setBusy(false);
    }
  }
  const transition = (action: MonitorAction) => run(actionLabels[action], `/api/monitoring/${monitor.id}/${action}`, { version: monitor.version }, action === "stop" ? "Monitoring stopped. No further checks will run." : action === "pause" ? "Monitoring paused." : "Monitoring resumed; a check is due now.");
  const checkNow = () => run("Check", `/api/monitoring/${monitor.id}/check`, {}, "Check queued. Results appear in the timeline shortly.");

  return (
    <Card data-testid="monitor-card">
      <CardHeader className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base capitalize">{monitor.crop_id} · {Number(monitor.quantity_kg).toLocaleString("en-LK")} kg</CardTitle>
          <Badge variant={monitor.status === "active" ? "default" : monitor.status === "paused" ? "secondary" : "outline"}>{statusLabels[monitor.status]}</Badge>
        </div>
        <Link href={`/produce/${monitor.produce_batch_id}`} className="w-fit text-sm underline">View produce batch</Link>
      </CardHeader>
      <CardContent className="space-y-4">
        {monitor.data_status === "unavailable" && isLive(monitor.status) && (
          <Alert>
            <CircleAlert className="size-4" aria-hidden="true" />
            <AlertTitle>Comparison data unavailable</AlertTitle>
            <AlertDescription>No candidate market currently has fresh, complete price and transport data. Your current recommendation is kept and no figures are invented. Monitoring resumes automatically when verified data is imported.</AlertDescription>
          </Alert>
        )}
        {monitor.status === "expired" && <p role="status" className="text-sm text-muted-foreground">The monitoring or selling deadline has passed, so no further checks run.</p>}
        {monitor.consecutive_failures > 0 && isLive(monitor.status) && <p role="status" className="text-sm text-destructive">The last check could not complete. The next scheduled check will retry.</p>}
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div className="rounded-lg border p-3 sm:col-span-2">
            <dt className="text-muted-foreground">Current recommendation{current.source === "revision" ? " (accepted update)" : ""}</dt>
            <dd className="mt-1 text-lg font-semibold">{current.market_name}</dd>
            <dd className="text-sm">Estimated net proceeds {formatComparisonLKR(current.expected_net_proceeds_lkr)}</dd>
          </div>
          <div><dt className="text-muted-foreground">Last checked</dt><dd>{when(monitor.last_checked_at, "Not checked yet")}</dd></div>
          <div><dt className="text-muted-foreground">Next periodic check</dt><dd>{monitor.status === "active" ? when(monitor.next_check_at, "Scheduled") : "—"}</dd></div>
          <div><dt className="text-muted-foreground">Monitoring until</dt><dd>{formatBatchDate(monitor.monitor_until)}</dd></div>
          <div><dt className="text-muted-foreground">Minimum improvement</dt><dd>{formatComparisonLKR(monitor.min_improvement_lkr)} and {Number(monitor.min_improvement_pct)}%</dd></div>
        </dl>
        <p className="text-xs text-muted-foreground">Times are Sri Lanka time. Candidate markets: {monitor.candidate_market_ids.join(", ")}.</p>
        {monitor.pending_revision && isLive(monitor.status) && <RevisionPanel revision={monitor.pending_revision} busy={busy} onDecision={(action) => run("Decision", `/api/monitoring/${monitor.id}/revisions/${monitor.pending_revision!.id}/decision`, { action }, action === "accept" ? "Updated recommendation accepted. No sale or booking was made." : "Update rejected; your current recommendation stays.")} />}
        <div className="flex flex-wrap gap-2">
          {monitor.status === "active" && <Button variant="outline" disabled={busy} onClick={() => { void checkNow(); }}><RefreshCw className="size-4" aria-hidden="true" />Check now</Button>}
          {availableActions(monitor.status).filter((action) => action !== "stop").map((action) => <Button key={action} variant="outline" disabled={busy} onClick={() => { void transition(action); }}>{actionLabels[action]}</Button>)}
          {availableActions(monitor.status).includes("stop") && (
            <ConfirmAction title="Stop monitoring?" description="No further checks or updated recommendations will be produced for this batch. You can start monitoring again from a recommendation later." confirmLabel="Stop monitoring" onConfirm={() => transition("stop")}>
              <Button variant="destructive" disabled={busy}>Stop monitoring</Button>
            </ConfirmAction>
          )}
          <Button variant="ghost" aria-expanded={showTimeline} aria-controls={`timeline-${monitor.id}`} onClick={() => setShowTimeline((old) => !old)}><Clock className="size-4" aria-hidden="true" />{showTimeline ? "Hide timeline" : "Show timeline"}</Button>
        </div>
        {showTimeline && <Timeline id={monitor.id} />}
      </CardContent>
    </Card>
  );
}

function RevisionPanel({ revision, busy, onDecision }: { revision: Revision; busy: boolean; onDecision: (action: "accept" | "reject") => Promise<boolean> }) {
  const difference = differenceLKR(revision.baseline_net_lkr, revision.proposed.expected_net_proceeds_lkr);
  return (
    <section aria-labelledby={`revision-${revision.id}`} className="space-y-3 rounded-lg border-2 border-primary/40 p-4">
      <h3 id={`revision-${revision.id}`} className="font-semibold">Updated recommendation proposed</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-md bg-muted p-3"><p className="text-xs text-muted-foreground">Current · {revision.previous.market_name}</p><p className="text-lg font-semibold" data-testid="old-net">{formatComparisonLKR(revision.baseline_net_lkr)}</p></div>
        <div className="rounded-md bg-muted p-3"><p className="text-xs text-muted-foreground">Proposed · {revision.proposed.market_name}</p><p className="text-lg font-semibold" data-testid="new-net">{formatComparisonLKR(revision.proposed.expected_net_proceeds_lkr)}</p></div>
      </div>
      <p className="text-sm">Difference: <strong>{formatComparisonLKR(difference)}</strong>{revision.improvement_pct ? ` (${Number(revision.improvement_pct)}%)` : ""}</p>
      <p className="text-sm leading-6">{revision.explanation}</p>
      <p className="text-xs text-muted-foreground">{revision.reasoning_source === "agent" ? "Re-checked by the recommendation agent with verified tools." : "Calculated by the deterministic comparison service."} Figures use recorded prices, not guaranteed selling prices. Proposed {formatBatchDate(revision.created_at)}.</p>
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy} onClick={() => { void onDecision("accept"); }}>Accept update</Button>
        <Button variant="outline" disabled={busy} onClick={() => { void onDecision("reject"); }}>Reject update</Button>
      </div>
    </section>
  );
}

function Timeline({ id }: { id: string }) {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: ["monitor", user.id, id],
    retry: false,
    refetchInterval: 15000,
    queryFn: async ({ signal }) => {
      const response = await fetch(`/api/monitoring/${encodeURIComponent(id)}`, { signal, cache: "no-store" });
      if (!response.ok) throw new Error("The timeline could not be loaded.");
      return monitorDetailSchema.parse(await response.json());
    },
  });
  if (query.isPending) return <LoadingState label="Loading timeline…" className="min-h-24" />;
  if (query.isError) return <ErrorState title="Timeline unavailable" description={query.error.message} onRetry={() => { void query.refetch(); }} />;
  const { events, revisions } = query.data;
  return (
    <div id={`timeline-${id}`} className="space-y-4">
      {!!revisions.length && (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold">Recommendation changes</h3>
          <ul className="space-y-2">
            {revisions.map((revision) => (
              <li key={revision.id} className="rounded-md border p-3 text-sm">
                <p className="font-medium">Revision {revision.number} · {revision.status}</p>
                <p>{revision.previous.market_name} {formatComparisonLKR(revision.baseline_net_lkr)} → {revision.proposed.market_name} {formatComparisonLKR(revision.proposed.expected_net_proceeds_lkr)}</p>
                <p className="text-xs text-muted-foreground">{formatBatchDate(revision.created_at)} · triggered by {revision.trigger_reason.replace("_", " ")}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="space-y-2">
        <h3 className="text-sm font-semibold">Activity</h3>
        {!events.length ? <p className="text-sm text-muted-foreground">No activity yet.</p> : (
          <ol className="space-y-3 border-l pl-4" aria-label="Monitoring timeline">
            {events.map((event) => (
              <li key={event.id} className="space-y-1">
                <p className="text-sm font-medium">{eventLabels[event.kind] ?? event.kind.replaceAll("_", " ")}</p>
                <p className="text-sm">{event.message}</p>
                <p className="text-xs text-muted-foreground">{formatBatchDate(event.created_at)}</p>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
