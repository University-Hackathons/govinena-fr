import type { Locale } from "./config";

const TIME_ZONE = "Asia/Colombo";
const intlLocale = (locale: Locale) => `${locale}-LK`;

const currencyLabel: Record<Locale, string> = { en: "LKR", si: "රු.", ta: "ரூ." };

/**
 * Formats a decimal LKR string exactly (BigInt cents, half-up), so the amount is identical
 * in every language; only the currency label and digit grouping follow the locale.
 */
export function formatLKR(value: string | number, locale: Locale = "en"): string {
  const text = String(value), negative = text.startsWith("-");
  const [whole, fraction = ""] = text.replace(/^-/, "").split(".");
  let cents = BigInt(whole || "0") * BigInt(100) + BigInt((fraction + "00").slice(0, 2));
  if (Number(fraction[2] ?? "0") >= 5) cents += BigInt(1);
  const grouped = new Intl.NumberFormat(intlLocale(locale)).format(cents / BigInt(100));
  return `${currencyLabel[locale]} ${negative && cents !== BigInt(0) ? "-" : ""}${grouped}.${String(cents % BigInt(100)).padStart(2, "0")}`;
}

export function formatDateTime(value: string | Date, locale: Locale = "en"): string {
  return new Intl.DateTimeFormat(intlLocale(locale), { timeZone: TIME_ZONE, dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export function formatNumber(value: string | number, locale: Locale = "en", maximumFractionDigits = 3): string {
  return new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits }).format(Number(value));
}

/** Digits only, for asserting that formatting never changes a value. */
export function digits(text: string): string {
  return text.replace(/[^\d-]/g, "");
}
