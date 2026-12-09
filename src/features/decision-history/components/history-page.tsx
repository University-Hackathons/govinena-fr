"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { EmptyState } from "@/components/states/empty-state";
import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { useCrops, useMarkets } from "@/features/catalog/hooks";
import { formatComparisonLKR } from "@/features/comparisons/schema";
import { formatBatchDate } from "@/features/produce/schema";
import {
  decisionLabels,
  decisions,
  fieldLabels,
  filterSchema,
  historyPageSchema,
  outcomeLabels,
  outcomeStatuses,
  type HistoryRecord,
} from "../schema";

const PAGE_SIZE = 10;
type Filters = { crop_id: string; market_id: string; date_from: string; date_to: string; decision: string; outcome_status: string };
const EMPTY: Filters = { crop_id: "", market_id: "", date_from: "", date_to: "", decision: "", outcome_status: "" };

export function HistoryPage() {
  const { user } = useAuth();
  const [draft, setDraft] = useState<Filters>(EMPTY);
  const [filters, setFilters] = useState<Filters>(EMPTY);
  const [page, setPage] = useState(1);
  const [filterError, setFilterError] = useState<string | null>(null);
  const crops = useCrops({ page_size: 100 });
  const markets = useMarkets({ page_size: 100 });
  const query = useQuery({
    queryKey: ["decision-history", user.id, filters, page],
    retry: false,
    queryFn: async ({ signal }) => {
      const search = new URLSearchParams({ page: String(page), page_size: String(PAGE_SIZE) });
      for (const [key, value] of Object.entries(filters)) if (value) search.set(key, value);
      const response = await fetch(`/api/decision-history?${search}`, { signal, cache: "no-store" });
      if (!response.ok) throw new Error(response.status === 422 ? "Check the filters and try again." : response.status === 503 ? "Decision history is temporarily unavailable." : "Decision history could not be loaded.");
      return historyPageSchema.parse(await response.json());
    },
  });
  const active = Object.values(filters).some(Boolean);

  function apply(event: FormEvent) {
    event.preventDefault();
    const values = Object.fromEntries(Object.entries(draft).filter(([, value]) => value));
    const parsed = filterSchema.safeParse(values);
    if (!parsed.success) { setFilterError(parsed.error.issues[0]?.message ?? "Check the filters."); return; }
    setFilterError(null); setFilters(draft); setPage(1);
  }
  const set = (key: keyof Filters) => (event: { target: { value: string } }) => setDraft((old) => ({ ...old, [key]: event.target.value }));

  return (
    <article className="mx-auto max-w-5xl space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold">Decision history</h1>
        <p className="text-sm leading-6 text-muted-foreground">Every recommendation you received is kept exactly as it was calculated, with your decision and, if you record it, what actually happened at the sale. Estimates and your reported results are always shown separately.</p>
        {query.data && <p className="text-xs text-muted-foreground">{query.data.disclosure}</p>}
      </header>

      <form onSubmit={apply} aria-label="Filter decision history" className="grid gap-3 rounded-lg border p-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="grid gap-1.5">
          <Label htmlFor="filter-crop">Crop</Label>
          <NativeSelect id="filter-crop" value={draft.crop_id} onChange={set("crop_id")} disabled={crops.isPending}>
            <option value="">All crops</option>
            {crops.data?.items.map((crop) => <option key={crop.id} value={crop.id}>{crop.name_en}</option>)}
          </NativeSelect>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="filter-market">Market (recommended or sold at)</Label>
          <NativeSelect id="filter-market" value={draft.market_id} onChange={set("market_id")} disabled={markets.isPending}>
            <option value="">All markets</option>
            {markets.data?.items.map((market) => <option key={market.id} value={market.id}>{market.name}</option>)}
          </NativeSelect>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="grid gap-1.5"><Label htmlFor="filter-from">From</Label><Input id="filter-from" type="date" value={draft.date_from} onChange={set("date_from")} /></div>
          <div className="grid gap-1.5"><Label htmlFor="filter-to">To</Label><Input id="filter-to" type="date" value={draft.date_to} onChange={set("date_to")} aria-invalid={!!filterError} aria-describedby={filterError ? "filter-error" : undefined} /></div>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="filter-decision">Decision</Label>
          <NativeSelect id="filter-decision" value={draft.decision} onChange={set("decision")}>
            <option value="">Any decision</option>
            {decisions.map((value) => <option key={value} value={value}>{decisionLabels[value]}</option>)}
          </NativeSelect>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="filter-outcome">Outcome</Label>
          <NativeSelect id="filter-outcome" value={draft.outcome_status} onChange={set("outcome_status")}>
            <option value="">Any outcome</option>
            {outcomeStatuses.map((value) => <option key={value} value={value}>{outcomeLabels[value]}</option>)}
          </NativeSelect>
        </div>
        <div className="flex items-end gap-2">
          <Button type="submit">Apply filters</Button>
          <Button type="button" variant="ghost" disabled={!active && !Object.values(draft).some(Boolean)} onClick={() => { setDraft(EMPTY); setFilters(EMPTY); setPage(1); setFilterError(null); }}>Reset</Button>
        </div>
        {filterError && <p id="filter-error" role="alert" className="text-sm text-destructive sm:col-span-2 lg:col-span-3">{filterError}</p>}
        {(crops.isError || markets.isError) && <p className="text-xs text-muted-foreground sm:col-span-2 lg:col-span-3">Crop or market lists could not be loaded; the other filters still work.</p>}
      </form>

      {query.isPending ? (
        <LoadingState label="Loading decision history…" />
      ) : query.isError ? (
        <ErrorState title="History unavailable" description={query.error.message} onRetry={() => { void query.refetch(); }} />
      ) : !query.data.items.length ? (
        active
          ? <EmptyState title="No matching records" description="No recommendations match these filters. Try a wider date range or reset the filters." />
          : <EmptyState title="No decision history yet" description="Recommendations appear here once they are generated. Record what actually happened at the sale to compare it with the estimate." action={<Button asChild><Link href="/recommendations">View recommendations</Link></Button>} />
      ) : (
        <>
          <p className="text-sm text-muted-foreground" role="status">{query.data.total} record{query.data.total === 1 ? "" : "s"}</p>
          <ul className="space-y-3" aria-label="Decision history">
            {query.data.items.map((record) => <HistoryRow key={record.id} record={record} />)}
          </ul>
          <nav aria-label="History pages" className="flex items-center justify-between gap-3">
            <Button variant="outline" disabled={page === 1 || query.isFetching} onClick={() => setPage((old) => old - 1)}>Previous</Button>
            <span className="text-sm">Page {page} of {Math.max(1, Math.ceil(query.data.total / PAGE_SIZE))}</span>
            <Button variant="outline" disabled={page * PAGE_SIZE >= query.data.total || query.isFetching} onClick={() => setPage((old) => old + 1)}>Next</Button>
          </nav>
        </>
      )}
    </article>
  );
}

