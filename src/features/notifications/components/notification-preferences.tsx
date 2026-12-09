"use client";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { formatBatchDate } from "@/features/produce/schema";
import { categories, categoryDescriptions, categoryLabels, preferencesPayload, preferencesSchema, preferencesUpdateSchema, type Preferences, type PreferencesUpdate } from "../schema";

export function NotificationPreferences() {
  const { user } = useAuth();
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ["notification-preferences", user.id],
    retry: false,
    queryFn: async ({ signal }) => {
      const response = await fetch("/api/notifications/preferences", { signal, cache: "no-store" });
      if (!response.ok) throw new Error("Notification preferences could not be loaded.");
      return preferencesSchema.parse(await response.json());
    },
  });
  if (query.isPending) return <LoadingState label="Loading notification preferences…" className="min-h-24" />;
  if (query.isError) return <ErrorState title="Preferences unavailable" description={query.error.message} onRetry={() => { void query.refetch(); }} />;
  return <PreferencesForm key={query.data.updated_at ?? "defaults"} initial={query.data} onSaved={(saved) => client.setQueryData(["notification-preferences", user.id], saved)} />;
}

function PreferencesForm({ initial, onSaved }: { initial: Preferences; onSaved: (value: Preferences) => void }) {
  const [value, setDraft] = useState<PreferencesUpdate>(() => preferencesPayload(initial));
  const [lead, setLead] = useState(String(initial.deadline_lead_hours));
  const [saving, setSaving] = useState(false);
  const [leadError, setLeadError] = useState<string | null>(null);
  const channels = initial.available_external_channels;

  async function save() {
    const parsed = preferencesUpdateSchema.safeParse({ ...value, deadline_lead_hours: Number(lead) });
    if (!parsed.success || !/^\d+$/.test(lead)) { setLeadError(parsed.success ? "Enter a whole number of hours." : parsed.error.issues[0]?.message ?? "Check the values."); return; }
    setLeadError(null); setSaving(true);
    try {
      const response = await fetch("/api/notifications/preferences", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(parsed.data) });
      if (!response.ok) throw new Error(response.status === 422 ? "Check the notification settings." : "Preferences could not be saved. Please retry.");
      onSaved(preferencesSchema.parse(await response.json()));
      toast.success("Notification preferences saved.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Preferences unavailable."); } finally { setSaving(false); }
  }

  return (
    <Card>
      <CardHeader><CardTitle>Notification preferences</CardTitle></CardHeader>
      <CardContent>
        <form className="space-y-6" onSubmit={(event) => { event.preventDefault(); void save(); }}>
          <fieldset className="space-y-4">
            <legend className="mb-2 text-sm font-medium">In-app alerts</legend>
            {categories.map((category) => (
              <div key={category} className="flex items-start gap-3">
                <Checkbox id={`pref-${category}`} checked={value[category]} onCheckedChange={(checked) => setDraft({ ...value, [category]: checked === true })} aria-describedby={`pref-${category}-hint`} />
                <div className="grid gap-0.5">
                  <Label htmlFor={`pref-${category}`}>{categoryLabels[category]}</Label>
                  <p id={`pref-${category}-hint`} className="text-xs text-muted-foreground">{categoryDescriptions[category]}</p>
                </div>
              </div>
            ))}
          </fieldset>
          <div className="grid max-w-xs gap-2">
            <Label htmlFor="deadline-lead">Deadline reminder lead time (hours)</Label>
            <Input id="deadline-lead" inputMode="numeric" value={lead} onChange={(event) => setLead(event.target.value)} aria-invalid={!!leadError} aria-describedby="deadline-lead-hint" disabled={!value.deadline_approaching} />
            <p id="deadline-lead-hint" className={leadError ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>{leadError ?? "Between 1 and 168 hours before a batch's latest acceptable sale time."}</p>
          </div>
          <div className="flex items-start gap-3">
            <Checkbox id="pref-external" checked={value.external_enabled} disabled={!channels.length} onCheckedChange={(checked) => setDraft({ ...value, external_enabled: checked === true })} aria-describedby="pref-external-hint" />
            <div className="grid gap-0.5">
              <Label htmlFor="pref-external">Also send through external channels</Label>
              <p id="pref-external-hint" className="text-xs text-muted-foreground">{channels.length ? `Configured: ${channels.join(", ")}.` : "No email, SMS or push channel is configured on this server. In-app alerts always work."}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save preferences"}</Button>
            {initial.updated_at && <span className="text-xs text-muted-foreground">Last saved {formatBatchDate(initial.updated_at)}</span>}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
