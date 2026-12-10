export const locales = ["en", "si", "ta"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";
export const LOCALE_COOKIE = "NEXT_LOCALE";
export const TIME_ZONE = "Asia/Colombo";
/** Native names, so each option is readable by speakers of that language. */
export const localeNames: Record<Locale, string> = { en: "English", si: "සිංහල", ta: "தமிழ்" };

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (locales as readonly string[]).includes(value);
}
export function intlLocale(locale: Locale): string {
  return `${locale}-LK`;
}
