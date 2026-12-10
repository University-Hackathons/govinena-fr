"use client";

import { useLocale } from "next-intl";
import { isLocale, type Locale } from "./config";
import { formatDateTime, formatLKR, formatNumber } from "./format";

export function useAppLocale(): Locale {
  const locale = useLocale();
  return isLocale(locale) ? locale : "en";
}

export function useFormat() {
  const locale = useAppLocale();
  return {
    locale,
    lkr: (value: string | number) => formatLKR(value, locale),
    date: (value: string | Date) => formatDateTime(value, locale),
    number: (value: string | number, digits?: number) => formatNumber(value, locale, digits),
    kg: (value: string | number) => `${formatNumber(value, locale)} kg`,
  };
}
