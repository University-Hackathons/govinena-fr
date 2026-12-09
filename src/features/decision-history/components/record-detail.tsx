"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CircleAlert } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { useMarkets } from "@/features/catalog/hooks";
import { formatComparisonLKR } from "@/features/comparisons/schema";
import { formatBatchDate, sriLankaInputToISO, toSriLankaInput } from "@/features/produce/schema";
import {
  decisionLabels,
  detailSchema,
  eventLabels,
  fieldLabels,
  outcomeDefaults,
  outcomeFormSchema,
  outcomeLabels,
  outcomePayload,
  type HistoryDetail,
  type OutcomeFormValues,
} from "../schema";

async function send(url: string, method: "PUT" | "POST", body: unknown) {
  const response = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error?.message ?? "The change could not be saved. Please retry.");
  return detailSchema.parse(data);
}

function text(value: unknown) {
  return typeof value === "string" || typeof value === "number" ? String(value) : null;
}

export function RecordDetail({ id }: { id: string }) {
  const { user } = useAuth();
  const client = useQueryClient();
  const key = ["decision-history-record", user.id, id];
  const query = useQuery({
    queryKey: key,
    retry: false,
    queryFn: async ({ signal }) => {
      const response = await fetch(`/api/decision-history/${encodeURIComponent(id)}`, { signal, cache: "no-store" });
      if (!response.ok) throw new Error(response.status === 404 ? "This history record is unavailable." : "The history record could not be loaded. Please retry.");
      return detailSchema.parse(await response.json());
    },
  });
  const saved = (value: HistoryDetail) => {
    client.setQueryData(key, value);
    void client.invalidateQueries({ queryKey: ["decision-history", user.id] });
  };
  if (query.isPending) return <LoadingState label="Loading history record…" />;
  if (query.isError) return <ErrorState title="Record unavailable" description={query.error.message} onRetry={() => { void query.refetch(); }} />;
  const record = query.data;
  const snapshot = record.snapshot as Record<string, unknown>;
  const recommended = (snapshot.recommended ?? {}) as Record<string, unknown>;
  const alternatives = (Array.isArray(snapshot.alternatives) ? snapshot.alternatives : []) as Record<string, unknown>[];
  const assumptions = [...((recommended.assumptions as unknown[]) ?? []), ...((snapshot.assumptions as unknown[]) ?? [])].map(text).filter((value): value is string => !!value);
  const outcome = record.outcome;

  return (
    <article className="mx-auto max-w-4xl space-y-6">
      <Link href="/history" className="text-sm underline">Back to decision history</Link>
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold">{record.crop_name} · {Number(record.quantity_kg).toLocaleString("en-LK")} kg</h1>
        <div className="flex flex-wrap gap-1.5">
          <Badge>{decisionLabels[record.decision]}</Badge>
          <Badge variant="outline">{outcomeLabels[outcome.status]}</Badge>
          <Badge variant="outline">{record.source_type === "monitor_revision" ? "Updated by monitoring" : "Recommendation"}</Badge>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {record.agent_run_id && <Link className="underline" href={`/recommendations/${record.agent_run_id}`}>Open recommendation</Link>}
          {record.monitor_id && <Link className="underline" href="/monitoring">Open monitoring</Link>}
          <Link className="underline" href={`/produce/${record.produce_batch_id}`}>Open produce batch</Link>
          {record.previous_record_id && <Link className="underline" href={`/history/${record.previous_record_id}`}>Previous recommendation</Link>}
          {record.superseded_by_id && <Link className="underline" href={`/history/${record.superseded_by_id}`}>Replaced by updated recommendation</Link>}
        </div>
      </header>

      {!record.snapshot_verified && (
        <Alert variant="destructive"><CircleAlert className="size-4" aria-hidden="true" /><AlertTitle>Snapshot integrity check failed</AlertTitle><AlertDescription>The stored recommendation no longer matches its original fingerprint. Treat these estimate details with caution.</AlertDescription></Alert>
      )}

      <section aria-labelledby="comparison-heading" className="space-y-3">
        <h2 id="comparison-heading" className="text-lg font-semibold">Estimate versus reported result</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Card>
            <CardHeader><CardTitle className="text-base">Estimate <span className="text-xs font-normal text-muted-foreground">(at recommendation, {formatBatchDate(record.estimate.assessed_at)})</span></CardTitle></CardHeader>
            <CardContent>
              <dl className="grid gap-2 text-sm">
                <Row term="Market" value={record.estimate.market_name} />
                <Row term="Price per kg" value={record.estimate.price_per_kg ? formatComparisonLKR(record.estimate.price_per_kg) : "—"} />
                <Row term="Gross revenue" value={record.estimate.expected_gross_revenue_lkr ? formatComparisonLKR(record.estimate.expected_gross_revenue_lkr) : "—"} />
                <Row term="Total costs" value={record.estimate.total_cost_lkr ? formatComparisonLKR(record.estimate.total_cost_lkr) : "—"} />
                <Row term="Net proceeds" value={formatComparisonLKR(record.estimate.expected_net_proceeds_lkr)} strong testId="estimate-net" />
              </dl>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-base">Reported actual <span className="text-xs font-normal text-muted-foreground">(entered by you)</span></CardTitle></CardHeader>
            <CardContent>
              {outcome.status === "not_recorded" ? (
                <p className="text-sm text-muted-foreground">No sale outcome recorded yet. Use the form below after selling.</p>
              ) : (
                <dl className="grid gap-2 text-sm">
                  <Row term="Market" value={outcome.market_name ?? "Not entered"} />
                  <Row term="Sold" value={outcome.sold_at ? formatBatchDate(outcome.sold_at) : "Not entered"} />
                  <Row term="Quantity sold" value={outcome.quantity_sold_kg ? `${Number(outcome.quantity_sold_kg).toLocaleString("en-LK")} kg` : "Not entered"} />
                  <Row term="Gross revenue" value={outcome.actual_gross_lkr ? formatComparisonLKR(outcome.actual_gross_lkr) : "—"} />
                  <Row term="Total costs" value={outcome.actual_total_cost_lkr ? formatComparisonLKR(outcome.actual_total_cost_lkr) : "—"} />
                  <Row term="Net proceeds" value={outcome.actual_net_lkr ? formatComparisonLKR(outcome.actual_net_lkr) : "Not calculable yet"} strong testId="actual-net" />
                </dl>
              )}
            </CardContent>
          </Card>
        </div>
        {outcome.difference_lkr && (
          <p className="text-sm" data-testid="difference">Actual − estimate: <strong className={outcome.difference_lkr.startsWith("-") ? "text-destructive" : undefined}>{formatComparisonLKR(outcome.difference_lkr)}</strong>{outcome.difference_pct ? ` (${outcome.difference_pct}%)` : ""}{outcome.followed_recommendation === false ? " · sold at a different market than recommended" : outcome.followed_recommendation ? " · sold at the recommended market" : ""}</p>
        )}
        {outcome.status === "incomplete" && (
          <p role="status" className="text-sm text-muted-foreground">Outcome incomplete. Missing: {outcome.missing_fields.map((field) => fieldLabels[field] ?? field).join(", ")}.{!outcome.actual_net_lkr && " Net proceeds need quantity, price and transport cost."}</p>
        )}
        <p className="text-xs text-muted-foreground">{record.disclosure}</p>
      </section>

      <OutcomeForm key={`${outcome.version ?? 0}`} record={record} onSaved={saved} />
      {record.decision !== "modified" && <ModifiedForm record={record} onSaved={saved} />}

      <Card>
        <CardHeader><CardTitle className="text-base">Recorded assumptions</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p className="text-muted-foreground">Saved when the recommendation was made and never changed afterwards.</p>
          <dl className="grid gap-2 sm:grid-cols-2">
            <Row term="Price source" value={text(recommended.price_source_name) ?? "—"} />
            <Row term="Price observed" value={text(recommended.price_observed_at) ? formatBatchDate(text(recommended.price_observed_at)!) : "—"} />
            <Row term="Saleable quantity" value={text(recommended.expected_saleable_quantity_kg) ? `${text(recommended.expected_saleable_quantity_kg)} kg (${text(recommended.quantity_basis)?.replace("_", " ") ?? ""})` : "—"} />
            <Row term="Transport cost" value={text(recommended.transport_cost_lkr) ? formatComparisonLKR(text(recommended.transport_cost_lkr)!) : "—"} />
          </dl>
          {!!alternatives.length && <p>Alternatives at the time: {alternatives.map((row) => `${text(row.market_name)} (${formatComparisonLKR(text(row.expected_net_proceeds_lkr))})`).join(", ")}.</p>}
          {!!assumptions.length && <details><summary className="cursor-pointer font-medium">Assumptions ({assumptions.length})</summary><ul className="mt-2 list-disc space-y-1 pl-5">{assumptions.map((value, index) => <li key={index}>{value}</li>)}</ul></details>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Audit trail</CardTitle></CardHeader>
        <CardContent>
          <ol className="space-y-3 border-l pl-4" aria-label="Audit trail">
            {record.events.map((event) => (
              <li key={event.id} className="space-y-0.5">
                <p className="text-sm font-medium">{eventLabels[event.kind] ?? event.kind.replaceAll("_", " ")}</p>
                {typeof event.details.note === "string" && <p className="text-sm">“{event.details.note}”</p>}
                <p className="text-xs text-muted-foreground">{formatBatchDate(event.created_at)} · by {event.actor}</p>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </article>
  );
}

function Row({ term, value, strong = false, testId }: { term: string; value: string; strong?: boolean; testId?: string }) {
  return <div className="flex justify-between gap-3"><dt className="text-muted-foreground">{term}</dt><dd className={strong ? "font-semibold" : undefined} data-testid={testId}>{value}</dd></div>;
}

function OutcomeForm({ record, onSaved }: { record: HistoryDetail; onSaved: (value: HistoryDetail) => void }) {
  const markets = useMarkets({ page_size: 100 });
  const [values, setValues] = useState<OutcomeFormValues>(() => outcomeDefaults(record.outcome, toSriLankaInput));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const set = (field: keyof OutcomeFormValues) => (event: { target: { value: string } }) => setValues((old) => ({ ...old, [field]: event.target.value }));

  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = outcomeFormSchema.safeParse(values);
    const next: Record<string, string> = {};
    if (!parsed.success) for (const issue of parsed.error.issues) next[String(issue.path[0])] ??= issue.message;
    if (values.quantity_sold_kg && Number(values.quantity_sold_kg) > Number(record.quantity_kg)) next.quantity_sold_kg = `Cannot exceed the batch quantity (${record.quantity_kg} kg).`;
    let payload;
    try { payload = outcomePayload(values, record.outcome.version, sriLankaInputToISO); } catch { next.sold_at ??= "Enter a valid sale date and time."; }
    if (payload?.sold_at && new Date(payload.sold_at) > new Date()) next.sold_at = "The sale date cannot be in the future.";
    setErrors(next);
    if (Object.keys(next).length || !payload) return;
    setSaving(true);
    try {
      onSaved(await send(`/api/decision-history/${record.id}/outcome`, "PUT", payload));
      toast.success("Sale outcome saved.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Outcome unavailable."); } finally { setSaving(false); }
  }

  const field = (name: keyof OutcomeFormValues, label: string, props: Record<string, unknown> = {}) => (
    <div className="grid gap-1.5">
      <Label htmlFor={`outcome-${name}`}>{label}</Label>
      <Input id={`outcome-${name}`} value={values[name]} onChange={set(name)} aria-invalid={!!errors[name]} aria-describedby={errors[name] ? `outcome-${name}-error` : undefined} {...props} />
      {errors[name] && <p id={`outcome-${name}-error`} className="text-xs text-destructive">{errors[name]}</p>}
    </div>
  );

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">{record.outcome.status === "not_recorded" ? "Record Sale Outcome" : "Update Sale Outcome"}</CardTitle></CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-4" noValidate aria-label="Record sale outcome">
          <p className="text-sm text-muted-foreground">Every field is optional. Save what you know now and complete it later. Net proceeds are calculated once quantity, price and transport cost are entered.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            {field("sold_at", "Sale date and time (Sri Lanka time)", { type: "datetime-local" })}
            <div className="grid gap-1.5">
              <Label htmlFor="outcome-market_id">Market sold at</Label>
              <NativeSelect id="outcome-market_id" value={values.market_id} onChange={set("market_id")} disabled={markets.isPending}>
                <option value="">Not listed / not entered</option>
                {markets.data?.items.map((market) => <option key={market.id} value={market.id}>{market.name}</option>)}
              </NativeSelect>
            </div>
            {field("market_name_other", "Other market or buyer", { maxLength: 120, disabled: !!values.market_id })}
            {field("quantity_sold_kg", "Quantity sold (kg)", { inputMode: "decimal" })}
            {field("price_per_kg", "Actual price per kg (LKR)", { inputMode: "decimal" })}
            {field("transport_cost_lkr", "Actual transport cost (LKR)", { inputMode: "decimal" })}
            {field("other_costs_lkr", "Other costs, e.g. market fees (LKR)", { inputMode: "decimal" })}
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="outcome-notes">Notes</Label>
            <Textarea id="outcome-notes" value={values.notes} onChange={set("notes")} maxLength={1000} rows={3} aria-invalid={!!errors.notes} />
            {errors.notes && <p className="text-xs text-destructive">{errors.notes}</p>}
          </div>
          <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save outcome"}</Button>
        </form>
      </CardContent>
    </Card>
  );
}

function ModifiedForm({ record, onSaved }: { record: HistoryDetail; onSaved: (value: HistoryDetail) => void }) {
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (note.trim().length < 3) { setError("Describe the change in at least 3 characters."); return; }
    setError(null); setSaving(true);
    try {
      onSaved(await send(`/api/decision-history/${record.id}/decision`, "POST", { decision: "modified", note: note.trim() }));
      toast.success("Recorded that you modified this recommendation.");
    } catch (failure) { toast.error(failure instanceof Error ? failure.message : "Decision unavailable."); } finally { setSaving(false); }
  }
  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Did you change the plan?</CardTitle></CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-3" aria-label="Mark recommendation as modified">
          <p className="text-sm text-muted-foreground">Accept and reject are recorded from the recommendation and monitoring pages. If you followed a different plan (for example, sold part at the farm gate), describe it here.</p>
          <Label htmlFor="modified-note">What did you change?</Label>
          <Textarea id="modified-note" value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} rows={2} aria-invalid={!!error} aria-describedby={error ? "modified-error" : undefined} />
          {error && <p id="modified-error" className="text-xs text-destructive">{error}</p>}
          <Button type="submit" variant="outline" disabled={saving}>Mark as modified</Button>
        </form>
      </CardContent>
    </Card>
  );
}