function HistoryRow({ record }: { record: HistoryRecord }) {
  const outcome = record.outcome;
  return (
    <li className="rounded-lg border p-4" data-testid="history-row">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <Link href={`/history/${record.id}`} className="font-semibold underline">{record.crop_name} · {Number(record.quantity_kg).toLocaleString("en-LK")} kg → {record.estimate.market_name}</Link>
          <p className="text-xs text-muted-foreground">{record.source_type === "monitor_revision" ? "Updated by monitoring" : "Recommendation"} · {formatBatchDate(record.estimate.assessed_at)} (Sri Lanka time)</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Badge variant={record.decision === "accepted" ? "default" : record.decision === "pending" ? "outline" : "secondary"}>{decisionLabels[record.decision]}</Badge>
          {record.superseded_by_id && <Badge variant="outline">Replaced</Badge>}
          <Badge variant={outcome.status === "complete" ? "default" : "outline"}>{outcomeLabels[outcome.status]}</Badge>
        </div>
      </div>
      <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
        <div><dt className="text-xs text-muted-foreground">Estimated net (at recommendation)</dt><dd className="font-medium">{formatComparisonLKR(record.estimate.expected_net_proceeds_lkr)}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Reported actual net</dt><dd className="font-medium">{outcome.actual_net_lkr ? formatComparisonLKR(outcome.actual_net_lkr) : "Not available"}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Actual − estimate</dt><dd className={outcome.difference_lkr?.startsWith("-") ? "font-medium text-destructive" : "font-medium"}>{outcome.difference_lkr ? formatComparisonLKR(outcome.difference_lkr) : "—"}</dd></div>
      </dl>
      {outcome.status === "incomplete" && <p className="mt-2 text-xs text-muted-foreground">Missing: {outcome.missing_fields.map((field) => fieldLabels[field] ?? field).join(", ")}.</p>}
    </li>
  );
}
