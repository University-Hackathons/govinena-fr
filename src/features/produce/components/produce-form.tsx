"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CropSelector } from "@/features/catalog/components/catalog-selectors";
import { districts, type FarmerProfile } from "@/features/farmer-profile/schema";
import { LocationPicker } from "@/features/farmer-profile/components/location-picker";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import Loader from "@/components/Loader";
import { saveProduce } from "../api";
import { useTranslations } from "next-intl";
import { useValidationMessage } from "@/i18n/validation";
import { produceDefaults, produceFormSchema, statuses, toSriLankaInput, type ProduceBatch, type ProduceFormValues } from "../schema";

function Field({ name, label, error, children, hint }: { name: string; label: string; error?: string; children: ReactNode; hint?: string }) {
  return <div className="min-w-0 space-y-2"><Label htmlFor={name}>{label}</Label>{children}{hint && <p id={`${name}-hint`} className="text-xs text-muted-foreground">{hint}</p>}{error && <p id={`${name}-error`} role="alert" className="text-sm text-destructive">{error}</p>}</div>;
}

export function ProduceForm({ initialBatch, profile, mapToken }: { initialBatch: ProduceBatch | null; profile: FarmerProfile; mapToken: string }) {
  const router = useRouter(); const queries = useQueryClient(); const [saveError, setSaveError] = useState("");
  const t = useTranslations("produceForm"); const ts = useTranslations("status"); const tv = useValidationMessage();
  const { register, control, handleSubmit, reset, setValue, formState: { errors, isSubmitting, isDirty } } = useForm<ProduceFormValues>({
    resolver: zodResolver(produceFormSchema), defaultValues: produceDefaults(initialBatch, profile),
  });
  const [latitude, longitude] = useWatch({ control, name: ["latitude", "longitude"] });
  const back = initialBatch ? `/produce/${initialBatch.id}` : "/produce";
  function a11y(name: keyof ProduceFormValues) {
    return { id: name, "aria-invalid": !!errors[name], "aria-describedby": errors[name] ? `${name}-error` : undefined };
  }
  async function save(values: ProduceFormValues) {
    setSaveError("");
    try {
      const batch = await saveProduce(values, initialBatch?.id, initialBatch ? produceDefaults(initialBatch, profile) : undefined);
      reset(produceDefaults(batch, profile));
      await queries.invalidateQueries({ queryKey: ["produce"] });
      toast.success(initialBatch ? t("updated") : t("added"));
      router.push(`/produce/${batch.id}`); router.refresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : t("saveFailed");
      setSaveError(message); toast.error(message);
    }
  }
  function selectField(name: "district" | "status", options: { value: string; label: string }[]) {
    return <Controller control={control} name={name} render={({ field }) => <Select name={name} value={field.value} onValueChange={(value) => field.onChange(value ?? "")} disabled={isSubmitting} items={options}>
      <SelectTrigger {...a11y(name)} ref={field.ref} onBlur={field.onBlur}><SelectValue /></SelectTrigger>
      <SelectContent>{options.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}</SelectContent>
    </Select>} />;
  }
  return <div className="mx-auto max-w-4xl space-y-6">
    <Link href={back} className="text-sm underline underline-offset-4">{initialBatch ? t("backToBatch") : t("backToProduce")}</Link>
    <header className="space-y-2"><h1 className="text-2xl font-semibold">{initialBatch ? t("editTitle") : t("addTitle")}</h1><p className="text-sm text-muted-foreground">{t("intro")}</p></header>
    <form noValidate onSubmit={handleSubmit(save, () => toast.error(tv("Check the highlighted fields and try again.")!))} className="space-y-6">
      <fieldset disabled={isSubmitting} className="min-w-0 space-y-6"><legend className="sr-only">{t("detailsLegend")}</legend>
        <Card><CardHeader><CardTitle>{t("harvestDetails")}</CardTitle></CardHeader><CardContent className="space-y-5">
          <Controller control={control} name="crop_id" render={({ field }) => <CropSelector id="crop_id" name={field.name} label={t("crop")} value={field.value || null} onValueChange={(value) => field.onChange(value ?? "")} disabled={isSubmitting} error={tv(errors.crop_id?.message)} required />} />
          {initialBatch && !initialBatch.crop.active && <p className="text-sm text-muted-foreground">{t("inactiveCrop")}</p>}
          <div className="grid gap-5 sm:grid-cols-2">
            <Field name="quantity_kg" label={t("quantity")} error={tv(errors.quantity_kg?.message)} hint={t("quantityHint")}><Input {...register("quantity_kg")} {...a11y("quantity_kg")} type="number" inputMode="decimal" step="0.001" min="0.001" max="1000000" required /></Field>
            <Field name="quality" label={t("quality")} error={tv(errors.quality?.message)} hint={t("qualityHint")}><Input {...register("quality")} {...a11y("quality")} maxLength={80} /></Field>
            <Field name="harvested_at" label={t("harvestedAt")} error={tv(errors.harvested_at?.message)}>
              <Input {...register("harvested_at")} {...a11y("harvested_at")} type="datetime-local" required />
              <Button type="button" variant="ghost" size="sm" onClick={() => setValue("harvested_at", toSriLankaInput(new Date().toISOString()), { shouldDirty: true, shouldValidate: true })}>{t("useCurrentTime")}</Button>
            </Field>
            <Field name="sell_by" label={t("sellBy")} error={tv(errors.sell_by?.message)} hint={t("sellByHint")}><Input {...register("sell_by")} {...a11y("sell_by")} type="datetime-local" required /></Field>
            <Field name="status" label={t("status")} error={tv(errors.status?.message)}>{selectField("status", statuses.filter((status) => status !== "archived").map((value) => ({ value, label: ts(value) })))}</Field>
          </div>
        </CardContent></Card>
        <Card><CardHeader><CardTitle>{t("sourceLocation")}</CardTitle><CardDescription>{t("sourceLocationHint")}</CardDescription></CardHeader><CardContent className="space-y-5">
          <Button type="button" variant="outline" onClick={() => {
            for (const name of ["district", "town"] as const) setValue(name, profile[name], { shouldDirty: true, shouldValidate: true });
            for (const name of ["latitude", "longitude"] as const) setValue(name, profile[name]?.toString() ?? "", { shouldDirty: true, shouldValidate: true });
          }}>{t("useProfileLocation")}</Button>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field name="district" label={t("district")} error={tv(errors.district?.message)}>{selectField("district", districts.map((value) => ({ value, label: value })))}</Field>
            <Field name="town" label={t("town")} error={tv(errors.town?.message)}><Input {...register("town")} {...a11y("town")} autoComplete="address-level2" required maxLength={120} /></Field>
          </div>
          <LocationPicker token={mapToken} latitude={latitude} longitude={longitude} disabled={isSubmitting} onChange={(location) => {
            setValue("latitude", location?.latitude.toFixed(3) ?? "", { shouldDirty: true, shouldValidate: true });
            setValue("longitude", location?.longitude.toFixed(3) ?? "", { shouldDirty: true, shouldValidate: true });
          }} />
          {(errors.latitude || errors.longitude) && <p role="alert" className="text-sm text-destructive">{tv("Choose a valid map location or remove the pin.")}</p>}
        </CardContent></Card>
        <Card><CardHeader><CardTitle>{t("notes")}</CardTitle></CardHeader><CardContent><Field name="notes" label={t("batchNotes")} error={tv(errors.notes?.message)}><Textarea {...register("notes")} {...a11y("notes")} maxLength={2000} rows={4} /></Field></CardContent></Card>
        <div className="flex flex-wrap gap-3"><Button type="submit" disabled={isSubmitting || (!!initialBatch && !isDirty)} aria-busy={isSubmitting}>{isSubmitting && <Loader size={16} label={t("savingLabel")} />}{isSubmitting ? t("saving") : initialBatch ? t("saveChanges") : t("addBatch")}</Button><Button asChild variant="outline"><Link href={back}>{t("cancel")}</Link></Button>{isDirty && <p className="self-center text-xs text-muted-foreground">{t("unsaved")}</p>}</div>
      </fieldset>
      {saveError && <p role="alert" className="text-sm text-destructive">{saveError}</p>}
    </form>
  </div>;
}
