"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Languages } from "lucide-react";
import { toast } from "sonner";
import { NativeSelect } from "@/components/ui/native-select";
import { isLocale, LOCALE_COOKIE, localeNames, locales } from "@/i18n/config";
import { useAppLocale } from "@/i18n/use-format";

export function LanguageSelector() {
  const t = useTranslations("language");
  const locale = useAppLocale();
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [pending, startTransition] = useTransition();

  async function change(value: string) {
    if (!isLocale(value) || value === locale) return;
    setSaving(true);
    try {
      const response = await fetch("/api/farmer/profile/language", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ preferred_language: value }) });
      if (!response.ok && response.status !== 404) throw new Error();
      // The cookie keeps the choice for accounts without a farmer profile and avoids a flash on reload.
      document.cookie = `${LOCALE_COOKIE}=${value}; Path=/; Max-Age=31536000; SameSite=Lax`;
      if (response.status === 404) toast.info(t("deviceOnly"));
      startTransition(() => router.refresh());
    } catch {
      toast.error(t("failed"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex items-center gap-1.5">
      <Languages className="hidden size-4 text-muted-foreground sm:block" aria-hidden="true" />
      <label htmlFor="language-selector" className="sr-only">{t("label")}</label>
      <NativeSelect id="language-selector" value={locale} onChange={(event) => { void change(event.target.value); }} disabled={saving || pending} aria-busy={saving || pending} className="h-8 w-[6.75rem] text-xs sm:w-28 sm:text-sm" data-testid="language-selector">
        {locales.map((value) => <option key={value} value={value} lang={value}>{localeNames[value]}</option>)}
      </NativeSelect>
    </div>
  );
}
